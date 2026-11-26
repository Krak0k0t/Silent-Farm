import * as THREE from 'three';

export interface ProceduralTextureSet {
  grassColor: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  soilColor: THREE.CanvasTexture;
  soilNormal: THREE.CanvasTexture;
  soilRoughness: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  woolColor: THREE.CanvasTexture;
  woolNormal: THREE.CanvasTexture;
  metalScratchRoughness: THREE.CanvasTexture;
  porcelainNormal: THREE.CanvasTexture;
  eyeIrisColor: THREE.CanvasTexture;
  eyeIrisNormal: THREE.CanvasTexture;
  scleraVeinColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  denimColor: THREE.CanvasTexture;
  denimNormal: THREE.CanvasTexture;
  strawColor: THREE.CanvasTexture;
  strawNormal: THREE.CanvasTexture;
  leatherColor: THREE.CanvasTexture;
  leatherNormal: THREE.CanvasTexture;
  skinColor: THREE.CanvasTexture;
  skinNormal: THREE.CanvasTexture;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat = 1,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB normal map texture.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength = 2.4,
  repeat = 1,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const [outCan, outCtx] = makeCanvas(w);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz) || 1;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return finalizeTexture(outCan, false, repeat, maxAnisotropy);
}

// Deterministic pseudo-random helper so textures never flicker
function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const rand = prng(41201);

  // 1. Grass color + bump
  const [gCan, gCtx] = makeCanvas(256);
  gCtx.fillStyle = '#4e7442';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    gCtx.fillStyle = i % 3 === 0 ? '#5a834c' : i % 3 === 1 ? '#3f6134' : '#658f55';
    gCtx.fillRect(x, y, 2, 5);
  }

  const [gbCan, gbCtx] = makeCanvas(256);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 90 + Math.floor(rand() * 80);
    gbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gbCtx.fillRect(rand() * 256, rand() * 256, 3, 4);
  }

  // 2. Soil color, height -> normal, roughness (clods & moisture)
  const [sCan, sCtx] = makeCanvas(256);
  sCtx.fillStyle = '#53382c';
  sCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    sCtx.fillStyle = 'rgba(32, 19, 14, 0.42)';
    sCtx.fillRect(0, y, 256, 8);
  }
  for (let i = 0; i < 1400; i++) {
    sCtx.fillStyle = i % 2 === 0 ? '#3f2920' : '#654638';
    sCtx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }

  const [shCan, shCtx] = makeCanvas(256);
  shCtx.fillStyle = '#808080';
  shCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    shCtx.fillStyle = '#404040';
    shCtx.fillRect(0, y, 256, 7);
    shCtx.fillStyle = '#b4b4b4';
    shCtx.fillRect(0, y + 8, 256, 5);
  }
  for (let i = 0; i < 1100; i++) {
    const v = 70 + Math.floor(rand() * 115);
    shCtx.fillStyle = `rgb(${v},${v},${v})`;
    shCtx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }

  const [srCan, srCtx] = makeCanvas(256);
  srCtx.fillStyle = '#d6d6d6';
  srCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    const v = 165 + Math.floor(rand() * 80);
    srCtx.fillStyle = `rgb(${v},${v},${v})`;
    srCtx.fillRect(rand() * 256, rand() * 256, 4, 4);
  }

  // 3. Wood planks color, normal, and micro-scratch roughness
  const [wCan, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#9b704b';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wCtx.fillStyle = '#5e4028';
    wCtx.fillRect(0, y, 256, 2);
    for (let g = 0; g < 22; g++) {
      wCtx.fillStyle = 'rgba(78, 50, 30, 0.28)';
      wCtx.fillRect(0, y + 3 + rand() * 25, 256, 1.5);
    }
  }
  // Micro-scratches across wood grain
  for (let s = 0; s < 48; s++) {
    wCtx.strokeStyle = 'rgba(215, 185, 145, 0.16)';
    wCtx.lineWidth = 1;
    wCtx.beginPath();
    const sx = rand() * 256;
    const sy = rand() * 256;
    wCtx.moveTo(sx, sy);
    wCtx.lineTo(sx + (rand() - 0.5) * 44, sy + (rand() - 0.5) * 14);
    wCtx.stroke();
  }

  const [whCan, whCtx] = makeCanvas(256);
  whCtx.fillStyle = '#929292';
  whCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    whCtx.fillStyle = '#252525';
    whCtx.fillRect(0, y, 256, 3);
    for (let g = 0; g < 20; g++) {
      const v = 115 + Math.floor(rand() * 55);
      whCtx.fillStyle = `rgb(${v},${v},${v})`;
      whCtx.fillRect(0, y + 4 + rand() * 24, 256, 1.5);
    }
  }

  const [wrCan, wrCtx] = makeCanvas(256);
  wrCtx.fillStyle = '#c8c8c8';
  wrCtx.fillRect(0, 0, 256, 256);
  for (let s = 0; s < 90; s++) {
    const v = 90 + Math.floor(rand() * 140);
    wrCtx.strokeStyle = `rgb(${v},${v},${v})`;
    wrCtx.beginPath();
    const sx = rand() * 256;
    const sy = rand() * 256;
    wrCtx.moveTo(sx, sy);
    wrCtx.lineTo(sx + (rand() - 0.5) * 52, sy + (rand() - 0.5) * 20);
    wrCtx.stroke();
  }

  // 4. Cobblestone path + normal
  const [stCan, stCtx] = makeCanvas(256);
  const [sthCan, sthCtx] = makeCanvas(256);
  stCtx.fillStyle = '#68625f';
  stCtx.fillRect(0, 0, 256, 256);
  sthCtx.fillStyle = '#383838';
  sthCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const x = (i % 8) * 32 + ((Math.floor(i / 8) % 2) * 14);
    const y = Math.floor(i / 8) * 32;
    const shade = 122 + Math.floor(rand() * 34);
    stCtx.fillStyle = `rgb(${shade},${shade - 4},${shade - 8})`;
    stCtx.beginPath();
    stCtx.roundRect(x + 2, y + 2, 26, 26, 6);
    stCtx.fill();

    sthCtx.fillStyle = '#c2c2c2';
    sthCtx.beginPath();
    sthCtx.roundRect(x + 3, y + 3, 24, 24, 5);
    sthCtx.fill();
  }

  // 5. Wool texture + knitted chevron normal
  const [woCan, woCtx] = makeCanvas(128);
  const [wohCan, wohCtx] = makeCanvas(128);
  woCtx.fillStyle = '#eabcc5';
  woCtx.fillRect(0, 0, 128, 128);
  wohCtx.fillStyle = '#707070';
  wohCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      woCtx.strokeStyle = 'rgba(155, 88, 108, 0.4)';
      woCtx.lineWidth = 1.4;
      woCtx.beginPath();
      woCtx.moveTo(x, y + 5);
      woCtx.lineTo(x + 4, y + 1);
      woCtx.lineTo(x + 8, y + 5);
      woCtx.stroke();

      wohCtx.strokeStyle = '#dcdcdc';
      wohCtx.lineWidth = 2;
      wohCtx.beginPath();
      wohCtx.moveTo(x, y + 5);
      wohCtx.lineTo(x + 4, y + 1);
      wohCtx.lineTo(x + 8, y + 5);
      wohCtx.stroke();
    }
  }

  // 6. Brushed metal / leather micro-scratches roughness map
  const [msCan, msCtx] = makeCanvas(256);
  msCtx.fillStyle = '#606060';
  msCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 320; i++) {
    const v = 35 + Math.floor(rand() * 165);
    msCtx.strokeStyle = `rgba(${v},${v},${v},0.45)`;
    msCtx.lineWidth = 0.8 + rand() * 0.9;
    msCtx.beginPath();
    const x = rand() * 256;
    const y = rand() * 256;
    const ang = rand() * Math.PI * 2;
    const len = 8 + rand() * 34;
    msCtx.moveTo(x, y);
    msCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    msCtx.stroke();
  }

  // 7. Porcelain mask craze & hairline cracks height -> normal
  const [pcCan, pcCtx] = makeCanvas(256);
  pcCtx.fillStyle = '#b0b0b0';
  pcCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 34; i++) {
    pcCtx.strokeStyle = i < 8 ? '#5a5a5a' : '#969696';
    pcCtx.lineWidth = i < 8 ? 1.4 : 0.7;
    pcCtx.beginPath();
    let cx = rand() * 256;
    let cy = rand() * 256;
    pcCtx.moveTo(cx, cy);
    for (let seg = 0; seg < 4; seg++) {
      cx += (rand() - 0.5) * 42;
      cy += (rand() - 0.5) * 42;
      pcCtx.lineTo(cx, cy);
    }
    pcCtx.stroke();
  }

  // 8. Giant Eye Radial Fibrous Iris Color & Normal + Sclera Capillary Texture
  const [irCan, irCtx] = makeCanvas(256);
  const [irhCan, irhCtx] = makeCanvas(256);
  const gradIris = irCtx.createRadialGradient(128, 128, 18, 128, 128, 124);
  gradIris.addColorStop(0, '#3a141c');
  gradIris.addColorStop(0.35, '#8f303e');
  gradIris.addColorStop(0.78, '#b8564c');
  gradIris.addColorStop(1, '#3b1c22');
  irCtx.fillStyle = gradIris;
  irCtx.fillRect(0, 0, 256, 256);
  irhCtx.fillStyle = '#808080';
  irhCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2 + rand() * 0.03;
    const r0 = 24 + rand() * 14;
    const r1 = 105 + rand() * 18;
    irCtx.strokeStyle = i % 2 === 0 ? 'rgba(235, 165, 130, 0.34)' : 'rgba(42, 12, 20, 0.45)';
    irCtx.lineWidth = 1.2;
    irCtx.beginPath();
    irCtx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    irCtx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    irCtx.stroke();

    const hv = 85 + Math.floor(rand() * 110);
    irhCtx.strokeStyle = `rgb(${hv},${hv},${hv})`;
    irhCtx.lineWidth = 1.5;
    irhCtx.beginPath();
    irhCtx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    irhCtx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    irhCtx.stroke();
  }

  const [scCan, scCtx] = makeCanvas(256);
  scCtx.fillStyle = '#efe5d6';
  scCtx.fillRect(0, 0, 256, 256);
  for (let v = 0; v < 28; v++) {
    scCtx.strokeStyle = 'rgba(155, 58, 68, 0.28)';
    scCtx.lineWidth = 1;
    let vx = rand() > 0.5 ? 0 : 256;
    let vy = rand() * 256;
    scCtx.beginPath();
    scCtx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (vx < 128 ? 1 : -1) * (12 + rand() * 18);
      vy += (rand() - 0.5) * 26;
      scCtx.lineTo(vx, vy);
    }
    scCtx.stroke();
  }

  // 9. Soft radial contact shadow disc
  const [csCan, csCtx] = makeCanvas(128);
  const grad = csCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 10, 22, 0.65)');
  grad.addColorStop(0.6, 'rgba(12, 10, 22, 0.28)');
  grad.addColorStop(1, 'rgba(12, 10, 22, 0.0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);

  // 10. Indigo Denim Twill (diagonal weave + subtle seam fading)
  const [dnCan, dnCtx] = makeCanvas(256);
  const [dnhCan, dnhCtx] = makeCanvas(256);
  dnCtx.fillStyle = '#3f5777';
  dnCtx.fillRect(0, 0, 256, 256);
  dnhCtx.fillStyle = '#808080';
  dnhCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const diag = ((x + y) % 6) < 3;
      dnCtx.fillStyle = diag ? 'rgba(92, 124, 166, 0.34)' : 'rgba(28, 40, 58, 0.32)';
      dnCtx.fillRect(x, y, 2, 2);
      const hv = diag ? 155 : 102;
      dnhCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      dnhCtx.fillRect(x, y, 2, 2);
    }
  }
  for (let s = 0; s < 32; s++) {
    dnCtx.fillStyle = 'rgba(210, 224, 242, 0.08)';
    dnCtx.fillRect(rand() * 256, rand() * 256, 18 + rand() * 30, 4);
  }

  // 11. Woven Straw Hat Braid (concentric & basket-weave fiber strips)
  const [stwCan, stwCtx] = makeCanvas(256);
  const [stwhCan, stwhCtx] = makeCanvas(256);
  stwCtx.fillStyle = '#c89b5a';
  stwCtx.fillRect(0, 0, 256, 256);
  stwhCtx.fillStyle = '#7a7a7a';
  stwhCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    for (let x = 0; x < 256; x += 14) {
      const ox = (Math.floor(y / 10) % 2) * 7;
      const tone = 185 + Math.floor(rand() * 38);
      stwCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.78)}, ${Math.floor(tone * 0.46)})`;
      stwCtx.fillRect((x + ox) % 256, y + 1, 11, 7);
      stwCtx.strokeStyle = 'rgba(92, 62, 28, 0.35)';
      stwCtx.strokeRect((x + ox) % 256, y + 1, 11, 7);

      stwhCtx.fillStyle = '#d4d4d4';
      stwhCtx.fillRect((x + ox) % 256, y + 1, 10, 6);
      stwhCtx.fillStyle = '#4a4a4a';
      stwhCtx.fillRect((x + ox) % 256, y + 8, 12, 2);
    }
  }

  // 12. Aged Saddle Leather (grain pores + subtle scuff creases + warm wear)
  const [lthCan, lthCtx] = makeCanvas(256);
  const [lthhCan, lthhCtx] = makeCanvas(256);
  lthCtx.fillStyle = '#472c20';
  lthCtx.fillRect(0, 0, 256, 256);
  lthhCtx.fillStyle = '#888888';
  lthhCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const px = rand() * 256;
    const py = rand() * 256;
    const r = 1 + rand() * 2.4;
    lthCtx.fillStyle = i % 2 === 0 ? 'rgba(92, 58, 40, 0.36)' : 'rgba(28, 16, 11, 0.32)';
    lthCtx.beginPath();
    lthCtx.arc(px, py, r, 0, Math.PI * 2);
    lthCtx.fill();

    const lv = 98 + Math.floor(rand() * 58);
    lthhCtx.fillStyle = `rgb(${lv},${lv},${lv})`;
    lthhCtx.fillRect(px, py, 2.2, 2.2);
  }
  for (let sc = 0; sc < 42; sc++) {
    lthCtx.strokeStyle = 'rgba(130, 86, 58, 0.25)';
    lthCtx.lineWidth = 1.1;
    lthCtx.beginPath();
    const sx = rand() * 256;
    const sy = rand() * 256;
    lthCtx.moveTo(sx, sy);
    lthCtx.lineTo(sx + (rand() - 0.5) * 40, sy + (rand() - 0.5) * 24);
    lthCtx.stroke();

    lthhCtx.strokeStyle = '#525252';
    lthhCtx.beginPath();
    lthhCtx.moveTo(sx, sy);
    lthhCtx.lineTo(sx + (rand() - 0.5) * 40, sy + (rand() - 0.5) * 24);
    lthhCtx.stroke();
  }

  // 13. Realistic Warm Skin (subtle pores, freckles, natural undertone gradient)
  const [skCan, skCtx] = makeCanvas(256);
  const [skhCan, skhCtx] = makeCanvas(256);
  skCtx.fillStyle = '#eecab2';
  skCtx.fillRect(0, 0, 256, 256);
  skhCtx.fillStyle = '#828282';
  skhCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const sx = rand() * 256;
    const sy = rand() * 256;
    skCtx.fillStyle = i % 5 === 0 ? 'rgba(214, 146, 118, 0.24)' : 'rgba(246, 214, 194, 0.22)';
    skCtx.fillRect(sx, sy, 2, 2);
    const sv = 122 + Math.floor(rand() * 18);
    skhCtx.fillStyle = `rgb(${sv},${sv},${sv})`;
    skhCtx.fillRect(sx, sy, 2, 2);
  }

  return {
    grassColor: finalizeTexture(gCan, true, 18, maxAnisotropy),
    grassBump: finalizeTexture(gbCan, false, 18, maxAnisotropy),
    soilColor: finalizeTexture(sCan, true, 2, maxAnisotropy),
    soilNormal: heightCanvasToNormalTexture(shCan, 2.2, 2, maxAnisotropy),
    soilRoughness: finalizeTexture(srCan, false, 2, maxAnisotropy),
    woodColor: finalizeTexture(wCan, true, 2, maxAnisotropy),
    woodNormal: heightCanvasToNormalTexture(whCan, 2.5, 2, maxAnisotropy),
    woodRoughness: finalizeTexture(wrCan, false, 2, maxAnisotropy),
    stoneColor: finalizeTexture(stCan, true, 4, maxAnisotropy),
    stoneNormal: heightCanvasToNormalTexture(sthCan, 2.6, 4, maxAnisotropy),
    woolColor: finalizeTexture(woCan, true, 3, maxAnisotropy),
    woolNormal: heightCanvasToNormalTexture(wohCan, 2.0, 3, maxAnisotropy),
    metalScratchRoughness: finalizeTexture(msCan, false, 1, maxAnisotropy),
    porcelainNormal: heightCanvasToNormalTexture(pcCan, 1.4, 1, maxAnisotropy),
    eyeIrisColor: finalizeTexture(irCan, true, 1, maxAnisotropy),
    eyeIrisNormal: heightCanvasToNormalTexture(irhCan, 2.4, 1, maxAnisotropy),
    scleraVeinColor: finalizeTexture(scCan, true, 1, maxAnisotropy),
    contactShadow: finalizeTexture(csCan, true, 1, 1),
    denimColor: finalizeTexture(dnCan, true, 2.5, maxAnisotropy),
    denimNormal: heightCanvasToNormalTexture(dnhCan, 1.8, 2.5, maxAnisotropy),
    strawColor: finalizeTexture(stwCan, true, 3.2, maxAnisotropy),
    strawNormal: heightCanvasToNormalTexture(stwhCan, 2.4, 3.2, maxAnisotropy),
    leatherColor: finalizeTexture(lthCan, true, 1.6, maxAnisotropy),
    leatherNormal: heightCanvasToNormalTexture(lthhCan, 2.1, 1.6, maxAnisotropy),
    skinColor: finalizeTexture(skCan, true, 1, maxAnisotropy),
    skinNormal: heightCanvasToNormalTexture(skhCan, 0.85, 1, maxAnisotropy),
  };
}
