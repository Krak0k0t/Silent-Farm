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
  headPivot: THREE.Group;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  scarfTailPivot: THREE.Group;
  lanternPivot: THREE.Group;
  sweaterMesh: THREE.Mesh;
}

/**
 * Ultra-Detailed Cinematic Garr Hero Rig:
 * - MeshPhysicalMaterial across leather, indigo denim, knitted wool, aged brass, woven straw, and skin.
 * - Procedural normal & micro-scratch roughness maps, LatheGeometry with computeTangents(),
 *   articulated legs & cuffed boots with eyelets/laces, field notebook in bib pocket,
 *   leather botanist satchel, swinging iron-and-brass storm lantern, layered fibrous iris + wet cornea eyes,
 *   hair locks, and woven straw hat with braided cord & lavender sprig.
 */
export function createGarrModel(tex: ProceduralTextureSet): GarrRig {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.84);

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // Materials
  const bootsMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c3928,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.44,
    roughnessMap: tex.metalScratchRoughness,
    clearcoat: 0.34,
    clearcoatRoughness: 0.38,
  });
  const bootTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b2318,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    roughness: 0.56,
    clearcoat: 0.18,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x19120f,
    roughness: 0.92,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  const denimMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.denimColor,
    normalMap: tex.denimNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.84,
    sheen: 0.45,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x9fb8db),
  });
  const denimCuffMat = new THREE.MeshPhysicalMaterial({
    color: 0x768ead,
    map: tex.denimColor,
    normalMap: tex.denimNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
    sheen: 0.38,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3b862,
    metalness: 0.94,
    roughness: 0.24,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.65,
    clearcoat: 0.22,
  });
  const wroughtIronMat = new THREE.MeshPhysicalMaterial({
    color: 0x262930,
    metalness: 0.85,
    roughness: 0.42,
    roughnessMap: tex.metalScratchRoughness,
  });
  const sweaterMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0c2ca,
    map: tex.woolColor,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.92, 0.92),
    roughness: 0.9,
    sheen: 0.72,
    sheenRoughness: 0.56,
    sheenColor: new THREE.Color(0xffe3e9),
  });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    color: 0xc25465,
    map: tex.woolColor,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.86,
    sheen: 0.62,
    sheenColor: new THREE.Color(0xf4b2bc),
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.skinColor,
    normalMap: tex.skinNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.54,
    sheen: 0.48,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xff9f86),
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
  });
  const blushMat = new THREE.MeshPhysicalMaterial({
    color: 0xe38f82,
    roughness: 0.72,
    sheen: 0.35,
    transparent: true,
    opacity: 0.28,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b3123,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.72,
    sheen: 0.36,
    sheenColor: new THREE.Color(0x9a6d52),
  });
  const hatMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.strawColor,
    normalMap: tex.strawNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.82,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xf7dfb4),
    side: THREE.DoubleSide,
  });
  const satchelMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b412c,
    map: tex.leatherColor,
    normalMap: tex.leatherNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.48,
    roughnessMap: tex.metalScratchRoughness,
    clearcoat: 0.22,
  });
  const notebookPaperMat = new THREE.MeshStandardMaterial({ color: 0xf6eedb, roughness: 0.82 });
  const lanternGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe4b3,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.42,
    emissive: 0xd98026,
    emissiveIntensity: 0.35,
  });
  const filamentMat = new THREE.MeshBasicMaterial({ color: 0xffba5c });

  // 1. Articulated Legs + Layered Stitched Work Boots (hip pivot at y = 0.50)
  const makeLegPivot = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.145, 0.5, 0);

    // Upper thigh denim
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.106, 0.22, 16), denimMat);
    thigh.position.y = -0.1;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    legPivot.add(thigh);

    // Knee reinforcement patch
    const kneePatch = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.095, 0.03), denimCuffMat);
    kneePatch.position.set(0, -0.17, 0.098);
    kneePatch.castShadow = true;
    legPivot.add(kneePatch);

    // Folded denim trouser cuff
    const trouserCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.118, 0.06, 16), denimCuffMat);
    trouserCuff.position.y = -0.225;
    trouserCuff.castShadow = true;
    trouserCuff.receiveShadow = true;
    legPivot.add(trouserCuff);

    // Layered leather boot (ankle shaft + padded collar + vamp + toe cap + lugged sole + heel + eyelets & laces)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.5, 0.025);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.044, 0.33), soleMat);
    sole.position.set(0, 0.022, 0.01);
    sole.castShadow = true;
    sole.receiveShadow = true;

    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.035, 0.11), soleMat);
    heel.position.set(0, 0.018, -0.095);
    heel.castShadow = true;

    const vamp = new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.115, 0.21), bootsMat);
    vamp.position.set(0, 0.095, 0.01);
    vamp.castShadow = true;
    vamp.receiveShadow = true;

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      bootsMat
    );
    toeCap.scale.set(0.99, 0.92, 1.12);
    toeCap.position.set(0, 0.044, 0.092);
    toeCap.castShadow = true;
    toeCap.receiveShadow = true;

    const ankleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.102, 0.15, 14), bootsMat);
    ankleShaft.position.set(0, 0.175, -0.025);
    ankleShaft.castShadow = true;
    ankleShaft.receiveShadow = true;

    const paddedCollar = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.024, 8, 16), bootTrimMat);
    paddedCollar.rotation.x = Math.PI / 2;
    paddedCollar.position.set(0, 0.252, -0.025);
    paddedCollar.castShadow = true;

    // 4 brass eyelets + crossed leather laces
    for (let row = 0; row < 2; row++) {
      const ly = 0.145 + row * 0.048;
      const lz = 0.068 - row * 0.012;
      [-0.038, 0.038].forEach((lx) => {
        const eyelet = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 8), brassMat);
        eyelet.rotation.x = Math.PI / 2;
        eyelet.position.set(lx, ly, lz);
        bootGroup.add(eyelet);
      });
      const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.088, 6), scarfMat);
      lace.rotation.z = Math.PI / 2 + (row % 2 === 0 ? 0.16 : -0.16);
      lace.position.set(0, ly, lz + 0.006);
      bootGroup.add(lace);
    }

    bootGroup.add(sole, heel, vamp, toeCap, ankleShaft, paddedCollar);
    legPivot.add(bootGroup);
    return legPivot;
  };

  const leftLegPivot = makeLegPivot(-1);
  const rightLegPivot = makeLegPivot(1);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // 2. Denim Pelvis + Stitched Utility Belt & Brass Buckle
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.272, 0.17, 20), denimMat);
  pelvis.position.y = 0.53;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyPivot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.055, 22), bootTrimMat);
  belt.position.y = 0.585;
  belt.castShadow = true;
  bodyPivot.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072, 0.024), brassMat);
  beltBuckle.position.set(0, 0.585, 0.292);
  beltBuckle.castShadow = true;
  bodyPivot.add(beltBuckle);

  // 3. Sculpted LatheGeometry Knitted Wool Sweater Torso + Ribbed Waist & Collar
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.275, 0.02),
    new THREE.Vector2(0.292, 0.16),
    new THREE.Vector2(0.278, 0.34),
    new THREE.Vector2(0.24, 0.43),
    new THREE.Vector2(0.145, 0.455),
    new THREE.Vector2(0.0, 0.455),
  ];
  const sweaterGeo = new THREE.LatheGeometry(torsoProfile, 26);
  sweaterGeo.computeTangents();
  const sweaterMesh = new THREE.Mesh(sweaterGeo, sweaterMat);
  sweaterMesh.position.y = 0.57;
  sweaterMesh.castShadow = true;
  sweaterMesh.receiveShadow = true;
  bodyPivot.add(sweaterMesh);

  // 4. Denim Overalls Bib, Front Pocket with Aunt Ro's Field Notebook & Brass Pen, Shoulder Straps & Clasps
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.27, 0.095), denimMat);
  bib.position.set(0, 0.74, 0.235);
  bib.rotation.x = -0.06;
  bib.castShadow = true;
  bib.receiveShadow = true;
  bodyPivot.add(bib);

  const bibPocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.135, 0.032), denimCuffMat);
  bibPocket.position.set(0, 0.73, 0.282);
  bibPocket.rotation.x = -0.06;
  bibPocket.castShadow = true;
  bodyPivot.add(bibPocket);

  // Tiny field notebook & brass pen peeking out of bib pocket
  const notebook = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.09, 0.018), notebookPaperMat);
  notebook.position.set(-0.025, 0.805, 0.275);
  notebook.rotation.z = 0.12;
  notebook.rotation.x = -0.06;
  notebook.castShadow = true;
  const pocketPen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.1, 8), brassMat);
  pocketPen.position.set(0.045, 0.81, 0.278);
  pocketPen.rotation.z = -0.14;
  bodyPivot.add(notebook, pocketPen);

  [-0.112, 0.112].forEach((sx) => {
    const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.18, 0.036), denimMat);
    frontStrap.position.set(sx, 0.91, 0.22);
    frontStrap.rotation.x = -0.24;
    frontStrap.castShadow = true;

    const shoulderStrap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.038, 0.34), denimMat);
    shoulderStrap.position.set(sx, 0.995, 0.035);
    shoulderStrap.castShadow = true;

    const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.42, 0.036), denimMat);
    backStrap.position.set(sx, 0.78, -0.225);
    backStrap.rotation.x = 0.08;
    backStrap.castShadow = true;

    const buckleLoop = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.034, 0.022), brassMat);
    buckleLoop.position.set(sx, 0.845, 0.258);
    const domeButton = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), brassMat);
    domeButton.position.set(sx, 0.815, 0.275);
    bodyPivot.add(frontStrap, shoulderStrap, backStrap, buckleLoop, domeButton);
  });

  // 5. Worn Leather Field Satchel (Left Hip) + Crossbody Strap
  const satchelStrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 8, 28), bootTrimMat);
  satchelStrap.scale.set(0.95, 1.38, 1.0);
  satchelStrap.rotation.set(0.18, 0.22, -0.78);
  satchelStrap.position.set(-0.02, 0.78, 0.0);
  satchelStrap.castShadow = true;
  bodyPivot.add(satchelStrap);

  const satchel = new THREE.Group();
  satchel.position.set(-0.315, 0.535, -0.02);
  satchel.rotation.y = -0.22;
  satchel.rotation.z = 0.08;
  const satchelBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.21, 0.24), satchelMat);
  satchelBody.castShadow = true;
  satchelBody.receiveShadow = true;
  const satchelFlap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.245), bootTrimMat);
  satchelFlap.position.set(-0.008, 0.055, 0);
  satchelFlap.castShadow = true;
  const satchelClasp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.038, 0.038), brassMat);
  satchelClasp.position.set(-0.068, 0.015, 0);
  satchel.add(satchelBody, satchelFlap, satchelClasp);
  bodyPivot.add(satchel);

  // 6. Articulated Brass & Iron Hip Storm Lantern (Right Hip, lanternPivot)
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0.315, 0.575, 0.06);
  const clipRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 14), brassMat);
  clipRing.position.y = -0.015;
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.036, 12), wroughtIronMat);
  lanternBase.position.y = -0.175;
  lanternBase.castShadow = true;
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.095, 12), lanternGlassMat);
  lanternGlass.position.y = -0.11;
  const lanternFilament = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), filamentMat);
  lanternFilament.position.y = -0.112;
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.045, 12), brassMat);
  lanternCap.position.y = -0.048;
  lanternCap.castShadow = true;
  lanternPivot.add(clipRing, lanternBase, lanternGlass, lanternFilament, lanternCap);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.125, 5), wroughtIronMat);
    wire.position.set(Math.cos(a) * 0.056, -0.11, Math.sin(a) * 0.056);
    lanternPivot.add(wire);
  }
  bodyPivot.add(lanternPivot);

  // 7. Coiled Knitted Scarf Collar + Articulated Fringed Tail (scarfTailPivot)
  const scarfMain = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.068, 14, 28), scarfMat);
  scarfMain.rotation.x = Math.PI / 2;
  scarfMain.position.y = 1.005;
  scarfMain.castShadow = true;
  scarfMain.receiveShadow = true;
  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 10, 24), scarfMat);
  scarfWrap.rotation.set(Math.PI / 2 + 0.14, 0.1, 0);
  scarfWrap.position.y = 1.04;
  scarfWrap.castShadow = true;
  bodyPivot.add(scarfMain, scarfWrap);

  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(0.145, 0.96, 0.225);
  const tailBody = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.28, 0.042), scarfMat);
  tailBody.position.set(0, -0.14, 0);
  tailBody.rotation.z = -0.14;
  tailBody.castShadow = true;
  for (let t = -1; t <= 1; t++) {
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.055, 6), scarfMat);
    tassel.position.set(0.02 + t * 0.03, -0.295, 0);
    scarfTailPivot.add(tassel);
  }
  scarfTailPivot.add(tailBody);
  bodyPivot.add(scarfTailPivot);

  // 8. Articulated Shoulders, Rolled Wool Cuffs, Sculpted Palms & Thumbs
  const makeArmPivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.315, 0.945, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.094, 14, 12), sweaterMat);
    shoulderCap.castShadow = true;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.074, 0.27, 14), sweaterMat);
    sleeve.position.set(side * 0.042, -0.145, 0);
    sleeve.rotation.z = -side * 0.14;
    sleeve.castShadow = true;
    sleeve.receiveShadow = true;

    const wristCuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.02, 8, 16), sweaterMat);
    wristCuff.rotation.x = Math.PI / 2;
    wristCuff.rotation.y = -side * 0.14;
    wristCuff.position.set(side * 0.064, -0.285, 0);
    wristCuff.castShadow = true;

    const handGroup = new THREE.Group();
    handGroup.position.set(side * 0.072, -0.35, 0.015);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), skinMat);
    palm.scale.set(0.85, 1.12, 0.72);
    palm.castShadow = true;
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.032, 6, 8), skinMat);
    thumb.position.set(-side * 0.042, 0.01, 0.036);
    thumb.rotation.set(0.5, 0, side * 0.4);
    thumb.castShadow = true;
    handGroup.add(palm, thumb);

    pivot.add(shoulderCap, sleeve, wristCuff, handGroup);
    return pivot;
  };
  const leftArmPivot = makeArmPivot(-1);
  const rightArmPivot = makeArmPivot(1);
  bodyPivot.add(leftArmPivot, rightArmPivot);

  // 9. Cinematic Sculpted Head (Jaw/Cheekbones, Nose, Ears, Brows, Wet Cornea Eyes, Layered Hair, Woven Straw Hat)
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.24;
  bodyPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.16, 14), skinMat);
  neck.position.y = -0.17;
  neck.castShadow = true;
  headPivot.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.262, 32, 24), skinMat);
  cranium.scale.set(1.0, 1.04, 0.98);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headPivot.add(cranium);

  // Subtle warm cheeks & rounded jaw contour
  [-0.13, 0.13].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), blushMat);
    cheek.scale.set(1.1, 0.75, 0.55);
    cheek.position.set(cx, -0.055, 0.215);
    headPivot.add(cheek);
  });

  // Sculpted nose bridge + tip
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.048, 6, 10), skinMat);
  noseBridge.position.set(0, 0.01, 0.258);
  noseBridge.rotation.x = -0.28;
  noseBridge.castShadow = true;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), skinMat);
  noseTip.position.set(0, -0.022, 0.275);
  noseTip.castShadow = true;
  headPivot.add(noseBridge, noseTip);

  // Soft mouth expression line
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 6, 14, Math.PI * 0.65), scarfMat);
  mouth.position.set(0, -0.092, 0.238);
  mouth.rotation.set(0.18, 0, Math.PI + Math.PI * 0.175);
  headPivot.add(mouth);

  // Sculpted Ears with inner recess
  [-0.258, 0.258].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), skinMat);
    ear.scale.set(0.48, 1.05, 0.78);
    ear.position.set(ex, -0.008, -0.02);
    ear.castShadow = true;
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), blushMat);
    earInner.scale.set(0.45, 0.9, 0.65);
    earInner.position.set(ex * 1.02, -0.008, -0.015);
    headPivot.add(ear, earInner);
  });

  // Expressive Brows
  [-0.092, 0.092].forEach((bx) => {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.064, 6, 8), hairMat);
    brow.rotation.z = Math.PI / 2 + (bx < 0 ? 0.1 : -0.1);
    brow.position.set(bx, 0.106, 0.242);
    brow.castShadow = true;
    headPivot.add(brow);
  });

  // Layered Realistic Eyes (sclera, textured brown-hazel iris, pupil, glossy cornea shell)
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8f3eb,
    roughness: 0.14,
    clearcoat: 0.85,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c3e2e,
    map: tex.eyeIrisColor,
    normalMap: tex.eyeIrisNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.22,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x110c16, roughness: 0.1 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.24,
  });

  const scleraGeo = new THREE.SphereGeometry(0.05, 14, 12);
  const irisGeo = new THREE.SphereGeometry(0.034, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.022, 12, 10);
  const corneaGeo = new THREE.SphereGeometry(0.053, 14, 12);

  const lSclera = new THREE.Mesh(scleraGeo, scleraMat);
  lSclera.position.set(-0.092, 0.032, 0.228);
  const rSclera = new THREE.Mesh(scleraGeo, scleraMat);
  rSclera.position.set(0.092, 0.032, 0.228);

  const lIris = new THREE.Mesh(irisGeo, irisMat);
  lIris.position.set(-0.092, 0.032, 0.252);
  const rIris = new THREE.Mesh(irisGeo, irisMat);
  rIris.position.set(0.092, 0.032, 0.252);

  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(-0.092, 0.032, 0.268);
  const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);
  rightPupil.position.set(0.092, 0.032, 0.268);

  const lCornea = new THREE.Mesh(corneaGeo, corneaMat);
  lCornea.position.set(-0.092, 0.032, 0.232);
  const rCornea = new THREE.Mesh(corneaGeo, corneaMat);
  rCornea.position.set(0.092, 0.032, 0.232);

  headPivot.add(lSclera, rSclera, lIris, rIris, leftPupil, rightPupil, lCornea, rCornea);

  // Layered Hair Fringe & Nape Locks
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.rotation.x = -0.22;
  hairCap.position.set(0, 0.02, -0.02);
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  for (let i = -3; i <= 3; i++) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.145, 7), hairMat);
    bang.position.set(i * 0.056, 0.135 - Math.abs(i) * 0.012, 0.225 - Math.abs(i) * 0.022);
    bang.rotation.set(0.45, 0, -i * 0.14 + Math.PI);
    bang.castShadow = true;
    headPivot.add(bang);
  }
  [-0.238, 0.238].forEach((sx) => {
    const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.08, 6, 8), hairMat);
    sideburn.position.set(sx, 0.02, 0.065);
    sideburn.rotation.z = sx < 0 ? 0.15 : -0.15;
    sideburn.castShadow = true;
    headPivot.add(sideburn);
  });

  // Woven LatheGeometry Straw Hat with Indented Crown, Braided Ribbon & Dried Lavender Sprig
  const hatProfile = [
    new THREE.Vector2(0.0, 0.345),
    new THREE.Vector2(0.12, 0.33),
    new THREE.Vector2(0.205, 0.365),
    new THREE.Vector2(0.245, 0.34),
    new THREE.Vector2(0.27, 0.215),
    new THREE.Vector2(0.48, 0.185),
    new THREE.Vector2(0.515, 0.198),
    new THREE.Vector2(0.505, 0.178),
    new THREE.Vector2(0.255, 0.195),
  ];
  const hatGeo = new THREE.LatheGeometry(hatProfile, 36);
  hatGeo.computeTangents();
  const hatMesh = new THREE.Mesh(hatGeo, hatMat);
  hatMesh.position.y = 0.015;
  hatMesh.rotation.x = -0.06;
  hatMesh.castShadow = true;
  hatMesh.receiveShadow = true;

  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.268, 0.273, 0.048, 28), scarfMat);
  ribbon.position.set(0, 0.242, -0.014);
  ribbon.rotation.x = -0.06;
  ribbon.castShadow = true;

  // Tucked dried lavender sprig on hatband side
  const sprigStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.14, 6), bootTrimMat);
  sprigStem.position.set(-0.275, 0.265, 0.02);
  sprigStem.rotation.z = 0.42;
  const sprigBud = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x9f82bf, roughness: 0.72 })
  );
  sprigBud.scale.set(0.8, 1.5, 0.8);
  sprigBud.position.set(-0.305, 0.325, 0.02);
  headPivot.add(hatMesh, ribbon, sprigStem, sprigBud);

  return {
    group,
    bodyPivot,
    headPivot,
    leftPupil,
    rightPupil,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    scarfTailPivot,
    lanternPivot,
    sweaterMesh,
  };
}

export interface MilaRig {
  group: THREE.Group;
  headPivot: THREE.Group;
  maskGroup: THREE.Group;
  smileMesh: THREE.Mesh;
  innerSmileMesh: THREE.Mesh;
  stringTie: THREE.Mesh;
  stringKnot: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  armGroup: THREE.Group;
  eyeGlowMat: THREE.MeshBasicMaterial;
}

/**
 * Mila Overhaul — Gingham dress + ruffled lace apron, porcelain clearcoat mask with craquelure normal map,
 * recessed luminous eyes, brass watering arm, and Day 11+ rear string knot.
 */
export function createMilaModel(tex: ProceduralTextureSet): MilaRig {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.74);

  const dressMat = new THREE.MeshPhysicalMaterial({
    color: 0xdba0b3,
    roughness: 0.85,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    sheen: 0.55,
    sheenColor: new THREE.Color(0xffd6e4),
  });
  const apronMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4ebe1,
    roughness: 0.88,
    sheen: 0.35,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x4f3328,
    roughness: 0.68,
    sheen: 0.3,
  });
  const maskMat = new THREE.MeshPhysicalMaterial({
    color: 0xfaf0e6,
    normalMap: tex.porcelainNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.24,
    roughnessMap: tex.metalScratchRoughness,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
  });

  // Skirt, sash belt, torso & ruffled apron
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.78, 22), dressMat);
  skirt.position.y = 0.4;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.36, 16), dressMat);
  bodice.position.y = 0.84;
  bodice.castShadow = true;
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.37, 0.58, 16, 1, false, -0.75, 1.5),
    apronMat
  );
  apron.position.set(0, 0.42, 0.045);
  apron.castShadow = true;
  group.add(skirt, bodice, apron);

  // Mila watering arm (animated in Day 12 without raising head)
  const armGroup = new THREE.Group();
  armGroup.position.set(0.24, 0.88, 0.06);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 6, 10), dressMat);
  arm.position.set(0.05, -0.14, 0.08);
  arm.rotation.x = -0.65;
  arm.castShadow = true;
  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.18, 12),
    new THREE.MeshPhysicalMaterial({
      color: 0x7b9888,
      metalness: 0.7,
      roughness: 0.35,
      roughnessMap: tex.metalScratchRoughness,
    })
  );
  can.position.set(0.06, -0.24, 0.25);
  can.castShadow = true;
  armGroup.add(arm, can);
  group.add(armGroup);

  const headPivot = new THREE.Group();
  headPivot.position.y = 1.15;
  group.add(headPivot);

  const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.265, 22, 18), hairMat);
  headBase.castShadow = true;
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), hairMat);
  bun.position.set(0, 0.12, -0.25);
  bun.castShadow = true;
  headPivot.add(headBase, bun);

  // Eerie deep-gold glow disc behind eyes (subtle bloom, never white)
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xd99640,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), eyeGlowMat);
  glowDisc.position.set(0, 0.03, 0.245);
  headPivot.add(glowDisc);

  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x120b1a, roughness: 0.1 });
  const leftPupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), pupilMat);
  leftPupil.position.set(-0.085, 0.04, 0.255);
  const rightPupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), pupilMat);
  rightPupil.position.set(0.085, 0.04, 0.255);
  headPivot.add(leftPupil, rightPupil);

  // Second smile drawn in red marker underneath the porcelain mask (Day 21 Ending B)
  const innerSmileMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.112, 0.015, 8, 20, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xc22b3e })
  );
  innerSmileMesh.rotation.z = Math.PI;
  innerSmileMesh.position.set(0, -0.04, 0.258);
  headPivot.add(innerSmileMesh);

  // Porcelain mask plate & wide painted smile (1:1.8 ratio)
  const maskGroup = new THREE.Group();
  const maskPlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.268, 22, 16, -Math.PI * 0.38, Math.PI * 0.76, 0.4, 2.2),
    maskMat
  );
  maskPlate.rotation.y = Math.PI * 0.5;
  maskPlate.position.z = 0.022;
  maskPlate.castShadow = true;
  maskGroup.add(maskPlate);

  const smileMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.108, 0.017, 10, 20, Math.PI),
    new THREE.MeshPhysicalMaterial({ color: 0xb03048, roughness: 0.35, clearcoat: 0.6 })
  );
  smileMesh.rotation.z = Math.PI;
  smileMesh.position.set(0, -0.042, 0.278);
  maskGroup.add(smileMesh);

  // String tie & rear knot (revealed Day 11+)
  const stringMat = new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.9 });
  const stringTie = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.011, 8, 28), stringMat);
  stringTie.rotation.x = Math.PI / 2;
  stringTie.position.y = 0.02;
  stringTie.visible = false;
  const stringKnot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), stringMat);
  stringKnot.position.set(0, 0.02, -0.275);
  stringKnot.visible = false;
  maskGroup.add(stringTie, stringKnot);

  headPivot.add(maskGroup);

  return { group, headPivot, maskGroup, smileMesh, innerSmileMesh, stringTie, stringKnot, leftPupil, rightPupil, armGroup, eyeGlowMat };
}

export interface PukhlyaRig {
  group: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
}

export function createPukhlyaModel(tex: ProceduralTextureSet): PukhlyaRig {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.78);

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0xb08b5c,
    roughness: 0.85,
    normalMap: tex.woolNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    sheen: 0.35,
  });
  const gloveMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8ded0,
    roughness: 0.76,
    normalMap: tex.woolNormal,
    sheen: 0.4,
  });
  const beardMat = new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.92 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xd0b074, roughness: 0.82 });
  const veilMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2ede4,
    transparent: true,
    opacity: 0.44,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.37, 0.92, 18), coatMat);
  coat.position.y = 0.46;
  coat.castShadow = true;
  coat.receiveShadow = true;
  group.add(coat);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.33, 0.08, 18),
    new THREE.MeshStandardMaterial({ color: 0x453022, roughness: 0.65 })
  );
  belt.position.y = 0.52;
  group.add(belt);

  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.31, 0.84, 0.04);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 10), coatMat);
    sleeve.position.set(side * 0.04, -0.17, 0.05);
    sleeve.rotation.z = -side * 0.14;
    sleeve.castShadow = true;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), gloveMat);
    glove.position.set(side * 0.06, -0.35, 0.08);
    glove.castShadow = true;
    pivot.add(sleeve, glove);
    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);
  group.add(leftArmPivot, rightArmPivot);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xebccb6, roughness: 0.62, sheen: 0.3 })
  );
  head.position.y = 1.08;
  head.castShadow = true;
  group.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 12), beardMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.9, 0.16);
  beard.castShadow = true;
  group.add(beard);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.45, 0.045, 22), hatMat);
  hatBrim.position.y = 1.24;
  hatBrim.castShadow = true;
  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 18), hatMat);
  hatCrown.position.y = 1.34;
  hatCrown.castShadow = true;
  const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.33, 0.36, 18, 1, true), veilMat);
  veil.position.y = 1.05;
  group.add(hatBrim, hatCrown, veil);

  // Brass bee smoker with spout & leather bellows
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc29542,
    metalness: 0.9,
    roughness: 0.28,
    roughnessMap: tex.metalScratchRoughness,
    anisotropy: 0.7,
  });
  const smoker = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 12), brassMat);
  smoker.position.set(0.39, 0.56, 0.18);
  smoker.castShadow = true;
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 10), brassMat);
  spout.position.set(0.39, 0.73, 0.2);
  spout.rotation.x = 0.35;
  group.add(smoker, spout);

  return { group, leftArmPivot, rightArmPivot };
}

export function createChickenModel(index: number, tex: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 0.34);

  const isSixth = index === 5;
  const isSeventh = index === 6;
  const bodyColor = isSeventh ? 0xece3d8 : isSixth ? 0xd5ceca : 0xfaf3e8;

  const featherMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.84,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xffffff),
  });
  const combMat = new THREE.MeshStandardMaterial({ color: isSeventh ? 0x8a1e30 : 0xd44646, roughness: 0.48 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xe2a234, roughness: 0.38 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), featherMat);
  body.scale.set(0.95, 0.85, 1.2);
  body.position.y = 0.24;
  body.castShadow = true;

  // Wings for silhouette depth
  [-0.19, 0.19].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), featherMat);
    wing.scale.set(0.45, 0.85, 1.25);
    wing.position.set(wx, 0.24, -0.02);
    wing.castShadow = true;
    group.add(wing);
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), featherMat);
  head.position.set(0, 0.42, 0.16);
  head.castShadow = true;

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 8), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.41, 0.29);

  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.1), combMat);
  comb.position.set(0, 0.54, 0.16);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 8), featherMat);
  tail.rotation.x = -Math.PI / 3;
  tail.position.set(0, 0.34, -0.22);
  tail.castShadow = true;

  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x100b14, roughness: 0.1, clearcoat: 0.9 });
  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
  lEye.position.set(-0.075, 0.44, 0.23);
  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
  rEye.position.set(0.075, 0.44, 0.23);

  group.add(body, head, beak, comb, tail, lEye, rEye);
  return group;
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
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xdfd0b6, roughness: 0.86 });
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
    roughness: 0.72,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xe6b668,
    emissive: 0xb8661c,
    emissiveIntensity: 0.16,
    roughness: 0.24,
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
    group.add(winFrame, win);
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
      color: 0xe6a852,
      emissive: 0xc26c1d,
      emissiveIntensity: 0.18,
      roughness: 0.18,
      clearcoat: 0.9,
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
      emissiveIntensity: 0.14,
      roughness: 0.34,
      clearcoat: 0.65,
      transmission: isSoftwareGl ? 0 : 0.18,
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
      emissiveIntensity: 0.18,
      roughness: 0.16,
      clearcoat: 1.0,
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
      color: 0xe8b05a,
      emissive: 0xc26e1d,
      emissiveIntensity: 0.16,
      roughness: 0.18,
      clearcoat: 1.0,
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
    color: 0xf4cf84,
    emissive: 0xd9922b,
    emissiveIntensity: 0.22,
    roughness: 0.15,
    clearcoat: 1.0,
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
    color: 0xd9738c,
    emissive: 0x3b0f1b,
    emissiveIntensity: 0.14,
    roughness: 0.35,
    clearcoat: 0.3,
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
