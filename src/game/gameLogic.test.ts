import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToNextDay,
  computeCursorMoveDirection,
  computeDread,
  computeDisplayedCozy,
  computeShadowConfig,
  createStateForChapter,
  fishInPond,
  getDefaultSaveProgress,
  harvestPlot,
  interactWithChickens,
  knitSweaterRow,
  mergeSaveProgress,
  openDiary,
  plantPlot,
  resolveDay12EyeChoice,
  resolveDay14PondBlink,
  resolveDay20EyeChoice,
  resolveDay8SleepChoice,
  resolveEnding,
  waterPlot,
} from './gameLogic';

test('dread increases across days and harvests', () => {
  const s1 = createStateForChapter('ch_1', 'classic');
  const s7 = createStateForChapter('ch_7', 'classic');
  assert.ok(computeDread(s7) > computeDread(s1));
  assert.ok(computeDread(s1) < 0.15);
  assert.ok(computeDread(s7) > 0.6);
});

test('shadow formula matches scenario spec (20 + dread^2 * 130 & player turn after 0.55)', () => {
  const low = computeShadowConfig(0);
  assert.equal(low.shadowLength, 20);
  assert.equal(low.turnsTowardPlayer, false);
  assert.equal(low.glowEyesEnabled, false);

  const mid = computeShadowConfig(0.6);
  assert.ok(Math.abs(mid.shadowLength - (20 + 0.36 * 130)) < 0.001);
  assert.equal(mid.turnsTowardPlayer, true);
  assert.equal(mid.glowEyesEnabled, true);

  const high = computeShadowConfig(1.0);
  assert.equal(high.shadowLength, 150);
  assert.equal(high.playerTurnFactor, 0.85);
  assert.ok(high.pupilShrink > 0);
});

test('lying cozy meter never drops below 42 even when depleted', () => {
  const s = createStateForChapter('ch_1', 'dread');
  s.cozyMeter = 0;
  assert.equal(computeDisplayedCozy(s), 42);
});

test('farm loop: 2 free actions then spends cozy meter, soil eye appears day 3+', () => {
  let state = createStateForChapter('ch_1', 'classic');
  const initialCozy = state.cozyMeter;

  // Action 1 (free): plant plot 0
  const p1 = plantPlot(state, 0, 'pink_bloom');
  assert.equal(p1.ok, true);
  state = p1.next;
  assert.equal(state.freeActionsLeft, 1);
  assert.equal(state.cozyMeter, initialCozy);

  // Action 2 (free): water plot 0 on day 1 (no soil eye)
  const w1 = waterPlot(state, 0, 0.01);
  assert.equal(w1.ok, true);
  assert.equal(w1.soilEyeAppeared, false);
  state = w1.next;
  assert.equal(state.freeActionsLeft, 0);

  // Action 3 (costs cozy): harvest plot 0
  const h1 = harvestPlot(state, 0);
  assert.equal(h1.ok, true);
  state = h1.next;
  assert.equal(state.totalHarvested, 1);

  // On Day 3, low random roll triggers soil eye
  state.day = 3;
  const p2 = plantPlot(state, 1, 'pink_bloom');
  state = p2.next;
  const w2 = waterPlot(state, 1, 0.1);
  assert.equal(w2.soilEyeAppeared, true);
});

test('Day 10 tooth, Day 12 Wave choice, Day 14 pond blink, and 3 endings resolve properly', () => {
  // Secret Ending C: Seventh
  let sC = createStateForChapter('ch_5', 'classic');
  sC.day = 14;
  sC.scaredChickens = false;
  sC = resolveDay14PondBlink(sC, true);
  sC.sweaterRows = 20;
  assert.equal(resolveEnding(sC), 'seventh');

  // Ending B: Sweater (Warmth > Purity, missed secret condition)
  let sB = createStateForChapter('ch_4', 'classic');
  sB = interactWithChickens(sB, false);
  sB = resolveDay12EyeChoice(sB, true);
  sB.blinkedPondDay14 = false;
  assert.equal(resolveEnding(sB), 'sweater');

  // Ending A: Harvest (Purity >= Warmth)
  let sA = createStateForChapter('ch_4', 'classic');
  sA.warmth = 0;
  sA = resolveDay12EyeChoice(sA, false);
  sA.blinkedPondDay14 = false;
  assert.equal(resolveEnding(sA), 'harvest');

  // Day 10 Giant Tooth
  let s10 = createStateForChapter('ch_4', 'classic');
  s10.day = 10;
  const catch10 = fishInPond(s10);
  assert.equal(catch10.catchKind, 'giant_tooth');
  assert.ok(catch10.next.unlockedArtifacts.includes('giant_tooth'));
});

test('knitting 21 rows & advancing chapters preserves non-destructive save progress', () => {
  let state = createStateForChapter('ch_1', 'classic');
  state.day = 3;
  state = knitSweaterRow(state);
  assert.equal(state.sweaterRows, 1);

  const adv = advanceToNextDay(state);
  assert.equal(adv.next.day, 4);
  assert.equal(adv.chapterCompleted, 'ch_1');
  assert.equal(adv.nextChapterUnlocked, 'ch_2');

  let save = getDefaultSaveProgress();
  save = mergeSaveProgress(save, {
    completed: adv.chapterCompleted,
    unlocked: adv.nextChapterUnlocked,
    artifacts: adv.next.unlockedArtifacts,
  });
  assert.ok(save.unlockedChapters.includes('ch_2'));
  assert.ok(save.completedChapters.includes('ch_1'));
  assert.ok(save.artifacts.includes('pink_seedling'));

  // Replaying ch_1 later does NOT revoke ch_2
  const replay = mergeSaveProgress(save, { unlocked: 'ch_1' });
  assert.ok(replay.unlockedChapters.includes('ch_2'));
});

test('Day 12 Director Cut: pre-noon large bed lock, noon unlock, Wave vs Step Back dread & diary casing', () => {
  let d12 = createStateForChapter('ch_4', 'classic');
  d12.day = 12;
  d12.day12ClockMinutes = 540; // 09:00
  d12.plots[1] = { id: 1, state: 'planted', crop: 'root_eye', growthDays: 0, wateredToday: false, eyePeekedToday: false };
  d12.plots[0] = { id: 0, state: 'planted', crop: 'pink_bloom', growthDays: 0, wateredToday: false, eyePeekedToday: false };

  // Large bed (id 1) is blocked before 12:00 Noon
  const preNoon = waterPlot(d12, 1, 0.99);
  assert.equal(preNoon.ok, false);
  assert.equal(preNoon.blockedBeforeNoon, true);

  // Reach Noon via chores / clock
  d12.day12ClockMinutes = 720;
  const noonWater = waterPlot(d12, 1, 0.99);
  assert.equal(noonWater.ok, true);
  assert.equal(noonWater.startedDay12Eye, true);
  assert.equal(noonWater.next.day12EyeActive, true);
  assert.ok(computeDread(noonWater.next) >= 0.55);

  // Wave branch adds Warmth & capitalized "Warmth." diary entry
  const waved = resolveDay12EyeChoice(noonWater.next, true);
  assert.equal(waved.day12EyeActive, false);
  assert.ok(waved.diary.some((e) => e.text === 'Warmth.'));

  // Step Back branch adds Purity, +4% dread shift, & lowercase "warmth." diary entry
  const stepped = resolveDay12EyeChoice(noonWater.next, false, false);
  assert.ok(computeDread(stepped) > computeDread(waved));
  assert.ok(stepped.diary.some((e) => e.text === 'warmth.'));

  // Row 11 evening knitting records roof creak note
  const knitted = knitSweaterRow(waved);
  assert.ok(knitted.diary.some((e) => e.text.includes('Row 11')));
});

test('Day 8 sleep choice, Day 20 Hug vs Step Back, and Appendix P4 3-day diary neglect typo', () => {
  let state = createStateForChapter('ch_3', 'classic'); // starts Day 7
  state.day = 8;

  // Day 8 choice: [T] nod vs [P] ignore
  const nodded = resolveDay8SleepChoice(state, true);
  assert.equal(nodded.warmth, state.warmth + 1);
  const ignored = resolveDay8SleepChoice(state, false);
  assert.equal(ignored.purity, state.purity + 1);

  // Advance 3 days without opening diary -> triggers permanent "днёвник" typo once
  let s1 = state;
  for (let i = 0; i < 3; i++) {
    s1 = advanceToNextDay(s1).next;
  }
  assert.equal(s1.daysSinceDiaryOpened, 3);
  const opened1 = openDiary(s1);
  assert.equal(opened1.diaryTypoTriggered, true);
  assert.equal(opened1.daysSinceDiaryOpened, 0);
  assert.ok(opened1.diary.some((e) => e.text.includes('днёвник')));

  // Day 20 Hug vs Step Back
  let d20 = createStateForChapter('ch_7', 'classic');
  d20.day = 20;
  const hugged = resolveDay20EyeChoice(d20, true);
  assert.equal(hugged.day20EyeChoice, 'hug');
  assert.equal(hugged.warmth, d20.warmth + 2);
  assert.ok(hugged.diary.some((e) => e.text === 'warm. all warm.'));

  const stepped = resolveDay20EyeChoice(d20, false);
  assert.equal(stepped.day20EyeChoice, 'step_back');
  assert.equal(stepped.purity, d20.purity + 2);
});

test('RMB+LMB cursor steering computes unit direction outside deadzone and stops inside deadzone', () => {
  const activeDir = computeCursorMoveDirection(0, 2, 3, 6);
  assert.equal(activeDir.active, true);
  assert.ok(Math.abs(activeDir.x - 0.6) < 0.001);
  assert.ok(Math.abs(activeDir.z - 0.8) < 0.001);
  assert.ok(Math.abs(Math.hypot(activeDir.x, activeDir.z) - 1) < 0.0001);

  const insideDeadzone = computeCursorMoveDirection(1.0, 2.0, 1.12, 2.1, 0.28);
  assert.equal(insideDeadzone.active, false);
  assert.equal(insideDeadzone.x, 0);
  assert.equal(insideDeadzone.z, 0);
});


