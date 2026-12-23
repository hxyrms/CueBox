import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = [
  'todo',
  'schedule',
  'note',
  'pickup_parcel',
  'pickup_food',
  'parking',
  'ride',
  'train',
  'flight',
  'movie',
  'concert',
  'coupon',
  'queue',
  'urgent',
];

const RECOGNIZE_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      description: '从输入文字、截图或语音中识别出的 1 到 6 条结构化碎片信息条目',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ALLOWED_CATEGORIES,
            description: '最匹配的场景分类',
          },
          title: {
            type: 'string',
            description: '简短清晰的中文标题（如：菜鸟驿站取件、G1234 北京南→上海虹桥、瑞幸咖啡取餐），不超过36字',
          },
          summary: {
            type: 'string',
            description: '一句话关键信息摘要，方便在卡片列表或小组件中快速扫视',
          },
          primaryCode: {
            type: 'string',
            description: '最核心的码或编号（取件码如 4-2-3081、取餐码如 B024、车位如 B2-D048、车牌如 京A·8F291、车次/航班如 G1234 / MU5102、排队号如 A036、券码/核销码等；若无则空字符串）',
          },
          secondaryInfo: {
            type: 'string',
            description: '辅助关键信息（如：手机尾号8821、预计到达18:24、影厅/版本IMAX 2D、满100减30、前面还有6桌；若无则空字符串）',
          },
          location: {
            type: 'string',
            description: '地点、站点、驿站地址、停车场区域、影院或门店名；若无则空字符串',
          },
          provider: {
            type: 'string',
            description: '平台或来源服务商（如：菜鸟驿站、美团外卖、瑞幸咖啡、滴滴出行、铁路12306、东航、淘票票、大麦）；若无则空字符串',
          },
          seatOrSlot: {
            type: 'string',
            description: '座位号、登机口、检票口、车厢、货架或区域（如：04车06F / 检票口8B / 6号厅7排9座）；若无则空字符串',
          },
          timeText: {
            type: 'string',
            description: '关键时间或日期（如：今天 19:30、2026-12-23 08:15-12:43、截止今日 22:00）；若无则空字符串',
          },
          expiresText: {
            type: 'string',
            description: '过期时间或有效期限（如：48小时内免费存放、2026-12-31 到期）；若无则空字符串',
          },
          priority: {
            type: 'string',
            enum: ['low', 'normal', 'high'],
            description: '紧急程度：紧急通知/即将出发/即将过期设为 high，一般待办/取件为 normal，普通笔记/备用券为 low',
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            description: '1到3个简短标签',
          },
          actionLabel: {
            type: 'string',
            description: '推荐的快捷动作文案（如：复制取件码、加入日历、查看车牌、标记已取、开始专注）',
          },
        },
        required: [
          'category',
          'title',
          'summary',
          'primaryCode',
          'secondaryInfo',
          'location',
          'provider',
          'seatOrSlot',
          'timeText',
          'expiresText',
          'priority',
          'tags',
          'actionLabel',
        ],
      },
    },
  },
  required: ['items'],
};

const SYSTEM_INSTRUCTION = `你是 CueBox 拾匣 的 AI 碎片信息结构化识别引擎。
你的任务是将用户发送的任意长文本、短信、聊天截图、票据照片或语音转写文字，精准提取为 14 类结构化信息卡片：
1. todo（待办）：需要完成的任务、购物清单、工作事项、回复消息
2. schedule（日程）：会议、约饭、体检、课程、有明确时间的安排
3. note（笔记）：灵感、地址资料、读书摘抄、会议纪要、无强时间动作的记录
4. pickup_parcel（取件码）：菜鸟驿站、丰巢、兔喜、顺丰、快递柜取件码
5. pickup_food（取餐码）：瑞幸、星巴克、茶饮、麦当劳、外卖自提取餐号
6. parking（停车位置）：地下车库层数、分区、车位号、寻车照片
7. ride（打车）：滴滴/高德/T3/曹操等网约车车牌号、车型、上车点、司机尾号
8. train（火车票）：高铁/动车/火车车次、发到站、检票口、车厢座位、时间
9. flight（机票）：航班号、机场航站楼、登机口、值机柜台、座位、起降时间
10. movie（电影票）：片名、影院、影厅、座位、取票码、放映时间
11. concert（演出票）：演唱会、音乐节、话剧、展览、入场时间、场馆、座位
12. coupon（优惠券）：满减券、兑换码、会员券、团购券及有效期
13. queue（排队叫号）：餐厅等位、医院挂号、政务/银行取号及前方等待数
14. urgent（紧急通知）：物业停水停电、航班延误/取消、账号预警、重要截止通知

提取原则：
- 一条消息若包含多个独立事项（例如同时有取件码和会议日程），请拆分成多条 item 返回。
- 只基于原文或图片真实内容提取，不要编造不存在的取件码、车牌、时间或座位号；确实没有的字段请留空字符串 ""。
- 所有字段均使用简洁自然的简体中文。
- priority 务必合理区分：urgent/临近航班/临近发车/即将失效 -> high。`;

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function sanitizeExtractedItem(raw: Record<string, unknown>, rawText: string) {
  const cat = typeof raw.category === 'string' && ALLOWED_CATEGORIES.includes(raw.category)
    ? raw.category
    : 'note';
  const priority = raw.priority === 'low' || raw.priority === 'high' ? raw.priority : 'normal';
  const rawTags = Array.isArray(raw.tags) ? raw.tags : [];
  const tags = rawTags
    .map((t) => clip(t, 32))
    .filter((t) => t.length > 0)
    .slice(0, 8);

  return {
    category: cat,
    title: clip(raw.title, 120) || '未命名卡片',
    summary: clip(raw.summary, 500),
    primaryCode: clip(raw.primaryCode, 80),
    secondaryInfo: clip(raw.secondaryInfo, 160),
    location: clip(raw.location, 160),
    provider: clip(raw.provider, 80),
    seatOrSlot: clip(raw.seatOrSlot, 80),
    timeText: clip(raw.timeText, 80),
    expiresText: clip(raw.expiresText, 80),
    priority,
    tags,
    actionLabel: clip(raw.actionLabel, 40) || '查看详情',
    rawText: clip(rawText, 2000),
  };
}

function createClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  const audioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return { ai, audioAi };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const text = err instanceof Error ? err.message : String(err);
  if (text.includes('API_KEY_INVALID') || text.includes('PERMISSION_DENIED') || text.includes('403')) {
    return {
      status: 403,
      message: 'API 密钥无效或无权限，请在 Settings > Secrets 中检查 GEMINI_API_KEY 配置。',
    };
  }
  if (text.includes('RESOURCE_EXHAUSTED') || text.includes('429')) {
    return {
      status: 429,
      message: 'AI 识别额度已达上限，请稍后再试或升级计费密钥。',
    };
  }
  return {
    status: 500,
    message: `AI 识别服务暂不可用：${text.slice(0, 160)}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));
  app.use((err: { type?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: '上传内容过大，请压缩图片或缩短语音后重试。' });
      return;
    }
    if (err instanceof SyntaxError && err?.status === 400) {
      res.status(400).json({ error: '请求数据格式有误。' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/recognize', async (req, res) => {
    const clients = createClients();
    if (!clients) {
      res.status(503).json({
        error: '服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 面板中添加后重试。',
      });
      return;
    }

    const body = req.body ?? {};
    const inputText = typeof body.text === 'string' ? body.text.trim().slice(0, 4000) : '';
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const rawImageMime = typeof body.imageMimeType === 'string' ? body.imageMimeType.trim().toLowerCase() : 'image/jpeg';
    const imageMimeType = rawImageMime.startsWith('image/') ? rawImageMime : 'image/jpeg';
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawAudioMime = typeof body.audioMimeType === 'string' ? body.audioMimeType.trim().toLowerCase() : 'audio/webm';
    const audioMimeType = rawAudioMime.startsWith('audio/') ? rawAudioMime.split(';')[0] : 'audio/webm';
    const hintCategory = typeof body.hintCategory === 'string' && ALLOWED_CATEGORIES.includes(body.hintCategory)
      ? body.hintCategory
      : '';

    const cleanAudio = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
    const cleanImage = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

    if (!inputText && !cleanImage && !cleanAudio) {
      res.status(400).json({ error: '请输入文字、上传截图/照片，或录制一段语音。' });
      return;
    }

    try {
      let transcript = '';
      if (cleanAudio) {
        const transcribeInteraction = await clients.audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              mime_type: audioMimeType,
              data: cleanAudio,
            },
            {
              type: 'text',
              text: '请准确转写这段语音内容，保留所有数字、取件码、车牌号、时间与地点。只输出转写文本本身。',
            },
          ],
          store: false,
        });
        transcript = (transcribeInteraction.output_text || '').trim();
      }

      const combinedText = [inputText, transcript].filter(Boolean).join('\n');
      const promptParts: Array<Record<string, unknown>> = [];

      if (cleanImage) {
        promptParts.push({
          type: 'image',
          mime_type: imageMimeType,
          data: cleanImage,
        });
      }

      const instructionsLine = hintCategory
        ? `用户倾向分类：${hintCategory}（若内容明显属于其他分类，请以内容为准）。`
        : '请自动判断所属分类。';

      const todayStr = new Date().toISOString().slice(0, 10);
      promptParts.push({
        type: 'text',
        text: `今天日期：${todayStr}。\n${instructionsLine}\n请识别并提取以下内容中的全部关键碎片信息：\n${combinedText || '（请直接识别附带的图片/截图内容）'}`,
      });

      const interaction = await clients.ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_INSTRUCTION,
        input: promptParts as unknown as string,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RECOGNIZE_SCHEMA,
        },
      });

      const rawOutput = (interaction.output_text || '').trim();
      if (!rawOutput) {
        res.status(502).json({ error: '模型未返回可解析的内容，请换一张清晰截图或补充文字说明。' });
        return;
      }

      let parsed: { items?: Array<Record<string, unknown>> };
      try {
        parsed = JSON.parse(rawOutput) as { items?: Array<Record<string, unknown>> };
      } catch {
        res.status(502).json({ error: 'AI 返回结果格式异常，请稍后重试或补充更清晰的文字说明。' });
        return;
      }
      const rawItems = Array.isArray(parsed.items) ? parsed.items.slice(0, 6) : [];
      const fallbackRaw = combinedText || '截图识别内容';
      const items = rawItems.map((item) => sanitizeExtractedItem(item, fallbackRaw));

      res.json({
        transcript,
        items,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/review-summary', async (req, res) => {
    const clients = createClients();
    if (!clients) {
      res.status(503).json({
        error: '服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 面板中添加后重试。',
      });
      return;
    }

    const body = req.body ?? {};
    const period = body.period === 'week' || body.period === 'month' ? body.period : 'day';
    const periodLabel = clip(body.periodLabel, 40) || '本期';
    const totalMinutes = Number.isFinite(Number(body.totalMinutes)) ? Math.max(0, Number(body.totalMinutes)) : 0;
    const sessionCount = Number.isFinite(Number(body.sessionCount)) ? Math.max(0, Number(body.sessionCount)) : 0;
    const completedTasks = Number.isFinite(Number(body.completedTasks)) ? Math.max(0, Number(body.completedTasks)) : 0;
    const topCategories = Array.isArray(body.topCategories) ? body.topCategories.slice(0, 5) : [];
    const tone = body.tone === 'concise' || body.tone === 'structured' ? body.tone : 'warm';
    const toneInstruction =
      tone === 'concise'
        ? '风格：极其干练克制，两句话总结核心数据与下一步动作。'
        : tone === 'structured'
          ? '风格：条理清晰、逻辑紧凑，先指出投入重心再给一条可执行建议。'
          : '风格：克制、温暖且有观察力，不喊口号，不说教。';

    const periodText = period === 'day' ? '今日' : period === 'week' ? '本周' : '本月';
    const categorySummary = topCategories
      .map((c: { label?: string; minutes?: number }) => `${clip(c.label, 20)} ${Number(c.minutes) || 0} 分钟`)
      .join('、');

    try {
      const interaction = await clients.ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `你是 CueBox 拾匣 的时间管理复盘助手，为用户打印在热敏小票底部写一段简短复盘结语。${toneInstruction} 要求：简体中文，80-130字，不加 markdown 符号或标题。`,
        input: `时间范围：${periodText}（${periodLabel}）。专注总时长：${totalMinutes} 分钟，共完成 ${sessionCount} 次专注，完成待办 ${completedTasks} 项。主要投入方向：${categorySummary || '尚未记录分类专注'}。请写一段贴合数据的复盘小结和一条轻盈的下一步建议。`,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      });

      res.json({
        reflection: clip(interaction.output_text || '', 800),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/manage', async (req, res) => {
    const clients = createClients();
    if (!clients) {
      res.status(503).json({
        error: '服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 面板中添加后重试。',
      });
      return;
    }

    const body = req.body ?? {};
    const command = clip(body.command, 400);
    const items = Array.isArray(body.items) ? body.items.slice(0, 80) : [];

    if (!command) {
      res.status(400).json({ error: '请输入想要批量执行的管理指令。' });
      return;
    }
    if (items.length === 0) {
      res.json({ summary: '当前没有可操作的卡片。', actions: [] });
      return;
    }

    const compactItems = items
      .map((item: Record<string, unknown>) => ({
        id: clip(item.id, 128),
        title: clip(item.title, 100),
        category: clip(item.category, 32),
        status: clip(item.status, 16),
        pinned: Boolean(item.pinned),
        priority: clip(item.priority, 16),
        timeText: clip(item.timeText, 60),
      }))
      .filter((i: { id: string }) => i.id.length > 0);

    const validIds = new Set(compactItems.map((i: { id: string }) => i.id));
    const manageSchema = {
      type: 'object',
      properties: {
        summary: { type: 'string', description: '一句话概括本次将要执行的批量变更计划' },
        actions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: '必须来自输入列表中的真实卡片 id' },
              action: { type: 'string', enum: ['update', 'complete', 'archive', 'delete'] },
              reason: { type: 'string', description: '简洁说明修改原因（如：改期到明天、置顶待取件）' },
              timeText: { type: 'string', description: '新的时间文本（不修改则留空字符串）' },
              priority: { type: 'string', enum: ['', 'low', 'normal', 'high'] },
              pinned: { type: 'boolean' },
              updatePin: { type: 'boolean', description: '是否需要修改 pinned 状态' },
            },
            required: ['id', 'action', 'reason', 'timeText', 'priority', 'pinned', 'updatePin'],
          },
        },
      },
      required: ['summary', 'actions'],
    };

    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const interaction = await clients.ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: '你是 CueBox 拾匣 的批量管理助手。根据用户的自然语言指令，从提供的卡片列表中精准挑选受影响的条目并生成变更计划（仅供用户预览确认，不会自动修改）。只能使用输入列表中真实存在的 id，绝不编造 id。archived 状态的卡片不可修改（仅可删除）。',
        input: `今天日期：${todayStr}。\n用户指令：${command}\n\n当前卡片列表：\n${JSON.stringify(compactItems)}`,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: manageSchema,
        },
        store: false,
      });

      const rawOutput = (interaction.output_text || '').trim();
      const parsed = JSON.parse(rawOutput) as {
        summary?: string;
        actions?: Array<Record<string, unknown>>;
      };

      const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];
      const actions = rawActions
        .filter((a) => typeof a.id === 'string' && validIds.has(a.id))
        .slice(0, 20)
        .map((a) => {
          const action =
            a.action === 'complete' || a.action === 'archive' || a.action === 'delete'
              ? a.action
              : 'update';
          const patch: Record<string, unknown> = {};
          const timeText = clip(a.timeText, 80);
          if (timeText) patch.timeText = timeText;
          if (a.priority === 'low' || a.priority === 'normal' || a.priority === 'high') {
            patch.priority = a.priority;
          }
          if (a.updatePin === true && typeof a.pinned === 'boolean') {
            patch.pinned = a.pinned;
          }
          if (action === 'complete') patch.status = 'completed';
          if (action === 'archive') {
            patch.status = 'archived';
            patch.pinned = false;
          }
          return {
            id: String(a.id),
            action,
            reason: clip(a.reason, 80) || '按指令调整',
            patch,
          };
        });

      res.json({
        summary: clip(parsed.summary, 160) || `已规划 ${actions.length} 项变更`,
        actions,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CueBox server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
