import React from 'react';
import { BookOpen, Maximize2, Minimize2, Settings, Play } from 'lucide-react';
import { Difficulty, GraphicsQuality, LanguageCode, SaveProgress } from '../game/types';
import { LANGUAGES, UIStrings } from '../game/localization';
import { audioEngine } from '../audio/AudioEngine';
import { AudioMiniPlayer } from './AudioMiniPlayer';

interface TitleScreenProps {
  strings: UIStrings;
  language: LanguageCode;
  difficulty: Difficulty;
  graphics: GraphicsQuality;
  saveProgress: SaveProgress;
  isFullscreen: boolean;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeDifficulty: (d: Difficulty) => void;
  onChangeGraphics: (g: GraphicsQuality) => void;
  onStartNewGame: () => void;
  onContinueGame: () => void;
  onOpenChapters: () => void;
  onOpenSettings: () => void;
  onToggleFullscreen: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  strings,
  language,
  difficulty,
  graphics,
  saveProgress,
  isFullscreen,
  onChangeLanguage,
  onChangeDifficulty,
  onChangeGraphics,
  onStartNewGame,
  onContinueGame,
  onOpenChapters,
  onOpenSettings,
  onToggleFullscreen,
}) => {
  const hasContinue = saveProgress.unlockedChapters.length > 1 || saveProgress.completedChapters.length > 0;

  const difficultyStyles: Record<Difficulty, string> = {
    story: 'bg-emerald-900/60 border-emerald-400/70 text-emerald-100',
    classic: 'bg-amber-900/65 border-amber-400/80 text-amber-100',
    dread: 'bg-rose-950/75 border-rose-400/75 text-rose-100',
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar: Audio Mini-Player, Language Switcher, Fullscreen */}
      <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <AudioMiniPlayer strings={strings} />

        <div className="flex items-center gap-2">
          <select
            aria-label={strings.languageLabel}
            value={language}
            onChange={(e) => {
              audioEngine.playUiClick();
              onChangeLanguage(e.target.value as LanguageCode);
            }}
            className="df-panel-soft rounded-lg px-3 py-2 text-xs text-amber-100 border border-amber-300/35 focus:outline-none focus:border-amber-300"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-[#181526] text-amber-50">
                {l.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onOpenSettings();
            }}
            className="df-panel-soft df-btn rounded-lg px-3 py-2 text-xs text-amber-100 flex items-center gap-1.5 whitespace-nowrap"
            aria-label={strings.settings}
          >
            <Settings className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">{strings.settings}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onToggleFullscreen();
            }}
            className="df-panel-soft df-btn rounded-lg px-3 py-2 text-xs text-amber-100 flex items-center gap-1.5 whitespace-nowrap"
            aria-label={isFullscreen ? strings.exitFullscreen : strings.fullscreen}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
            )}
          </button>
        </div>
      </div>

      {/* Left-Aligned Title Lockup & Menu Actions (leaving 3D Garr centerpiece unobstructed) */}
      <div className="my-auto max-w-md pointer-events-auto">
        <div className="df-panel rounded-xl p-6 sm:p-7 space-y-5">
          {/* Custom Inline SVG Title Emblem */}
          <div className="flex items-center gap-3.5">
            <svg
              viewBox="0 0 64 64"
              className="w-12 h-12 shrink-0"
              aria-hidden="true"
            >
              <circle cx="32" cy="32" r="29" fill="#1e1930" stroke="#d9a952" strokeWidth="2" />
              <path
                d="M14 38 Q32 16 50 38 Q32 52 14 38 Z"
                fill="#f5efe6"
                stroke="#c9a55c"
                strokeWidth="1.8"
              />
              <circle cx="32" cy="35" r="7.5" fill="#9c4255" />
              <circle cx="32" cy="35" r="3.4" fill="#120c18" />
              <path d="M32 9 L35 17 L29 17 Z" fill="#f0c878" />
            </svg>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-amber-100 leading-tight">
                {strings.gameTitle}
              </h1>
              <p className="text-xs sm:text-sm text-amber-200/75 mt-1">{strings.gameSubtitle}</p>
            </div>
          </div>

          {/* Primary Menu Buttons (<= 3 main actions) */}
          <div className="flex flex-col gap-2.5">
            {hasContinue ? (
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  audioEngine.playStartChime();
                  onContinueGame();
                }}
                className="df-btn df-btn-primary rounded-lg py-3 px-5 text-sm tracking-wider flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                {strings.continueGame}
              </button>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  audioEngine.playStartChime();
                  onStartNewGame();
                }}
                className="df-btn df-btn-primary rounded-lg py-3 px-5 text-sm tracking-wider flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                {strings.newGame}
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {hasContinue && (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playStartChime();
                    onStartNewGame();
                  }}
                  className="df-btn rounded-lg py-2.5 px-3 text-xs border border-amber-300/35 bg-amber-950/35 text-amber-100 whitespace-nowrap"
                >
                  {strings.newGame}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onOpenChapters();
                }}
                className={`df-btn rounded-lg py-2.5 px-3 text-xs border border-amber-300/35 bg-amber-950/35 text-amber-100 flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  hasContinue ? '' : 'col-span-2'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                {strings.chapterSelect}
              </button>
            </div>
          </div>

          {/* Difficulty Selector with Smooth Color Tween */}
          <div className="space-y-1.5 pt-1 border-t border-amber-200/15">
            <div className="text-[11px] text-amber-200/75 font-display tracking-wider">
              {strings.difficultyLabel}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['story', 'classic', 'dread'] as Difficulty[]).map((d) => {
                const active = difficulty === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      audioEngine.playUiClick();
                      onChangeDifficulty(d);
                    }}
                    className={`rounded-md py-1.5 px-2 text-xs font-display border transition-colors duration-300 whitespace-nowrap ${
                      active
                        ? difficultyStyles[d]
                        : 'border-amber-200/15 bg-black/25 text-amber-100/65 hover:text-amber-100'
                    }`}
                  >
                    {strings.difficulties[d]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4-Level Graphics Preset Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-amber-200/75 font-display tracking-wider">
              {strings.graphicsLabel}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => {
                const active = graphics === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      audioEngine.playUiClick();
                      onChangeGraphics(g);
                    }}
                    className={`rounded-md py-1.5 px-1.5 text-xs font-display border transition-colors duration-200 whitespace-nowrap ${
                      active
                        ? 'bg-amber-500/25 border-amber-300 text-amber-100'
                        : 'border-amber-200/15 bg-black/25 text-amber-100/60 hover:text-amber-100'
                    }`}
                  >
                    {strings.graphics[g]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Safe-Margin Flat Control Hint */}
      <div className="mx-auto px-4 py-1.5 rounded-lg bg-[#100e1a]/78 border border-amber-200/15 text-center text-xs text-amber-100/90 tracking-wide">
        {strings.controlsHint}
      </div>
    </div>
  );
};
