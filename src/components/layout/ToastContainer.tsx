import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { Sparkles, CheckCircle2, Zap, Award, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useKataStore();

  if (toasts.length === 0) return null;

  return (
    <aside aria-label="Notifications" className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-full pointer-events-none">
      {toasts.map(toast => {
        let icon = <CheckCircle2 className="w-5 h-5 text-[#1f172b] dark:text-[#ebe9d8]" />;

        if (toast.type === 'xp') {
          icon = <Zap className="w-5 h-5 text-amber-600 dark:text-[#ebe9d8] animate-pulse" />;
        } else if (toast.type === 'badge') {
          icon = <Award className="w-5 h-5 text-purple-600 dark:text-[#c4b5fd]" />;
        } else if (toast.type === 'success') {
          icon = <Sparkles className="w-5 h-5 text-emerald-600 dark:text-[#d6e2c6]" />;
        }

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl glass-panel text-[#1f172b] dark:text-[#f7f5fb] transition-all duration-300"
          >
            <div className="shrink-0 mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold tracking-wide flex items-center justify-between">
                <span>{toast.title}</span>
                <span className="text-[10px] font-mono text-[#5c5070] dark:text-white/50 ml-2">Now</span>
              </div>
              {toast.description && (
                <p className="text-xs text-[#5c5070] dark:text-white/70 mt-0.5 line-clamp-2">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-[#5c5070] dark:text-white/55 hover:text-[#1f172b] dark:hover:text-white p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </aside>
  );
};
