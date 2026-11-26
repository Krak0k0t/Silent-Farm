import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Droplets,
  Fish,
  Heart,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Settings,
  Sparkles,
  Sprout,
  Mail,
} from 'lucide-react';
import { computeDisplayedCozy } from '../game/gameLogic';
import { getDayScript, isRussianFamily } from '../game/chapters';
import { GameSimulationState, InteractionTargetKind, LanguageCode } from '../game/types';
import { UIStrings } from '../game/localization';
import { audioEngine } from '../audio/AudioEngine';
import { AudioMiniPlayer } from './AudioMiniPlayer';

interface GameHUDProps {
  sim: GameSimulationState;
  strings: UIStrings;
  language: LanguageCode;
  hoveredLabel: string | null;
  isFullscreen: boolean;
  onAction: (kind: InteractionTargetKind, id?: number) => void;
  onOpenDiary: () => void;
  onOpenEvening: () => void;
  onOpenPause: () => void;
  onOpenSettings: () => void;
  onRecenterCamera: () => void;
  onJump: () => void;
  onToggleFullscreen: () => void;
  onVirtualMove: (x: number, z: number) => void;
  day12WaveReady?: boolean;
  onDay12Wave?: () => void;
  onDay12StepBack?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  sim,
  strings,
  language,
  hoveredLabel,
  isFullscreen,
  onAction,
  onOpenDiary,
  onOpenEvening,
  onOpenPause,
  onOpenSettings,
  onRecenterCamera,
  onJump,
  onToggleFullscreen,
  onVirtualMove,
  day12WaveReady,
  onDay12Wave,
  onDay12StepBack,
}) => {
  const [tooltip, setTooltip] = useState<string | null>(null);
  const cozyValue = computeDisplayedCozy(sim);
  const script = getDayScript(sim.day);
  const ru = isRussianFamily(language);
  const dayTitle = ru ? script.titleRu : script.titleEn;

  const firstEmptyPlot = sim.plots.find((p) => p.state === 'empty');
  const firstWaterablePlot =
    sim.day === 12 && sim.day12ClockMinutes < 720
      ? sim.plots.find((p) => p.id !== 1 && p.state !== 'empty' && !p.wateredToday) ??
        sim.plots.find((p) => p.state !== 'empty' && !p.wateredToday)
      : sim.plots.find((p) => p.id === 1 && !p.wateredToday) ??
        sim.plots.find((p) => p.state !== 'empty' && !p.wateredToday);
  const firstReadyPlot = sim.plots.find((p) => p.state === 'ready');

  const clockHrs = Math.floor(sim.day12ClockMinutes / 60);
  const clockMins = sim.day12ClockMinutes % 60;
  const clockText = `${String(clockHrs).padStart(2, '0')}:${String(clockMins).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Row: Left Status + Right Utilities (center >=85% clear) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Day, Lying Cozy Bar, Sweater, Day 12 Small Round Clock & Diary */}
        <div className="df-panel rounded-xl px-4 py-2.5 pointer-events-auto max-w-xs sm:max-w-sm">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span className="font-display text-lg sm:text-xl font-bold text-amber-200 tabular-nums whitespace-nowrap">
                {strings.dayLabel} {sim.day}
              </span>
              <span className="text-xs text-amber-100/75 truncate">· {dayTitle}</span>
            </div>
            {sim.day === 12 && (
              <div
                className="shrink-0 w-9 h-9 rounded-full border border-amber-300/45 bg-black/45 flex items-center justify-center text-[10px] font-display text-amber-200 tabular-nums"
                title={clockText}
              >
                {clockText}
              </div>
            )}
          </div>

          <div className="mt-2 flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 flex-1">
              <Heart className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              <span className="text-amber-100/80 whitespace-nowrap">{strings.cozyLabel}</span>
              <div className="flex-1 h-2 bg-black/45 rounded-full overflow-hidden border border-amber-200/20 min-w-[60px]">
                <div
                  className="h-full bg-rose-400 transition-all duration-300"
                  style={{ width: `${cozyValue}%` }}
                />
              </div>
              <span className="tabular-nums text-amber-100/90 font-semibold">{cozyValue}</span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-[11px] text-amber-100/75 tabular-nums">
            <span>
              {strings.freeActions}: <strong className="text-amber-200">{sim.freeActionsLeft}/2</strong>
            </span>
            <span>·</span>
            <span>
              {strings.sweaterRows}: <strong className="text-rose-200">{sim.sweaterRows}/21</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                audioEngine.playUiClick();
                onOpenDiary();
              }}
              className="ml-auto df-btn px-2 py-0.5 rounded border border-amber-300/30 text-amber-200 flex items-center gap-1 whitespace-nowrap"
            >
              <BookOpen className="w-3 h-3" />
              {strings.journal}
            </button>
          </div>
        </div>

        {/* Top-Right: Mini-Player + Camera Reset + Settings + Fullscreen + Pause */}
        <div className="flex flex-wrap items-center justify-end gap-2 pointer-events-auto">
          <div className="hidden md:block">
            <AudioMiniPlayer strings={strings} compact />
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              audioEngine.playUiClick();
              onRecenterCamera();
            }}
            className="df-panel-soft df-btn rounded-lg p-2.5 text-amber-200"
            aria-label={strings.recenterCam}
            title={`${strings.recenterCam} [C]`}
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              audioEngine.playUiClick();
              onOpenSettings();
            }}
            className="df-panel-soft df-btn rounded-lg p-2.5 text-amber-200"
            aria-label={strings.settings}
            title={strings.settings}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              audioEngine.playUiClick();
              onToggleFullscreen();
            }}
            className="df-panel-soft df-btn rounded-lg p-2.5 text-amber-200"
            aria-label={isFullscreen ? strings.exitFullscreen : strings.fullscreen}
            title={isFullscreen ? strings.exitFullscreen : strings.fullscreen}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              audioEngine.playUiClick();
              onOpenPause();
            }}
            className="df-panel-soft df-btn rounded-lg px-3 py-2 text-xs text-amber-100 flex items-center gap-1.5 whitespace-nowrap"
            aria-label={strings.pause}
            title={`${strings.pause} [Esc]`}
          >
            <Pause className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">{strings.pause}</span>
          </button>
        </div>
      </div>

      {/* Bottom Perimeter: Day 12 Pastel Wave Prompt + Context Hover + Unified Action Dock */}
      <div className="flex flex-col items-center gap-2">
        {sim.day === 12 && sim.day12EyeActive && day12WaveReady && (
          <div className="self-start ml-2 sm:ml-6 mb-1 flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => onDay12Wave?.()}
              className="rounded-full px-5 py-2.5 bg-[#f2e2c8] text-[#2b2017] border-2 border-[#d4b88d] font-display text-sm tracking-wide shadow-lg hover:bg-[#faf0dc] transition-none active:scale-95"
            >
              👋 {ru ? 'Помахать' : 'Wave'}
            </button>
            <button
              type="button"
              onClick={() => onDay12StepBack?.()}
              className="rounded-full px-4 py-2 bg-[#1c1828]/85 text-amber-100/85 border border-amber-200/25 font-display text-xs hover:text-amber-100"
            >
              {ru ? 'Отойти' : 'Step Back'}
            </button>
          </div>
        )}

        {(hoveredLabel || tooltip) && (
          <div className="df-panel-soft rounded-md px-3 py-1 text-xs text-amber-100 tracking-wide">
            {tooltip ?? hoveredLabel}
          </div>
        )}

        <div className="flex items-end justify-between w-full gap-2">
          {/* Mobile / Touch Virtual D-Pad (shown on smaller screens) */}
          <div className="sm:hidden pointer-events-auto grid grid-cols-3 gap-1 w-24 h-24 df-panel-soft rounded-xl p-1.5">
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualMove(0, -1)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              className="rounded bg-amber-500/20 text-amber-100 text-xs"
              aria-label="Move Forward"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualMove(-1, 0)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              className="rounded bg-amber-500/20 text-amber-100 text-xs"
              aria-label="Move Left"
            >
              ◀
            </button>
            <button
              type="button"
              onClick={onJump}
              className="rounded bg-rose-500/30 text-amber-100 text-[10px]"
              aria-label="Jump"
            >
              JMP
            </button>
            <button
              type="button"
              onPointerDown={() => onVirtualMove(1, 0)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              className="rounded bg-amber-500/20 text-amber-100 text-xs"
              aria-label="Move Right"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualMove(0, 1)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              className="rounded bg-amber-500/20 text-amber-100 text-xs"
              aria-label="Move Backward"
            >
              ▼
            </button>
            <div />
          </div>

          {/* Unified Bottom Action Dock */}
          <div className="mx-auto df-panel rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto max-w-[94vw]">
            <button
              type="button"
              disabled={!firstEmptyPlot}
              onMouseEnter={() => setTooltip(`${strings.plantAction} · ${strings.freeActions}`)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => firstEmptyPlot && onAction('plot', firstEmptyPlot.id)}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-emerald-400/35 bg-emerald-950/45 text-emerald-100 text-xs flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
            >
              <Sprout className="w-3.5 h-3.5" />
              {strings.plantAction}
            </button>

            <button
              type="button"
              disabled={!firstWaterablePlot}
              onMouseEnter={() => setTooltip(`${strings.waterAction} · ${strings.freeActions}`)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => firstWaterablePlot && onAction('plot', firstWaterablePlot.id)}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-sky-400/35 bg-sky-950/45 text-sky-100 text-xs flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5" />
              {strings.waterAction}
            </button>

            <button
              type="button"
              disabled={!firstReadyPlot}
              onMouseEnter={() => setTooltip(strings.harvestAction)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => firstReadyPlot && onAction('plot', firstReadyPlot.id)}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-rose-400/35 bg-rose-950/45 text-rose-100 text-xs flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {strings.harvestAction}
            </button>

            <button
              type="button"
              disabled={sim.fishedToday}
              onMouseEnter={() => setTooltip(strings.fishAction)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => onAction('pond')}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-cyan-400/35 bg-cyan-950/45 text-cyan-100 text-xs flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
            >
              <Fish className="w-3.5 h-3.5" />
              {strings.fishAction}
            </button>

            <button
              type="button"
              onMouseEnter={() => setTooltip(strings.feedChickens)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => onAction('coop')}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-amber-300/35 bg-amber-950/40 text-amber-100 text-xs whitespace-nowrap"
            >
              {strings.feedChickens}
            </button>

            <button
              type="button"
              onMouseEnter={() => setTooltip(strings.talkMila)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => onAction('mila')}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-pink-300/35 bg-pink-950/35 text-pink-100 text-xs whitespace-nowrap"
            >
              {strings.talkMila}
            </button>

            <button
              type="button"
              onMouseEnter={() => setTooltip(strings.talkPukhlya)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => onAction('pukhlya')}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-amber-400/35 bg-amber-950/35 text-amber-100 text-xs whitespace-nowrap"
            >
              {strings.talkPukhlya}
            </button>

            <button
              type="button"
              onMouseEnter={() => setTooltip(strings.readMail)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => onAction('mailbox')}
              className="df-btn px-2.5 py-1.5 rounded-lg border border-amber-200/30 bg-black/35 text-amber-100 text-xs flex items-center gap-1 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              {strings.readMail}
            </button>

            {sim.day >= 9 && (
              <button
                type="button"
                onMouseEnter={() => setTooltip(strings.visitGreenhouse)}
                onMouseLeave={() => setTooltip(null)}
                onClick={() => onAction('greenhouse')}
                className="df-btn px-2.5 py-1.5 rounded-lg border border-teal-400/40 bg-teal-950/45 text-teal-100 text-xs whitespace-nowrap"
              >
                {strings.visitGreenhouse}
              </button>
            )}

            {sim.day >= 14 && (
              <button
                type="button"
                onMouseEnter={() => setTooltip(strings.visitCellar)}
                onMouseLeave={() => setTooltip(null)}
                onClick={() => onAction('cellar')}
                className="df-btn px-2.5 py-1.5 rounded-lg border border-orange-400/45 bg-orange-950/45 text-orange-100 text-xs whitespace-nowrap"
              >
                {strings.visitCellar}
              </button>
            )}

            {sim.day === 20 && !sim.eventResolvedToday && (
              <button
                type="button"
                onClick={() => onAction('plot', 1)}
                className="df-btn px-2.5 py-1.5 rounded-lg border border-rose-300/50 bg-rose-950/50 text-rose-100 text-xs whitespace-nowrap"
              >
                {ru ? 'ОНО' : 'IT'}
              </button>
            )}

            {sim.day === 21 && (
              <button
                type="button"
                onClick={() => onAction('bus_stop')}
                className="df-btn px-2.5 py-1.5 rounded-lg border border-slate-300/45 bg-slate-800/60 text-slate-100 text-xs whitespace-nowrap"
              >
                {strings.leaveBusStop}
              </button>
            )}

            <button
              type="button"
              onMouseEnter={() => setTooltip(strings.knitEvening)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => {
                audioEngine.playUiClick();
                onOpenEvening();
              }}
              className="df-btn df-btn-primary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <Moon className="w-3.5 h-3.5" />
              {strings.knitEvening}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
