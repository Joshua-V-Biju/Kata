import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { DayLog } from '../../types';

const MOOD_ENERGY_MAP: Record<NonNullable<DayLog['mood']>, number> = {
  fatigued: 25,
  calm: 50,
  zen: 65,
  focused: 75,
  energized: 90,
  inspired: 100,
};

function energyToMood(pct: number): NonNullable<DayLog['mood']> {
  if (pct <= 35) return 'fatigued';
  if (pct <= 55) return 'calm';
  if (pct <= 70) return 'zen';
  if (pct <= 82) return 'focused';
  if (pct <= 94) return 'energized';
  return 'inspired';
}

function getEnergyCaption(pct: number): string {
  if (pct <= 35) return 'Low tide. Protect your rest and pick one gentle anchor.';
  if (pct <= 55) return 'Soft & calm. Move unhurried through what matters.';
  if (pct <= 70) return 'Centered. Quiet focus carries you far today.';
  if (pct <= 82) return 'Steady. Three things, done well.';
  if (pct <= 94) return 'Bright momentum. Channel this cleanly into deep craft.';
  return 'Full radiance. Today flows effortlessly with intention.';
}

export const EnergyRulerCard: React.FC = () => {
  const { dayLogs, selectedDate, setDayMoodAndNote } = useKataStore();
  const currentLog = dayLogs[selectedDate];
  const initialPct = currentLog?.mood ? MOOD_ENERGY_MAP[currentLog.mood] ?? 75 : 75;
  const [energy, setEnergy] = React.useState<number>(initialPct);

  React.useEffect(() => {
    setEnergy(currentLog?.mood ? MOOD_ENERGY_MAP[currentLog.mood] ?? 75 : 75);
  }, [selectedDate, currentLog?.mood]);

  const totalTicks = 21; // 0% -> 100% in 5% increments (matching tactile ruler UI)
  const clampedPct = Math.max(5, Math.min(100, energy));

  const handleChange = (nextVal: number) => {
    setEnergy(nextVal);
    const mappedMood = energyToMood(nextVal);
    setDayMoodAndNote(selectedDate, mappedMood, currentLog?.journalNote);
  };

  return (
    <div className="rounded-[26px] glass-card p-5 sm:p-6 space-y-4">
      {/* Header Row: Serif Title & Large Percentage */}
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-editorial text-2xl sm:text-[26px] font-medium text-[#1f172b] dark:text-[#f7f5fb] leading-none">
          Energy
        </h3>
        <span className="font-editorial text-2xl sm:text-[28px] font-medium text-[#1f172b] dark:text-[#ebe9d8] leading-none tabular-nums">
          {clampedPct}%
        </span>
      </div>

      {/* Editorial Italic Prompt */}
      <p className="font-editorial italic text-base sm:text-lg text-[#5c5070] dark:text-white/75 -mt-1">
        How much is in you today?
      </p>

      {/* Tactile Vertical Tick-Mark Ruler Slider */}
      <div className="relative py-4 select-none">
        <div className="flex items-center justify-between gap-1 px-1">
          {Array.from({ length: totalTicks }).map((_, idx) => {
            const tickPct = (idx / (totalTicks - 1)) * 100;
            const isMajor = idx % 5 === 0;
            const isFilled = tickPct <= clampedPct;
            return (
              <span
                key={idx}
                className={`block rounded-full transition-colors duration-150 ${
                  isMajor ? 'w-[2.5px] h-7' : 'w-[2px] h-4'
                } ${
                  isFilled
                    ? 'bg-[#241d31]/85 dark:bg-[#ebe9d8]/90'
                    : 'bg-[#241d31]/20 dark:bg-white/20'
                }`}
              />
            );
          })}
        </div>

        {/* Glowing Champagne-Cream Thumb */}
        <div
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full cream-pill border-2 border-white/60 dark:border-white/70 transition-[left] duration-100"
          style={{
            left: `calc(${Math.max(4, Math.min(96, clampedPct))}%)`,
            boxShadow: '0 0 24px rgba(235, 233, 216, 0.55)',
          }}
        />

        {/* Invisible Accessible Range Input */}
        <input
          type="range"
          min={5}
          max={100}
          step={5}
          value={clampedPct}
          aria-label="Daily energy level"
          onChange={(e) => handleChange(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>

      {/* Dynamic Poetic Caption */}
      <p className="text-xs sm:text-[13px] text-[#5c5070] dark:text-white/65 leading-relaxed">
        {getEnergyCaption(clampedPct)}
      </p>
    </div>
  );
};
