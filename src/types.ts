export type SparkCategory =
  | 'todo'
  | 'schedule'
  | 'note'
  | 'pickup_parcel'
  | 'pickup_food'
  | 'parking'
  | 'ride'
  | 'train'
  | 'flight'
  | 'movie'
  | 'concert'
  | 'coupon'
  | 'queue'
  | 'urgent';

export type SparkPriority = 'low' | 'normal' | 'high';
export type SparkStatus = 'active' | 'completed' | 'archived';
export type SparkSourceType = 'text' | 'image' | 'voice' | 'manual' | 'sample';
export type ReviewPeriod = 'day' | 'week' | 'month';
export type ThemePreference = 'system' | 'light' | 'dark';
export type AssistantTone = 'concise' | 'warm' | 'structured';

export interface SparkItem {
  id: string;
  ownerId: string;
  category: SparkCategory;
  title: string;
  summary: string;
  primaryCode: string;
  secondaryInfo: string;
  location: string;
  provider: string;
  seatOrSlot: string;
  timeText: string;
  expiresText: string;
  priority: SparkPriority;
  status: SparkStatus;
  pinned: boolean;
  tags: string[];
  rawText: string;
  sourceType: SparkSourceType;
  actionLabel: string;
  focusMinutes: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SparkDraft {
  category: SparkCategory;
  title: string;
  summary: string;
  primaryCode: string;
  secondaryInfo: string;
  location: string;
  provider: string;
  seatOrSlot: string;
  timeText: string;
  expiresText: string;
  priority: SparkPriority;
  tags: string[];
  actionLabel: string;
  rawText: string;
  sourceType: SparkSourceType;
  pinned?: boolean;
}

export interface FocusSession {
  id: string;
  ownerId: string;
  sparkId: string;
  taskTitle: string;
  category: string;
  durationMinutes: number;
  mode: 'countdown' | 'stopwatch';
  dateKey: string;
  note: string;
  createdAtMs: number;
}

export interface FocusReview {
  id: string;
  ownerId: string;
  period: ReviewPeriod;
  periodKey: string;
  totalMinutes: number;
  sessionCount: number;
  reflection: string;
  createdAtMs: number;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  dailyFocusGoalMin: number;
  defaultFocusMin: number;
}

export interface ManageAction {
  id: string;
  action: 'update' | 'complete' | 'archive' | 'delete';
  reason: string;
  patch: {
    timeText?: string;
    priority?: SparkPriority;
    status?: SparkStatus;
    pinned?: boolean;
    title?: string;
  };
}

export type AppTab = 'history' | 'todo' | 'calendar' | 'settings';
