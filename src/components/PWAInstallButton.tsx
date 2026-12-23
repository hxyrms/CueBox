import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'primary' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rounded-2xl bg-[#15131F] border border-white/8 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4AD09B]/15 text-[#4AD09B]">
              <Smartphone size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#F4F3F8]">已安装到桌面</p>
              <p className="text-xs text-[#9B97AE] truncate">正在以独立应用模式运行</p>
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="rounded-2xl bg-[#15131F] border border-white/8 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6F68F5]/16 text-[#8C86FF]">
                <Smartphone size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F3F8]">安装到安卓 / 手机桌面</p>
                <p className="mt-1 text-xs leading-relaxed text-[#A29DB6]">
                  {isInstallable
                    ? '一键添加到手机主屏幕，像原生 App 一样全屏快速启动与离线查看。'
                    : isIOS
                      ? '通过 Safari 分享菜单将 RemSpark 添加到主屏幕。'
                      : '在 Chrome 或 Edge 菜单中选择「安装应用 / 添加到主屏幕」，即可全屏使用。'}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTrigger}
            className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#6F68F5] px-4 text-sm font-medium text-white hover:bg-[#7E77FA] transition-colors whitespace-nowrap"
          >
            <Download size={16} />
            {isInstallable ? '立即安装到桌面' : '查看手机安装步骤'}
          </button>
        </div>
      ) : variant === 'compact' ? (
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/8 px-3.5 text-xs font-medium text-[#F4F3F8] hover:bg-white/12 transition-colors whitespace-nowrap shrink-0"
        >
          <Download size={14} />
          安装应用
        </button>
      ) : (
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#6F68F5] px-5 text-sm font-medium text-white hover:bg-[#7E77FA] transition-colors whitespace-nowrap shrink-0"
        >
          <Download size={16} />
          {isInstallable ? '安装到桌面' : '添加到手机'}
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#15131F] border border-white/10 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-base font-semibold text-[#F4F3F8]">
                {isIOS ? '在 iPhone / iPad 安装' : '在 Android / 桌面浏览器安装'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A29DB6] hover:bg-white/8 hover:text-white transition-colors"
                aria-label="关闭"
              >
                <X size={18} />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#A29DB6]">
                <li>1. 使用 Safari 浏览器打开本应用页面。</li>
                <li>2. 点击底部工具栏的「分享」按钮。</li>
                <li>3. 下滑选择「添加到主屏幕」，确认即可像原生 App 一样启动。</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#A29DB6]">
                <li>1. 使用 Android Chrome / Edge 浏览器打开本应用地址。</li>
                <li>2. 点击浏览器右上角「⋮」菜单。</li>
                <li>3. 选择「安装应用」或「添加到主屏幕」，确认后桌面将出现 RemSpark 图标。</li>
              </ol>
            )}
            <p className="mt-4 text-xs leading-relaxed text-[#78738B]">
              提示：当前版本为可安装的移动端 Web 应用（PWA），支持独立全屏启动与离线缓存外壳；如需生成独立 APK 或发布到 Google Play 个人库，需在 AI Studio 新建「Build an Android app」项目。
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 h-11 w-full rounded-xl bg-white/10 text-sm font-medium text-[#F4F3F8] hover:bg-white/15 transition-colors"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 lg:bottom-6 lg:left-auto lg:right-6 lg:translate-x-0 z-50 flex items-center gap-2 rounded-xl bg-[#2A2013] border border-[#F5B75B]/35 px-4 py-2 text-xs font-medium text-[#F5C45E]">
      <WifiOff size={14} />
      当前处于离线状态，已展示缓存内容
    </div>
  );
}
