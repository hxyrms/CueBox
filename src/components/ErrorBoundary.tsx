import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || '页面遇到意外错误';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = `云端同步异常（${parsed.operationType || '读写'}）：${parsed.error}`;
      }
    } catch {
      // plain error message
    }
    return { hasError: true, message: readable };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-canvas p-6 text-ink">
          <div className="w-full max-w-md rounded-3xl bg-surface p-8 border border-line">
            <h2 className="text-xl font-semibold">应用暂时遇到了一点问题</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 h-11 w-full rounded-xl bg-accent text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              重新加载页面
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
