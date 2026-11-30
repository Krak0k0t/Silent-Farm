import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { LanguageCode } from '../game/types';
import { LANGUAGES, UIStrings } from '../game/localization';
import { audioEngine } from '../audio/AudioEngine';

interface TitleScreenProps {
  strings: UIStrings;
  language: LanguageCode;
  isFullscreen: boolean;
  activeRunDay?: number | null;
  onChangeLanguage: (lang: LanguageCode) => void;
  onStartNewGame: () => void;
  onStartFreshGame?: () => void;
  onOpenSettings: () => void;
  onToggleFullscreen: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  strings,
  language,
  isFullscreen,
  activeRunDay = null,
  onChangeLanguage,
  onStartNewGame,
  onStartFreshGame,
  onOpenSettings,
  onToggleFullscreen,
}) => {
  const [audioState, setAudioState] = useState(() => audioEngine.getState());

  useEffect(() => {
    return audioEngine.subscribe(() => setAudioState(audioEngine.getState()));
  }, []);

  const hasSavedRun = typeof activeRunDay === 'number' && activeRunDay >= 1;
  const primaryLabel = hasSavedRun
    ? `${strings.continueGame} · ${strings.dayLabel} ${activeRunDay}`
    : strings.newGame;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-8">
      {/* Top-Right Corner: Minimalist Brass Stamp Buttons (Language, Sound, Settings, Fullscreen) */}
      <div className="flex items-center justify-end gap-2 pointer-events-auto">
        <select
          aria-label={strings.languageLabel}
          value={language}
          onChange={(e) => {
            audioEngine.playUiClick();
            onChangeLanguage(e.target.value as LanguageCode);
          }}
          className="cozy-parchment rounded-full px-3 py-1.5 font-hand text-sm sm:text-base font-bold text-[#3d2b1f] focus:outline-none cursor-pointer"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code} className="bg-[#f6ecd7] text-[#3d2b1f]">
              {l.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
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
          onClick={() => {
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
          onClick={() => {
            audioEngine.playUiClick();
            onToggleFullscreen();
          }}
          className="cozy-brass-btn w-9 h-9 rounded-full flex items-center justify-center"
          aria-label={isFullscreen ? strings.exitFullscreen : strings.fullscreen}
          title={isFullscreen ? strings.exitFullscreen : strings.fullscreen}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Pure Diegetic Title & Carved Wooden CTA over Open 3D Meadow */}
      <div className="my-auto max-w-sm pointer-events-auto flex flex-col items-start gap-4 pl-1 sm:pl-4">
        <div className="space-y-1">
          <h1
            className="font-display text-5xl sm:text-6xl font-bold tracking-wide text-[#fbf4e4] leading-none"
            style={{
              textShadow:
                '0 2px 10px rgba(48, 32, 18, 0.55), 0 1px 0 rgba(61, 43, 31, 0.85)',
            }}
          >
            {strings.gameTitle}
          </h1>
          <p
            className="font-hand text-sm text-[#fbf4e4]/80 tracking-wide pl-0.5"
            style={{ textShadow: '0 1px 6px rgba(40, 26, 15, 0.85), 0 0 2px rgba(40, 26, 15, 0.7)' }}
          >
            {strings.gameSubtitle}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={() => {
              audioEngine.playStartChime();
              onStartNewGame();
            }}
            className="cozy-wood-btn rounded-xl py-3 px-7 text-base sm:text-lg tracking-wider flex items-center gap-2.5 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{primaryLabel}</span>
          </button>

          {hasSavedRun && onStartFreshGame && (
            <button
              type="button"
              data-testid="fresh-game-btn"
              onClick={() => {
                audioEngine.playStartChime();
                onStartFreshGame();
              }}
              className="cozy-parchment rounded-lg px-4 py-1.5 font-hand text-base font-bold text-[#3d2b1f] hover:bg-[#fcf5e6] transition-colors cursor-pointer shadow-sm"
            >
              {strings.newGame}
            </button>
          )}
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
};
