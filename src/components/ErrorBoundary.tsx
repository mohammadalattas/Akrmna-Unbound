import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isFirestorePermission: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isFirestorePermission: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Unexpected application error';
    let isPerm = false;
    let display = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.operationType) {
        isPerm = true;
        display = `Firestore ${parsed.operationType} error on "${parsed.path || 'unknown'}": ${parsed.error || raw}`;
      }
    } catch {
      // plain error string
    }
    return {
      hasError: true,
      errorMessage: display,
      isFirestorePermission: isPerm,
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#ffffff] dark:bg-[#212121] text-[#111111] dark:text-[#f7f7f7]">
        <div className="akrmna-gold-container max-w-lg w-full rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-700 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-cinzel text-lg font-bold">
                {this.state.isFirestorePermission ? 'Database Access Notice' : 'Application Recovery'}
              </h2>
              <p className="text-xs akrmna-gold-text-muted">
                Akrmna caught a runtime error safely.
              </p>
            </div>
          </div>
          <p className="text-xs akrmna-gold-subcard p-3 rounded-lg font-mono-tabular break-words">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '', isFirestorePermission: false });
              window.location.reload();
            }}
            className="akrmna-gold-btn px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reload Platform
          </button>
        </div>
      </div>
    );
  }
}
