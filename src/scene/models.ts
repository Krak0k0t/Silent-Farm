import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export function addContactShadow(
  parent: THREE.Object3D,
  tex: THREE.CanvasTexture,
  radius = 0.85
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.015;
  parent.add(disc);
  return disc;
}

export interface GarrRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoPivot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  leftEyeGroup: THREE.Group;
  rightEyeGroup: THREE.Group;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  leftUpperLid: THREE.Group;
  rightUpperLid: THREE.Group;
  leftLowerLid: THREE.Mesh;
  rightLowerLid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  jawPivot: THREE.Group;
  leftMouthCorner: THREE.Mesh;
  rightMouthCorner: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftHandPivot: THREE.Group;
  rightHandPivot: THREE.Group;
  leftFingers: THREE.Group[];
  rightFingers: THREE.Group[];
  leftThumb: THREE.Group;
  rightThumb: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftAnklePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
  scarfTailPivot: THREE.Group;
  lanternPivot: THREE.Group;
  sweaterMesh: THREE.Mesh;
}

/**
 * 10-Pass Cinematic Hero & Articulated Kinematics Overhaul — Garr:
 * Full hierarchical skeleton: pelvisGroup (legs, belt, satchel, lantern, trowel) + torsoPivot (ribbed sweater,
 * overalls bib, scarf, neckPivot -> headPivot with articulated eyeballs/lids/brows/jaw/lips,
 * 3-joint shoulder->forearm->wrist->2-phalanx articulated fingers & thumb, 3-joint thigh->knee->ankle boots).
 */
export function createGarrModel(tex: ProceduralTextureSet): GarrRig {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.86);

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const pelvisGroup = new THREE.Group();
  bodyPivot.add(pelvisGroup);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.57, 0);
  bodyPivot.add(torsoPivot);

  // Calibrated PBR Materials (matte cloth >= 0.84 vs weathered leather ~0.40 vs brushed brass ~0.18)
  const bootsMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c3724,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.42,
    roughnessMap: tex.metalScratchRoughness,
    clearcoat: 0.38,
    clearcoatRoughness: 0.34,
  });
  const bootTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x382116,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.5,
    clearcoat: 0.25,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x17110e,
    roughness: 0.93,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
  });
  const denimMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.denimColor,
    normalMap: tex.denimNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.86,
    sheen: 0.52,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xa2bce0),
  });
  const denimCuffMat = new THREE.MeshPhysicalMaterial({
    color: 0x7690b0,
    map: tex.denimColor,
    normalMap: tex.denimNormal,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 0.89,
    sheen: 0.4,
  });
  const stitchMat = new THREE.MeshStandardMaterial({
    color: 0xd99f54,
    roughness: 0.62,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8bf68,
    metalness: 0.96,
    roughness: 0.18,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.85,
    clearcoat: 0.3,
  });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xb9c2cc,
    metalness: 0.93,
    roughness: 0.24,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.7,
  });
  const wroughtIronMat = new THREE.MeshPhysicalMaterial({
    color: 0x252931,
    metalness: 0.88,
    roughness: 0.34,
    roughnessMap: tex.metalScratchRoughness,
  });
  const sweaterMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0c2ca,
    map: tex.woolColor,
    normalMap: tex.knittedCableNormal,
    normalScale: new THREE.Vector2(1.18, 1.18),
    roughness: 0.92,
    sheen: 0.88,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xffe7ec),
  });
  const sweaterRibMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2aab6,
    map: tex.woolColor,
    normalMap: tex.knittedCableNormal,
    normalScale: new THREE.Vector2(1.22, 1.22),
    roughness: 0.94,
    sheen: 0.74,
  });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    color: 0xc25465,
    map: tex.woolColor,
    normalMap: tex.knittedCableNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.88,
    sheen: 0.72,
    sheenColor: new THREE.Color(0xf6b5c0),
  });
  const bedrollMat = new THREE.MeshPhysicalMaterial({
    color: 0x738464,
    map: tex.woolColor,
    normalMap: tex.denimNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.9,
    sheen: 0.34,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.skinColor,
    normalMap: tex.skinNormal,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughnessMap: tex.heroSkinRoughness,
    roughness: 0.58,
    sheen: 0.62,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xff9f86),
    clearcoat: 0.14,
    clearcoatRoughness: 0.44,
  });
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: 0xc77770,
    roughness: 0.4,
    clearcoat: 0.34,
    sheen: 0.34,
  });
  const mouthCavityMat = new THREE.MeshStandardMaterial({ color: 0x4b1d20, roughness: 0.78 });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xd9877a,
    roughness: 0.9,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x452c1e,
    normalMap: tex.heroHairNormal,
    normalScale: new THREE.Vector2(0.88, 0.88),
    roughness: 0.58,
    anisotropy: 0.52,
    sheen: 0.52,
    sheenColor: new THREE.Color(0xb07e5d),
  });
  const hatMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.strawColor,
    normalMap: tex.strawNormal,
    normalScale: new THREE.Vector2(1.02, 1.02),
    roughness: 0.84,
    sheen: 0.36,
    sheenColor: new THREE.Color(0xf7dfb4),
    side: THREE.DoubleSide,
  });
  const satchelMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b412c,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.39,
    roughnessMap: tex.metalScratchRoughness,
    clearcoat: 0.42,
    clearcoatRoughness: 0.32,
  });
  const notebookPaperMat = new THREE.MeshStandardMaterial({ color: 0xf6eedb, roughness: 0.84 });
  const notebookCoverMat = new THREE.MeshStandardMaterial({ color: 0x5c3624, roughness: 0.72 });
  const lanternGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4cf90,
    roughness: 0.1,
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.46,
    emissive: 0xc26e1d,
    emissiveIntensity: 0.16,
  });
  const filamentMat = new THREE.MeshBasicMaterial({ color: 0xf4a842 });

  // 1. 3-Joint Articulated Legs (Thigh -> Knee -> Ankle -> Goodyear-Welted Boots, grounded at y = 0)
  const makeLegPivot = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.145, 0.5, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.105, 0.225, 20), denimMat);
    thigh.position.y = -0.1;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    legPivot.add(thigh);

    const sideSeam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.215, 0.015), stitchMat);
    sideSeam.position.set(side * 0.111, -0.1, 0);
    const inSeam = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.2, 0.012), stitchMat);
    inSeam.position.set(-side * 0.104, -0.1, 0);
    legPivot.add(sideSeam, inSeam);

    const kneePatch = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.098, 0.03), denimCuffMat);
    kneePatch.position.set(0, -0.17, 0.098);
    kneePatch.castShadow = true;
    legPivot.add(kneePatch);

    [-0.06, 0.06].forEach((rx) => {
      const kRivet = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), brassMat);
      kRivet.position.set(rx, -0.132, 0.112);
      legPivot.add(kRivet);
    });

    // Articulated Knee Joint at y = -0.225 (world y = 0.275)
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.225, 0);
    legPivot.add(kneePivot);

    const trouserCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.119, 0.062, 20), denimCuffMat);
    trouserCuff.position.y = 0;
    trouserCuff.castShadow = true;
    trouserCuff.receiveShadow = true;
    const cuffStitch = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.005, 6, 20), stitchMat);
    cuffStitch.rotation.x = Math.PI / 2;
    cuffStitch.position.y = 0.025;
    kneePivot.add(trouserCuff, cuffStitch);

    const ankleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.094, 0.165, 18), bootsMat);
    ankleShaft.position.set(0, -0.1, 0);
    ankleShaft.castShadow = true;
    ankleShaft.receiveShadow = true;

    const paddedCollar = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.021, 10, 18), bootTrimMat);
    paddedCollar.rotation.x = Math.PI / 2;
    paddedCollar.position.set(0, -0.024, 0);
    paddedCollar.castShadow = true;

    const pullLoop = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.005, 6, 12), scarfMat);
    pullLoop.position.set(0, -0.006, -0.089);
    pullLoop.rotation.y = Math.PI / 2;
    kneePivot.add(ankleShaft, paddedCollar, pullLoop);

    // Articulated Ankle Joint at y = -0.21 inside kneePivot (world y = 0.065)
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.21, 0);
    kneePivot.add(anklePivot);

    // Boot Foot Group (offset -0.065 so sole cleat bottom stays flush at world y = 0!)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.065, 0.025);

    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.115, 6, 16), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.04, 1.0, 0.24);
    sole.position.set(0, 0.018, 0.012);
    sole.castShadow = true;
    sole.receiveShadow = true;

    for (let tread = -2; tread <= 2; tread++) {
      const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.008, 0.018), soleMat);
      cleat.position.set(0, 0.004, 0.015 + tread * 0.044);
      bootGroup.add(cleat);
    }

    const welt = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.112, 6, 16), bootTrimMat);
    welt.rotation.x = Math.PI / 2;
    welt.scale.set(1.02, 1.0, 0.12);
    welt.position.set(0, 0.036, 0.012);
    bootGroup.add(welt);

    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.03, 14), soleMat);
    heel.position.set(0, 0.016, -0.068);
    heel.castShadow = true;

    const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.095, 8, 16), bootsMat);
    vamp.rotation.x = Math.PI / 2;
    vamp.scale.set(0.98, 1.0, 0.72);
    vamp.position.set(0, 0.084, 0.018);
    vamp.castShadow = true;
    vamp.receiveShadow = true;

    const heelCounter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.095, 0.108, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      bootTrimMat
    );
    heelCounter.position.set(0, 0.095, -0.024);
    heelCounter.castShadow = true;

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      bootsMat
    );
    toeCap.scale.set(0.96, 0.88, 1.12);
    toeCap.position.set(0, 0.042, 0.088);
    toeCap.castShadow = true;
    toeCap.receiveShadow = true;

    const bootTongue = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.024), bootTrimMat);
    bootTongue.position.set(0, 0.135, 0.056);
    bootTongue.rotation.x = -0.18;

    const heelLift = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.074, 0.01, 14), bootTrimMat);
    heelLift.position.set(0, 0.033, -0.068);
    [-0.032, 0.032].forEach((eyx) => {
      const eyestay = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.104, 0.012), bootTrimMat);
      eyestay.position.set(eyx, 0.13, 0.058);
      eyestay.rotation.x = -0.22;
      bootGroup.add(eyestay);
    });

    for (let row = 0; row < 4; row++) {
      const ly = 0.096 + row * 0.026;
      const lz = 0.068 - row * 0.008;
      [-0.032, 0.032].forEach((lx) => {
        const eyelet = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 8), brassMat);
        eyelet.rotation.x = Math.PI / 2;
        eyelet.position.set(lx, ly, lz);
        bootGroup.add(eyelet);
      });
      const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.078, 6), bootTrimMat);
      lace.rotation.z = Math.PI / 2 + 0.24;
      lace.position.set(0, ly, lz + 0.005);
      const crossLace = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.078, 6), bootTrimMat);
      crossLace.rotation.z = Math.PI / 2 - 0.24;
      crossLace.position.set(0, ly, lz + 0.006);
      bootGroup.add(lace, crossLace);
    }

    bootGroup.add(sole, heel, heelLift, vamp, heelCounter, toeCap, bootTongue);
    anklePivot.add(bootGroup);
    return { legPivot, kneePivot, anklePivot };
  };

  const leftLeg = makeLegPivot(-1);
  const rightLeg = makeLegPivot(1);
  const leftLegPivot = leftLeg.legPivot;
  const rightLegPivot = rightLeg.legPivot;
  const leftKneePivot = leftLeg.kneePivot;
  const rightKneePivot = rightLeg.kneePivot;
  const leftAnklePivot = leftLeg.anklePivot;
  const rightAnklePivot = rightLeg.anklePivot;
  pelvisGroup.add(leftLegPivot, rightLegPivot);

  // 2. Tailored Denim Pelvis, Belt Loops & Frame Brass Buckle (Inside pelvisGroup so hips rotate independently!)
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.272, 0.17, 24), denimMat);
  pelvis.position.y = 0.53;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  pelvisGroup.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.296, 0.296, 0.056, 24), bootTrimMat);
  belt.position.y = 0.585;
  belt.castShadow = true;
  pelvisGroup.add(belt);

  for (let bl = 0; bl < 4; bl++) {
    const ba = (bl / 4) * Math.PI * 2 + Math.PI / 4;
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.068, 0.018), denimCuffMat);
    loop.position.set(Math.sin(ba) * 0.298, 0.585, Math.cos(ba) * 0.298);
    loop.rotation.y = ba;
    pelvisGroup.add(loop);
  }

  const beltBuckle = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0095, 8, 16), brassMat);
  beltBuckle.position.set(0, 0.585, 0.296);
  beltBuckle.scale.set(1.22, 0.92, 1);
  beltBuckle.castShadow = true;
  const beltTongue = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.016), brassMat);
  beltTongue.position.set(-0.01, 0.585, 0.302);
  pelvisGroup.add(beltBuckle, beltTongue);

  // 3. Sculpted LatheGeometry Knitted Wool Sweater Torso (Attached to torsoPivot at y = 0.57!)
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.276, 0.02),
    new THREE.Vector2(0.296, 0.16),
    new THREE.Vector2(0.28, 0.34),
    new THREE.Vector2(0.242, 0.432),
    new THREE.Vector2(0.148, 0.46),
    new THREE.Vector2(0.0, 0.46),
  ];
  const sweaterGeo = new THREE.LatheGeometry(torsoProfile, 32);
  sweaterGeo.computeTangents();
  const sweaterMesh = new THREE.Mesh(sweaterGeo, sweaterMat);
  sweaterMesh.castShadow = true;
  sweaterMesh.receiveShadow = true;
  torsoPivot.add(sweaterMesh);

  const waistRib = new THREE.Mesh(new THREE.CylinderGeometry(0.283, 0.286, 0.056, 24), sweaterRibMat);
  waistRib.position.y = 0.055;
  waistRib.castShadow = true;
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.032, 10, 22), sweaterRibMat);
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.y = 0.462;
  neckCollar.castShadow = true;
  [-0.048, 0.048].forEach((cx) => {
    const collarPoint = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.056, 4), notebookPaperMat);
    collarPoint.position.set(cx, 0.485, 0.125);
    collarPoint.rotation.set(-0.45, cx < 0 ? 0.25 : -0.25, Math.PI + (cx < 0 ? 0.22 : -0.22));
    torsoPivot.add(collarPoint);
  });
  torsoPivot.add(waistRib, neckCollar);

  [-0.17, 0, 0.17].forEach((rx) => {
    const backCable = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.28, 5, 8), sweaterRibMat);
    backCable.position.set(rx, 0.24, -0.252 + Math.abs(rx) * 0.12);
    backCable.castShadow = true;
    torsoPivot.add(backCable);
  });
  [-0.175, 0.175].forEach((fx) => {
    const frontCable = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.22, 5, 8), sweaterRibMat);
    frontCable.position.set(fx, 0.25, 0.192);
    frontCable.castShadow = true;
    torsoPivot.add(frontCable);
  });

  // 4. Denim Overalls Bib, Piping Seams, Bib Pocket (Notebook + Brass Pen + Clover Patch), Straps & Clasps
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.324, 0.274, 0.095), denimMat);
  bib.position.set(0, 0.17, 0.236);
  bib.rotation.x = -0.06;
  bib.castShadow = true;
  bib.receiveShadow = true;
  torsoPivot.add(bib);

  const bibTopStitch = new THREE.Mesh(new THREE.BoxGeometry(0.308, 0.01, 0.012), stitchMat);
  bibTopStitch.position.set(0, 0.295, 0.278);
  bibTopStitch.rotation.x = -0.06;
  torsoPivot.add(bibTopStitch);

  const bibPocket = new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.136, 0.034), denimCuffMat);
  bibPocket.position.set(0, 0.16, 0.282);
  bibPocket.rotation.x = -0.06;
  bibPocket.castShadow = true;
  const pocketTrim = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.012, 0.038), stitchMat);
  pocketTrim.position.set(0, 0.22, 0.278);
  pocketTrim.rotation.x = -0.06;
  for (let cl = 0; cl < 4; cl++) {
    const ca = (cl / 4) * Math.PI * 2 + Math.PI / 4;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), bedrollMat);
    leaf.scale.set(1, 1, 0.35);
    leaf.position.set(-0.042 + Math.cos(ca) * 0.011, 0.145 + Math.sin(ca) * 0.011, 0.301);
    torsoPivot.add(leaf);
  }
  [-0.084, 0.084].forEach((prx) => {
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), brassMat);
    rivet.position.set(prx, 0.215, 0.299);
    torsoPivot.add(rivet);
  });
  torsoPivot.add(bibPocket, pocketTrim);

  const notebookCover = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.092, 0.01), notebookCoverMat);
  notebookCover.position.set(-0.028, 0.236, 0.27);
  notebookCover.rotation.set(-0.06, 0, 0.12);
  const notebook = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.088, 0.014), notebookPaperMat);
  notebook.position.set(-0.026, 0.238, 0.277);
  notebook.rotation.set(-0.06, 0, 0.12);
  notebook.castShadow = true;
  const pocketPen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.105, 8), brassMat);
  pocketPen.position.set(0.042, 0.242, 0.279);
  pocketPen.rotation.z = -0.14;
  const shearsGrip = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 6, 12), steelMat);
  shearsGrip.position.set(0.068, 0.232, 0.277);
  shearsGrip.rotation.z = -0.22;
  torsoPivot.add(notebookCover, notebook, pocketPen, shearsGrip);

  [-0.112, 0.112].forEach((sx) => {
    const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.18, 0.036), denimMat);
    frontStrap.position.set(sx, 0.34, 0.22);
    frontStrap.rotation.x = -0.24;
    frontStrap.castShadow = true;

    const shoulderStrap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.038, 0.34), denimMat);
    shoulderStrap.position.set(sx, 0.425, 0.035);
    shoulderStrap.castShadow = true;

    const backCrossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.44, 0.034), denimMat);
    backCrossStrap.position.set(sx * 0.48, 0.21, -0.228);
    backCrossStrap.rotation.set(0.08, 0, sx < 0 ? -0.44 : 0.44);
    backCrossStrap.castShadow = true;

    const buckleLoop = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12), brassMat);
    buckleLoop.scale.set(1.15, 0.75, 1);
    buckleLoop.position.set(sx, 0.275, 0.258);
    const domeButton = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), brassMat);
    domeButton.position.set(sx, 0.245, 0.276);
    torsoPivot.add(frontStrap, shoulderStrap, backCrossStrap, buckleLoop, domeButton);
  });

  const backYRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 16), brassMat);
  backYRing.position.set(0, 0.215, -0.242);
  backYRing.castShadow = true;
  torsoPivot.add(backYRing);

  // Hip Garden Trowel Loop (Attached to pelvisGroup)
  const trowelGroup = new THREE.Group();
  trowelGroup.position.set(0.245, 0.56, -0.175);
  trowelGroup.rotation.set(0.18, -0.35, -0.14);
  const toolLoop = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12), denimCuffMat);
  toolLoop.rotation.x = Math.PI / 2;
  const trowelHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.11, 8), bootTrimMat);
  trowelHandle.position.y = 0.038;
  const trowelFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 8), brassMat);
  trowelFerrule.position.y = -0.022;
  const trowelBlade = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.125, 6), steelMat);
  trowelBlade.scale.set(1.0, 1.0, 0.26);
  trowelBlade.rotation.z = Math.PI;
  trowelBlade.position.y = -0.092;
  trowelBlade.castShadow = true;
  trowelGroup.add(toolLoop, trowelHandle, trowelFerrule, trowelBlade);
  pelvisGroup.add(trowelGroup);

  // 5. Botanist Field Satchel & Strap
  const satchelStrap = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.022, 8, 28), bootTrimMat);
  satchelStrap.scale.set(0.95, 1.38, 1.0);
  satchelStrap.rotation.set(0.18, 0.22, -0.78);
  satchelStrap.position.set(-0.02, 0.21, 0.0);
  satchelStrap.castShadow = true;
  const strapAdjuster = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 0.036), brassMat);
  strapAdjuster.position.set(-0.22, 0.27, 0.2);
  const loupeDRing = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0035, 6, 10), brassMat);
  loupeDRing.position.set(-0.236, 0.235, 0.2);
  const loupeFrame = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 8, 16), brassMat);
  loupeFrame.position.set(-0.245, 0.215, 0.195);
  loupeFrame.rotation.y = 0.55;
  const loupeLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.006, 12),
    new THREE.MeshPhysicalMaterial({ color: 0xdff2f7, roughness: 0.04, clearcoat: 1.0, transparent: true, opacity: 0.55 })
  );
  loupeLens.rotation.x = Math.PI / 2;
  loupeLens.rotation.z = 0.55;
  loupeLens.position.copy(loupeFrame.position);
  torsoPivot.add(satchelStrap, strapAdjuster, loupeDRing, loupeFrame, loupeLens);

  const satchel = new THREE.Group();
  satchel.position.set(-0.315, 0.545, -0.02);
  satchel.rotation.y = -0.22;
  satchel.rotation.z = 0.08;
  const satchelBody = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.212, 0.244), satchelMat);
  satchelBody.castShadow = true;
  satchelBody.receiveShadow = true;
  const satchelFlap = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.112, 0.25), bootTrimMat);
  satchelFlap.position.set(-0.008, 0.056, 0);
  satchelFlap.castShadow = true;
  const satchelSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 14), brassMat);
  satchelSeal.rotation.z = Math.PI / 2;
  satchelSeal.position.set(-0.072, 0.052, 0);
  const satchelClasp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.038, 0.038), brassMat);
  satchelClasp.position.set(-0.072, 0.005, 0);

  [-0.072, 0.072].forEach((sz) => {
    const fStrap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.12, 0.024), bootTrimMat);
    fStrap.position.set(-0.072, 0.045, sz);
    const fBuckle = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0038, 6, 10), brassMat);
    fBuckle.rotation.y = Math.PI / 2;
    fBuckle.position.set(-0.078, 0.002, sz);
    satchel.add(fStrap, fBuckle);
  });
  for (let cp = 0; cp < 7; cp++) {
    const ca = (cp / 7) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 6, 6), brassMat);
    petal.scale.set(0.4, 1, 1);
    petal.position.set(-0.078, 0.052 + Math.sin(ca) * 0.016, Math.cos(ca) * 0.016);
    satchel.add(petal);
  }

  const mapScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.272, 12), notebookPaperMat);
  mapScroll.rotation.x = Math.PI / 2;
  mapScroll.position.set(-0.036, 0.125, 0.015);
  mapScroll.castShadow = true;
  [-0.136, 0.136].forEach((mx) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 12), brassMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(-0.036, 0.125, 0.015 + mx);
    satchel.add(cap);
  });

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.246, 16), bedrollMat);
  bedroll.rotation.x = Math.PI / 2;
  bedroll.position.set(-0.012, -0.144, 0);
  bedroll.castShadow = true;
  [-0.072, 0.072].forEach((bz) => {
    const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.008, 6, 14), bootTrimMat);
    cinch.position.set(-0.012, -0.144, bz);
    const cinchBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.014), brassMat);
    cinchBuckle.position.set(-0.063, -0.144, bz);
    satchel.add(cinch, cinchBuckle);
  });
  satchel.add(satchelBody, satchelFlap, satchelSeal, satchelClasp, mapScroll, bedroll);
  pelvisGroup.add(satchel);

  // 6. Articulated Brass & Patina Copper Hip Storm Lantern w/ Interlocking Suspension Chain & Vent Holes
  const weatheredCapMat = new THREE.MeshPhysicalMaterial({
    color: 0xd49658,
    metalness: 0.88,
    roughness: 0.3,
    roughnessMap: tex.copperPatinaRoughness,
    anisotropy: 0.75,
  });
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0.315, 0.575, 0.06);
  const clipRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 14), brassMat);
  clipRing.position.y = -0.008;
  for (let cl = 0; cl < 3; cl++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0032, 5, 10), brassMat);
    link.position.y = -0.022 - cl * 0.011;
    link.rotation.y = (cl % 2) * (Math.PI / 2);
    lanternPivot.add(link);
  }
  const bailHandle = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.0048, 6, 18, Math.PI), wroughtIronMat);
  bailHandle.position.y = -0.068;
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.076, 0.044, 16), wroughtIronMat);
  lanternBase.position.y = -0.186;
  lanternBase.castShadow = true;
  const baseBrassRim = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.006, 6, 16), brassMat);
  baseBrassRim.rotation.x = Math.PI / 2;
  baseBrassRim.position.y = -0.165;
  const reflectorDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.006, 14), brassMat);
  reflectorDisc.position.y = -0.162;
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.015, 8), brassMat);
  fuelCap.position.set(0.045, -0.165, 0.024);
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.051, 0.096, 16), lanternGlassMat);
  lanternGlass.position.y = -0.12;
  const glassGuardRing = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.0036, 6, 16), brassMat);
  glassGuardRing.rotation.x = Math.PI / 2;
  glassGuardRing.position.y = -0.12;
  const lanternFilament = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), filamentMat);
  lanternFilament.position.y = -0.122;
  const lanternChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.054, 0.028, 14), wroughtIronMat);
  lanternChimney.position.y = -0.068;
  const ventBand = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 12), brassMat);
  ventBand.position.y = -0.078;
  for (let vh = 0; vh < 8; vh++) {
    const va = (vh / 8) * Math.PI * 2;
    const holeDot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 5, 5), wroughtIronMat);
    holeDot.position.set(Math.cos(va) * 0.043, -0.078, Math.sin(va) * 0.043);
    lanternPivot.add(holeDot);
  }
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.042, 16), weatheredCapMat);
  lanternCap.position.y = -0.052;
  lanternCap.castShadow = true;
  const lanternFinial = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), brassMat);
  lanternFinial.position.y = -0.03;
  lanternPivot.add(
    clipRing,
    bailHandle,
    lanternBase,
    baseBrassRim,
    reflectorDisc,
    fuelCap,
    lanternGlass,
    glassGuardRing,
    lanternFilament,
    lanternChimney,
    ventBand,
    lanternCap,
    lanternFinial
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.125, 6), wroughtIronMat);
    wire.position.set(Math.cos(a) * 0.057, -0.12, Math.sin(a) * 0.057);
    lanternPivot.add(wire);
  }
  pelvisGroup.add(lanternPivot);

  // 7. Fitted Knitted Scarf Collar + Articulated Fringed Tail (Inside torsoPivot)
  const scarfMain = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.042, 14, 28), scarfMat);
  scarfMain.rotation.x = Math.PI / 2;
  scarfMain.position.y = 0.426;
  scarfMain.castShadow = true;
  scarfMain.receiveShadow = true;
  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.032, 10, 24), scarfMat);
  scarfWrap.rotation.set(Math.PI / 2 + 0.12, 0.1, 0);
  scarfWrap.position.y = 0.46;
  scarfWrap.castShadow = true;
  torsoPivot.add(scarfMain, scarfWrap);

  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(0.125, 0.39, 0.195);
  const tailBody = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.255, 0.032), scarfMat);
  tailBody.position.set(0, -0.125, 0);
  tailBody.rotation.z = -0.12;
  tailBody.castShadow = true;
  for (let t = -1; t <= 1; t++) {
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.048, 6), scarfMat);
    tassel.position.set(0.016 + t * 0.024, -0.265, 0);
    scarfTailPivot.add(tassel);
  }
  scarfTailPivot.add(tailBody);
  torsoPivot.add(scarfTailPivot);

  // 8. 3-Joint Anatomical Sleeves (Shoulder -> Forearm/Elbow -> Wrist/Hand -> 2-Phalanx Fingers + Thumb)
  const makeArmPivot = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.285, 0.365, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), sweaterMat);
    shoulderCap.scale.set(0.95, 1.0, 0.95);
    shoulderCap.castShadow = true;
    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.073, 0.145, 20), sweaterMat);
    upperSleeve.position.set(side * 0.032, -0.072, 0);
    upperSleeve.rotation.z = -side * 0.14;
    upperSleeve.castShadow = true;
    upperSleeve.receiveShadow = true;

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.073, 14, 10), sweaterMat);
    elbowJoint.position.set(side * 0.042, -0.142, -0.004);
    elbowJoint.castShadow = true;

    const elbowPatch = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), sweaterRibMat);
    elbowPatch.scale.set(0.88, 1.24, 0.52);
    elbowPatch.position.set(side * 0.045, -0.142, -0.058);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(side * 0.042, -0.142, -0.004);
    forearmPivot.rotation.set(-0.18, 0, -side * 0.08);

    const lowerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.065, 0.14, 20), sweaterMat);
    lowerSleeve.position.set(0, -0.07, 0);
    lowerSleeve.castShadow = true;
    lowerSleeve.receiveShadow = true;

    const wristCuff = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.02, 10, 18), sweaterRibMat);
    wristCuff.rotation.x = Math.PI / 2;
    wristCuff.position.set(0, -0.142, 0);
    wristCuff.castShadow = true;

    const shirtCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.05, 0.022, 16), notebookPaperMat);
    shirtCuff.position.set(0, -0.156, 0);

    const handPivot = new THREE.Group();
    handPivot.position.set(0, -0.198, 0.008);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), skinMat);
    palm.scale.set(0.82, 1.02, 0.66);
    palm.castShadow = true;
    const knuckleRidge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.068), skinMat);
    knuckleRidge.position.set(-side * 0.006, -0.032, 0.0);

    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-side * 0.034, -0.004, 0.028);
    thumbPivot.rotation.set(0.45, 0, side * 0.42);
    const thumbSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0135, 0.024, 6, 8), skinMat);
    thumbSeg.position.y = -0.015;
    thumbSeg.castShadow = true;
    thumbPivot.add(thumbSeg);
    handPivot.add(palm, knuckleRidge, thumbPivot);

    const fingers: THREE.Group[] = [];
    for (let f = 0; f < 4; f++) {
      const fz = 0.026 - f * 0.018;
      const proxLen = f === 1 || f === 2 ? 0.022 : 0.018;
      const fRoot = new THREE.Group();
      fRoot.position.set(-side * 0.008, -0.038, fz);
      fRoot.rotation.z = -side * (0.14 + f * 0.025);

      const proxMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0102, proxLen, 5, 8), skinMat);
      proxMesh.position.y = -(proxLen * 0.5 + 0.004);
      proxMesh.castShadow = true;
      fRoot.add(proxMesh);

      const distalGroup = new THREE.Group();
      distalGroup.position.y = -(proxLen + 0.008);
      distalGroup.rotation.z = -side * 0.16;
      const distMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.016, 5, 8), skinMat);
      distMesh.position.y = -0.011;
      distMesh.castShadow = true;
      distalGroup.add(distMesh);
      fRoot.add(distalGroup);

      handPivot.add(fRoot);
      fingers.push(fRoot);
    }

    forearmPivot.add(lowerSleeve, wristCuff, shirtCuff, handPivot);
    pivot.add(shoulderCap, upperSleeve, elbowJoint, elbowPatch, forearmPivot);
    return { pivot, forearmPivot, handPivot, fingers, thumbPivot };
  };
  const leftArm = makeArmPivot(-1);
  const rightArm = makeArmPivot(1);
  const leftArmPivot = leftArm.pivot;
  const rightArmPivot = rightArm.pivot;
  const leftForearmPivot = leftArm.forearmPivot;
  const rightForearmPivot = rightArm.forearmPivot;
  const leftHandPivot = leftArm.handPivot;
  const rightHandPivot = rightArm.handPivot;
  const leftFingers = leftArm.fingers;
  const rightFingers = rightArm.fingers;
  const leftThumb = leftArm.thumbPivot;
  const rightThumb = rightArm.thumbPivot;
  torsoPivot.add(leftArmPivot, rightArmPivot);

  // 9. Articulated Neck & Cinematic Sculpted Head (Saccade Eye Groups, Upper/Lower Eyelids, Expressive Brows, Articulated Jaw & Mouth Corners)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.5, 0);
  torsoPivot.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.175, 18), skinMat);
  neck.castShadow = true;
  neckPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.17, 0); // total neutral Y = 0.57 + 0.50 + 0.17 = 1.24
  neckPivot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.258, 38, 30), skinMat);
  cranium.scale.set(0.98, 1.04, 0.97);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headPivot.add(cranium);

  // Articulated Jaw Pivot (chin + lower lip + inner mouth cavity)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.098, 0.08);
  headPivot.add(jawPivot);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.086, 18, 12), skinMat);
  chin.scale.set(1.12, 0.64, 0.86);
  chin.position.set(0, -0.078, 0.045);
  chin.castShadow = true;
  const mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.025), mouthCavityMat);
  mouthCavity.position.set(0, 0.002, 0.155);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0108, 0.038, 5, 10), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.008, 0.161);
  jawPivot.add(chin, mouthCavity, lowerLip);

  // Upper face cheekbones & natural gentle cheek blush (blended smoothly into contour)
  [-0.122, 0.122].forEach((cx) => {
    const zygoma = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), skinMat);
    zygoma.scale.set(0.95, 0.62, 0.24);
    zygoma.position.set(cx, -0.044, 0.184);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), blushMat);
    cheek.scale.set(1.12, 0.64, 0.08);
    cheek.position.set(cx * 0.98, -0.046, 0.22);
    headPivot.add(zygoma, cheek);
  });

  // Sculpted nose bridge, tip, nostril wings & philtrum
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.048, 6, 10), skinMat);
  noseBridge.position.set(0, 0.008, 0.252);
  noseBridge.rotation.x = -0.26;
  noseBridge.castShadow = true;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), skinMat);
  noseTip.position.set(0, -0.024, 0.268);
  noseTip.castShadow = true;
  [-0.021, 0.021].forEach((nx) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), skinMat);
    wing.position.set(nx, -0.032, 0.257);
    headPivot.add(wing);
  });
  const philtrum = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.024, 6), skinMat);
  philtrum.position.set(0, -0.064, 0.244);
  headPivot.add(noseBridge, noseTip, philtrum);

  // Cupid-bow upper lip lobes + articulated mouth corners for subtle smiling/worry
  [-0.014, 0.014].forEach((lx) => {
    const uLobe = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.022, 5, 10), lipMat);
    uLobe.rotation.z = Math.PI / 2 + (lx < 0 ? 0.1 : -0.1);
    uLobe.position.set(lx, -0.088, 0.238);
    headPivot.add(uLobe);
  });
  const leftMouthCorner = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), lipMat);
  leftMouthCorner.position.set(-0.032, -0.092, 0.232);
  const rightMouthCorner = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), lipMat);
  rightMouthCorner.position.set(0.032, -0.092, 0.232);
  headPivot.add(leftMouthCorner, rightMouthCorner);

  // Sculpted Ears with outer helix torus rim, inner recess, and earlobe
  [-0.258, 0.258].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), skinMat);
    ear.scale.set(0.46, 1.06, 0.78);
    ear.position.set(ex, -0.008, -0.02);
    ear.castShadow = true;
    const earHelix = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 8, 16, Math.PI * 1.45), skinMat);
    earHelix.rotation.y = Math.PI / 2;
    earHelix.rotation.z = -0.35;
    earHelix.position.set(ex * 1.01, 0.0, -0.022);
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 8), blushMat);
    earInner.scale.set(0.45, 0.88, 0.62);
    earInner.position.set(ex * 1.025, -0.008, -0.015);
    const earLobe = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), skinMat);
    earLobe.position.set(ex * 0.99, -0.054, -0.014);
    headPivot.add(ear, earHelix, earInner, earLobe);
  });

  // Expressive Individual Brows & Pivoted Upper/Lower Eyelids (clean natural eye sockets!)
  const makeBrowAndLids = (bx: number) => {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.06, 6, 8), hairMat);
    brow.rotation.z = Math.PI / 2 + (bx < 0 ? 0.07 : -0.07);
    brow.position.set(bx, 0.095, 0.235);
    brow.castShadow = true;

    const upperLidPivot = new THREE.Group();
    upperLidPivot.position.set(bx, 0.032, 0.218);
    upperLidPivot.rotation.x = -0.14; // neutral open hood

    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.049, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
      skinMat
    );
    upperLid.rotation.x = 0.14;
    const lashRim = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.003, 6, 14, Math.PI * 0.7), hairMat);
    lashRim.position.set(0, 0.006, 0.042);
    lashRim.rotation.z = Math.PI * 0.15;
    upperLidPivot.add(upperLid, lashRim);

    const lowerLid = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0032, 6, 12, Math.PI * 0.62), skinMat);
    lowerLid.position.set(bx, 0.012, 0.236);
    lowerLid.rotation.z = Math.PI * 1.19;

    headPivot.add(brow, upperLidPivot, lowerLid);
    return { brow, upperLidPivot, lowerLid };
  };
  const leftFace = makeBrowAndLids(-0.088);
  const rightFace = makeBrowAndLids(0.088);
  const leftBrow = leftFace.brow;
  const rightBrow = rightFace.brow;
  const leftUpperLid = leftFace.upperLidPivot;
  const rightUpperLid = rightFace.upperLidPivot;
  const leftLowerLid = leftFace.lowerLid;
  const rightLowerLid = rightFace.lowerLid;

  // Articulated Eye Socket Groups (recessed cleanly inside socket for expressive clear gaze!)
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8f3eb,
    roughness: 0.12,
    clearcoat: 0.92,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.heroIrisColor,
    normalMap: tex.heroIrisNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.2,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x110c16, roughness: 0.06 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    transparent: true,
    opacity: 0.22,
  });
  const scleraGeo = new THREE.SphereGeometry(0.045, 14, 12);
  const irisGeo = new THREE.SphereGeometry(0.03, 14, 12);
  const pupilGeo = new THREE.SphereGeometry(0.017, 12, 10);
  const corneaGeo = new THREE.SphereGeometry(0.048, 14, 12);
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xf7efe4 });

  const makeEyeGroup = (ex: number) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, 0.032, 0.218);
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.022);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.036);
    const cornea = new THREE.Mesh(corneaGeo, corneaMat);
    cornea.position.set(0, 0, 0.004);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 6, 6), catchlightMat);
    glint.position.set(0.011, 0.011, 0.048);
    eyeGroup.add(sclera, iris, pupil, cornea, glint);

    const caruncle = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), lipMat);
    caruncle.position.set(ex < 0 ? ex + 0.034 : ex - 0.034, 0.028, 0.25);
    headPivot.add(eyeGroup, caruncle);
    return { eyeGroup, pupil };
  };
  const leftEye = makeEyeGroup(-0.088);
  const rightEye = makeEyeGroup(0.088);
  const leftEyeGroup = leftEye.eyeGroup;
  const rightEyeGroup = rightEye.eyeGroup;
  const leftPupil = leftEye.pupil;
  const rightPupil = rightEye.pupil;

  // Layered Hair Fringe, Parted Crown Swirl, Cheek-Framing Temple Wisps & Nape Curls
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.rotation.x = -0.22;
  hairCap.position.set(0, 0.02, -0.02);
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  for (let i = -3; i <= 3; i++) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.135, 7), hairMat);
    bang.position.set(i * 0.056, 0.15 - Math.abs(i) * 0.012, 0.224 - Math.abs(i) * 0.022);
    bang.rotation.set(0.45, 0, -i * 0.14 + Math.PI);
    bang.castShadow = true;
    headPivot.add(bang);
  }
  [-0.205, 0.205].forEach((tx) => {
    const templeWisp = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.125, 7), hairMat);
    templeWisp.position.set(tx, 0.015, 0.155);
    templeWisp.rotation.set(0.25, 0, (tx < 0 ? -0.22 : 0.22) + Math.PI);
    templeWisp.castShadow = true;
    headPivot.add(templeWisp);
  });
  for (let n = -2; n <= 2; n++) {
    const napeLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.115, 6, 8), hairMat);
    napeLock.position.set(n * 0.068, -0.06, -0.225);
    napeLock.rotation.x = -0.18;
    napeLock.castShadow = true;
    headPivot.add(napeLock);
  }
  [-0.238, 0.238].forEach((sx) => {
    const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.082, 6, 8), hairMat);
    sideburn.position.set(sx, 0.02, 0.065);
    sideburn.rotation.z = sx < 0 ? 0.15 : -0.15;
    sideburn.castShadow = true;
    headPivot.add(sideburn);
  });

  // Woven LatheGeometry Straw Hat with Organic Floppy Brim Undulation, Crimson Hatband, Brass Buckle & Lavender + Wheat Sprig
  const hatProfile = [
    new THREE.Vector2(0.0, 0.345),
    new THREE.Vector2(0.12, 0.326),
    new THREE.Vector2(0.205, 0.368),
    new THREE.Vector2(0.246, 0.342),
    new THREE.Vector2(0.272, 0.215),
    new THREE.Vector2(0.485, 0.184),
    new THREE.Vector2(0.522, 0.198),
    new THREE.Vector2(0.51, 0.177),
    new THREE.Vector2(0.255, 0.195),
  ];
  const hatGeo = new THREE.LatheGeometry(hatProfile, 48);
  const hatPos = hatGeo.attributes.position;
  for (let vi = 0; vi < hatPos.count; vi++) {
    const vx = hatPos.getX(vi);
    const vy = hatPos.getY(vi);
    const vz = hatPos.getZ(vi);
    const rad = Math.hypot(vx, vz);
    if (rad > 0.285) {
      const ang = Math.atan2(vz, vx);
      const brimFactor = (rad - 0.285) / 0.24;
      const wave = (Math.sin(ang * 2 + 0.5) * 0.015 + Math.cos(ang * 3) * 0.006) * brimFactor;
      hatPos.setY(vi, vy + wave);
    }
  }
  hatGeo.computeVertexNormals();
  hatGeo.computeTangents();
  const hatMesh = new THREE.Mesh(hatGeo, hatMat);
  hatMesh.position.y = 0.015;
  hatMesh.rotation.x = -0.06;
  hatMesh.castShadow = true;
  hatMesh.receiveShadow = true;

  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.275, 0.048, 36), scarfMat);
  ribbon.position.set(0, 0.242, -0.014);
  ribbon.rotation.x = -0.06;
  ribbon.castShadow = true;

  const ribbonBuckle = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 12), brassMat);
  ribbonBuckle.position.set(-0.272, 0.244, 0.014);
  ribbonBuckle.rotation.y = Math.PI / 2;

  const ribbonTail1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.09, 0.01), scarfMat);
  ribbonTail1.position.set(-0.285, 0.2, 0.032);
  ribbonTail1.rotation.z = -0.25;
  headPivot.add(ribbonBuckle, ribbonTail1);

  const sprigStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.14, 6), bootTrimMat);
  sprigStem.position.set(-0.275, 0.265, 0.02);
  sprigStem.rotation.z = 0.42;
  const sprigBudMat = new THREE.MeshStandardMaterial({ color: 0x9f82bf, roughness: 0.72 });
  for (let fb = 0; fb < 3; fb++) {
    const sprigBud = new THREE.Mesh(new THREE.SphereGeometry(0.018 - fb * 0.0025, 8, 8), sprigBudMat);
    sprigBud.scale.set(0.85, 1.35, 0.85);
    sprigBud.position.set(-0.292 - fb * 0.012, 0.305 + fb * 0.018, 0.02);
    headPivot.add(sprigBud);
  }
  const wheatBlade = new THREE.Mesh(
    new THREE.ConeGeometry(0.014, 0.115, 6),
    new THREE.MeshStandardMaterial({ color: 0xe6c373, roughness: 0.78 })
  );
  wheatBlade.position.set(-0.278, 0.305, -0.02);
  wheatBlade.rotation.z = 0.56;
  headPivot.add(hatMesh, ribbon, sprigStem, wheatBlade);

  return {
    group,
    bodyPivot,
    pelvisGroup,
    torsoPivot,
    neckPivot,
    headPivot,
    leftEyeGroup,
    rightEyeGroup,
    leftPupil,
    rightPupil,
    leftUpperLid,
    rightUpperLid,
    leftLowerLid,
    rightLowerLid,
    leftBrow,
    rightBrow,
    jawPivot,
    leftMouthCorner,
    rightMouthCorner,
    leftArmPivot,
    rightArmPivot,
    leftForearmPivot,
    rightForearmPivot,
    leftHandPivot,
    rightHandPivot,
    leftFingers,
    rightFingers,
    leftThumb,
    rightThumb,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftAnklePivot,
    rightAnklePivot,
    scarfTailPivot,
    lanternPivot,
    sweaterMesh,
  };
}

export interface MilaRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  skirtPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  maskGroup: THREE.Group;
  smileMesh: THREE.Mesh;
  innerSmileMesh: THREE.Mesh;
  stringTie: THREE.Mesh;
  stringKnot: THREE.Mesh;
  leftEyeGroup: THREE.Group;
  rightEyeGroup: THREE.Group;
  leftUpperLid: THREE.Mesh;
  rightUpperLid: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  mouthJawPivot: THREE.Group;
  leftArmGroup: THREE.Group;
  leftForearmPivot: THREE.Group;
  leftHandPivot: THREE.Group;
  leftFingers: THREE.Group;
  armGroup: THREE.Group;
  rightForearmPivot: THREE.Group;
  rightHandPivot: THREE.Group;
  rightFingers: THREE.Group;
  eyeGlowMat: THREE.MeshBasicMaterial;
}

/**
 * Mila Maximum-Detail Cinematic Sculpt & Full-Body Kinematic Rig —
 * Grounded Mary-Jane shoes + ribbed stockings, articulated skirt & waist torso,
 * corset-laced gingham bodice, scalloped pearl-trim linen apron, 3-joint arms w/ wrist + 4-fingered hands,
 * hammered-copper watering can w/ brass rosehead & belly rivets, sclera/iris/eyelids + articulated jaw
 * beneath contoured craquelure porcelain mask w/ kintsugi gold rim & Day 11+ cord knot.
 */
export function createMilaModel(tex: ProceduralTextureSet): MilaRig {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.78);

  const dressMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.milaGinghamColor,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.82,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xffdde8),
  });
  const bodiceTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xb66d84,
    normalMap: tex.woolNormal,
    roughness: 0.78,
    sheen: 0.5,
  });
  const apronMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7efe6,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.86,
    sheen: 0.42,
  });
  const stockingMat = new THREE.MeshStandardMaterial({
    color: 0xefe5d8,
    normalMap: tex.woolNormal,
    roughness: 0.88,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b2320,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    roughness: 0.42,
    clearcoat: 0.35,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff5ec,
    map: tex.skinColor,
    normalMap: tex.skinNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: tex.heroSkinRoughness,
    roughness: 0.54,
    sheen: 0.38,
    sheenColor: new THREE.Color(0xffcbbd),
  });
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: 0xc26576,
    roughness: 0.38,
    clearcoat: 0.28,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x462b21,
    normalMap: tex.heroHairNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.52,
    sheen: 0.45,
    sheenColor: new THREE.Color(0x9a6b54),
  });
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xb84c65,
    roughness: 0.42,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xffb5c4),
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4a448,
    metalness: 0.92,
    roughness: 0.24,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.7,
  });
  const copperMat = new THREE.MeshPhysicalMaterial({
    color: 0xc47350,
    metalness: 0.86,
    roughness: 0.28,
    roughnessMap: tex.copperPatinaRoughness,
    anisotropy: 0.72,
  });
  const maskMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbf2e8,
    normalMap: tex.porcelainNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.19,
    roughnessMap: tex.metalScratchRoughness,
    clearcoat: 0.96,
    clearcoatRoughness: 0.09,
  });

  // 1. Grounded Mary-Jane Shoes & Ribbed Stockings (flush at y = 0)
  [-0.105, 0.105].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.24, 14), stockingMat);
    leg.position.set(lx, 0.15, 0.01);
    leg.castShadow = true;

    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.014, 0.178), shoeMat);
    shoeSole.position.set(lx, 0.007, 0.032);
    const shoeBase = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.168), shoeMat);
    shoeBase.position.set(lx, 0.026, 0.032);
    shoeBase.castShadow = true;
    const shoeToe = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 10), shoeMat);
    shoeToe.scale.set(1.0, 0.65, 1.15);
    shoeToe.position.set(lx, 0.032, 0.095);
    shoeToe.castShadow = true;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 12, Math.PI), shoeMat);
    strap.position.set(lx, 0.048, 0.035);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.008), brassMat);
    buckle.position.set(lx + (lx < 0 ? -0.045 : 0.045), 0.054, 0.035);
    group.add(leg, shoeSole, shoeBase, shoeToe, strap, buckle);
  });

  // Body Breathing & Pendulum Root
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // 2. Articulated Skirt & Embroidered Apron (`skirtPivot`)
  const skirtPivot = new THREE.Group();
  skirtPivot.position.y = 0.76; // Pivot from waist so skirt swings naturally
  bodyPivot.add(skirtPivot);

  const skirtProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.415, 0.012),
    new THREE.Vector2(0.39, 0.15),
    new THREE.Vector2(0.32, 0.36),
    new THREE.Vector2(0.22, 0.56),
    new THREE.Vector2(0.185, 0.65),
    new THREE.Vector2(0.0, 0.65),
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtProfile, 38);
  skirtGeo.computeTangents();
  const skirt = new THREE.Mesh(skirtGeo, dressMat);
  skirt.position.y = 0.16 - 0.76;
  skirt.castShadow = true;
  skirt.receiveShadow = true;

  for (let pl = 0; pl < 10; pl++) {
    const pa = (pl / 10) * Math.PI * 2;
    const pleat = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.44, 4, 8), dressMat);
    pleat.scale.set(0.85, 1.0, 0.55);
    pleat.position.set(Math.sin(pa) * 0.245, 0.44 - 0.76, Math.cos(pa) * 0.245);
    pleat.rotation.x = Math.cos(pa) * 0.26;
    pleat.rotation.z = -Math.sin(pa) * 0.26;
    pleat.castShadow = true;
    skirtPivot.add(pleat);
  }

  const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.018, 8, 32), bodiceTrimMat);
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = 0.175 - 0.76;
  skirtPivot.add(skirt, hemTrim);

  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.388, 0.56, 22, 1, false, -0.78, 1.56),
    apronMat
  );
  apron.position.set(0, 0.51 - 0.76, 0.038);
  apron.castShadow = true;
  apron.receiveShadow = true;
  for (let sc = -5; sc <= 5; sc++) {
    const sa = sc * 0.14;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), apronMat);
    bead.scale.set(1.2, 0.75, 0.8);
    bead.position.set(Math.sin(sa) * 0.388, 0.23 - 0.76, 0.038 + Math.cos(sa) * 0.388);
    skirtPivot.add(bead);
  }

  const apronPocket = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.125, 0.022), apronMat);
  apronPocket.position.set(-0.075, 0.52 - 0.76, 0.295);
  apronPocket.rotation.set(-0.22, -0.22, 0);
  apronPocket.castShadow = true;
  const pocketKerchief = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.068, 4), ribbonMat);
  pocketKerchief.position.set(-0.085, 0.588 - 0.76, 0.278);
  pocketKerchief.rotation.set(-0.2, -0.2, 0.2);
  const lavMat = new THREE.MeshStandardMaterial({ color: 0x9b7bb8, roughness: 0.72 });
  const pocketLav = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.048, 5, 6), lavMat);
  pocketLav.position.set(-0.048, 0.59 - 0.76, 0.285);
  pocketLav.rotation.set(-0.18, 0, -0.28);
  skirtPivot.add(apron, apronPocket, pocketKerchief, pocketLav);

  // 3. Articulated Upper Torso (`torsoPivot` at waist y = 0.76)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.76;
  bodyPivot.add(torsoPivot);

  const bodiceProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.185, 0.01),
    new THREE.Vector2(0.215, 0.18),
    new THREE.Vector2(0.195, 0.32),
    new THREE.Vector2(0.11, 0.36),
    new THREE.Vector2(0.0, 0.36),
  ];
  const bodiceGeo = new THREE.LatheGeometry(bodiceProfile, 28);
  const bodice = new THREE.Mesh(bodiceGeo, dressMat);
  bodice.castShadow = true;
  bodice.receiveShadow = true;

  const waistSash = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.204, 0.072, 24), apronMat);
  waistSash.position.y = 0.03;
  waistSash.castShadow = true;

  [-1, 1].forEach((bs) => {
    const bowLoop = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.016, 8, 14), apronMat);
    bowLoop.scale.set(1.3, 0.85, 0.6);
    bowLoop.position.set(bs * 0.056, 0.03, -0.215);
    bowLoop.rotation.z = bs * 0.28;
    const bowTail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.016), apronMat);
    bowTail.position.set(bs * 0.036, -0.09, -0.225);
    bowTail.rotation.set(0.14, 0, -bs * 0.16);
    torsoPivot.add(bowLoop, bowTail);
  });
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), apronMat);
  bowKnot.position.set(0, 0.03, -0.21);
  torsoPivot.add(bodice, waistSash, bowKnot);

  // Corset Lacing Cords + Brass Eyelets across bodice front
  for (let lc = 0; lc < 3; lc++) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.095, 6), bodiceTrimMat);
    cord.rotation.z = Math.PI / 2;
    cord.rotation.x = lc % 2 === 0 ? 0.18 : -0.18;
    cord.position.set(0, 0.11 + lc * 0.055, 0.21);
    torsoPivot.add(cord);
  }

  [-0.085, 0.085].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.34, 0.024), apronMat);
    strap.position.set(sx, 0.18, 0.155);
    strap.rotation.x = -0.22;
    strap.castShadow = true;
    const collarLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 8), apronMat);
    collarLeaf.scale.set(1.25, 0.22, 0.95);
    collarLeaf.position.set(sx * 0.85, 0.315, 0.095);
    collarLeaf.rotation.z = sx < 0 ? 0.2 : -0.2;
    torsoPivot.add(strap, collarLeaf);
  });
  const broochFrame = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 14), brassMat);
  broochFrame.position.set(0, 0.3, 0.145);
  const brooch = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), ribbonMat);
  brooch.scale.set(1.0, 1.0, 0.5);
  brooch.position.set(0, 0.3, 0.148);
  torsoPivot.add(broochFrame, brooch);

  // 4. Articulated Left Resting Arm (`leftArmGroup` -> `leftForearmPivot` -> `leftHandPivot` -> `leftFingers`)
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.235, 0.23, 0.02);
  const lPuff = new THREE.Mesh(new THREE.SphereGeometry(0.084, 14, 12), dressMat);
  lPuff.castShadow = true;
  const lPuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 8, 16), apronMat);
  lPuffTrim.rotation.x = Math.PI / 2;
  lPuffTrim.position.set(-0.018, -0.058, 0.005);
  const lUpperSkin = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.085, 6, 10), skinMat);
  lUpperSkin.position.set(-0.02, -0.085, 0.006);
  lUpperSkin.rotation.z = 0.14;
  leftArmGroup.add(lPuff, lPuffTrim, lUpperSkin);

  const leftForearmPivot = new THREE.Group();
  leftForearmPivot.position.set(-0.028, -0.125, 0.012);
  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.14, 6, 10), skinMat);
  lFore.position.set(-0.01, -0.085, 0.01);
  lFore.rotation.z = 0.12;
  lFore.castShadow = true;
  leftForearmPivot.add(lFore);

  const leftHandPivot = new THREE.Group();
  leftHandPivot.position.set(-0.02, -0.17, 0.02);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skinMat);
  lHand.scale.set(0.76, 1.0, 0.62);
  const lThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.022, 5, 6), skinMat);
  lThumb.position.set(0.02, -0.004, 0.02);
  lThumb.rotation.set(0.38, 0, -0.35);
  const leftFingers = new THREE.Group();
  leftFingers.position.set(0, -0.032, 0);
  for (let lf = 0; lf < 4; lf++) {
    const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.026, 4, 6), skinMat);
    fg.position.set(-0.003, -0.012, -0.018 + lf * 0.012);
    fg.rotation.z = 0.16;
    leftFingers.add(fg);
  }
  leftHandPivot.add(lHand, lThumb, leftFingers);
  leftForearmPivot.add(leftHandPivot);
  leftArmGroup.add(leftForearmPivot);
  torsoPivot.add(leftArmGroup);

  // 5. Articulated Right Watering Arm (`armGroup` -> `rightForearmPivot` -> `rightHandPivot` + Copper Watering Can)
  const armGroup = new THREE.Group();
  armGroup.position.set(0.235, 0.23, 0.02);
  const rPuff = new THREE.Mesh(new THREE.SphereGeometry(0.084, 14, 12), dressMat);
  rPuff.castShadow = true;
  const rPuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 8, 16), apronMat);
  rPuffTrim.rotation.x = Math.PI / 2;
  rPuffTrim.position.set(0.018, -0.058, 0.005);
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.09, 6, 10), skinMat);
  rUpper.position.set(0.02, -0.08, 0.02);
  rUpper.rotation.x = -0.32;
  armGroup.add(rPuff, rPuffTrim, rUpper);

  const rightForearmPivot = new THREE.Group();
  rightForearmPivot.position.set(0.028, -0.12, 0.04);
  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.14, 6, 10), skinMat);
  rFore.position.set(0.012, -0.055, 0.068);
  rFore.rotation.x = -0.82;
  rFore.castShadow = true;
  rightForearmPivot.add(rFore);

  const rightHandPivot = new THREE.Group();
  rightHandPivot.position.set(0.018, -0.115, 0.145);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.041, 10, 8), skinMat);
  rHand.scale.set(0.82, 0.92, 0.72);
  rHand.castShadow = true;
  const rightFingers = new THREE.Group();
  rightFingers.position.set(0, -0.018, 0.02);
  for (let rf = 0; rf < 4; rf++) {
    const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.024, 4, 6), skinMat);
    fg.position.set(-0.016 + rf * 0.011, -0.012, 0.006);
    fg.rotation.x = 0.72; // Curled neatly around brass handle
    rightFingers.add(fg);
  }
  rightHandPivot.add(rHand, rightFingers);

  const canGroup = new THREE.Group();
  canGroup.position.set(0.004, -0.055, 0.092);
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.115, 0.19, 18), copperMat);
  canBody.castShadow = true;
  const canTopRim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.01, 8, 18), brassMat);
  canTopRim.rotation.x = Math.PI / 2;
  canTopRim.position.y = 0.095;
  const canSeam = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.0055, 6, 20), brassMat);
  canSeam.rotation.x = Math.PI / 2;
  canSeam.position.y = -0.01;
  const canHandle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 8, 16, Math.PI * 1.2), copperMat);
  canHandle.position.set(0, 0.06, -0.055);
  canHandle.rotation.y = Math.PI / 2;
  const canSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.028, 0.22, 10), copperMat);
  canSpout.position.set(0, 0.03, 0.155);
  canSpout.rotation.x = 0.92;
  canSpout.castShadow = true;
  const canBrace = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.11), brassMat);
  canBrace.position.set(0, 0.065, 0.125);
  canBrace.rotation.x = -0.25;
  const canRoseHead = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.048, 12), brassMat);
  canRoseHead.position.set(0, 0.092, 0.255);
  canRoseHead.rotation.x = -0.65;
  const canRoseFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.038, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b281c, metalness: 0.7, roughness: 0.45 })
  );
  canRoseFace.position.set(0, 0.11, 0.272);
  canRoseFace.rotation.x = -0.65;
  canGroup.add(canBody, canTopRim, canSeam, canHandle, canSpout, canBrace, canRoseHead, canRoseFace);

  rightHandPivot.add(canGroup);
  rightForearmPivot.add(rightHandPivot);
  armGroup.add(rightForearmPivot);
  torsoPivot.add(armGroup);

  // 6. Sculpted Head (`headPivot`), Braided Bun, Expressive Eyes/Lids, Articulated Jaw & Contoured Porcelain Mask
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.48; // Total y = 1.24 matching legacy pivot
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.092, 0.15, 16), skinMat);
  neck.position.y = -0.16;
  neck.castShadow = true;
  headPivot.add(neck);

  const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.245, 28, 22), skinMat);
  headBase.scale.set(0.96, 1.04, 0.98);
  headBase.castShadow = true;
  headPivot.add(headBase);

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.258, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCrown.rotation.x = -0.34;
  hairCrown.position.set(0, 0.022, -0.028);
  hairCrown.castShadow = true;
  headPivot.add(hairCrown);

  [-1, 1].forEach((side) => {
    const wave = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.14, 6, 10), hairMat);
    wave.position.set(side * 0.165, 0.08, 0.125);
    wave.rotation.set(0.28, 0, -side * 0.42);
    wave.castShadow = true;
    headPivot.add(wave);
  });

  const bunRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.042, 10, 20), hairMat);
  bunRing.position.set(0, 0.08, -0.245);
  bunRing.castShadow = true;
  const bunCore = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), hairMat);
  bunCore.position.set(0, 0.08, -0.255);
  const hairRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.015, 8, 18), ribbonMat);
  hairRibbon.position.set(0, 0.08, -0.22);
  [-0.045, 0.045].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 6), brassMat);
    pin.position.set(px, 0.13, -0.255);
    pin.rotation.z = px < 0 ? 0.35 : -0.35;
    const pinPearl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), apronMat);
    pinPearl.position.set(px + (px < 0 ? -0.024 : 0.024), 0.195, -0.255);
    headPivot.add(pin, pinPearl);
  });
  headPivot.add(bunRing, bunCore, hairRibbon);

  // Real nose, eyes w/ blinking lids, & articulated lower jaw + smile underneath porcelain mask
  const realNose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.068, 8), skinMat);
  realNose.rotation.x = Math.PI * 0.36;
  realNose.position.set(0, -0.01, 0.242);
  headPivot.add(realNose);

  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xd99640,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.145, 16), eyeGlowMat);
  glowDisc.position.set(0, 0.032, 0.246);
  headPivot.add(glowDisc);

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.28 });
  const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x120b1a, roughness: 0.08, clearcoat: 1.0 });

  const makeMilaEye = (ex: number) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, 0.042, 0.236);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 10), scleraMat);
    sclera.scale.set(1.0, 0.88, 0.65);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), pupilMat);
    pupil.position.set(0, 0, 0.014);
    eyeGroup.add(sclera, pupil);

    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    upperLid.position.set(ex, 0.042, 0.238);
    upperLid.rotation.x = -0.62;
    headPivot.add(eyeGroup, upperLid);
    return { eyeGroup, pupil, upperLid };
  };
  const leftEye = makeMilaEye(-0.084);
  const rightEye = makeMilaEye(0.084);

  const mouthJawPivot = new THREE.Group();
  mouthJawPivot.position.set(0, -0.048, 0.215);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.042, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.012, 0.028);
  const chinSculpt = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), skinMat);
  chinSculpt.scale.set(1.15, 0.65, 0.72);
  chinSculpt.position.set(0, -0.048, 0.006);
  mouthJawPivot.add(lowerLip, chinSculpt);
  headPivot.add(mouthJawPivot);

  const innerSmileMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.044, 0.007, 8, 18, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x9e3545 })
  );
  innerSmileMesh.rotation.z = Math.PI;
  innerSmileMesh.position.set(0, -0.056, 0.236);
  innerSmileMesh.visible = false;
  headPivot.add(innerSmileMesh);

  // Sculpted Glazed Porcelain Mask w/ Contoured Nose Bridge, Painted Brow Arches, Cheek Blush & Kintsugi Gold Rim
  const maskGroup = new THREE.Group();
  const maskPlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.256, 30, 22, -Math.PI * 0.36, Math.PI * 0.72, 0.42, 2.15),
    maskMat
  );
  maskPlate.rotation.y = Math.PI * 0.5;
  maskPlate.position.z = 0.022;
  maskPlate.castShadow = true;
  const maskNoseRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.05, 6, 10), maskMat);
  maskNoseRidge.position.set(0, 0.008, 0.27);
  maskNoseRidge.rotation.x = -0.22;
  maskGroup.add(maskPlate, maskNoseRidge);

  const blushMat = new THREE.MeshPhysicalMaterial({ color: 0xe297a4, roughness: 0.32, clearcoat: 0.8 });
  const paintedBrowMat = new THREE.MeshStandardMaterial({ color: 0x5c3a32, roughness: 0.35 });
  [-0.084, 0.084].forEach((ex) => {
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 8, 16), maskMat);
    eyeRing.position.set(ex, 0.042, 0.262);
    const paintedArch = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0038, 6, 14, Math.PI * 0.68), paintedBrowMat);
    paintedArch.position.set(ex, 0.088, 0.256);
    paintedArch.rotation.z = Math.PI * 0.16;
    const cheekSpot = new THREE.Mesh(new THREE.CircleGeometry(0.028, 12), blushMat);
    cheekSpot.position.set(ex * 1.42, -0.026, 0.244);
    cheekSpot.rotation.y = ex < 0 ? -0.45 : 0.45;
    maskGroup.add(eyeRing, paintedArch, cheekSpot);
  });

  const maskRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.005, 6, 30, Math.PI * 1.4),
    brassMat
  );
  maskRim.position.set(0, -0.005, 0.105);
  maskRim.rotation.z = -Math.PI * 0.2;
  maskGroup.add(maskRim);

  const smileMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.046, 0.0075, 8, 18, Math.PI),
    new THREE.MeshPhysicalMaterial({ color: 0xb03048, roughness: 0.28, clearcoat: 0.75 })
  );
  smileMesh.rotation.z = Math.PI;
  smileMesh.position.set(0, -0.056, 0.264);
  maskGroup.add(smileMesh);

  const stringMat = new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.88 });
  const stringTie = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.011, 8, 32), stringMat);
  stringTie.rotation.x = Math.PI / 2;
  stringTie.position.y = 0.02;
  stringTie.visible = false;
  const stringKnot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.022, 0.007, 18, 6, 2, 3), stringMat);
  stringKnot.position.set(0, 0.02, -0.268);
  stringKnot.visible = false;
  maskGroup.add(stringTie, stringKnot);

  headPivot.add(maskGroup);

  return {
    group,
    bodyPivot,
    skirtPivot,
    torsoPivot,
    headPivot,
    maskGroup,
    smileMesh,
    innerSmileMesh,
    stringTie,
    stringKnot,
    leftEyeGroup: leftEye.eyeGroup,
    rightEyeGroup: rightEye.eyeGroup,
    leftUpperLid: leftEye.upperLid,
    rightUpperLid: rightEye.upperLid,
    leftPupil: leftEye.pupil,
    rightPupil: rightEye.pupil,
    mouthJawPivot,
    leftArmGroup,
    leftForearmPivot,
    leftHandPivot,
    leftFingers,
    armGroup,
    rightForearmPivot,
    rightHandPivot,
    rightFingers,
    eyeGlowMat,
  };
}

export interface PukhlyaRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  leftHandPivot: THREE.Group;
  leftFingers: THREE.Group;
  rightArmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  rightHandPivot: THREE.Group;
  rightFingers: THREE.Group;
  leftEyeGroup: THREE.Group;
  rightEyeGroup: THREE.Group;
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mustachePivot: THREE.Group;
  beardPivot: THREE.Group;
  smokerGroup: THREE.Group;
  smokerBellowsPivot: THREE.Group;
  smokerSpoutTip: THREE.Object3D;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
}

/**
 * Elder Pukhlya Maximum-Detail Apiculturist Sculpt & Full-Body Kinematic Rig —
 * Mud-dusted leather gaitered boots, quilted canvas coat + articulated waist torso,
 * 3-joint arms with quilted leather gauntlets & articulated 4-fingered hands, wooden honeycomb frame,
 * pumping brass & leather bellows bee smoker, articulated sage beard/mustache/brows/eyelids,
 * woven straw pit-helmet & hexagonal mesh beekeeper veil.
 */
export function createPukhlyaModel(tex: ProceduralTextureSet): PukhlyaRig {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.84);

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0xb89262,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.84,
    sheen: 0.38,
  });
  const fleeceMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2e7d5,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.94,
    sheen: 0.55,
  });
  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.58,
  });
  const gloveMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8ded0,
    normalMap: tex.leatherNormal,
    roughness: 0.7,
    sheen: 0.35,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xefc8b2,
    map: tex.skinColor,
    normalMap: tex.skinNormal,
    roughness: 0.62,
    sheen: 0.3,
  });
  const beardMat = new THREE.MeshPhysicalMaterial({
    color: 0xede6d8,
    normalMap: tex.heroHairNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.88,
    sheen: 0.32,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0xd8b878,
    map: tex.strawColor,
    normalMap: tex.strawNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.82,
  });
  const veilMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5efe6,
    alphaMap: tex.beekeeperVeilAlpha,
    transparent: true,
    opacity: 0.58,
    roughness: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc99c46,
    metalness: 0.92,
    roughness: 0.24,
    roughnessMap: tex.copperPatinaRoughness,
    anisotropy: 0.78,
  });

  // 1. Grounded Sculpted Leather Boots & Stitched Apiculturist Gaiters (flush at y = 0)
  [-0.14, 0.14].forEach((bx) => {
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.095, 5, 14), leatherMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.02, 1.0, 0.24);
    sole.position.set(bx, 0.016, 0.02);
    sole.castShadow = true;
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.24, 16), leatherMat);
    bootShaft.position.set(bx, 0.15, 0);
    bootShaft.castShadow = true;
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), leatherMat);
    toeCap.scale.set(0.95, 0.68, 1.18);
    toeCap.position.set(bx, 0.048, 0.082);
    toeCap.castShadow = true;
    const gaiterBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.016), brassMat);
    gaiterBuckle.position.set(bx + (bx < 0 ? -0.072 : 0.072), 0.19, 0.01);
    group.add(sole, bootShaft, toeCap, gaiterBuckle);
  });

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // 2. Sculpted LatheGeometry Quilted Beekeeper Coat + Lower Skirts + Articulated Upper Torso (`torsoPivot` at belt y = 0.59)
  const coatProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.39, 0.02),
    new THREE.Vector2(0.355, 0.25),
    new THREE.Vector2(0.325, 0.45),
    new THREE.Vector2(0.305, 0.66),
    new THREE.Vector2(0.255, 0.8),
    new THREE.Vector2(0.155, 0.84),
    new THREE.Vector2(0.0, 0.84),
  ];
  const coatGeo = new THREE.LatheGeometry(coatProfile, 30);
  coatGeo.computeTangents();
  const coat = new THREE.Mesh(coatGeo, coatMat);
  coat.position.y = 0.16;
  coat.castShadow = true;
  coat.receiveShadow = true;
  bodyPivot.add(coat);

  [-0.17, 0.17].forEach((px) => {
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.14, 0.036), coatMat);
    pocket.position.set(px, 0.44, 0.295);
    pocket.rotation.y = px < 0 ? -0.35 : 0.35;
    pocket.castShadow = true;
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.038, 0.042), fleeceMat);
    flap.position.set(px, 0.51, 0.298);
    flap.rotation.y = px < 0 ? -0.35 : 0.35;
    bodyPivot.add(pocket, flap);
  });

  // Saddle-Leather Utility Belt + Brass Honeycomb Buckle + Left-Hip Tools
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.326, 0.334, 0.075, 24), leatherMat);
  belt.position.y = 0.59;
  belt.castShadow = true;
  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 6), brassMat);
  buckle.rotation.x = Math.PI / 2;
  buckle.position.set(0, 0.59, 0.328);
  const steelToolMat = new THREE.MeshPhysicalMaterial({ color: 0xbac3cc, metalness: 0.9, roughness: 0.28 });
  const hiveTool = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.24, 0.01), steelToolMat);
  hiveTool.position.set(-0.335, 0.52, 0.06);
  hiveTool.rotation.z = -0.18;
  const beeBrushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.24, 8), leatherMat);
  beeBrushHandle.position.set(-0.315, 0.51, -0.05);
  beeBrushHandle.rotation.z = -0.12;
  const beeBrushBristles = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.052), fleeceMat);
  beeBrushBristles.position.set(-0.33, 0.4, -0.05);
  bodyPivot.add(belt, buckle, hiveTool, beeBrushHandle, beeBrushBristles);

  // Articulated Upper Torso (`torsoPivot` @ y = 0.59)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.59;
  bodyPivot.add(torsoPivot);

  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.34, 0.22, 24, 1, false), coatMat);
  mantle.position.y = 0.88 - 0.59;
  mantle.castShadow = true;
  torsoPivot.add(mantle);

  const shearlingCollar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.056, 12, 24), fleeceMat);
  shearlingCollar.rotation.x = Math.PI / 2;
  shearlingCollar.position.y = 0.99 - 0.59;
  shearlingCollar.castShadow = true;
  torsoPivot.add(shearlingCollar);

  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), brassMat);
    btn.position.set(0, 0.38 - 0.59 + b * 0.16, 0.325 - b * 0.015);
    torsoPivot.add(btn);
  }

  // 3. Articulated 3-Joint Arms + Forearms + Wrists + 4-Fingered Gauntlets + Honeycomb Frame
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.315, 0.3, 0.03); // y = 0.89 - 0.59
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), coatMat);
    shoulder.castShadow = true;
    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.16, 14), coatMat);
    upperSleeve.position.set(side * 0.025, -0.09, 0.015);
    upperSleeve.rotation.z = -side * 0.16;
    upperSleeve.castShadow = true;
    const elbowPatch = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), leatherMat);
    elbowPatch.scale.set(0.85, 1.1, 0.55);
    elbowPatch.position.set(side * 0.042, -0.155, -0.028);
    pivot.add(shoulder, upperSleeve, elbowPatch);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(side * 0.038, -0.165, 0.028);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.074, 0.13, 14), gloveMat);
    cuff.position.set(side * 0.016, -0.075, 0.025);
    cuff.castShadow = true;
    forearmPivot.add(cuff);

    const handPivot = new THREE.Group();
    handPivot.position.set(side * 0.024, -0.16, 0.045);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), gloveMat);
    hand.scale.set(0.86, 0.98, 0.78);
    hand.castShadow = true;
    const gThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.024, 4, 6), gloveMat);
    gThumb.position.set(-side * 0.038, 0.006, 0.028);
    gThumb.rotation.set(0.5, 0, -side * 0.45);
    const fingers = new THREE.Group();
    fingers.position.set(0, -0.042, 0.01);
    for (let f = 0; f < 4; f++) {
      const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.026, 4, 6), gloveMat);
      fg.position.set(side * 0.01, -0.012, -0.024 + f * 0.016);
      fg.rotation.z = -side * 0.22;
      fingers.add(fg);
    }
    handPivot.add(hand, gThumb, fingers);
    forearmPivot.add(handPivot);
    pivot.add(forearmPivot);
    return { pivot, forearmPivot, handPivot, fingers };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const frameGroup = new THREE.Group();
  frameGroup.position.set(-0.02, -0.02, 0.085);
  frameGroup.rotation.set(0.25, 0.35, 0.12);
  const woodFrameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.woodColor, normalMap: tex.woodNormal, roughness: 0.8 });
  const combMat = new THREE.MeshPhysicalMaterial({ color: 0xe3a83b, roughness: 0.36, clearcoat: 0.45 });
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.025, 0.28), woodFrameMat);
  topBar.position.y = 0.08;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.24), woodFrameMat);
  botBar.position.y = -0.075;
  const waxCore = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.22), combMat);
  waxCore.castShadow = true;
  frameGroup.add(topBar, botBar, waxCore);
  leftArm.handPivot.add(frameGroup);

  torsoPivot.add(leftArm.pivot, rightArm.pivot);

  // 4. Articulated Head (`headPivot`), Expressive Eyelids & Brows, Mustache, Beard & Woven Straw Hat
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.15 - 0.59; // y = 0.56
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.232, 24, 18), skinMat);
  head.castShadow = true;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), skinMat);
  nose.scale.set(0.95, 1.12, 1.2);
  nose.position.set(0, -0.01, 0.228);
  headPivot.add(head, nose);

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.28 });
  const eyeDarkMat = new THREE.MeshPhysicalMaterial({ color: 0x261a14, roughness: 0.14, clearcoat: 0.7 });
  const cheekWarmMat = new THREE.MeshStandardMaterial({ color: 0xe29b82, roughness: 0.72, transparent: true, opacity: 0.3 });

  const makePukhlyaEye = (ex: number) => {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.075, 5, 8), beardMat);
    brow.rotation.z = Math.PI / 2 + (ex < 0 ? 0.12 : -0.12);
    brow.position.set(ex, 0.06, 0.205);

    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, 0.025, 0.204);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), scleraMat);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), eyeDarkMat);
    pupil.position.set(0, 0, 0.013);
    eyeGroup.add(sclera, pupil);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    lid.position.set(ex, 0.026, 0.206);
    lid.rotation.x = -0.58;

    const cheekWarm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), cheekWarmMat);
    cheekWarm.scale.set(1, 0.65, 0.4);
    cheekWarm.position.set(ex * 1.4, -0.025, 0.188);
    headPivot.add(brow, eyeGroup, lid, cheekWarm);
    return { brow, eyeGroup, lid, pupil };
  };
  const leftPEye = makePukhlyaEye(-0.078);
  const rightPEye = makePukhlyaEye(0.078);

  const mustachePivot = new THREE.Group();
  mustachePivot.position.set(0, -0.06, 0.215);
  [-0.078, 0.078].forEach((ex) => {
    const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.08, 6, 8), beardMat);
    mustache.position.set(ex * 0.72, 0, 0.01);
    mustache.rotation.z = Math.PI / 2 + (ex < 0 ? -0.32 : 0.32);
    mustachePivot.add(mustache);
  });
  headPivot.add(mustachePivot);

  const beardPivot = new THREE.Group();
  beardPivot.position.set(0, -0.1, 0.165);
  for (let b = -1; b <= 1; b++) {
    const lockLen = b === 0 ? 0.34 : 0.25;
    const lock = new THREE.Mesh(new THREE.ConeGeometry(b === 0 ? 0.11 : 0.085, lockLen, 10), beardMat);
    lock.rotation.x = Math.PI;
    lock.rotation.z = -b * 0.14;
    lock.position.set(b * 0.078, b === 0 ? -0.13 : -0.09, 0.02 - Math.abs(b) * 0.02);
    lock.castShadow = true;
    beardPivot.add(lock);
  }
  headPivot.add(beardPivot);

  // 5. Woven Straw Pit-Helmet + Leather Hatband w/ Brass Bee Brooch + Hexagonal Mesh Veil
  const hatProfile = [
    new THREE.Vector2(0.0, 0.24),
    new THREE.Vector2(0.16, 0.23),
    new THREE.Vector2(0.24, 0.17),
    new THREE.Vector2(0.26, 0.03),
    new THREE.Vector2(0.46, -0.015),
    new THREE.Vector2(0.47, -0.035),
    new THREE.Vector2(0.25, 0.01),
  ];
  const helmetGeo = new THREE.LatheGeometry(hatProfile, 32);
  helmetGeo.computeTangents();
  const helmet = new THREE.Mesh(helmetGeo, hatMat);
  helmet.position.y = 0.14;
  helmet.castShadow = true;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.264, 0.042, 24), leatherMat);
  hatBand.position.y = 0.17;
  const beePin = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), brassMat);
  beePin.scale.set(1.3, 0.85, 0.85);
  beePin.position.set(0.22, 0.175, 0.145);
  const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.34, 0.36, 24, 1, true), veilMat);
  veil.position.y = -0.05;
  const veilHem = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.008, 6, 24), leatherMat);
  veilHem.rotation.x = Math.PI / 2;
  veilHem.position.y = -0.23;
  headPivot.add(helmet, hatBand, beePin, veil, veilHem);

  // 6. Detailed Patina Brass & Leather Bellows Bee Smoker held directly in rightHandPivot so lifting arm raises smoker!
  const smokerGroup = new THREE.Group();
  smokerGroup.position.set(0.018, -0.028, 0.115);
  smokerGroup.rotation.set(0.14, 0, -0.06);
  const smokerCan = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.21, 16), brassMat);
  smokerCan.castShadow = true;
  const cageGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.1, 0.185, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3b3532, metalness: 0.75, roughness: 0.4, wireframe: true })
  );
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.135, 14), brassMat);
  spout.position.set(0, 0.16, 0.02);
  spout.rotation.x = 0.3;
  spout.castShadow = true;
  const emberGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe66e1a })
  );
  emberGlow.position.set(0, 0.2, 0.045);

  const smokerSpoutTip = new THREE.Object3D();
  smokerSpoutTip.position.set(0, 0.23, 0.06);

  const smokerBellowsPivot = new THREE.Group();
  smokerBellowsPivot.position.set(0.025, -0.065, -0.06);
  const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.165, 0.095), leatherMat);
  bellows.position.set(0.01, 0.075, -0.02);
  bellows.castShadow = true;
  smokerBellowsPivot.add(bellows);
  smokerGroup.add(smokerCan, cageGuard, spout, emberGlow, smokerSpoutTip, smokerBellowsPivot);
  rightArm.handPivot.add(smokerGroup);

  return {
    group,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftArmPivot: leftArm.pivot,
    leftForearmPivot: leftArm.forearmPivot,
    leftHandPivot: leftArm.handPivot,
    leftFingers: leftArm.fingers,
    rightArmPivot: rightArm.pivot,
    rightForearmPivot: rightArm.forearmPivot,
    rightHandPivot: rightArm.handPivot,
    rightFingers: rightArm.fingers,
    leftEyeGroup: leftPEye.eyeGroup,
    rightEyeGroup: rightPEye.eyeGroup,
    leftLid: leftPEye.lid,
    rightLid: rightPEye.lid,
    leftBrow: leftPEye.brow,
    rightBrow: rightPEye.brow,
    mustachePivot,
    beardPivot,
    smokerGroup,
    smokerBellowsPivot,
    smokerSpoutTip,
    leftPupil: leftPEye.pupil,
    rightPupil: rightPEye.pupil,
  };
}

export interface ChickenRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  body: THREE.Mesh;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  tailPivot: THREE.Group;
  upperBeakPivot: THREE.Group;
  lowerBeakPivot: THREE.Group;
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
}

/**
 * Chicken 0..6 Maximum-Detail Cinema Sculpt & Full Kinematic Rig —
 * Articulated hip/drumstick legs w/ grounded amber shanks + 4-toed claws (flush at y = 0),
 * LatteGeometry pear plumage body + animated wing flaps + fanned 5-plume tail pivot,
 * pecking upper/lower beak pivots & blinking nictitating eyelids.
 * Preserves 6th downcast stillness (index === 5) & 7th calm head-tracking (index === 6).
 */
export function createChickenModel(index: number, tex: ProceduralTextureSet): ChickenRig {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.38);

  const isSixth = index === 5;
  const isSeventh = index === 6;
  const henPalettes = [0xfbf4ea, 0xf6ead6, 0xeddcc4, 0xf9efe2, 0xf2e2cb];
  const bodyColor = isSeventh ? 0xf2eadf : isSixth ? 0xcac3bf : henPalettes[index % henPalettes.length];

  const featherMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    normalMap: tex.featherNormal,
    normalScale: new THREE.Vector2(0.82, 0.82),
    roughness: 0.8,
    sheen: 0.65,
    sheenColor: new THREE.Color(isSeventh ? 0xffeef2 : 0xffffff),
  });
  const covertMat = new THREE.MeshPhysicalMaterial({
    color: isSeventh ? 0xe5d9ce : isSixth ? 0xb5ada9 : 0xe9dbc6,
    normalMap: tex.featherNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.84,
    sheen: 0.48,
  });
  const combMat = new THREE.MeshPhysicalMaterial({
    color: isSeventh ? 0x8d1b2f : isSixth ? 0x9e7c7c : 0xd64345,
    roughness: 0.4,
    clearcoat: 0.28,
  });
  const beakMat = new THREE.MeshPhysicalMaterial({
    color: 0xe4a534,
    roughness: 0.34,
    clearcoat: 0.25,
  });

  // 1. Articulated Leg Pivots at Hip (y = 0.19) w/ Grounded Claws at y = 0
  const makeChickenLeg = (lx: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.19, -0.004);
    const drumstick = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.11, 10), covertMat);
    drumstick.rotation.x = Math.PI;
    drumstick.position.set(0, -0.035, -0.002);
    drumstick.castShadow = true;

    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.13, 8), beakMat);
    shank.position.set(0, -0.122, 0.004);
    shank.castShadow = true;

    const rearHallux = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.022, 4, 6), beakMat);
    rearHallux.rotation.x = Math.PI / 2;
    rearHallux.position.set(0, -0.183, -0.016);
    legPivot.add(drumstick, shank, rearHallux);

    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.042, 4, 6), beakMat);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = t * 0.38;
      toe.position.set(t * 0.014, -0.182, 0.029);
      legPivot.add(toe);
    }
    group.add(legPivot);
    return legPivot;
  };
  const leftLegPivot = makeChickenLeg(-0.075);
  const rightLegPivot = makeChickenLeg(0.075);

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // 2. Sculpted LatheGeometry Plumage Body + Animated Wings & 5-Plume Tail
  const bodyProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.125, 0.03),
    new THREE.Vector2(0.215, 0.14),
    new THREE.Vector2(0.205, 0.28),
    new THREE.Vector2(0.145, 0.38),
    new THREE.Vector2(0.0, 0.41),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 22);
  bodyGeo.computeTangents();
  const body = new THREE.Mesh(bodyGeo, featherMat);
  body.scale.set(0.95, 0.9, 1.28);
  body.position.set(0, 0.1, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyPivot.add(body);

  const makeWing = (wx: number) => {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(wx * 0.86, 0.3, 0.02);
    const upperWing = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10), featherMat);
    upperWing.scale.set(0.42, 0.78, 1.32);
    upperWing.position.set(wx * 0.14, -0.03, -0.04);
    upperWing.rotation.z = wx < 0 ? 0.14 : -0.14;
    upperWing.castShadow = true;

    const wingBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 4, 8), covertMat);
    wingBar.scale.set(0.5, 1.0, 0.95);
    wingBar.rotation.x = Math.PI * 0.45;
    wingBar.position.set(wx * 0.18, -0.045, -0.04);

    const primaryWing = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.19, 8), covertMat);
    primaryWing.scale.set(0.42, 1.0, 0.95);
    primaryWing.rotation.x = -Math.PI * 0.62;
    primaryWing.position.set(wx * 0.1, -0.06, -0.13);
    primaryWing.castShadow = true;
    wingPivot.add(upperWing, wingBar, primaryWing);
    bodyPivot.add(wingPivot);
    return wingPivot;
  };
  const leftWingPivot = makeWing(-0.185);
  const rightWingPivot = makeWing(0.185);

  const hackle = new THREE.Mesh(new THREE.ConeGeometry(0.138, 0.12, 14), covertMat);
  hackle.position.set(0, 0.37, 0.11);
  hackle.rotation.x = 0.28;
  bodyPivot.add(hackle);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.28, -0.2);
  const tailCushion = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), covertMat);
  tailCushion.scale.set(0.88, 0.82, 1.1);
  tailPivot.add(tailCushion);

  [-0.32, -0.16, 0, 0.16, 0.32].forEach((ta, ti) => {
    const isCenter = ti === 2;
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.062, 0.23 + (isCenter ? 0.06 : 0), 8),
      isCenter || ti % 2 === 1 ? featherMat : covertMat
    );
    plume.scale.set(0.44, 1.0, 0.88);
    plume.rotation.x = -Math.PI * 0.34 - (isCenter ? 0.06 : 0);
    plume.rotation.z = ta;
    plume.position.set(ta * 0.16, 0.07, -0.04);
    plume.castShadow = true;
    tailPivot.add(plume);
  });
  bodyPivot.add(tailPivot);

  // 3. Articulated Head (`headPivot`) with Pecking Upper/Lower Beak Pivots, Eyelids & Serrated Comb
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.39, 0.15);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), featherMat);
  head.scale.set(0.94, 1.02, 1.05);
  head.position.set(0, 0.06, 0.02);
  head.castShadow = true;

  const upperBeakPivot = new THREE.Group();
  upperBeakPivot.position.set(0, 0.056, 0.105);
  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.095, 8), beakMat);
  upperBeak.scale.set(0.85, 1.0, 0.72);
  upperBeak.rotation.x = Math.PI * 0.52;
  upperBeak.position.set(0, 0, 0.043);
  upperBeakPivot.add(upperBeak);

  const lowerBeakPivot = new THREE.Group();
  lowerBeakPivot.position.set(0, 0.04, 0.102);
  const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.072, 8), beakMat);
  lowerBeak.scale.set(0.8, 1.0, 0.6);
  lowerBeak.rotation.x = Math.PI * 0.45;
  lowerBeak.position.set(0, -0.004, 0.033);
  lowerBeakPivot.add(lowerBeak);

  for (let c = 0; c < 4; c++) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.028 - c * 0.002, 8, 8), combMat);
    lobe.scale.set(0.58, 1.28, 0.9);
    lobe.position.set(0, 0.172 - Math.abs(c - 1.5) * 0.009, 0.072 - c * 0.036);
    lobe.castShadow = true;
    headPivot.add(lobe);
  }
  [-0.024, 0.024].forEach((wx) => {
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), combMat);
    wattle.scale.set(0.65, 1.35, 0.8);
    wattle.position.set(wx, 0.005, 0.105);
    const earPatch = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), featherMat);
    earPatch.scale.set(0.45, 0.9, 0.85);
    earPatch.position.set(wx * 4.1, 0.058, 0.015);
    headPivot.add(wattle, earPatch);
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x100b14, roughness: 0.06, clearcoat: 1.0 });
  const irisRingMat = new THREE.MeshStandardMaterial({ color: 0xc27b2b, roughness: 0.35 });
  const eyeGlintMat = new THREE.MeshBasicMaterial({ color: 0xf7efe4 });
  const makeChickenEye = (ex: number) => {
    const irisRing = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), irisRingMat);
    irisRing.position.set(ex * 0.96, 0.082, 0.09);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 10), eyeMat);
    eye.position.set(ex * 1.02, 0.082, 0.094);
    const eyeGlint = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), eyeGlintMat);
    eyeGlint.position.set(ex * 1.06, 0.09, 0.108);
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0255, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
      featherMat
    );
    lid.position.set(ex * 0.99, 0.083, 0.093);
    lid.rotation.x = -0.78;
    headPivot.add(irisRing, eye, eyeGlint, lid);
    return lid;
  };
  const leftLid = makeChickenEye(-0.078);
  const rightLid = makeChickenEye(0.078);

  headPivot.add(head, upperBeakPivot, lowerBeakPivot);
  if (isSixth) {
    headPivot.rotation.x = 0.24; // Subtle downcast stillness
  }

  bodyPivot.add(headPivot);
  return {
    group,
    bodyPivot,
    headPivot,
    body,
    leftLegPivot,
    rightLegPivot,
    leftWingPivot,
    rightWingPivot,
    tailPivot,
    upperBeakPivot,
    lowerBeakPivot,
    leftLid,
    rightLid,
  };
}

export interface FarmhouseRig {
  group: THREE.Group;
  cellarDoor: THREE.Mesh;
  cellarLight: THREE.PointLight;
  cellarGlowStrip: THREE.Mesh;
  windowMat: THREE.MeshStandardMaterial;
  chimneyShadowAnom: THREE.Mesh;
}

export function createFarmhouseGroup(tex: ProceduralTextureSet): FarmhouseRig {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.88,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xcbb99c,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.92,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.woodRoughness,
    roughness: 0.8,
  });
  const darkBeamMat = new THREE.MeshStandardMaterial({
    color: 0x4b3220,
    normalMap: tex.woodNormal,
    roughness: 0.84,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x8c443a,
    normalMap: tex.woodNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.74,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xc99648,
    emissive: 0x8f4e16,
    emissiveIntensity: 0.08,
    roughness: 0.32,
  });

  // Foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 5.6), stoneMat);
  plinth.position.y = 0.275;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Main walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.1, 4.8), wallMat);
  walls.position.y = 2.1;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Pitched roof (beveled ExtrudeGeometry) + ridge beam
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.55, 0);
  roofShape.lineTo(0, 2.15);
  roofShape.lineTo(3.55, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 5.5,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  roofGeo.center();
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 4.65;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 5.75), darkBeamMat);
  ridgeBeam.position.y = 5.75;
  ridgeBeam.castShadow = true;
  group.add(ridgeBeam);

  // Stone Chimney + cap
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.85, 0.72), stoneMat);
  chimney.position.set(1.8, 5.1, -1.2);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.9), darkBeamMat);
  chimneyCap.position.set(1.8, 6.08, -1.2);
  group.add(chimney, chimneyCap);

  // Day 12 Morning Micro-signal #3: uncanny flagpole-thin counter-shadow extending from chimney side
  const chimneyShadowAnom = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 6.2),
    new THREE.MeshBasicMaterial({
      color: 0x0b0814,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  chimneyShadowAnom.rotation.x = -Math.PI / 2;
  chimneyShadowAnom.rotation.z = 0.65;
  chimneyShadowAnom.position.set(1.9, 0.025, 1.6);
  chimneyShadowAnom.visible = false;
  group.add(chimneyShadowAnom);

  // Porch deck & timber posts
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.35, 1.9), timberMat);
  porchDeck.position.set(0, 0.175, 3.35);
  porchDeck.receiveShadow = true;
  group.add(porchDeck);

  // Corner timber beams
  [
    [-3.05, 2.1, 2.38],
    [3.05, 2.1, 2.38],
    [-3.05, 2.1, -2.38],
    [3.05, 2.1, -2.38],
  ].forEach(([bx, by, bz]) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.15, 0.24), darkBeamMat);
    beam.position.set(bx, by, bz);
    beam.castShadow = true;
    group.add(beam);
  });

  [-2.6, -0.9, 0.9, 2.6].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.6, 10), darkBeamMat);
    post.position.set(x, 1.6, 4.1);
    post.castShadow = true;
    group.add(post);
  });

  // Front door with brass handle & framed windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.14), timberMat);
  door.position.set(0, 1.55, 2.44);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshPhysicalMaterial({
      color: 0xd4a64a,
      metalness: 0.92,
      roughness: 0.24,
      roughnessMap: tex.metalScratchRoughness,
      anisotropy: 0.5,
    })
  );
  knob.position.set(0.36, 1.5, 2.53);
  group.add(door, knob);

  [-1.85, 1.85].forEach((x) => {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.14, 0.1), darkBeamMat);
    winFrame.position.set(x, 2.1, 2.42);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.96, 0.12), windowMat);
    win.position.set(x, 2.1, 2.45);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.98, 0.14), darkBeamMat);
    mullionV.position.set(x, 2.1, 2.46);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.14), darkBeamMat);
    mullionH.position.set(x, 2.1, 2.46);
    group.add(winFrame, win, mullionV, mullionH);
  });

  // Porch lantern casing (muted warm amber)
  const porchLanternBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.09, 0.24, 8),
    new THREE.MeshPhysicalMaterial({ color: 0x3b3532, metalness: 0.85, roughness: 0.35 })
  );
  porchLanternBody.position.set(-0.78, 2.55, 2.58);
  const porchLanternGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 8),
    new THREE.MeshPhysicalMaterial({
      color: 0xd99b45,
      emissive: 0x9c5416,
      emissiveIntensity: 0.08,
      roughness: 0.24,
      clearcoat: 0.75,
    })
  );
  porchLanternGlass.position.set(-0.78, 2.42, 2.58);
  group.add(porchLanternBody, porchLanternGlass);

  // Porch rocking chair
  const chairGroup = new THREE.Group();
  chairGroup.position.set(1.9, 0.36, 3.35);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.65), timberMat);
  seat.position.y = 0.42;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.1), timberMat);
  back.position.set(0, 0.78, -0.28);
  back.rotation.x = -0.15;
  chairGroup.add(seat, back);
  group.add(chairGroup);

  // Cellar hatch on side of farmhouse with brass hinges, iron latch, and deep amber-copper glow
  const cellarBrassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc79948,
    metalness: 0.9,
    roughness: 0.28,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.65,
  });
  const cellarFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.26, 1.86), stoneMat);
  cellarFrame.position.set(-3.85, 0.13, 0.5);
  cellarFrame.castShadow = true;
  cellarFrame.receiveShadow = true;
  group.add(cellarFrame);

  const cellarDoor = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.1, 1.64), timberMat);
  cellarDoor.position.set(-3.85, 0.29, 0.5);
  cellarDoor.castShadow = true;
  cellarDoor.receiveShadow = true;
  // Hinges & iron latch attached to door
  [-0.5, 0.5].forEach((hz) => {
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.12), cellarBrassMat);
    hinge.position.set(-0.52, 0.06, hz);
    cellarDoor.add(hinge);
  });
  const latch = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 12), cellarBrassMat);
  latch.rotation.x = Math.PI / 2;
  latch.position.set(0.54, 0.07, 0);
  cellarDoor.add(latch);
  group.add(cellarDoor);

  const cellarGlowStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 0.16),
    new THREE.MeshBasicMaterial({ color: 0xd96b27, transparent: true, opacity: 0 })
  );
  cellarGlowStrip.rotation.x = -Math.PI / 2;
  cellarGlowStrip.position.set(-3.85, 0.265, 1.32);
  group.add(cellarGlowStrip);

  const cellarLight = new THREE.PointLight(0xd96b27, 0, 8.5, 2);
  cellarLight.position.set(-3.85, 0.65, 0.9);
  group.add(cellarLight);

  return { group, cellarDoor, cellarLight, cellarGlowStrip, windowMat, chimneyShadowAnom };
}

export interface PlotRig {
  group: THREE.Group;
  soilMesh: THREE.Mesh;
  cropGroup: THREE.Group;
  soilEye: THREE.Group;
  giantEye: THREE.Group;
  giantUpperLid: THREE.Mesh;
  giantLowerLid: THREE.Mesh;
  giantIris: THREE.Mesh;
  giantPupil: THREE.Mesh;
  cracksGroup: THREE.Group;
  pearlGlowLight: THREE.PointLight;
}

/**
 * Farm Bed & Day 12 Giant Eye Centerpiece Overhaul —
 * Normal-mapped wood frame & furrowed soil, 5 radial earth cracks, pearlescent subsurface light,
 * and ultra-detailed Giant Eye with sclera capillary veins, fibrous iris, articulated eyelids, and shadows.
 */
export function createFarmPlotGroup(tex: ProceduralTextureSet, isLargePlot = false): PlotRig {
  const group = new THREE.Group();
  const plotScale = isLargePlot ? 1.15 : 1.0;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: tex.woodRoughness,
    roughness: 0.78,
  });
  const ironBracketMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b3842,
    metalness: 0.9,
    roughness: 0.42,
    roughnessMap: tex.metalScratchRoughness,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.soilColor,
    normalMap: tex.soilNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: tex.soilRoughness,
    roughness: 0.94,
  });

  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3 * plotScale, 0.28, 2.3 * plotScale), frameMat);
  bedFrame.position.y = 0.14;
  bedFrame.receiveShadow = true;
  bedFrame.castShadow = true;
  group.add(bedFrame);

  // Corner iron brackets
  const cOff = 1.14 * plotScale;
  [
    [-cOff, -cOff],
    [cOff, -cOff],
    [-cOff, cOff],
    [cOff, cOff],
  ].forEach(([cx, cz]) => {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), ironBracketMat);
    corner.position.set(cx, 0.14, cz);
    corner.castShadow = true;
    group.add(corner);
  });

  const soilMesh = new THREE.Mesh(new THREE.BoxGeometry(2.05 * plotScale, 0.24, 2.05 * plotScale), soilMat);
  soilMesh.position.y = 0.19;
  soilMesh.receiveShadow = true;
  group.add(soilMesh);

  const cropGroup = new THREE.Group();
  cropGroup.position.y = 0.31;
  group.add(cropGroup);

  // 5 radial soil cracks for Day 12 Director's Cut
  const cracksGroup = new THREE.Group();
  cracksGroup.position.y = 0.326;
  cracksGroup.visible = false;
  const crackMat = new THREE.MeshBasicMaterial({
    color: 0xe6dac9,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  for (let i = 0; i < 5; i++) {
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.38), crackMat);
    crack.rotation.x = -Math.PI / 2;
    crack.rotation.z = (i / 5) * Math.PI * 2 + 0.2;
    crack.position.set(Math.sin(crack.rotation.z) * 0.56, 0, Math.cos(crack.rotation.z) * 0.56);
    cracksGroup.add(crack);
  }
  group.add(cracksGroup);

  // Matte milky-pearl upward illumination for Day 12 grass tips (never harsh bloom)
  const pearlGlowLight = new THREE.PointLight(0xefe6d8, 0, 5.5, 2);
  pearlGlowLight.position.set(0, 0.6, 0);
  group.add(pearlGlowLight);

  // Peekaboo soil eye (0.4s)
  const soilEye = new THREE.Group();
  soilEye.position.y = 0.33;
  soilEye.visible = false;
  const sWhite = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: 0xf4eadb, roughness: 0.16, clearcoat: 0.9 })
  );
  sWhite.scale.set(1, 0.5, 1);
  const sPupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x160f1d, roughness: 0.1 })
  );
  sPupil.position.y = 0.06;
  soilEye.add(sWhite, sPupil);
  group.add(soilEye);

  // Hero Overhaul: Multi-part Cinematic Day 12 Giant Eye
  const giantEye = new THREE.Group();
  giantEye.position.y = -0.85;
  giantEye.scale.setScalar(1.15);
  giantEye.visible = false;

  const gSclera = new THREE.Mesh(
    new THREE.SphereGeometry(0.84, 32, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.scleraVeinColor,
      roughness: 0.11,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      ior: 1.4,
      iridescence: 0.22,
      sheen: 0.3,
    })
  );
  gSclera.castShadow = true;
  gSclera.receiveShadow = true;

  const gIris = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 24, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.eyeIrisColor,
      normalMap: tex.eyeIrisNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.22,
      clearcoat: 0.8,
      iridescence: 0.35,
    })
  );
  gIris.position.z = 0.52;

  const giantPupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0x0b0610, roughness: 0.08 })
  );
  giantPupil.position.z = 0.81;

  // Articulated earth-flesh Eyelids (wrap sclera top & bottom)
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0x4f362a,
    map: tex.soilColor,
    normalMap: tex.soilNormal,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const giantUpperLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.875, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    lidMat
  );
  giantUpperLid.rotation.x = -0.75; // open position
  giantUpperLid.castShadow = true;

  const giantLowerLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.872, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    lidMat
  );
  giantLowerLid.rotation.x = 0.62;
  giantLowerLid.castShadow = true;

  giantEye.add(gSclera, gIris, giantPupil, giantUpperLid, giantLowerLid);
  group.add(giantEye);

  return {
    group,
    soilMesh,
    cropGroup,
    soilEye,
    giantEye,
    giantUpperLid,
    giantLowerLid,
    giantIris: gIris,
    giantPupil,
    cracksGroup,
    pearlGlowLight,
  };
}

export interface PondRig {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  pondEye: THREE.Group;
}

export function createPondGroup(tex: ProceduralTextureSet): PondRig {
  const group = new THREE.Group();

  const bankMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
  });
  const bank = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.38, 12, 32), bankMat);
  bank.rotation.x = Math.PI / 2;
  bank.scale.set(1.15, 0.85, 0.6);
  bank.position.y = 0.08;
  bank.receiveShadow = true;
  group.add(bank);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x509ea9,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 1.0,
    iridescence: 0.18,
    transparent: true,
    opacity: 0.9,
  });
  const waterMesh = new THREE.Mesh(new THREE.CircleGeometry(3.3, 32), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.scale.set(1.12, 0.82, 1);
  waterMesh.position.y = 0.04;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughness: 0.8,
  });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 2.8), woodMat);
  pier.position.set(0, 0.24, 2.7);
  pier.castShadow = true;
  pier.receiveShadow = true;
  group.add(pier);

  const pondEye = new THREE.Group();
  pondEye.position.set(0, 0.06, -0.3);
  pondEye.visible = false;
  const pSclera = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 24),
    new THREE.MeshBasicMaterial({ color: 0xebe0d0, transparent: true, opacity: 0.68 })
  );
  pSclera.rotation.x = -Math.PI / 2;
  const pPupil = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 20),
    new THREE.MeshBasicMaterial({ color: 0x0e0614, transparent: true, opacity: 0.88 })
  );
  pPupil.rotation.x = -Math.PI / 2;
  pPupil.position.y = 0.01;
  pondEye.add(pSclera, pPupil);
  group.add(pondEye);

  return { group, waterMesh, pondEye };
}

/**
 * Deeper jewel-toned organic bioluminescent mushroom marker (subdued emissiveIntensity so bloom never washes out to white!)
 */
export function createBioluminescentMarker(
  colorHex: number,
  isSoftwareGl: boolean
): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.055, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0xbda88d, roughness: 0.88 })
  );
  stem.position.y = 0.11;
  stem.castShadow = true;

  // Deep jewel-toned mushroom cap: low emissiveIntensity prevents bloom from washing to white
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshPhysicalMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.06,
      roughness: 0.38,
      clearcoat: 0.55,
      transmission: isSoftwareGl ? 0 : 0.14,
      transparent: true,
      opacity: 0.94,
    })
  );
  cap.position.y = 0.21;

  const dewdrop = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 10, 8),
    new THREE.MeshPhysicalMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.08,
      roughness: 0.2,
      clearcoat: 0.9,
    })
  );
  dewdrop.position.y = 0.41;

  g.add(stem, cap, dewdrop);
  return g;
}

/**
 * Overhauled Bus Stop Shelter — Weathered wood slats, corrugated brushed-metal roof with anisotropy
 * & micro-scratch roughness, brass-framed timetable box, iron post, and warm shielded lantern.
 */
export function createBusStopGroup(tex: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughnessMap: tex.woodRoughness,
    roughness: 0.82,
  });
  const ironMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4956,
    metalness: 0.82,
    roughness: 0.38,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.72,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc99c4a,
    metalness: 0.92,
    roughness: 0.28,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.65,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    roughness: 0.9,
  });

  // Stone platform pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 2.3), stoneMat);
  pad.position.set(0.2, 0.07, 0);
  pad.receiveShadow = true;
  pad.castShadow = true;
  g.add(pad);

  // Corner iron pillars
  [
    [-1.35, -0.78],
    [1.35, -0.78],
    [-1.35, 0.75],
    [1.35, 0.75],
  ].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.3, 10), ironMat);
    col.position.set(px, 1.22, pz);
    col.castShadow = true;
    g.add(col);
  });

  // Slatted timber rear wall + glass peep window
  const backLower = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 0.14), woodMat);
  backLower.position.set(0, 0.7, -0.78);
  backLower.castShadow = true;
  const backUpper = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.14), woodMat);
  backUpper.position.set(0, 2.0, -0.78);
  backUpper.castShadow = true;
  const glassPane = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.6, 0.04),
    new THREE.MeshPhysicalMaterial({
      color: 0xd5e4eb,
      roughness: 0.1,
      clearcoat: 1.0,
      iridescence: 0.22,
      transparent: true,
      opacity: 0.36,
    })
  );
  glassPane.position.set(0, 1.52, -0.78);
  g.add(backLower, backUpper, glassPane);

  // Corrugated brushed metal roof beams + slanted sheet
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.12, 2.05), ironMat);
  roof.position.set(0, 2.4, 0);
  roof.rotation.x = 0.09;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);
  for (let r = -1.4; r <= 1.45; r += 0.35) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.04), ironMat);
    rib.position.set(r, 2.47, 0);
    rib.rotation.x = 0.09;
    rib.castShadow = true;
    g.add(rib);
  }

  // Slatted wooden bench with iron legs
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.11, 0.56), woodMat);
  bench.position.set(0, 0.56, -0.25);
  bench.castShadow = true;
  g.add(bench);

  // Brass-framed Timetable Notice Case
  const caseFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.74, 0.08), brassMat);
  caseFrame.position.set(0.85, 1.5, -0.68);
  const casePaper = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.9 })
  );
  casePaper.position.set(0.85, 1.5, -0.635);
  g.add(caseFrame, casePaper);

  // Stop Post + Enamel Meadow Route Sign + Warm Lantern
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 2.7, 10), ironMat);
  post.position.set(1.95, 1.35, 0.55);
  post.castShadow = true;
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.54, 0.08),
    new THREE.MeshPhysicalMaterial({ color: 0xd999a8, roughness: 0.38, clearcoat: 0.5 })
  );
  sign.position.set(1.95, 2.28, 0.55);
  sign.castShadow = true;
  const lampGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshPhysicalMaterial({
      color: 0xd9a14e,
      emissive: 0x9c5618,
      emissiveIntensity: 0.08,
      roughness: 0.22,
      clearcoat: 0.85,
    })
  );
  lampGlass.position.set(1.95, 2.75, 0.55);
  g.add(post, sign, lampGlass);
  return g;
}

export interface BusRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightGlowMat: THREE.MeshPhysicalMaterial;
}

/**
 * Vintage Meadow Bus (Day 21 Secret Ending C) — Pastel sage & cream chassis with clearcoat lacquer,
 * iridescent windshield, brushed chrome bumpers, rotating rubber tires, and warm amber headlights.
 */
export function createMeadowBusGroup(tex: ProceduralTextureSet): BusRig {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x9eb8aa,
    roughness: 0.34,
    roughnessMap: tex.metalScratchRoughness,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const creamMat = new THREE.MeshPhysicalMaterial({
    color: 0xece3cf,
    roughness: 0.36,
    clearcoat: 0.78,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d4d8,
    metalness: 0.94,
    roughness: 0.2,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.75,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfd5e0,
    roughness: 0.08,
    clearcoat: 1.0,
    iridescence: 0.25,
    transparent: true,
    opacity: 0.42,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x222026, roughness: 0.88 });

  const lowerChassis = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.15, 2.25), bodyMat);
  lowerChassis.position.y = 1.05;
  lowerChassis.castShadow = true;
  lowerChassis.receiveShadow = true;

  const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(5.35, 1.1, 2.15), creamMat);
  upperCabin.position.y = 2.12;
  upperCabin.castShadow = true;

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.22, 2.22), creamMat);
  roofCap.position.y = 2.75;
  roofCap.castShadow = true;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 1.98), glassMat);
  windshield.position.set(-2.69, 2.08, 0);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 2.34), chromeMat);
  frontBumper.position.set(-2.82, 0.56, 0);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 1.15), chromeMat);
  grille.position.set(-2.8, 0.96, 0);

  group.add(lowerChassis, upperCabin, roofCap, windshield, frontBumper, grille);

  // Side windows
  for (let i = -2; i <= 2; i++) {
    [-1.08, 1.08].forEach((wz) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.06), glassMat);
      win.position.set(i * 0.98, 2.12, wz);
      group.add(win);
    });
  }

  // Headlights (subtle warm amber)
  const headlightGlowMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0ba6f,
    emissive: 0xb0721d,
    emissiveIntensity: 0.10,
    roughness: 0.2,
    clearcoat: 0.85,
  });
  [-0.78, 0.78].forEach((hz) => {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14), headlightGlowMat);
    hl.rotation.z = Math.PI / 2;
    hl.position.set(-2.82, 0.92, hz);
    group.add(hl);
  });

  // 4 Tires + brushed chrome hubcaps
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 12);
  [
    [-1.65, -1.06],
    [-1.65, 1.06],
    [1.65, -1.06],
    [1.65, 1.06],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.46, wz);
    w.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    w.add(hub);
    group.add(w);
    wheels.push(w);
  });

  return { group, wheels, headlightGlowMat };
}

export interface GreenhouseRig {
  group: THREE.Group;
  bloomGroup: THREE.Group;
}

/**
 * Day 9 Stealth-Growing Greenhouse — Stone plinth, wrought-iron brushed arches, clearcoat iridescent glass,
 * and interior bed whose blooms grow strictly while player looks away.
 */
export function createGreenhouseGroup(tex: ProceduralTextureSet): GreenhouseRig {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    roughness: 0.9,
  });
  const ironMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4846,
    metalness: 0.85,
    roughness: 0.42,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.65,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4e8e3,
    roughness: 0.1,
    clearcoat: 1.0,
    iridescence: 0.18,
    transparent: true,
    opacity: 0.32,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.soilColor,
    normalMap: tex.soilNormal,
    roughness: 0.95,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.46, 3.0), stoneMat);
  plinth.position.y = 0.23;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const glassWalls = new THREE.Mesh(new THREE.BoxGeometry(3.15, 1.9, 2.75), glassMat);
  glassWalls.position.y = 1.4;
  group.add(glassWalls);

  // Corner & ridge wrought-iron ribs
  [
    [-1.58, -1.38],
    [1.58, -1.38],
    [-1.58, 1.38],
    [1.58, 1.38],
  ].forEach(([rx, rz]) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), ironMat);
    rib.position.set(rx, 1.4, rz);
    rib.castShadow = true;
    group.add(rib);
  });

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.15, 4), glassMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.92;
  group.add(roof);

  const interiorBed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.8), soilMat);
  interiorBed.position.y = 0.52;
  interiorBed.receiveShadow = true;
  group.add(interiorBed);

  // Self-growing blooms inside greenhouse (scaled 0..1.4 by stealth growth!)
  const bloomGroup = new THREE.Group();
  bloomGroup.position.y = 0.64;
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x456e40, roughness: 0.8 });
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: 0xcc647e,
    emissive: 0x3b0f1b,
    emissiveIntensity: 0.06,
    roughness: 0.38,
    clearcoat: 0.25,
  });
  for (let i = 0; i < 6; i++) {
    const bx = ((i % 3) - 1) * 0.62;
    const bz = i < 3 ? -0.35 : 0.35;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.72, 8), stemMat);
    stem.position.set(bx, 0.36, bz);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), petalMat);
    flower.position.set(bx, 0.75, bz);
    bloomGroup.add(stem, flower);
  }
  group.add(bloomGroup);

  return { group, bloomGroup };
}

/**
 * Elder Pukhlya's Workshop Cottage — Timber & wax walls, copper chimney pot,
 * beeswax 2200K amber candle window, and porch bench.
 */
export function createPukhlyaHouseGroup(tex: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    roughness: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughnessMap: tex.woodRoughness,
    roughness: 0.84,
  });
  const waxWallMat = new THREE.MeshStandardMaterial({
    color: 0xd9be8a,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.88,
  });
  const copperMat = new THREE.MeshPhysicalMaterial({
    color: 0xb86d3e,
    metalness: 0.88,
    roughness: 0.3,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.65,
  });
  const candleWinMat = new THREE.MeshStandardMaterial({
    color: 0xe6a149,
    emissive: 0xb55712,
    emissiveIntensity: 0.14,
    roughness: 0.35,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 3.6), stoneMat);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  plinth.castShadow = true;

  const walls = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.45, 3.25), waxWallMat);
  walls.position.y = 1.56;
  walls.castShadow = true;
  walls.receiveShadow = true;

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.15, 1.75, 4),
    new THREE.MeshStandardMaterial({ color: 0x735134, normalMap: tex.woodNormal, roughness: 0.8 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.55;
  roof.castShadow = true;

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.65, 0.12), woodMat);
  door.position.set(-0.68, 1.15, 1.66);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), copperMat);
  handle.position.set(-0.36, 1.1, 1.74);

  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.86, 0.12), woodMat);
  winFrame.position.set(0.82, 1.52, 1.65);
  const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.66, 0.14), candleWinMat);
  winGlass.position.set(0.82, 1.52, 1.67);

  const copperFlue = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.25, 12), copperMat);
  copperFlue.position.set(1.15, 3.7, -0.8);
  copperFlue.castShadow = true;

  g.add(plinth, walls, roof, door, handle, winFrame, winGlass, copperFlue);
  return g;
}

/**
 * Barn / Workshop ("Сарай") — Aged timber siding, rust-patina hardware, wide sliding doors,
 * and warm sunset-facing window.
 */
export function createBarnGroup(tex: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xb88b63,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughnessMap: tex.woodRoughness,
    roughness: 0.86,
  });
  const patinaIronMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b3f2b,
    metalness: 0.72,
    roughness: 0.52,
    roughnessMap: tex.metalScratchRoughness,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x614438,
    normalMap: tex.woodNormal,
    roughness: 0.82,
  });
  const sunsetWinMat = new THREE.MeshStandardMaterial({
    color: 0xd9924c,
    emissive: 0x8a4514,
    emissiveIntensity: 0.12,
    roughness: 0.34,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 3.6), timberMat);
  base.position.y = 1.3;
  base.castShadow = true;
  base.receiveShadow = true;

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.45, 0);
  roofShape.lineTo(0, 1.55);
  roofShape.lineTo(2.45, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 3.9,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  roofGeo.center();
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.32;
  roof.castShadow = true;

  const doubleDoor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.05, 0.12), timberMat);
  doubleDoor.position.set(0, 1.05, 1.83);
  const doorBeam = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 0.16), patinaIronMat);
  doorBeam.position.set(0, 2.12, 1.85);

  const loftWindow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.1), sunsetWinMat);
  loftWindow.position.set(0, 2.9, 1.88);

  g.add(base, roof, doubleDoor, doorBeam, loftWindow);
  return g;
}

/**
 * Elderberry Bush occupying the empty meadow lawn between Hero's Farmhouse and Mila's Cottage
 * on Days 1–14, returning cleanly only in Ending B ("sweater").
 * Uses 2-tier THREE.LOD for close foliage/berries and distant billboarded/low-poly mound.
 */
export function createElderberryBush(tex: ProceduralTextureSet): THREE.LOD {
  const lod = new THREE.LOD();

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x456e42,
    roughness: 0.88,
  });
  const berryMat = new THREE.MeshPhysicalMaterial({
    color: 0x38203c,
    roughness: 0.34,
    clearcoat: 0.5,
  });

  const hi = new THREE.Group();
  addContactShadow(hi, tex.contactShadow, 1.15);
  const mounds: [number, number, number, number][] = [
    [0, 0.65, 0, 0.78],
    [-0.55, 0.48, 0.25, 0.56],
    [0.58, 0.5, -0.2, 0.58],
    [-0.18, 0.52, -0.52, 0.54],
    [0.24, 0.46, 0.52, 0.5],
  ];
  for (const [mx, my, mz, r] of mounds) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    m.position.set(mx, my, mz);
    m.castShadow = true;
    m.receiveShadow = true;
    hi.add(m);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), berryMat);
    b.position.set(Math.cos(a) * 0.72, 0.45 + (i % 3) * 0.2, Math.sin(a) * 0.68);
    hi.add(b);
  }

  const lo = new THREE.Group();
  addContactShadow(lo, tex.contactShadow, 1.1);
  const loBody = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), leafMat);
  loBody.scale.set(1.15, 0.85, 1.1);
  loBody.position.y = 0.58;
  lo.add(loBody);

  lod.addLevel(hi, 0);
  lod.addLevel(lo, 16);
  return lod;
}

export interface ThirdHouseRig {
  group: THREE.Group;
  silhouetteGroup: THREE.Group;
  waveArmPivot: THREE.Group;
}

/**
 * The Third House ("дом, которого нет на карте") —
 * 100% clone of Aunt Ro's Farmhouse palette & geometry, appearing Day 15+ where the bush grew.
 * Includes the warm-window silhouette waving with a normal hand in Ending C.
 */
export function createThirdHouseGroup(tex: ProceduralTextureSet): ThirdHouseRig {
  const clone = createFarmhouseGroup(tex);
  clone.cellarDoor.visible = false;
  clone.cellarGlowStrip.visible = false;
  clone.cellarLight.intensity = 0;
  clone.chimneyShadowAnom.visible = false;
  clone.group.scale.setScalar(0.76);

  // Warm-lit window knitting silhouette (visible in Ending C waving a normal hand)
  const silhouetteGroup = new THREE.Group();
  silhouetteGroup.position.set(-1.85, 1.95, 2.38);
  silhouetteGroup.visible = false;

  const silMat = new THREE.MeshStandardMaterial({ color: 0x261812, roughness: 0.9 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 6, 8), silMat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), silMat);
  head.position.y = 0.38;

  const waveArmPivot = new THREE.Group();
  waveArmPivot.position.set(0.22, 0.16, 0.04);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 8), silMat);
  arm.position.y = 0.18;
  waveArmPivot.add(arm);

  silhouetteGroup.add(torso, head, waveArmPivot);
  clone.group.add(silhouetteGroup);

  return { group: clone.group, silhouetteGroup, waveArmPivot };
}

export interface InteriorDioramaRig {
  group: THREE.Group;
  warmMainLight: THREE.PointLight;
  warmAccentLight: THREE.PointLight;
  wallMesh: THREE.Mesh;
  floorMesh: THREE.Mesh;
  tableGroup: THREE.Group;
  tableCups: THREE.Group[];
  propMap: Record<string, THREE.Object3D>;
  interactables: THREE.Object3D[];
  teacupMeshes: THREE.Mesh[];
  sockMeshes: THREE.Mesh[];
  nailMeshes: THREE.Mesh[];
  candleGroups: THREE.Group[];
  candleFlames: THREE.Mesh[];
  pantryDoorPivot: THREE.Group;
  basementLatchGroup: THREE.Group;
  curtainSilhouette: THREE.Mesh;
  milaHostMesh: THREE.Group;
}

/**
 * Live Warm-Lit 3D Interior Room Stage placed off-world at (0, -45, 0).
 * Strictly warm 2200K–2900K light sources — zero cold indoor lights anywhere!
 */
export function createInteriorDioramaGroup(tex: ProceduralTextureSet): InteriorDioramaRig {
  const group = new THREE.Group();
  group.position.set(0, -45, 0);
  group.visible = false;

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xc29e74,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughness: 0.78,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe8d9be,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.9,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b462b,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughness: 0.82,
  });
  const fabricRoseMat = new THREE.MeshPhysicalMaterial({
    color: 0xd98fa2,
    normalMap: tex.woolNormal,
    roughness: 0.88,
    sheen: 0.45,
  });
  const fabricHoneyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9b37c,
    normalMap: tex.woolNormal,
    roughness: 0.88,
    sheen: 0.4,
  });
  const copperMat = new THREE.MeshPhysicalMaterial({
    color: 0xc27c44,
    metalness: 0.88,
    roughness: 0.28,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.65,
  });
  const porcelainMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7eee2,
    roughness: 0.22,
    clearcoat: 0.85,
  });

  // 1. Warm Room Shell
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.2, 6.8), floorMat);
  floorMesh.position.y = -0.1;
  floorMesh.receiveShadow = true;

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.8, 0.2), wallMat);
  backWall.position.set(0, 1.9, -3.3);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 6.8), wallMat);
  leftWall.position.set(-3.8, 1.9, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 6.8), wallMat);
  rightWall.position.set(3.8, 1.9, 0);
  group.add(floorMesh, backWall, leftWall, rightWall);

  // Strictly Warm Interior Lights (2200K–2900K)
  const warmMainLight = new THREE.PointLight(0xffcf8f, 3.2, 16, 1.4);
  warmMainLight.position.set(0, 3.1, 0.6);
  const warmAccentLight = new THREE.PointLight(0xffb45c, 1.6, 10, 1.6);
  warmAccentLight.position.set(-1.8, 1.9, -1.6);
  group.add(warmMainLight, warmAccentLight);

  const propMap: Record<string, THREE.Object3D> = {};
  const interactables: THREE.Object3D[] = [];
  const registerProp = (id: string, obj: THREE.Object3D) => {
    propMap[id] = obj;
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.interiorItemId = id;
        interactables.push(child);
      }
    });
    group.add(obj);
  };

  // Stove + Copper Kettle (crafted oven trim + brass handle + hearthplate)
  const kettleGroup = new THREE.Group();
  kettleGroup.position.set(-2.35, 0, -2.35);
  const stove = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.95, 0.9), new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.72 }));
  stove.position.y = 0.475;
  const cooktop = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.96), new THREE.MeshStandardMaterial({ color: 0x262120, roughness: 0.52, metalness: 0.35 }));
  cooktop.position.y = 0.96;
  const ovenDoor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 0.04), new THREE.MeshStandardMaterial({ color: 0x524844, roughness: 0.6 }));
  ovenDoor.position.set(0, 0.42, 0.45);
  const ovenHandle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.05), copperMat);
  ovenHandle.position.set(0, 0.6, 0.48);
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), copperMat);
  kettle.position.set(0, 1.18, 0.08);
  const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 16, Math.PI), copperMat);
  kettleHandle.position.set(0, 1.34, 0.08);
  kettleGroup.add(stove, cooktop, ovenDoor, ovenHandle, kettle, kettleHandle);
  registerProp('kettle', kettleGroup);

  // Armchair (with optional folded sweater / ribbon parcel)
  const armchairGroup = new THREE.Group();
  armchairGroup.position.set(1.85, 0, -1.65);
  armchairGroup.rotation.y = -0.45;
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.9), fabricHoneyMat);
  chairSeat.position.y = 0.25;
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.22), fabricHoneyMat);
  chairBack.position.set(0, 0.72, -0.35);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.38), fabricRoseMat);
  parcel.position.set(0, 0.54, 0.05);
  armchairGroup.add(chairSeat, chairBack, parcel);
  registerProp('armchair', armchairGroup);

  // Center Table (Teas / Album / Third House 2 Teas)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0, 0, 0.25);
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 24), trimWoodMat);
  tableTop.position.y = 0.76;
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.76, 12), trimWoodMat);
  tableLeg.position.y = 0.38;
  tableGroup.add(tableTop, tableLeg);

  const tableCups: THREE.Group[] = [];
  const teaMat = new THREE.MeshStandardMaterial({ color: 0x874524, roughness: 0.2 });
  [-0.24, 0.24].forEach((cx, ci) => {
    const cupRig = new THREE.Group();
    cupRig.position.set(cx, 0.81, ci === 0 ? -0.06 : 0.08);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.02, 14), porcelainMat);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.1, 14), porcelainMat);
    mug.position.y = 0.06;
    const teaTop = new THREE.Mesh(new THREE.CircleGeometry(0.058, 12), teaMat);
    teaTop.rotation.x = -Math.PI / 2;
    teaTop.position.y = 0.105;
    cupRig.add(saucer, mug, teaTop);
    tableGroup.add(cupRig);
    tableCups.push(cupRig);
  });
  registerProp('cellar_table', tableGroup);

  // Calendar on back wall
  const calendarGroup = new THREE.Group();
  calendarGroup.position.set(-0.65, 1.95, -3.14);
  const calPaper = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.04), porcelainMat);
  const calCross = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: 0x9e3535 }));
  calCross.position.set(0.14, -0.14, 0.02);
  calendarGroup.add(calPaper, calCross);
  registerProp('calendar', calendarGroup);

  // Knitting Basket with Skeins
  const basketGroup = new THREE.Group();
  basketGroup.position.set(1.15, 0, -0.8);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.38, 16), fabricHoneyMat);
  basket.position.y = 0.19;
  const skein1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), fabricRoseMat);
  skein1.position.set(-0.08, 0.38, 0.04);
  const skein2 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc27b94, roughness: 0.85 }));
  skein2.position.set(0.1, 0.36, -0.04);
  basketGroup.add(basket, skein1, skein2);
  registerProp('knitting_basket', basketGroup);

  // Kitchen Window & Lace Curtains + Mullions + Yard Backdrop
  const windowGroup = new THREE.Group();
  windowGroup.position.set(0.95, 1.95, -3.14);
  const winBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.12),
    new THREE.MeshBasicMaterial({ color: 0x98b58b })
  );
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 1.02),
    new THREE.MeshBasicMaterial({ color: 0xf5dcb0, transparent: true, opacity: 0.58 })
  );
  winGlow.position.z = 0.01;
  const winFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.06), trimWoodMat);
  winFrameTop.position.set(0, 0.56, 0.02);
  const winFrameBot = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.09, 0.12), trimWoodMat);
  winFrameBot.position.set(0, -0.56, 0.03);
  const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.08, 0.05), trimWoodMat);
  winMullionV.position.z = 0.02;
  const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.05), trimWoodMat);
  winMullionH.position.z = 0.02;
  const curtainSilhouette = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.16, 0.45, 6, 8),
    new THREE.MeshBasicMaterial({ color: 0x3b241d, transparent: true, opacity: 0.65 })
  );
  curtainSilhouette.position.set(0.28, -0.1, 0.04);
  curtainSilhouette.visible = false;
  windowGroup.add(winBack, winGlow, winFrameTop, winFrameBot, winMullionV, winMullionH, curtainSilhouette);
  registerProp('kitchen_window', windowGroup);

  // Pantry / Bedroom Door (Right wall, cracked open a hand's width Day 19+ & Third House)
  const pantryDoorPivot = new THREE.Group();
  pantryDoorPivot.position.set(3.62, 0, -1.6);
  const pantryFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.05), trimWoodMat);
  pantryFrame.position.y = 1.125;
  const pantryKnob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), copperMat);
  pantryKnob.position.set(-0.09, 1.05, 0.36);
  pantryDoorPivot.add(pantryFrame, pantryKnob);
  registerProp('pantry_door', pantryDoorPivot);

  // Mila Teacup Shelf (24 or 25 teacups!)
  const cupsGroup = new THREE.Group();
  cupsGroup.position.set(-1.95, 1.45, -3.08);
  const cupBoard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.42), trimWoodMat);
  cupsGroup.add(cupBoard);
  const teacupMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 25; i++) {
    const col = i % 9;
    const row = Math.floor(i / 9);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.042, 0.085, 10),
      i === 24 ? new THREE.MeshStandardMaterial({ color: 0xded3c5, roughness: 0.75 }) : porcelainMat
    );
    cup.position.set(-0.92 + col * 0.22, 0.08 + row * 0.22, 0.02);
    cupsGroup.add(cup);
    teacupMeshes.push(cup);
  }
  registerProp('teacups', cupsGroup);

  // Mila Basement Door with Latch ON THE OUTSIDE
  const basementLatchGroup = new THREE.Group();
  basementLatchGroup.position.set(-3.62, 0, -0.4);
  const bDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 1.05), trimWoodMat);
  bDoor.position.y = 1.075;
  const bLatch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.34), copperMat);
  bLatch.position.set(0.11, 1.12, 0);
  basementLatchGroup.add(bDoor, bLatch);
  registerProp('basement_door', basementLatchGroup);

  // Smiling Host Figure for Mila inside her cottage
  const milaHostMesh = createMilaModel(tex).group;
  milaHostMesh.position.set(0.85, 0, 0.9);
  milaHostMesh.rotation.y = -0.3;
  group.add(milaHostMesh);

  // Cellar / Honey Shelves (placed at left rear so Warm Chair on the right never blocks it!)
  const shelvesGroup = new THREE.Group();
  shelvesGroup.position.set(-2.05, 0, -2.55);
  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.15, 0.55), trimWoodMat);
  shelfFrame.position.y = 1.075;
  shelvesGroup.add(shelfFrame);
  const sockMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 21; i++) {
    const sock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.16), i % 3 === 0 ? fabricRoseMat : fabricHoneyMat);
    sock.position.set(-0.75 + (i % 7) * 0.24, 0.35 + Math.floor(i / 7) * 0.42, 0.3);
    shelvesGroup.add(sock);
    sockMeshes.push(sock);
  }
  registerProp('cellar_shelves', shelvesGroup);

  // Full Beeswax Candles resting on center table / bench (NO floating orphan flames!)
  const candleGroups: THREE.Group[] = [];
  const candleFlames: THREE.Mesh[] = [];
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xf4dca4, roughness: 0.55 });
  for (let c = 0; c < 3; c++) {
    const cRig = new THREE.Group();
    cRig.position.set(-0.42 + c * 0.42, 0.805, -0.32);
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.025, 10), copperMat);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.18 - c * 0.02, 10), waxMat);
    wax.position.y = 0.09;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.085, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb347 })
    );
    flame.position.y = 0.215 - c * 0.02;
    cRig.add(holder, wax, flame);
    tableGroup.add(cRig);
    candleGroups.push(cRig);
    candleFlames.push(flame);
  }

  const nailMeshes: THREE.Mesh[] = [];
  const benchGroup = new THREE.Group();
  benchGroup.position.set(0, 0, -2.25);
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.86, 0.9), trimWoodMat);
  benchTop.position.y = 0.43;
  benchGroup.add(benchTop);
  for (let n = 0; n < 33; n++) {
    const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.16, 6), copperMat);
    nail.rotation.x = Math.PI / 2;
    nail.position.set(-0.8 + (n % 11) * 0.14, 0.9, -0.25 + Math.floor(n / 11) * 0.16);
    benchGroup.add(nail);
    nailMeshes.push(nail);
  }
  registerProp('nails_shelf', benchGroup);

  // Coop Perches (7 perches; 6th visibly shorter!)
  const perchesGroup = new THREE.Group();
  perchesGroup.position.set(-2.2, 0, -2.2);
  for (let p = 0; p < 7; p++) {
    const len = p === 5 ? 0.95 : 1.55; // 6th perch is shorter!
    const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 8), trimWoodMat);
    perch.rotation.z = Math.PI / 2;
    perch.position.set(0, 0.45 + (p % 3) * 0.38, p * 0.42);
    perchesGroup.add(perch);
  }
  registerProp('perch_sixth', perchesGroup);

  // Greenhouse Pink Seedlings Beds
  const ghBedGroup = new THREE.Group();
  ghBedGroup.position.set(0, 0, -0.5);
  const bedBox = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.52, 1.4), trimWoodMat);
  bedBox.position.y = 0.26;
  ghBedGroup.add(bedBox);
  for (let s = 0; s < 6; s++) {
    const shoot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), fabricRoseMat);
    shoot.position.set(-1.2 + s * 0.48, 0.72, (s % 2 === 0 ? -0.25 : 0.25));
    ghBedGroup.add(shoot);
  }
  registerProp('pink_seedlings', ghBedGroup);

  return {
    group,
    warmMainLight,
    warmAccentLight,
    wallMesh: backWall,
    floorMesh,
    tableGroup,
    tableCups,
    propMap,
    interactables,
    teacupMeshes,
    sockMeshes,
    nailMeshes,
    candleGroups,
    candleFlames,
    pantryDoorPivot,
    basementLatchGroup,
    curtainSilhouette,
    milaHostMesh,
  };
}

