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
  computeMilestoneChoreography,
  computeShadowConfig,
  normalizeWorldToMinimap,
} from '../game/gameLogic';
import {
  getInteriorArithmetic,
  isThirdHouseOnMinimap,
  isThirdHouseVisible,
} from '../game/interiors';
import {
  GameScreenState,
  GameSimulationState,
  GraphicsQuality,
  HudPatternId,
  InteractionTargetKind,
  InteriorId,
  KeyBindings,
  MinimapDot,
  WorldPromptData,
} from '../game/types';
import { audioEngine } from '../audio/AudioEngine';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BusRig,
  ChickenRig,
  createBarnGroup,
  createBioluminescentMarker,
  createBusStopGroup,
  createChickenModel,
  createElderberryBush,
  createFarmhouseGroup,
  createFarmPlotGroup,
  createGarrModel,
  createGreenhouseGroup,
  createInteriorDioramaGroup,
  createMeadowBusGroup,
  createMilaModel,
  createPondGroup,
  createPukhlyaHouseGroup,
  createPukhlyaModel,
  createThirdHouseGroup,
  FarmhouseRig,
  GarrRig,
  GreenhouseRig,
  InteriorDioramaRig,
  MilaRig,
  PlotRig,
  PondRig,
  PukhlyaRig,
  ThirdHouseRig,
} from './models';
import {
  computeBeeSwarmBlend,
  computeBeeTargetCoords,
  computeBlinkEnvelope,
  computeGaitProfile,
} from './characterMotion';
import { mergeStaticGroupByMaterial } from './geometryUtils';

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
  onWorldPromptUpdate?: (prompt: WorldPromptData) => void;
  onMinimapUpdate?: (dots: MinimapDot[]) => void;
  onPlayerNearChickensFast?: () => void;
  onDay12EyePhase?: (phase: 'rising' | 'ready_to_wave' | 'stepped_back' | 'timed_out') => void;
  onInteriorItemClick?: (itemId: string) => void;
}

export interface ExternalSceneState {
  isMobile?: boolean;
  inputMode?: 'touch' | 'keyboard';
  reducedShake?: boolean;
}

export interface SceneExternalBridge {
  setGameState: (sim: GameSimulationState, screen: GameScreenState) => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setKeyBindings: (bindings: KeyBindings) => void;
  setPattern: (pattern: HudPatternId) => void;
  setDreadOverride: (val: number | null) => void;
  enterInterior: (id: InteriorId) => void;
  exitInterior: () => void;
  highlightInteriorItem: (itemId: string) => void;
  triggerPattern: () => void;
  syncExternalState: (patch: ExternalSceneState) => void;
  recenterCamera: () => void;
  triggerJump: () => void;
  triggerNearestInteract: () => void;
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
  let isMobileViewport = typeof window !== 'undefined' ? window.innerWidth < 1024 : false;
  let reducedShake = false;
  let dreadOverride: number | null = null;
  let activePattern: HudPatternId = 'triangle';
  const lastWorldPrompt: WorldPromptData = { visible: false, screenX: -999, screenY: -999, label: '' };
  let lastMinimapNx = 99;
  let lastMinimapNz = 99;
  let lastMinimapDay = -1;
  const windTimeUniform = { value: 0 };

  const attachWindSway = (mat: THREE.MeshStandardMaterial, swayAmp: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWindTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float windSeed = float(gl_InstanceID) * 0.7;
           #else
             float windSeed = (modelMatrix[3][0] + modelMatrix[3][2]) * 0.45;
           #endif
           float swayFactor = clamp(position.y * 0.35, 0.0, 1.0);
           transformed.x += sin(uWindTime * 1.9 + position.z * 2.5 + windSeed) * ${swayAmp.toFixed(3)} * swayFactor;
           transformed.z += cos(uWindTime * 1.5 + position.x * 2.1 + windSeed * 0.8) * ${(swayAmp * 0.65).toFixed(3)} * swayFactor;`
        );
    };
  };

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.76;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = !isSoftwareGl && (graphicsQuality === 'high' || graphicsQuality === 'ultra');
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0xb8d4e3);
  scene.background = skyColor.clone();
  scene.fog = new THREE.FogExp2(0xb8d4e3, 0.015);

  // Proposal #1: Atmospheric Gradient SkyDome (Zenith <-> Horizon matched seamlessly to FogExp2)
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color(0x7aa9cc) },
    uHorizonColor: { value: skyColor.clone() },
    uWarmBand: { value: 0.22 },
  };
  const skyDomeMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform float uWarmBand;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uZenithColor, pow(h, 0.58));
        float horizonGlow = exp(-abs(vDir.y) * 9.5) * uWarmBand;
        col += vec3(0.95, 0.72, 0.45) * horizonGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(88, 24, 16), skyDomeMat);
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  const freezeStaticMatrices = (root: THREE.Object3D) => {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      obj.matrixAutoUpdate = false;
    });
  };

  // Studio environment reflections (RoomEnvironment PMREM — restrained intensity for matte watercolor depth)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.24;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    46,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.1,
    180
  );
  if (initialScreen === 'title') {
    camera.position.set(1.52, 2.05, 4.95);
  } else {
    camera.position.set(0, 8.5, 13.5);
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  if (initialScreen === 'title') {
    controls.target.set(-0.68, 0.96, 1.88);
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
  const hemiLight = new THREE.HemisphereLight(0xaad0ee, 0x3b3024, 0.36);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffddb0, 1.08);
  keyLight.position.set(16, 22, 12);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -20;
  keyLight.shadow.camera.right = 20;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 65;
  keyLight.shadow.bias = -0.00035;
  keyLight.shadow.normalBias = 0.014;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0x86a6e6, 0.28);
  rimLight.position.set(-14, 12, -16);
  scene.add(rimLight);

  const playerLantern = new THREE.PointLight(0xffc675, 0.38, 10, 2);
  playerLantern.position.set(0, 2.2, 0);
  scene.add(playerLantern);

  const porchLight = new THREE.PointLight(0xf5a94c, 0.52, 11, 2);
  porchLight.position.set(0, 3.1, -3.2);
  scene.add(porchLight);

  // Subtle God Rays light cones (High/Ultra only, non-glowing)
  const godRaysGroup = new THREE.Group();
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xf7d8a3,
    transparent: true,
    opacity: 0.032,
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

  // Terrain & Gravel Path (PBR with normal/bump maps, rich matte pigments)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6d5,
    map: tex.grassColor,
    bumpMap: tex.grassBump,
    bumpScale: 0.055,
    roughness: 0.96,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(75, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const pathMat = new THREE.MeshStandardMaterial({
    color: 0xd4cdc5,
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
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
  attachWindSway(canopyMat, 0.026);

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

  interface DirectionalShadowCaster {
    mesh: THREE.Mesh;
    sourceGroup: THREE.Object3D;
    baseWidth: number;
    baseLength: number;
    isTree: boolean;
    isPlayer: boolean;
    curDirX: number;
    curDirZ: number;
  }
  const shadowCasters: DirectionalShadowCaster[] = [];
  const dirShadowGeo = new THREE.PlaneGeometry(1, 1);
  dirShadowGeo.rotateX(-Math.PI / 2);
  dirShadowGeo.translate(0, 0, 0.5);
  const dirShadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    color: 0x0f0d1c,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const registerShadowCaster = (
    sourceGroup: THREE.Object3D,
    baseWidth: number,
    baseLength: number,
    isTree = false,
    isPlayer = false
  ) => {
    const mesh = new THREE.Mesh(dirShadowGeo, dirShadowMat);
    mesh.position.set(sourceGroup.position.x, 0.014, sourceGroup.position.z);
    mesh.scale.set(baseWidth, 1, baseLength);
    scene.add(mesh);
    shadowCasters.push({
      mesh,
      sourceGroup,
      baseWidth,
      baseLength,
      isTree,
      isPlayer,
      curDirX: -0.7,
      curDirZ: -0.7,
    });
  };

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
    registerShadowCaster(lod, 2.3 * s, 3.6 * s, true, false);
  }
  scene.add(treesGroup);

  // InstancedMesh Split-Rail Fence + Finial Caps along outer pasture
  const fenceCount = 28;
  const fencePostGeo = new THREE.BoxGeometry(0.14, 1.05, 0.14);
  fencePostGeo.translate(0, 0.525, 0);
  const fenceRailGeo = new THREE.BoxGeometry(2.15, 0.11, 0.08);
  const fenceCapGeo = new THREE.ConeGeometry(0.13, 0.14, 4);
  fenceCapGeo.rotateY(Math.PI / 4);
  const fencePostInst = new THREE.InstancedMesh(fencePostGeo, trunkMat, fenceCount);
  const fenceRailInst = new THREE.InstancedMesh(fenceRailGeo, trunkMat, fenceCount);
  const fenceCapInst = new THREE.InstancedMesh(
    fenceCapGeo,
    new THREE.MeshStandardMaterial({ color: 0x5c4028, normalMap: tex.woodNormal, roughness: 0.78 }),
    fenceCount
  );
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
    _v1.set(fx, 1.11, fz);
    _mat4.compose(_v1, _quat, _scale);
    fenceCapInst.setMatrixAt(fIdx, _mat4);
    _v1.set(fx, 0.65, fz);
    _mat4.compose(_v1, _quat, _scale);
    fenceRailInst.setMatrixAt(fIdx, _mat4);
    fIdx++;
  }
  fencePostInst.instanceMatrix.needsUpdate = true;
  fenceRailInst.instanceMatrix.needsUpdate = true;
  fenceCapInst.instanceMatrix.needsUpdate = true;
  fencePostInst.computeBoundingSphere();
  fenceRailInst.computeBoundingSphere();
  fenceCapInst.computeBoundingSphere();
  scene.add(fencePostInst, fenceRailInst, fenceCapInst);

  // Instanced Grass Tufts & Meadow Wildflowers (zero-map batching)
  const grassCount = 260;
  const bladeGeo = new THREE.ConeGeometry(0.055, 0.28, 4);
  bladeGeo.translate(0, 0.14, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x557f45, roughness: 0.9 });
  attachWindSway(bladeMat, 0.045);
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
  attachWindSway(reedMat, 0.055);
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
  attachWindSway(fernMat, 0.038);
  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  for (let i = 0; i < fernCount; i++) {
    const cluster = i % 3;
    const base = cluster === 0 ? [-11.8, -6.2] : cluster === 1 ? [12.4, 1.5] : [-9.8, 2.2];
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

  // Proposal #2: Batched InstancedMesh Meadow Clover Cushions (1 draw call, frozen static transforms)
  const cloverCount = 96;
  const cloverGeo = new THREE.DodecahedronGeometry(0.14, 0);
  cloverGeo.scale(1.35, 0.35, 1.2);
  cloverGeo.translate(0, 0.04, 0);
  const cloverMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const cloverInst = new THREE.InstancedMesh(cloverGeo, cloverMat, cloverCount);
  cloverInst.receiveShadow = true;
  for (let i = 0; i < cloverCount; i++) {
    const rad = 3.2 + ((i * 23) % 135) / 10;
    const ang = i * 2.17;
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const onPath = Math.abs(cx) < 1.75 && cz > -5.5;
    const inPond = Math.hypot((cx - 7.6) / 4.0, (cz - 4.6) / 3.1) < 1.05;
    const inBed = cx > -6.8 && cx < -1.4 && cz > 0.2 && cz < 8.6;
    _v1.set(cx, 0, cz);
    _euler.set(0, ang, 0);
    _quat.setFromEuler(_euler);
    const csc = onPath || inPond || inBed ? 0 : 0.78 + (i % 4) * 0.16;
    _scale.set(csc, csc, csc);
    _mat4.compose(_v1, _quat, _scale);
    cloverInst.setMatrixAt(i, _mat4);
    _color.setHSL(0.31 + (i % 3) * 0.018, 0.32, 0.34 + (i % 4) * 0.035);
    cloverInst.setColorAt(i, _color);
  }
  cloverInst.instanceMatrix.needsUpdate = true;
  if (cloverInst.instanceColor) cloverInst.instanceColor.needsUpdate = true;
  cloverInst.computeBoundingSphere();
  scene.add(cloverInst);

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

  // Proposal #2: Batched InstancedMesh Drifting Meadow Blossom Petals (1 draw call, zero-GC animation)
  const petalCount = 32;
  const petalGeo = new THREE.PlaneGeometry(0.11, 0.065);
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const petalData = Array.from({ length: petalCount }, (_, i) => ({
    x: Math.sin(i * 5.7) * 14.5,
    y: 1.2 + (i % 7) * 0.48,
    z: Math.cos(i * 4.3) * 14.5,
    phase: i * 0.65,
    speed: 0.35 + (i % 4) * 0.12,
  }));
  for (let i = 0; i < petalCount; i++) {
    _color.setHex(i % 3 === 0 ? 0xf2b5c4 : i % 3 === 1 ? 0xefe3cb : 0xc2d4a5);
    petalInst.setColorAt(i, _color);
  }
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
  petalInst.frustumCulled = false;
  scene.add(petalInst);

  // Proposal #1 (Visuals): Instanced Warm Chimney Smoke Plumes (Farmhouse & Pukhlya Chimneys)
  const smokeCount = 24;
  const smokeGeo = new THREE.SphereGeometry(0.18, 7, 6);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xeae1d3,
    roughness: 0.96,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
  const smokeData = Array.from({ length: smokeCount }, (_, i) => ({
    chimney: i < 16 ? 0 : 1,
    phase: (i / smokeCount) * 6.0,
    driftAngle: i * 1.37,
  }));
  smokeInst.frustumCulled = false;
  scene.add(smokeInst);

  // Proposal #1 (Visuals): Evening/Dread Fluttering Lantern Moths (near Garr's lantern & porch)
  const mothCount = 14;
  const mothGeo = new THREE.PlaneGeometry(0.085, 0.055);
  const mothMat = new THREE.MeshBasicMaterial({
    color: 0xf4dfba,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  const mothInst = new THREE.InstancedMesh(mothGeo, mothMat, mothCount);
  const mothData = Array.from({ length: mothCount }, (_, i) => ({
    anchorPorch: i >= 8,
    radius: 0.42 + (i % 4) * 0.16,
    speed: 2.6 + (i % 5) * 0.45,
    phase: i * 0.92,
  }));
  mothInst.frustumCulled = false;
  scene.add(mothInst);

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

  // Soft Ground Contact Shadows under structures so silhouettes always anchor to the meadow
  const structureShadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const addGroundShadow = (x: number, z: number, sx: number, sz: number, rotY = 0) => {
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), structureShadowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.rotation.z = rotY;
    disc.position.set(x, 0.015, z);
    scene.add(disc);
  };
  addGroundShadow(0, -8.0, 9.2, 8.4); // Farmhouse + porch
  addGroundShadow(-14.2, -4.4, 6.4, 5.6, 0.45); // Neighbor cottage
  addGroundShadow(7.8, -4.2, 4.4, 3.8); // Coop
  addGroundShadow(-13.5, -10.5, 5.2, 4.6); // Greenhouse
  addGroundShadow(13.8, -6.5, 5.4, 4.6); // Pukhlya House
  addGroundShadow(4.8, -10.5, 5.8, 5.0); // Barn
  addGroundShadow(2.4, 17.5, 4.6, 3.6); // Bus stop

  // Neighbor Cottage (textured muted dusty-rose plaster + timber trim + warm amber window)
  const milaCottage = new THREE.Group();
  milaCottage.position.set(-14.2, 0, -4.4);
  milaCottage.rotation.y = 0.45;
  const mcWalls = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.5, 3.6),
    new THREE.MeshStandardMaterial({
      color: 0xc9a8b2,
      normalMap: tex.stoneNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.92,
    })
  );
  mcWalls.position.y = 1.25;
  mcWalls.castShadow = true;
  mcWalls.receiveShadow = true;
  const mcPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(4.45, 0.32, 3.85),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.stoneColor, normalMap: tex.stoneNormal, roughness: 0.9 })
  );
  mcPlinth.position.y = 0.16;
  mcPlinth.receiveShadow = true;
  const mcDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.55, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.woodColor, normalMap: tex.woodNormal, roughness: 0.85 })
  );
  mcDoor.position.set(-0.65, 0.95, 1.81);
  const mcWinFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.82, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x4b3220, roughness: 0.85 })
  );
  mcWinFrame.position.set(0.85, 1.38, 1.81);
  const mcWinMat = new THREE.MeshStandardMaterial({
    color: 0xc99648,
    emissive: 0x8f4e16,
    emissiveIntensity: 0.08,
    roughness: 0.34,
  });
  const mcWinGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.66, 0.12),
    mcWinMat
  );
  mcWinGlass.position.set(0.85, 1.38, 1.82);
  const mcRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.4, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: 0x855567, roughness: 0.78 })
  );
  mcRoof.rotation.y = Math.PI / 4;
  mcRoof.position.y = 3.35;
  mcRoof.castShadow = true;
  milaCottage.add(mcPlinth, mcWalls, mcDoor, mcWinFrame, mcWinGlass, mcRoof);
  scene.add(milaCottage);

  // Warm Ambient Ground Light-Pools under Porch, Mila's Window & Apiary (Zero extra PointLight cost)
  const warmSpillMat = new THREE.MeshBasicMaterial({
    map: tex.warmSpillAlpha,
    color: 0xe6a149,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const addWarmLightSpill = (x: number, z: number, sx: number, sz: number) => {
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), warmSpillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(x, 0.019, z);
    scene.add(spill);
    return spill;
  };
  addWarmLightSpill(0, -4.1, 4.6, 3.8);
  addWarmLightSpill(-12.7, -2.5, 3.6, 3.2);
  addWarmLightSpill(12.2, -4.4, 3.8, 3.4);

  // Beehives near Pukhlya (coiled skep normal map + timber bases + batched orbiting honeybee swarm)
  const hivesGroup = new THREE.Group();
  hivesGroup.position.set(11.5, 0, -4.5);
  const hiveMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad5e,
    normalMap: tex.beehiveWickerNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.82,
  });
  const hiveStandMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    normalMap: tex.woodNormal,
    roughness: 0.86,
  });
  for (let i = 0; i < 3; i++) {
    const hx = (i - 1) * 1.1;
    const hz = (i % 2) * 0.4;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.95), hiveStandMat);
    stand.position.set(hx, 0.08, hz);
    stand.castShadow = true;
    const hive = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.72, 14), hiveMat);
    hive.position.set(hx, 0.5, hz);
    hive.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.24, 14), hiveMat);
    cap.position.set(hx, 0.96, hz);
    cap.castShadow = true;
    hivesGroup.add(stand, hive, cap);
  }
  scene.add(hivesGroup);

  const beeCount = 28;
  const beeGeo = new THREE.SphereGeometry(0.036, 7, 5);
  beeGeo.scale(1.4, 0.88, 0.88);
  const beeMat = new THREE.MeshStandardMaterial({
    color: 0xf0be43,
    emissive: 0x6b4708,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  const beeSwarmInst = new THREE.InstancedMesh(beeGeo, beeMat, beeCount);
  const beeData = Array.from({ length: beeCount }, (_, i) => ({
    hiveIdx: i % 3,
    radius: 0.54 + (i % 4) * 0.14,
    speed: 1.7 + (i % 5) * 0.35,
    yBase: 0.55 + (i % 6) * 0.12,
    phase: i * 1.15,
  }));
  beeSwarmInst.frustumCulled = false;
  scene.add(beeSwarmInst);

  // Proposal #1 (Visuals): Pooled Warm Cedar Smoke Plumes emitted from Pukhlya's Brass Bee Smoker
  const smokerPuffCount = 12;
  const smokerPuffGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const smokerPuffMat = new THREE.MeshStandardMaterial({
    color: 0xeee5d5,
    roughness: 0.94,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const smokerPuffInst = new THREE.InstancedMesh(smokerPuffGeo, smokerPuffMat, smokerPuffCount);
  smokerPuffInst.frustumCulled = false;
  scene.add(smokerPuffInst);
  const smokerNozzleWorld = new THREE.Vector3(10.3, 0.9, -2.0);
  let beePlayerOrbitBlend = 0;
  let pukhlyaGreetTimer = 0;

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

  // Instanced Wrought-Iron & Cedar Plot Corner Stakes (24 corners across 6 beds = 1 draw call)
  const plotStakeCount = plotPositions.length * 4;
  const plotStakeGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.34, 6);
  plotStakeGeo.translate(0, 0.17, 0);
  const plotStakeMat = new THREE.MeshStandardMaterial({
    color: 0x3b3532,
    normalMap: tex.woodNormal,
    roughness: 0.64,
    metalness: 0.42,
  });
  const plotStakeInst = new THREE.InstancedMesh(plotStakeGeo, plotStakeMat, plotStakeCount);
  plotStakeInst.castShadow = true;
  let psIdx = 0;
  plotPositions.forEach(([px, pz], pIdx) => {
    const rx = pIdx === 1 ? 1.12 : 0.96;
    const rz = pIdx === 1 ? 1.12 : 0.96;
    const corners: [number, number][] = [
      [-rx, -rz],
      [rx, -rz],
      [-rx, rz],
      [rx, rz],
    ];
    corners.forEach(([cx, cz]) => {
      _v1.set(px + cx, 0, pz + cz);
      _quat.identity();
      _scale.setScalar(1);
      _mat4.compose(_v1, _quat, _scale);
      plotStakeInst.setMatrixAt(psIdx++, _mat4);
    });
  });
  plotStakeInst.instanceMatrix.needsUpdate = true;
  plotStakeInst.computeBoundingSphere();
  scene.add(plotStakeInst);

  // Pond & Pier + Live Ripple Water Shader + Instanced Lily Pads & Lotus Blossoms (1 draw call each)
  const pond: PondRig = createPondGroup(tex);
  pond.group.position.set(7.6, 0, 4.6);
  const pondWaterMat = pond.waterMesh.material as THREE.MeshPhysicalMaterial;
  pondWaterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         varying vec2 vPondPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vPondPos = position.xy;
         float pRad = length(position.xy);
         float ripple = sin(position.x * 3.8 + uWindTime * 2.1) * cos(position.y * 3.8 - uWindTime * 1.7) * 0.014;
         transformed.z += ripple * smoothstep(3.25, 0.4, pRad);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         varying vec2 vPondPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float crest = pow(max(0.0, sin(vPondPos.x * 5.2 + uWindTime * 2.2) * cos(vPondPos.y * 5.2 - uWindTime * 1.8)), 5.0);
         float rimFoam = smoothstep(2.75, 3.22, length(vPondPos));
         totalEmissiveRadiance += vec3(0.12, 0.21, 0.23) * crest + vec3(0.14, 0.18, 0.2) * rimFoam * (0.45 + 0.35 * sin(uWindTime * 1.6 + vPondPos.x * 4.0));`
      );
  };
  scene.add(pond.group);

  const lilyPadCount = 14;
  const lilyPadGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.02, 12, 1, false, 0, Math.PI * 1.82);
  const lilyPadMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.42,
    clearcoat: 0.28,
  });
  const lilyPadInst = new THREE.InstancedMesh(lilyPadGeo, lilyPadMat, lilyPadCount);
  const lotusGeo = new THREE.DodecahedronGeometry(0.068, 0);
  const lotusMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.38,
    sheen: 0.45,
  });
  const lotusBloomInst = new THREE.InstancedMesh(lotusGeo, lotusMat, lilyPadCount);
  for (let i = 0; i < lilyPadCount; i++) {
    const a = (i / lilyPadCount) * Math.PI * 2 + 0.35;
    const lr = 1.05 + (i % 3) * 0.58;
    const lx = 7.6 + Math.cos(a) * lr;
    const lz = 4.6 + Math.sin(a) * lr * 0.78;
    _v1.set(lx, 0.062, lz);
    _euler.set(0, a * 1.7, 0);
    _quat.setFromEuler(_euler);
    const lsc = 0.78 + (i % 4) * 0.16;
    _scale.set(lsc, 1, lsc);
    _mat4.compose(_v1, _quat, _scale);
    lilyPadInst.setMatrixAt(i, _mat4);
    _color.setHSL(0.31 + (i % 3) * 0.02, 0.38, 0.32 + (i % 4) * 0.035);
    lilyPadInst.setColorAt(i, _color);

    // Every alternate pad carries a pastel lotus blossom
    _v1.set(lx + 0.04, 0.115, lz - 0.02);
    _scale.setScalar(i % 2 === 0 ? 0.92 + (i % 3) * 0.14 : 0);
    _mat4.compose(_v1, _quat, _scale);
    lotusBloomInst.setMatrixAt(i, _mat4);
    _color.setHex(i % 4 === 0 ? 0xe89eb3 : 0xf4e6d8);
    lotusBloomInst.setColorAt(i, _color);
  }
  lilyPadInst.instanceMatrix.needsUpdate = true;
  if (lilyPadInst.instanceColor) lilyPadInst.instanceColor.needsUpdate = true;
  lilyPadInst.computeBoundingSphere();
  lotusBloomInst.instanceMatrix.needsUpdate = true;
  if (lotusBloomInst.instanceColor) lotusBloomInst.instanceColor.needsUpdate = true;
  lotusBloomInst.computeBoundingSphere();
  scene.add(lilyPadInst, lotusBloomInst);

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

  const chickens: ChickenRig[] = [];
  const chickenHomeAngles: number[] = [];
  for (let i = 0; i < 7; i++) {
    const c = createChickenModel(i, tex);
    const a = (i / 7) * Math.PI * 2;
    if (i === 5) {
      c.group.position.set(5.45, 0, -2.55);
      c.group.rotation.y = 0.65;
    } else {
      c.group.position.set(7.8 + Math.cos(a) * 1.9, 0, -2.0 + Math.sin(a) * 1.5);
    }
    scene.add(c.group);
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

  // Elder Pukhlya's House (near beehives) & Barn/Workshop ("Сарай")
  const pukhlyaHouse = createPukhlyaHouseGroup(tex);
  pukhlyaHouse.position.set(13.8, 0, -6.5);
  scene.add(pukhlyaHouse);

  const barnGroup = createBarnGroup(tex);
  barnGroup.position.set(4.8, 0, -10.5);
  scene.add(barnGroup);

  // Elderberry Bush (Days 1-14 & Ending B) <-> The Third House (Day 15+, hidden from map)
  const elderberryBush = createElderberryBush(tex);
  elderberryBush.position.set(-7.6, 0, -7.8);
  scene.add(elderberryBush);

  const thirdHouse: ThirdHouseRig = createThirdHouseGroup(tex);
  thirdHouse.group.position.set(-7.6, 0, -8.2);
  thirdHouse.group.visible = isThirdHouseVisible(simState);
  elderberryBush.visible = !thirdHouse.group.visible;
  scene.add(thirdHouse.group);

  // Live 3D Warm-Lit Interior Room Stage
  const interiorRig: InteriorDioramaRig = createInteriorDioramaGroup(tex);
  scene.add(interiorRig.group);
  let activeInteriorId: InteriorId | null = null;
  let highlightedInteriorItemId: string | null = null;
  let interiorNeedleTimer = 0;
  let savedOutdoorCamPos: THREE.Vector3 | null = null;
  let savedOutdoorTarget: THREE.Vector3 | null = null;
  let savedOutdoorPlayerPos: THREE.Vector3 | null = null;
  let savedOutdoorPlayerYaw = 0;
  let lastArrivalKey = '';

  // Overhauled Bus Stop & Day 21 Vintage Meadow Bus
  const busStop = createBusStopGroup(tex);
  busStop.position.set(2.4, 0, 17.5);
  busStop.rotation.y = -Math.PI / 2;
  scene.add(busStop);

  // Register dynamic directional shadow silhouettes for structures and characters
  registerShadowCaster(farmhouse.group, 5.4, 4.4, false, false);
  registerShadowCaster(milaCottage, 3.8, 3.4, false, false);
  registerShadowCaster(pukhlyaHouse, 3.8, 3.4, false, false);
  registerShadowCaster(barnGroup, 4.2, 3.6, false, false);
  registerShadowCaster(coopGroup, 2.5, 2.4, false, false);
  registerShadowCaster(greenhouse.group, 3.2, 2.8, false, false);
  registerShadowCaster(busStop, 2.8, 2.4, false, false);
  registerShadowCaster(garr.group, 0.95, 1.45, false, true);
  registerShadowCaster(mila.group, 0.95, 1.45, false, false);
  registerShadowCaster(pukhlya.group, 1.1, 1.5, false, false);

  const meadowBus: BusRig = createMeadowBusGroup(tex);
  meadowBus.group.position.set(12.5, 0, 19.8);
  meadowBus.group.visible = false;
  scene.add(meadowBus.group);

  // Reserve #4 & Proposal #2 (Performance): Merge static building sub-meshes by shared material
  mergeStaticGroupByMaterial(
    farmhouse.group,
    new Set<THREE.Object3D>([
      farmhouse.cellarDoor,
      farmhouse.cellarGlowStrip,
      farmhouse.cellarLight,
      farmhouse.chimneyShadowAnom,
    ])
  );
  mergeStaticGroupByMaterial(milaCottage);
  mergeStaticGroupByMaterial(pukhlyaHouse);
  mergeStaticGroupByMaterial(barnGroup);
  mergeStaticGroupByMaterial(coopGroup);
  mergeStaticGroupByMaterial(hivesGroup);

  // Freeze immutable static environment transform matrices to save per-frame CPU overhead
  [
    ground,
    mainPath,
    treesGroup,
    fencePostInst,
    fenceRailInst,
    fenceCapInst,
    grassInst,
    flowerInst,
    reedInst,
    pebbleInst,
    fernInst,
    cloverInst,
    plotStakeInst,
    lilyPadInst,
    lotusBloomInst,
    milaCottage,
    hivesGroup,
    coopGroup,
    pukhlyaHouse,
    barnGroup,
    busStop,
    mailboxGroup,
  ].forEach(freezeStaticMatrices);

  // Day 21 Ending A ("Урожай") Instanced Subsurface Plot Eyes
  const harvestEyeCount = 108;
  const harvestEyeGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const harvestEyeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8dcc8,
    roughness: 0.18,
    clearcoat: 1.0,
    emissive: 0x2b1218,
    emissiveIntensity: 0.06,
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
  const markers: Array<{ mesh: THREE.Group; kind: InteractionTargetKind; id?: number; label: string; hitMesh: THREE.Mesh }> = [];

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
    marker.position.set(pos[0], pos[1], pos[2] + (kind === 'plot' ? (id === 1 ? 1.54 : 1.36) : 0));
    scene.add(marker);
    markers.push({ mesh: marker, kind, id, label, hitMesh });
  }

  plotPositions.forEach(([px, pz], idx) => {
    registerInteractable([px, 0, pz], [2.4, 1.4, 2.4], 'plot', `Plot ${idx + 1}`, 0xa63a5a, idx);
  });
  registerInteractable([7.6, 0, 4.6], [5.8, 1.5, 5.0], 'pond', 'Pond', 0x227890);
  registerInteractable([7.8, 0, -2.5], [4.2, 2.0, 4.0], 'coop', 'Chicken Coop', 0xa67022);
  registerInteractable([-7.8, 0, 0.5], [1.6, 2.2, 1.6], 'mila', 'Mila', 0xa63c62);
  registerInteractable([10.0, 0, -2.2], [2.0, 2.4, 2.0], 'pukhlya', 'Elder Pukhlya', 0x9c651c);
  registerInteractable([2.3, 0, -2.5], [1.3, 1.8, 1.3], 'mailbox', 'Mailbox', 0xa62f46);
  registerInteractable([1.9, 0.35, -5.1], [1.5, 1.6, 1.5], 'porch_chair', 'Porch Hearth', 0xb36c1e);
  registerInteractable([0, 0, -5.8], [1.5, 2.2, 1.2], 'hero_house', 'Farmhouse Door', 0xc98b44);
  registerInteractable([-13.5, 0, -2.5], [1.5, 2.0, 1.4], 'mila_house', "Mila's Cottage", 0xb85a76);
  registerInteractable([13.2, 0, -4.6], [1.5, 2.0, 1.4], 'pukhlya_house', "Pukhlya's House", 0xb8762c);
  registerInteractable([4.8, 0, -8.4], [2.0, 2.2, 1.4], 'barn', 'Barn Workshop', 0x8c5a32);
  registerInteractable([-7.6, 0, -6.0], [2.4, 2.2, 2.0], 'third_house', 'Third House', 0x8f6742);
  registerInteractable([-3.85, 0, -8.0], [1.8, 1.4, 2.0], 'cellar', 'Cellar Hatch', 0xad5218);
  registerInteractable([-13.5, 0, -10.5], [3.5, 2.8, 3.2], 'greenhouse', 'Greenhouse', 0x3b7a5e);
  registerInteractable([2.4, 0, 17.5], [3.4, 2.4, 2.5], 'bus_stop', 'Bus Stop', 0x526b8c);
  const milaInteract = markers.find((m) => m.kind === 'mila') ?? null;
  const thirdHouseInteract = markers.find((m) => m.kind === 'third_house') ?? null;

  // Post-processing Composer (GPU High/Ultra only): Bloom reduced 80% & high threshold for pastel clarity
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let dreadPass: ShaderPass | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || 1280, container.clientHeight || 720),
      0.02, // 80% reduced bloom strength (was 0.10)
      0.16, // tight halo radius
      0.985 // strict threshold so walls, sky, and soil never bloom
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
    roughness: 0.48,
    sheen: 0.3,
  });
  const bloomReadyMat = new THREE.MeshPhysicalMaterial({
    color: 0xc96985,
    emissive: 0x360d19,
    emissiveIntensity: 0.06,
    roughness: 0.42,
    clearcoat: 0.2,
  });
  const weirdReadyMat = new THREE.MeshPhysicalMaterial({
    color: 0xcdb6a8,
    emissive: 0x3d0d1a,
    emissiveIntensity: 0.07,
    roughness: 0.34,
    clearcoat: 0.45,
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
  let curMoveSpeed = 0;
  let prevGarrYaw = Math.PI;
  let interactReachTimer = 0;
  let screenShakeTrauma = 0;
  let recenterActive = false;
  let scaredCooldown = 0;

  // Day 12 Real-time Event Choreography & Day 7 Pre-Freeze Sequence State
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
  let day7SequenceTimer = 0;
  let day7FootstepTimer = 0;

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
    cloverInst.count = graphicsQuality === 'low' ? 24 : graphicsQuality === 'medium' ? 56 : cloverCount;
    beeSwarmInst.count = graphicsQuality === 'low' ? 10 : graphicsQuality === 'medium' ? 16 : beeCount;
    smokerPuffInst.count = graphicsQuality === 'low' ? 4 : graphicsQuality === 'medium' ? 8 : smokerPuffCount;
    sporeInst.count = graphicsQuality === 'low' ? 0 : graphicsQuality === 'medium' ? 24 : sporeCount;
    petalInst.count = graphicsQuality === 'low' ? 0 : graphicsQuality === 'medium' ? 14 : petalCount;
    smokeInst.count = graphicsQuality === 'low' ? 0 : graphicsQuality === 'medium' ? 12 : smokeCount;
    mothInst.count = graphicsQuality === 'low' ? 0 : graphicsQuality === 'medium' ? 6 : mothCount;
    lilyPadInst.count = graphicsQuality === 'low' ? 6 : lilyPadCount;
    lotusBloomInst.count = graphicsQuality === 'low' ? 4 : lilyPadCount;
    fenceCapInst.visible = graphicsQuality !== 'low';
    if (bloomPass) {
      bloomPass.enabled = !isSoftwareGl && isHighOrUltra;
      bloomPass.strength = graphicsQuality === 'ultra' ? 0.034 : 0.02;
      bloomPass.threshold = 0.985;
      bloomPass.radius = 0.16;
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

  const triggerNearestInteractInternal = () => {
    if (activeInteriorId !== null) {
      let bestId: string | null = null;
      let bestDist = 2.6;
      for (const [id, obj] of Object.entries(interiorRig.propMap)) {
        if (!obj.visible) continue;
        const dx = garr.group.position.x - obj.position.x;
        const dz = garr.group.position.z - obj.position.z;
        const d = Math.hypot(dx, dz);
        if (d < bestDist) {
          bestDist = d;
          bestId = id;
        }
      }
      if (bestId) {
        callbacksRef.current.onInteriorItemClick?.(bestId);
      }
      return;
    }
    let nearest: { kind: InteractionTargetKind; id?: number; dist: number } | null = null;
    for (const m of markers) {
      if (!m.mesh.visible) continue;
      const d = garr.group.position.distanceTo(m.mesh.position);
      if (d < 3.6 && (!nearest || d < nearest.dist)) {
        nearest = { kind: m.kind, id: m.id, dist: d };
      }
    }
    if (nearest) {
      interactReachTimer = 0.52;
      if (nearest.kind === 'pukhlya') pukhlyaGreetTimer = 3.2;
      callbacksRef.current.onInteract(nearest.kind, nearest.id);
    }
  };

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
      triggerNearestInteractInternal();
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
    if (activeInteriorId !== null) {
      const iHits = raycaster.intersectObjects(interiorRig.interactables, false);
      if (iHits.length > 0 && iHits[0].object.userData.interiorItemId) {
        callbacksRef.current.onInteriorItemClick?.(iHits[0].object.userData.interiorItemId as string);
      }
      return;
    }
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0 && hits[0].object.visible) {
      const { kind, id } = hits[0].object.userData as { kind: InteractionTargetKind; id?: number };
      interactReachTimer = 0.52;
      if (kind === 'pukhlya') pukhlyaGreetTimer = 3.2;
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
    const dt = Math.min(rawDt, isSoftwareGl ? 0.18 : 0.05);
    const realDt = Math.min(rawDt, 1.5);
    const elapsed = clock.getElapsedTime();
    windTimeUniform.value = elapsed;

    const dread =
      dreadOverride !== null ? Math.max(0, Math.min(1, dreadOverride)) : computeDread(simState);
    const shadowCfg = computeShadowConfig(dread);
    audioEngine.setDread(dread);
    document.body.dataset.dread = dread.toFixed(3);
    document.body.dataset.shadowLen = shadowCfg.shadowLength.toFixed(1);
    document.body.dataset.treeShadowMul = shadowCfg.treeShadowMultiplier.toFixed(2);
    document.body.dataset.dreadOverride = dreadOverride === null ? 'auto' : dreadOverride.toFixed(2);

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
    skyDome.visible = activeInteriorId === null;
    skyUniforms.uHorizonColor.value.copy(skyColor);
    skyUniforms.uZenithColor.value.setRGB(
      THREE.MathUtils.lerp(0.46, 0.07, dreadBlend),
      THREE.MathUtils.lerp(0.66, 0.06, dreadBlend),
      THREE.MathUtils.lerp(0.82, 0.16, dreadBlend)
    );
    skyUniforms.uWarmBand.value = isEvening ? 0.14 : THREE.MathUtils.lerp(0.24, 0.06, dread);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(skyColor);
      scene.fog.density = 0.015 + dread * 0.014 + (isEvening ? 0.01 : 0);
    }

    // Pond darkening on Day 12+
    const pondMat = pond.waterMesh.material as THREE.MeshPhysicalMaterial;
    pondMat.color.setHex(simState.day12PondDarkened ? 0x3b7c87 : 0x509ea9);

    // Key light shadow direction & stretch (plus dynamic ground silhouettes for all trees & buildings)
    const stretchFactor = (shadowCfg.shadowLength - 20) / 130;
    const baseSunAngle = simState.day === 2 ? 0.4 : simState.day === 12 ? 0.6 : 0.75;
    const sunElev = THREE.MathUtils.lerp(22, 8.5, stretchFactor);
    const rawSunX = simState.day === 17 ? 0 : Math.cos(baseSunAngle) * 18;
    const rawSunZ = simState.day === 17 ? 22 : Math.sin(baseSunAngle) * 16;
    let sunX = rawSunX;
    let sunZ = rawSunZ;

    if (simState.day !== 17 && (shadowCfg.turnsTowardPlayer || (simState.day === 12 && day12EventTime > 4.5))) {
      const turnAmt = simState.day === 12 && simState.day12EyeActive ? 0.5 : shadowCfg.playerTurnFactor;
      _v1.copy(garr.group.position).normalize().multiplyScalar(-20);
      sunX = THREE.MathUtils.lerp(sunX, _v1.x, turnAmt);
      sunZ = THREE.MathUtils.lerp(sunZ, _v1.z, turnAmt);
    }
    keyLight.position.set(sunX, sunElev, sunZ);
    keyLight.intensity = isEvening ? 0.36 : 1.05 - dread * 0.28;
    porchLight.intensity = (isEvening ? 1.15 : 0.52) + Math.sin(elapsed * 9.5) * 0.05;

    // Proposal #1: Atmospheric Hemisphere/Rim Color Harmony & Cottage Window Warmth
    hemiLight.color.setRGB(
      THREE.MathUtils.lerp(0.67, 0.36, dreadBlend),
      THREE.MathUtils.lerp(0.82, 0.34, dreadBlend),
      THREE.MathUtils.lerp(0.93, 0.58, dreadBlend)
    );
    hemiLight.groundColor.setRGB(
      THREE.MathUtils.lerp(0.24, 0.14, dreadBlend),
      THREE.MathUtils.lerp(0.20, 0.12, dreadBlend),
      THREE.MathUtils.lerp(0.15, 0.18, dreadBlend)
    );
    rimLight.color.setRGB(
      THREE.MathUtils.lerp(0.53, 0.48, dreadBlend),
      THREE.MathUtils.lerp(0.65, 0.44, dreadBlend),
      THREE.MathUtils.lerp(0.90, 0.85, dreadBlend)
    );
    const hearthEmissive = isEvening ? 0.46 + Math.sin(elapsed * 5.2) * 0.04 : 0.08 + dread * 0.14;
    farmhouse.windowMat.emissiveIntensity = hearthEmissive;
    mcWinMat.emissiveIntensity = hearthEmissive * 0.92;
    warmSpillMat.opacity = isEvening ? 0.34 + Math.sin(elapsed * 5.2) * 0.025 : 0.09 + dread * 0.07;

    // Update dynamic directional shadows (away from sun <= 0.55, Lerp toward player > 0.55; trees 2x at high dread)
    const sunAwayLen = Math.hypot(rawSunX, rawSunZ) || 1;
    const sunAwayX = -rawSunX / sunAwayLen;
    const sunAwayZ = -rawSunZ / sunAwayLen;
    const turnToPlayerAlpha = shadowCfg.turnsTowardPlayer
      ? Math.min(1, (dread - 0.55) / 0.35)
      : 0;
    const shadowLengthScale = shadowCfg.shadowLength / 20;
    dirShadowMat.opacity = 0.42 + dread * 0.22;

    for (let i = 0; i < shadowCasters.length; i++) {
      const sc = shadowCasters[i];
      const ox = sc.sourceGroup.position.x;
      const oz = sc.sourceGroup.position.z;
      let targetDirX = sunAwayX;
      let targetDirZ = sunAwayZ;
      if (!sc.isPlayer && turnToPlayerAlpha > 0) {
        const dx = garr.group.position.x - ox;
        const dz = garr.group.position.z - oz;
        const dLen = Math.hypot(dx, dz) || 1;
        targetDirX = THREE.MathUtils.lerp(sunAwayX, dx / dLen, turnToPlayerAlpha);
        targetDirZ = THREE.MathUtils.lerp(sunAwayZ, dz / dLen, turnToPlayerAlpha);
      }
      const dampRate = 1 - Math.exp(-8 * dt);
      sc.curDirX = THREE.MathUtils.lerp(sc.curDirX, targetDirX, dampRate);
      sc.curDirZ = THREE.MathUtils.lerp(sc.curDirZ, targetDirZ, dampRate);
      sc.mesh.position.set(ox, 0.014, oz);
      sc.mesh.rotation.y = Math.atan2(sc.curDirX, sc.curDirZ);
      const lenMul = sc.isTree
        ? shadowLengthScale * shadowCfg.treeShadowMultiplier
        : shadowLengthScale;
      sc.mesh.scale.set(sc.baseWidth, 1, sc.baseLength * lenMul);
    }

    // Day 12 Morning Micro-Signal #3: thin chimney counter-shadow that "thinks" and tucks back
    if (simState.day === 12 && simState.phase === 'morning' && elapsed < 14) {
      farmhouse.chimneyShadowAnom.visible = true;
      farmhouse.chimneyShadowAnom.rotation.z = elapsed > 10 ? THREE.MathUtils.damp(farmhouse.chimneyShadowAnom.rotation.z, 0.08, 6, dt) : 0.65;
    } else {
      farmhouse.chimneyShadowAnom.visible = false;
    }

    // Day 4+ drifting cloud ground shadows (zero-GC indexed loop)
    cloudShadowsGroup.visible = simState.day >= 4 && !isEvening;
    if (cloudShadowsGroup.visible) {
      const csChildren = cloudShadowsGroup.children;
      for (let ci = 0; ci < csChildren.length; ci++) {
        csChildren[ci].position.x = (((elapsed * (0.45 + ci * 0.12) + ci * 11) % 34) - 17);
      }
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

    // Sync Third House / Elderberry Bush visibility & Ending C wave silhouette
    const showThird = isThirdHouseVisible(simState);
    thirdHouse.group.visible = showThird;
    elderberryBush.visible = !showThird;
    thirdHouse.silhouetteGroup.visible = showThird && simState.ending === 'seventh';
    if (thirdHouse.silhouetteGroup.visible) {
      thirdHouse.waveArmPivot.rotation.z = Math.sin(elapsed * 3.8) * 0.45 + 0.35;
    }
    if (thirdHouseInteract) {
      thirdHouseInteract.mesh.visible = showThird;
      thirdHouseInteract.hitMesh.visible = showThird;
    }
    document.body.dataset.thirdHouse = showThird ? 'visible' : 'hidden';
    document.body.dataset.interior = activeInteriorId ?? 'outdoor';

    // Handle Live Warm 3D Interior Mode cleanly without tearing down outdoor world
    if (activeInteriorId !== null && screenState === 'playing') {
      interiorRig.group.visible = true;
      const arith = getInteriorArithmetic(simState);
      const isHeroLike = activeInteriorId === 'hero_house' || activeInteriorId === 'third_house';
      const isMila = activeInteriorId === 'mila_house';
      const isPukhlya = activeInteriorId === 'pukhlya_house';
      const isCellar = activeInteriorId === 'cellar';
      const isGreenhouse = activeInteriorId === 'greenhouse';
      const isCoop = activeInteriorId === 'coop_interior';
      const isBarn = activeInteriorId === 'barn';

      // Strictly warm 2200K-2900K light colors per room!
      const wallMat = interiorRig.wallMesh.material as THREE.MeshStandardMaterial;
      const floorMat = interiorRig.floorMesh.material as THREE.MeshStandardMaterial;
      if (isMila) {
        wallMat.color.setHex(0xf2d4d9);
        interiorRig.warmMainLight.color.setHex(0xffd7b0); // 2900K all lamps on
        interiorRig.warmMainLight.intensity = 3.8;
      } else if (isPukhlya) {
        wallMat.color.setHex(0xd4b686);
        interiorRig.warmMainLight.color.setHex(0xffae52); // 2200K candlelight
        interiorRig.warmMainLight.intensity = 2.9 + Math.sin(elapsed * 7.5) * 0.25;
      } else if (isCellar) {
        wallMat.color.setHex(0x6e5442);
        floorMat.color.setHex(0x523b2c);
        interiorRig.warmMainLight.color.setHex(0xffb869);
        interiorRig.warmMainLight.intensity = simState.day >= 14 ? 2.8 : 1.7;
      } else if (isGreenhouse) {
        wallMat.color.setHex(0xcbe3c5);
        floorMat.color.setHex(0x6e5a44);
        interiorRig.warmMainLight.color.setHex(0xf2e8c4); // warm diffuse
        interiorRig.warmMainLight.intensity = 3.2;
      } else {
        wallMat.color.setHex(0xe8d9be);
        floorMat.color.setHex(0xc29e74);
        interiorRig.warmMainLight.color.setHex(0xffcf8f); // 2700K honey/linen
        interiorRig.warmMainLight.intensity = 3.3;
      }

      // Toggle room props
      interiorRig.propMap['kettle'].visible = isHeroLike;
      interiorRig.propMap['armchair'].visible = isHeroLike || isCellar;
      interiorRig.propMap['cellar_table'].visible = isHeroLike || isMila || isCellar;
      interiorRig.propMap['calendar'].visible = isHeroLike;
      interiorRig.propMap['knitting_basket'].visible = isHeroLike || isCellar;
      interiorRig.propMap['kitchen_window'].visible = isHeroLike || isMila;
      interiorRig.propMap['pantry_door'].visible = isHeroLike;
      interiorRig.propMap['teacups'].visible = isMila;
      interiorRig.propMap['basement_door'].visible = isMila;
      interiorRig.milaHostMesh.visible = isMila;
      interiorRig.propMap['cellar_shelves'].visible = isCellar || isPukhlya;
      interiorRig.propMap['nails_shelf'].visible = isBarn || isPukhlya;
      interiorRig.propMap['perch_sixth'].visible = isCoop;
      interiorRig.propMap['pink_seedlings'].visible = isGreenhouse;

      interiorRig.teacupMeshes.forEach((cup, ci) => {
        cup.visible = ci < arith.teacupsCount;
      });
      interiorRig.tableCups.forEach((cup, ci) => {
        if (activeInteriorId === 'third_house' || activeInteriorId === 'mila_house') {
          cup.visible = true;
        } else if (isCellar) {
          cup.visible = ci === 0 || simState.day >= 20;
        } else {
          cup.visible = false;
        }
      });
      interiorRig.sockMeshes.forEach((sock, si) => {
        sock.visible = isCellar && simState.day >= 18 && si < arith.socksPairsCount;
      });
      interiorRig.nailMeshes.forEach((nail, ni) => {
        nail.visible = isBarn && (simState.day >= 17 || ni < 22);
      });
      interiorRig.candleGroups.forEach((cg, fi) => {
        cg.visible = isPukhlya || isCellar;
        cg.rotation.z = isCellar ? -0.22 : isPukhlya ? 0.22 : 0;
        const fl = interiorRig.candleFlames[fi];
        if (fl) fl.rotation.z = 0.05 * Math.sin(elapsed * 6 + fi);
      });
      interiorRig.pantryDoorPivot.rotation.y =
        activeInteriorId === 'third_house' || (activeInteriorId === 'hero_house' && simState.day >= 19) ? 0.24 : 0;
      interiorRig.curtainSilhouette.visible = isMila && simState.day >= 12 && Math.sin(elapsed * 0.8) > 0.72;

      // Knitting needles rhythm in Cellar (1 beat/sec, or joyful accelerated in Ending B)
      if (isCellar || activeInteriorId === 'third_house') {
        const needleInterval = simState.ending === 'sweater' ? 0.34 : 1.0;
        interiorNeedleTimer += dt;
        if (interiorNeedleTimer >= needleInterval) {
          interiorNeedleTimer = 0;
          audioEngine.playNeedlesTickSfx(simState.ending === 'sweater');
        }
      }

      // Free-walkable player movement inside the warm 3D room
      let inMoveX = virtualMoveX;
      let inMoveZ = virtualMoveZ;
      if (keysHeld.has(keyBindings.moveForward) || keysHeld.has('ArrowUp')) inMoveZ -= 1;
      if (keysHeld.has(keyBindings.moveBackward) || keysHeld.has('ArrowDown')) inMoveZ += 1;
      if (keysHeld.has(keyBindings.moveLeft) || keysHeld.has('ArrowLeft')) inMoveX -= 1;
      if (keysHeld.has(keyBindings.moveRight) || keysHeld.has('ArrowRight')) inMoveX += 1;

      const inMoving = inMoveX !== 0 || inMoveZ !== 0;
      if (inMoving) {
        const len = Math.hypot(inMoveX, inMoveZ) || 1;
        const nx = inMoveX / len;
        const nz = inMoveZ / len;
        const stepDist = 3.2 * dt;
        let nextX = THREE.MathUtils.clamp(garr.group.position.x + nx * stepDist, -2.75, 2.75);
        let nextZ = THREE.MathUtils.clamp(garr.group.position.z + nz * stepDist, -1.75, 2.55);

        // Gentle circular push-out around center table when visible
        if (interiorRig.propMap['cellar_table']?.visible) {
          const tx = nextX;
          const tz = nextZ - 0.25;
          const td = Math.hypot(tx, tz);
          if (td > 0.001 && td < 1.28) {
            nextX = (tx / td) * 1.28;
            nextZ = 0.25 + (tz / td) * 1.28;
          }
        }
        garr.group.position.set(nextX, -44.9, nextZ);

        const targetYaw = Math.atan2(nx, nz);
        let yawDiff = targetYaw - garr.group.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        garr.group.rotation.y += yawDiff * (1 - Math.exp(-12 * dt));

        walkCycleDist += stepDist;
        stepSfxAccum += stepDist;
        if (stepSfxAccum > 1.05) {
          stepSfxAccum = 0;
          audioEngine.playActionSfx('step');
        }
      } else {
        garr.group.position.y = -44.9;
      }

      const inGait = computeGaitProfile(inMoving ? 0.68 : 0, walkCycleDist, 0, elapsed, true);
      const inBlink = computeBlinkEnvelope(elapsed, 4.1, 0.3);
      garr.bodyPivot.position.y = THREE.MathUtils.damp(garr.bodyPivot.position.y, inGait.bobY, 12, dt);
      garr.pelvisGroup.rotation.y = THREE.MathUtils.damp(garr.pelvisGroup.rotation.y, inGait.pelvisTwistY, 12, dt);
      garr.torsoPivot.rotation.y = THREE.MathUtils.damp(garr.torsoPivot.rotation.y, inGait.chestTwistY, 12, dt);
      garr.torsoPivot.rotation.x = THREE.MathUtils.damp(garr.torsoPivot.rotation.x, inGait.chestLeanX, 10, dt);
      garr.headPivot.rotation.x = THREE.MathUtils.damp(garr.headPivot.rotation.x, inGait.headPitchX, 10, dt);
      garr.leftArmPivot.rotation.x = THREE.MathUtils.damp(garr.leftArmPivot.rotation.x, inGait.shoulderSwingL, 12, dt);
      garr.rightArmPivot.rotation.x = THREE.MathUtils.damp(garr.rightArmPivot.rotation.x, inGait.shoulderSwingR, 12, dt);
      garr.leftForearmPivot.rotation.x = THREE.MathUtils.damp(garr.leftForearmPivot.rotation.x, -inGait.elbowBendL, 12, dt);
      garr.rightForearmPivot.rotation.x = THREE.MathUtils.damp(garr.rightForearmPivot.rotation.x, -inGait.elbowBendR, 12, dt);
      garr.leftLegPivot.rotation.x = THREE.MathUtils.damp(garr.leftLegPivot.rotation.x, inGait.thighSwingL, 14, dt);
      garr.rightLegPivot.rotation.x = THREE.MathUtils.damp(garr.rightLegPivot.rotation.x, inGait.thighSwingR, 14, dt);
      garr.leftKneePivot.rotation.x = THREE.MathUtils.damp(garr.leftKneePivot.rotation.x, inGait.kneeBendL, 14, dt);
      garr.rightKneePivot.rotation.x = THREE.MathUtils.damp(garr.rightKneePivot.rotation.x, inGait.kneeBendR, 14, dt);
      garr.leftAnklePivot.rotation.x = THREE.MathUtils.damp(garr.leftAnklePivot.rotation.x, inGait.anklePitchL, 14, dt);
      garr.rightAnklePivot.rotation.x = THREE.MathUtils.damp(garr.rightAnklePivot.rotation.x, inGait.anklePitchR, 14, dt);
      garr.leftHandPivot.rotation.x = THREE.MathUtils.damp(garr.leftHandPivot.rotation.x, inGait.wristPitchL, 12, dt);
      garr.rightHandPivot.rotation.x = THREE.MathUtils.damp(garr.rightHandPivot.rotation.x, inGait.wristPitchR, 12, dt);
      for (let fi = 0; fi < garr.leftFingers.length; fi++) {
        garr.leftFingers[fi].rotation.x = THREE.MathUtils.damp(garr.leftFingers[fi].rotation.x, inGait.fingerCurlL + fi * 0.06, 14, dt);
      }
      for (let fi = 0; fi < garr.rightFingers.length; fi++) {
        garr.rightFingers[fi].rotation.x = THREE.MathUtils.damp(garr.rightFingers[fi].rotation.x, inGait.fingerCurlR + fi * 0.05, 14, dt);
      }
      garr.lanternPivot.rotation.z = inGait.lanternSwayZ;
      garr.leftUpperLid.rotation.x = THREE.MathUtils.lerp(-0.14, 0.82, inBlink);
      garr.rightUpperLid.rotation.x = THREE.MathUtils.lerp(-0.14, 0.82, inBlink);
      garr.leftLowerLid.rotation.x = THREE.MathUtils.lerp(0.02, -0.18, inBlink);
      garr.rightLowerLid.rotation.x = THREE.MathUtils.lerp(0.02, -0.18, inBlink);
      garr.jawPivot.rotation.x = 0.015 + Math.sin(elapsed * 2.1) * 0.012;

      const inYaw = garr.group.rotation.y;
      playerLantern.position.set(
        garr.group.position.x + Math.cos(inYaw) * 0.32,
        -44.28,
        garr.group.position.z - Math.sin(inYaw) * 0.32
      );
      playerLantern.intensity = 0.65 + Math.sin(elapsed * 7.5) * 0.05;
      document.body.dataset.interiorPlayer = `${garr.group.position.x.toFixed(2)}:${garr.group.position.z.toFixed(2)}`;

      // Highlight inspected item gently by focusing warm accent light
      if (highlightedInteriorItemId && interiorRig.propMap[highlightedInteriorItemId]) {
        const targetObj = interiorRig.propMap[highlightedInteriorItemId];
        interiorRig.warmAccentLight.position.set(targetObj.position.x, -43.0, targetObj.position.z + 0.9);
      } else {
        interiorRig.warmAccentLight.position.set(-1.5, -43.0, -1.2);
      }

      camera.position.lerp(_v1.set(garr.group.position.x * 0.22, -41.85, 5.15), 1 - Math.exp(-8 * dt));
      controls.target.lerp(_v2.set(garr.group.position.x * 0.25, -44.15, -0.65), 1 - Math.exp(-8 * dt));
      controls.update();

      if (composer && !isSoftwareGl && (graphicsQuality === 'high' || graphicsQuality === 'ultra')) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
      return;
    } else {
      interiorRig.group.visible = false;
      delete document.body.dataset.interiorPlayer;
    }

    // 2. Player Movement (WASD + RMB+LMB Cursor Steering + Sprint), Full-Body Kinematics & Camera
    _v4.set(0, 0, 0); // Player velocity for Giant Eye lead tracking
    interactReachTimer = Math.max(0, interactReachTimer - dt);
    const garrBlink = computeBlinkEnvelope(elapsed, 4.1, 0.3);

    if (screenState === 'title') {
      cursorReticleGroup.visible = false;
      const camX = 1.52 + Math.sin(elapsed * 0.28) * 0.34 + pointerNdc.x * 0.4;
      const camY = 2.05 + pointerNdc.y * 0.2;
      const camZ = 4.95;
      camera.position.lerp(_v1.set(camX, camY, camZ), 1 - Math.exp(-3.5 * dt));
      controls.target.lerp(_v2.set(-0.68, 0.96, 1.88), 1 - Math.exp(-4 * dt));
      controls.update();

      const idleGait = computeGaitProfile(0, 0, 0, elapsed, true);
      garr.group.position.set(0, 0, 2.0);
      garr.group.rotation.y = 0.26;
      garr.bodyPivot.position.y = idleGait.bobY;
      garr.torsoPivot.rotation.x = idleGait.chestLeanX;
      garr.neckPivot.rotation.y = THREE.MathUtils.damp(garr.neckPivot.rotation.y, pointerNdc.x * 0.14, 5, dt);
      garr.headPivot.rotation.y = THREE.MathUtils.damp(garr.headPivot.rotation.y, pointerNdc.x * 0.26, 6, dt);
      garr.headPivot.rotation.x = THREE.MathUtils.damp(garr.headPivot.rotation.x, -pointerNdc.y * 0.16, 6, dt);
      garr.leftEyeGroup.rotation.y = THREE.MathUtils.clamp(pointerNdc.x * 0.22, -0.24, 0.24);
      garr.rightEyeGroup.rotation.y = garr.leftEyeGroup.rotation.y;
      garr.leftEyeGroup.rotation.x = THREE.MathUtils.clamp(-pointerNdc.y * 0.14, -0.15, 0.15);
      garr.rightEyeGroup.rotation.x = garr.leftEyeGroup.rotation.x;
      garr.leftUpperLid.rotation.x = THREE.MathUtils.lerp(-0.14, 0.82, garrBlink);
      garr.rightUpperLid.rotation.x = THREE.MathUtils.lerp(-0.14, 0.82, garrBlink);
      garr.leftLowerLid.rotation.x = THREE.MathUtils.lerp(0.02, -0.18, garrBlink);
      garr.rightLowerLid.rotation.x = THREE.MathUtils.lerp(0.02, -0.18, garrBlink);
      garr.jawPivot.rotation.x = 0.015 + Math.sin(elapsed * 2.1) * 0.015;
      garr.leftArmPivot.rotation.x = idleGait.shoulderSwingL;
      garr.rightArmPivot.rotation.x = idleGait.shoulderSwingR;
      garr.leftForearmPivot.rotation.x = -0.26;
      garr.rightForearmPivot.rotation.x = -0.34;
      for (let fi = 0; fi < garr.leftFingers.length; fi++) {
        garr.leftFingers[fi].rotation.x = 0.24 + fi * 0.06 + Math.sin(elapsed * 1.7 + fi * 0.35) * 0.05;
      }
      for (let fi = 0; fi < garr.rightFingers.length; fi++) {
        garr.rightFingers[fi].rotation.x = 0.42 + fi * 0.04;
      }
      garr.leftLegPivot.rotation.x = 0;
      garr.rightLegPivot.rotation.x = 0;
      garr.leftKneePivot.rotation.x = 0.04;
      garr.rightKneePivot.rotation.x = 0.04;
      garr.lanternPivot.rotation.z = idleGait.lanternSwayZ;
      garr.scarfTailPivot.rotation.x = idleGait.scarfFlowX;
      playerLantern.position.set(0.46, 0.62, 2.22);
      playerLantern.intensity = 0.3 + Math.sin(elapsed * 8.2) * 0.03;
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
          _cursorTarget.z = THREE.MathUtils.clamp(_cursorTarget.z, -14.0, 20.5);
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
      const isSprinting =
        isMoving && (keysHeld.has('ShiftLeft') || keysHeld.has('ShiftRight'));
      const targetSpeed = isMoving ? (isSprinting ? 7.35 : 5.6) : 0;
      curMoveSpeed = THREE.MathUtils.damp(curMoveSpeed, targetSpeed, 14, dt);

      if (isMoving) {
        if (!hasWorldSteering) {
          camera.getWorldDirection(_v1);
          _v1.y = 0;
          _v1.normalize();
          _v2.crossVectors(_v1, THREE.Object3D.DEFAULT_UP).normalize();
          _v3.set(0, 0, 0).addScaledVector(_v1, -moveZ).addScaledVector(_v2, moveX).normalize();
        }
        _v4.copy(_v3).multiplyScalar(targetSpeed);

        const stepDist = targetSpeed * dt;
        garr.group.position.x = THREE.MathUtils.clamp(garr.group.position.x + _v3.x * stepDist, -18.5, 18.5);
        garr.group.position.z = THREE.MathUtils.clamp(garr.group.position.z + _v3.z * stepDist, -13.5, 19.5);

        const targetYaw = Math.atan2(_v3.x, _v3.z);
        let diff = targetYaw - garr.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        garr.group.rotation.y += diff * (1 - Math.exp(-12 * dt));

        walkCycleDist += stepDist;
        stepSfxAccum += stepDist;
        const stepPeriod = isSprinting ? 1.05 : 1.35;
        if (isGrounded && stepSfxAccum > stepPeriod) {
          stepSfxAccum = 0;
          audioEngine.playActionSfx('step');
        }
      }

      let yawDelta = garr.group.rotation.y - prevGarrYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      prevGarrYaw = garr.group.rotation.y;
      const turnRate = dt > 0.001 ? yawDelta / dt : 0;

      const gait = computeGaitProfile(curMoveSpeed / 5.6, walkCycleDist, turnRate, elapsed, isGrounded);
      const reachAlpha = interactReachTimer > 0 ? Math.sin((interactReachTimer / 0.52) * Math.PI) : 0;

      garr.bodyPivot.position.y = THREE.MathUtils.damp(garr.bodyPivot.position.y, gait.bobY, 14, dt);
      garr.pelvisGroup.rotation.y = THREE.MathUtils.damp(garr.pelvisGroup.rotation.y, gait.pelvisTwistY, 14, dt);
      garr.pelvisGroup.rotation.z = THREE.MathUtils.damp(garr.pelvisGroup.rotation.z, gait.hipDropZ, 12, dt);
      garr.torsoPivot.rotation.y = THREE.MathUtils.damp(garr.torsoPivot.rotation.y, gait.chestTwistY - reachAlpha * 0.14, 14, dt);
      garr.torsoPivot.rotation.x = THREE.MathUtils.damp(garr.torsoPivot.rotation.x, gait.chestLeanX + reachAlpha * 0.12, 12, dt);
      garr.neckPivot.rotation.x = THREE.MathUtils.damp(garr.neckPivot.rotation.x, gait.headPitchX * 0.45, 12, dt);
      garr.headPivot.rotation.x = THREE.MathUtils.damp(garr.headPivot.rotation.x, gait.headPitchX * 0.55 - reachAlpha * 0.08, 12, dt);

      const leftShoulderGoal = gait.shoulderSwingL - reachAlpha * 0.92;
      garr.leftArmPivot.rotation.x = THREE.MathUtils.damp(garr.leftArmPivot.rotation.x, leftShoulderGoal, 14, dt);
      garr.rightArmPivot.rotation.x = THREE.MathUtils.damp(garr.rightArmPivot.rotation.x, gait.shoulderSwingR, 14, dt);
      garr.leftForearmPivot.rotation.x = THREE.MathUtils.damp(garr.leftForearmPivot.rotation.x, -(gait.elbowBendL + reachAlpha * 0.25), 14, dt);
      garr.rightForearmPivot.rotation.x = THREE.MathUtils.damp(garr.rightForearmPivot.rotation.x, -gait.elbowBendR, 14, dt);
      garr.leftHandPivot.rotation.x = THREE.MathUtils.damp(garr.leftHandPivot.rotation.x, gait.wristPitchL + reachAlpha * 0.15, 14, dt);
      garr.rightHandPivot.rotation.x = THREE.MathUtils.damp(garr.rightHandPivot.rotation.x, gait.wristPitchR, 14, dt);
      for (let fi = 0; fi < garr.leftFingers.length; fi++) {
        garr.leftFingers[fi].rotation.x = THREE.MathUtils.damp(
          garr.leftFingers[fi].rotation.x,
          gait.fingerCurlL + reachAlpha * 0.55 + fi * 0.06,
          16,
          dt
        );
      }
      for (let fi = 0; fi < garr.rightFingers.length; fi++) {
        garr.rightFingers[fi].rotation.x = THREE.MathUtils.damp(
          garr.rightFingers[fi].rotation.x,
          gait.fingerCurlR + fi * 0.05,
          16,
          dt
        );
      }
      garr.leftThumb.rotation.x = THREE.MathUtils.damp(garr.leftThumb.rotation.x, 0.35 + reachAlpha * 0.35, 16, dt);
      garr.rightThumb.rotation.x = 0.45;

      garr.leftLegPivot.rotation.x = THREE.MathUtils.damp(garr.leftLegPivot.rotation.x, gait.thighSwingL, 16, dt);
      garr.rightLegPivot.rotation.x = THREE.MathUtils.damp(garr.rightLegPivot.rotation.x, gait.thighSwingR, 16, dt);
      garr.leftKneePivot.rotation.x = THREE.MathUtils.damp(garr.leftKneePivot.rotation.x, gait.kneeBendL, 16, dt);
      garr.rightKneePivot.rotation.x = THREE.MathUtils.damp(garr.rightKneePivot.rotation.x, gait.kneeBendR, 16, dt);
      garr.leftAnklePivot.rotation.x = THREE.MathUtils.damp(garr.leftAnklePivot.rotation.x, gait.anklePitchL, 16, dt);
      garr.rightAnklePivot.rotation.x = THREE.MathUtils.damp(garr.rightAnklePivot.rotation.x, gait.anklePitchR, 16, dt);

      garr.lanternPivot.rotation.z = THREE.MathUtils.damp(garr.lanternPivot.rotation.z, gait.lanternSwayZ, 10, dt);
      garr.lanternPivot.rotation.x = THREE.MathUtils.damp(garr.lanternPivot.rotation.x, gait.lanternSwayX, 10, dt);
      garr.scarfTailPivot.rotation.x = THREE.MathUtils.damp(garr.scarfTailPivot.rotation.x, gait.scarfFlowX, 10, dt);
      garr.scarfTailPivot.rotation.z = THREE.MathUtils.damp(garr.scarfTailPivot.rotation.z, gait.scarfFlowZ, 10, dt);

      // Day 12 Mirrored Left-Arm Wave Animation (unsettling mirror cue!)
      if (day12WaveAnimTime > 0) {
        day12WaveAnimTime = Math.max(0, day12WaveAnimTime - dt);
        garr.leftArmPivot.rotation.z = 2.4 + Math.sin(elapsed * 14) * 0.35;
        for (let fi = 0; fi < garr.leftFingers.length; fi++) {
          garr.leftFingers[fi].rotation.x = 0.08 + fi * 0.03;
        }
      } else {
        garr.leftArmPivot.rotation.z = THREE.MathUtils.damp(garr.leftArmPivot.rotation.z, 0, 10, dt);
      }

      // Expressive Eyes, Blinks, Brows & Jaw/Mouth Articulation
      const eyeSaccadeY =
        simState.day >= 13
          ? Math.sin(elapsed * 1.6) * 0.18 + Math.sin(elapsed * 4.3) * 0.04
          : Math.sin(elapsed * 0.72) * 0.055;
      garr.leftEyeGroup.rotation.y = eyeSaccadeY;
      garr.rightEyeGroup.rotation.y = eyeSaccadeY;
      garr.leftUpperLid.rotation.x = THREE.MathUtils.lerp(-0.14, 0.82, garrBlink);
      garr.rightUpperLid.rotation.x = THREE.MathUtils.lerp(-0.14, 0.82, garrBlink);
      garr.leftLowerLid.rotation.x = THREE.MathUtils.lerp(0.02, -0.18, garrBlink);
      garr.rightLowerLid.rotation.x = THREE.MathUtils.lerp(0.02, -0.18, garrBlink);
      const browTilt = dread > 0.5 ? 0.14 : -0.04 + Math.sin(elapsed * 1.1) * 0.03;
      garr.leftBrow.rotation.z = Math.PI / 2 + browTilt;
      garr.rightBrow.rotation.z = Math.PI / 2 - browTilt;
      garr.jawPivot.rotation.x = 0.015 + (isSprinting ? 0.04 : 0.015) * (0.5 + 0.5 * Math.sin(elapsed * 3.1));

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

      // Reserve #5: Directional spatial stereo ambience anchored to camera position & look vector
      camera.getWorldDirection(_v1);
      audioEngine.updateOutdoorSpatialAmbience(
        camera.position.x,
        camera.position.z,
        _v1.x,
        _v1.z,
        activeInteriorId === null,
        dt
      );
    }

    if (screenShakeTrauma > 0.001) {
      const shakeAmp = reducedShake ? 0.06 : 0.25;
      const shake = screenShakeTrauma * screenShakeTrauma * shakeAmp;
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      screenShakeTrauma = Math.max(0, screenShakeTrauma - dt * 1.8);
    }

    const milestone = computeMilestoneChoreography(simState);

    // 3. Mila Full-Body Kinematics (Breathing, skirt sway, multi-joint watering, blinking eyelids & jaw, faces Day 5+)
    const milaTargetX = milestone.isDay20EarlyMilaAtGate ? -2.4 : -7.8;
    const milaTargetZ = milestone.isDay20EarlyMilaAtGate ? -0.8 : 0.5;
    mila.group.position.x = THREE.MathUtils.damp(mila.group.position.x, milaTargetX, 6, dt);
    mila.group.position.z = THREE.MathUtils.damp(mila.group.position.z, milaTargetZ, 6, dt);
    if (milaInteract) {
      milaInteract.mesh.position.x = mila.group.position.x;
      milaInteract.mesh.position.z = mila.group.position.z;
      milaInteract.hitMesh.position.x = mila.group.position.x;
      milaInteract.hitMesh.position.z = mila.group.position.z;
    }

    const dxMila = garr.group.position.x - mila.group.position.x;
    const dzMila = garr.group.position.z - mila.group.position.z;
    const angleToGarr = Math.atan2(dxMila, dzMila);
    if (simState.day >= 5) {
      mila.group.rotation.y = angleToGarr;
    } else {
      mila.group.rotation.y = THREE.MathUtils.damp(mila.group.rotation.y, 0.5, 4, dt);
    }
    const milaBreath = Math.sin(elapsed * 1.85);
    mila.bodyPivot.position.y = milaBreath * 0.014;
    mila.torsoPivot.rotation.x = milaBreath * 0.025;
    mila.skirtPivot.rotation.z = Math.sin(elapsed * 1.2) * 0.024;
    mila.headPivot.rotation.x = Math.sin(elapsed * 0.9) * 0.025;
    mila.leftArmGroup.rotation.x = Math.sin(elapsed * 1.4) * 0.05;
    mila.leftForearmPivot.rotation.x = -0.18 + Math.sin(elapsed * 1.4 + 0.5) * 0.06;
    mila.leftHandPivot.rotation.z = Math.sin(elapsed * 1.1) * 0.06;
    mila.leftFingers.rotation.x = 0.22 + Math.sin(elapsed * 1.8) * 0.06;

    mila.stringTie.visible = simState.day >= 11;
    mila.stringKnot.visible = simState.day >= 11;
    mila.eyeGlowMat.opacity = shadowCfg.glowEyesEnabled ? 0.28 + (dread - 0.6) * 0.55 : 0;
    const pScale = 1 - shadowCfg.pupilShrink;
    mila.leftPupil.scale.setScalar(pScale);
    mila.rightPupil.scale.setScalar(pScale);
    const milaGazeYaw = THREE.MathUtils.clamp(Math.sin(angleToGarr - mila.group.rotation.y) * 0.26, -0.26, 0.26);
    mila.leftEyeGroup.rotation.y = milaGazeYaw;
    mila.rightEyeGroup.rotation.y = milaGazeYaw;
    const milaBlink = computeBlinkEnvelope(elapsed, 3.8, 1.4);
    mila.leftUpperLid.rotation.x = THREE.MathUtils.lerp(-0.62, 0.14, milaBlink);
    mila.rightUpperLid.rotation.x = THREE.MathUtils.lerp(-0.62, 0.14, milaBlink);
    mila.mouthJawPivot.rotation.x = 0.01 + Math.sin(elapsed * 2.2) * 0.015;

    // Mila keeps smiling and watering during Day 12 without raising eyes
    const waterWave = simState.day === 12 ? Math.sin(elapsed * 2.4) : 0;
    mila.armGroup.rotation.x = waterWave * 0.2;
    mila.rightForearmPivot.rotation.x = waterWave * 0.18;
    mila.rightHandPivot.rotation.x = waterWave * 0.24;

    // Elder Pukhlya Full-Body Kinematics (Idle weight-shift sway, breathing, expressive brows/eyes, beard motion & lifting bee smoker!)
    const pukhlyaDist = garr.group.position.distanceTo(pukhlya.group.position);
    pukhlyaGreetTimer = Math.max(0, pukhlyaGreetTimer - dt);
    const targetBeeBlend = computeBeeSwarmBlend(pukhlyaDist, beePlayerOrbitBlend, 4.8);
    beePlayerOrbitBlend = THREE.MathUtils.damp(
      beePlayerOrbitBlend,
      pukhlyaGreetTimer > 0 ? Math.max(0.9, targetBeeBlend) : targetBeeBlend,
      5.5,
      dt
    );
    const smokerRaise = Math.max(
      pukhlyaGreetTimer > 0 ? Math.min(1, pukhlyaGreetTimer * 1.4) : 0,
      beePlayerOrbitBlend * 0.65
    );

    const pukhlyaBreath = Math.sin(elapsed * 1.65);
    const pukhlyaSway = Math.sin(elapsed * 0.92);
    const pukhlyaBlink = computeBlinkEnvelope(elapsed, 4.4, 2.2);
    pukhlya.bodyPivot.position.y = pukhlyaBreath * 0.018;
    pukhlya.bodyPivot.rotation.z = pukhlyaSway * 0.028;
    pukhlya.torsoPivot.rotation.x = pukhlyaBreath * 0.026 - smokerRaise * 0.04;
    pukhlya.torsoPivot.rotation.y = pukhlyaSway * 0.035;
    pukhlya.beardPivot.rotation.x =
      0.04 + Math.abs(pukhlyaBreath) * 0.045 + (pukhlyaGreetTimer > 0 ? Math.abs(Math.sin(elapsed * 8.2)) * 0.075 : 0);
    pukhlya.mustachePivot.rotation.z = Math.sin(elapsed * 2.1) * 0.03;
    pukhlya.leftLid.rotation.x = THREE.MathUtils.lerp(-0.58, 0.14, pukhlyaBlink);
    pukhlya.rightLid.rotation.x = THREE.MathUtils.lerp(-0.58, 0.14, pukhlyaBlink);
    const browRaise = smokerRaise * 0.018 + Math.sin(elapsed * 1.3) * 0.004;
    pukhlya.leftBrow.position.y = 0.06 + browRaise;
    pukhlya.rightBrow.position.y = 0.06 + browRaise;
    pukhlya.smokerBellowsPivot.rotation.z =
      -0.18 + Math.sin(elapsed * (2.6 + smokerRaise * 3.8)) * (0.12 + smokerRaise * 0.18);

    if (simState.ending === 'sweater') {
      mila.maskGroup.visible = false;
      mila.innerSmileMesh.visible = true;
      pukhlya.group.position.set(1.35, 0, -4.3);
      pukhlya.group.lookAt(garr.group.position.x, 0, garr.group.position.z);
      pukhlya.leftArmPivot.rotation.z = 0.85;
      pukhlya.rightArmPivot.rotation.z = -0.85;
      pukhlya.headPivot.rotation.y = 0;
      pukhlya.leftForearmPivot.rotation.x = -0.25;
      pukhlya.rightForearmPivot.rotation.x = -0.25;
      pukhlya.rightHandPivot.rotation.x = 0;
    } else {
      mila.maskGroup.visible = true;
      mila.innerSmileMesh.visible = false;
      pukhlya.group.position.set(10.0, 0, -2.2);
      const dxP = garr.group.position.x - pukhlya.group.position.x;
      const dzP = garr.group.position.z - pukhlya.group.position.z;
      const angleP = Math.atan2(dxP, dzP);
      const bodyTurnTarget = pukhlyaDist < 6.5 ? angleP * 0.55 : 0;
      pukhlya.group.rotation.y = THREE.MathUtils.damp(pukhlya.group.rotation.y, bodyTurnTarget, 4, dt);
      pukhlya.leftArmPivot.rotation.z = 0;
      pukhlya.rightArmPivot.rotation.z = THREE.MathUtils.damp(pukhlya.rightArmPivot.rotation.z, -smokerRaise * 0.14, 6, dt);
      pukhlya.leftArmPivot.rotation.x = -0.18 + Math.sin(elapsed * 1.2) * 0.05;
      pukhlya.leftForearmPivot.rotation.x = -0.32 + Math.sin(elapsed * 1.2) * 0.08;

      // Lift right arm + forearm + wrist cleanly to hoist and pump brass bee smoker
      const rShoulderGoal = THREE.MathUtils.lerp(0.04 * Math.sin(elapsed * 2.6), -0.92, smokerRaise);
      const rForearmGoal = THREE.MathUtils.lerp(-0.16 + Math.sin(elapsed * 2.6) * 0.09, -0.74, smokerRaise);
      const rHandGoal = THREE.MathUtils.lerp(0.08, -0.22 + Math.sin(elapsed * 5.2) * 0.1, smokerRaise);
      pukhlya.rightArmPivot.rotation.x = THREE.MathUtils.damp(pukhlya.rightArmPivot.rotation.x, rShoulderGoal, 6.5, dt);
      pukhlya.rightForearmPivot.rotation.x = THREE.MathUtils.damp(pukhlya.rightForearmPivot.rotation.x, rForearmGoal, 6.5, dt);
      pukhlya.rightHandPivot.rotation.x = THREE.MathUtils.damp(pukhlya.rightHandPivot.rotation.x, rHandGoal, 7.5, dt);

      if (pukhlyaDist < 6.5) {
        const targetHeadY = THREE.MathUtils.clamp(angleP - pukhlya.group.rotation.y, -0.58, 0.58);
        pukhlya.headPivot.rotation.y = THREE.MathUtils.damp(pukhlya.headPivot.rotation.y, targetHeadY, 4.5, dt);
        pukhlya.leftEyeGroup.rotation.y = THREE.MathUtils.clamp(targetHeadY * 0.35, -0.22, 0.22);
        pukhlya.rightEyeGroup.rotation.y = pukhlya.leftEyeGroup.rotation.y;
      } else {
        pukhlya.headPivot.rotation.y = THREE.MathUtils.damp(pukhlya.headPivot.rotation.y, Math.sin(elapsed * 0.7) * 0.14, 3, dt);
        pukhlya.leftEyeGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.08;
        pukhlya.rightEyeGroup.rotation.y = pukhlya.leftEyeGroup.rotation.y;
      }
      pukhlya.headPivot.rotation.x = pukhlyaGreetTimer > 0 ? Math.sin(elapsed * 4.2) * 0.07 : 0;
    }

    document.body.dataset.pukhlyaState = `${pukhlyaDist.toFixed(2)}:${beePlayerOrbitBlend.toFixed(2)}:${smokerRaise.toFixed(2)}`;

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
      const wheels = meadowBus.wheels;
      for (let wi = 0; wi < wheels.length; wi++) {
        wheels[wi].rotation.y += busSpeed * 2.2;
      }
    }

    // 4. Chickens (Day 6 circle, Day 7 pre-freeze 2s footstep cutout + 6th frozen + 7th head tracking, Day 12 silence & 5+2, Day 16 Seventh at mailbox)
    const distToCoop = garr.group.position.distanceTo(coopGroup.position);
    if (scaredCooldown > 0) scaredCooldown -= dt;
    if (screenState === 'playing' && !isGrounded && distToCoop < 3.6 && scaredCooldown <= 0) {
      scaredCooldown = 3;
      callbacksRef.current.onPlayerNearChickensFast?.();
    }

    // Day 7: footsteps stop strictly 2 seconds before the hens freeze in place!
    let day7FootstepsActive = false;
    let day7HensFrozen = false;
    if (simState.day === 7 && screenState === 'playing') {
      if (distToCoop < 8.5 || simState.fedChickensToday) {
        day7SequenceTimer = Math.min(4.5, day7SequenceTimer + dt);
      }
      if (day7SequenceTimer < 2.0 && !simState.fedChickensToday) {
        day7FootstepsActive = distToCoop < 8.5;
        if (day7FootstepsActive) {
          day7FootstepTimer += dt;
          if (day7FootstepTimer >= 0.42) {
            day7FootstepTimer = 0;
            audioEngine.playChickenStepSfx();
          }
        }
      } else if (day7SequenceTimer >= 4.0 || (simState.fedChickensToday && day7SequenceTimer >= 2.0)) {
        day7HensFrozen = true;
      }
    }
    document.body.dataset.chickenState = `${simState.day}:${day7SequenceTimer.toFixed(2)}:${day7HensFrozen ? 'frozen' : 'moving'}:${day7FootstepsActive ? 'steps_on' : 'steps_silent'}`;

    if (simState.day === 12 && distToCoop < 4.5 && !day12SixthCluckTriggered) {
      day12SixthWatchTime += realDt;
      if (day12SixthWatchTime > 5.0) {
        day12SixthCluckTriggered = true;
        audioEngine.speakWhisper('kw', 'whisper', 'en-US');
      }
    }

    for (let idx = 0; idx < chickens.length; idx++) {
      const c = chickens[idx];
      const isSixth = idx === 5;
      const isSeventh = idx === 6;
      const baseA = chickenHomeAngles[idx];

      // Natural blinking eyelids & beak motion on active hens
      const henBlink = computeBlinkEnvelope(elapsed, 3.4, idx * 0.7);
      c.leftLid.rotation.x = THREE.MathUtils.lerp(-0.78, 0.1, henBlink);
      c.rightLid.rotation.x = THREE.MathUtils.lerp(-0.78, 0.1, henBlink);

      // 6th hen ALWAYS stands apart and completely frozen (even during feeding!)
      if (isSixth && !(simState.day === 12 && simState.eventResolvedToday) && simState.ending !== 'seventh') {
        c.group.position.set(5.45, 0, -2.55);
        c.group.rotation.y = 0.65;
        c.headPivot.rotation.set(0.18, 0, 0);
        c.leftLegPivot.rotation.x = 0;
        c.rightLegPivot.rotation.x = 0;
        c.leftWingPivot.rotation.z = 0;
        c.rightWingPivot.rotation.z = 0;
        continue;
      }

      if (simState.ending === 'seventh') {
        c.group.position.x = 2.4 + Math.cos(baseA) * 2.8;
        c.group.position.z = 16.2 + Math.sin(baseA) * 2.4;
        c.group.lookAt(2.4, 0.4, 17.5);
        c.headPivot.rotation.set(0, 0, 0);
        c.leftLegPivot.rotation.x = 0;
        c.rightLegPivot.rotation.x = 0;
      } else if (simState.day === 12 && simState.day12EyeActive) {
        c.group.lookAt(-2.75, 0.5, 1.5);
        c.group.position.y = 0;
        c.headPivot.rotation.set(0, 0, 0);
        c.leftLegPivot.rotation.x = 0;
        c.rightLegPivot.rotation.x = 0;
      } else if (simState.day === 12 && simState.eventResolvedToday) {
        if (idx < 5) {
          c.group.position.x = 6.2 + idx * 0.75;
          c.group.position.z = -1.6;
        } else {
          c.group.position.x = 7.4 + (idx - 5) * 0.85;
          c.group.position.z = -2.6;
        }
        c.group.lookAt(0, 0.5, -8.5);
        c.headPivot.rotation.set(0, 0, 0);
      } else if (simState.day === 16 && isSeventh) {
        c.group.position.set(1.65, 0, -2.2);
        c.group.lookAt(garr.group.position.x, 0.4, garr.group.position.z);
        c.headPivot.lookAt(garr.group.position.x, 1.05, garr.group.position.z);
      } else if (milestone.isDay6ChickenRing && distToCoop > 4.2) {
        c.group.position.x = 4.8 + Math.cos(baseA) * 2.35;
        c.group.position.z = -1.2 + Math.sin(baseA) * 2.35;
        c.group.lookAt(4.8, 0.2, -1.2);
        c.headPivot.rotation.set(0, 0, 0);
      } else if (day7HensFrozen && !isSeventh) {
        c.group.position.y = 0;
        c.group.lookAt(garr.group.position.x, 0.25, garr.group.position.z);
        c.headPivot.rotation.set(0, 0, 0);
        c.leftLegPivot.rotation.x = 0;
        c.rightLegPivot.rotation.x = 0;
      } else {
        const wander = isSeventh && simState.day >= 7 ? 0 : Math.sin(elapsed * 1.4 + idx) * 0.35;
        c.group.position.x = 7.8 + Math.cos(baseA) * 1.85 + wander;
        c.group.position.z = -1.8 + Math.sin(baseA) * 1.45;
        const stepOsc = Math.sin(elapsed * 5.8 + idx * 1.3);
        const peckWave = Math.max(0, Math.sin(elapsed * 3.1 + idx * 2.1));
        c.tailPivot.rotation.x = 0.08 * Math.sin(elapsed * 4.5 + idx);
        c.upperBeakPivot.rotation.x = -peckWave * 0.14;
        c.lowerBeakPivot.rotation.x = peckWave * 0.22;

        if (isSeventh) {
          c.group.rotation.y = THREE.MathUtils.damp(c.group.rotation.y, 0.35, 4, dt);
          c.headPivot.lookAt(garr.group.position.x, 1.05, garr.group.position.z);
          c.group.position.y = 0;
          c.leftLegPivot.rotation.x = 0;
          c.rightLegPivot.rotation.x = 0;
          c.leftWingPivot.rotation.z = 0;
          c.rightWingPivot.rotation.z = 0;
        } else if (simState.day >= 7) {
          c.group.lookAt(garr.group.position.x, 0.4, garr.group.position.z);
          c.bodyPivot.position.y = Math.abs(stepOsc) * 0.028;
          c.leftLegPivot.rotation.x = stepOsc * 0.28;
          c.rightLegPivot.rotation.x = -stepOsc * 0.28;
          c.leftWingPivot.rotation.z = Math.abs(stepOsc) * 0.09;
          c.rightWingPivot.rotation.z = -Math.abs(stepOsc) * 0.09;
          c.headPivot.rotation.set(0, 0, 0);
        } else {
          c.group.rotation.y = elapsed * 0.3 + idx;
          c.bodyPivot.position.y = Math.abs(stepOsc) * 0.032;
          c.leftLegPivot.rotation.x = stepOsc * 0.36;
          c.rightLegPivot.rotation.x = -stepOsc * 0.36;
          c.leftWingPivot.rotation.z = 0.04 + Math.max(0, stepOsc) * 0.14;
          c.rightWingPivot.rotation.z = -0.04 - Math.max(0, stepOsc) * 0.14;
          c.headPivot.rotation.x = Math.sin(elapsed * 5.2 + idx) * 0.14 + peckWave * 0.22;
        }
      }
    }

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
        giantRig.soilMesh.position.y = 0.19 + Math.sin(day12EventTime * 10) * 0.045;
        giantRig.cracksGroup.visible = day12EventTime > 0.55;
        giantRig.pearlGlowLight.intensity = day12EventTime > 0.9 ? 0.68 : 0;
        giantRig.giantEye.position.y = -0.85;
        giantRig.giantIris.position.set(0, 0, 0.96);
        giantRig.giantPupil.position.set(0, 0, 1.0);
      }
      // 1.5..2.2s: 21-frame emergence (0.7s @ 30fps) + warm cocoa pour SFX
      else if (day12EventTime < 2.2) {
        if (!day12CocoaPlayed) {
          day12CocoaPlayed = true;
          audioEngine.setEventSilenceDuck(true);
          audioEngine.playCocoaPourSfx(garr.group.position.z < -4);
        }
        const rawRise = Math.min(1, (day12EventTime - 1.5) / 0.7);
        const frame21 = Math.floor(rawRise * 21) / 21;
        giantRig.cracksGroup.visible = true;
        giantRig.pearlGlowLight.intensity = 0.72;
        giantRig.giantEye.position.y = THREE.MathUtils.lerp(-0.85, 1.32, frame21 * frame21 * (3 - 2 * frame21));
        giantRig.soilMesh.position.y = 0.28;
        giantRig.giantUpperLid.rotation.x = -0.15;
        giantRig.giantLowerLid.rotation.x = 0.12;
      }
      // 2.2s+: Hardstop beat -> Open wide -> Refocus -> Parallax iris+pupil tracking -> 4.2s Blink
      else {
        if (!day12HardstopDone) {
          day12HardstopDone = true;
        }
        giantRig.cracksGroup.visible = true;
        giantRig.pearlGlowLight.intensity = 0.78;
        giantRig.giantEye.position.y = 1.32 + Math.sin(elapsed * 2.2) * 0.025;
        giantRig.giantUpperLid.rotation.x = THREE.MathUtils.damp(giantRig.giantUpperLid.rotation.x, -0.78, 8, dt);
        giantRig.giantLowerLid.rotation.x = THREE.MathUtils.damp(giantRig.giantLowerLid.rotation.x, 0.64, 8, dt);

        if (day12EventTime < 3.9) {
          // Refocus House -> Coop -> Pond
          const seg = Math.floor((day12EventTime - 2.2) / 0.56);
          if (seg === 0) giantRig.giantEye.lookAt(0, 2, -8.5);
          else if (seg === 1) giantRig.giantEye.lookAt(7.8, 1, -4.2);
          else giantRig.giantEye.lookAt(7.6, 0.5, 4.6);
          giantRig.giantPupil.scale.setScalar(0.7);
          giantRig.giantIris.position.set(0, 0, 0.96);
          giantRig.giantPupil.position.set(0, 0, 1.0);
        } else {
          // Lock onto player + velocity lead vector + iris/pupil parallax!
          if (!day12ReadyNotified) {
            day12ReadyNotified = true;
            callbacksRef.current.onDay12EyePhase?.('ready_to_wave');
          }
          const leadX = garr.group.position.x + _v4.x * 0.35;
          const leadZ = garr.group.position.z + _v4.z * 0.35;
          giantRig.giantEye.lookAt(leadX, 1.15, leadZ);
          giantRig.giantPupil.scale.setScalar(1.0);

          // Parallax iris + pupil micro-offset relative to player direction
          const relX = THREE.MathUtils.clamp((leadX - largeBedWorldPos.x) * 0.015, -0.11, 0.11);
          const relY = THREE.MathUtils.clamp((garr.group.position.y + 0.9 - 1.32) * 0.04, -0.07, 0.07);
          giantRig.giantIris.position.x = THREE.MathUtils.damp(giantRig.giantIris.position.x, relX * 0.65, 10, dt);
          giantRig.giantIris.position.y = THREE.MathUtils.damp(giantRig.giantIris.position.y, relY * 0.65, 10, dt);
          giantRig.giantPupil.position.x = THREE.MathUtils.damp(giantRig.giantPupil.position.x, relX, 12, dt);
          giantRig.giantPupil.position.y = THREE.MathUtils.damp(giantRig.giantPupil.position.y, relY, 12, dt);

          // Gentle 4° tilt curiosity cue
          if (day12EventTime > 5.4 && day12EventTime < 6.8) {
            giantRig.giantEye.rotation.z += Math.sin((day12EventTime - 5.4) * Math.PI) * 0.07;
          }

          // Natural 4.2s blink cycle with 1-frame -25% saturation pulse
          const blinkPhase = (day12EventTime - 3.9) % 4.2;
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
      // Branch A: Wave reaction — lower eyelid lifts upward into happy squint + recede softly
      giantRig.giantEye.visible = true;
      giantRig.giantPupil.scale.setScalar(0.5);
      giantRig.giantLowerLid.rotation.x = THREE.MathUtils.damp(giantRig.giantLowerLid.rotation.x, 0.02, 10, dt);
      giantRig.giantUpperLid.rotation.x = THREE.MathUtils.damp(giantRig.giantUpperLid.rotation.x, -0.38, 8, dt);
      giantRig.giantEye.position.y = THREE.MathUtils.damp(giantRig.giantEye.position.y, -0.85, 3.2, dt);
      giantRig.pearlGlowLight.intensity = THREE.MathUtils.damp(giantRig.pearlGlowLight.intensity, 0, 4, dt);
    } else if (day12StepBackAnimTime > 0) {
      // Branch B: Step Back reaction — upper eyelid closes slowly top-down like a hood
      day12StepBackAnimTime = Math.max(0, day12StepBackAnimTime - dt);
      giantRig.giantEye.visible = day12StepBackAnimTime > 0.1;
      giantRig.giantUpperLid.rotation.x = THREE.MathUtils.damp(giantRig.giantUpperLid.rotation.x, 0.26, 7, dt);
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

    pond.pondEye.visible = milestone.isDay14PondEyeVisible;
    if (pond.pondEye.visible) {
      const blink = Math.abs(Math.sin(elapsed * 0.9)) < 0.08 ? 0.1 : 1;
      pond.pondEye.position.y = 0.08 + Math.sin(elapsed * 2.1) * 0.022;
      pond.pondEye.scale.set(1, 1, blink);
    }

    // 6. Edge Silhouette
    const distSil = garr.group.position.distanceTo(edgeSilhouette.position);
    edgeSilhouette.visible = dread > 0.22 && distSil > 7.5;

    // 7. Markers, Golden Spores, Drifting Blossom Petals, World-Space Prompt & Throttled Minimap
    for (let idx = 0; idx < markers.length; idx++) {
      markers[idx].mesh.position.y = Math.sin(elapsed * 2.2 + idx) * 0.05;
    }

    if (callbacksRef.current.onWorldPromptUpdate) {
      let nearestM: (typeof markers)[number] | null = null;
      let nearestDist = 4.0;
      if (screenState === 'playing') {
        for (const m of markers) {
          if (!m.mesh.visible) continue;
          const d = garr.group.position.distanceTo(m.mesh.position);
          if (d < nearestDist) {
            nearestDist = d;
            nearestM = m;
          }
        }
      }
      if (nearestM) {
        _v4.set(nearestM.mesh.position.x, nearestM.mesh.position.y + 1.45, nearestM.mesh.position.z);
        _v4.project(camera);
        const viewW = container.clientWidth || window.innerWidth;
        const viewH = container.clientHeight || window.innerHeight;
        const sx = Math.round((_v4.x * 0.5 + 0.5) * viewW);
        const sy = Math.round((-_v4.y * 0.5 + 0.5) * viewH);
        const inFront = _v4.z <= 1 && sx > 24 && sx < viewW - 24 && sy > 24 && sy < viewH - 24;
        if (inFront) {
          const moved =
            !lastWorldPrompt.visible ||
            lastWorldPrompt.label !== nearestM.label ||
            Math.abs(sx - lastWorldPrompt.screenX) >= 3 ||
            Math.abs(sy - lastWorldPrompt.screenY) >= 3;
          if (moved) {
            lastWorldPrompt.visible = true;
            lastWorldPrompt.screenX = sx;
            lastWorldPrompt.screenY = sy;
            lastWorldPrompt.label = nearestM.label;
            lastWorldPrompt.kind = nearestM.kind;
            lastWorldPrompt.id = nearestM.id;
            callbacksRef.current.onWorldPromptUpdate({ ...lastWorldPrompt });
          }
        } else if (lastWorldPrompt.visible) {
          lastWorldPrompt.visible = false;
          callbacksRef.current.onWorldPromptUpdate({ visible: false, screenX: 0, screenY: 0, label: '' });
        }
      } else if (lastWorldPrompt.visible) {
        lastWorldPrompt.visible = false;
        callbacksRef.current.onWorldPromptUpdate({ visible: false, screenX: 0, screenY: 0, label: '' });
      }
    }

    if (callbacksRef.current.onMinimapUpdate && screenState === 'playing') {
      const pNorm = normalizeWorldToMinimap(garr.group.position.x, garr.group.position.z, 15);
      if (
        Math.abs(pNorm.nx - lastMinimapNx) >= 0.015 ||
        Math.abs(pNorm.nz - lastMinimapNz) >= 0.015 ||
        simState.day !== lastMinimapDay
      ) {
        lastMinimapNx = pNorm.nx;
        lastMinimapNz = pNorm.nz;
        lastMinimapDay = simState.day;
        const dots: MinimapDot[] = [
          { id: 'player', nx: pNorm.nx, nz: pNorm.nz, kind: 'player' },
          { id: 'plot_center', ...normalizeWorldToMinimap(-3.4, 2.0, 15), kind: 'plot' },
          { id: 'pond', ...normalizeWorldToMinimap(7.6, 4.6, 15), kind: 'pond' },
          { id: 'coop', ...normalizeWorldToMinimap(7.8, -2.5, 15), kind: 'coop' },
          { id: 'mila', ...normalizeWorldToMinimap(mila.group.position.x, mila.group.position.z, 15), kind: 'mila' },
          { id: 'mailbox', ...normalizeWorldToMinimap(2.3, -2.5, 15), kind: 'mailbox' },
        ];
        if (simState.day >= 14) {
          dots.push({ id: 'cellar', ...normalizeWorldToMinimap(-3.85, -8.0, 15), kind: 'cellar' });
        }
        // Third House is NEVER placed on the minimap (isThirdHouseOnMinimap() === false)
        void isThirdHouseOnMinimap();
        callbacksRef.current.onMinimapUpdate(dots);
      }
    }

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

    if (petalInst.count > 0 && activeInteriorId === null) {
      petalInst.visible = true;
      for (let i = 0; i < petalInst.count; i++) {
        const pt = petalData[i];
        const fallY = ((pt.y - elapsed * pt.speed) % 2.8 + 2.8) % 2.8 + 0.15;
        _v1.set(
          pt.x + Math.sin(elapsed * 0.65 + pt.phase) * 0.9,
          fallY,
          pt.z + Math.cos(elapsed * 0.55 + pt.phase) * 0.75
        );
        _euler.set(elapsed * 1.1 + pt.phase, elapsed * 0.8 + pt.phase, Math.sin(elapsed + pt.phase) * 0.7);
        _quat.setFromEuler(_euler);
        _scale.setScalar(0.82 + Math.sin(elapsed * 1.4 + pt.phase) * 0.18);
        _mat4.compose(_v1, _quat, _scale);
        petalInst.setMatrixAt(i, _mat4);
      }
      petalInst.instanceMatrix.needsUpdate = true;
    } else {
      petalInst.visible = false;
    }

    if (beeSwarmInst.count > 0 && activeInteriorId === null) {
      beeSwarmInst.visible = true;
      for (let i = 0; i < beeSwarmInst.count; i++) {
        const b = beeData[i];
        const coords = computeBeeTargetCoords(
          i,
          b.hiveIdx,
          b.radius,
          b.speed,
          b.yBase,
          b.phase,
          elapsed,
          garr.group.position.x,
          garr.group.position.z,
          beePlayerOrbitBlend
        );
        _v1.set(coords.x, coords.y, coords.z);
        _euler.set(0, coords.yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(1);
        _mat4.compose(_v1, _quat, _scale);
        beeSwarmInst.setMatrixAt(i, _mat4);
      }
      beeSwarmInst.instanceMatrix.needsUpdate = true;
    } else {
      beeSwarmInst.visible = false;
    }

    if (smokerPuffInst.count > 0 && activeInteriorId === null) {
      smokerPuffInst.visible = true;
      pukhlya.smokerSpoutTip.getWorldPosition(smokerNozzleWorld);
      const puffIntensity = 0.55 + smokerRaise * 0.65;
      for (let i = 0; i < smokerPuffInst.count; i++) {
        const age = ((elapsed * 0.85 + i * (1.8 / smokerPuffInst.count)) % 1.8) / 1.8;
        _v1.set(
          smokerNozzleWorld.x + Math.sin(elapsed * 2.2 + i * 1.4) * 0.08 + age * 0.22,
          smokerNozzleWorld.y + age * 0.78,
          smokerNozzleWorld.z + Math.cos(elapsed * 1.9 + i * 1.1) * 0.08 + age * 0.14
        );
        _quat.identity();
        const sc = Math.max(0.01, (0.35 + age * 1.25) * (1 - age * 0.78) * puffIntensity);
        _scale.setScalar(sc);
        _mat4.compose(_v1, _quat, _scale);
        smokerPuffInst.setMatrixAt(i, _mat4);
      }
      smokerPuffInst.instanceMatrix.needsUpdate = true;
    } else {
      smokerPuffInst.visible = false;
    }

    if (smokeInst.count > 0 && activeInteriorId === null) {
      smokeInst.visible = true;
      for (let i = 0; i < smokeInst.count; i++) {
        const sm = smokeData[i];
        const age = ((elapsed * 0.45 + sm.phase) % 6.0) / 6.0;
        const baseX = sm.chimney === 0 ? 1.8 : 14.95;
        const baseY = sm.chimney === 0 ? 6.2 : 4.3;
        const baseZ = sm.chimney === 0 ? -9.7 : -7.3;
        _v1.set(
          baseX + Math.sin(elapsed * 0.8 + sm.driftAngle) * 0.25 + age * 0.55,
          baseY + age * 2.8,
          baseZ + Math.cos(elapsed * 0.7 + sm.driftAngle) * 0.22 - age * 0.35
        );
        _quat.identity();
        const puffs = (0.45 + age * 1.45) * (1 - age * 0.72);
        _scale.setScalar(Math.max(0.01, puffs));
        _mat4.compose(_v1, _quat, _scale);
        smokeInst.setMatrixAt(i, _mat4);
      }
      smokeInst.instanceMatrix.needsUpdate = true;
    } else {
      smokeInst.visible = false;
    }

    const showMoths = activeInteriorId === null && (isEvening || dread > 0.32);
    if (mothInst.count > 0 && showMoths) {
      mothInst.visible = true;
      for (let i = 0; i < mothInst.count; i++) {
        const m = mothData[i];
        const ax = m.anchorPorch ? 0 : playerLantern.position.x;
        const ay = m.anchorPorch ? 2.65 : playerLantern.position.y + 0.12;
        const az = m.anchorPorch ? -3.2 : playerLantern.position.z;
        const ang = elapsed * m.speed + m.phase;
        _v1.set(
          ax + Math.cos(ang) * m.radius,
          ay + Math.sin(elapsed * 5.2 + m.phase) * 0.16,
          az + Math.sin(ang) * m.radius
        );
        _euler.set(Math.sin(elapsed * 22 + m.phase) * 0.7, -ang, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(1);
        _mat4.compose(_v1, _quat, _scale);
        mothInst.setMatrixAt(i, _mat4);
      }
      mothInst.instanceMatrix.needsUpdate = true;
    } else {
      mothInst.visible = false;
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

  document.body.dataset.thirdHouse = isThirdHouseVisible(simState) ? 'visible' : 'hidden';

  return {
    setGameState(sim, screen) {
      const prevDay = simState.day;
      const prevScreen = screenState;
      const plotsChanged = sim.plots !== simState.plots;
      const becameActiveEvent = !simState.day12EyeActive && sim.day12EyeActive;
      const dayChanged = sim.day !== simState.day;
      simState = sim;
      screenState = screen;
      document.body.dataset.thirdHouse = isThirdHouseVisible(sim) ? 'visible' : 'hidden';
      if (dayChanged) {
        day7SequenceTimer = 0;
        day7FootstepTimer = 0;
      }
      if (plotsChanged) syncPlotsVisuals();
      if (becameActiveEvent) {
        day12EventTime = 0;
        day12HardstopDone = false;
        day12ReadyNotified = false;
        day12CocoaPlayed = false;
      }
      const arrivalKey = `${sim.day}:${sim.phase}:${screen}`;
      if (
        screen === 'playing' &&
        sim.day === 1 &&
        sim.phase === 'morning' &&
        activeInteriorId === null &&
        lastArrivalKey !== arrivalKey &&
        (prevDay !== 1 || prevScreen === 'title' || !lastArrivalKey)
      ) {
        lastArrivalKey = arrivalKey;
        garr.group.position.set(0, 0, 9.2);
        garr.group.rotation.y = Math.PI;
        camera.position.set(0, 8.5, 18.8);
        controls.target.set(0, 1.1, 8.8);
        controls.update();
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
    setDreadOverride(val) {
      dreadOverride = val;
    },
    enterInterior(id) {
      if (activeInteriorId === null) {
        savedOutdoorCamPos = camera.position.clone();
        savedOutdoorTarget = controls.target.clone();
        savedOutdoorPlayerPos = garr.group.position.clone();
        savedOutdoorPlayerYaw = garr.group.rotation.y;
      }
      activeInteriorId = id;
      highlightedInteriorItemId = null;
      interiorNeedleTimer = 0;
      garr.group.position.set(-1.95, -44.9, 1.35);
      garr.group.rotation.y = Math.PI * 0.78;
      camera.position.set(0, -41.85, 5.15);
      controls.target.set(0, -44.15, -0.65);
      controls.update();
      document.body.dataset.interior = id;
      document.body.dataset.interiorPlayer = '-1.95:1.35';
    },
    exitInterior() {
      activeInteriorId = null;
      highlightedInteriorItemId = null;
      interiorRig.group.visible = false;
      if (savedOutdoorPlayerPos) {
        garr.group.position.copy(savedOutdoorPlayerPos);
        garr.group.rotation.y = savedOutdoorPlayerYaw;
        savedOutdoorPlayerPos = null;
      }
      if (savedOutdoorCamPos && savedOutdoorTarget) {
        camera.position.copy(savedOutdoorCamPos);
        controls.target.copy(savedOutdoorTarget);
        controls.update();
      }
      document.body.dataset.interior = 'outdoor';
      delete document.body.dataset.interiorPlayer;
    },
    highlightInteriorItem(itemId) {
      highlightedInteriorItemId = itemId;
    },
    setPattern(pattern) {
      activePattern = pattern;
      const ringMat = reticleRing.material as THREE.MeshBasicMaterial;
      if (pattern === 'triangle') ringMat.color.setHex(0xc8974c);
      else if (pattern === 'star') ringMat.color.setHex(0xd88c9a);
      else if (pattern === 'circle') ringMat.color.setHex(0x6b9e78);
      else ringMat.color.setHex(0xb8a3d8);
    },
    triggerPattern() {
      if (activePattern === 'decoy') {
        const ready = simState.plots.find((p) => p.state === 'ready');
        if (ready) callbacksRef.current.onInteract('plot', ready.id);
        else triggerNearestInteractInternal();
        return;
      }
      if (activePattern === 'star') {
        const waterable = simState.plots.find((p) => p.state !== 'empty' && !p.wateredToday);
        if (waterable) {
          callbacksRef.current.onInteract('plot', waterable.id);
          return;
        }
      }
      if (activePattern === 'circle') {
        const empty = simState.plots.find((p) => p.state === 'empty');
        if (empty) {
          callbacksRef.current.onInteract('plot', empty.id);
          return;
        }
      }
      triggerNearestInteractInternal();
    },
    syncExternalState(patch) {
      if (typeof patch.isMobile === 'boolean') {
        isMobileViewport = patch.isMobile;
        const targetFov = isMobileViewport && window.innerHeight > window.innerWidth ? 52 : 46;
        if (Math.abs(camera.fov - targetFov) > 0.5) {
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }
        renderer.setPixelRatio(
          isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobileViewport ? 1.5 : 2)
        );
      }
      if (patch.inputMode && typeof document !== 'undefined') {
        document.body.dataset.inputMode = patch.inputMode;
      }
      if (typeof patch.reducedShake === 'boolean') {
        reducedShake = patch.reducedShake;
      }
    },
    recenterCamera() {
      recenterActive = true;
    },
    triggerJump() {
      triggerJumpInternal();
    },
    triggerNearestInteract() {
      triggerNearestInteractInternal();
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
      petalGeo.dispose();
      petalMat.dispose();
      cloverGeo.dispose();
      cloverMat.dispose();
      beeGeo.dispose();
      beeMat.dispose();
      smokerPuffGeo.dispose();
      smokerPuffMat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      mothGeo.dispose();
      mothMat.dispose();
      warmSpillMat.dispose();
      sporeGeo.dispose();
      sporeMat.dispose();
      harvestEyeGeo.dispose();
      harvestEyeMat.dispose();
      skyDome.geometry.dispose();
      skyDomeMat.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
