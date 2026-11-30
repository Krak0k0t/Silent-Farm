export interface GaitPose {
  runBlend: number;
  bobY: number;
  hipDropZ: number;
  pelvisTwistY: number;
  chestTwistY: number;
  chestLeanX: number;
  headPitchX: number;
  shoulderSwingL: number;
  shoulderSwingR: number;
  elbowBendL: number;
  elbowBendR: number;
  wristPitchL: number;
  wristPitchR: number;
  fingerCurlL: number;
  fingerCurlR: number;
  thighSwingL: number;
  thighSwingR: number;
  kneeBendL: number;
  kneeBendR: number;
  anklePitchL: number;
  anklePitchR: number;
  lanternSwayZ: number;
  lanternSwayX: number;
  scarfFlowX: number;
  scarfFlowZ: number;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Computes organic eyelid blink closure (0 = wide open, 1 = closed) with smooth
 * asymmetric ease-in / ease-out and an occasional natural second follow-up blink.
 */
export function computeBlinkEnvelope(elapsed: number, period = 4.1, phaseOffset = 0): number {
  const safePeriod = Math.max(1.2, period);
  const t = (((elapsed + phaseOffset) % safePeriod) + safePeriod) % safePeriod;

  const evalSingleBlink = (localT: number, duration: number): number => {
    if (localT < 0 || localT > duration) return 0;
    const closeDur = duration * 0.36;
    if (localT <= closeDur) {
      const u = localT / closeDur;
      return u * u;
    }
    const u = 1 - (localT - closeDur) / (duration - closeDur);
    return u * u * (3 - 2 * u);
  };

  const primary = evalSingleBlink(t, 0.19);
  const cycleIdx = Math.floor((elapsed + phaseOffset) / safePeriod);
  const hasDoubleBlink = Math.abs(cycleIdx % 5) === 2;
  const secondary = hasDoubleBlink ? evalSingleBlink(t - 0.34, 0.16) : 0;
  return Math.max(primary, secondary);
}

/**
 * Procedural full-body human gait kinematics:
 * Blends seamlessly from relaxed idle breathing -> crisp walk -> athletic forward-leaning run,
 * with pelvic twist counterbalanced by ribcage rotation, realistic swing-phase knee flexion,
 * ankle heel-strike / toe-off roll, elbow drive, wrist lag, and finger relaxation.
 */
export function computeGaitProfile(
  normSpeed: number,
  walkCycleDist: number,
  turnVelocity: number,
  elapsed: number,
  isGrounded: boolean
): GaitPose {
  const moveBlend = clamp01(normSpeed);
  const runBlend = clamp01((normSpeed - 0.88) / 0.35);
  const phase = walkCycleDist * (3.35 + runBlend * 0.55);
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const doubleStep = Math.abs(s);

  const idleBreath = Math.sin(elapsed * 2.1);
  const idleMicroSway = Math.sin(elapsed * 1.15);

  const bobAmp = isGrounded ? (0.045 + runBlend * 0.045) * moveBlend : 0;
  const bobY = isGrounded
    ? bobAmp * (doubleStep - 0.35) + (1 - moveBlend) * idleBreath * 0.016
    : 0.015;

  const turnBank = Math.max(-0.18, Math.min(0.18, turnVelocity * 0.045)) * moveBlend;
  const hipDropZ = s * (0.036 + runBlend * 0.025) * moveBlend + turnBank * 0.35;
  const pelvisTwistY = s * (0.095 + runBlend * 0.065) * moveBlend;
  const chestTwistY = -s * (0.115 + runBlend * 0.08) * moveBlend;
  const chestLeanX =
    (0.055 + runBlend * 0.145) * moveBlend + (1 - moveBlend) * idleBreath * 0.014;
  const headPitchX = -chestLeanX * 0.65 + (1 - moveBlend) * idleBreath * 0.018;

  const armAmp = (0.42 + runBlend * 0.34) * moveBlend;
  const shoulderSwingL = s * armAmp + (1 - moveBlend) * idleMicroSway * 0.035;
  const shoulderSwingR = -s * armAmp - (1 - moveBlend) * idleMicroSway * 0.035;

  const baseElbow = 0.24 + moveBlend * 0.22 + runBlend * 0.52;
  const elbowBendL = baseElbow + Math.max(0, s) * (0.28 + runBlend * 0.25) * moveBlend;
  const elbowBendR = baseElbow + Math.max(0, -s) * (0.28 + runBlend * 0.25) * moveBlend;

  const wristPitchL = -c * (0.12 + runBlend * 0.14) * moveBlend;
  const wristPitchR = c * (0.12 + runBlend * 0.14) * moveBlend;

  const fingerCurlL = 0.28 + (1 - moveBlend) * 0.08 * (0.5 + 0.5 * idleBreath) + runBlend * 0.42;
  const fingerCurlR = 0.36 + runBlend * 0.38;

  const legAmp = (0.54 + runBlend * 0.32) * moveBlend;
  const thighSwingL = isGrounded ? -s * legAmp : -0.34;
  const thighSwingR = isGrounded ? s * legAmp : 0.28;

  // Knee bends deeply during swing recovery (when opposite leg pushes ground) and softens stance
  const swingRecoverL = Math.max(0, s);
  const swingRecoverR = Math.max(0, -s);
  const kneeBendL = isGrounded
    ? (0.06 + swingRecoverL * (0.56 + runBlend * 0.44)) * moveBlend
    : 0.52;
  const kneeBendR = isGrounded
    ? (0.06 + swingRecoverR * (0.56 + runBlend * 0.44)) * moveBlend
    : 0.38;

  // Ankle pitch: negative tilts toe up (heel strike), positive pushes toe down (push-off)
  const anklePitchL = isGrounded ? (-c * 0.26 + swingRecoverL * 0.18) * moveBlend : 0.22;
  const anklePitchR = isGrounded ? (c * 0.26 + swingRecoverR * 0.18) * moveBlend : 0.18;

  const lanternSwayZ =
    s * (0.12 + runBlend * 0.11) * moveBlend +
    turnBank * 0.55 +
    (1 - moveBlend) * Math.sin(elapsed * 1.9) * 0.04;
  const lanternSwayX =
    (-0.08 - runBlend * 0.14 + c * (0.1 + runBlend * 0.09)) * moveBlend;

  const scarfFlowX =
    (0.05 + (0.15 + runBlend * 0.26 + Math.abs(c) * 0.14) * moveBlend) +
    (1 - moveBlend) * Math.sin(elapsed * 2.5) * 0.035;
  const scarfFlowZ = -s * (0.08 + runBlend * 0.09) * moveBlend - turnBank * 0.45;

  return {
    runBlend,
    bobY,
    hipDropZ,
    pelvisTwistY,
    chestTwistY,
    chestLeanX,
    headPitchX,
    shoulderSwingL,
    shoulderSwingR,
    elbowBendL,
    elbowBendR,
    wristPitchL,
    wristPitchR,
    fingerCurlL,
    fingerCurlR,
    thighSwingL,
    thighSwingR,
    kneeBendL,
    kneeBendR,
    anklePitchL,
    anklePitchR,
    lanternSwayZ,
    lanternSwayX,
    scarfFlowX,
    scarfFlowZ,
  };
}

/**
 * Computes stereo pan (-1 left .. +1 right) and proximity gain (0..1)
 * relative to camera position & horizontal look direction.
 */
export function computeStereoPan(
  camX: number,
  camZ: number,
  camFwdX: number,
  camFwdZ: number,
  srcX: number,
  srcZ: number,
  maxAudibleRadius = 22
): { pan: number; gain: number } {
  const dx = srcX - camX;
  const dz = srcZ - camZ;
  const dist = Math.hypot(dx, dz);
  if (dist >= maxAudibleRadius) {
    return { pan: 0, gain: 0 };
  }
  const fLen = Math.hypot(camFwdX, camFwdZ) || 1;
  const fx = camFwdX / fLen;
  const fz = camFwdZ / fLen;
  // Right vector in Three.js XZ plane (fwd x up(0,1,0) => (-fz, fx))
  const rx = -fz;
  const rz = fx;
  const dirLen = dist || 1;
  const dotRight = (dx / dirLen) * rx + (dz / dirLen) * rz;
  const pan = Math.max(-0.92, Math.min(0.92, dotRight));
  const rawAtten = 1 - dist / maxAudibleRadius;
  const gain = rawAtten * rawAtten;
  return { pan, gain };
}

/**
 * Smooth proximity blend (0 = hives orbit, 1 = swirling around Garr near Elder Pukhlya).
 * Engages smoothly when distance <= engageRadius and releases gradually past engageRadius + 1.1m.
 */
export function computeBeeSwarmBlend(
  distToPukhlya: number,
  prevBlend = 0,
  engageRadius = 4.8
): number {
  const inner = Math.max(1.2, engageRadius - 1.4);
  const outer = engageRadius + 1.1;
  if (distToPukhlya <= inner) return 1;
  if (distToPukhlya >= outer) return 0;
  const t = clamp01(1 - (distToPukhlya - inner) / (outer - inner));
  const smooth = t * t * (3 - 2 * t);
  return prevBlend * 0.25 + smooth * 0.75;
}

/**
 * Computes zero-allocation-friendly orbital bee coordinates blended between
 * the wooden apiary skeps (11.5, -4.5) and Garr's shoulders/lantern halo.
 */
export function computeBeeTargetCoords(
  beeIndex: number,
  hiveIdx: number,
  radius: number,
  speed: number,
  yBase: number,
  phase: number,
  elapsed: number,
  playerX: number,
  playerZ: number,
  playerOrbitBlend: number
): { x: number; y: number; z: number; yaw: number } {
  const blend = clamp01(playerOrbitBlend);
  const hiveX = 11.5 + (hiveIdx - 1) * 1.1;
  const hiveZ = -4.5 + (hiveIdx % 2) * 0.4;
  const hiveAngle = elapsed * speed + phase;

  const hX = hiveX + Math.cos(hiveAngle) * radius;
  const hY = yBase + Math.sin(elapsed * 4.5 + phase) * 0.14;
  const hZ = hiveZ + Math.sin(hiveAngle) * radius;

  const pRadius = 0.72 + (beeIndex % 5) * 0.14;
  const pSpeed = speed * 1.35;
  const pAngle = elapsed * pSpeed + phase * 1.25;
  const pX = playerX + Math.cos(pAngle) * pRadius;
  const pY = 0.85 + (beeIndex % 4) * 0.22 + Math.sin(elapsed * 5.2 + phase) * 0.18;
  const pZ = playerZ + Math.sin(pAngle) * pRadius;

  return {
    x: hX + (pX - hX) * blend,
    y: hY + (pY - hY) * blend,
    z: hZ + (pZ - hZ) * blend,
    yaw: -(hiveAngle + (pAngle - hiveAngle) * blend) + Math.PI / 2,
  };
}

