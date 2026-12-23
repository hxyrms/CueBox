import { formatDateKey } from '../constants/scenes';
import type { FocusReview, FocusSession, SparkItem, UserProfile } from '../types';

const SPARKS_KEY = 'cuebox_local_sparks_v1';
const SESSIONS_KEY = 'cuebox_local_sessions_v1';
const REVIEWS_KEY = 'cuebox_local_reviews_v1';
const PROFILE_KEY = 'cuebox_local_profile_v1';
const ONBOARDED_KEY = 'cuebox_onboarded_v1';

const LEGACY_KEYS = {
  sparks: 'remspark_local_sparks_v1',
  sessions: 'remspark_local_sessions_v1',
  reviews: 'remspark_local_reviews_v1',
  profile: 'remspark_local_profile_v1',
  onboarded: 'remspark_onboarded_v1',
};

function readWithLegacy(primary: string, legacy: string): string | null {
  try {
    return localStorage.getItem(primary) ?? localStorage.getItem(legacy);
  } catch {
    return null;
  }
}

export function hasCompletedOnboarding(): boolean {
  return readWithLegacy(ONBOARDED_KEY, LEGACY_KEYS.onboarded) === '1';
}

export function markOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalSparks(): SparkItem[] {
  try {
    const raw = readWithLegacy(SPARKS_KEY, LEGACY_KEYS.sparks);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSparks(items: SparkItem[]): void {
  try {
    localStorage.setItem(SPARKS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadLocalSessions(): FocusSession[] {
  try {
    const raw = readWithLegacy(SESSIONS_KEY, LEGACY_KEYS.sessions);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSessions(sessions: FocusSession[]): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // ignore
  }
}

export function loadLocalReviews(): FocusReview[] {
  try {
    const raw = readWithLegacy(REVIEWS_KEY, LEGACY_KEYS.reviews);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalReviews(reviews: FocusReview[]): void {
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
  } catch {
    // ignore
  }
}

export function loadLocalProfile(): UserProfile {
  try {
    const raw = readWithLegacy(PROFILE_KEY, LEGACY_KEYS.profile);
    if (!raw) {
      return {
        ownerId: 'local',
        displayName: '本地体验用户',
        dailyFocusGoalMin: 120,
        defaultFocusMin: 25,
      };
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      ownerId: 'local',
      displayName: typeof parsed.displayName === 'string' && parsed.displayName.trim()
        ? parsed.displayName
        : '本地体验用户',
      dailyFocusGoalMin: Math.min(720, Math.max(10, Number(parsed.dailyFocusGoalMin) || 120)),
      defaultFocusMin: Math.min(120, Math.max(5, Number(parsed.defaultFocusMin) || 25)),
    };
  } catch {
    return {
      ownerId: 'local',
      displayName: '本地体验用户',
      dailyFocusGoalMin: 120,
      defaultFocusMin: 25,
    };
  }
}

export function saveLocalProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function clearLocalData(): void {
  try {
    localStorage.removeItem(SPARKS_KEY);
    localStorage.removeItem(SESSIONS_KEY);
    localStorage.removeItem(REVIEWS_KEY);
    localStorage.removeItem(LEGACY_KEYS.sparks);
    localStorage.removeItem(LEGACY_KEYS.sessions);
    localStorage.removeItem(LEGACY_KEYS.reviews);
  } catch {
    // ignore
  }
}

export function buildStarterDemoSparks(): SparkItem[] {
  const now = Date.now();
  return [
    {
      id: 'demo_parcel_1',
      ownerId: 'local',
      category: 'pickup_parcel',
      title: '圆通包裹 · 锦绣花园南门驿站',
      summary: '凭取件码领取，手机尾号 8821。',
      primaryCode: '4-2-3081',
      secondaryInfo: '手机尾号 8821 · 圆通',
      location: '锦绣花园南门菜鸟驿站',
      provider: '菜鸟驿站',
      seatOrSlot: '4号货架 2层',
      timeText: '今日待取',
      expiresText: '48小时内免费存放',
      priority: 'normal',
      status: 'active',
      pinned: true,
      tags: ['快递', '待取'],
      rawText: '【菜鸟驿站】您的圆通包裹已到锦绣花园南门驿站，取件码 4-2-3081，手机尾号 8821。',
      sourceType: 'sample',
      actionLabel: '复制取件码',
      focusMinutes: 0,
      createdAtMs: now - 1000 * 60 * 35,
      updatedAtMs: now - 1000 * 60 * 35,
    },
    {
      id: 'demo_food_1',
      ownerId: 'local',
      category: 'pickup_food',
      title: '瑞幸咖啡 · 生椰拿铁',
      summary: '冰/少甜 ×1，已制作完成可自提。',
      primaryCode: 'B024',
      secondaryInfo: '生椰拿铁 冰/少甜 ×1',
      location: '三里屯SOHO店 自提柜',
      provider: '瑞幸咖啡',
      seatOrSlot: '自提柜',
      timeText: '现已出餐',
      expiresText: '建议 20 分钟内领取',
      priority: 'high',
      status: 'active',
      pinned: true,
      tags: ['咖啡', '自提'],
      rawText: '瑞幸咖啡订单已制作完成！取餐码 B024，生椰拿铁（冰/少甜）×1。',
      sourceType: 'sample',
      actionLabel: '复制取餐码',
      focusMinutes: 0,
      createdAtMs: now - 1000 * 60 * 12,
      updatedAtMs: now - 1000 * 60 * 12,
    },
    {
      id: 'demo_parking_1',
      ownerId: 'local',
      category: 'parking',
      title: '合生汇地下车库停车位',
      summary: '靠近绿色 3 号电梯厅出口。',
      primaryCode: 'B2 · D048',
      secondaryInfo: '近绿色 3 号电梯厅',
      location: '合生汇 B2层 D区',
      provider: '停车记录',
      seatOrSlot: 'D区 D048',
      timeText: '已记录停车位',
      expiresText: '',
      priority: 'normal',
      status: 'active',
      pinned: true,
      tags: ['停车', '寻车'],
      rawText: '停在合生汇地下 B2 层 D区，车位号 D048，靠近绿色 3 号电梯厅出口。',
      sourceType: 'sample',
      actionLabel: '复制车位号',
      focusMinutes: 0,
      createdAtMs: now - 1000 * 60 * 95,
      updatedAtMs: now - 1000 * 60 * 95,
    },
    {
      id: 'demo_train_1',
      ownerId: 'local',
      category: 'train',
      title: 'G1234 北京南 → 上海虹桥',
      summary: '二等座 04车06F，请从 12A 检票口进站。',
      primaryCode: 'G1234',
      secondaryInfo: '二等座 · 08:15 - 12:43',
      location: '北京南站 → 上海虹桥站',
      provider: '铁路12306',
      seatOrSlot: '04车 06F · 检票口12A',
      timeText: '12月25日 08:15',
      expiresText: '发车前15分钟停检',
      priority: 'high',
      status: 'active',
      pinned: false,
      tags: ['高铁', '行程'],
      rawText: '【铁路12306】您已购 12月25日 G1234次 北京南(08:15开) → 上海虹桥(12:43到)，04车06F号。',
      sourceType: 'sample',
      actionLabel: '复制车次',
      focusMinutes: 0,
      createdAtMs: now - 1000 * 60 * 220,
      updatedAtMs: now - 1000 * 60 * 220,
    },
    {
      id: 'demo_todo_1',
      ownerId: 'local',
      category: 'todo',
      title: '发送 Q4 预算修订稿给财务',
      summary: '核对人力与活动预算明细后通过邮件抄送负责人。',
      primaryCode: '',
      secondaryInfo: '截止：今日 18:00',
      location: '',
      provider: '提醒事项',
      seatOrSlot: '',
      timeText: '今天 18:00 前',
      expiresText: '',
      priority: 'high',
      status: 'active',
      pinned: false,
      tags: ['工作', '待办'],
      rawText: '今天下班前把 Q4 预算修订稿发给财务林老师。',
      sourceType: 'sample',
      actionLabel: '开始专注',
      focusMinutes: 25,
      createdAtMs: now - 1000 * 60 * 180,
      updatedAtMs: now - 1000 * 60 * 60,
    },
    {
      id: 'demo_movie_1',
      ownerId: 'local',
      category: 'movie',
      title: '《星际穿越》IMAX 2D',
      summary: '万达影城CBD店 6号厅 7排9座，凭码自助取票。',
      primaryCode: '6824 9103',
      secondaryInfo: 'IMAX 2D · 今晚 19:40',
      location: '万达影城CBD店',
      provider: '淘票票',
      seatOrSlot: '6号厅 7排9座',
      timeText: '今晚 19:40',
      expiresText: '开场前取票',
      priority: 'normal',
      status: 'active',
      pinned: false,
      tags: ['电影', '票夹'],
      rawText: '【淘票票】《星际穿越》IMAX 2D，今晚 19:40，万达影城CBD店 6号厅 7排9座，取票码 6824 9103。',
      sourceType: 'sample',
      actionLabel: '复制取票码',
      focusMinutes: 0,
      createdAtMs: now - 1000 * 60 * 300,
      updatedAtMs: now - 1000 * 60 * 300,
    },
  ];
}

export function buildStarterDemoSessions(): FocusSession[] {
  const now = Date.now();
  const today = formatDateKey(new Date(now));
  const yesterday = formatDateKey(new Date(now - 86_400_000));
  const dayBefore = formatDateKey(new Date(now - 86_400_000 * 2));
  return [
    {
      id: 'demo_fs_1',
      ownerId: 'local',
      sparkId: 'demo_todo_1',
      taskTitle: '发送 Q4 预算修订稿给财务',
      category: 'todo',
      durationMinutes: 25,
      mode: 'countdown',
      dateKey: today,
      note: '已完成表格口径核对',
      createdAtMs: now - 1000 * 60 * 60,
    },
    {
      id: 'demo_fs_2',
      ownerId: 'local',
      sparkId: '',
      taskTitle: '整理年度阅读摘抄与笔记',
      category: 'note',
      durationMinutes: 45,
      mode: 'countdown',
      dateKey: yesterday,
      note: '梳理了 3 个核心主题',
      createdAtMs: now - 86_400_000,
    },
    {
      id: 'demo_fs_3',
      ownerId: 'local',
      sparkId: '',
      taskTitle: '准备周五产品设计评审原型',
      category: 'schedule',
      durationMinutes: 35,
      mode: 'stopwatch',
      dateKey: dayBefore,
      note: '完成关键交互走查',
      createdAtMs: now - 86_400_000 * 2,
    },
  ];
}
