import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import {
  computeCursorMoveDirection,
  computeDread,
  computeShadowConfig,
} from '../game/gameLogic';
import {
  GameScreenState,
  GameSimulationState,
  GraphicsQuality,
  InteractionTargetKind,
  KeyBindings,
} from '../game/types';
import { audioEngine } from '../audio/AudioEngine';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BusRig,
  createBioluminescentMarker,
  createBusStopGroup,
  createChickenModel,
  createFarmhouseGroup,
  createFarmPlotGroup,
  createGarrModel,
  createGreenhouseGroup,
  createMeadowBusGroup,
  createMilaModel,
  createPondGroup,
  createPukhlyaModel,
  FarmhouseRig,
  GarrRig,
  GreenhouseRig,
  MilaRig,
  PlotRig,
  PondRig,
  PukhlyaRig,
} from './models';

// Scratch objects outside render loop (Zero-GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _cursorTarget = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

const DreadPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDread: { value: 0 },
    uGlitch: { value: 0 },
    uDesaturate: { value: 0 },
    uWarmWave: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDread;
    uniform float uGlitch;
    uniform float uDesaturate;
    uniform float uWarmWave;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      if (uGlitch > 0.01) {
        float band = step(0.84, fract(sin(floor(uv.y * 42.0) * 91.7 + uTime * 37.0) * 43758.5));
        uv.x += band * sin(uTime * 110.0) * 0.018 * uGlitch;
      }
      vec4 col = texture2D(tDiffuse, uv);
      if (uDesaturate > 0.001) {
        float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
        col.rgb = mix(col.rgb, vec3(lum), uDesaturate * 0.25);
      }
      if (uWarmWave > 0.001) {
        col.rgb = mix(col.rgb, vec3(0.96, 0.62, 0.28), uWarmWave * 0.10);
      }
      // Subtle twilight vignette at rising dread
      float dist = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.42, 0.94, dist) * (0.18 + uDread * 0.36);
      col.rgb = mix(col.rgb, vec3(0.06, 0.04, 0.10), vig);
      gl_FragColor = col;
    }
  `,
};

export interface SceneCallbacks {
  onInteract: (kind: InteractionTargetKind, targetId?: number) => void;
  onHoverChange: (label: string | null) => void;
  onPlayerNearChickensFast?: () => void;
  onDay12EyePhase?: (phase: 'rising' | 'ready_to_wave' | 'stepped_back' | 'timed_out') => void;
}

export interface SceneExternalBridge {
  setGameState: (sim: GameSimulationState, screen: GameScreenState) => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setKeyBindings: (bindings: KeyBindings) => void;
  recenterCamera: () => void;
  triggerJump: () => void;
  triggerSoilEyePeek: (plotId: number) => void;
  triggerScreenShake: (amount: number) => void;
  triggerDay12WaveAnim: () => void;
  triggerDay12StepBackAnim: () => void;
  setVirtualMove: (x: number, z: number) => void;
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function mountSilentFarmScene(
  container: HTMLElement,
  initialSim: GameSimulationState,
  initialScreen: GameScreenState,
  initialQuality: GraphicsQuality,
  initialBindings: KeyBindings,
  callbacksRef: { current: SceneCallbacks }
): SceneExternalBridge {
  const isSoftwareGl = detectSoftwareWebGL();
  let graphicsQuality: GraphicsQuality = initialQuality;
  let simState: GameSimulationState = initialSim;
  let screenState: GameScreenState = initialScreen;
  let keyBindings: KeyBindings = initialBindings;

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = !isSoftwareGl && (graphicsQuality === 'high' || graphicsQuality === 'ultra');
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0xb8d4e3);
  scene.background = skyColor.clone();
  scene.fog = new THREE.FogExp2(0xb8d4e3, 0.015);

  // Studio environment reflections (RoomEnvironment PMREM)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    46,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.1,
    180
  );
  if (initialScreen === 'title') {
    camera.position.set(1.75, 2.32, 5.45);
  } else {
    camera.position.set(0, 8.5, 13.5);
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  if (initialScreen === 'title') {
    controls.target.set(-0.85, 0.96, 1.85);
    controls.update();
  }
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.07;
  controls.minDistance = 6;
  controls.maxDistance = 26;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.PAN,
    RIGHT: null as unknown as THREE.MOUSE,
  };

  // Textures with normal maps & micro-scratch maps
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex: ProceduralTextureSet = createProceduralTextures(maxAniso);

  // Warm/Cool Lighting Rig (<= 3 shadow-capable lights, max 1 shadow caster)
  const hemiLight = new THREE.HemisphereLight(0xb2d2f0, 0x3b3228, 0.56);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.34);
  keyLight.position.set(16, 22, 12);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -22;
  keyLight.shadow.camera.right = 22;
  keyLight.shadow.camera.top = 22;
  keyLight.shadow.camera.bottom = -22;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 65;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0x7c9ad9, 0.52);
  rimLight.position.set(-14, 12, -16);
  scene.add(rimLight);

  const playerLantern = new THREE.PointLight(0xffc675, 0.72, 12, 2);
  playerLantern.position.set(0, 2.2, 0);
  scene.add(playerLantern);

  const porchLight = new THREE.PointLight(0xf5a94c, 1.15, 13, 2);
  porchLight.position.set(0, 3.1, -3.2);
  scene.add(porchLight);

  // Subtle God Rays light cones (High/Ultra only, non-glowing)
  const godRaysGroup = new THREE.Group();
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xf7d8a3,
    transparent: true,
    opacity: 0.045,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4.0, 18, 14, 1, true), rayMat);
    cone.position.set(-4 + i * 5, 9, -2 + i * 2);
    cone.rotation.z = -0.22;
    godRaysGroup.add(cone);
  }
  scene.add(godRaysGroup);

  // Terrain & Gravel Path (PBR with normal/bump maps)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.grassColor,
    bumpMap: tex.grassBump,
    bumpScale: 0.045,
    roughness: 0.92,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(75, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const pathMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mainPath = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 26), pathMat);
  mainPath.rotation.x = -Math.PI / 2;
  mainPath.position.set(0, 0.02, 7.5);
  mainPath.receiveShadow = true;
  scene.add(mainPath);

  // Optimization: 3-Tier LOD Trees (Close / Mid / Distant) + InstancedMesh Perimeter Fences
  const treeCount = 44;
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughness: 0.9,
  });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x4b744d, roughness: 0.86 });

  const trunkGeoHi = new THREE.CylinderGeometry(0.19, 0.34, 2.45, 12);
  trunkGeoHi.translate(0, 1.22, 0);
  const branchGeoHi = new THREE.CylinderGeometry(0.055, 0.095, 1.15, 7);
  const tier1Geo = new THREE.ConeGeometry(1.65, 2.15, 12);
  tier1Geo.translate(0, 2.55, 0);
  const tier2Geo = new THREE.ConeGeometry(1.28, 1.95, 12);
  tier2Geo.translate(0, 3.55, 0);
  const tier3Geo = new THREE.ConeGeometry(0.84, 1.45, 10);
  tier3Geo.translate(0, 4.45, 0);

  const trunkGeoMid = new THREE.CylinderGeometry(0.21, 0.32, 2.35, 7);
  trunkGeoMid.translate(0, 1.17, 0);
  const canopyGeoMid1 = new THREE.ConeGeometry(1.55, 2.2, 7);
  canopyGeoMid1.translate(0, 2.65, 0);
  const canopyGeoMid2 = new THREE.ConeGeometry(1.1, 1.8, 7);
  canopyGeoMid2.translate(0, 3.85, 0);

  const trunkGeoLo = new THREE.CylinderGeometry(0.24, 0.32, 2.3, 4);
  trunkGeoLo.translate(0, 1.15, 0);
  const canopyGeoLo = new THREE.ConeGeometry(1.45, 3.4, 4);
  canopyGeoLo.translate(0, 3.3, 0);

  const treesGroup = new THREE.Group();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 3) * 0.07;
    const dist = 21 + (i % 5) * 2.8;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) < 3.4 && z > 15) continue;

    const lod = new THREE.LOD();
    const s = 0.85 + ((i * 37) % 30) / 100;
    lod.position.set(x, 0, z);
    lod.rotation.y = angle;
    lod.scale.setScalar(s);

    const hi = new THREE.Group();
    const tHi = new THREE.Mesh(trunkGeoHi, trunkMat);
    tHi.castShadow = true;
    const brL = new THREE.Mesh(branchGeoHi, trunkMat);
    brL.position.set(-0.42, 1.85, 0.12);
    brL.rotation.z = 0.72;
    const brR = new THREE.Mesh(branchGeoHi, trunkMat);
    brR.position.set(0.4, 2.15, -0.15);
    brR.rotation.z = -0.68;
    const c1 = new THREE.Mesh(tier1Geo, canopyMat);
    c1.castShadow = true;
    c1.receiveShadow = true;
    const c2 = new THREE.Mesh(tier2Geo, canopyMat);
    c2.castShadow = true;
    const c3 = new THREE.Mesh(tier3Geo, canopyMat);
    c3.castShadow = true;
    hi.add(tHi, brL, brR, c1, c2, c3);

    const mid = new THREE.Group();
    mid.add(
      new THREE.Mesh(trunkGeoMid, trunkMat),
      new THREE.Mesh(canopyGeoMid1, canopyMat),
      new THREE.Mesh(canopyGeoMid2, canopyMat)
    );

    const lo = new THREE.Group();
    lo.add(new THREE.Mesh(trunkGeoLo, trunkMat), new THREE.Mesh(canopyGeoLo, canopyMat));

    lod.addLevel(hi, 0);
    lod.addLevel(mid, 18);
    lod.addLevel(lo, 32);
    treesGroup.add(lod);
  }
  scene.add(treesGroup);

  // InstancedMesh Split-Rail Fence along outer pasture
  const fenceCount = 28;
  const fencePostGeo = new THREE.BoxGeometry(0.14, 1.05, 0.14);
  fencePostGeo.translate(0, 0.525, 0);
  const fenceRailGeo = new THREE.BoxGeometry(2.15, 0.11, 0.08);
  const fencePostInst = new THREE.InstancedMesh(fencePostGeo, trunkMat, fenceCount);
  const fenceRailInst = new THREE.InstancedMesh(fenceRailGeo, trunkMat, fenceCount);
  fencePostInst.castShadow = true;
  fenceRailInst.castShadow = true;
  let fIdx = 0;
  for (let i = 0; i < fenceCount; i++) {
    const a = (i / fenceCount) * Math.PI * 2;
    const fx = Math.cos(a) * 16.5;
    const fz = Math.sin(a) * 15.8;
    if (Math.abs(fx) < 3.5 && fz > 10) {
      _scale.set(0, 0, 0);
    } else {
      _scale.set(1, 1, 1);
    }
    _euler.set(0, -a + Math.PI / 2, 0);
    _quat.setFromEuler(_euler);
    _v1.set(fx, 0, fz);
    _mat4.compose(_v1, _quat, _scale);
    fencePostInst.setMatrixAt(fIdx, _mat4);
    _v1.set(fx, 0.65, fz);
    _mat4.compose(_v1, _quat, _scale);
    fenceRailInst.setMatrixAt(fIdx, _mat4);
    fIdx++;
  }
  fencePostInst.instanceMatrix.needsUpdate = true;
  fenceRailInst.instanceMatrix.needsUpdate = true;
  fencePostInst.computeBoundingSphere();
  fenceRailInst.computeBoundingSphere();
  scene.add(fencePostInst, fenceRailInst);

  // Instanced Grass Tufts & Meadow Wildflowers (zero-map batching)
  const grassCount = 260;
  const bladeGeo = new THREE.ConeGeometry(0.055, 0.28, 4);
  bladeGeo.translate(0, 0.14, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x557f45, roughness: 0.9 });
  const grassInst = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  for (let i = 0; i < grassCount; i++) {
    const r = 3.5 + ((i * 19) % 160) / 10;
    const a = i * 2.39996;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const onPath = Math.abs(gx) < 1.55 && gz > -5.5;
    const inPond = Math.hypot((gx - 7.6) / 3.8, (gz - 4.6) / 2.9) < 1.05;
    _v1.set(gx, 0, gz);
    _euler.set(((i % 3) - 1) * 0.12, a, 0);
    _quat.setFromEuler(_euler);
    const sc = onPath || inPond ? 0 : 0.75 + (i % 5) * 0.12;
    _scale.set(sc, sc, sc);
    _mat4.compose(_v1, _quat, _scale);
    grassInst.setMatrixAt(i, _mat4);
    _color.setHSL(0.28 + (i % 5) * 0.01, 0.34, 0.44 + (i % 3) * 0.04);
    grassInst.setColorAt(i, _color);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  scene.add(grassInst);

  const flowerCount = 64;
  const flowerGeo = new THREE.DodecahedronGeometry(0.075, 0);
  flowerGeo.translate(0, 0.12, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  for (let i = 0; i < flowerCount; i++) {
    const r = 4.2 + ((i * 31) % 140) / 10;
    const a = i * 1.93;
    _v1.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    _quat.identity();
    _scale.setScalar(0.8 + (i % 4) * 0.15);
    _mat4.compose(_v1, _quat, _scale);
    flowerInst.setMatrixAt(i, _mat4);
    _color.setHex(i % 3 === 0 ? 0xd98aa0 : i % 3 === 1 ? 0xe0c888 : 0xb8a6d9);
    flowerInst.setColorAt(i, _color);
  }
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  scene.add(flowerInst);

  // Instanced Pond Reeds & Lily Pads around Pond [7.6, 0, 4.6] (Optimization Proposal 2)
  const reedCount = 42;
  const reedGeo = new THREE.CylinderGeometry(0.018, 0.032, 0.95, 5);
  reedGeo.translate(0, 0.47, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4b6e44, roughness: 0.85 });
  const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
  for (let i = 0; i < reedCount; i++) {
    const a = (i / reedCount) * Math.PI * 1.45 - 0.85;
    const rx = 7.6 + Math.cos(a) * (3.65 + (i % 3) * 0.25);
    const rz = 4.6 + Math.sin(a) * (2.85 + (i % 2) * 0.2);
    _v1.set(rx, 0, rz);
    _euler.set(((i % 3) - 1) * 0.08, a, ((i % 2) - 0.5) * 0.1);
    _quat.setFromEuler(_euler);
    _scale.setScalar(0.8 + (i % 4) * 0.14);
    _mat4.compose(_v1, _quat, _scale);
    reedInst.setMatrixAt(i, _mat4);
  }
  reedInst.instanceMatrix.needsUpdate = true;
  reedInst.computeBoundingSphere();
  scene.add(reedInst);

  // Instanced Path Border Cobbles & Meadow Ferns (1 draw call each, per-instance HSL tint)
  const pebbleCount = 72;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.13, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.9,
  });
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbleInst.receiveShadow = true;
  for (let i = 0; i < pebbleCount; i++) {
    const alongPath = i < 48;
    let px = 0;
    let pz = 0;
    if (alongPath) {
      const side = i % 2 === 0 ? -1 : 1;
      px = side * (1.32 + ((i * 13) % 10) * 0.03);
      pz = -4.0 + (i / 48) * 22.8;
    } else {
      const a = ((i - 48) / 24) * Math.PI * 2;
      px = 7.6 + Math.cos(a) * (3.85 + (i % 3) * 0.18);
      pz = 4.6 + Math.sin(a) * (3.05 + (i % 2) * 0.16);
    }
    _v1.set(px, 0.025, pz);
    _euler.set(((i % 5) - 2) * 0.14, i * 1.1, ((i % 3) - 1) * 0.1);
    _quat.setFromEuler(_euler);
    const sx = 0.7 + (i % 4) * 0.2;
    _scale.set(sx, 0.34 + (i % 3) * 0.07, sx * 0.85);
    _mat4.compose(_v1, _quat, _scale);
    pebbleInst.setMatrixAt(i, _mat4);
    _color.setHSL(0.08 + (i % 4) * 0.015, 0.14, 0.27 + (i % 5) * 0.032);
    pebbleInst.setColorAt(i, _color);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  scene.add(pebbleInst);

  const fernCount = 48;
  const fernGeo = new THREE.BoxGeometry(0.08, 0.36, 0.025);
  fernGeo.translate(0, 0.18, 0);
  const fernMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  for (let i = 0; i < fernCount; i++) {
    const cluster = i % 3;
    const base = cluster === 0 ? [-11.5, -5.8] : cluster === 1 ? [12.4, 1.5] : [-7.2, -5.8];
    const a = i * 1.73;
    const rad = 1.1 + (i % 5) * 0.45;
    const fx = base[0] + Math.cos(a) * rad;
    const fz = base[1] + Math.sin(a) * rad;
    const inPond = Math.hypot((fx - 7.6) / 4.2, (fz - 4.6) / 3.4) < 1.05;
    _v1.set(fx, 0, fz);
    _euler.set(0.45 + (i % 3) * 0.12, a, ((i % 4) - 1.5) * 0.15);
    _quat.setFromEuler(_euler);
    const fsc = inPond ? 0 : 0.75 + (i % 4) * 0.15;
    _scale.set(fsc * 1.25, fsc, fsc);
    _mat4.compose(_v1, _quat, _scale);
    fernInst.setMatrixAt(i, _mat4);
    _color.setHSL(0.30 + (i % 4) * 0.012, 0.42, 0.18 + (i % 3) * 0.03);
    fernInst.setColorAt(i, _color);
  }
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  fernInst.computeBoundingSphere();
  scene.add(fernInst);

  // Day 4+ Soft-Sky Long Ground Cloud Shadows
  const cloudShadowsGroup = new THREE.Group();
  const cloudShadowMat = new THREE.MeshBasicMaterial({
    color: 0x1e2030,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const cs = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 22), cloudShadowMat);
    cs.rotation.x = -Math.PI / 2;
    cs.rotation.z = 0.25;
    cs.position.set(-10 + i * 10, 0.02, -2 + i * 3);
    cloudShadowsGroup.add(cs);
  }
  cloudShadowsGroup.visible = false;
  scene.add(cloudShadowsGroup);

  // Pooled Dust / Spores (deep warm amber, never chalky)
  const sporeCount = 64;
  const sporeGeo = new THREE.SphereGeometry(0.042, 6, 6);
  const sporeMat = new THREE.MeshBasicMaterial({ color: 0xc78f3a, transparent: true, opacity: 0.5 });
  const sporeInst = new THREE.InstancedMesh(sporeGeo, sporeMat, sporeCount);
  const sporeData = Array.from({ length: sporeCount }, (_, i) => ({
    x: Math.sin(i * 12.3) * 14,
    y: 0.6 + (i % 9) * 0.45,
    z: Math.cos(i * 7.7) * 14,
    phase: i * 0.4,
  }));
  sporeInst.frustumCulled = false;
  scene.add(sporeInst);

  // Farmhouse + Cellar + Porch
  const farmhouse: FarmhouseRig = createFarmhouseGroup(tex);
  farmhouse.group.position.set(0, 0, -8.5);
  scene.add(farmhouse.group);

  // Mailbox near porch path
  const mailboxGroup = new THREE.Group();
  mailboxGroup.position.set(2.3, 0, -2.5);
  const mbPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 1.0, 8),
    new THREE.MeshStandardMaterial({ color: 0x6f4d32, normalMap: tex.woodNormal, roughness: 0.8 })
  );
  mbPost.position.y = 0.5;
  mbPost.castShadow = true;
  const mbBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.32, 0.56),
    new THREE.MeshPhysicalMaterial({ color: 0xc25b6a, roughness: 0.45, clearcoat: 0.35 })
  );
  mbBox.position.y = 1.08;
  mbBox.castShadow = true;
  mailboxGroup.add(mbPost, mbBox);
  scene.add(mailboxGroup);

  // Neighbor Cottage
  const milaCottage = new THREE.Group();
  milaCottage.position.set(-13.5, 0, -5);
  milaCottage.rotation.y = 0.45;
  const mcWalls = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.5, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xe6cdd3, roughness: 0.85 })
  );
  mcWalls.position.y = 1.25;
  mcWalls.castShadow = true;
  mcWalls.receiveShadow = true;
  const mcRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.4, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: 0x855567, roughness: 0.72 })
  );
  mcRoof.rotation.y = Math.PI / 4;
  mcRoof.position.y = 3.35;
  mcRoof.castShadow = true;
  milaCottage.add(mcWalls, mcRoof);
  scene.add(milaCottage);

  // Beehives near Pukhlya
  const hivesGroup = new THREE.Group();
  hivesGroup.position.set(11.5, 0, -4.5);
  const hiveMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad5e,
    normalMap: tex.woolNormal,
    roughness: 0.82,
  });
  for (let i = 0; i < 3; i++) {
    const hive = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.75, 12), hiveMat);
    hive.position.set((i - 1) * 1.1, 0.42, (i % 2) * 0.4);
    hive.castShadow = true;
    hivesGroup.add(hive);
  }
  scene.add(hivesGroup);

  // 6 Farm Plots (Plot #2 / index 1 is the Large Bed for Day 12!)
  const plotPositions: [number, number][] = [
    [-5.5, 1.5],
    [-2.75, 1.5],
    [-5.5, 4.4],
    [-2.75, 4.4],
    [-5.5, 7.3],
    [-2.75, 7.3],
  ];
  const plotRigs: PlotRig[] = plotPositions.map(([px, pz], idx) => {
    const rig = createFarmPlotGroup(tex, idx === 1);
    rig.group.position.set(px, 0, pz);
    scene.add(rig.group);
    return rig;
  });
  const soilEyeTimers = new Float32Array(6);

  // Pond & Pier
  const pond: PondRig = createPondGroup(tex);
  pond.group.position.set(7.6, 0, 4.6);
  scene.add(pond.group);

  // Coop & 7 Chickens
  const coopGroup = new THREE.Group();
  coopGroup.position.set(7.8, 0, -4.2);
  const coopBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.6, 2.2),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.woodColor,
      normalMap: tex.woodNormal,
      roughness: 0.85,
    })
  );
  coopBox.position.y = 0.8;
  coopBox.castShadow = true;
  coopBox.receiveShadow = true;
  const coopRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.1, 1.1, 4),
    new THREE.MeshStandardMaterial({ color: 0xb05d4c, roughness: 0.74 })
  );
  coopRoof.rotation.y = Math.PI / 4;
  coopRoof.position.y = 2.15;
  coopRoof.castShadow = true;
  coopGroup.add(coopBox, coopRoof);
  scene.add(coopGroup);

  const chickens: THREE.Group[] = [];
  const chickenHomeAngles: number[] = [];
  for (let i = 0; i < 7; i++) {
    const c = createChickenModel(i, tex);
    const a = (i / 7) * Math.PI * 2;
    c.position.set(7.8 + Math.cos(a) * 1.9, 0, -2.0 + Math.sin(a) * 1.5);
    scene.add(c);
    chickens.push(c);
    chickenHomeAngles.push(a);
  }

  // Characters: Garr, Mila, Pukhlya
  const garr: GarrRig = createGarrModel(tex);
  garr.group.position.set(0, 0, 2.0);
  scene.add(garr.group);

  const mila: MilaRig = createMilaModel(tex);
  mila.group.position.set(-7.8, 0, 0.5);
  scene.add(mila.group);

  const pukhlya: PukhlyaRig = createPukhlyaModel(tex);
  pukhlya.group.position.set(10.0, 0, -2.2);
  scene.add(pukhlya.group);

  // Day 9 Stealth-Growing Greenhouse behind Mila's cottage
  const greenhouse: GreenhouseRig = createGreenhouseGroup(tex);
  greenhouse.group.position.set(-13.5, 0, -10.5);
  scene.add(greenhouse.group);
  let greenhouseStealthScale = 0.25;

  // Overhauled Bus Stop & Day 21 Vintage Meadow Bus
  const busStop = createBusStopGroup(tex);
  busStop.position.set(2.4, 0, 17.5);
  busStop.rotation.y = -Math.PI / 2;
  scene.add(busStop);

  const meadowBus: BusRig = createMeadowBusGroup(tex);
  meadowBus.group.position.set(12.5, 0, 19.8);
  meadowBus.group.visible = false;
  scene.add(meadowBus.group);

  // Day 21 Ending A ("Урожай") Instanced Subsurface Plot Eyes
  const harvestEyeCount = 108;
  const harvestEyeGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const harvestEyeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4ead8,
    roughness: 0.14,
    clearcoat: 1.0,
    emissive: 0x2b1218,
    emissiveIntensity: 0.12,
  });
  const harvestEyesInst = new THREE.InstancedMesh(harvestEyeGeo, harvestEyeMat, harvestEyeCount);
  let heIdx = 0;
  plotPositions.forEach(([px, pz]) => {
    for (let r = 0; r < 18; r++) {
      const ox = ((r % 6) - 2.5) * 0.34;
      const oz = (Math.floor(r / 6) - 1) * 0.52;
      _v1.set(px + ox, 0.34, pz + oz);
      _quat.identity();
      _scale.set(1, 0.55, 1);
      _mat4.compose(_v1, _quat, _scale);
      harvestEyesInst.setMatrixAt(heIdx++, _mat4);
    }
  });
  harvestEyesInst.instanceMatrix.needsUpdate = true;
  harvestEyesInst.visible = false;
  scene.add(harvestEyesInst);

  const edgeSilhouette = new THREE.Group();
  const silBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32, 1.4, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x0a0810, roughness: 1 })
  );
  silBody.position.y = 1.05;
  edgeSilhouette.add(silBody);
  edgeSilhouette.position.set(-17.5, 0, 9.5);
  edgeSilhouette.visible = false;
  scene.add(edgeSilhouette);

  // Organic Bioluminescent Markers (Deep saturated tones, low bloom!) + Hitboxes
  const interactables: THREE.Object3D[] = [];
  const markers: Array<{ mesh: THREE.Group; kind: InteractionTargetKind; id?: number; label: string }> = [];

  function registerInteractable(
    pos: [number, number, number],
    size: [number, number, number],
    kind: InteractionTargetKind,
    label: string,
    markerColor: number,
    id?: number
  ) {
    const hitGeo = new THREE.BoxGeometry(...size);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(pos[0], pos[1] + size[1] * 0.5, pos[2]);
    hitMesh.userData = { kind, id, label };
    scene.add(hitMesh);
    interactables.push(hitMesh);

    const marker = createBioluminescentMarker(markerColor, isSoftwareGl);
    marker.position.set(pos[0], pos[1], pos[2] + (kind === 'plot' ? 1.25 : 0));
    scene.add(marker);
    markers.push({ mesh: marker, kind, id, label });
  }

  plotPositions.forEach(([px, pz], idx) => {
    registerInteractable([px, 0, pz], [2.4, 1.4, 2.4], 'plot', `Plot ${idx + 1}`, 0xa63a5a, idx);
  });
  registerInteractable([7.6, 0, 4.6], [5.8, 1.5, 5.0], 'pond', 'Pond', 0x227890);
  registerInteractable([7.8, 0, -2.5], [4.2, 2.0, 4.0], 'coop', 'Chicken Coop', 0xa67022);
  registerInteractable([-7.8, 0, 0.5], [1.6, 2.2, 1.6], 'mila', 'Mila', 0xa63c62);
  registerInteractable([10.0, 0, -2.2], [1.6, 2.2, 1.6], 'pukhlya', 'Elder Pukhlya', 0x9c651c);
  registerInteractable([2.3, 0, -2.5], [1.3, 1.8, 1.3], 'mailbox', 'Mailbox', 0xa62f46);
  registerInteractable([1.9, 0.35, -5.1], [1.5, 1.6, 1.5], 'porch_chair', 'Porch Hearth', 0xb36c1e);
  registerInteractable([-3.85, 0, -8.0], [1.8, 1.4, 2.0], 'cellar', 'Cellar Hatch', 0xad5218);
  registerInteractable([-13.5, 0, -10.5], [3.5, 2.8, 3.2], 'greenhouse', 'Greenhouse', 0x3b7a5e);
  registerInteractable([2.4, 0, 17.5], [3.4, 2.4, 2.5], 'bus_stop', 'Bus Stop', 0x526b8c);

  // Post-processing Composer (GPU High/Ultra only): Tight threshold 0.96 & restrained bloom strength
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let dreadPass: ShaderPass | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || 1280, container.clientHeight || 720),
      0.10, // subtle high-end bloom
      0.26, // tight halo radius
      0.96  // high threshold so only specular/emissive hotspots bloom
    );
    composer.addPass(bloomPass);
    dreadPass = new ShaderPass(DreadPostShader);
    composer.addPass(dreadPass);
  }

  // Cached shared crop geometries & materials (Deep saturated pigments, restrained emissive)
  const stemGeo = new THREE.CylinderGeometry(0.04, 0.06, 0.45, 8);
  const bulbGeo = new THREE.SphereGeometry(0.16, 10, 10);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4c8044, roughness: 0.82 });
  const bloomNormalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4728e,
    roughness: 0.42,
    sheen: 0.35,
  });
  const bloomReadyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd97d98,
    emissive: 0x360d19,
    emissiveIntensity: 0.12,
    roughness: 0.36,
    clearcoat: 0.25,
  });
  const weirdReadyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9c2b4,
    emissive: 0x3d0d1a,
    emissiveIntensity: 0.14,
    roughness: 0.28,
    clearcoat: 0.55,
  });

  function syncPlotsVisuals() {
    simState.plots.forEach((p, idx) => {
      const rig = plotRigs[idx];
      if (!rig) return;
      while (rig.cropGroup.children.length > 0) {
        rig.cropGroup.remove(rig.cropGroup.children[0]);
      }
      if (p.state === 'empty') return;

      const stageScale = p.state === 'planted' ? 0.52 : p.state === 'watered' ? 0.78 : 1.15;
      const isWeird = p.crop === 'root_eye' || p.crop === 'tooth_bulb';
      const headMat = p.state === 'ready' ? (isWeird ? weirdReadyMat : bloomReadyMat) : bloomNormalMat;

      for (let k = -1; k <= 1; k += 2) {
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.scale.setScalar(stageScale);
        stem.position.set(k * 0.42, 0.22 * stageScale, k * 0.25);
        stem.castShadow = true;
        const bulb = new THREE.Mesh(bulbGeo, headMat);
        bulb.scale.setScalar(stageScale);
        bulb.position.set(k * 0.42, 0.46 * stageScale, k * 0.25);
        bulb.castShadow = true;
        rig.cropGroup.add(stem, bulb);
      }
    });
  }
  syncPlotsVisuals();

  // Movement, Jump (Squash & Stretch), Day 12 Director Choreography, and Camera State
  const keysHeld = new Set<string>();
  let virtualMoveX = 0;
  let virtualMoveZ = 0;
  let playerVelY = 0;
  let isGrounded = true;
  let coyoteTimer = 0;
  let jumpBufferTimer = 0;
  let squashScaleX = 1;
  let squashScaleY = 1;
  let walkCycleDist = 0;
  let stepSfxAccum = 0;
  let screenShakeTrauma = 0;
  let recenterActive = false;
  let scaredCooldown = 0;

  // Day 12 Real-time Event Choreography State
  let day12EventTime = 0;
  let day12HardstopDone = false;
  let day12WaveAnimTime = 0;
  let day12StepBackAnimTime = 0;
  let day12ReadyNotified = false;
  let day12CocoaPlayed = false;
  let day12SixthWatchTime = 0;
  let day12SixthCluckTriggered = false;
  let warmWavePulse = 0;
  let blinkDesatPulse = 0;

  const pointerNdc = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  let lastMoveRaycast = 0;
  let pointerDownPos = { x: 0, y: 0 };

  // RMB + LMB Cursor-Directed Movement State + Ground Steering Reticle
  let leftMouseHeld = false;
  let rightMouseHeld = false;
  let rightDownTime = 0;
  let chordMoveActive = false;
  let chordMoveUsed = false;

  const cursorReticleGroup = new THREE.Group();
  const reticleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 32),
    new THREE.MeshBasicMaterial({ color: 0xe6a23c, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
  );
  reticleRing.rotation.x = -Math.PI / 2;
  const reticleDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.11, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd782, transparent: true, opacity: 0.92, depthWrite: false })
  );
  reticleDot.rotation.x = -Math.PI / 2;
  reticleDot.position.y = 0.006;
  cursorReticleGroup.add(reticleRing, reticleDot);
  cursorReticleGroup.position.y = 0.04;
  cursorReticleGroup.visible = false;
  scene.add(cursorReticleGroup);

  function applyGraphicsSettings() {
    const isHighOrUltra = graphicsQuality === 'high' || graphicsQuality === 'ultra';
    renderer.shadowMap.enabled = !isSoftwareGl && isHighOrUltra;
    keyLight.castShadow = !isSoftwareGl && isHighOrUltra;
    godRaysGroup.visible = isHighOrUltra;
    grassInst.count = graphicsQuality === 'low' ? 60 : graphicsQuality === 'medium' ? 140 : grassCount;
    flowerInst.count = graphicsQuality === 'low' ? 0 : graphicsQuality === 'medium' ? 28 : flowerCount;
    pebbleInst.count = graphicsQuality === 'low' ? 24 : graphicsQuality === 'medium' ? 48 : pebbleCount;
    fernInst.count = graphicsQuality === 'low' ? 16 : graphicsQuality === 'medium' ? 32 : fernCount;
    sporeInst.count = graphicsQuality === 'low' ? 0 : graphicsQuality === 'medium' ? 24 : sporeCount;
    if (bloomPass) {
      bloomPass.enabled = !isSoftwareGl && isHighOrUltra;
      bloomPass.strength = graphicsQuality === 'ultra' ? 0.17 : 0.1;
      bloomPass.threshold = 0.96;
      bloomPass.radius = 0.26;
    }
    if (dreadPass) {
      dreadPass.enabled = !isSoftwareGl && graphicsQuality === 'ultra';
    }
  }
  applyGraphicsSettings();

  function triggerJumpInternal() {
    jumpBufferTimer = 0.12;
  }

  function syncChordSteering(buttonsBitmask?: number) {
    if (typeof buttonsBitmask === 'number') {
      leftMouseHeld = (buttonsBitmask & 1) !== 0;
      rightMouseHeld = (buttonsBitmask & 2) !== 0;
    }
    const bothDown = screenState === 'playing' && leftMouseHeld && rightMouseHeld;
    chordMoveActive = bothDown;
    if (bothDown) {
      chordMoveUsed = true;
      controls.enableRotate = false;
      controls.enablePan = false;
      renderer.domElement.style.cursor = 'crosshair';
    } else if (!leftMouseHeld && !rightMouseHeld) {
      controls.enableRotate = true;
      controls.enablePan = true;
    }
  }

  // Event Listeners
  const onKeyDown = (e: KeyboardEvent) => {
    if (screenState !== 'playing') return;
    keysHeld.add(e.code);

    if (e.code === keyBindings.jump || e.code === 'Space') {
      triggerJumpInternal();
    }
    if (e.code === keyBindings.recenterCamera || e.code === 'KeyV') {
      recenterActive = true;
    }
    if (e.code === keyBindings.interact) {
      let nearest: { kind: InteractionTargetKind; id?: number; dist: number } | null = null;
      for (const m of markers) {
        const d = garr.group.position.distanceTo(m.mesh.position);
        if (d < 3.4 && (!nearest || d < nearest.dist)) {
          nearest = { kind: m.kind, id: m.id, dist: d };
        }
      }
      if (nearest) {
        callbacksRef.current.onInteract(nearest.kind, nearest.id);
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keysHeld.delete(e.code);
    if ((e.code === keyBindings.jump || e.code === 'Space') && playerVelY > 0) {
      playerVelY *= 0.48;
    }
  };

  const clearInputState = () => {
    keysHeld.clear();
    leftMouseHeld = false;
    rightMouseHeld = false;
    chordMoveActive = false;
    chordMoveUsed = false;
    controls.enableRotate = true;
    controls.enablePan = true;
    cursorReticleGroup.visible = false;
  };

  const onVisibilityChange = () => {
    if (document.hidden) clearInputState();
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    syncChordSteering(e.buttons);

    if (screenState !== 'playing') return;
    if (chordMoveActive) {
      callbacksRef.current.onHoverChange(null);
      return;
    }
    const now = performance.now();
    if (now - lastMoveRaycast < 65) return;
    lastMoveRaycast = now;

    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0) {
      const label = hits[0].object.userData.label as string;
      callbacksRef.current.onHoverChange(label);
      renderer.domElement.style.cursor = 'pointer';
    } else {
      callbacksRef.current.onHoverChange(null);
      renderer.domElement.style.cursor = '';
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerDownPos = { x: e.clientX, y: e.clientY };

    if (e.button === 0) leftMouseHeld = true;
    if (e.button === 2) {
      rightMouseHeld = true;
      rightDownTime = performance.now();
      if (!leftMouseHeld) chordMoveUsed = false;
    }
    syncChordSteering(e.buttons);

    if (e.shiftKey && e.button === 0 && !chordMoveActive) {
      controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
    } else {
      controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const wasChordUsed = chordMoveUsed;
    if (e.button === 0) leftMouseHeld = false;
    if (e.button === 2) {
      rightMouseHeld = false;
      const tapMs = performance.now() - rightDownTime;
      if (
        screenState === 'playing' &&
        keyBindings.jump === 'MouseRight' &&
        !wasChordUsed &&
        !leftMouseHeld &&
        tapMs < 280
      ) {
        triggerJumpInternal();
      }
    }
    syncChordSteering(e.buttons);
    if (!leftMouseHeld && !rightMouseHeld) {
      chordMoveUsed = false;
      renderer.domElement.style.cursor = '';
    }

    controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    if (e.button !== 0 || screenState !== 'playing' || wasChordUsed) return;
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0) {
      const { kind, id } = hits[0].object.userData as { kind: InteractionTargetKind; id?: number };
      callbacksRef.current.onInteract(kind, id);
    }
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();
  const onControlsStart = () => {
    recenterActive = false;
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
    renderer.render(scene, camera);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInputState);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('contextmenu', onContextMenu);
  controls.addEventListener('start', onControlsStart);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const realDt = Math.min(rawDt, 1.5);
    const elapsed = clock.getElapsedTime();

    const dread = computeDread(simState);
    const shadowCfg = computeShadowConfig(dread);
    audioEngine.setDread(dread);

    // 1. Atmosphere, Sky, Fog & Shadows
    const isEvening = simState.phase === 'evening';
    const daySky = _color.setHex(0xb8d4e3);
    const duskSky = _v2.set(0.14, 0.12, 0.25);
    const dreadBlend = Math.min(1, dread * 0.65 + (isEvening ? 0.5 : 0));
    skyColor.setRGB(
      THREE.MathUtils.lerp(daySky.r, duskSky.x, dreadBlend),
      THREE.MathUtils.lerp(daySky.g, duskSky.y, dreadBlend),
      THREE.MathUtils.lerp(daySky.b, duskSky.z, dreadBlend)
    );
    (scene.background as THREE.Color).copy(skyColor);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(skyColor);
      scene.fog.density = 0.015 + dread * 0.014 + (isEvening ? 0.01 : 0);
    }

    // Pond darkening on Day 12+
    const pondMat = pond.waterMesh.material as THREE.MeshPhysicalMaterial;
    pondMat.color.setHex(simState.day12PondDarkened ? 0x3b7c87 : 0x509ea9);

    // Key light shadow direction & stretch
    const stretchFactor = (shadowCfg.shadowLength - 20) / 130;
    const baseSunAngle = simState.day === 2 ? 0.4 : simState.day === 12 ? 0.6 : 0.75;
    const sunElev = THREE.MathUtils.lerp(22, 8.5, stretchFactor);
    let sunX = Math.cos(baseSunAngle) * 18;
    let sunZ = Math.sin(baseSunAngle) * 16;

    if (simState.day === 17) {
      sunX = 0;
      sunZ = 22;
    } else if (shadowCfg.turnsTowardPlayer || (simState.day === 12 && day12EventTime > 4.5)) {
      const turnAmt = simState.day === 12 && simState.day12EyeActive ? 0.5 : shadowCfg.playerTurnFactor;
      _v1.copy(garr.group.position).normalize().multiplyScalar(-20);
      sunX = THREE.MathUtils.lerp(sunX, _v1.x, turnAmt);
      sunZ = THREE.MathUtils.lerp(sunZ, _v1.z, turnAmt);
    }
    keyLight.position.set(sunX, sunElev, sunZ);
    keyLight.intensity = isEvening ? 0.48 : 1.34 - dread * 0.35;
    porchLight.intensity = (isEvening ? 2.1 : 1.1) + Math.sin(elapsed * 9.5) * 0.1;

    // Day 12 Morning Micro-Signal #3: thin chimney counter-shadow that "thinks" and tucks back
    if (simState.day === 12 && simState.phase === 'morning' && elapsed < 14) {
      farmhouse.chimneyShadowAnom.visible = true;
      farmhouse.chimneyShadowAnom.rotation.z = elapsed > 10 ? THREE.MathUtils.damp(farmhouse.chimneyShadowAnom.rotation.z, 0.08, 6, dt) : 0.65;
    } else {
      farmhouse.chimneyShadowAnom.visible = false;
    }

    // Day 4+ drifting cloud ground shadows
    cloudShadowsGroup.visible = simState.day >= 4 && !isEvening;
    if (cloudShadowsGroup.visible) {
      cloudShadowsGroup.children.forEach((child, ci) => {
        child.position.x = (((elapsed * (0.45 + ci * 0.12) + ci * 11) % 34) - 17);
      });
    }

    // Day 15..20: Cellar hatch widens progressively each day with rich copper-amber glow
    if (simState.day >= 15) {
      const cellarCrack = 0.08 + Math.min(0.34, (simState.day - 15) * 0.068);
      farmhouse.cellarDoor.rotation.z = cellarCrack;
      farmhouse.cellarLight.intensity = 1.45 + (simState.day - 15) * 0.16 + Math.sin(elapsed * 4) * 0.15;
      (farmhouse.cellarGlowStrip.material as THREE.MeshBasicMaterial).opacity = Math.min(0.85, 0.55 + (simState.day - 15) * 0.06);
    } else {
      farmhouse.cellarDoor.rotation.z = 0;
      farmhouse.cellarLight.intensity = 0;
      (farmhouse.cellarGlowStrip.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Day 9+ Stealth-Growing Greenhouse ("don't look" mechanic: grows when camera looks away, snaps when viewed!)
    if (simState.day >= 9) {
      camera.getWorldDirection(_v1);
      _v2.copy(greenhouse.group.position).sub(camera.position).normalize();
      const lookDot = _v1.dot(_v2);
      if (lookDot < 0.45) {
        greenhouseStealthScale = Math.min(1.38, greenhouseStealthScale + dt * 0.18);
      } else {
        greenhouseStealthScale = THREE.MathUtils.damp(greenhouseStealthScale, 0.35, 9, dt);
      }
      greenhouse.bloomGroup.scale.setScalar(greenhouseStealthScale);
    } else {
      greenhouse.bloomGroup.scale.setScalar(0.25);
    }

    // 2. Player Movement (WASD + RMB+LMB Cursor Steering), Jump, Articulated Stride/Lantern/Scarf & Camera
    _v4.set(0, 0, 0); // Player velocity for Giant Eye lead tracking
    if (screenState === 'title') {
      cursorReticleGroup.visible = false;
      const camX = 1.75 + Math.sin(elapsed * 0.28) * 0.42 + pointerNdc.x * 0.45;
      const camY = 2.32 + pointerNdc.y * 0.22;
      const camZ = 5.45;
      camera.position.lerp(_v1.set(camX, camY, camZ), 1 - Math.exp(-3.5 * dt));
      controls.target.lerp(_v2.set(-0.85, 0.96, 1.85), 1 - Math.exp(-4 * dt));
      controls.update();

      garr.group.position.set(0, 0, 2.0);
      garr.group.rotation.y = 0.26;
      garr.headPivot.rotation.y = THREE.MathUtils.damp(garr.headPivot.rotation.y, pointerNdc.x * 0.36, 6, dt);
      garr.headPivot.rotation.x = THREE.MathUtils.damp(garr.headPivot.rotation.x, -pointerNdc.y * 0.18, 6, dt);
      garr.bodyPivot.position.y = Math.sin(elapsed * 2.1) * 0.024;
      garr.leftLegPivot.rotation.x = 0;
      garr.rightLegPivot.rotation.x = 0;
      garr.lanternPivot.rotation.z = Math.sin(elapsed * 1.8) * 0.045;
      garr.scarfTailPivot.rotation.x = 0.06 + Math.sin(elapsed * 2.6) * 0.04;
      playerLantern.position.set(0.32, 0.62, 2.12);
      playerLantern.intensity = 0.78 + Math.sin(elapsed * 8.2) * 0.05;
    } else if (screenState === 'playing') {
      let moveX = virtualMoveX;
      let moveZ = virtualMoveZ;
      if (keysHeld.has(keyBindings.moveForward) || keysHeld.has('ArrowUp')) moveZ -= 1;
      if (keysHeld.has(keyBindings.moveBackward) || keysHeld.has('ArrowDown')) moveZ += 1;
      if (keysHeld.has(keyBindings.moveLeft) || keysHeld.has('ArrowLeft')) moveX -= 1;
      if (keysHeld.has(keyBindings.moveRight) || keysHeld.has('ArrowRight')) moveX += 1;

      let hasWorldSteering = false;
      cursorReticleGroup.visible = false;

      if (moveX === 0 && moveZ === 0 && chordMoveActive) {
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(_groundPlane, _cursorTarget)) {
          _cursorTarget.x = THREE.MathUtils.clamp(_cursorTarget.x, -19.5, 19.5);
          _cursorTarget.z = THREE.MathUtils.clamp(_cursorTarget.z, -12.5, 20.5);
          const cursorSteer = computeCursorMoveDirection(
            garr.group.position.x,
            garr.group.position.z,
            _cursorTarget.x,
            _cursorTarget.z,
            0.28
          );
          cursorReticleGroup.visible = true;
          cursorReticleGroup.position.set(_cursorTarget.x, 0.035, _cursorTarget.z);
          reticleRing.rotation.z = elapsed * 1.4;
          const pulse = 0.88 + Math.sin(elapsed * 7.5) * 0.14;
          cursorReticleGroup.scale.setScalar(pulse);
          if (cursorSteer.active) {
            _v3.set(cursorSteer.x, 0, cursorSteer.z);
            hasWorldSteering = true;
          }
        }
      }

      const isMoving = moveX !== 0 || moveZ !== 0 || hasWorldSteering;
      if (isMoving) {
        if (!hasWorldSteering) {
          camera.getWorldDirection(_v1);
          _v1.y = 0;
          _v1.normalize();
          _v2.crossVectors(_v1, THREE.Object3D.DEFAULT_UP).normalize();
          _v3.set(0, 0, 0).addScaledVector(_v1, -moveZ).addScaledVector(_v2, moveX).normalize();
        }
        _v4.copy(_v3).multiplyScalar(5.6);

        const stepDist = 5.6 * dt;
        garr.group.position.x = THREE.MathUtils.clamp(garr.group.position.x + _v3.x * stepDist, -18.5, 18.5);
        garr.group.position.z = THREE.MathUtils.clamp(garr.group.position.z + _v3.z * stepDist, -11.5, 19.5);

        const targetYaw = Math.atan2(_v3.x, _v3.z);
        let diff = targetYaw - garr.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        garr.group.rotation.y += diff * (1 - Math.exp(-12 * dt));

        walkCycleDist += stepDist;
        stepSfxAccum += stepDist;
        if (isGrounded && stepSfxAccum > 1.35) {
          stepSfxAccum = 0;
          audioEngine.playActionSfx('step');
        }
        const strideWave = Math.sin(walkCycleDist * 3.4);
        garr.bodyPivot.position.y = Math.abs(strideWave) * 0.065;
        garr.leftArmPivot.rotation.x = strideWave * 0.44;
        garr.rightArmPivot.rotation.x = -strideWave * 0.44;
        garr.leftLegPivot.rotation.x = -strideWave * 0.56;
        garr.rightLegPivot.rotation.x = strideWave * 0.56;
        garr.lanternPivot.rotation.z = strideWave * 0.14;
        garr.lanternPivot.rotation.x = -0.1 + Math.cos(walkCycleDist * 3.4) * 0.1;
        garr.scarfTailPivot.rotation.x = 0.14 + Math.abs(strideWave) * 0.16;
        garr.scarfTailPivot.rotation.z = -strideWave * 0.08;
      } else {
        garr.bodyPivot.position.y = THREE.MathUtils.damp(garr.bodyPivot.position.y, Math.sin(elapsed * 2) * 0.02, 8, dt);
        garr.leftArmPivot.rotation.x = THREE.MathUtils.damp(garr.leftArmPivot.rotation.x, 0, 8, dt);
        garr.rightArmPivot.rotation.x = THREE.MathUtils.damp(garr.rightArmPivot.rotation.x, 0, 8, dt);
        garr.leftLegPivot.rotation.x = THREE.MathUtils.damp(garr.leftLegPivot.rotation.x, 0, 10, dt);
        garr.rightLegPivot.rotation.x = THREE.MathUtils.damp(garr.rightLegPivot.rotation.x, 0, 10, dt);
        garr.lanternPivot.rotation.z = THREE.MathUtils.damp(garr.lanternPivot.rotation.z, Math.sin(elapsed * 1.9) * 0.04, 6, dt);
        garr.lanternPivot.rotation.x = THREE.MathUtils.damp(garr.lanternPivot.rotation.x, 0, 6, dt);
        garr.scarfTailPivot.rotation.x = THREE.MathUtils.damp(garr.scarfTailPivot.rotation.x, 0.04 + Math.sin(elapsed * 2.5) * 0.03, 6, dt);
        garr.scarfTailPivot.rotation.z = THREE.MathUtils.damp(garr.scarfTailPivot.rotation.z, 0, 6, dt);
      }

      // Day 12 Mirrored Left-Arm Wave Animation (unsettling mirror cue!)
      if (day12WaveAnimTime > 0) {
        day12WaveAnimTime = Math.max(0, day12WaveAnimTime - dt);
        garr.leftArmPivot.rotation.z = 2.4 + Math.sin(elapsed * 14) * 0.35;
      } else {
        garr.leftArmPivot.rotation.z = THREE.MathUtils.damp(garr.leftArmPivot.rotation.z, 0, 10, dt);
      }

      if (simState.day >= 13) {
        const glance = Math.sin(elapsed * 1.4) * 0.02;
        garr.leftPupil.position.x = -0.092 + glance;
        garr.rightPupil.position.x = 0.092 + glance;
      } else {
        garr.leftPupil.position.x = -0.092;
        garr.rightPupil.position.x = 0.092;
      }

      if (isGrounded) coyoteTimer = 0.1;
      else coyoteTimer = Math.max(0, coyoteTimer - dt);
      jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);

      if (jumpBufferTimer > 0 && coyoteTimer > 0) {
        playerVelY = 6.8;
        isGrounded = false;
        coyoteTimer = 0;
        jumpBufferTimer = 0;
        squashScaleX = 0.85;
        squashScaleY = 1.18;
        audioEngine.playActionSfx('jump');
      }

      if (!isGrounded) {
        playerVelY -= 19.5 * dt;
        garr.group.position.y += playerVelY * dt;
        if (garr.group.position.y <= 0) {
          garr.group.position.y = 0;
          playerVelY = 0;
          isGrounded = true;
          squashScaleX = 1.22;
          squashScaleY = 0.78;
          audioEngine.playActionSfx('land');
        }
      }

      squashScaleX = THREE.MathUtils.damp(squashScaleX, 1, 14, dt);
      squashScaleY = THREE.MathUtils.damp(squashScaleY, 1, 14, dt);
      garr.bodyPivot.scale.set(squashScaleX, squashScaleY, squashScaleX);

      // Anchor warm hip lantern PointLight directly to Garr's hip storm lantern offset
      const yaw = garr.group.rotation.y;
      playerLantern.position.set(
        garr.group.position.x + Math.cos(yaw) * 0.34,
        garr.group.position.y + 0.62,
        garr.group.position.z - Math.sin(yaw) * 0.34
      );
      playerLantern.intensity = (isEvening ? 1.05 : 0.75) + Math.sin(elapsed * 8.2) * 0.05;

      _v1.set(garr.group.position.x, garr.group.position.y + 1.1, garr.group.position.z);
      _v2.copy(_v1).sub(controls.target);
      controls.target.add(_v2.multiplyScalar(1 - Math.exp(-8 * dt)));
      camera.position.add(_v2);

      if (recenterActive) {
        _v2.set(garr.group.position.x, garr.group.position.y + 8.5, garr.group.position.z + 11.5);
        camera.position.lerp(_v2, 1 - Math.exp(-5 * dt));
        if (camera.position.distanceTo(_v2) < 0.15) recenterActive = false;
      }
      controls.update();
    }

    if (screenShakeTrauma > 0.001) {
      const shake = screenShakeTrauma * screenShakeTrauma * 0.25;
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      screenShakeTrauma = Math.max(0, screenShakeTrauma - dt * 1.8);
    }

    // 3. Mila Behavior (Always faces player Day 5+, Day 11+ string tie, Day 12 thicker mask & arm watering)
    const dxMila = garr.group.position.x - mila.group.position.x;
    const dzMila = garr.group.position.z - mila.group.position.z;
    const angleToGarr = Math.atan2(dxMila, dzMila);
    if (simState.day >= 5) {
      mila.group.rotation.y = angleToGarr;
    } else {
      mila.group.rotation.y = THREE.MathUtils.damp(mila.group.rotation.y, 0.5, 4, dt);
    }
    mila.stringTie.visible = simState.day >= 11;
    mila.stringKnot.visible = simState.day >= 11;
    mila.eyeGlowMat.opacity = shadowCfg.glowEyesEnabled ? 0.28 + (dread - 0.6) * 0.55 : 0;
    const pScale = 1 - shadowCfg.pupilShrink;
    mila.leftPupil.scale.setScalar(pScale);
    mila.rightPupil.scale.setScalar(pScale);
    const gazeShift = Math.sin(angleToGarr - mila.group.rotation.y) * 0.025;
    mila.leftPupil.position.x = -0.085 + gazeShift;
    mila.rightPupil.position.x = 0.085 + gazeShift;

    // Mila keeps smiling and watering during Day 12 without raising eyes
    mila.armGroup.rotation.x = simState.day === 12 ? Math.sin(elapsed * 2.4) * 0.18 : 0;

    // Day 21 Ending B ("Свитер"): Mila drops her porcelain mask revealing inner red marker smile; Pukhlya opens arms near porch
    if (simState.ending === 'sweater') {
      mila.maskGroup.visible = false;
      pukhlya.group.position.set(1.35, 0, -4.3);
      pukhlya.group.lookAt(garr.group.position.x, 0, garr.group.position.z);
      pukhlya.leftArmPivot.rotation.z = 0.85;
      pukhlya.rightArmPivot.rotation.z = -0.85;
    } else {
      mila.maskGroup.visible = true;
      pukhlya.group.position.set(10.0, 0, -2.2);
      pukhlya.group.rotation.y = 0;
      pukhlya.leftArmPivot.rotation.z = 0;
      pukhlya.rightArmPivot.rotation.z = 0;
    }

    // Day 21 Ending A ("Урожай"): Thousands of small polite eyes open across all garden beds
    harvestEyesInst.visible = simState.ending === 'harvest';

    // Day 21 Ending C ("Седьмая"): Vintage Meadow Bus rolls smoothly to stop & turns wheels
    const showSeventhBus =
      simState.ending === 'seventh' ||
      (simState.day === 21 && !simState.scaredChickens && simState.blinkedPondDay14 && simState.sweaterRows >= 20);
    meadowBus.group.visible = showSeventhBus;
    if (showSeventhBus) {
      const targetBusX = simState.ending === 'seventh' ? 2.6 : 5.4;
      const prevX = meadowBus.group.position.x;
      meadowBus.group.position.x = THREE.MathUtils.damp(prevX, targetBusX, 2.2, dt);
      const busSpeed = Math.abs(meadowBus.group.position.x - prevX);
      meadowBus.wheels.forEach((w) => {
        w.rotation.y += busSpeed * 2.2;
      });
    }

    // 4. Chickens (Day 6 circle, Day 12 silence & 5+2, Day 16 Seventh at mailbox, Day 21 Ending C escort circle)
    const distToCoop = garr.group.position.distanceTo(coopGroup.position);
    if (scaredCooldown > 0) scaredCooldown -= dt;
    if (screenState === 'playing' && !isGrounded && distToCoop < 3.6 && scaredCooldown <= 0) {
      scaredCooldown = 3;
      callbacksRef.current.onPlayerNearChickensFast?.();
    }

    if (simState.day === 12 && distToCoop < 4.5 && !day12SixthCluckTriggered) {
      day12SixthWatchTime += realDt;
      if (day12SixthWatchTime > 5.0) {
        day12SixthCluckTriggered = true;
        audioEngine.speakWhisper('kw', 'whisper', 'en-US');
      }
    }

    chickens.forEach((c, idx) => {
      const isSixth = idx === 5;
      const isSeventh = idx === 6;
      const baseA = chickenHomeAngles[idx];
      if (simState.ending === 'seventh') {
        // Ending C escort ring around bus stop
        c.position.x = 2.4 + Math.cos(baseA) * 2.8;
        c.position.z = 16.2 + Math.sin(baseA) * 2.4;
        c.lookAt(2.4, 0.4, 17.5);
      } else if (simState.day === 12 && simState.day12EyeActive) {
        // Silence during Day 12 eye event: all 7 stand frozen looking toward Plot #2
        c.lookAt(-2.75, 0.5, 1.5);
        c.position.y = 0;
      } else if (simState.day === 12 && simState.eventResolvedToday) {
        // Tail segment: 5 + 2 formation facing farmhouse at evening
        if (idx < 5) {
          c.position.x = 6.2 + idx * 0.75;
          c.position.z = -1.6;
        } else {
          c.position.x = 7.4 + (idx - 5) * 0.85;
          c.position.z = -2.6;
        }
        c.lookAt(0, 0.5, -8.5);
      } else if (simState.day === 16 && isSeventh) {
        // Day 16: Seventh hen stands beside mailbox watching and learning
        c.position.set(1.65, 0, -2.2);
        c.lookAt(garr.group.position.x, 0.4, garr.group.position.z);
      } else if (simState.day === 6 && isEvening && distToCoop > 5.5) {
        c.position.x = 7.8 + Math.cos(baseA) * 2.4;
        c.position.z = -1.6 + Math.sin(baseA) * 2.4;
        c.lookAt(7.8, 0, -1.6);
      } else {
        const wander = isSixth ? 0 : Math.sin(elapsed * 1.4 + idx) * 0.35;
        c.position.x = 7.8 + Math.cos(baseA) * 1.85 + wander;
        c.position.z = -1.8 + Math.sin(baseA) * 1.45;
        if (isSeventh) {
          c.lookAt(camera.position.x, 0.4, camera.position.z);
        } else if (simState.day >= 7 && !isSixth) {
          c.lookAt(garr.group.position.x, 0.4, garr.group.position.z);
        } else if (!isSixth) {
          c.rotation.y = elapsed * 0.3 + idx;
        }
        if (!isSixth) c.position.y = Math.abs(Math.sin(elapsed * 4 + idx)) * 0.04;
      }
    });

    // 5. Soil Eye Peeks (0.4s) & Day 12 47s Director's Cut Giant Eye & Day 14 Pond Eye
    for (let i = 0; i < 6; i++) {
      if (soilEyeTimers[i] > 0) {
        soilEyeTimers[i] -= dt;
        plotRigs[i].soilEye.visible = soilEyeTimers[i] > 0;
      }
    }

    const giantRig = plotRigs[1];
    const largeBedWorldPos = giantRig.group.position;
    if (simState.day === 12 && simState.day12EyeActive && screenState === 'playing') {
      day12EventTime += realDt;
      giantRig.giantEye.visible = true;

      // 0..1.5s: Sinusoidal earth breathing & 5 radial cracks + pearl light
      if (day12EventTime < 1.5) {
        giantRig.soilMesh.position.y = 0.19 + Math.sin(day12EventTime * 10) * 0.04;
        giantRig.cracksGroup.visible = day12EventTime > 0.55;
        giantRig.pearlGlowLight.intensity = day12EventTime > 0.9 ? 0.68 : 0;
        giantRig.giantEye.position.y = -0.85;
      }
      // 1.5..2.8s: 3-stage wet rise + warm cocoa SFX
      else if (day12EventTime < 2.8) {
        if (!day12CocoaPlayed) {
          day12CocoaPlayed = true;
          audioEngine.setEventSilenceDuck(true);
          audioEngine.playCocoaPourSfx(garr.group.position.z < -4);
        }
        const tRise = (day12EventTime - 1.5) / 1.3;
        giantRig.cracksGroup.visible = true;
        giantRig.pearlGlowLight.intensity = 0.72;
        giantRig.giantEye.position.y = THREE.MathUtils.lerp(-0.85, 1.32, tRise * tRise);
        giantRig.soilMesh.position.y = 0.28;
        giantRig.giantUpperLid.rotation.x = -0.15;
        giantRig.giantLowerLid.rotation.x = 0.12;
      }
      // 2.8s+: Hardstop beat -> Open wide -> Refocus -> Track player + velocity lead -> Blink & 4° Tilt
      else {
        if (!day12HardstopDone) {
          day12HardstopDone = true;
        }
        giantRig.cracksGroup.visible = true;
        giantRig.pearlGlowLight.intensity = 0.78;
        giantRig.giantEye.position.y = 1.32 + Math.sin(elapsed * 2.2) * 0.025;
        giantRig.giantUpperLid.rotation.x = THREE.MathUtils.damp(giantRig.giantUpperLid.rotation.x, -0.78, 8, dt);
        giantRig.giantLowerLid.rotation.x = THREE.MathUtils.damp(giantRig.giantLowerLid.rotation.x, 0.64, 8, dt);

        if (day12EventTime < 4.3) {
          // Refocus House -> Coop -> Pond
          const seg = Math.floor((day12EventTime - 2.8) / 0.5);
          if (seg === 0) giantRig.giantEye.lookAt(0, 2, -8.5);
          else if (seg === 1) giantRig.giantEye.lookAt(7.8, 1, -4.2);
          else giantRig.giantEye.lookAt(7.6, 0.5, 4.6);
          giantRig.giantPupil.scale.setScalar(0.7);
        } else {
          // Lock onto player + velocity lead vector!
          if (!day12ReadyNotified) {
            day12ReadyNotified = true;
            callbacksRef.current.onDay12EyePhase?.('ready_to_wave');
          }
          const leadX = garr.group.position.x + _v4.x * 0.35;
          const leadZ = garr.group.position.z + _v4.z * 0.35;
          giantRig.giantEye.lookAt(leadX, 1.15, leadZ);
          giantRig.giantPupil.scale.setScalar(1.0);

          // Gentle 4° tilt curiosity cue
          if (day12EventTime > 5.8 && day12EventTime < 7.2) {
            giantRig.giantEye.rotation.z += Math.sin((day12EventTime - 5.8) * Math.PI) * 0.07;
          }

          // Natural 4.2s blink cycle with 1-frame -25% saturation pulse
          const blinkPhase = (day12EventTime - 4.3) % 4.2;
          if (blinkPhase < 0.24) {
            giantRig.giantUpperLid.rotation.x = 0.05;
            giantRig.giantLowerLid.rotation.x = -0.05;
            blinkDesatPulse = 1.0;
          } else {
            blinkDesatPulse = Math.max(0, blinkDesatPulse - dt * 5);
          }

          // Check physical walk-away (> 7.2m from Large Bed triggers quiet Step Back)
          if (garr.group.position.distanceTo(largeBedWorldPos) > 7.2) {
            callbacksRef.current.onDay12EyePhase?.('stepped_back');
          } else if (day12EventTime >= 47) {
            callbacksRef.current.onDay12EyePhase?.('timed_out');
          }
        }
      }
    } else if (day12WaveAnimTime > 0) {
      // Branch A: Wave reaction — squint happily upward + recede quickly
      giantRig.giantEye.visible = true;
      giantRig.giantPupil.scale.setScalar(0.45);
      giantRig.giantLowerLid.rotation.x = 0.15;
      giantRig.giantUpperLid.rotation.x = -0.35;
      giantRig.giantEye.position.y = THREE.MathUtils.damp(giantRig.giantEye.position.y, -0.85, 3.2, dt);
      giantRig.pearlGlowLight.intensity = THREE.MathUtils.damp(giantRig.pearlGlowLight.intensity, 0, 4, dt);
    } else if (day12StepBackAnimTime > 0) {
      day12StepBackAnimTime = Math.max(0, day12StepBackAnimTime - dt);
      giantRig.giantEye.visible = day12StepBackAnimTime > 0.1;
      // Hooded top-down lid closure
      giantRig.giantUpperLid.rotation.x = THREE.MathUtils.damp(giantRig.giantUpperLid.rotation.x, 0.18, 6, dt);
      giantRig.giantEye.position.y = THREE.MathUtils.damp(giantRig.giantEye.position.y, -0.9, 3.5, dt);
      giantRig.cracksGroup.visible = false;
      giantRig.pearlGlowLight.intensity = 0;
    } else if (simState.day === 20 && !simState.eventResolvedToday && !simState.day20EyeChoice) {
      giantRig.giantEye.visible = true;
      giantRig.cracksGroup.visible = true;
      giantRig.pearlGlowLight.intensity = 0.65;
      giantRig.giantEye.position.y = 1.05 + Math.sin(elapsed * 1.8) * 0.03;
      giantRig.giantUpperLid.rotation.x = -0.68;
      giantRig.giantLowerLid.rotation.x = 0.52;
      giantRig.giantEye.lookAt(garr.group.position.x, 1.1, garr.group.position.z);
    } else {
      giantRig.giantEye.visible = false;
      giantRig.cracksGroup.visible = false;
      giantRig.pearlGlowLight.intensity = 0;
      giantRig.soilMesh.position.y = 0.19;
    }
    document.body.dataset.day12Eye = `${simState.day12EyeActive ? '1' : '0'}:${day12EventTime.toFixed(2)}:${giantRig.giantEye.visible ? '1' : '0'}:${giantRig.giantEye.position.y.toFixed(2)}`;
    document.body.dataset.greenhouse = greenhouseStealthScale.toFixed(2);
    document.body.dataset.playerPos = `${garr.group.position.x.toFixed(2)}:${garr.group.position.z.toFixed(2)}:${chordMoveActive ? '1' : '0'}`;

    warmWavePulse = Math.max(0, warmWavePulse - dt * 0.8);

    pond.pondEye.visible = simState.day === 14;
    if (pond.pondEye.visible) {
      const blink = Math.abs(Math.sin(elapsed * 0.9)) < 0.08 ? 0.1 : 1;
      pond.pondEye.scale.set(1, 1, blink);
    }

    // 6. Edge Silhouette
    const distSil = garr.group.position.distanceTo(edgeSilhouette.position);
    edgeSilhouette.visible = dread > 0.22 && distSil > 7.5;

    // 7. Markers & Golden Spores
    markers.forEach((m, idx) => {
      m.mesh.position.y = Math.sin(elapsed * 2.2 + idx) * 0.05;
    });

    if (sporeInst.count > 0) {
      for (let i = 0; i < sporeInst.count; i++) {
        const sp = sporeData[i];
        _v1.set(
          sp.x + Math.sin(elapsed * 0.45 + sp.phase) * 0.6,
          sp.y + Math.sin(elapsed * 0.8 + sp.phase) * 0.28,
          sp.z + Math.cos(elapsed * 0.4 + sp.phase) * 0.6
        );
        _quat.identity();
        const sc = 0.7 + Math.sin(elapsed * 2 + sp.phase) * 0.3;
        _scale.setScalar(sc);
        _mat4.compose(_v1, _quat, _scale);
        sporeInst.setMatrixAt(i, _mat4);
      }
      sporeInst.instanceMatrix.needsUpdate = true;
    }

    // 8. Post-Processing Uniforms & Render
    if (dreadPass) {
      dreadPass.uniforms.uTime.value = elapsed;
      dreadPass.uniforms.uDread.value = dread;
      const glitchPulse = dread > 0.45 && Math.sin(elapsed * 7.3) > 0.985 ? 1.0 : 0.0;
      dreadPass.uniforms.uGlitch.value = glitchPulse;
      dreadPass.uniforms.uDesaturate.value = blinkDesatPulse;
      dreadPass.uniforms.uWarmWave.value = warmWavePulse;
    }

    if (composer && !isSoftwareGl && (graphicsQuality === 'high' || graphicsQuality === 'ultra')) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  if (isSoftwareGl) {
    renderer.render(scene, camera);
    afterDraw(tick);
  } else {
    frameId = requestAnimationFrame(tick);
  }

  return {
    setGameState(sim, screen) {
      const plotsChanged = sim.plots !== simState.plots;
      const becameActiveEvent = !simState.day12EyeActive && sim.day12EyeActive;
      simState = sim;
      screenState = screen;
      if (plotsChanged) syncPlotsVisuals();
      if (becameActiveEvent) {
        day12EventTime = 0;
        day12HardstopDone = false;
        day12ReadyNotified = false;
        day12CocoaPlayed = false;
      }
      const sweaterMat = garr.sweaterMesh.material as THREE.MeshPhysicalMaterial;
      if (sim.sweaterRows >= 17) {
        sweaterMat.color.setHex(0xd48f9f);
      } else {
        sweaterMat.color.setHex(0xf0c2ca);
      }
    },
    setGraphicsQuality(q) {
      graphicsQuality = q;
      applyGraphicsSettings();
    },
    setKeyBindings(b) {
      keyBindings = b;
    },
    recenterCamera() {
      recenterActive = true;
    },
    triggerJump() {
      triggerJumpInternal();
    },
    triggerSoilEyePeek(plotId) {
      if (plotId >= 0 && plotId < 6) {
        soilEyeTimers[plotId] = 0.55;
      }
    },
    triggerScreenShake(amount) {
      screenShakeTrauma = Math.min(1, screenShakeTrauma + amount);
    },
    triggerDay12WaveAnim() {
      day12WaveAnimTime = 1.65;
      warmWavePulse = 1.0;
      audioEngine.setEventSilenceDuck(false);
    },
    triggerDay12StepBackAnim() {
      day12StepBackAnimTime = 1.4;
      audioEngine.setEventSilenceDuck(false);
    },
    setVirtualMove(x, z) {
      virtualMoveX = x;
      virtualMoveZ = z;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputState);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
