import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBeeSwarmBlend,
  computeBeeTargetCoords,
  computeBlinkEnvelope,
  computeGaitProfile,
  computeStereoPan,
} from './characterMotion';

test('computeGaitProfile blends idle, walk, and running stride mechanics cleanly', () => {
  const idle = computeGaitProfile(0, 0, 0, 1.2, true);
  assert.equal(idle.runBlend, 0);
  assert.ok(Math.abs(idle.thighSwingL) < 0.001);
  assert.ok(Math.abs(idle.chestLeanX) < 0.05);

  const walk = computeGaitProfile(0.75, Math.PI / 2, 0, 1.2, true);
  assert.equal(walk.runBlend, 0);
  assert.ok(Math.abs(walk.thighSwingL) > 0.25);
  assert.equal(Math.sign(walk.shoulderSwingL), -Math.sign(walk.thighSwingL));
  assert.equal(Math.sign(walk.chestTwistY), -Math.sign(walk.pelvisTwistY));

  const run = computeGaitProfile(1.25, Math.PI / 2, 1.5, 1.2, true);
  assert.ok(run.runBlend > 0.95);
  assert.ok(run.chestLeanX > walk.chestLeanX);
  assert.ok(run.elbowBendL > walk.elbowBendL);
  assert.ok(run.scarfFlowX > walk.scarfFlowX);

  const airborne = computeGaitProfile(1.0, 2.0, 0, 1.2, false);
  assert.ok(airborne.kneeBendL > 0.45 && airborne.kneeBendR > 0.3);
});

test('computeBlinkEnvelope smoothly opens and closes eyelids cleanly', () => {
  assert.equal(computeBlinkEnvelope(2.0, 4.0, 0), 0);
  const closing = computeBlinkEnvelope(0.06, 4.0, 0);
  assert.ok(closing > 0.2 && closing <= 1.0);
  assert.equal(computeBlinkEnvelope(0.25, 4.0, 0), 0);
});

test('computeStereoPan computes left/right pan and distance attenuation accurately', () => {
  // Looking straight north (-Z): fwd=(0, -1) -> right vector is (+1, 0)
  const rightSrc = computeStereoPan(0, 0, 0, -1, 6, 0, 22);
  assert.ok(rightSrc.pan > 0.85);
  assert.ok(rightSrc.gain > 0.45 && rightSrc.gain < 0.7);

  const leftSrc = computeStereoPan(0, 0, 0, -1, -6, 0, 22);
  assert.ok(leftSrc.pan < -0.85);

  const farSrc = computeStereoPan(0, 0, 0, -1, 30, 0, 22);
  assert.equal(farSrc.gain, 0);
});

test('computeBeeSwarmBlend and computeBeeTargetCoords shift swarm from hives to player on approach', () => {
  assert.equal(computeBeeSwarmBlend(2.0, 0, 4.8), 1);
  assert.equal(computeBeeSwarmBlend(9.0, 1, 4.8), 0);
  const midBlend = computeBeeSwarmBlend(4.8, 0, 4.8);
  assert.ok(midBlend > 0.2 && midBlend < 0.9);

  // When blend=0, bees stay near hives (11.5, -4.5)
  const atHives = computeBeeTargetCoords(1, 1, 0.7, 2.2, 1.35, 0.4, 2.0, 0, 0, 0);
  assert.ok(Math.hypot(atHives.x - 11.5, atHives.z + 4.5) < 2.2);
  assert.ok(atHives.y > 0.9 && atHives.y < 2.1);

  // When blend=1, bees orbit around player (8.5, -1.5)
  const aroundPlayer = computeBeeTargetCoords(1, 1, 0.7, 2.2, 1.35, 0.4, 2.0, 8.5, -1.5, 1);
  const distToPlayer = Math.hypot(aroundPlayer.x - 8.5, aroundPlayer.z + 1.5);
  assert.ok(distToPlayer > 0.5 && distToPlayer < 1.8);
  assert.ok(aroundPlayer.y > 0.7 && aroundPlayer.y < 2.4);
});

