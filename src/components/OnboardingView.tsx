import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Share, X } from 'lucide-react';
import { SCENES, type SceneDefinition } from '../constants/scenes';
import type { SparkDraft } from '../types';
import { SceneIcon } from './SceneIcon';

interface OnboardingViewProps {
  onEnterWorkspace: () => void;
  onStartCapture: (presetText?: string) => void;
  onSaveDemoCard: (draft: SparkDraft) => void;
}

export function OnboardingView({
  onEnterWorkspace,
  onStartCapture,
  onSaveDemoCard,
}: OnboardingViewProps) {
  const [selectedScene, setSelectedScene] = useState<SceneDefinition | null>(null);
  const [showAllScenes, setShowAllScenes] = useState(false);

  const visibleScenes = showAllScenes
    ? SCENES
    : SCENES.filter((s) => s.showInOnboardingGrid);

  return (
    <div className="relative min-h-dvh overflow-hidden ambient-backdrop flex flex-col">
      {/* Subtle dark wave backdrop anchored softly near bottom */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] overflow-hidden opacity-55">
        <img
          src="/src/assets/images/remspark_hero_mesh_1797931354381.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-bottom"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A0910] via-[#0A0910]/45 to-[#0A0910]/80" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-10 sm:px-8 lg:grid lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16 lg:py-16">
        {/* Scene Preview Grid (Left on desktop, Top on mobile matching Screenshot 2) */}
        <section className="flex flex-col items-center lg:items-start">
          <p className="text-xs tracking-wide text-[#A29DB6]">
            本地示例 · 不调用 AI · 不会保存
          </p>
          <h2 className="mt-2.5 text-center text-lg font-semibold text-[#F4F3F8] sm:text-xl lg:text-left">
            选一个场景，看看 AI 识别效果
          </h2>

          <div className="mt-6 grid w-full max-w-[440px] grid-cols-4 gap-3 sm:max-w-[480px] sm:gap-3.5">
            {visibleScenes.map((scene) => (
              <button
                key={scene.category}
                type="button"
                onClick={() => setSelectedScene(scene)}
                className="group flex flex-col items-center justify-center rounded-2xl bg-[#15131F]/92 border border-white/8 px-2 py-4 sm:py-5 hover:bg-[#1E1B2E] hover:border-[#6F68F5]/45 active:scale-[0.97] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#6F68F5] min-h-[88px]"
              >
                <SceneIcon
                  category={scene.category}
                  size="md"
                  className="transition-transform duration-150 group-hover:scale-105"
                />
                <span className="mt-2.5 text-xs font-medium text-[#D6D2E6] whitespace-nowrap">
                  {scene.label}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAllScenes((prev) => !prev)}
            className="mt-4 inline-flex h-10 items-center gap-1.5 px-3 text-xs font-medium text-[#A29DB6] hover:text-[#F4F3F8] transition-colors whitespace-nowrap"
          >
            {showAllScenes ? (
              <>
                收起部分场景 <ChevronUp size={14} />
              </>
            ) : (
              <>
                展开全部 14 类（含排队叫号、紧急通知） <ChevronDown size={14} />
              </>
            )}
          </button>

          <p className="mt-3 text-center text-xs leading-relaxed text-[#78738B] lg:text-left">
            文字、截图、照片、语音都可以
            <br />
            RemSpark 用 AI 识别出里面的关键信息
          </p>
        </section>

        {/* Brand & Primary Action (Right on desktop, Bottom on mobile matching Screenshot 2) */}
        <section className="mt-10 flex flex-col items-center text-center lg:mt-0 lg:items-start lg:text-left">
          <img
            src="/src/assets/images/app_icon_remspark_1797931352593.jpg"
            alt="RemSpark 拾刻"
            referrerPolicy="no-referrer"
            className="hidden h-16 w-16 rounded-2xl object-cover lg:block mb-6"
          />

          <p className="text-sm text-[#A29DB6]">欢迎来到</p>
          <h1
            className="mt-1.5 font-semibold tracking-tight text-[#F4F3F8]"
            style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.5rem)', textWrap: 'balance' }}
          >
            RemSpark
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#A29DB6]">
            把长文、截图、语音交给 AI，自动识别其中的待办、日程、码券与票据，并统一收纳至速览卡片、票夹与专注复盘。
          </p>

          <div className="mt-8 flex w-full max-w-sm flex-col items-center gap-3.5 lg:items-start">
            <button
              type="button"
              onClick={() => onStartCapture()}
              className="flex h-13 w-full items-center justify-center gap-2.5 rounded-full bg-[#6F68F5] px-7 text-[15px] font-semibold text-white hover:bg-[#7E77FA] active:scale-[0.985] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6F68F5]"
            >
              <Share size={18} />
              分享一条试试
            </button>

            <button
              type="button"
              onClick={onEnterWorkspace}
              className="inline-flex h-11 items-center gap-1.5 px-5 text-sm font-medium text-[#A29DB6] hover:text-[#F4F3F8] transition-colors whitespace-nowrap"
            >
              直接进入
              <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </main>

      {/* Instant Local Scene Preview Sheet */}
      {selectedScene && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setSelectedScene(null)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#15131F] border border-white/10 p-6 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15 sm:hidden" />

            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <SceneIcon category={selectedScene.category} size="md" />
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#F4F3F8]">
                    {selectedScene.label}识别示例
                  </h3>
                  <p className="text-xs text-[#9B97AE]">本地示例 · 不调用 AI</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedScene(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A29DB6] hover:bg-white/8 hover:text-white transition-colors"
                aria-label="关闭预览"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5">
              <p className="text-xs font-medium text-[#78738B]">原始消息</p>
              <p className="mt-2 rounded-2xl bg-[#0E0D16] p-4 text-sm leading-relaxed text-[#C9C5DA]">
                {selectedScene.sampleInput}
              </p>
            </div>

            <div className="mt-5">
              <p className="text-xs font-medium text-[#78738B]">提取后的结构化卡片</p>
              <div className="mt-2 rounded-2xl bg-[#1C1A29] border border-white/8 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4F3F8]">
                      {selectedScene.sampleResult.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#A29DB6]">
                      {selectedScene.sampleResult.summary}
                    </p>
                  </div>
                  {selectedScene.sampleResult.primaryCode && (
                    <span className="font-mono text-base font-semibold text-[#F4F3F8] tabular-nums shrink-0">
                      {selectedScene.sampleResult.primaryCode}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9B97AE]">
                  {selectedScene.sampleResult.provider && (
                    <span>{selectedScene.sampleResult.provider}</span>
                  )}
                  {selectedScene.sampleResult.timeText && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedScene.sampleResult.timeText}</span>
                    </>
                  )}
                  {selectedScene.sampleResult.location && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedScene.sampleResult.location}</span>
                    </>
                  )}
                  {selectedScene.sampleResult.seatOrSlot && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedScene.sampleResult.seatOrSlot}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onSaveDemoCard(selectedScene.sampleResult);
                  setSelectedScene(null);
                  onEnterWorkspace();
                }}
                className="h-11 rounded-xl bg-white/8 px-4 text-sm font-medium text-[#F4F3F8] hover:bg-white/14 transition-colors whitespace-nowrap"
              >
                加入工作台
              </button>
              <button
                type="button"
                onClick={() => {
                  const text = selectedScene.sampleInput;
                  setSelectedScene(null);
                  onStartCapture(text);
                }}
                className="h-11 rounded-xl bg-[#6F68F5] px-4 text-sm font-medium text-white hover:bg-[#7E77FA] transition-colors whitespace-nowrap"
              >
                用 AI 真实识别
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
