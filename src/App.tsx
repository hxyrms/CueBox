import { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  Plus,
  Search,
  Ticket,
  Timer,
  User as UserIcon,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnboardingView } from './components/OnboardingView';
import { CaptureModal } from './components/CaptureModal';
import { SparkCard } from './components/SparkCard';
import { SparkDetailModal } from './components/SparkDetailModal';
import { WalletView } from './components/WalletView';
import { FocusView } from './components/FocusView';
import { AccountView } from './components/AccountView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { LIVE_CATEGORIES, SCENES, SCENE_MAP } from './constants/scenes';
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
  ReviewPeriod,
  SparkCategory,
  SparkDraft,
  SparkItem,
  UserProfile,
} from './types';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(() => !hasCompletedOnboarding());
  const [activeTab, setActiveTab] = useState<AppTab>('today');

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
  const [selectedCategory, setSelectedCategory] = useState<'all' | SparkCategory>('all');
  const [showCompleted, setShowCompleted] = useState(false);

  const [captureOpen, setCaptureOpen] = useState(false);
  const [capturePreset, setCapturePreset] = useState('');
  const [detailItem, setDetailItem] = useState<SparkItem | null>(null);
  const [focusLinkedSpark, setFocusLinkedSpark] = useState<SparkItem | null>(null);
  const [toast, setToast] = useState('');
  const [syncError, setSyncError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), 2400);
  };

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

  const handleOpenCapture = (preset?: string) => {
    setCapturePreset(preset || '');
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

    handleEnterWorkspace();
    showToast(`已保存 ${drafts.length} 条卡片${uid ? '到云端' : '到本地'}`);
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
    setActiveTab('focus');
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
  const pinnedLiveItems = useMemo(
    () => sparks.filter((s) => s.status === 'active' && s.pinned),
    [sparks]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sparks.filter((item) => {
      if (!showCompleted && item.status !== 'active') return false;
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (q) {
        const hay = [
          item.title,
          item.summary,
          item.primaryCode,
          item.location,
          item.provider,
          item.seatOrSlot,
          item.rawText,
          SCENE_MAP[item.category].label,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [sparks, searchQuery, selectedCategory, showCompleted]);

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

  const navItems: Array<{ id: AppTab; label: string; icon: typeof LayoutGrid }> = [
    { id: 'today', label: '速览', icon: LayoutGrid },
    { id: 'wallet', label: '票夹', icon: Ticket },
    { id: 'focus', label: '专注', icon: Timer },
    { id: 'account', label: '我的', icon: UserIcon },
  ];

  return (
    <div className="min-h-dvh ambient-backdrop text-[#F4F3F8] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones (wordmark — 4 nav links — 1 primary action) */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0A0910]/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 lg:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="text-lg font-semibold tracking-tight text-[#F4F3F8] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#6F68F5]"
          >
            RemSpark
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium" aria-label="主导航">
            {navItems.map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === nav.id
                    ? 'text-[#F4F3F8]'
                    : 'text-[#9B97AE] hover:text-[#F4F3F8]'
                }`}
              >
                {nav.label}
                {activeTab === nav.id && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-[2px] rounded-full bg-[#6F68F5]" />
                )}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => handleOpenCapture()}
            className="inline-flex h-9 lg:h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#6F68F5] px-4 text-xs sm:text-sm font-medium text-white hover:bg-[#7E77FA] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Plus size={16} />
            AI 识别
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
        {syncError && (
          <div className="mb-5 rounded-2xl bg-[#FF7575]/12 border border-[#FF7575]/30 px-4 py-3 text-xs text-[#FFA3A3]">
            云端同步提示：{syncError.slice(0, 180)}
          </div>
        )}

        {activeTab === 'today' && (
          <div className="space-y-8">
            {/* Live Pinned Widget Deck (Android Lockscreen / Glance Style) */}
            {pinnedLiveItems.length > 0 && (
              <section>
                <div className="mb-3 flex items-baseline justify-between gap-4">
                  <h1 className="text-xl font-semibold tracking-tight text-[#F4F3F8]">
                    置顶速览
                  </h1>
                  <span className="text-xs text-[#9B97AE] tabular-nums">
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

            {/* Quick Capture Strip */}
            <section className="rounded-3xl bg-[#15131F] border border-white/8 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenCapture()}
                  className="flex h-12 flex-1 items-center gap-3 rounded-2xl bg-[#0D0C14] border border-white/8 px-4 text-left text-sm text-[#78738B] hover:border-[#6F68F5]/45 hover:text-[#A29DB6] transition-colors"
                >
                  <Plus size={18} className="text-[#8C86FF] shrink-0" />
                  <span className="truncate">粘贴快递短信、日程消息、截图或语音，交给 AI 识别…</span>
                </button>
                <div className="relative sm:w-64">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78738B]"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索码号、标题或地点"
                    className="h-12 w-full rounded-2xl bg-[#0D0C14] border border-white/8 pl-9 pr-3.5 text-sm text-[#F4F3F8] placeholder:text-[#6B6680] focus:border-[#6F68F5] focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* All 14 Categories Feed */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[#F4F3F8]">全部卡片</h2>
                <button
                  type="button"
                  onClick={() => setShowCompleted((v) => !v)}
                  className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    showCompleted
                      ? 'bg-[#6F68F5]/20 text-[#9B95FF]'
                      : 'bg-white/6 text-[#A29DB6] hover:text-white'
                  }`}
                >
                  {showCompleted ? '包含已完成 / 归档' : '仅看进行中'}
                </button>
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`h-9 shrink-0 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedCategory === 'all'
                      ? 'bg-[#6F68F5] text-white'
                      : 'bg-[#15131F] border border-white/8 text-[#A29DB6] hover:text-white'
                  }`}
                >
                  全部
                </button>
                {SCENES.map((scene) => (
                  <button
                    key={scene.category}
                    type="button"
                    onClick={() => setSelectedCategory(scene.category)}
                    className={`h-9 shrink-0 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedCategory === scene.category
                        ? 'bg-[#6F68F5] text-white'
                        : 'bg-[#15131F] border border-white/8 text-[#A29DB6] hover:text-white'
                    }`}
                  >
                    {scene.label}
                  </button>
                ))}
              </div>

              {filteredItems.length === 0 ? (
                <div className="rounded-3xl bg-[#15131F] border border-white/8 px-6 py-14 text-center">
                  <p className="text-base font-semibold text-[#F4F3F8]">当前筛选下暂无卡片</p>
                  <p className="mt-1.5 text-sm text-[#9B97AE]">
                    点击右上角「AI 识别」，随时粘贴一条短信、截图或语音
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setSearchQuery('');
                      handleOpenCapture();
                    }}
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-[#6F68F5] px-5 text-sm font-medium text-white hover:bg-[#7E77FA] transition-colors"
                  >
                    <Plus size={16} />
                    开始 AI 识别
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
          </div>
        )}

        {activeTab === 'wallet' && (
          <WalletView
            items={sparks}
            onOpenDetail={(it) => setDetailItem(it)}
            onToggleComplete={handleToggleComplete}
            onOpenCapture={() => handleOpenCapture()}
          />
        )}

        {activeTab === 'focus' && (
          <FocusView
            items={sparks}
            sessions={sessions}
            reviews={reviews}
            defaultFocusMin={profile.defaultFocusMin}
            dailyGoalMin={profile.dailyFocusGoalMin}
            linkedSpark={focusLinkedSpark}
            onClearLinkedSpark={() => setFocusLinkedSpark(null)}
            onSaveSession={handleSaveSession}
            onSaveReview={handleSaveReview}
          />
        )}

        {activeTab === 'account' && (
          <AccountView
            user={user}
            profile={profile}
            sparks={sparks}
            sessions={sessions}
            localDraftCount={localDraftCount}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncLocalToCloud={handleSyncLocalToCloud}
            onUpdateProfile={handleUpdateProfile}
            onClearLocalDemo={handleClearLocalDemo}
            onReopenOnboarding={() => setShowOnboarding(true)}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Natural Thumb Zone, compact h-16) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/8 bg-[#0D0C14]/92 backdrop-blur-md pb-safe lg:hidden"
        aria-label="底部导航"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {navItems.map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#8C86FF]' : 'text-[#8B86A0]'
                }`}
              >
                <Icon size={21} strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium tracking-tight">{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Toasts */}
      <CaptureModal
        open={captureOpen}
        initialText={capturePreset}
        onClose={() => setCaptureOpen(false)}
        onSaveDrafts={handleSaveDrafts}
      />

      <SparkDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onToggleComplete={handleToggleComplete}
        onTogglePin={handleTogglePin}
        onArchive={handleArchive}
        onDelete={handleDelete}
        onStartFocus={handleStartFocus}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 lg:bottom-8 z-50 rounded-xl bg-[#1E1C2C] border border-white/15 px-4 py-2.5 text-xs font-medium text-[#F4F3F8] shadow-lg whitespace-nowrap">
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
