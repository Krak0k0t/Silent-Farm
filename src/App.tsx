import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  advanceToNextDay,
  clearActiveRunState,
  computeDread,
  createStateForChapter,
  fishInPond,
  getDefaultSaveProgress,
  harvestPlot,
  interactWithChickens,
  knitSweaterRow,
  loadActiveRunState,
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
  saveActiveRunState,
  waterPlot,
} from './game/gameLogic';
import { buildDialogueForSpeaker, getDayScript, isRussianFamily } from './game/chapters';
import {
  enterInteriorState,
  getBusStopDetails,
  getGreenhouseNightMessage,
  getInteriorSceneData,
  getMailboxDetails,
  inspectInteriorItem,
  isGreenhouseNightLocked,
  isInteriorExitOpen,
  sendLetterToRo,
} from './game/interiors';
import { getStrings, isRtlLanguage } from './game/localization';
import {
  ActiveDialogue,
  ChapterId,
  DEFAULT_KEY_BINDINGS,
  Difficulty,
  GameScreenState,
  GameSimulationState,
  GraphicsQuality,
  HudPatternId,
  InteractionTargetKind,
  InteriorId,
  KeyBindings,
  LanguageCode,
  MinimapDot,
  SaveProgress,
  WorldPromptData,
} from './game/types';
import { audioEngine } from './audio/AudioEngine';
import { mountSilentFarmScene, SceneCallbacks, SceneExternalBridge } from './scene/SilentFarmScene';
import { useDeviceType } from './hooks/useDeviceType';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { InteriorOverlay } from './components/InteriorOverlay';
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
  reducedShake: boolean;
  uiScale: number;
  highContrast: boolean;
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
        reducedShake: false,
        uiScale: 1,
        highContrast: false,
      };
    }
    const p = JSON.parse(raw) as Partial<SavedPrefs>;
    const rawScale = typeof p.uiScale === 'number' && Number.isFinite(p.uiScale) ? p.uiScale : 1;
    return {
      language: p.language ?? 'en',
      graphics: p.graphics ?? 'high',
      difficulty: p.difficulty ?? 'classic',
      bindings: { ...DEFAULT_KEY_BINDINGS, ...(p.bindings ?? {}) },
      reducedShake: Boolean(p.reducedShake),
      uiScale: Math.max(0.8, Math.min(1.5, rawScale)),
      highContrast: Boolean(p.highContrast),
    };
  } catch {
    return {
      language: 'en',
      graphics: 'high',
      difficulty: 'classic',
      bindings: DEFAULT_KEY_BINDINGS,
      reducedShake: false,
      uiScale: 1,
      highContrast: false,
    };
  }
}

export default function App() {
  const { isMobile } = useDeviceType();
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [language, setLanguage] = useState<LanguageCode>(initialPrefs.language);
  const [graphics, setGraphics] = useState<GraphicsQuality>(initialPrefs.graphics);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialPrefs.difficulty);
  const [bindings, setBindings] = useState<KeyBindings>(initialPrefs.bindings);
  const [reducedShake, setReducedShake] = useState<boolean>(initialPrefs.reducedShake);
  const [uiScale, setUiScale] = useState<number>(initialPrefs.uiScale);
  const [highContrast, setHighContrast] = useState<boolean>(initialPrefs.highContrast);

  const hasUrlOverride = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('day') || params.get('ending') || params.get('interior'));
  }, []);

  const [saveProgress, setSaveProgress] = useState<SaveProgress>(() => loadSaveProgress());
  const [savedActiveRunDay, setSavedActiveRunDay] = useState<number | null>(() => {
    if (hasUrlOverride) return null;
    const saved = loadActiveRunState();
    return saved && !saved.ending ? saved.day : null;
  });
  const [screenState, setScreenState] = useState<GameScreenState>(() => {
    const params = new URLSearchParams(window.location.search);
    const reqEnding = params.get('ending');
    const reqInterior = params.get('interior');
    if (params.get('autostart') === '1') {
      if ((reqEnding === 'harvest' || reqEnding === 'sweater' || reqEnding === 'seventh') && !reqInterior) {
        return 'gameover';
      }
      return 'playing';
    }
    return 'title';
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
    if (!hasUrlOverride) {
      const savedRun = loadActiveRunState();
      if (savedRun && !savedRun.ending) {
        return savedRun;
      }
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
  const [selectedPattern, setSelectedPattern] = useState<HudPatternId>('triangle');
  const [worldPrompt, setWorldPrompt] = useState<WorldPromptData>({
    visible: false,
    screenX: 0,
    screenY: 0,
    label: '',
  });
  const [minimapDots, setMinimapDots] = useState<MinimapDot[]>([]);
  const [dayBanner, setDayBanner] = useState<string | null>(null);
  const [dayBannerDrying, setDayBannerDrying] = useState(false);
  const [day12WaveReady, setDay12WaveReady] = useState(false);
  const [curtainDown, setCurtainDown] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dreadOverride, setDreadOverride] = useState<number | null>(null);
  const [currentInterior, setCurrentInterior] = useState<InteriorId | null>(null);
  const [interiorItemId, setInteriorItemId] = useState<string>('');
  const [interiorFeedback, setInteriorFeedback] = useState<string>('');
  const [day13MirrorPulse, setDay13MirrorPulse] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneBridgeRef = useRef<SceneExternalBridge | null>(null);

  const strings = useMemo(() => getStrings(language), [language]);
  const rtl = isRtlLanguage(language);

  // Sync document.body.dataset.state, high-contrast class & RTL direction
  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  useEffect(() => {
    document.body.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [rtl, language]);

  // Persist active mid-run simulation automatically across reloads
  useEffect(() => {
    if (hasUrlOverride) return;
    if (sim.ending) {
      clearActiveRunState();
      setSavedActiveRunDay(null);
      return;
    }
    if (screenState === 'playing' || screenState === 'paused') {
      saveActiveRunState(sim);
      setSavedActiveRunDay(sim.day);
    }
  }, [sim, screenState, hasUrlOverride]);

  // Persist user preferences
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ language, graphics, difficulty, bindings, reducedShake, uiScale, highContrast })
      );
    } catch {
      // Ignore storage error
    }
  }, [language, graphics, difficulty, bindings, reducedShake, uiScale, highContrast]);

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

  const openInteriorRoom = useCallback(
    (id: InteriorId, overrideState?: GameSimulationState) => {
      const baseSim = overrideState ?? sim;
      const entered = enterInteriorState(baseSim, id, language);
      setSim(entered);
      setActiveDialogue(null);
      setShowDiary(false);
      setShowEvening(false);
      const data = getInteriorSceneData(entered, id, language);
      const firstId = data.items[0]?.id ?? '';
      setInteriorItemId(firstId);
      setInteriorFeedback('');
      setCurrentInterior(id);
      audioEngine.playSoftDoorSfx(false);
      audioEngine.setInteriorAmbience(id, entered.ending);
      sceneBridgeRef.current?.enterInterior(id);
      if (firstId) sceneBridgeRef.current?.highlightInteriorItem(firstId);
      if (id === 'hero_house' && entered.day === 13) {
        setDay13MirrorPulse(true);
        window.setTimeout(() => setDay13MirrorPulse(false), 180);
      }
      if (id === 'cellar') {
        audioEngine.playNeedlesTickSfx(entered.ending === 'sweater');
      }
    },
    [language, sim]
  );

  const closeInteriorRoom = useCallback(() => {
    if (!currentInterior) return;
    if (!isInteriorExitOpen(sim, currentInterior)) return;
    audioEngine.playSoftDoorSfx(true);
    audioEngine.setInteriorAmbience(null);
    sceneBridgeRef.current?.exitInterior();
    setCurrentInterior(null);
    setInteriorFeedback('');
  }, [currentInterior, sim]);

  const handleInteriorSelect = useCallback(
    (
      itemId: string,
      actionOverride?: 'play_ribbon' | 'sit_chair' | 'count_hens' | 'listen_jam'
    ) => {
      if (!currentInterior) return;
      const res = inspectInteriorItem(sim, currentInterior, itemId, language, actionOverride);
      setSim(res.next);
      setInteriorItemId(itemId);
      setInteriorFeedback(res.feedbackText);
      sceneBridgeRef.current?.highlightInteriorItem(itemId);
      if (res.fxTag === 'armchair_eject' || res.fxTag === 'pantry_glimpse') {
        setDay13MirrorPulse(true);
        window.setTimeout(() => setDay13MirrorPulse(false), 220);
      }
    },
    [currentInterior, language, sim]
  );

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
              setSim((s) => ({
                ...s,
                ending,
                diary:
                  ending === 'sweater' && s.day >= 15
                    ? [
                        ...s.diary,
                        {
                          day: s.day,
                          text: isRussianFamily(language)
                            ? 'куст вернулся. хороший куст'
                            : 'the bush returned. a good bush.',
                        },
                      ]
                    : s.diary,
              }));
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
          audioEngine.speakChickenChoir(next.playerName, ru ? 'ru-RU' : 'en-US');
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
          setActiveDialogue({
            ...buildDialogueForSpeaker('seventh', 21, language, next.playerName),
            choice: {
              prompt: ru ? 'Заглянуть внутрь курятника?' : 'Step inside the coop?',
              optionA: { label: ru ? 'Войти в курятник' : 'Step Inside Coop', action: 'enter_coop' },
              optionB: { label: strings.close, action: 'close_dialogue' },
            },
          });
        } else {
          setActiveDialogue({
            ...buildDialogueForSpeaker('chickens', next.day, language, next.playerName),
            choice: {
              prompt: ru ? 'Осмотреть гнёзда и насесты внутри?' : 'Inspect the nests and perches inside?',
              optionA: { label: ru ? 'Войти в курятник' : 'Step Inside Coop', action: 'enter_coop' },
              optionB: { label: strings.close, action: 'close_dialogue' },
            },
          });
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
        const currentTalkCount = sim.pukhlyaTalkCountToday ?? 0;
        const pukhlyaStateStr = document.body.dataset.pukhlyaState ?? '';
        const beesBlendVal = Number.parseFloat(pukhlyaStateStr.split(':')[1] ?? '0');
        const beesCirclingPlayer = Number.isFinite(beesBlendVal) && beesBlendVal >= 0.45;
        setSim((s) => ({
          ...s,
          talkedPukhlyaToday: true,
          pukhlyaTalkCountToday: (s.pukhlyaTalkCountToday ?? 0) + 1,
        }));
        const dlg = buildDialogueForSpeaker('pukhlya', sim.day, language, sim.playerName, {
          day12Resolved: sim.eventResolvedToday,
          pukhlyaTalkCount: currentTalkCount,
          toothCaught: sim.unlockedArtifacts.includes('giant_tooth'),
          chickensFed: sim.fedChickensToday,
          isNight: sim.visitedLateAtNight || sim.phase === 'evening',
          beesCirclingPlayer,
        });
        audioEngine.speakWhisper(
          dlg.lines[0],
          'bee',
          ru ? 'ru-RU' : 'en-US',
          dlg.beeEchoText
        );
        setActiveDialogue(dlg);
        return;
      }

      if (kind === 'mailbox') {
        const dlg = buildDialogueForSpeaker('ro', sim.day, language, sim.playerName);
        const mb = getMailboxDetails(sim, language);
        const extraLines = [mb.stampText];
        if (mb.roReplyToday) extraLines.unshift(mb.roReplyToday);
        if (mb.selfLetterDay20) extraLines.push(mb.selfLetterDay20);
        audioEngine.speakWhisper(
          mb.roReplyToday ?? dlg.lines[0],
          sim.day >= 15 ? 'aunt_ro' : 'whisper',
          ru ? 'ru-RU' : 'en-US'
        );
        setActiveDialogue({
          ...dlg,
          lines: [...dlg.lines, ...extraLines],
          choice: mb.canSendLetterToRo
            ? {
                prompt: ru ? 'Отправить ответ тётушке Ро?' : 'Drop a reply to Aunt Ro?',
                optionA: { label: ru ? 'Отправить письмо Ро' : 'Send Letter to Ro', action: 'send_ro_letter' },
                optionB: { label: strings.close, action: 'close_dialogue' },
              }
            : undefined,
        });
        return;
      }

      if (kind === 'porch_chair') {
        setShowEvening(true);
        return;
      }

      if (
        kind === 'hero_house' ||
        kind === 'mila_house' ||
        kind === 'pukhlya_house' ||
        kind === 'barn' ||
        kind === 'third_house'
      ) {
        openInteriorRoom(kind);
        return;
      }

      if (kind === 'cellar') {
        if (sim.day >= 15) {
          audioEngine.speakWhisper(
            ru ? 'Ужин скоро. Помой руки' : 'Dinner soon. Wash your hands',
            'aunt_ro',
            ru ? 'ru-RU' : 'en-US'
          );
        }
        openInteriorRoom('cellar');
        return;
      }

      if (kind === 'greenhouse') {
        setSim((s) => ({ ...s, greenhouseLookedAt: true }));
        if (isGreenhouseNightLocked(sim)) {
          audioEngine.playUiClick();
          setActiveDialogue({
            speakerId: 'ro',
            speakerName: ru ? 'Теплица' : 'Greenhouse',
            isVoiceLetter: true,
            lines: [getGreenhouseNightMessage(sim, language)],
          });
        } else {
          openInteriorRoom('greenhouse');
        }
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
          const bs = getBusStopDetails(language);
          setActiveDialogue({
            speakerId: 'narrator',
            speakerName: ru ? 'Автовокзал' : 'Bus Stop',
            lines: [
              bs.returnBusNote,
              bs.lastBusNote,
              bs.benchNote,
              bs.windDirectionNote,
              ...(sim.day === 1 ? [bs.diaryDay1Note] : []),
            ],
          });
        }
      }
    },
    [language, openInteriorRoom, saveProgress, sim, strings.close]
  );

  // Scene callbacks ref (prevents tearing down WebGL on React re-render)
  const callbacksRef = useRef<SceneCallbacks>({
    onInteract: handleWorldInteract,
    onHoverChange: setHoveredLabel,
    onWorldPromptUpdate: setWorldPrompt,
    onMinimapUpdate: setMinimapDots,
  });
  callbacksRef.current = {
    onInteract: handleWorldInteract,
    onHoverChange: setHoveredLabel,
    onWorldPromptUpdate: setWorldPrompt,
    onMinimapUpdate: setMinimapDots,
    onInteriorItemClick: (itemId) => handleInteriorSelect(itemId),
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

  const handleSelectPattern = useCallback((pattern: HudPatternId) => {
    setSelectedPattern(pattern);
    sceneBridgeRef.current?.setPattern(pattern);
  }, []);

  // Mount Three.js scene ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const bridge = mountSilentFarmScene(mount, sim, screenState, graphics, bindings, callbacksRef);
    sceneBridgeRef.current = bridge;

    const params = new URLSearchParams(window.location.search);
    const reqInterior = params.get('interior') as InteriorId | null;
    if (
      params.get('autostart') === '1' &&
      reqInterior &&
      [
        'hero_house',
        'mila_house',
        'pukhlya_house',
        'cellar',
        'greenhouse',
        'coop_interior',
        'barn',
        'third_house',
      ].includes(reqInterior)
    ) {
      const entered = enterInteriorState(sim, reqInterior, language);
      setSim(entered);
      const data = getInteriorSceneData(entered, reqInterior, language);
      const firstId = data.items[0]?.id ?? '';
      setInteriorItemId(firstId);
      setCurrentInterior(reqInterior);
      audioEngine.setInteriorAmbience(reqInterior, entered.ending);
      bridge.enterInterior(reqInterior);
      if (firstId) bridge.highlightInteriorItem(firstId);
    }

    return () => {
      audioEngine.setInteriorAmbience(null);
      bridge.dispose();
      sceneBridgeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push live React state & adaptive device updates into Three.js bridge
  useEffect(() => {
    sceneBridgeRef.current?.setGameState(sim, screenState);
  }, [sim, screenState]);

  useEffect(() => {
    sceneBridgeRef.current?.setGraphicsQuality(graphics);
  }, [graphics]);

  useEffect(() => {
    sceneBridgeRef.current?.setKeyBindings(bindings);
  }, [bindings]);

  useEffect(() => {
    sceneBridgeRef.current?.syncExternalState({
      isMobile,
      inputMode: isMobile ? 'touch' : 'keyboard',
      reducedShake,
    });
  }, [isMobile, reducedShake]);

  useEffect(() => {
    sceneBridgeRef.current?.setDreadOverride(dreadOverride);
  }, [dreadOverride]);

  // Global Keyboard Shortcuts (Title Enter/Space Start, Esc Pause, J Diary)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screenState === 'title' && !showChapters && !showSettings) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          audioEngine.playStartChime();
          const savedRun = !hasUrlOverride ? loadActiveRunState() : null;
          if (savedRun && !savedRun.ending) {
            setSim(savedRun);
            setScreenState('playing');
            triggerDayBanner(savedRun.day);
          } else {
            const latestCh = saveProgress.unlockedChapters[saveProgress.unlockedChapters.length - 1] ?? 'ch_1';
            const fresh = createStateForChapter(latestCh, difficulty, 'Garr', saveProgress.artifacts);
            setSim(fresh);
            setScreenState('playing');
            triggerDayBanner(fresh.day);
          }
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
          } else if (currentInterior && isInteriorExitOpen(sim, currentInterior)) {
            closeInteriorRoom();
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
    currentInterior,
    closeInteriorRoom,
    handleOpenDiary,
    sim,
    bindings,
    saveProgress,
    difficulty,
    hasUrlOverride,
    triggerDayBanner,
  ]);

  // Start / Continue / Chapter Handlers
  const startNewGame = () => {
    audioEngine.setInteriorAmbience(null);
    sceneBridgeRef.current?.exitInterior();
    setCurrentInterior(null);
    clearActiveRunState();
    setSavedActiveRunDay(null);
    const freshSave = getDefaultSaveProgress();
    setSaveProgress(freshSave);
    persistSaveProgress(freshSave);
    const freshSim = createStateForChapter('ch_1', difficulty, 'Garr', []);
    setSim(freshSim);
    setScreenState('playing');
    triggerDayBanner(1);
  };

  const continueGame = () => {
    audioEngine.setInteriorAmbience(null);
    sceneBridgeRef.current?.exitInterior();
    setCurrentInterior(null);
    const savedRun = !hasUrlOverride ? loadActiveRunState() : null;
    if (savedRun && !savedRun.ending) {
      setSim(savedRun);
      setScreenState('playing');
      triggerDayBanner(savedRun.day);
      return;
    }
    const latest = saveProgress.unlockedChapters[saveProgress.unlockedChapters.length - 1] ?? 'ch_1';
    const nextSim = createStateForChapter(latest, difficulty, 'Garr', saveProgress.artifacts);
    setSim(nextSim);
    setScreenState('playing');
    triggerDayBanner(nextSim.day);
  };

  const startSpecificChapter = (ch: ChapterId) => {
    audioEngine.setInteriorAmbience(null);
    sceneBridgeRef.current?.exitInterior();
    setCurrentInterior(null);
    clearActiveRunState();
    setSavedActiveRunDay(null);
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
      const endingSim: GameSimulationState = {
        ...sim,
        ending,
        diary:
          ending === 'sweater' && sim.day >= 15
            ? [
                ...sim.diary,
                {
                  day: sim.day,
                  text: isRussianFamily(language)
                    ? 'куст вернулся. хороший куст'
                    : 'the bush returned. a good bush.',
                },
              ]
            : sim.diary,
      };
      setSim(endingSim);
      if (ending === 'sweater') {
        audioEngine.cutMusicHard();
        openInteriorRoom('cellar', endingSim);
        return;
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
    } else if (action === 'enter_coop') {
      openInteriorRoom('coop_interior');
    } else if (action === 'send_ro_letter') {
      setSim((s) => sendLetterToRo(s, language));
      audioEngine.playLetterDropSfx();
      setActiveDialogue(null);
    } else if (action === 'close_dialogue') {
      setActiveDialogue(null);
    }
  };

  const interiorSceneData = useMemo(
    () => (currentInterior ? getInteriorSceneData(sim, currentInterior, language) : null),
    [currentInterior, sim, language]
  );

  return (
    <div
      className="relative w-full h-full overflow-hidden themed-cursor"
      style={{ '--ui-scale': uiScale } as React.CSSProperties}
    >
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        data-testid="three-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {/* Minimalist Diegetic Title Screen */}
      {screenState === 'title' && (
        <TitleScreen
          strings={strings}
          language={language}
          isFullscreen={isFullscreen}
          activeRunDay={savedActiveRunDay}
          onChangeLanguage={setLanguage}
          onStartNewGame={
            savedActiveRunDay !== null ||
            saveProgress.unlockedChapters.length > 1 ||
            saveProgress.completedChapters.length > 0
              ? continueGame
              : startNewGame
          }
          onStartFreshGame={startNewGame}
          onOpenSettings={() => setShowSettings(true)}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {/* Active Playing HUD */}
      {screenState === 'playing' && currentInterior === null && (
        <GameHUD
          sim={sim}
          strings={strings}
          language={language}
          isMobile={isMobile}
          hoveredLabel={hoveredLabel}
          worldPrompt={worldPrompt}
          minimapDots={minimapDots}
          selectedPattern={selectedPattern}
          onSelectPattern={handleSelectPattern}
          onTriggerPattern={() => sceneBridgeRef.current?.triggerPattern()}
          onAction={handleWorldInteract}
          onOpenDiary={handleOpenDiary}
          onOpenEvening={() => setShowEvening(true)}
          onOpenPause={() => setScreenState('paused')}
          onOpenSettings={() => setShowSettings(true)}
          onNearestInteract={() => sceneBridgeRef.current?.triggerNearestInteract()}
          onVirtualMove={(x, z) => sceneBridgeRef.current?.setVirtualMove(x, z)}
          day12WaveReady={day12WaveReady}
          onDay12Wave={handleDay12Wave}
          onDay12StepBack={handleDay12StepBack}
        />
      )}

      {/* Warm Interior Overlay (3-stage evolution, 3rd-visit calm rule, soft <2s exit) */}
      {screenState === 'playing' && interiorSceneData && (
        <InteriorOverlay
          data={interiorSceneData}
          language={language}
          selectedItemId={interiorItemId}
          feedbackText={interiorFeedback}
          day13MirrorLag={day13MirrorPulse}
          onSelectItem={(itemId) => handleInteriorSelect(itemId)}
          onSpecialAction={(itemId, action) => handleInteriorSelect(itemId, action)}
          onSwitchToExteriorEndingB={
            sim.ending === 'sweater' && currentInterior === 'cellar'
              ? () => {
                  audioEngine.setInteriorAmbience(null);
                  sceneBridgeRef.current?.exitInterior();
                  setCurrentInterior(null);
                  setScreenState('gameover');
                }
              : undefined
          }
          onExit={closeInteriorRoom}
        />
      )}

      {/* Day N Title Banner (dries into hollow outline on Day 12!) */}
      {dayBanner && screenState === 'playing' && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="cozy-parchment rounded-xl px-6 py-2 text-center shadow-md">
            <div
              className="font-hand text-xl sm:text-2xl font-bold tracking-wide transition-all duration-300"
              style={
                dayBannerDrying
                  ? {
                      color: 'transparent',
                      WebkitTextStroke: '1px rgba(90, 62, 40, 0.72)',
                    }
                  : { color: '#3d2b1f' }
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
          isMobile={isMobile}
          onChoice={handleDialogueChoice}
          onClose={() => setActiveDialogue(null)}
        />
      )}

      {showDiary && (
        <DiaryModal
          sim={sim}
          strings={strings}
          language={language}
          onClose={() => setShowDiary(false)}
        />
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
            audioEngine.setInteriorAmbience(null);
            sceneBridgeRef.current?.exitInterior();
            setCurrentInterior(null);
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
          difficulty={difficulty}
          graphics={graphics}
          bindings={bindings}
          reducedShake={reducedShake}
          uiScale={uiScale}
          highContrast={highContrast}
          dreadOverride={dreadOverride}
          onChangeLanguage={setLanguage}
          onChangeDifficulty={setDifficulty}
          onChangeGraphics={setGraphics}
          onChangeBindings={setBindings}
          onChangeReducedShake={setReducedShake}
          onChangeUiScale={setUiScale}
          onChangeHighContrast={setHighContrast}
          onChangeDreadOverride={setDreadOverride}
          onClose={() => setShowSettings(false)}
        />
      )}

      {screenState === 'gameover' && sim.ending && (
        <EndingScreen
          ending={sim.ending}
          sim={sim}
          strings={strings}
          onPlayAgain={() => {
            audioEngine.setInteriorAmbience(null);
            clearActiveRunState();
            setSavedActiveRunDay(null);
            setScreenState('title');
          }}
          onOpenChapters={() => setShowChapters(true)}
        />
      )}
    </div>
  );
}
