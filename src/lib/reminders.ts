import type { SparkItem } from '../types';
import { extractDateKeyFromText, extractTimePart, formatFriendlyTime, parseDateKey } from './dateUtils';

const NOTIFIED_STORAGE_KEY = 'cuebox_notified_v1';
const REMINDER_ENABLED_KEY = 'cuebox_reminders_enabled_v1';

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsLocalDateTime(date: Date): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T${pad2(date.getHours())}${pad2(date.getMinutes())}00`;
}

function formatIcsDateOnly(date: Date): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
}

export function buildIcsContent(item: SparkItem, leadMinutes = 15): string | null {
  const today = new Date();
  const dateKey =
    extractDateKeyFromText(item.timeText || '', today) ||
    extractDateKeyFromText(item.expiresText || '', today);
  if (!dateKey) return null;

  const baseDate = parseDateKey(dateKey);
  if (!baseDate) return null;

  const timePart = extractTimePart(item.timeText || '');
  const now = new Date();
  const dtStamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

  const summary = escapeIcsText(
    item.primaryCode ? `${item.title} (${item.primaryCode})` : item.title
  );
  const descParts = [
    item.summary,
    item.primaryCode ? `关键码：${item.primaryCode}` : '',
    item.seatOrSlot ? `座位/区域：${item.seatOrSlot}` : '',
    item.expiresText ? `有效期：${item.expiresText}` : '',
  ].filter(Boolean);
  const description = escapeIcsText(descParts.join('\n'));
  const location = escapeIcsText(item.location || '');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CueBox//Reminder//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${item.id}@cuebox`,
    `DTSTAMP:${dtStamp}`,
  ];

  if (timePart) {
    const [hh, mm] = timePart.split(':').map(Number);
    const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), hh, mm, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    lines.push(`DTSTART:${formatIcsLocalDateTime(start)}`);
    lines.push(`DTEND:${formatIcsLocalDateTime(end)}`);
  } else {
    const nextDay = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(baseDate)}`);
    lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(nextDay)}`);
  }

  lines.push(`SUMMARY:${summary}`);
  if (location) lines.push(`LOCATION:${location}`);
  if (description) lines.push(`DESCRIPTION:${description}`);

  // Alarm: 15 minutes before for timed events, 09:00 same day for all-day events
  lines.push('BEGIN:VALARM');
  lines.push('ACTION:DISPLAY');
  lines.push(`DESCRIPTION:${summary}`);
  if (timePart) {
    lines.push(`TRIGGER:-PT${Math.max(0, leadMinutes)}M`);
  } else {
    lines.push('TRIGGER:PT9H');
  }
  lines.push('END:VALARM');

  lines.push('END:VEVENT');
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsFile(item: SparkItem, leadMinutes = 15): boolean {
  const ics = buildIcsContent(item, leadMinutes);
  if (!ics) return false;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = (item.title || 'cuebox-event').replace(/[\\/:*?"<>|]/g, '_').slice(0, 32);
  a.download = `${safeName}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function itemHasCalendarDate(item: SparkItem): boolean {
  const today = new Date();
  return Boolean(
    extractDateKeyFromText(item.timeText || '', today) ||
      extractDateKeyFromText(item.expiresText || '', today)
  );
}

export function loadReminderEnabled(): boolean {
  try {
    return localStorage.getItem(REMINDER_ENABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveReminderEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(REMINDER_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

function getNotifiedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveNotifiedMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function clearNotifiedForItem(itemId: string): void {
  const map = getNotifiedMap();
  if (map[itemId]) {
    delete map[itemId];
    saveNotifiedMap(map);
  }
}

export function markItemNotified(item: SparkItem): void {
  const map = getNotifiedMap();
  map[item.id] = `${item.timeText || ''}|${item.expiresText || ''}`;
  saveNotifiedMap(map);
}

export function getDueReminders(items: SparkItem[], now = new Date()): SparkItem[] {
  const notified = getNotifiedMap();
  const nowMs = now.getTime();
  const windowMs = 15 * 60 * 1000; // fire if due within last 15 minutes

  return items.filter((item) => {
    if (item.status !== 'active') return false;
    const signature = `${item.timeText || ''}|${item.expiresText || ''}`;
    if (notified[item.id] === signature) return false;

    const dateKey = extractDateKeyFromText(item.timeText || '', now);
    if (!dateKey) return false;
    const timePart = extractTimePart(item.timeText || '');
    if (!timePart) return false;

    const d = parseDateKey(dateKey);
    if (!d) return false;
    const [hh, mm] = timePart.split(':').map(Number);
    const dueMs = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0).getTime();

    return nowMs >= dueMs && nowMs - dueMs <= windowMs;
  });
}

export async function showReminderNotification(item: SparkItem): Promise<boolean> {
  if (getNotificationPermission() !== 'granted') return false;
  const bodyParts = [
    formatFriendlyTime(item.timeText),
    item.location,
    item.primaryCode ? `码号：${item.primaryCode}` : '',
  ].filter(Boolean);
  const title = `CueBox 提醒：${item.title}`;
  const body = bodyParts.join(' · ') || '到了你设定的时间';

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: './pwa-192x192.png',
          badge: './icon.svg',
          tag: `cuebox-${item.id}`,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: './pwa-192x192.png',
      tag: `cuebox-${item.id}`,
    });
    return true;
  } catch {
    return false;
  }
}
