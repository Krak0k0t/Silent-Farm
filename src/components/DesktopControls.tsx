import React, { useEffect, useRef, useState } from 'react';
import { Droplets, Moon, Sparkles, Sprout } from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import { resolveRadialSectorIndex } from '../game/gameLogic';
import {
  FarmPlot,
  GameSimulationState,
  HudPatternId,
  InteractionTargetKind,
  MinimapDot,
} from '../game/types';
import { UIStrings } from '../game/localization';
import { useAutoHide } from '../hooks/useAutoHide';
import { RadialMenu } from './RadialMenu';

interface DesktopControlsProps {
  sim: GameSimulationState;
  strings: UIStrings;
  selectedPattern: HudPatternId;
  minimapDots: MinimapDot[];
  firstEmptyPlot?: FarmPlot;
  firstWaterablePlot?: FarmPlot;
  firstReadyPlot?: FarmPlot;
  onSelectPattern: (p: HudPatternId) => void;
  onTriggerPattern: () => void;
  onAction: (kind: InteractionTargetKind, id?: number) => void;
  onOpenEvening: () => void;
}

export const DesktopControls: React.FC<DesktopControlsProps> = ({
  strings,
  selectedPattern,
  minimapDots,
  firstEmptyPlot,
  firstWaterablePlot,
  firstReadyPlot,
  onSelectPattern,
  onTriggerPattern,
  onAction,
  onOpenEvening,
}) => {
  const { isVisible, triggerVisible } = useAutoHide(1500);
  const [radialOpen, setRadialOpen] = useState(false);
  const [radialCenter, setRadialCenter] = useState({ x: 640, y: 420 });
  const [hoveredSector, setHoveredSector] = useState(-1);
  const pointerRef = useRef({ x: 640, y: 420 });
  const hoveredSectorRef = useRef(-1);

  const sectorToPattern: HudPatternId[] = ['circle', 'star', 'decoy', 'triangle'];

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY };
      if (radialOpen) {
        const sec = resolveRadialSectorIndex(
          e.clientX - radialCenter.x,
          e.clientY - radialCenter.y
        );
        if (sec !== hoveredSectorRef.current) {
          hoveredSectorRef.current = sec;
          setHoveredSector(sec);
          if (sec >= 0 && sec < 4) {
            onSelectPattern(sectorToPattern[sec]);
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyQ' || e.code === 'Tab') {
        e.preventDefault();
        setRadialCenter({ ...pointerRef.current });
        hoveredSectorRef.current = -1;
        setHoveredSector(-1);
        setRadialOpen(true);
      } else if (e.code === 'Digit1') {
        onSelectPattern('circle');
        triggerVisible();
      } else if (e.code === 'Digit2') {
        onSelectPattern('star');
        triggerVisible();
      } else if (e.code === 'Digit3') {
        onSelectPattern('decoy');
        triggerVisible();
      } else if (e.code === 'Digit4') {
        onSelectPattern('triangle');
        triggerVisible();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.code === 'KeyQ' || e.code === 'Tab') && radialOpen) {
        e.preventDefault();
        setRadialOpen(false);
        const sec = hoveredSectorRef.current;
        if (sec === 0 && firstEmptyPlot) {
          onAction('plot', firstEmptyPlot.id);
        } else if (sec === 1 && firstWaterablePlot) {
          onAction('plot', firstWaterablePlot.id);
        } else if (sec === 2 && firstReadyPlot) {
          onAction('plot', firstReadyPlot.id);
        } else if (sec === 3) {
          onOpenEvening();
        } else {
          onTriggerPattern();
        }
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    radialOpen,
    radialCenter,
    firstEmptyPlot,
    firstWaterablePlot,
    firstReadyPlot,
    onAction,
    onOpenEvening,
    onSelectPattern,
    onTriggerPattern,
    triggerVisible,
  ]);

  const quickButtons: Array<{
    key: string;
    pattern: HudPatternId;
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      key: '1',
      pattern: 'circle',
      label: strings.plantAction,
      icon: <Sprout className="w-3.5 h-3.5 text-[#356343]" />,
      onClick: () => {
        onSelectPattern('circle');
        if (firstEmptyPlot) onAction('plot', firstEmptyPlot.id);
      },
    },
    {
      key: '2',
      pattern: 'star',
      label: strings.waterAction,
      icon: <Droplets className="w-3.5 h-3.5 text-[#306b82]" />,
      onClick: () => {
        onSelectPattern('star');
        if (firstWaterablePlot) onAction('plot', firstWaterablePlot.id);
      },
    },
    {
      key: '3',
      pattern: 'decoy',
      label: strings.harvestAction,
      icon: <Sparkles className="w-3.5 h-3.5 text-[#9e475d]" />,
      onClick: () => {
        onSelectPattern('decoy');
        if (firstReadyPlot) onAction('plot', firstReadyPlot.id);
      },
    },
    {
      key: '4',
      pattern: 'triangle',
      label: strings.knitEvening,
      icon: <Moon className="w-3.5 h-3.5 text-[#8c5d26]" />,
      onClick: () => {
        onSelectPattern('triangle');
        onOpenEvening();
      },
    },
  ];

  const dotColors: Record<MinimapDot['kind'], string> = {
    player: 'bg-[#3d2b1f] w-2.5 h-2.5 ring-2 ring-[#f4d28b] z-10',
    plot: 'bg-[#9e475d] w-2 h-2',
    pond: 'bg-[#3f8296] w-2.5 h-2.5',
    coop: 'bg-[#b88635] w-2 h-2',
    mila: 'bg-[#c96f8b] w-2 h-2',
    mailbox: 'bg-[#8c6239] w-1.5 h-1.5',
    cellar: 'bg-[#5c3d2e] w-2 h-2',
  };

  return (
    <div data-testid="desktop-controls" className="w-full relative pointer-events-none">
      {/* Bottom-Left: Circular Hand-Drawn Linen Minimap */}
      <div
        data-testid="desktop-minimap"
        className="fixed bottom-4 left-4 w-20 h-20 rounded-full cozy-parchment overflow-hidden pointer-events-auto hud-scalable-bl"
        aria-label="Farm Map"
      >
        <div className="absolute inset-1.5 rounded-full border border-[#8c6239]/25 pointer-events-none" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-[#8c6239]/15 pointer-events-none" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-[#8c6239]/15 pointer-events-none" />
        {minimapDots.map((d) => (
          <span
            key={d.id}
            style={{
              left: `${(d.nx * 0.44 + 0.5) * 100}%`,
              top: `${(d.nz * 0.44 + 0.5) * 100}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`absolute rounded-full transition-all duration-150 ${dotColors[d.kind]}`}
          />
        ))}
      </div>

      {/* Auto-Hiding Quick Chore Strip (wakes for 1.5s on keys 1-4, zero static clutter!) */}
      <div
        data-testid="auto-hide-bar"
        className={`mx-auto w-fit cozy-parchment rounded-full px-3 py-1.5 flex items-center gap-2 transition-opacity duration-500 ${
          isVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {quickButtons.map((btn) => {
          const active = selectedPattern === btn.pattern;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => {
                audioEngine.playLeafRustle();
                btn.onClick();
              }}
              className={`px-2.5 py-1 rounded-full font-hand text-sm font-bold flex items-center gap-1 border transition-colors ${
                active
                  ? 'bg-[#e7cf9e] border-[#8c6239] text-[#3d2b1f]'
                  : 'border-transparent text-[#59402e] hover:bg-[#efe0c4]'
              }`}
            >
              <span className="text-[10px] font-display opacity-65">{btn.key}</span>
              {btn.icon}
              <span>{btn.label}</span>
            </button>
          );
        })}
      </div>

      {/* Hold Q or Tab SVG Radial Menu centered at pointer */}
      <RadialMenu
        isOpen={radialOpen}
        centerX={radialCenter.x}
        centerY={radialCenter.y}
        hoveredSector={hoveredSector}
        selectedPattern={selectedPattern}
        labels={{
          plant: strings.plantAction,
          water: strings.waterAction,
          harvest: strings.harvestAction,
          evening: strings.knitEvening,
        }}
        onHoverSector={(sec) => {
          hoveredSectorRef.current = sec;
          setHoveredSector(sec);
          if (sec >= 0 && sec < 4) onSelectPattern(sectorToPattern[sec]);
        }}
        onSelectSector={(pat, sec) => {
          audioEngine.playLeafRustle();
          onSelectPattern(pat);
          setRadialOpen(false);
          if (sec === 0 && firstEmptyPlot) onAction('plot', firstEmptyPlot.id);
          else if (sec === 1 && firstWaterablePlot) onAction('plot', firstWaterablePlot.id);
          else if (sec === 2 && firstReadyPlot) onAction('plot', firstReadyPlot.id);
          else if (sec === 3) onOpenEvening();
          else onTriggerPattern();
        }}
      />
    </div>
  );
};
