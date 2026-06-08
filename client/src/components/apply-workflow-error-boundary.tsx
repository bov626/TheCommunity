import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearAllApplyWorkflowSession } from "@/lib/application-draft";
import { getSessionMemberId } from "@/lib/authSession";

type Props = {
  children: ReactNode;
  memberId?: string | null;
};

type State = {
  error: Error | null;
};

export class ApplyWorkflowErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[applications] render error:", error, info.componentStack);
  }

  private startFresh = () => {
    const id = this.props.memberId ?? getSessionMemberId();
    clearAllApplyWorkflowSession(id);
    window.location.replace("/applications?applyReset=1");
  };

  private tryReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div
          className="rounded-xl border border-red-500/30 bg-red-500/5 p-8 text-center max-w-md mx-auto mt-[12vh]"
          data-hub-tour-clickable=""
        >
          <h2 className="text-lg font-semibold text-white">
            Applications didn&apos;t open
          </h2>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
            Something interrupted loading this page — often an in-progress
            application saved from an earlier session. Starting fresh usually
            fixes it. You won&apos;t lose applications you&apos;ve already
            submitted.
          </p>
          {import.meta.env.DEV && this.state.error.message ? (
            <p className="mt-3 text-left text-xs font-mono text-red-300/90 break-words rounded border border-red-500/20 bg-black/40 p-2">
              {this.state.error.message}
            </p>
          ) : null}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2">
            <button
              type="button"
              data-hub-tour-clickable=""
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              onClick={this.startFresh}
            >
              Start fresh
            </button>
            <button
              type="button"
              data-hub-tour-clickable=""
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-md border border-white/15 bg-transparent px-4 py-2 text-sm font-medium text-white hover:bg-white/5"
              onClick={this.tryReload}
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
