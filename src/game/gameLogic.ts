import {
  ArtifactId,
  ChapterId,
  ChapterMeta,
  CropKind,
  Difficulty,
  EndingType,
  FarmPlot,
  GameSimulationState,
  SaveProgress,
} from './types';

export const CHAPTERS: ChapterMeta[] = [
  { id: 'ch_1', act: 1, number: 1, startDay: 1, endDay: 3, rewardArtifact: 'pink_seedling' },
  { id: 'ch_2', act: 1, number: 2, startDay: 4, endDay: 6, rewardArtifact: 'seventh_feather' },
  { id: 'ch_3', act: 2, number: 3, startDay: 7, endDay: 9, rewardArtifact: 'aunt_ro_tape' },
  { id: 'ch_4', act: 2, number: 4, startDay: 10, endDay: 12, rewardArtifact: 'giant_tooth' },
  { id: 'ch_5', act: 2, number: 5, startDay: 13, endDay: 14, rewardArtifact: 'mask_ribbon' },
  { id: 'ch_6', act: 3, number: 6, startDay: 15, endDay: 17, rewardArtifact: 'cellar_key' },
  { id: 'ch_7', act: 3, number: 7, startDay: 18, endDay: 20, rewardArtifact: 'knitted_sweater' },
  { id: 'ch_8', act: 3, number: 8, startDay: 21, endDay: 21, rewardArtifact: 'meadow_eye' },
];

export const SAVE_STORAGE_KEY = 'silent_farm_progress_v1';

export function getChapterForDay(day: number): ChapterId {
  const clamped = Math.max(1, Math.min(21, Math.floor(day)));
  for (const ch of CHAPTERS) {
    if (clamped >= ch.startDay && clamped <= ch.endDay) {
      return ch.id;
    }
  }
  return 'ch_8';
}

export function getChapterMeta(id: ChapterId): ChapterMeta {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}

export function createInitialPlots(day: number): FarmPlot[] {
  return Array.from({ length: 6 }, (_, i) => {
    if (day === 12) {
      // On Day 12: plots 0, 2, 3 are planted morning beds; Plot #2 (id=1) is the Large Bed waiting unwatered for noon
      return {
        id: i,
        state: i === 1 ? 'planted' : i < 4 ? 'planted' : 'empty',
        crop: i === 1 ? 'root_eye' : i < 4 ? 'pink_bloom' : null,
        growthDays: 0,
        wateredToday: false,
        eyePeekedToday: false,
      };
    }
    if (day > 1 && i < 3) {
      return {
        id: i,
        state: i === 0 ? 'ready' : 'planted',
        crop: i === 0 ? 'pink_bloom' : 'turnip',
        growthDays: i === 0 ? 2 : 1,
        wateredToday: false,
        eyePeekedToday: false,
      };
    }
    return {
      id: i,
      state: 'empty',
      crop: null,
      growthDays: 0,
      wateredToday: false,
      eyePeekedToday: false,
    };
  });
}

export function createStateForChapter(
  chapterId: ChapterId,
  difficulty: Difficulty = 'classic',
  playerName = 'Garr',
  existingArtifacts: ArtifactId[] = []
): GameSimulationState {
  const meta = getChapterMeta(chapterId);
  const startDay = meta.startDay;

  // Initialize faithful state matching entry conditions of the chapter
  const idx = CHAPTERS.findIndex((c) => c.id === chapterId);
  const initialWarmth = idx >= 4 ? 2 : 0;
  const initialPurity = idx >= 4 ? 1 : 0;
  const initialSweaterRows = Math.max(0, startDay - 1);

  return {
    playerName: playerName.trim() || 'Garr',
    day: startDay,
    chapter: chapterId,
    phase: 'morning',
    difficulty,
    warmth: initialWarmth,
    purity: initialPurity,
    totalHarvested: idx * 3,
    cozyMeter: difficulty === 'story' ? 100 : difficulty === 'classic' ? 88 : 74,
    freeActionsLeft: 2,
    fishedToday: false,
    fedChickensToday: false,
    talkedMilaToday: false,
    talkedPukhlyaToday: false,
    eventResolvedToday: false,
    knittedToday: false,
    cellarVisitedToday: false,
    sweaterRows: initialSweaterRows,
    sweaterMaterials: Array.from({ length: initialSweaterRows }, (_, i) =>
      i % 4 === 3 ? 'soft_ash' : 'pink_yarn'
    ),
    scaredChickens: false,
    blinkedPondDay14: startDay > 14,
    wavedAtEyeDay12: startDay > 12 ? true : null,
    lastPlayedHour: new Date().getHours(),
    plots: createInitialPlots(startDay),
    diary: [
      {
        day: startDay,
        text:
          startDay === 1
            ? 'Arrived in Quiet Meadow. The air smells like warm bread and wet clover.'
            : `Woke up on Day ${startDay}. The kettle was already warm.`,
      },
    ],
    unlockedArtifacts: [...existingArtifacts],
    ending: null,
    day12ClockMinutes: startDay === 12 ? 540 : 600, // 09:00 on Day 12
    day12EyeActive: false,
    day12EyeElapsed: 0,
    day12DreadOffset: 0,
    day12SixthClucked: false,
    day12ExtraWaterOffered: false,
    day12ExtraWaterDone: false,
    day12PondDarkened: startDay > 12,
    milaTalkCountToday: 0,
    daysSinceDiaryOpened: 0,
    diaryOpenedToday: false,
    diaryTypoTriggered: false,
    greenhouseGrowth: startDay >= 9 ? 35 : 0,
    greenhouseLookedAt: false,
    day20EyeChoice: null,
    day21SeventhSpoken: false,
    visitedLateAtNight: (() => {
      const h = new Date().getHours();
      return h >= 23 || h < 5;
    })(),
  };
}

/**
 * Hidden dread scale (0.0 .. 1.0).
 * Driven by day progression, harvests (feeding The Eye), and Day 12 micro-deltas.
 */
export function computeDread(
  state: Pick<GameSimulationState, 'day' | 'totalHarvested' | 'warmth' | 'purity' | 'difficulty'> &
    Partial<Pick<GameSimulationState, 'day12DreadOffset'>>
): number {
  const dayFactor = (state.day - 1) / 20; // 0..1
  const harvestBoost = Math.min(0.22, state.totalHarvested * 0.012);
  const difficultyMul =
    state.difficulty === 'story' ? 0.8 : state.difficulty === 'dread' ? 1.18 : 1.0;
  let raw = (dayFactor * 0.78 + harvestBoost) * difficultyMul;
  if (state.day === 12) {
    // Day 12 Director's Plan starts at 0.52 and reaches ~0.61 by event resolution
    raw = 0.52 + (state.day12DreadOffset ?? 0);
  }
  return Math.max(0, Math.min(1, raw));
}

/**
 * Scenario formula:
 * shadowLen = 20 + dread^2 * 130
 * After 55% dread, shadows smoothly turn toward the player (factor 0.85).
 */
export function computeShadowConfig(dread: number): {
  shadowLength: number;
  turnsTowardPlayer: boolean;
  playerTurnFactor: number;
  glowEyesEnabled: boolean;
  pupilShrink: number;
} {
  const d = Math.max(0, Math.min(1, dread));
  const shadowLength = 20 + d * d * 130;
  const turnsTowardPlayer = d > 0.55;
  const playerTurnFactor = turnsTowardPlayer
    ? d >= 1
      ? 0.85
      : Math.min(0.85, ((d - 0.55) / 0.45) * 0.85)
    : 0;
  const glowEyesEnabled = d >= 0.6;
  const pupilShrink = d >= 0.75 ? Math.min(0.45, (d - 0.75) / 0.25 * 0.45) : 0;
  return {
    shadowLength,
    turnsTowardPlayer,
    playerTurnFactor,
    glowEyesEnabled,
    pupilShrink,
  };
}

/**
 * The visible "Cozy" bar always tries to look reassuringly high and sweet,
 * subtly lying even as dread climbs.
 */
export function computeDisplayedCozy(state: Pick<GameSimulationState, 'cozyMeter' | 'day'>): number {
  const baseline = Math.max(42, state.cozyMeter);
  return Math.round(Math.min(100, baseline));
}

export function getCozyActionCost(difficulty: Difficulty): number {
  if (difficulty === 'story') return 8;
  if (difficulty === 'dread') return 22;
  return 15;
}

export function canPerformFarmAction(state: GameSimulationState): boolean {
  if (state.freeActionsLeft > 0) return true;
  return state.cozyMeter >= getCozyActionCost(state.difficulty);
}

export function spendFarmAction(state: GameSimulationState): GameSimulationState {
  if (state.freeActionsLeft > 0) {
    return { ...state, freeActionsLeft: state.freeActionsLeft - 1 };
  }
  const cost = getCozyActionCost(state.difficulty);
  return { ...state, cozyMeter: Math.max(0, state.cozyMeter - cost) };
}

export function plantPlot(
  state: GameSimulationState,
  plotId: number,
  crop?: CropKind
): { next: GameSimulationState; ok: boolean } {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || plot.state !== 'empty' || !canPerformFarmAction(state)) {
    return { next: state, ok: false };
  }
  const chosenCrop: CropKind =
    crop ?? (state.day >= 10 && plotId % 2 === 1 ? 'root_eye' : 'pink_bloom');
  const spent = spendFarmAction(state);
  const plots = spent.plots.map((p) =>
    p.id === plotId
      ? { ...p, state: 'planted' as const, crop: chosenCrop, growthDays: 0, wateredToday: false }
      : p
  );
  return {
    next: {
      ...spent,
      plots,
      phase: spent.phase === 'morning' ? 'chores' : spent.phase,
    },
    ok: true,
  };
}

export function waterPlot(
  state: GameSimulationState,
  plotId: number,
  randomRoll = Math.random()
): { next: GameSimulationState; ok: boolean; soilEyeAppeared: boolean; blockedBeforeNoon?: boolean; startedDay12Eye?: boolean } {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || plot.state === 'empty' || plot.wateredToday || !canPerformFarmAction(state)) {
    return { next: state, ok: false, soilEyeAppeared: false };
  }

  // Day 12 Director's Cut: Large Bed (plotId === 1) waits until 12:00 Noon
  if (state.day === 12 && plotId === 1 && state.day12ClockMinutes < 720) {
    return { next: state, ok: false, soilEyeAppeared: false, blockedBeforeNoon: true };
  }

  // Day 3+: 25% base (40% on Day 12 small beds per Director's Plan)
  const eyeChance =
    state.day < 3
      ? 0
      : state.day === 12 && plotId !== 1
        ? 0.4
        : Math.min(0.65, 0.25 + (state.day - 3) * 0.022);
  const soilEyeAppeared = randomRoll < eyeChance;

  const spent = spendFarmAction(state);
  const nextGrowth = plot.growthDays + 1;
  const ready = nextGrowth >= 1;
  const plots = spent.plots.map((p) =>
    p.id === plotId
      ? {
          ...p,
          state: ready ? ('ready' as const) : ('watered' as const),
          growthDays: nextGrowth,
          wateredToday: true,
          eyePeekedToday: soilEyeAppeared,
        }
      : p
  );

  // Advance Day 12 morning clock (+60 mins per morning chore so 3 chores reach 12:00 Noon)
  const nextClock =
    spent.day === 12 && plotId !== 1 && spent.day12ClockMinutes < 720
      ? Math.min(720, spent.day12ClockMinutes + 60)
      : spent.day12ClockMinutes;

  const startedDay12Eye = spent.day === 12 && plotId === 1 && !spent.eventResolvedToday && !spent.day12EyeActive;

  const diary = [...spent.diary];
  if (soilEyeAppeared) {
    diary.push({
      day: spent.day,
      text:
        spent.day === 12
          ? 'Minor landslide in the furrow.'
          : spent.day === 3
            ? 'Watered the beds and tied a little ribbon on the stake. Tiny landslide in the soil.'
            : 'Soil shifted for half a second while watering. Just roots settling.',
      uncanny: true,
    });
  }

  return {
    next: {
      ...spent,
      plots,
      diary,
      day12ClockMinutes: nextClock,
      day12EyeActive: startedDay12Eye ? true : spent.day12EyeActive,
      day12EyeElapsed: startedDay12Eye ? 0 : spent.day12EyeElapsed,
      day12DreadOffset:
        spent.day === 12
          ? spent.day12DreadOffset + (soilEyeAppeared ? 0.01 : 0) + (startedDay12Eye ? 0.03 : 0)
          : spent.day12DreadOffset,
      phase: startedDay12Eye ? 'event' : spent.phase === 'morning' ? 'chores' : spent.phase,
    },
    ok: true,
    soilEyeAppeared,
    startedDay12Eye,
  };
}

export function harvestPlot(
  state: GameSimulationState,
  plotId: number
): { next: GameSimulationState; ok: boolean; harvestedCrop: CropKind | null } {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || plot.state !== 'ready' || !canPerformFarmAction(state)) {
    return { next: state, ok: false, harvestedCrop: null };
  }
  const harvestedCrop = plot.crop ?? 'pink_bloom';
  const spent = spendFarmAction(state);
  const plots = spent.plots.map((p) =>
    p.id === plotId
      ? { ...p, state: 'empty' as const, crop: null, growthDays: 0, wateredToday: false }
      : p
  );

  return {
    next: {
      ...spent,
      plots,
      totalHarvested: spent.totalHarvested + 1,
      cozyMeter: Math.min(100, spent.cozyMeter + 12),
      sweaterMaterials: [...spent.sweaterMaterials, harvestedCrop],
      phase: spent.phase === 'morning' ? 'chores' : spent.phase,
    },
    ok: true,
    harvestedCrop,
  };
}

export function interactWithChickens(
  state: GameSimulationState,
  scared: boolean
): GameSimulationState {
  if (scared) {
    return {
      ...state,
      scaredChickens: true,
      purity: state.purity + 1,
      diary: [
        ...state.diary,
        { day: state.day, text: 'Startled the hens. The seventh one did not scatter.', uncanny: true },
      ],
    };
  }
  if (state.fedChickensToday) return state;
  const nextClock =
    state.day === 12 && state.day12ClockMinutes < 720
      ? Math.min(720, state.day12ClockMinutes + 60)
      : state.day12ClockMinutes;
  return {
    ...state,
    fedChickensToday: true,
    day12ClockMinutes: nextClock,
    cozyMeter: Math.min(100, state.cozyMeter + 10),
    warmth: state.day >= 7 ? state.warmth + 1 : state.warmth,
  };
}

export function fishInPond(
  state: GameSimulationState
): {
  next: GameSimulationState;
  catchKind: 'fish' | 'boot' | 'giant_tooth' | 'blinking_pond' | 'sand_boot';
} {
  if (state.fishedToday) {
    return { next: state, catchKind: 'fish' };
  }
  let catchKind: 'fish' | 'boot' | 'giant_tooth' | 'blinking_pond' | 'sand_boot' =
    state.day % 3 === 0 ? 'boot' : 'fish';

  const artifacts = [...state.unlockedArtifacts];
  const diary = [...state.diary];
  let day12Offset = state.day12DreadOffset;
  let day12Darkened = state.day12PondDarkened;

  if (state.day === 10) {
    catchKind = 'giant_tooth';
    if (!artifacts.includes('giant_tooth')) artifacts.push('giant_tooth');
  } else if (state.day === 12) {
    catchKind = 'sand_boot';
    day12Darkened = true;
    day12Offset += 0.03;
    diary.push({
      day: 12,
      text: 'Rubber boot. Sand pouring out for way too long. Why is it warm?',
      uncanny: true,
    });
  } else if (state.day === 14) {
    catchKind = 'blinking_pond';
  }

  const nextClock =
    state.day === 12 && state.day12ClockMinutes < 720
      ? Math.min(720, state.day12ClockMinutes + 60)
      : state.day12ClockMinutes;

  return {
    next: {
      ...state,
      fishedToday: true,
      day12ClockMinutes: nextClock,
      day12DreadOffset: day12Offset,
      day12PondDarkened: day12Darkened,
      diary,
      unlockedArtifacts: artifacts,
      sweaterMaterials:
        catchKind === 'giant_tooth'
          ? [...state.sweaterMaterials, 'tooth_enamel']
          : state.sweaterMaterials,
    },
    catchKind,
  };
}

export function resolveDay12EyeChoice(
  state: GameSimulationState,
  waveBack: boolean,
  timedOut = false
): GameSimulationState {
  const newDiary = [...state.diary];
  if (waveBack) {
    newDiary.push(
      { day: state.day, text: 'Major landslide. Large bed. Everything is fine.', uncanny: true },
      { day: state.day, text: 'Wave of warmth. Probably just the noon sun.', uncanny: false },
      { day: state.day, text: 'Warmth.', uncanny: true }
    );
  } else {
    newDiary.push(
      { day: state.day, text: 'The garden bed lies impossibly smooth.', uncanny: true },
      ...(timedOut
        ? []
        : [{ day: state.day, text: 'The sun felt like it set. Though it is only noon.', uncanny: true }]),
      { day: state.day, text: 'warmth.', uncanny: true }
    );
  }

  return {
    ...state,
    wavedAtEyeDay12: waveBack,
    eventResolvedToday: true,
    day12EyeActive: false,
    day12PondDarkened: true,
    day12ClockMinutes: Math.max(state.day12ClockMinutes, 740),
    day12DreadOffset: state.day12DreadOffset + (waveBack ? -0.02 : 0.04) + 0.05,
    phase: 'chores',
    warmth: waveBack ? state.warmth + 2 : state.warmth,
    purity: waveBack ? state.purity : state.purity + 2,
    diary: newDiary,
  };
}

export function resolveDay14PondBlink(
  state: GameSimulationState,
  blinkBack: boolean
): GameSimulationState {
  return {
    ...state,
    blinkedPondDay14: blinkBack,
    eventResolvedToday: true,
    warmth: blinkBack ? state.warmth + 1 : state.warmth,
    purity: blinkBack ? state.purity : state.purity + 1,
  };
}

export function openDiary(state: GameSimulationState): GameSimulationState {
  const diary = [...state.diary];
  let typoTriggered = state.diaryTypoTriggered;

  // Appendix P4: If player ignored diary for 3+ days, inject eerie affection / permanent one-time typo
  if (!state.diaryOpenedToday && state.daysSinceDiaryOpened >= 3) {
    if (!typoTriggered) {
      diary.push({ day: state.day, text: 'днёвник · мы скучали', uncanny: true });
      typoTriggered = true;
    } else {
      diary.push({
        day: state.day,
        text: 'дневник честный. дневник всегда вёл себя честно.',
        uncanny: true,
      });
    }
  }

  return {
    ...state,
    diaryOpenedToday: true,
    daysSinceDiaryOpened: 0,
    diaryTypoTriggered: typoTriggered,
    diary,
  };
}

export function resolveDay8SleepChoice(
  state: GameSimulationState,
  nodded: boolean
): GameSimulationState {
  return {
    ...state,
    talkedMilaToday: true,
    warmth: nodded ? state.warmth + 1 : state.warmth,
    purity: nodded ? state.purity : state.purity + 1,
    diary: [
      ...state.diary,
      {
        day: state.day,
        text: nodded
          ? 'The farm hears everything and does not judge. Almost never.'
          : 'Pretended not to hear. Anything can happen here.',
        uncanny: true,
      },
    ],
  };
}

export function resolveDay20EyeChoice(
  state: GameSimulationState,
  hug: boolean
): GameSimulationState {
  return {
    ...state,
    day20EyeChoice: hug ? 'hug' : 'step_back',
    eventResolvedToday: true,
    warmth: hug ? state.warmth + 2 : state.warmth,
    purity: hug ? state.purity : state.purity + 2,
    diary: [
      ...state.diary,
      {
        day: 20,
        text: hug ? 'warm. all warm.' : 'until tomorrow. until tomorrow. until tomorrow.',
        uncanny: true,
      },
    ],
  };
}

export function knitSweaterRow(state: GameSimulationState): GameSimulationState {
  if (state.knittedToday || state.sweaterRows >= 21) return state;
  const nextRows = state.sweaterRows + 1;
  const artifacts = [...state.unlockedArtifacts];
  if (nextRows >= 21 && !artifacts.includes('knitted_sweater')) {
    artifacts.push('knitted_sweater');
  }
  const diary = [...state.diary];
  if (state.day === 12) {
    diary.push(
      { day: 12, text: 'Row 11. The yarn feels warm, though the color is not mine. Thank you for waiting.', uncanny: true },
      { day: 12, text: 'Roof creaks. No rain outside. No rain was forecast.', uncanny: false }
    );
  } else if (nextRows === 17) {
    const ch = (state.playerName[0] || 'G').toUpperCase();
    diary.push({
      day: state.day,
      text: `Row 17. The stitches trace the letter "${ch}" and repeat yesterday's footsteps one-to-one.`,
      uncanny: true,
    });
  } else if (nextRows === 21) {
    diary.push({
      day: state.day,
      text: 'Row 21. Finished. Mila says: ready? Put it on.',
      uncanny: true,
    });
  }
  return {
    ...state,
    knittedToday: true,
    sweaterRows: nextRows,
    unlockedArtifacts: artifacts,
    diary,
    cozyMeter: Math.min(100, state.cozyMeter + 8),
  };
}

export function resolveEnding(state: GameSimulationState): EndingType {
  // Secret Ending C: never scared chickens, blinked back to pond on Day 14, sweater knitted (>=20 rows)
  if (!state.scaredChickens && state.blinkedPondDay14 && state.sweaterRows >= 20) {
    return 'seventh';
  }
  // Ending B: Warmth dominates -> Sweater ending
  if (state.warmth > state.purity) {
    return 'sweater';
  }
  // Ending A: Purity dominates -> Harvest ending
  return 'harvest';
}

export function advanceToNextDay(state: GameSimulationState): {
  next: GameSimulationState;
  chapterCompleted: ChapterId | null;
  nextChapterUnlocked: ChapterId | null;
} {
  const currentMeta = getChapterMeta(state.chapter);
  const nextDay = Math.min(21, state.day + 1);
  const nextChapter = getChapterForDay(nextDay);
  const chapterCompleted = state.day >= currentMeta.endDay ? state.chapter : null;
  const nextChapterUnlocked = nextChapter !== state.chapter ? nextChapter : null;

  const artifacts = [...state.unlockedArtifacts];
  if (chapterCompleted) {
    const reward = currentMeta.rewardArtifact;
    if (!artifacts.includes(reward)) artifacts.push(reward);
  }

  // Overnight crop growth
  const plots = state.plots.map((p) => {
    if (p.state === 'planted' || p.state === 'watered') {
      const g = p.growthDays + 1;
      return {
        ...p,
        growthDays: g,
        state: g >= 1 ? ('ready' as const) : ('planted' as const),
        wateredToday: false,
        eyePeekedToday: false,
      };
    }
    return { ...p, wateredToday: false, eyePeekedToday: false };
  });

  // On Day 12, if plotId 1 is ready for Day 12's Large Bed event
  if (nextDay === 12) {
    plots[1] = {
      id: 1,
      state: 'planted',
      crop: 'root_eye',
      growthDays: 0,
      wateredToday: false,
      eyePeekedToday: false,
    };
  }

  const next: GameSimulationState = {
    ...state,
    day: nextDay,
    chapter: nextChapter,
    phase: 'morning',
    freeActionsLeft: 2,
    cozyMeter: Math.max(60, state.cozyMeter),
    fishedToday: false,
    fedChickensToday: false,
    talkedMilaToday: false,
    talkedPukhlyaToday: false,
    eventResolvedToday: false,
    knittedToday: false,
    cellarVisitedToday: false,
    day12ClockMinutes: nextDay === 12 ? 540 : 600,
    day12EyeActive: false,
    day12EyeElapsed: 0,
    day12DreadOffset: 0,
    day12SixthClucked: false,
    day12ExtraWaterOffered: false,
    day12ExtraWaterDone: false,
    day12PondDarkened: nextDay > 12 || state.day12PondDarkened,
    milaTalkCountToday: 0,
    daysSinceDiaryOpened: state.diaryOpenedToday ? 0 : state.daysSinceDiaryOpened + 1,
    diaryOpenedToday: false,
    greenhouseLookedAt: false,
    day20EyeChoice: null,
    plots,
    unlockedArtifacts: artifacts,
  };

  return { next, chapterCompleted, nextChapterUnlocked };
}

export function mergeSaveProgress(
  prev: SaveProgress,
  update: {
    unlocked?: ChapterId | null;
    completed?: ChapterId | null;
    artifacts?: ArtifactId[];
    ending?: EndingType | null;
  }
): SaveProgress {
  const unlockedChapters = [...prev.unlockedChapters];
  if (update.unlocked && !unlockedChapters.includes(update.unlocked)) {
    unlockedChapters.push(update.unlocked);
  }

  const completedChapters = [...prev.completedChapters];
  if (update.completed && !completedChapters.includes(update.completed)) {
    completedChapters.push(update.completed);
  }

  const artifacts = [...prev.artifacts];
  if (update.artifacts) {
    for (const a of update.artifacts) {
      if (!artifacts.includes(a)) artifacts.push(a);
    }
  }

  return {
    unlockedChapters,
    completedChapters,
    artifacts,
    bestEnding: update.ending ?? prev.bestEnding,
  };
}

export function getDefaultSaveProgress(): SaveProgress {
  return {
    unlockedChapters: ['ch_1'],
    completedChapters: [],
    artifacts: [],
    bestEnding: null,
  };
}

export function loadSaveProgress(storage?: Pick<Storage, 'getItem'>): SaveProgress {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return getDefaultSaveProgress();
    const raw = store.getItem(SAVE_STORAGE_KEY);
    if (!raw) return getDefaultSaveProgress();
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    return {
      unlockedChapters:
        Array.isArray(parsed.unlockedChapters) && parsed.unlockedChapters.length > 0
          ? (parsed.unlockedChapters as ChapterId[])
          : ['ch_1'],
      completedChapters: Array.isArray(parsed.completedChapters)
        ? (parsed.completedChapters as ChapterId[])
        : [],
      artifacts: Array.isArray(parsed.artifacts) ? (parsed.artifacts as ArtifactId[]) : [],
      bestEnding: parsed.bestEnding ?? null,
    };
  } catch {
    return getDefaultSaveProgress();
  }
}

export function persistSaveProgress(
  progress: SaveProgress,
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return;
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Computes normalized XZ movement direction from player world position toward cursor ground target.
 * Returns active=false inside deadzone so Garr stands still cleanly under cursor.
 */
export function computeCursorMoveDirection(
  playerX: number,
  playerZ: number,
  targetX: number,
  targetZ: number,
  deadzone = 0.28
): { x: number; z: number; distance: number; active: boolean } {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance) || distance <= deadzone) {
    return { x: 0, z: 0, distance: Number.isFinite(distance) ? distance : 0, active: false };
  }
  return {
    x: dx / distance,
    z: dz / distance,
    distance,
    active: true,
  };
}

