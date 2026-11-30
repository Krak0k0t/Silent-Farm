import React, { useEffect, useState } from 'react';
import { Hand, Pause, Settings, Volume2, VolumeX } from 'lucide-react';
import { computeDisplayedCozy, computeDread, getActiveHudObjective } from '../game/gameLogic';
import { getDayScript, isRussianFamily } from '../game/chapters';
import {
  GameSimulationState,
  HudPatternId,
  InteractionTargetKind,
  LanguageCode,
  MinimapDot,
  WorldPromptData,
} from '../game/types';
import { UIStrings } from '../game/localization';
import { audioEngine } from '../audio/AudioEngine';
import { SilkBar } from './SilkBar';
import { WorldPrompt } from './WorldPrompt';
import { DesktopControls } from './DesktopControls';
import { MobileControls } from './MobileControls';

interface GameHUDProps {
  sim: GameSimulationState;
  strings: UIStrings;
  language: LanguageCode;
  isMobile: boolean;
  hoveredLabel: string | null;
  worldPrompt: WorldPromptData;
  minimapDots: MinimapDot[];
  selectedPattern: HudPatternId;
  onSelectPattern: (p: HudPatternId) => void;
  onTriggerPattern: () => void;
  onAction: (kind: InteractionTargetKind, id?: number) => void;
  onOpenDiary: () => void;
  onOpenEvening: () => void;
  onOpenPause: () => void;
  onOpenSettings: () => void;
  onNearestInteract: () => void;
  onVirtualMove: (x: number, z: number) => void;
  day12WaveReady?: boolean;
  onDay12Wave?: () => void;
  onDay12StepBack?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  sim,
  strings,
  language,
  isMobile,
  worldPrompt,
  minimapDots,
  selectedPattern,
  onSelectPattern,
  onTriggerPattern,
  onAction,
  onOpenDiary,
  onOpenEvening,
  onOpenPause,
  onOpenSettings,
  onNearestInteract,
  onVirtualMove,
  day12WaveReady,
  onDay12Wave,
  onDay12StepBack,
}) => {
  const [audioState, setAudioState] = useState(() => audioEngine.getState());
  const [waveFlash, setWaveFlash] = useState(false);

  useEffect(() => {
    return audioEngine.subscribe(() => setAudioState(audioEngine.getState()));
  }, []);

  const cozyValue = computeDisplayedCozy(sim);
  const dread = computeDread(sim);
  const composure = Math.max(1, Math.min(3, Math.ceil((1 - dread * 0.65) * 3)));
  const script = getDayScript(sim.day);
  const ru = isRussianFamily(language);
  const dayTitle = ru ? script.titleRu : script.titleEn;

  const questLine = getActiveHudObjective(sim, ru);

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
  const clockText =
    sim.day === 12
      ? `${String(clockHrs).padStart(2, '0')}:${String(clockMins).padStart(2, '0')}`
      : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5">
      {/* Top Perimeter Row: Left Embroidered SilkBar + Right Brass Gears/Mute (Zero Media Player Icons) */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <SilkBar
          day={sim.day}
          dayTitle={dayTitle}
          cozy={cozyValue}
          sweaterRows={sim.sweaterRows}
          composure={composure}
          questText={questLine}
          dayLabel={strings.dayLabel}
          cozyLabel={strings.cozyLabel}
          sweaterLabel={strings.sweaterRows}
          diaryLabel={strings.journal}
          day12ClockText={clockText}
          onOpenDiary={onOpenDiary}
        />

        {/* Top-Right: Brass Sound, Settings Gear & Pause Gear */}
        <div className="flex items-center gap-2 pointer-events-auto hud-scalable-tr">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              audioEngine.playUiClick();
              audioEngine.setMuted(!audioState.isMuted);
            }}
            className="cozy-brass-btn w-9 h-9 rounded-full flex items-center justify-center"
            aria-label={strings.soundLabel}
            title={strings.soundLabel}
          >
            {audioState.isMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              audioEngine.playUiClick();
              onOpenSettings();
            }}
            className="cozy-brass-btn w-9 h-9 rounded-full flex items-center justify-center"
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
              onOpenPause();
            }}
            className="cozy-brass-btn w-9 h-9 rounded-full flex items-center justify-center"
            aria-label={strings.pause}
            title={`${strings.pause} [Esc]`}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* World-Space Floating Interaction Prompt over 3D Objects */}
      <WorldPrompt prompt={worldPrompt} isMobile={isMobile} onTrigger={onNearestInteract} />

      {/* Bottom Perimeter: Day 12 Beige Round Wave Button (30ms hover) + Desktop / Mobile Controls */}
      <div className="flex flex-col items-center gap-2">
        {sim.day === 12 && sim.day12EyeActive && day12WaveReady && (
          <div className="self-start ml-2 sm:ml-24 mb-2 flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onMouseEnter={() => {
                setWaveFlash(true);
                window.setTimeout(() => setWaveFlash(false), 30);
              }}
              onClick={() => onDay12Wave?.()}
              className={`rounded-full px-5 py-2.5 text-[#3d2b1f] border border-[#b89763] font-hand text-lg font-bold shadow-md flex items-center gap-2 transition-none active:scale-95 ${
                waveFlash ? 'bg-[#fffaf0]' : 'bg-[#f3e5cc]'
              }`}
            >
              <Hand className="w-4 h-4 text-[#7a522d]" />
              <span>{ru ? 'Помахать' : 'Wave'}</span>
            </button>
            <button
              type="button"
              onClick={() => onDay12StepBack?.()}
              className="rounded-full px-4 py-2 cozy-parchment font-hand text-base text-[#5e4432] hover:bg-[#fcf5e6] transition-colors duration-[30ms]"
            >
              {ru ? 'Отойти' : 'Step Back'}
            </button>
          </div>
        )}

        {isMobile ? (
          <MobileControls
            sim={sim}
            strings={strings}
            ru={ru}
            firstEmptyPlot={firstEmptyPlot}
            firstWaterablePlot={firstWaterablePlot}
            firstReadyPlot={firstReadyPlot}
            onAction={onAction}
            onOpenEvening={onOpenEvening}
            onNearestInteract={onNearestInteract}
            onVirtualMove={onVirtualMove}
          />
        ) : (
          <DesktopControls
            sim={sim}
            strings={strings}
            selectedPattern={selectedPattern}
            minimapDots={minimapDots}
            firstEmptyPlot={firstEmptyPlot}
            firstWaterablePlot={firstWaterablePlot}
            firstReadyPlot={firstReadyPlot}
            onSelectPattern={onSelectPattern}
            onTriggerPattern={onTriggerPattern}
            onAction={onAction}
            onOpenEvening={onOpenEvening}
          />
        )}
      </div>
    </div>
  );
};
