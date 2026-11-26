import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  advanceToNextDay,
  computeDread,
  createStateForChapter,
  fishInPond,
  getDefaultSaveProgress,
  harvestPlot,
  interactWithChickens,
  knitSweaterRow,
  loadSaveProgress,
  mergeSaveProgress,
  openDiary,
  persistSaveProgress,
  plantPlot,
  resolveDay8SleepChoice,
  resolveDay12EyeChoice,
  resolveDay14PondBlink,
  resolveDay20EyeChoice,
  resolveEnding,
  waterPlot,
} from './game/gameLogic';
import { buildDialogueForSpeaker, getDayScript, isRussianFamily } from './game/chapters';
import { getStrings, isRtlLanguage } from './game/localization';
import {
  ActiveDialogue,
  ChapterId,
  DEFAULT_KEY_BINDINGS,
  Difficulty,
  GameScreenState,
  GameSimulationState,
  GraphicsQuality,
  InteractionTargetKind,
  KeyBindings,
  LanguageCode,
  SaveProgress,
} from './game/types';
import { audioEngine } from './audio/AudioEngine';
import { mountSilentFarmScene, SceneCallbacks, SceneExternalBridge } from './scene/SilentFarmScene';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import {
  ChapterSelectModal,
  DialogueModal,
  DiaryModal,
  EndingScreen,
  KnittingModal,
  PauseModal,
  SettingsModal,
} from './components/Modals';

const PREFS_KEY = 'silent_farm_prefs_v1';

interface SavedPrefs {
  language: LanguageCode;
  graphics: GraphicsQuality;
  difficulty: Difficulty;
  bindings: KeyBindings;
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        language: 'en',
        graphics: 'high',
        difficulty: 'classic',
        bindings: DEFAULT_KEY_BINDINGS,
      };
    }
    const p = JSON.parse(raw) as Partial<SavedPrefs>;
    return {
      language: p.language ?? 'en',
      graphics: p.graphics ?? 'high',
      difficulty: p.difficulty ?? 'classic',
      bindings: { ...DEFAULT_KEY_BINDINGS, ...(p.bindings ?? {}) },
    };
  } catch {
    return {
      language: 'en',
      graphics: 'high',
      difficulty: 'classic',
      bindings: DEFAULT_KEY_BINDINGS,
    };
  }
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [language, setLanguage] = useState<LanguageCode>(initialPrefs.language);
  const [graphics, setGraphics] = useState<GraphicsQuality>(initialPrefs.graphics);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialPrefs.difficulty);
  const [bindings, setBindings] = useState<KeyBindings>(initialPrefs.bindings);

  const [saveProgress, setSaveProgress] = useState<SaveProgress>(() => loadSaveProgress());
  const [screenState, setScreenState] = useState<GameScreenState>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const [sim, setSim] = useState<GameSimulationState>(() => {
    const params = new URLSearchParams(window.location.search);
    const reqDay = Number(params.get('day'));
    const reqEnding = params.get('ending');
    if (reqDay === 12) {
      const s12 = createStateForChapter('ch_4', initialPrefs.difficulty, 'Garr', loadSaveProgress().artifacts);
      return {
        ...s12,
        day: 12,
        sweaterRows: 10,
        day12ClockMinutes: 540,
        plots: s12.plots.map((p, i) => ({
          id: i,
          state: i < 4 ? 'planted' : 'empty',
          crop: i === 1 ? 'root_eye' : i < 4 ? 'pink_bloom' : null,
          growthDays: 0,
          wateredToday: false,
          eyePeekedToday: false,
        })),
      };
    }
    if (reqDay === 20 || reqDay === 21) {
      const s21 = createStateForChapter('ch_8', initialPrefs.difficulty, 'Garr', loadSaveProgress().artifacts);
      return {
        ...s21,
        day: reqDay,
        sweaterRows: reqDay === 21 ? 20 : 19,
        blinkedPondDay14: true,
        scaredChickens: false,
        ending: reqEnding === 'harvest' || reqEnding === 'sweater' || reqEnding === 'seventh' ? reqEnding : null,
        plots: s21.plots.map((p, i) => ({
          id: i,
          state: i < 4 ? 'ready' : 'planted',
          crop: i === 1 ? 'root_eye' : 'pink_bloom',
          growthDays: 1,
          wateredToday: false,
          eyePeekedToday: false,
        })),
      };
    }
    if (reqDay >= 1 && reqDay <= 21) {
      const sN = createStateForChapter('ch_1', initialPrefs.difficulty, 'Garr', loadSaveProgress().artifacts);
      return { ...sN, day: reqDay };
    }
    return createStateForChapter('ch_1', initialPrefs.difficulty, 'Garr', loadSaveProgress().artifacts);
  });

  // Sub-modals & Transitions
  const [activeDialogue, setActiveDialogue] = useState<ActiveDialogue | null>(null);
  const [showDiary, setShowDiary] = useState(false);
  const [showEvening, setShowEvening] = useState(false);
  const [showChapters, setShowChapters] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [dayBanner, setDayBanner] = useState<string | null>(null);
  const [dayBannerDrying, setDayBannerDrying] = useState(false);
  const [day12WaveReady, setDay12WaveReady] = useState(false);
  const [curtainDown, setCurtainDown] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneBridgeRef = useRef<SceneExternalBridge | null>(null);

  const strings = useMemo(() => getStrings(language), [language]);
  const rtl = isRtlLanguage(language);

  // Sync document.body.dataset.state & RTL direction
  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  useEffect(() => {
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [rtl, language]);

  // Persist user preferences
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ language, graphics, difficulty, bindings })
      );
    } catch {
      // Ignore storage error
    }
  }, [language, graphics, difficulty, bindings]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Show Day N banner (Day 12 holds 0.5s longer and dries into hollow outline for 12 frames!)
  const triggerDayBanner = useCallback(
    (dayNum: number) => {
      const script = getDayScript(dayNum);
      const subtitle = isRussianFamily(language) ? script.titleRu : script.titleEn;
      setDayBanner(`${strings.dayLabel} ${dayNum} · ${subtitle}`);
      setDayBannerDrying(false);
      if (dayNum === 12) {
        audioEngine.playDay12TitleNote();
        window.setTimeout(() => setDayBannerDrying(true), 2000);
        window.setTimeout(() => {
          setDayBanner(null);
          setDayBannerDrying(false);
        }, 3100);
      } else {
        window.setTimeout(() => setDayBanner(null), 2600);
      }
    },
    [language, strings.dayLabel]
  );

  // Sync audio context with game phase, Day 18 uneven waltz & dread
  useEffect(() => {
    const dread = computeDread(sim);
    audioEngine.setDread(dread);
    audioEngine.setUnevenLoop(sim.day === 18);
    if (screenState === 'title') {
      audioEngine.setContext('menu');
    } else if (sim.phase === 'evening' || showEvening) {
      audioEngine.setContext('evening');
    } else if (dread > 0.65) {
      audioEngine.setContext('dread');
    } else {
      audioEngine.setContext('meadow');
    }
  }, [screenState, sim, showEvening]);

  const handleOpenDiary = useCallback(() => {
    setSim((s) => openDiary(s));
    setShowDiary(true);
  }, []);

  // Interaction Handler (wired to both 3D raycast clicks and HUD dock buttons)
  const handleWorldInteract = useCallback(
    (kind: InteractionTargetKind, targetId?: number) => {
      const ru = isRussianFamily(language);

      if (kind === 'plot' && typeof targetId === 'number') {
        // Day 20 Noon: ОНО emergence when approaching / clicking Plot #2
        if (sim.day === 20 && targetId === 1 && !sim.eventResolvedToday && !sim.day20EyeChoice) {
          audioEngine.speakWhisper(
            ru ? 'спасибо, что поливал' : 'thank you for watering',
            'aunt_ro',
            ru ? 'ru-RU' : 'en-US'
          );
          setActiveDialogue(buildDialogueForSpeaker('eye', 20, language, sim.playerName));
          return;
        }

        const plot = sim.plots.find((p) => p.id === targetId);
        if (!plot) return;

        if (plot.state === 'empty') {
          const res = plantPlot(sim, targetId);
          if (res.ok) {
            setSim(res.next);
            audioEngine.playActionSfx('plant');
          }
          return;
        }
        if (plot.state === 'ready') {
          const res = harvestPlot(sim, targetId);
          if (res.ok) {
            setSim(res.next);
            audioEngine.playActionSfx('harvest');
            sceneBridgeRef.current?.triggerScreenShake(0.22);
            if (res.next.day === 21 && res.next.totalHarvested >= 1) {
              const ending = resolveEnding(res.next);
              const updated = mergeSaveProgress(saveProgress, {
                completed: 'ch_8',
                artifacts: [...res.next.unlockedArtifacts, 'meadow_eye'],
                ending,
              });
              setSaveProgress(updated);
              persistSaveProgress(updated);
              setSim((s) => ({ ...s, ending }));
              if (ending === 'sweater') {
                audioEngine.cutMusicHard();
              }
              setScreenState('gameover');
            }
          }
          return;
        }
        if (!plot.wateredToday) {
          const res = waterPlot(sim, targetId);
          if (res.blockedBeforeNoon) {
            setActiveDialogue({
              speakerId: 'pukhlya',
              speakerName: ru ? 'Большая грядка' : 'The Large Bed',
              lines: [
                ru
                  ? 'Утро ещё не перевалило за полдень. Полей малые грядки, покорми кур или сходи к пруду, прежде чем трогать большую грядку.'
                  : 'It is not yet noon. Water the smaller beds, feed the hens, or visit the pond before touching the large bed.',
              ],
            });
            return;
          }
          if (res.ok) {
            setSim(res.next);
            audioEngine.playActionSfx('water');
            if (res.soilEyeAppeared) {
              sceneBridgeRef.current?.triggerSoilEyePeek(targetId);
              const script = getDayScript(res.next.day);
              if (script.whisperWord && res.next.day !== 12) {
                audioEngine.speakWhisper(script.whisperWord, 'whisper', ru ? 'ru-RU' : 'en-US');
              }
            }
            if (res.startedDay12Eye) {
              setDay12WaveReady(false);
            }
          }
        }
        return;
      }

      if (kind === 'coop') {
        const next = interactWithChickens(sim, false);
        setSim(next);
        if (next.day >= 7) {
          audioEngine.speakWhisper(
            ru ? `${next.playerName}... мы не смогли остановиться` : `${next.playerName}... we could not stop`,
            'choir',
            ru ? 'ru-RU' : 'en-US'
          );
        } else {
          audioEngine.playUiClick();
        }
        if (next.day === 21 && !next.scaredChickens && next.blinkedPondDay14 && next.sweaterRows >= 20) {
          audioEngine.speakWhisper(
            ru
              ? `Это просто игра, ${next.playerName}. Уходи до заката`
              : `It's just a game, ${next.playerName}. Leave before sunset`,
            'seventh',
            ru ? 'ru-RU' : 'en-US'
          );
          setActiveDialogue(buildDialogueForSpeaker('seventh', 21, language, next.playerName));
        } else {
          setActiveDialogue(buildDialogueForSpeaker('chickens', next.day, language, next.playerName));
        }
        return;
      }

      if (kind === 'pond') {
        if (sim.fishedToday) return;
        const { next, catchKind } = fishInPond(sim);
        setSim(next);
        audioEngine.playActionSfx('water');
        if (catchKind === 'blinking_pond') {
          setActiveDialogue({
            speakerId: 'eye',
            speakerName: ru ? 'Пруд' : 'The Pond',
            lines: [
              ru
                ? 'Водная гладь на миг расступается: огромный взгляд из глубины моргает прямо на тебя.'
                : 'The pond surface parts for a heartbeat—a vast submerged eye blinks once at you.',
            ],
            choice: {
              prompt: ru ? 'Ответить пруду?' : 'Answer the pond?',
              optionA: { label: ru ? 'Моргнуть в ответ' : 'Blink Back', action: 'blink_yes' },
              optionB: { label: ru ? 'Отступить' : 'Step Back', action: 'blink_no' },
            },
          });
        } else if (catchKind === 'giant_tooth') {
          const updated = mergeSaveProgress(saveProgress, { artifacts: ['giant_tooth'] });
          setSaveProgress(updated);
          persistSaveProgress(updated);
          setActiveDialogue({
            speakerId: 'narrator',
            speakerName: ru ? 'Улов' : 'Pond Catch',
            lines: [
              ru
                ? 'Леска натянулась до предела. На крючке — белый коренной зуб размером с сапог.'
                : 'The line bends nearly double. You reel up a human molar the size of a boot.',
            ],
          });
        } else if (catchKind === 'sand_boot') {
          setActiveDialogue({
            speakerId: 'narrator',
            speakerName: ru ? 'Пруд' : 'Pond Catch',
            lines: [
              ru
                ? 'Выловлен сапожок. Из него 2.4 секунды сыплется сухой песок — больше, чем могло поместиться. Почему он тёплый?'
                : 'Reeled up an old rubber boot. Dry, warm sand pours from it far longer than its volume could ever hold.',
            ],
          });
        } else {
          setActiveDialogue({
            speakerId: 'narrator',
            speakerName: ru ? 'Пруд' : 'Pond Catch',
            lines: [
              catchKind === 'boot'
                ? ru
                  ? 'Выловлен старый резиновый сапожок.'
                  : 'Reeled in an old rubber boot.'
                : ru
                  ? 'Поймана маленькая серебристая рыбка.'
                  : 'Caught a tiny silver minnow.',
            ],
          });
        }
        return;
      }

      if (kind === 'mila') {
        const visitedLate = sim.day === 8 && (new Date().getHours() >= 21 || new Date().getHours() <= 5);
        const currentTalkCount = sim.milaTalkCountToday;
        const dread = computeDread(sim);
        setSim((s) => ({
          ...s,
          talkedMilaToday: true,
          milaTalkCountToday: s.milaTalkCountToday + 1,
        }));
        audioEngine.playUiClick();
        setActiveDialogue(
          buildDialogueForSpeaker('mila', sim.day, language, sim.playerName, {
            visitedLate,
            toothCaught: sim.unlockedArtifacts.includes('giant_tooth'),
            day12Resolved: sim.eventResolvedToday,
            milaTalkCount: currentTalkCount,
            dread,
          })
        );
        return;
      }

      if (kind === 'pukhlya') {
        setSim((s) => ({ ...s, talkedPukhlyaToday: true }));
        const dlg = buildDialogueForSpeaker('pukhlya', sim.day, language, sim.playerName, {
          day12Resolved: sim.eventResolvedToday,
        });
        audioEngine.speakWhisper(dlg.lines[0], 'bee', ru ? 'ru-RU' : 'en-US');
        setActiveDialogue(dlg);
        return;
      }

      if (kind === 'mailbox') {
        const dlg = buildDialogueForSpeaker('ro', sim.day, language, sim.playerName);
        audioEngine.speakWhisper(dlg.lines[0], sim.day >= 15 ? 'aunt_ro' : 'whisper', ru ? 'ru-RU' : 'en-US');
        setActiveDialogue(dlg);
        return;
      }

      if (kind === 'porch_chair') {
        setShowEvening(true);
        return;
      }

      if (kind === 'cellar') {
        setSim((s) => ({ ...s, cellarVisitedToday: true, warmth: s.warmth + 1 }));
        if (sim.day >= 15) {
          audioEngine.speakWhisper(
            ru ? 'Ужин скоро. Помой руки' : 'Dinner soon. Wash your hands',
            'aunt_ro',
            ru ? 'ru-RU' : 'en-US'
          );
        } else {
          audioEngine.playActionSfx('eerie');
        }
        setActiveDialogue({
          speakerId: 'ro',
          speakerName: ru ? 'Погреб' : 'The Cellar',
          lines: [
            sim.day < 15
              ? ru
                ? 'Дверца погреба никогда не была заперта. Внизу пахнет сухими яблоками и шерстью.'
                : 'The cellar hatch was never locked. Inside it smells of dried apples and warm wool.'
              : ru
                ? 'Щель погреба открыта шире, чем вчера. Тёплый голос снизу зовёт: «Ужин скоро. Помой руки».'
                : 'The cellar crack has widened again. A warm voice rises from below: "Dinner soon. Wash your hands."',
          ],
        });
        return;
      }

      if (kind === 'greenhouse') {
        setSim((s) => ({ ...s, greenhouseLookedAt: true }));
        audioEngine.playUiClick();
        setActiveDialogue({
          speakerId: 'narrator',
          speakerName: ru ? 'Теплица' : 'Greenhouse',
          lines: [
            sim.day < 9
              ? ru
                ? 'За стеклом пустые тёплые грядки. Тётушка писала не заходить сюда ночью.'
                : 'Empty warm soil beds behind the glass. Aunt Ro wrote not to come here at night.'
              : ru
                ? 'Стоит отвернуться — побеги тянутся вверх почти вдвое быстрее. Когда смотришь прямо, они притворяются обычными ростками.'
                : 'Whenever you turn your back, the blooms surge toward the glass. The moment you look, they freeze back down.',
          ],
        });
        return;
      }

      if (kind === 'bus_stop') {
        if (sim.day === 21 && !sim.scaredChickens && sim.blinkedPondDay14 && sim.sweaterRows >= 20) {
          const updated = mergeSaveProgress(saveProgress, {
            completed: 'ch_8',
            artifacts: [...sim.unlockedArtifacts, 'seventh_feather'],
            ending: 'seventh',
          });
          setSaveProgress(updated);
          persistSaveProgress(updated);
          setSim((s) => ({ ...s, ending: 'seventh' }));
          setScreenState('gameover');
        } else {
          setActiveDialogue({
            speakerId: 'narrator',
            speakerName: ru ? 'Автовокзал' : 'Bus Stop',
            lines: [
              ru
                ? 'Расписание выцвело. Автобус пока не пришёл.'
                : 'The timetable has faded. No bus is waiting yet.',
            ],
          });
        }
      }
    },
    [language, saveProgress, sim]
  );

  // Scene callbacks ref (prevents tearing down WebGL on React re-render)
  const callbacksRef = useRef<SceneCallbacks>({
    onInteract: handleWorldInteract,
    onHoverChange: setHoveredLabel,
  });
  callbacksRef.current = {
    onInteract: handleWorldInteract,
    onHoverChange: setHoveredLabel,
    onPlayerNearChickensFast: () => {
      setSim((s) => (s.scaredChickens ? s : interactWithChickens(s, true)));
    },
    onDay12EyePhase: (phase) => {
      const ru = isRussianFamily(language);
      if (phase === 'ready_to_wave') {
        setDay12WaveReady(true);
        audioEngine.speakWhisper(
          ru ? '...этот... этот...' : '...this one... this one...',
          'choir',
          ru ? 'ru-RU' : 'en-US'
        );
      } else if (phase === 'stepped_back' || phase === 'timed_out') {
        setDay12WaveReady(false);
        sceneBridgeRef.current?.triggerDay12StepBackAnim();
        if (phase === 'stepped_back') {
          audioEngine.speakWhisper(
            ru ? 'ладно. потом. всё потом' : 'alright. later. everything later',
            'whisper',
            ru ? 'ru-RU' : 'en-US'
          );
        }
        setSim((s) => (s.day === 12 && s.day12EyeActive ? resolveDay12EyeChoice(s, false, phase === 'timed_out') : s));
      }
    },
  };

  // Mount Three.js scene ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const bridge = mountSilentFarmScene(mount, sim, screenState, graphics, bindings, callbacksRef);
    sceneBridgeRef.current = bridge;
    return () => {
      bridge.dispose();
      sceneBridgeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push live React state updates into Three.js bridge
  useEffect(() => {
    sceneBridgeRef.current?.setGameState(sim, screenState);
  }, [sim, screenState]);

  useEffect(() => {
    sceneBridgeRef.current?.setGraphicsQuality(graphics);
  }, [graphics]);

  useEffect(() => {
    sceneBridgeRef.current?.setKeyBindings(bindings);
  }, [bindings]);

  // Global Keyboard Shortcuts (Title Enter/Space Start, Esc Pause, J Diary)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screenState === 'title' && !showChapters && !showSettings) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          audioEngine.playStartChime();
          const latestCh = saveProgress.unlockedChapters[saveProgress.unlockedChapters.length - 1] ?? 'ch_1';
          setSim(createStateForChapter(latestCh, difficulty, 'Garr', saveProgress.artifacts));
          setScreenState('playing');
          triggerDayBanner(1);
        }
        return;
      }

      if (screenState === 'playing') {
        if (e.code === bindings.pause || e.code === 'KeyP') {
          if (activeDialogue || showDiary || showEvening || showSettings || showChapters) {
            setActiveDialogue(null);
            setShowDiary(false);
            setShowEvening(false);
            setShowSettings(false);
            setShowChapters(false);
          } else {
            setScreenState('paused');
          }
        } else if (e.code === bindings.journal) {
          if (showDiary) {
            setShowDiary(false);
          } else {
            handleOpenDiary();
          }
        }
      } else if (screenState === 'paused' && (e.code === bindings.pause || e.code === 'KeyP')) {
        setScreenState('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screenState,
    showChapters,
    showSettings,
    activeDialogue,
    showDiary,
    showEvening,
    bindings,
    saveProgress,
    difficulty,
    triggerDayBanner,
  ]);

  // Start / Continue / Chapter Handlers
  const startNewGame = () => {
    const freshSave = getDefaultSaveProgress();
    setSaveProgress(freshSave);
    persistSaveProgress(freshSave);
    const freshSim = createStateForChapter('ch_1', difficulty, 'Garr', []);
    setSim(freshSim);
    setScreenState('playing');
    triggerDayBanner(1);
  };

  const continueGame = () => {
    const latest = saveProgress.unlockedChapters[saveProgress.unlockedChapters.length - 1] ?? 'ch_1';
    const nextSim = createStateForChapter(latest, difficulty, 'Garr', saveProgress.artifacts);
    setSim(nextSim);
    setScreenState('playing');
    triggerDayBanner(nextSim.day);
  };

  const startSpecificChapter = (ch: ChapterId) => {
    const nextSim = createStateForChapter(ch, difficulty, 'Garr', saveProgress.artifacts);
    setSim(nextSim);
    setShowChapters(false);
    setScreenState('playing');
    triggerDayBanner(nextSim.day);
  };

  const handleFinishEvening = () => {
    setShowEvening(false);
    if (sim.day >= 21) {
      const ending = resolveEnding(sim);
      const updated = mergeSaveProgress(saveProgress, {
        completed: 'ch_8',
        artifacts: [...sim.unlockedArtifacts, 'meadow_eye'],
        ending,
      });
      setSaveProgress(updated);
      persistSaveProgress(updated);
      setSim((s) => ({ ...s, ending }));
      if (ending === 'sweater') {
        audioEngine.cutMusicHard();
      }
      setScreenState('gameover');
      return;
    }

    // 95% Curtain Drop transition (leaving 5% slit at bottom!)
    setCurtainDown(true);
    if (sim.day === 12) {
      audioEngine.playRoofCreakSfx();
      window.setTimeout(() => audioEngine.playCocoaPourSfx(true), 650);
    }
    window.setTimeout(() => {
      const adv = advanceToNextDay(sim);
      setSim(adv.next);
      if (adv.chapterCompleted || adv.nextChapterUnlocked) {
        const updated = mergeSaveProgress(saveProgress, {
          completed: adv.chapterCompleted,
          unlocked: adv.nextChapterUnlocked,
          artifacts: adv.next.unlockedArtifacts,
        });
        setSaveProgress(updated);
        persistSaveProgress(updated);
      }
      setCurtainDown(false);
      triggerDayBanner(adv.next.day);
    }, 1050);
  };

  const handleDay12Wave = useCallback(() => {
    const ru = isRussianFamily(language);
    setDay12WaveReady(false);
    sceneBridgeRef.current?.triggerDay12WaveAnim();
    audioEngine.playPureWaveChord();
    audioEngine.speakDay12Pleased(sim.playerName, ru ? 'ru-RU' : 'en-US');
    setSim((s) => resolveDay12EyeChoice(s, true));
  }, [language, sim.playerName]);

  const handleDay12StepBack = useCallback(() => {
    const ru = isRussianFamily(language);
    setDay12WaveReady(false);
    sceneBridgeRef.current?.triggerDay12StepBackAnim();
    audioEngine.speakWhisper(
      ru ? 'ладно. потом. всё потом' : 'alright. later. everything later',
      'whisper',
      ru ? 'ru-RU' : 'en-US'
    );
    setSim((s) => resolveDay12EyeChoice(s, false, false));
  }, [language]);

  const handleDialogueChoice = (action: string) => {
    if (action === 'wave_eye' || action === 'ignore_eye') {
      setSim((s) => resolveDay12EyeChoice(s, action === 'wave_eye'));
      setActiveDialogue(null);
    } else if (action === 'blink_yes' || action === 'blink_no') {
      setSim((s) => resolveDay14PondBlink(s, action === 'blink_yes'));
      setActiveDialogue(null);
    } else if (action === 'day8_nod' || action === 'day8_ignore') {
      setSim((s) => resolveDay8SleepChoice(s, action === 'day8_nod'));
      setActiveDialogue(null);
    } else if (action === 'day20_hug' || action === 'day20_back') {
      setSim((s) => resolveDay20EyeChoice(s, action === 'day20_hug'));
      setActiveDialogue(null);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden themed-cursor">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        data-testid="three-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {screenState === 'title' && (
        <TitleScreen
          strings={strings}
          language={language}
          difficulty={difficulty}
          graphics={graphics}
          saveProgress={saveProgress}
          isFullscreen={isFullscreen}
          onChangeLanguage={setLanguage}
          onChangeDifficulty={setDifficulty}
          onChangeGraphics={setGraphics}
          onStartNewGame={startNewGame}
          onContinueGame={continueGame}
          onOpenChapters={() => setShowChapters(true)}
          onOpenSettings={() => setShowSettings(true)}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {/* Active Playing HUD */}
      {screenState === 'playing' && (
        <GameHUD
          sim={sim}
          strings={strings}
          language={language}
          hoveredLabel={hoveredLabel}
          isFullscreen={isFullscreen}
          onAction={handleWorldInteract}
          onOpenDiary={handleOpenDiary}
          onOpenEvening={() => setShowEvening(true)}
          onOpenPause={() => setScreenState('paused')}
          onOpenSettings={() => setShowSettings(true)}
          onRecenterCamera={() => sceneBridgeRef.current?.recenterCamera()}
          onJump={() => sceneBridgeRef.current?.triggerJump()}
          onToggleFullscreen={toggleFullscreen}
          onVirtualMove={(x, z) => sceneBridgeRef.current?.setVirtualMove(x, z)}
          day12WaveReady={day12WaveReady}
          onDay12Wave={handleDay12Wave}
          onDay12StepBack={handleDay12StepBack}
        />
      )}

      {/* Day N Title Banner (dries into hollow outline on Day 12!) */}
      {dayBanner && screenState === 'playing' && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="df-panel rounded-xl px-6 py-2.5 text-center">
            <div
              className="font-display text-lg sm:text-xl tracking-wider transition-all duration-300"
              style={
                dayBannerDrying
                  ? {
                      color: 'transparent',
                      WebkitTextStroke: '1px rgba(240, 210, 150, 0.72)',
                    }
                  : { color: '#fde68a' }
              }
            >
              {dayBanner}
            </div>
          </div>
        </div>
      )}

      {/* Evening Curtain Transition (stops 5% above the floor) */}
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-50 bg-[#0b0914] transition-transform duration-700 ease-in-out pointer-events-none"
        style={{
          height: '95vh',
          transform: curtainDown ? 'translateY(0)' : 'translateY(-100%)',
        }}
      />

      {/* Modals */}
      {activeDialogue && (
        <DialogueModal
          dialogue={activeDialogue}
          strings={strings}
          onChoice={handleDialogueChoice}
          onClose={() => setActiveDialogue(null)}
        />
      )}

      {showDiary && (
        <DiaryModal sim={sim} strings={strings} onClose={() => setShowDiary(false)} />
      )}

      {showEvening && (
        <KnittingModal
          sim={sim}
          strings={strings}
          onKnitRow={() => setSim((s) => knitSweaterRow(s))}
          onFinishEvening={handleFinishEvening}
          onClose={() => setShowEvening(false)}
        />
      )}

      {screenState === 'paused' && !showChapters && !showSettings && (
        <PauseModal
          strings={strings}
          onResume={() => setScreenState('playing')}
          onOpenChapters={() => setShowChapters(true)}
          onOpenSettings={() => setShowSettings(true)}
          onRestartChapter={() => startSpecificChapter(sim.chapter)}
          onReturnTitle={() => {
            setActiveDialogue(null);
            setShowDiary(false);
            setShowEvening(false);
            setScreenState('title');
          }}
        />
      )}

      {showChapters && (
        <ChapterSelectModal
          strings={strings}
          saveProgress={saveProgress}
          onSelectChapter={startSpecificChapter}
          onClose={() => setShowChapters(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          strings={strings}
          language={language}
          graphics={graphics}
          bindings={bindings}
          onChangeLanguage={setLanguage}
          onChangeGraphics={setGraphics}
          onChangeBindings={setBindings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {screenState === 'gameover' && sim.ending && (
        <EndingScreen
          ending={sim.ending}
          sim={sim}
          strings={strings}
          onPlayAgain={() => setScreenState('title')}
          onOpenChapters={() => setShowChapters(true)}
        />
      )}
    </div>
  );
}
