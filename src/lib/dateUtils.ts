import type { SparkItem } from '../types';

export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function formatDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function parseDateKey(key: string): Date | null {
  const m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d, 12, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
    return null;
  }
  return date;
}

export function extractTimePart(text: string): string {
  if (!text) return '';
  const m = text.match(/(?:上午|下午|晚上|早上)?\s*(\d{1,2})[:：](\d{2})/);
  if (!m) return '';
  let hour = Number(m[1]);
  const minute = Number(m[2]);
  if (minute > 59 || hour > 23) return '';
  if (/(下午|晚上)/.test(m[0]) && hour >= 1 && hour < 12) {
    hour += 12;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function extractDateKeyFromText(text: string, today = new Date()): string | null {
  if (!text || !text.trim()) return null;

  // 1. Full YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD / YYYY年M月D日
  const fullMatch = text.match(/(\d{4})[-/年.](\d{1,2})[-/月.](\d{1,2})日?/);
  if (fullMatch) {
    const key = `${fullMatch[1]}-${fullMatch[2].padStart(2, '0')}-${fullMatch[3].padStart(2, '0')}`;
    if (parseDateKey(key)) return key;
  }

  // 2. Chinese M月D日 (roll to next year if >180 days in the past)
  const mdZhMatch = text.match(/(\d{1,2})月(\d{1,2})日?/);
  if (mdZhMatch) {
    const mo = Number(mdZhMatch[1]);
    const day = Number(mdZhMatch[2]);
    if (mo >= 1 && mo <= 12 && day >= 1 && day <= 31) {
      let year = today.getFullYear();
      const candidate = new Date(year, mo - 1, day, 12, 0, 0);
      const diffDays = (candidate.getTime() - today.getTime()) / 86_400_000;
      if (diffDays < -180) {
        year += 1;
      }
      const key = `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (parseDateKey(key)) return key;
    }
  }

  // 3. Relative Chinese keywords
  if (/(今天|今日|今晚|现已|进行中)/.test(text)) {
    return formatDateKey(today);
  }
  if (/(明天|明日)/.test(text)) {
    return formatDateKey(addDays(today, 1));
  }
  if (/(后天)/.test(text)) {
    return formatDateKey(addDays(today, 2));
  }

  // 4. 下周X (must check before 本周X / 周X)
  const weekMap: Record<string, number> = {
    日: 0,
    天: 0,
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
  };
  const nextWeekMatch = text.match(/下(?:周|星期)([一二三四五六日天])/);
  if (nextWeekMatch) {
    const targetDay = weekMap[nextWeekMatch[1]];
    const todayDay = today.getDay() === 0 ? 7 : today.getDay();
    const targetMondayOffset = targetDay === 0 ? 7 : targetDay;
    const daysToNextMonday = 8 - todayDay;
    return formatDateKey(addDays(today, daysToNextMonday + (targetMondayOffset - 1)));
  }

  const weekMatch = text.match(/(?:本周|这周|周|星期)([一二三四五六日天])/);
  if (weekMatch) {
    const targetDay = weekMap[weekMatch[1]];
    let diff = targetDay - today.getDay();
    if (diff < 0) diff += 7;
    return formatDateKey(addDays(today, diff));
  }

  // 5. Numeric MM/DD or MM-DD (avoid matching parcel codes like 4-2-3081)
  const mdNumMatch = text.match(/(?<![\d-])(\d{1,2})[/.-](\d{1,2})(?![\d-])/);
  if (mdNumMatch) {
    const mo = Number(mdNumMatch[1]);
    const day = Number(mdNumMatch[2]);
    if (mo >= 1 && mo <= 12 && day >= 1 && day <= 31) {
      let year = today.getFullYear();
      const candidate = new Date(year, mo - 1, day, 12, 0, 0);
      const diffDays = (candidate.getTime() - today.getTime()) / 86_400_000;
      if (diffDays < -180) year += 1;
      const key = `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (parseDateKey(key)) return key;
    }
  }

  return null;
}

export function composeTimeText(dateKey: string, timePart = ''): string {
  const cleanDate = dateKey.trim();
  const cleanTime = timePart.trim();
  if (!cleanDate && !cleanTime) return '';
  if (cleanDate && cleanTime) return `${cleanDate} ${cleanTime}`;
  return cleanDate || cleanTime;
}

export function formatFriendlyDateLabel(dateKey: string, today = new Date()): string {
  const d = parseDateKey(dateKey);
  if (!d) return dateKey;
  const todayKey = formatDateKey(today);
  const tomorrowKey = formatDateKey(addDays(today, 1));
  const afterKey = formatDateKey(addDays(today, 2));
  const base = `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS[d.getDay()]}`;
  if (dateKey === todayKey) return `今天 · ${base}`;
  if (dateKey === tomorrowKey) return `明天 · ${base}`;
  if (dateKey === afterKey) return `后天 · ${base}`;
  return d.getFullYear() === today.getFullYear() ? base : `${d.getFullYear()}年${base}`;
}

export function formatFriendlyTime(rawText: string, today = new Date()): string {
  if (!rawText) return '';
  const m = rawText.trim().match(/^(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?$/);
  if (!m) return rawText;
  const dateKey = m[1];
  const timePart = m[2] || '';
  const d = parseDateKey(dateKey);
  if (!d) return rawText;
  const todayKey = formatDateKey(today);
  const tomorrowKey = formatDateKey(addDays(today, 1));
  const afterKey = formatDateKey(addDays(today, 2));
  let prefix = `${d.getMonth() + 1}月${d.getDate()}日`;
  if (dateKey === todayKey) prefix = '今天';
  else if (dateKey === tomorrowKey) prefix = '明天';
  else if (dateKey === afterKey) prefix = '后天';
  else if (d.getFullYear() !== today.getFullYear()) prefix = `${d.getFullYear()}年${prefix}`;
  return timePart ? `${prefix} ${timePart}` : prefix;
}

export function inferItemDateKey(item: Pick<SparkItem, 'timeText' | 'expiresText' | 'createdAtMs'>, today = new Date()): string {
  const fromTime = extractDateKeyFromText(item.timeText || '', today);
  if (fromTime) return fromTime;
  const fromExp = extractDateKeyFromText(item.expiresText || '', today);
  if (fromExp) return fromExp;
  return formatDateKey(new Date(item.createdAtMs));
}
