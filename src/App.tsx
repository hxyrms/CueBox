import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Check,
  Plus,
  Search,
  Settings,
  Sparkles,
  Ticket,
  Timer,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnboardingView } from './components/OnboardingView';
import { CaptureModal } from './components/CaptureModal';
import { SparkCard } from './components/SparkCard';
import { SparkDetailModal } from './components/SparkDetailModal';
import { CalendarView } from './components/CalendarView';
import { ManageModal } from './components/ManageModal';
import { WalletView } from './components/WalletView';
import { FocusView } from './components/FocusView';
import { AccountView } from './components/AccountView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { formatDateKey, LIVE_CATEGORIES, SCENE_MAP } from './constants/scenes';
import { extractDateKeyFromText, formatFriendlyTime } from './lib/dateUtils';
import {
  clearNotifiedForItem,
  getDueReminders,
  loadReminderEnabled,
  markItemNotified,
  showReminderNotification,
} from './lib/reminders';
import { useAssistantTone, useTheme } from './hooks/useTheme';
import {
  addSparkFocusMinutes,
  auth,
  createFocusReview,
  createFocusSession,
  createSafeId,
  createSpark,
  ensureUserProfile,
  removeSpark,
  signInWithGoogle,
  signOutUser,
  subscribeFocusReviews,
  subscribeFocusSessions,
  subscribeSparks,
  toggleSparkStatusPin,
  updateSparkDetails,
  updateUserProfile,
} from './lib/firebase';
import {
  buildStarterDemoSessions,
  buildStarterDemoSparks,
  clearLocalData,
  hasCompletedOnboarding,
  loadLocalProfile,
  loadLocalReviews,
  loadLocalSessions,
  loadLocalSparks,
  markOnboarded,
  saveLocalProfile,
  saveLocalReviews,
  saveLocalSessions,
  saveLocalSparks,
} from './lib/localStore';
import type {
  AppTab,
  FocusReview,
  FocusSession,
  ManageAction,
  ReviewPeriod,
  SparkCategory,
  SparkDraft,
  SparkItem,
  UserProfile,
} from './types';

type ScopeFilter = 'all' | 'ticket' | 'live' | 'todo' | 'schedule' | 'note';
type StatusFilter = 'all' | 'active' | 'done';

const TICKET_CATEGORIES: SparkCategory[] = ['train', 'flight', 'movie', 'concert', 'coupon'];

const SCOPE_OPTIONS: Array<{ id: ScopeFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'ticket', label: '票券' },
  { id: 'live', label: '临时码' },
  { id: 'todo', label: '待办' },
  { id: 'schedule', label: '日程' },
  { id: 'note', label: '笔记' },
];

const STATUS_OPTIONS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'active', label: '未处理' },
  { id: 'done', label: '已处理' },
  { id: 'all', label: '全部' },
];

function AppShell() {
  const { theme, setTheme } = useTheme();
  const { tone: assistantTone, setTone: setAssistantTone } = useAssistantTone();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(() => !hasCompletedOnboarding());
  const [activeTab, setActiveTab] = useState<AppTab>('history');
  const [historySubView, setHistorySubView] = useState<'list' | 'wallet'>('list');
  const [todoSubView, setTodoSubView] = useState<'list' | 'focus'>('list');

  const [sparks, setSparks] = useState<SparkItem[]>(() => {
    const saved = loadLocalSparks();
    return saved.length > 0 ? saved : buildStarterDemoSparks();
  });
  const [sessions, setSessions] = useState<FocusSession[]>(() => {
    const saved = loadLocalSessions();
    return saved.length > 0 ? saved : buildStarterDemoSessions();
  });
  const [reviews, setReviews] = useState<FocusReview[]>(() => loadLocalReviews());
  const [profile, setProfile] = useState<UserProfile>(() => loadLocalProfile());
  const [localDraftCount, setLocalDraftCount] = useState(() => loadLocalSparks().length);

  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');

  const [captureOpen, setCaptureOpen] = useState(false);
  const [capturePreset, setCapturePreset] = useState('');
  const [captureDateKey, setCaptureDateKey] = useState('');
  const [calendarSelectedKey, setCalendarSelectedKey] = useState(() => formatDateKey());
  const [manageOpen, setManageOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<SparkItem | null>(null);
  const [focusLinkedSpark, setFocusLinkedSpark] = useState<SparkItem | null>(null);
  const [toast, setToast] = useState('');
  const [syncError, setSyncError] = useState('');

  const showToast = (msg: string, durationMs = 2400) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), durationMs);
  };

  // Due reminder check while app is open (in-app toast + optional browser notification)
  useEffect(() => {
    const checkDue = () => {
      const due = getDueReminders(sparks);
      if (due.length === 0) return;
      const notifyBrowser = loadReminderEnabled();
      due.forEach((item) => {
        markItemNotified(item);
        const label = formatFriendlyTime(item.timeText);
        showToast(`提醒：${item.title}${label ? `（${label}）` : ''}`, 6000);
        if (notifyBrowser) {
          void showReminderNotification(item);
        }
      });
    };
    checkDue();
    const timer = window.setInterval(checkDue, 30_000);
    return () => window.clearInterval(timer);
  }, [sparks]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Firestore subscriptions when signed in
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady) return;
    if (!uid || !user) {
      const savedSparks = loadLocalSparks();
      const savedSessions = loadLocalSessions();
      setSparks(savedSparks.length > 0 ? savedSparks : buildStarterDemoSparks());
      setSessions(savedSessions.length > 0 ? savedSessions : buildStarterDemoSessions());
      setReviews(loadLocalReviews());
      setProfile(loadLocalProfile());
      setLocalDraftCount(savedSparks.length);
      setSyncError('');
      return;
    }

    let cancelled = false;
    ensureUserProfile(user)
      .then((loaded) => {
        if (!cancelled) setProfile(loaded);
      })
      .catch((err) => {
        if (!cancelled) setSyncError(err instanceof Error ? err.message : '账户初始化失败');
      });

    const unsubSparks = subscribeSparks(
      uid,
      (list) => setSparks(list),
      (err) => setSyncError(err.message)
    );
    const unsubSessions = subscribeFocusSessions(
      uid,
      (list) => setSessions(list),
      (err) => setSyncError(err.message)
    );
    const unsubReviews = subscribeFocusReviews(
      uid,
      (list) => setReviews(list),
      (err) => setSyncError(err.message)
    );

    return () => {
      cancelled = true;
      unsubSparks();
      unsubSessions();
      unsubReviews();
    };
  }, [authReady, uid, user]);

  // Persist local mode mutations cleanly
  const updateLocalSparks = (updater: (prev: SparkItem[]) => SparkItem[]) => {
    setSparks((prev) => {
      const next = updater(prev);
      saveLocalSparks(next);
      setLocalDraftCount(next.length);
      return next;
    });
  };

  const handleEnterWorkspace = () => {
    markOnboarded();
    setShowOnboarding(false);
  };

  const handleOpenCapture = (preset?: string, dateKey?: string) => {
    setCapturePreset(preset || '');
    setCaptureDateKey(dateKey || '');
    setCaptureOpen(true);
  };

  const handleSaveDrafts = async (drafts: SparkDraft[]) => {
    if (uid) {
      await Promise.all(drafts.map((d) => createSpark(uid, d)));
    } else {
      const now = Date.now();
      const created: SparkItem[] = drafts.map((draft, i) => ({
        id: createSafeId(`sp${i}`),
        ownerId: 'local',
        category: draft.category,
        title: draft.title,
        summary: draft.summary,
        primaryCode: draft.primaryCode,
        secondaryInfo: draft.secondaryInfo,
        location: draft.location,
        provider: draft.provider,
        seatOrSlot: draft.seatOrSlot,
        timeText: draft.timeText,
        expiresText: draft.expiresText,
        priority: draft.priority,
        status: 'active',
        pinned:
          typeof draft.pinned === 'boolean'
            ? draft.pinned
            : LIVE_CATEGORIES.includes(draft.category),
        tags: draft.tags || [],
        rawText: draft.rawText || '',
        sourceType: draft.sourceType || 'text',
        actionLabel: draft.actionLabel || '查看详情',
        focusMinutes: 0,
        createdAtMs: now - i,
        updatedAtMs: now - i,
      }));
      updateLocalSparks((prev) => [...created, ...prev]);
    }

    const firstDateKey = drafts
      .map((d) => extractDateKeyFromText(d.timeText || '') || extractDateKeyFromText(d.expiresText || ''))
      .find((k): k is string => Boolean(k));
    if (firstDateKey) {
      setCalendarSelectedKey(firstDateKey);
    }

    handleEnterWorkspace();
    showToast(`已保存 ${drafts.length} 条卡片${uid ? '到云端' : '到本地'}`);
  };

  const handleApplyManageActions = async (actions: ManageAction[]) => {
    const itemMap = new Map(sparks.map((s) => [s.id, s]));
    let appliedCount = 0;

    if (uid) {
      const tasks: Array<Promise<void>> = [];
      for (const act of actions) {
        const target = itemMap.get(act.id);
        if (!target) continue;
        if (act.action === 'delete') {
          tasks.push(removeSpark(uid, act.id));
          appliedCount += 1;
          continue;
        }
        if (target.status === 'archived') continue;
        const patch: Parameters<typeof updateSparkDetails>[2] = { ...act.patch };
        if (act.action === 'complete') patch.status = 'completed';
        if (act.action === 'archive') {
          patch.status = 'archived';
          patch.pinned = false;
        }
        tasks.push(updateSparkDetails(uid, act.id, patch));
        appliedCount += 1;
      }
      await Promise.all(tasks);
    } else {
      const deleteIds = new Set(actions.filter((a) => a.action === 'delete').map((a) => a.id));
      const updateMap = new Map<string, ManageAction>();
      actions.forEach((a) => {
        if (a.action !== 'delete') updateMap.set(a.id, a);
      });
      updateLocalSparks((prev) =>
        prev
          .filter((s) => {
            if (deleteIds.has(s.id)) {
              appliedCount += 1;
              return false;
            }
            return true;
          })
          .map((s) => {
            const act = updateMap.get(s.id);
            if (!act || s.status === 'archived') return s;
            appliedCount += 1;
            const nextStatus =
              act.action === 'complete'
                ? 'completed'
                : act.action === 'archive'
                  ? 'archived'
                  : act.patch.status || s.status;
            const nextPinned =
              act.action === 'archive'
                ? false
                : typeof act.patch.pinned === 'boolean'
                  ? act.patch.pinned
                  : s.pinned;
            return {
              ...s,
              title: act.patch.title ?? s.title,
              timeText: act.patch.timeText ?? s.timeText,
              priority: act.patch.priority ?? s.priority,
              status: nextStatus,
              pinned: nextPinned,
              updatedAtMs: Date.now(),
            };
          })
      );
    }

    showToast(`已执行 ${appliedCount} 项批量变更`);
  };

  const handleToggleComplete = async (item: SparkItem) => {
    if (item.status === 'archived') return;
    const nextStatus = item.status === 'completed' ? 'active' : 'completed';
    if (uid) {
      await toggleSparkStatusPin(uid, item.id, { status: nextStatus });
    } else {
      updateLocalSparks((prev) =>
        prev.map((s) =>
          s.id === item.id ? { ...s, status: nextStatus, updatedAtMs: Date.now() } : s
        )
      );
    }
    showToast(nextStatus === 'completed' ? '已标记完成' : '已恢复为进行中');
  };

  const handleTogglePin = async (item: SparkItem) => {
    if (item.status === 'archived') return;
    const nextPin = !item.pinned;
    if (uid) {
      await toggleSparkStatusPin(uid, item.id, { pinned: nextPin });
    } else {
      updateLocalSparks((prev) =>
        prev.map((s) =>
          s.id === item.id ? { ...s, pinned: nextPin, updatedAtMs: Date.now() } : s
        )
      );
    }
    setDetailItem((prev) => (prev && prev.id === item.id ? { ...prev, pinned: nextPin } : prev));
    showToast(nextPin ? '已置顶到速览' : '已取消置顶');
  };

  const handleUpdateTime = async (item: SparkItem, nextTimeText: string) => {
    clearNotifiedForItem(item.id);
    if (uid) {
      await updateSparkDetails(uid, item.id, { timeText: nextTimeText });
    } else {
      updateLocalSparks((prev) =>
        prev.map((s) =>
          s.id === item.id ? { ...s, timeText: nextTimeText, updatedAtMs: Date.now() } : s
        )
      );
    }
    setDetailItem((prev) => (prev && prev.id === item.id ? { ...prev, timeText: nextTimeText } : prev));
    const linkedDate = extractDateKeyFromText(nextTimeText);
    if (linkedDate) {
      setCalendarSelectedKey(linkedDate);
      showToast(`已更新并同步至 ${linkedDate} 日历`);
    } else {
      showToast('已更新时间');
    }
  };

  const handleArchive = async (item: SparkItem) => {
    if (uid) {
      await toggleSparkStatusPin(uid, item.id, { status: 'archived', pinned: false });
    } else {
      updateLocalSparks((prev) =>
        prev.map((s) =>
          s.id === item.id
            ? { ...s, status: 'archived', pinned: false, updatedAtMs: Date.now() }
            : s
        )
      );
    }
    showToast('已归档');
  };

  const handleDelete = async (item: SparkItem) => {
    if (uid) {
      await removeSpark(uid, item.id);
    } else {
      updateLocalSparks((prev) => prev.filter((s) => s.id !== item.id));
    }
    showToast('已删除卡片');
  };

  const handleStartFocus = (item: SparkItem) => {
    setFocusLinkedSpark(item);
    setTodoSubView('focus');
    setActiveTab('todo');
  };

  const handleSaveSession = async (input: {
    sparkId: string;
    taskTitle: string;
    category: string;
    durationMinutes: number;
    mode: 'countdown' | 'stopwatch';
    dateKey: string;
    note: string;
  }) => {
    if (uid) {
      await createFocusSession(uid, input);
      if (input.sparkId) {
        const target = sparks.find((s) => s.id === input.sparkId);
        if (target && target.status !== 'archived') {
          await addSparkFocusMinutes(uid, target.id, target.focusMinutes + input.durationMinutes);
        }
      }
    } else {
      const nextSession: FocusSession = {
        id: createSafeId('fs'),
        ownerId: 'local',
        ...input,
        createdAtMs: Date.now(),
      };
      setSessions((prev) => {
        const next = [nextSession, ...prev];
        saveLocalSessions(next);
        return next;
      });
      if (input.sparkId) {
        updateLocalSparks((prev) =>
          prev.map((s) =>
            s.id === input.sparkId
              ? { ...s, focusMinutes: s.focusMinutes + input.durationMinutes, updatedAtMs: Date.now() }
              : s
          )
        );
      }
    }
    showToast(`已记录 ${input.durationMinutes} 分钟专注`);
  };

  const handleSaveReview = async (input: {
    period: ReviewPeriod;
    periodKey: string;
    totalMinutes: number;
    sessionCount: number;
    reflection: string;
  }) => {
    if (uid) {
      await createFocusReview(uid, input);
    } else {
      const nextReview: FocusReview = {
        id: createSafeId('rv'),
        ownerId: 'local',
        ...input,
        createdAtMs: Date.now(),
      };
      setReviews((prev) => {
        const next = [nextReview, ...prev];
        saveLocalReviews(next);
        return next;
      });
    }
    showToast('AI 复盘小票已保存');
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('已登录 Google 账号');
    } catch {
      showToast('登录未完成，请重试');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('已退出登录');
  };

  const handleSyncLocalToCloud = async () => {
    if (!uid) return;
    const localItems = loadLocalSparks();
    if (localItems.length === 0) return;
    await Promise.all(
      localItems.map((item) =>
        createSpark(uid, {
          category: item.category,
          title: item.title,
          summary: item.summary,
          primaryCode: item.primaryCode,
          secondaryInfo: item.secondaryInfo,
          location: item.location,
          provider: item.provider,
          seatOrSlot: item.seatOrSlot,
          timeText: item.timeText,
          expiresText: item.expiresText,
          priority: item.priority,
          tags: item.tags,
          rawText: item.rawText,
          sourceType: item.sourceType,
          actionLabel: item.actionLabel,
          pinned: item.pinned,
        })
      )
    );
    clearLocalData();
    setLocalDraftCount(0);
    showToast(`已将 ${localItems.length} 条本地卡片导入云端`);
  };

  const handleUpdateProfile = async (
    patch: Partial<Pick<UserProfile, 'displayName' | 'dailyFocusGoalMin' | 'defaultFocusMin'>>
  ) => {
    const merged = { ...profile, ...patch };
    setProfile(merged);
    if (uid) {
      await updateUserProfile(uid, patch);
    } else {
      saveLocalProfile(merged);
    }
  };

  const handleClearLocalDemo = () => {
    clearLocalData();
    setSparks(buildStarterDemoSparks());
    setSessions(buildStarterDemoSessions());
    setReviews([]);
    setLocalDraftCount(0);
    showToast('已重置本地体验数据');
  };

  // Derived collections for Today view
  const todayKey = formatDateKey(new Date());
  const pinnedLiveItems = useMemo(
    () => sparks.filter((s) => s.status === 'active' && s.pinned),
    [sparks]
  );

  const progressStats = useMemo(() => {
    const nonArchived = sparks.filter((s) => s.status !== 'archived');
    const todos = nonArchived.filter((s) => s.category === 'todo');
    const pool = todos.length > 0 ? todos : nonArchived;
    const completed = pool.filter((s) => s.status === 'completed').length;
    const total = pool.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const todayFocusMin = sessions
      .filter((s) => s.dateKey === todayKey)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    const activeCount = nonArchived.filter((s) => s.status === 'active').length;
    return { completed, total, pct, todayFocusMin, activeCount };
  }, [sparks, sessions, todayKey]);

  const sortSparks = (list: SparkItem[]) => {
    const statusRank = (s: SparkItem['status']) => (s === 'active' ? 0 : s === 'completed' ? 1 : 2);
    const priorityRank = (p: SparkItem['priority']) => (p === 'high' ? 0 : p === 'normal' ? 1 : 2);
    return [...list].sort((a, b) => {
      const sd = statusRank(a.status) - statusRank(b.status);
      if (sd !== 0) return sd;
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const pd = priorityRank(a.priority) - priorityRank(b.priority);
      if (pd !== 0) return pd;
      return b.createdAtMs - a.createdAtMs;
    });
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sparks.filter((item) => {
      if (statusFilter === 'active' && item.status !== 'active') return false;
      if (statusFilter === 'done' && item.status === 'active') return false;

      if (scopeFilter === 'ticket' && !TICKET_CATEGORIES.includes(item.category)) return false;
      if (scopeFilter === 'live' && !LIVE_CATEGORIES.includes(item.category)) return false;
      if (
        (scopeFilter === 'todo' || scopeFilter === 'schedule' || scopeFilter === 'note') &&
        item.category !== scopeFilter
      ) {
        return false;
      }

      if (q) {
        const hay = [
          item.title,
          item.summary,
          item.primaryCode,
          item.location,
          item.provider,
          item.seatOrSlot,
          item.rawText,
          SCENE_MAP[item.category]?.label || '',
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
    return sortSparks(list);
  }, [sparks, searchQuery, scopeFilter, statusFilter]);

  const todoFilteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sparks.filter((item) => {
      if (item.category !== 'todo' && item.category !== 'schedule') return false;
      if (statusFilter === 'active' && item.status !== 'active') return false;
      if (statusFilter === 'done' && item.status === 'active') return false;
      if (q) {
        const hay = [
          item.title,
          item.summary,
          item.location,
          item.provider,
          item.timeText,
          item.rawText,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
    return sortSparks(list);
  }, [sparks, searchQuery, statusFilter]);

  if (showOnboarding) {
    return (
      <>
        <OnboardingView
          onEnterWorkspace={handleEnterWorkspace}
          onStartCapture={(preset) => handleOpenCapture(preset)}
          onSaveDemoCard={(draft) => void handleSaveDrafts([draft])}
        />
        <CaptureModal
          open={captureOpen}
          initialText={capturePreset}
          onClose={() => setCaptureOpen(false)}
          onSaveDrafts={handleSaveDrafts}
        />
        <OfflineIndicator />
      </>
    );
  }

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: typeof Bookmark;
    shape: 'circle' | 'rounded';
  }> = [
    { id: 'history', label: '历史记录', icon: Bookmark, shape: 'circle' },
    { id: 'todo', label: '待办', icon: Check, shape: 'rounded' },
    { id: 'calendar', label: '日历', icon: Calendar, shape: 'rounded' },
    { id: 'settings', label: '设置', icon: Settings, shape: 'circle' },
  ];

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressStats.pct / 100);

  return (
    <div className="min-h-dvh ambient-backdrop text-ink flex flex-col">
      {/* Top Bar Contract: exactly 3 zones (wordmark — 4 nav links — 1 primary action) */}
      <header className="sticky top-0 z-30 border-b border-line header-blur backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 lg:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="text-lg font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent"
          >
            CueBox
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium" aria-label="主导航">
            {navItems.map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === nav.id
                    ? 'text-ink'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {nav.label}
                {activeTab === nav.id && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-[2px] rounded-full bg-accent" />
                )}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => handleOpenCapture()}
            className="inline-flex h-9 lg:h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs sm:text-sm font-medium text-white hover:bg-accent-hover active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Plus size={16} />
            新建 / 识别
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
        {syncError && (
          <div className="mb-5 rounded-2xl bg-rose-500/12 border border-rose-500/30 px-4 py-3 text-xs text-rose-600 dark:text-[#FFA3A3]">
            云端同步提示：{syncError.slice(0, 180)}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-6">
            {/* History Header & Inline Switch (记录 / 票券夹) */}
            <section className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-ink">历史记录</h1>
                <p className="mt-1 text-sm text-ink-secondary">
                  统一查阅全部识别卡片、临时码与票券凭证
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 rounded-xl bg-surface border border-line p-1">
                  <button
                    type="button"
                    onClick={() => setHistorySubView('list')}
                    className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      historySubView === 'list'
                        ? 'bg-accent text-white'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    全部记录
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistorySubView('wallet')}
                    className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      historySubView === 'wallet'
                        ? 'bg-accent text-white'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <Ticket size={13} />
                    票券夹
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setManageOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-surface border border-line px-3.5 text-xs font-medium text-accent hover:border-accent/45 transition-colors whitespace-nowrap"
                >
                  <Sparkles size={14} />
                  AI 管理
                </button>
              </div>
            </section>

            {historySubView === 'wallet' ? (
              <WalletView
                items={sparks}
                onOpenDetail={(it) => setDetailItem(it)}
                onToggleComplete={handleToggleComplete}
                onOpenCapture={() => handleOpenCapture()}
              />
            ) : (
              <>
                {/* Live Pinned Widget Deck */}
                {pinnedLiveItems.length > 0 && (
                  <section>
                    <div className="mb-3 flex items-baseline justify-between gap-4">
                      <h2 className="text-base font-semibold tracking-tight text-ink">
                        置顶速览
                      </h2>
                      <span className="text-xs text-ink-secondary tabular-nums">
                        {pinnedLiveItems.length} 项待看
                      </span>
                    </div>
                    <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible">
                      {pinnedLiveItems.slice(0, 8).map((item) => (
                        <SparkCard
                          key={item.id}
                          item={item}
                          compact
                          onOpen={(it) => setDetailItem(it)}
                          onToggleComplete={handleToggleComplete}
                          onTogglePin={handleTogglePin}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Quick Capture & Search Strip */}
                <section className="rounded-3xl bg-surface border border-line p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenCapture()}
                      className="flex h-12 flex-1 items-center gap-3 rounded-2xl bg-surface-subtle border border-line px-4 text-left text-sm text-ink-muted hover:border-accent/45 hover:text-ink-secondary transition-colors"
                    >
                      <Plus size={18} className="text-accent shrink-0" />
                      <span className="truncate">输入待办、取件码、日程或粘贴截图，支持手动新建与 AI 识别…</span>
                    </button>
                    <div className="relative sm:w-64">
                      <Search
                        size={15}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索码号、标题或地点"
                        className="h-12 w-full rounded-2xl bg-surface-subtle border border-line pl-9 pr-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>
                </section>

                {/* Grouped Scope & Status Filter + Card Feed */}
                <section className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {SCOPE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setScopeFilter(opt.id)}
                          className={`h-9 shrink-0 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            scopeFilter === opt.id
                              ? 'bg-accent text-white'
                              : 'bg-surface border border-line text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 self-start rounded-xl bg-surface border border-line p-1 shrink-0">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStatusFilter(opt.id)}
                          className={`h-7 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                            statusFilter === opt.id
                              ? 'bg-surface-elevated text-ink'
                              : 'text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredItems.length === 0 ? (
                    <div className="rounded-3xl bg-surface border border-line px-6 py-14 text-center">
                      <p className="text-base font-semibold text-ink">当前筛选下暂无卡片</p>
                      <p className="mt-1.5 text-sm text-ink-secondary">
                        点击右上角「新建 / 识别」，随时手动录入或 AI 识别短信截图
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setScopeFilter('all');
                          setStatusFilter('active');
                          setSearchQuery('');
                          handleOpenCapture();
                        }}
                        className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
                      >
                        <Plus size={16} />
                        新建卡片
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                      {filteredItems.map((item) => (
                        <SparkCard
                          key={item.id}
                          item={item}
                          onOpen={(it) => setDetailItem(it)}
                          onToggleComplete={handleToggleComplete}
                          onTogglePin={handleTogglePin}
                          onStartFocus={handleStartFocus}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {activeTab === 'todo' && (
          <div className="space-y-6">
            {/* Today Progress Ring Summary Card with inline 清单 / 专注计时 switch */}
            <section className="rounded-3xl bg-surface border border-line p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                    <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="none"
                        className="stroke-line-strong"
                        strokeWidth="5"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="none"
                        className="stroke-accent transition-all duration-300"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                      />
                    </svg>
                    <span className="absolute font-mono text-xs font-semibold text-ink tabular-nums">
                      {progressStats.pct}%
                    </span>
                  </div>
                  <div>
                    <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink">
                      待办与专注
                    </h1>
                    <p className="mt-0.5 text-xs sm:text-sm text-ink-secondary tabular-nums">
                      已完成 {progressStats.completed}/{progressStats.total} · 待处理 {progressStats.activeCount} 项
                      {progressStats.todayFocusMin > 0 ? ` · 今日专注 ${progressStats.todayFocusMin} 分钟` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded-xl bg-surface-subtle border border-line p-1">
                    <button
                      type="button"
                      onClick={() => setTodoSubView('list')}
                      className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        todoSubView === 'list'
                          ? 'bg-accent text-white'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      待办清单
                    </button>
                    <button
                      type="button"
                      onClick={() => setTodoSubView('focus')}
                      className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        todoSubView === 'focus'
                          ? 'bg-accent text-white'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      <Timer size={13} />
                      专注计时
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setManageOpen(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-surface-elevated border border-line px-3.5 text-xs font-medium text-accent hover:border-accent/45 transition-colors whitespace-nowrap"
                  >
                    <Sparkles size={14} />
                    AI 管理
                  </button>
                </div>
              </div>
            </section>

            {todoSubView === 'focus' ? (
              <FocusView
                items={sparks}
                sessions={sessions}
                reviews={reviews}
                defaultFocusMin={profile.defaultFocusMin}
                dailyGoalMin={profile.dailyFocusGoalMin}
                assistantTone={assistantTone}
                linkedSpark={focusLinkedSpark}
                onClearLinkedSpark={() => setFocusLinkedSpark(null)}
                onSaveSession={handleSaveSession}
                onSaveReview={handleSaveReview}
              />
            ) : (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 rounded-xl bg-surface border border-line p-1">
                    {STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStatusFilter(opt.id)}
                        className={`h-8 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          statusFilter === opt.id
                            ? 'bg-surface-elevated text-ink'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="搜索待办或日程"
                      className="h-10 w-full rounded-xl bg-surface border border-line pl-9 pr-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                {todoFilteredItems.length === 0 ? (
                  <div className="rounded-3xl bg-surface border border-line px-6 py-14 text-center">
                    <p className="text-base font-semibold text-ink">暂无待办或日程</p>
                    <p className="mt-1.5 text-sm text-ink-secondary">
                      点击「新建 / 识别」直接添加待办，或粘贴消息交给 AI 拆解
                    </p>
                    <button
                      type="button"
                      onClick={() => handleOpenCapture()}
                      className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
                    >
                      <Plus size={16} />
                      添加一条待办
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    {todoFilteredItems.map((item) => (
                      <SparkCard
                        key={item.id}
                        item={item}
                        onOpen={(it) => setDetailItem(it)}
                        onToggleComplete={handleToggleComplete}
                        onTogglePin={handleTogglePin}
                        onStartFocus={handleStartFocus}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            items={sparks}
            sessions={sessions}
            selectedDateKey={calendarSelectedKey}
            onSelectDateKey={setCalendarSelectedKey}
            onOpenDetail={(it) => setDetailItem(it)}
            onOpenCaptureForDate={(dateKey) => handleOpenCapture('', dateKey)}
          />
        )}

        {activeTab === 'settings' && (
          <AccountView
            user={user}
            profile={profile}
            sparks={sparks}
            sessions={sessions}
            localDraftCount={localDraftCount}
            theme={theme}
            onChangeTheme={setTheme}
            assistantTone={assistantTone}
            onChangeAssistantTone={setAssistantTone}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncLocalToCloud={handleSyncLocalToCloud}
            onUpdateProfile={handleUpdateProfile}
            onClearLocalDemo={handleClearLocalDemo}
            onReopenOnboarding={() => setShowOnboarding(true)}
          />
        )}
      </main>

      {/* Mobile Floating Quick-Capture Button */}
      <button
        type="button"
        onClick={() => handleOpenCapture()}
        className="fixed bottom-24 right-4 z-30 flex h-13 w-13 items-center justify-center rounded-full bg-accent text-white shadow-lg hover:bg-accent-hover active:scale-95 transition-all lg:hidden"
        aria-label="快速新建或 AI 识别"
      >
        <Sparkles size={21} />
      </button>

      {/* Mobile Floating Capsule Bottom Tab Bar (exactly 4 tabs matching screenshot) */}
      <nav
        className="fixed inset-x-4 bottom-[max(env(safe-area-inset-bottom,0px),10px)] z-40 rounded-full border border-line bottom-nav-blur backdrop-blur-xl shadow-lg p-1.5 lg:hidden"
        aria-label="底部导航"
      >
        <div className="grid grid-cols-4 items-center gap-1">
          {navItems.map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 transition-all ${
                  active
                    ? 'bg-surface-elevated text-accent'
                    : 'text-ink hover:bg-surface-elevated/60'
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center transition-colors ${
                    nav.shape === 'circle' ? 'rounded-full' : 'rounded-md'
                  } ${
                    active
                      ? 'bg-accent text-white'
                      : 'bg-ink text-canvas'
                  }`}
                >
                  <Icon size={14} strokeWidth={2.4} />
                </span>
                <span className="text-[11px] font-medium leading-none tracking-tight whitespace-nowrap">
                  {nav.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Toasts */}
      <CaptureModal
        open={captureOpen}
        initialText={capturePreset}
        initialDateKey={captureDateKey}
        onClose={() => {
          setCaptureOpen(false);
          setCaptureDateKey('');
        }}
        onSaveDrafts={handleSaveDrafts}
      />

      <ManageModal
        open={manageOpen}
        items={sparks}
        onClose={() => setManageOpen(false)}
        onApplyActions={handleApplyManageActions}
      />

      <SparkDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onToggleComplete={handleToggleComplete}
        onTogglePin={handleTogglePin}
        onArchive={handleArchive}
        onDelete={handleDelete}
        onStartFocus={handleStartFocus}
        onUpdateTime={handleUpdateTime}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 lg:bottom-8 z-50 rounded-xl bg-surface border border-line-strong px-4 py-2.5 text-xs font-medium text-ink shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
