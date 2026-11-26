import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { CHAPTERS } from '../game/gameLogic';
import {
  ActiveDialogue,
  ArtifactId,
  ChapterId,
  DEFAULT_KEY_BINDINGS,
  EndingType,
  GameSimulationState,
  GraphicsQuality,
  KeyBindings,
  LanguageCode,
  SaveProgress,
} from '../game/types';
import { LANGUAGES, UIStrings } from '../game/localization';
import { audioEngine } from '../audio/AudioEngine';

/* ---------- 1. Dialogue & Choice Modal ---------- */
export const DialogueModal: React.FC<{
  dialogue: ActiveDialogue;
  strings: UIStrings;
  onChoice?: (action: string) => void;
  onClose: () => void;
}> = ({ dialogue, strings, onChoice, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-4 bg-black/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={dialogue.speakerName}
        className="df-panel rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-amber-200/15 pb-3">
          <div className="flex items-center gap-2.5">
            {dialogue.isVoiceLetter && <Volume2 className="w-4 h-4 text-rose-300" />}
            <h2 className="font-display text-lg text-amber-200">{dialogue.speakerName}</h2>
          </div>
          {!dialogue.choice && (
            <button
              type="button"
              onClick={() => {
                audioEngine.playUiClick();
                onClose();
              }}
              className="df-btn p-1 rounded text-amber-100/70 hover:text-amber-100"
              aria-label={strings.close}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="space-y-2.5 text-sm sm:text-base leading-relaxed text-amber-50/95">
          {dialogue.lines.map((line, i) => (
            <p key={i} className={dialogue.isVoiceLetter ? 'italic text-rose-100/90' : ''}>
              {line}
            </p>
          ))}
        </div>

        {dialogue.choice ? (
          <div className="pt-2 space-y-2.5">
            <p className="text-xs text-amber-200/80 font-display">{dialogue.choice.prompt}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onChoice?.(dialogue.choice!.optionA.action);
                }}
                className="df-btn df-btn-primary rounded-lg py-2.5 px-4 text-xs"
              >
                {dialogue.choice.optionA.label}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onChoice?.(dialogue.choice!.optionB.action);
                }}
                className="df-btn rounded-lg py-2.5 px-4 text-xs border border-amber-300/40 bg-black/35 text-amber-100"
              >
                {dialogue.choice.optionB.label}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                audioEngine.playUiClick();
                onClose();
              }}
              className="df-btn df-btn-primary rounded-lg py-2 px-5 text-xs"
            >
              {strings.close}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- 2. Diary / Journal Modal ---------- */
export const DiaryModal: React.FC<{
  sim: GameSimulationState;
  strings: UIStrings;
  onClose: () => void;
}> = ({ sim, strings, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.journal}
        className="df-panel rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[80vh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-amber-200/15 pb-3">
          <h2 className="font-display text-xl text-amber-200">{strings.journal}</h2>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onClose();
            }}
            className="df-btn p-1 rounded text-amber-100/75"
            aria-label={strings.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="df-scroll overflow-y-auto space-y-3 pr-1">
          {[...sim.diary].reverse().map((entry, idx) => (
            <div key={idx} className="p-3 rounded-lg bg-black/30 border border-amber-200/15">
              <div className="text-[11px] font-display text-amber-300/80 mb-1 tabular-nums">
                {strings.dayLabel} {entry.day}
              </div>
              <p
                className={`text-sm leading-relaxed ${
                  entry.day === 12 && entry.text.includes('Thank you for waiting')
                    ? 'italic font-display text-rose-200'
                    : entry.uncanny
                      ? 'text-rose-100/90'
                      : 'text-amber-50/90'
                }`}
              >
                {entry.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------- 3. Evening Knitting & Candle Modal ---------- */
export const KnittingModal: React.FC<{
  sim: GameSimulationState;
  strings: UIStrings;
  onKnitRow: () => void;
  onFinishEvening: () => void;
  onClose: () => void;
}> = ({ sim, strings, onKnitRow, onFinishEvening, onClose }) => {
  const rows = Array.from({ length: 21 }, (_, i) => i);
  const initialChar = (sim.playerName[0] || 'G').toUpperCase();

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.eveningTitle}
        className="df-panel rounded-xl max-w-md w-full p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-amber-200/15 pb-3">
          <h2 className="font-display text-xl text-amber-200">{strings.eveningTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            className="df-btn p-1 rounded text-amber-100/70"
            aria-label={strings.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 21-Row Sweater Grid */}
        <div className="p-4 rounded-xl bg-black/35 border border-amber-200/20 space-y-2">
          <div className="flex justify-between text-xs text-amber-200/80 tabular-nums">
            <span>{strings.sweaterRows}</span>
            <span>{sim.sweaterRows} / 21</span>
          </div>
          <div className="flex flex-col-reverse gap-1">
            {rows.map((r) => {
              const knitted = r < sim.sweaterRows;
              const mat = sim.sweaterMaterials[r];
              const isBorrowedRow11 = r === 10 && sim.day >= 12;
              const isWeird = mat === 'root_eye' || mat === 'tooth_enamel' || mat === 'soft_ash';
              const showInitial = sim.sweaterRows >= 17 && r === 16;
              return (
                <div
                  key={r}
                  className={`h-2.5 rounded-sm transition-all flex items-center justify-center text-[9px] font-display ${
                    knitted
                      ? isBorrowedRow11
                        ? 'bg-indigo-300/80 border border-indigo-200/45 text-black font-bold'
                        : isWeird
                          ? 'bg-rose-400/80 border border-rose-200/40 text-black font-bold'
                          : 'bg-amber-200/80 border border-amber-100/40 text-black font-bold'
                      : 'bg-white/5 border border-white/10'
                  }`}
                >
                  {showInitial ? initialChar : ''}
                </div>
              );
            })}
          </div>
          {sim.sweaterRows >= 21 ? (
            <p className="text-xs italic text-amber-200/95 pt-1 text-center">
              Row 21 · Mila says: “Ready? Put it on.”
            </p>
          ) : (
            sim.sweaterRows >= 17 && (
              <p className="text-xs italic text-rose-200/85 pt-1 text-center">
                Row 17 spells “{initialChar}” in the stitches.
              </p>
            )
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={sim.knittedToday || sim.sweaterRows >= 21}
            onClick={() => {
              audioEngine.playActionSfx('knit');
              onKnitRow();
            }}
            className="df-btn rounded-lg py-2.5 px-4 text-xs border border-rose-300/45 bg-rose-950/45 text-rose-100 flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {strings.knitRowBtn}
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onFinishEvening();
            }}
            className="df-btn df-btn-primary rounded-lg py-2.5 px-4 text-xs flex items-center justify-center gap-1.5"
          >
            <Flame className="w-3.5 h-3.5" />
            {strings.blowCandleBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------- 4. Chapter Select & Artifact Shelf ---------- */
export const ChapterSelectModal: React.FC<{
  strings: UIStrings;
  saveProgress: SaveProgress;
  onSelectChapter: (ch: ChapterId) => void;
  onClose: () => void;
}> = ({ strings, saveProgress, onSelectChapter, onClose }) => {
  const allArtifacts: ArtifactId[] = [
    'pink_seedling',
    'seventh_feather',
    'aunt_ro_tape',
    'giant_tooth',
    'mask_ribbon',
    'cellar_key',
    'knitted_sweater',
    'meadow_eye',
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.chapterSelect}
        className="df-panel rounded-xl max-w-3xl w-full p-6 space-y-5 max-h-[88vh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-amber-200/15 pb-3">
          <h2 className="font-display text-xl sm:text-2xl text-amber-200">{strings.chapterSelect}</h2>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onClose();
            }}
            className="df-btn p-1.5 rounded text-amber-100/75"
            aria-label={strings.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CHAPTERS.map((ch) => {
              const unlocked = saveProgress.unlockedChapters.includes(ch.id);
              const completed = saveProgress.completedChapters.includes(ch.id);
              const meta = strings.chapters[ch.id];

              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    audioEngine.playStartChime();
                    onSelectChapter(ch.id);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors duration-150 ${
                    unlocked
                      ? 'df-btn border-amber-300/35 bg-black/35 hover:bg-amber-950/35'
                      : 'border-white/10 bg-black/25 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm text-amber-100">
                      {unlocked ? meta.title : `${strings.statusLocked} · ${ch.number}`}
                    </span>
                    {completed ? (
                      <span className="text-[11px] text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {strings.statusCompleted}
                      </span>
                    ) : unlocked ? (
                      <span className="text-[11px] text-amber-300">{strings.statusUnlocked}</span>
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-amber-100/40" />
                    )}
                  </div>
                  <p className="text-xs text-amber-100/65 mt-1">
                    {unlocked ? meta.subtitle : strings.lockedSpoilerFree}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Testimony & Artifact Shelf */}
          <div className="pt-3 border-t border-amber-200/15 space-y-2.5">
            <h3 className="font-display text-sm text-amber-200 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-300" />
              {strings.artifactsShelf}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {allArtifacts.map((art) => {
                const owned = saveProgress.artifacts.includes(art);
                return (
                  <div
                    key={art}
                    className={`p-2.5 rounded-lg border text-xs text-center ${
                      owned
                        ? 'border-amber-300/45 bg-amber-950/30 text-amber-100'
                        : 'border-white/10 bg-black/25 text-amber-100/35'
                    }`}
                  >
                    {owned ? strings.artifacts[art] : '???'}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 5. Settings & Key/Mouse Rebinding Modal ---------- */
export const SettingsModal: React.FC<{
  strings: UIStrings;
  language: LanguageCode;
  graphics: GraphicsQuality;
  bindings: KeyBindings;
  onChangeLanguage: (l: LanguageCode) => void;
  onChangeGraphics: (g: GraphicsQuality) => void;
  onChangeBindings: (b: KeyBindings) => void;
  onClose: () => void;
}> = ({
  strings,
  language,
  graphics,
  bindings,
  onChangeLanguage,
  onChangeGraphics,
  onChangeBindings,
  onClose,
}) => {
  const [listeningField, setListeningField] = useState<keyof KeyBindings | null>(null);
  const [audioState, setAudioState] = useState(() => audioEngine.getState());

  useEffect(() => {
    return audioEngine.subscribe(() => setAudioState(audioEngine.getState()));
  }, []);

  useEffect(() => {
    if (!listeningField) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onChangeBindings({ ...bindings, [listeningField]: e.code });
      setListeningField(null);
    };
    const onMouse = (e: MouseEvent) => {
      if (e.button === 2 || e.button === 1) {
        e.preventDefault();
        const code = e.button === 2 ? 'MouseRight' : 'MouseMiddle';
        onChangeBindings({ ...bindings, [listeningField]: code });
        setListeningField(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMouse, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouse, true);
    };
  }, [listeningField, bindings, onChangeBindings]);

  const bindingRows: Array<{ key: keyof KeyBindings; label: string }> = [
    { key: 'moveForward', label: 'Forward' },
    { key: 'moveBackward', label: 'Backward' },
    { key: 'moveLeft', label: 'Left' },
    { key: 'moveRight', label: 'Right' },
    { key: 'jump', label: 'Jump' },
    { key: 'interact', label: 'Interact' },
    { key: 'recenterCamera', label: strings.recenterCam },
    { key: 'journal', label: strings.journal },
    { key: 'pause', label: strings.pause },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.settings}
        className="df-panel rounded-xl max-w-xl w-full p-6 space-y-5 max-h-[88vh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-amber-200/15 pb-3">
          <h2 className="font-display text-xl text-amber-200">{strings.settings}</h2>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onClose();
            }}
            className="df-btn p-1.5 rounded text-amber-100/75"
            aria-label={strings.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="df-scroll overflow-y-auto space-y-5 pr-1">
          {/* Language & Graphics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-display text-amber-200/80 block">
                {strings.languageLabel}
              </label>
              <select
                value={language}
                onChange={(e) => {
                  audioEngine.playUiClick();
                  onChangeLanguage(e.target.value as LanguageCode);
                }}
                className="w-full df-panel-soft rounded-lg px-3 py-2 text-xs text-amber-100 border border-amber-300/35"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#181526]">
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-display text-amber-200/80">{strings.graphicsLabel}</div>
              <div className="grid grid-cols-4 gap-1">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      audioEngine.playUiClick();
                      onChangeGraphics(g);
                    }}
                    className={`py-2 px-1 rounded text-[11px] font-display border ${
                      graphics === g
                        ? 'bg-amber-500/25 border-amber-300 text-amber-100'
                        : 'border-amber-200/15 bg-black/30 text-amber-100/65'
                    }`}
                  >
                    {strings.graphics[g]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Audio Volumes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-amber-200/15">
            <div className="space-y-1">
              <div className="text-xs text-amber-200/80 flex justify-between">
                <span>{strings.musicVolume}</span>
                <span className="tabular-nums">{Math.round(audioState.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioState.musicVolume}
                onChange={(e) => {
                  audioEngine.playSliderRustle();
                  audioEngine.setMusicVolume(Number(e.target.value));
                }}
                className="w-full accent-amber-400"
              />
            </div>

            <div className="space-y-1">
              <div className="text-xs text-amber-200/80 flex justify-between">
                <span>{strings.ambientVolume}</span>
                <span className="tabular-nums">{Math.round(audioState.ambientVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioState.ambientVolume}
                onChange={(e) => {
                  audioEngine.playSliderRustle();
                  audioEngine.setAmbientVolume(Number(e.target.value));
                }}
                className="w-full accent-amber-400"
              />
            </div>
          </div>

          {/* Key & Mouse Rebinding */}
          <div className="space-y-2.5 pt-2 border-t border-amber-200/15">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs text-amber-200">{strings.keyBindings}</h3>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onChangeBindings(DEFAULT_KEY_BINDINGS);
                }}
                className="text-xs text-amber-300/80 hover:text-amber-200 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                {strings.resetDefaults}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {bindingRows.map((row) => {
                const isListening = listeningField === row.key;
                return (
                  <div
                    key={row.key}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/30 border border-amber-200/15 text-xs"
                  >
                    <span className="text-amber-100/80">{row.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playUiClick();
                        setListeningField(row.key);
                      }}
                      className={`px-2.5 py-1 rounded border font-mono text-[11px] ${
                        isListening
                          ? 'border-rose-300 bg-rose-900/40 text-rose-100'
                          : 'border-amber-300/35 bg-amber-950/35 text-amber-200'
                      }`}
                    >
                      {isListening ? '...' : bindings[row.key]}
                    </button>
                  </div>
                );
              })}
            </div>
            {listeningField && (
              <p className="text-xs text-rose-200 text-center">{strings.pressKeyToBind}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 6. Pause Modal ---------- */
export const PauseModal: React.FC<{
  strings: UIStrings;
  onResume: () => void;
  onOpenChapters: () => void;
  onOpenSettings: () => void;
  onRestartChapter: () => void;
  onReturnTitle: () => void;
}> = ({
  strings,
  onResume,
  onOpenChapters,
  onOpenSettings,
  onRestartChapter,
  onReturnTitle,
}) => {
  const [confirmChapters, setConfirmChapters] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.pause}
        className="df-panel rounded-xl max-w-sm w-full p-6 space-y-4"
      >
        {confirmChapters ? (
          <>
            <h2 className="font-display text-lg text-amber-200">{strings.confirmChapterTitle}</h2>
            <p className="text-xs text-amber-100/80 leading-relaxed">{strings.confirmChapterBody}</p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  setConfirmChapters(false);
                  onOpenChapters();
                }}
                className="df-btn df-btn-primary rounded-lg py-2.5 px-3 text-xs"
              >
                {strings.confirmYes}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  setConfirmChapters(false);
                }}
                className="df-btn rounded-lg py-2.5 px-3 text-xs border border-amber-300/35 bg-black/35 text-amber-100"
              >
                {strings.confirmNo}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="font-display text-2xl text-amber-200 text-center">{strings.pause}</h2>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onResume();
                }}
                className="df-btn df-btn-primary rounded-lg py-2.5 px-4 text-xs"
              >
                {strings.resume}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  setConfirmChapters(true);
                }}
                className="df-btn rounded-lg py-2.5 px-4 text-xs border border-amber-300/35 bg-black/35 text-amber-100"
              >
                {strings.chapterSelect}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onOpenSettings();
                }}
                className="df-btn rounded-lg py-2.5 px-4 text-xs border border-amber-300/35 bg-black/35 text-amber-100"
              >
                {strings.settings}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onRestartChapter();
                }}
                className="df-btn rounded-lg py-2.5 px-4 text-xs border border-amber-300/35 bg-black/35 text-amber-100"
              >
                {strings.restartChapter}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playUiClick();
                  onReturnTitle();
                }}
                className="df-btn rounded-lg py-2.5 px-4 text-xs border border-rose-300/30 bg-rose-950/35 text-rose-100"
              >
                {strings.mainMenu}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* ---------- 7. Ending Screen (Harvest / Sweater / Seventh) ---------- */
export const EndingScreen: React.FC<{
  ending: EndingType;
  sim: GameSimulationState;
  strings: UIStrings;
  onPlayAgain: () => void;
  onOpenChapters: () => void;
}> = ({ ending, sim, strings, onPlayAgain, onOpenChapters }) => {
  const title =
    ending === 'seventh'
      ? strings.endingSeventhTitle
      : ending === 'sweater'
        ? strings.endingSweaterTitle
        : strings.endingHarvestTitle;
  const body =
    ending === 'seventh'
      ? strings.endingSeventhBody
      : ending === 'sweater'
        ? strings.endingSweaterBody
        : strings.endingHarvestBody;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="df-panel rounded-xl max-w-lg w-full p-7 space-y-5 text-center"
      >
        <h2 className="font-display text-2xl sm:text-3xl text-amber-200">{title}</h2>
        <p className="text-sm sm:text-base leading-relaxed text-amber-50/90">{body}</p>
        {ending === 'seventh' && (
          <p className="text-xs italic text-rose-200/85 border-t border-amber-200/15 pt-3">
            {strings.endingSeventhPost}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2 pt-2 text-xs tabular-nums">
          <div className="p-2.5 rounded-lg bg-black/35 border border-amber-200/15">
            <div className="text-amber-200/60">{strings.dayLabel}</div>
            <div className="font-display text-base text-amber-100">{sim.day}/21</div>
          </div>
          <div className="p-2.5 rounded-lg bg-black/35 border border-amber-200/15">
            <div className="text-amber-200/60">{strings.sweaterRows}</div>
            <div className="font-display text-base text-amber-100">{sim.sweaterRows}/21</div>
          </div>
          <div className="p-2.5 rounded-lg bg-black/35 border border-amber-200/15">
            <div className="text-amber-200/60">{strings.harvestAction}</div>
            <div className="font-display text-base text-amber-100">{sim.totalHarvested}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            data-start="true"
            onClick={() => {
              audioEngine.playStartChime();
              onPlayAgain();
            }}
            className="df-btn df-btn-primary rounded-lg py-2.5 px-4 text-xs flex items-center justify-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {strings.playAgain}
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playUiClick();
              onOpenChapters();
            }}
            className="df-btn rounded-lg py-2.5 px-4 text-xs border border-amber-300/35 bg-black/35 text-amber-100"
          >
            {strings.chapterSelect}
          </button>
        </div>
      </div>
    </div>
  );
};
