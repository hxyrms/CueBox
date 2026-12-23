import type { SparkCategory } from '../types';

export interface LocalParseResult {
  category: SparkCategory;
  title?: string;
  primaryCode?: string;
  timeText?: string;
  location?: string;
  seatOrSlot?: string;
  expiresText?: string;
  summary?: string;
  confidence: 'high' | 'medium' | 'low';
}

const TIME_PATTERN =
  /((?:今天|今日|今晚|明天|明日|后天|本周[一二三四五六日天]|下周[一二三四五六日天]|周[一二三四五六日天]|星期[一二三四五六日天]|\d{1,2}月\d{1,2}日|\d{4}-\d{2}-\d{2})\s*(?:上午|下午|晚上|早上)?\s*(?:\d{1,2}[:：]\d{2}(?:\s*[-–~至]\s*\d{1,2}[:：]\d{2})?(?:\s*前)?)?|\d{1,2}[:：]\d{2}(?:\s*[-–~至]\s*\d{1,2}[:：]\d{2})?(?:\s*前)?)/;

function cleanText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function parseQuickInput(rawInput: string): LocalParseResult | null {
  const input = cleanText(rawInput);
  if (!input) return null;

  const timeMatch = input.match(TIME_PATTERN);
  const detectedTime = timeMatch ? timeMatch[1].trim() : undefined;

  // 1. Parking (check before train so D048 doesn't match D-train)
  if (/停车|车位|地库|车库|电梯厅|B[1-4]层?/.test(input)) {
    const floorMatch = input.match(/\b(B[1-4])\s*层?/i);
    const slotMatch = input.match(/(?:车位号?|停在|分区|区)?\s*([A-Z]\d{2,4}|\d{3,4}号?)/i);
    const code = [floorMatch?.[1]?.toUpperCase(), slotMatch?.[1]?.toUpperCase()]
      .filter(Boolean)
      .join(' · ') || undefined;
    const locMatch = input.match(/([^，。,；;]*?(?:商场|广场|中心|大厦|写字楼|医院|公园|合生汇|万达|太古里|SOHO)[^，。,；;]*)/i);
    return {
      category: 'parking',
      primaryCode: code,
      location: locMatch?.[1]?.trim(),
      title: locMatch?.[1]?.trim() ? `${locMatch[1].trim()}停车位` : '停车位置',
      confidence: code ? 'high' : 'medium',
    };
  }

  // 2. Coupon (check before food so 喜茶满50减15券 doesn't match pickup_food)
  const couponCodeMatch = input.match(/(?:兑换码|券码|口令)[：:\s为是]*([A-Za-z0-9_-]{4,24})/);
  if (/优惠券|满\s*\d+\s*减\s*\d+|代金券|折扣券|兑换码|券码|电子券/.test(input)) {
    const expMatch = input.match(/(?:有效期至|至|截止)\s*(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}月\d{1,2}日)/);
    return {
      category: 'coupon',
      title: input.split(/[，。,；;]/)[0].slice(0, 32),
      primaryCode: couponCodeMatch?.[1]?.trim(),
      expiresText: expMatch ? `${expMatch[1]} 到期` : undefined,
      confidence: couponCodeMatch ? 'high' : 'medium',
    };
  }

  // 3. Urgent notice (check before schedule/train)
  if (/紧急|停水|停电|检修|预警|延误|取消通知|物业通知/.test(input)) {
    return {
      category: 'urgent',
      title: input.slice(0, 40),
      timeText: detectedTime,
      confidence: 'medium',
    };
  }

  // 4. Ride-hailing (打车/网约车/车牌)
  const plateMatch = input.match(/([京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-Z][·•\s-]?[A-Z0-9]{5,6})/);
  if (/滴滴|高德打车|网约车|快车|专车|出租车|已接单|上车点|司机/.test(input) || plateMatch) {
    const code = plateMatch ? plateMatch[1].replace(/\s+/g, '') : undefined;
    const locMatch = input.match(/(?:到达|上车点[：:\s]*|前往)([^，。,；;]+)/);
    return {
      category: 'ride',
      primaryCode: code,
      timeText: detectedTime,
      location: locMatch?.[1]?.trim(),
      title: code ? `网约车 ${code}` : input.slice(0, 32),
      confidence: plateMatch ? 'high' : 'medium',
    };
  }

  // 5. Parcel pickup (取件码/驿站/丰巢/快递)
  const parcelCodeMatch = input.match(
    /(?:取件码|提取码|凭|开箱码)[：:\s为是]*([A-Za-z0-9]+(?:-[A-Za-z0-9]+){0,3})|\b(\d{1,2}-\d{1,2}-\d{3,5})\b/
  );
  if (
    /取件码|菜鸟|驿站|丰巢|快递|包裹|韵达|圆通|申通|中通|顺丰|极兔|京东快递/.test(input) ||
    parcelCodeMatch?.[2]
  ) {
    const code = (parcelCodeMatch?.[1] || parcelCodeMatch?.[2])?.trim();
    const locMatch = input.match(/(?:已到|到达|至|在)([^，。,；;]*?(?:驿站|丰巢|快递柜|菜鸟|自提点|代收点|门店)[^，。,；;]*)/);
    return {
      category: 'pickup_parcel',
      primaryCode: code,
      location: locMatch?.[1]?.trim(),
      timeText: detectedTime,
      title: locMatch?.[1]?.trim() || '快递包裹待取',
      confidence: code ? 'high' : 'medium',
    };
  }

  // 6. Food / Drink pickup (取餐码/咖啡/奶茶/外卖自提)
  const foodCodeMatch = input.match(/(?:取餐码|取单号|单号|凭号)[：:\s为是]*([A-Za-z]?\d{2,5})/i);
  if (/取餐码|瑞幸|星巴克|喜茶|奈雪|霸王茶姬|茶百道|蜜雪|麦当劳|肯德基|外卖|自提柜|出餐/.test(input)) {
    const code = foodCodeMatch?.[1]?.toUpperCase();
    const brandMatch = input.match(/(瑞幸咖啡|瑞幸|星巴克|喜茶|奈雪|霸王茶姬|茶百道|蜜雪冰城|麦当劳|肯德基|Manner|库迪)/i);
    return {
      category: 'pickup_food',
      primaryCode: code,
      title: brandMatch ? `${brandMatch[1]}取餐` : '取餐自提',
      timeText: detectedTime,
      confidence: code ? 'high' : 'medium',
    };
  }

  // 7. Queue number (排队/叫号/等位)
  const queueCodeMatch = input.match(/(?:号牌|排队号|排号|您的号码)[：:\s为是]*([A-Z]\d{2,4}|\d{2,4})/i);
  if (/排队|叫号|等位|前方还有|过号|小桌|大桌|中桌/.test(input)) {
    const code = queueCodeMatch?.[1]?.toUpperCase();
    return {
      category: 'queue',
      primaryCode: code,
      title: code ? `排队叫号 ${code}` : '排队等位',
      timeText: detectedTime,
      confidence: code ? 'high' : 'medium',
    };
  }

  // 8. Movie ticket (电影票/影厅/取票码)
  const movieTitleMatch = input.match(/《([^》]+)》/);
  const movieCodeMatch = input.match(/(?:取票码|验证码|兑换码)[：:\s为是]*([\d\s]{4,12})/);
  if (/电影|影城|影厅|排\d+座|淘票票|猫眼|IMAX/.test(input) || movieTitleMatch) {
    return {
      category: 'movie',
      title: movieTitleMatch ? `《${movieTitleMatch[1]}》` : input.slice(0, 32),
      primaryCode: movieCodeMatch?.[1]?.trim(),
      timeText: detectedTime,
      confidence: movieTitleMatch || movieCodeMatch ? 'high' : 'medium',
    };
  }

  // 9. Concert / Exhibition (演出/演唱会/音乐会/大麦)
  if (/演唱会|音乐会|话剧|展览|大麦|演出|音乐节|剧院|体育馆|实名制/.test(input)) {
    const seatMatch = input.match(/((?:一层|二层|三层|看台|内场|池座)?\s*\d{1,2}排\d{1,2}座)/);
    return {
      category: 'concert',
      title: input.slice(0, 32),
      timeText: detectedTime,
      seatOrSlot: seatMatch?.[1]?.trim(),
      confidence: 'medium',
    };
  }

  // 10. Flight (航班/机票/航站楼/MU5102/CA1234)
  const flightMatch = input.match(/\b([A-Z]{2}\d{3,4})\b/i);
  if (
    /机票|航班|登机口|航站楼|起飞|值机|机场|东航|南航|国航|海航|厦航/.test(input) ||
    (flightMatch && !/^[GDCTZK]\d{2,4}$/i.test(flightMatch[1]))
  ) {
    const code = flightMatch ? flightMatch[1].toUpperCase() : undefined;
    const gateMatch = input.match(/(登机口\s*[A-Z0-9]+)/i);
    const termMatch = input.match(/(T[1-3])/i);
    const seatMatch = input.match(/(座位\s*\d{1,2}[A-K])/i);
    const seatOrSlot = [termMatch?.[1]?.toUpperCase(), gateMatch?.[1], seatMatch?.[1]].filter(Boolean).join(' · ') || undefined;
    return {
      category: 'flight',
      primaryCode: code,
      timeText: detectedTime,
      seatOrSlot,
      title: code ? `${code} 航班` : input.slice(0, 32),
      confidence: flightMatch ? 'high' : 'medium',
    };
  }

  // 11. Train (高铁/火车票/12306/G1234/D567 — require at least 2 digits to skip T2/T3 buildings)
  const trainMatch = input.match(/(?:^|[\s，。,；;])([GDCTZKYL]\d{2,4})(?=次|[\s，。,；;]|$)/i);
  if (/12306|火车票|高铁|动车|检票口|车次|\d{2}车\d{2}[A-F]/i.test(input) || trainMatch) {
    const code = trainMatch ? trainMatch[1].toUpperCase() : undefined;
    const seatMatch = input.match(/(\d{1,2}车\s*\d{1,2}[A-F]?号?)/i);
    const gateMatch = input.match(/(检票口\s*[A-Z0-9]+|\d{1,2}[AB]检票口)/i);
    const seatOrSlot = [seatMatch?.[1], gateMatch?.[1]].filter(Boolean).join(' · ') || undefined;
    return {
      category: 'train',
      primaryCode: code,
      timeText: detectedTime,
      seatOrSlot,
      title: code ? `${code} 次列车` : input.slice(0, 32),
      confidence: trainMatch ? 'high' : 'medium',
    };
  }

  // 12. Schedule (会议/日程/预约 + location)
  if (/会议|评审|面试|预约|聚餐|活动|地点|会议室/.test(input)) {
    const locMatch = input.match(/(?:地点|地址)[：:\s]*([^，。,；;]+)/);
    return {
      category: 'schedule',
      title: input.split(/[，。,；;]/)[0].slice(0, 40),
      timeText: detectedTime,
      location: locMatch?.[1]?.trim(),
      confidence: detectedTime ? 'high' : 'medium',
    };
  }

  // 13. Note (灵感/笔记/随想 or long text with no time/action)
  if (/笔记|随想|备忘|摘抄|灵感|总结/.test(input) || (input.length > 55 && !detectedTime)) {
    return {
      category: 'note',
      title: input.slice(0, 28),
      summary: input,
      confidence: 'low',
    };
  }

  // 14. Default Todo
  return {
    category: 'todo',
    title: input.slice(0, 50),
    timeText: detectedTime,
    confidence: detectedTime ? 'medium' : 'low',
  };
}
