import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Droplet } from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';

export interface HUDProps {
  day: number;
  dayTitle: string;
  cozy: number;
  sweaterRows: number;
  composure: number;
  questText: string;
  dayLabel: string;
  cozyLabel: string;
  sweaterLabel: string;
  diaryLabel: string;
  day12ClockText?: string | null;
  onOpenDiary: () => void;
}

export const SilkBar: React.FC<HUDProps> = ({
  day,
  dayTitle,
  cozy,
  sweaterRows,
  composure,
  questText,
  dayLabel,
  cozyLabel,
  sweaterLabel,
  diaryLabel,
  day12ClockText,
  onOpenDiary,
}) => {
  const [shaking, setShaking] = useState(false);
  const prevCozyRef = useRef(cozy);
  const [typedText, setTypedText] = useState('');

  // Damage / Dread drop shake animation
  useEffect(() => {
    if (cozy < prevCozyRef.current) {
      setShaking(true);
      const t = window.setTimeout(() => setShaking(false), 360);
      prevCozyRef.current = cozy;
      return () => window.clearTimeout(t);
    }
    prevCozyRef.current = cozy;
  }, [cozy]);

  // Typewriter quest whisper effect
  useEffect(() => {
    let idx = 0;
    setTypedText('');
    if (!questText) return;
    const timer = window.setInterval(() => {
      idx += 1;
      setTypedText(questText.slice(0, idx));
      if (idx >= questText.length) {
        window.clearInterval(timer);
      }
    }, 24);
    return () => window.clearInterval(timer);
  }, [questText]);

  const pct = Math.max(0, Math.min(100, cozy));

  return (
    <div
      data-testid="hud-silkbar"
      className={`cozy-parchment rounded-xl px-2 py-1 sm:px-2.5 sm:py-1.5 pointer-events-auto w-[33vw] min-w-[126px] max-w-[148px] sm:w-auto sm:min-w-[192px] sm:max-w-[218px] hud-scalable-tl ${
        shaking ? 'animate-hud-shake' : ''
      }`}
    >
      {/* Header Row: Compact Handwritten Day + Title + Day 12 Small Clock */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-baseline gap-1 min-w-0">
          <span className="font-hand text-sm sm:text-base font-bold text-[#3d2b1f] cozy-ink-shadow leading-none whitespace-nowrap">
            {dayLabel} {day}
          </span>
          <span className="font-hand text-[11px] sm:text-xs text-[#5e4432] truncate leading-none">
            · {dayTitle}
          </span>
        </div>

        {day12ClockText && (
          <div
            className="shrink-0 w-5 h-5 sm:w-6 sm:h-6 rounded-full border border-[#8c6239]/55 bg-[#f7eedc] flex items-center justify-center text-[8px] sm:text-[9px] font-display text-[#3d2b1f] tabular-nums"
            title={day12ClockText}
          >
            {day12ClockText}
          </div>
        )}
      </div>

      {/* Embroidered Cozy Fabric Strip + Small Water/Composure Drops */}
      <div className="mt-0.5 flex items-center gap-1.5">
        <span className="font-hand text-[11px] sm:text-xs font-semibold text-[#5a3c2a] whitespace-nowrap leading-none">
          {cozyLabel}
        </span>
        <div className="embroidery-track flex-1 h-1.5 sm:h-2 rounded-full overflow-hidden p-[1px] min-w-[28px]">
          <div
            className="embroidery-fill h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-hand text-[11px] sm:text-xs font-bold text-[#3d2b1f] tabular-nums leading-none">
          {pct}
        </span>

        {/* 3 Compact Composure Dewdrops */}
        <div className="hidden sm:flex items-center gap-0.5 shrink-0" aria-label="Composure">
          {[0, 1, 2].map((idx) => (
            <Droplet
              key={idx}
              className={`w-2.5 h-2.5 sm:w-3 sm:h-3 transition-opacity duration-300 ${
                idx < composure ? 'text-[#5b8792] fill-[#82b5bf]' : 'text-[#8c6e54]/35'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Typewriter Quest Line */}
      {typedText && (
        <p className="mt-0.5 font-hand text-[11px] sm:text-xs text-[#4a3425] leading-tight line-clamp-1 sm:line-clamp-2">
          {typedText}
        </p>
      )}

      {/* Footer: Compact Sweater Progress & Neat Inner Diary Stamp */}
      <div className="mt-1 flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#59402e]">
        <span className="font-hand text-[11px] sm:text-xs tabular-nums whitespace-nowrap leading-none">
          {sweaterLabel}: <strong className="text-[#8a3b4e]">{sweaterRows}/21</strong>
        </span>

        <button
          type="button"
          onClick={() => {
            audioEngine.playLeafRustle();
            onOpenDiary();
          }}
          className="cozy-brass-btn px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-hand font-bold leading-none flex items-center gap-1 whitespace-nowrap shrink-0"
          aria-label={diaryLabel}
          title={diaryLabel}
        >
          <BookOpen className="w-2.5 h-2.5" />
          <span>{diaryLabel}</span>
        </button>
      </div>
    </div>
  );
};
