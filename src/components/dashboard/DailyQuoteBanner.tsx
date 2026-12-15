import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { soundEngine } from '../../utils/sound';
import { Shuffle, ArrowRight } from 'lucide-react';

export const DailyQuoteBanner: React.FC = () => {
  const { currentQuote, openDailyQuoteModal, rollNewQuote } = useKataStore();

  if (!currentQuote) return null;

  const handleShuffle = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playCheckmark();
    rollNewQuote();
  };

  return (
    <div
      onClick={openDailyQuoteModal}
      className="group relative z-10 overflow-hidden rounded-[24px] glass-card p-5 cursor-pointer"
      title="Click to expand today's reflection"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="micro-label text-[#5c5070] dark:text-white/55">
              DAILY MANDATE
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] border border-black/10 dark:border-white/15 text-[#5c5070] dark:text-[#ebe9d8]">
              {currentQuote.tag}
            </span>
          </div>

          <p className="font-editorial text-lg sm:text-xl font-medium text-[#1f172b] dark:text-[#f7f5fb] leading-snug line-clamp-2">
            {currentQuote.text}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={handleShuffle}
            className="p-2 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] text-[#5c5070] dark:text-white/75 border border-black/10 dark:border-white/15 transition cursor-pointer"
            title="Shuffle quote"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>

          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5c5070] dark:text-[#ebe9d8] group-hover:translate-x-0.5 transition-transform">
            <span>Read</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
};
