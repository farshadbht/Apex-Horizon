import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ActiveTrackEvent,
  BIOME_DEFINITIONS,
  BonusEvent,
  CHASSIS_SPECS,
  CarSkinId,
  GHOST_SPLIT_DURATION_SEC,
  GHOST_SPLIT_SAMPLE_COUNT,
  GraphicsQuality,
  MicroContractKind,
  ROAD_TIERS,
  SaveState,
  TelemetrySnapshot,
  TrackEventType,
  getAccelerationMps2,
  getBiomeBlendForDistance,
  getCornerStability,
  getDistanceDripPerKm,
  getEffectiveTopSpeedKmh,
  getEquippedSkinSpec,
  getGateDataYield,
  getMagnetRadius,
  getStarBaseValue,
  getStarDensityMultiplier,
  getSteeringSpeed,
  getStreakDecayMultiplier,
  getStreakHardCap,
  getTelemetryYieldMultiplier,
  getTuningModifiers,
  sampleGhostSplitDistance,
} from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { VehicleRig, applyVehicleSkin, buildGhostPaceCar, buildVehicleModel } from './carModel';
import {
  createAsphaltTexture,
  createContactShadowTexture,
  createHeadlightBeamTexture,
  createShoulderTexture,
  createTaillightRibbonTexture,
} from './textures';
import { TrackGenerator, TrackSample } from './trackGenerator';

export type ContractProgressDeltas = Partial<Record<MicroContractKind, number>>;

export interface EngineCallbacks {
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onStarCollected: (amount: number, isSuper: boolean) => void;
  onDataCollected: (amount: number) => void;
  onDistanceDrip: (starsEarned: number, deltaMeters: number, deltaSec: number) => void;
  onContractBatch: (deltas: ContractProgressDeltas) => void;
  onBestSplitRecorded: (samples: number[], totalMeters: number) => void;
  onBonusEvent: (event: BonusEvent) => void;
  onContextLost: (lost: boolean) => void;
}

interface StarEntity {
  active: boolean;
  s: number;
  laneOffset: number;
  worldPos: THREE.Vector3;
  isSuper: boolean;
  magnetized: boolean;
  missedCounted: boolean;
  phase: number;
}

interface GateEntity {
  active: boolean;
  s: number;
  triggered: boolean;
  group: THREE.Group;
  barMaterial: THREE.MeshStandardMaterial;
}

interface BoostPadEntity {
  active: boolean;
  triggered: boolean;
  s: number;
  laneOffset: number;
  worldPos: THREE.Vector3;
  quat: THREE.Quaternion;
}

interface BoulderEntity {
  active: boolean;
  smashed: boolean;
  s: number;
  laneOffset: number;
  radius: number;
  scale: number;
  rotY: number;
  worldPos: THREE.Vector3;
}

interface RampEntity {
  active: boolean;
  triggered: boolean;
  s: number;
  laneOffset: number;
  worldPos: THREE.Vector3;
  quat: THREE.Quaternion;
}

interface TrafficCarEntity {
  active: boolean;
  s: number;
  laneOffset: number;
  speedMps: number;
  slipstreamed: boolean;
  bumpedCooldown: number;
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
}

interface BurstParticle {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  color: THREE.Color;
}

const MAX_STARS = 88;
const MAX_GATES = 4;
const MAX_BOOST_PADS = 12;
const MAX_PARTICLES = 110;
const MAX_POSTS = 90;
const MAX_TREES = 96;
const MAX_BOULDERS = 36;
const MAX_RAMPS = 10;
const MAX_TRAFFIC = 6;

const POST_SPACING_M = 12;
const TREE_SPACING_M = 14;
const PROP_SPACING_M = 18;
const RAMP_SPACING_M = 75;

const LANE_CHOICES_2 = [-0.6, 0.6];
const LANE_CHOICES_3 = [-0.75, 0, 0.75];
const LANE_CHOICES_4 = [-0.8, -0.28, 0.28, 0.8];
const LANE_CHOICES_5 = [-0.84, -0.42, 0, 0.42, 0.84];

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _vecD = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const outerR = 0.72;
  const innerR = 0.34;
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createRampGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.4, 0);
  shape.lineTo(2.4, 0);
  shape.lineTo(2.4, 1.05);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.8,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -1.4);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createBoostPadGeometry(): THREE.ExtrudeGeometry {
  // Forward-pointing chevron pad on road surface (-Z is forward)
  const shape = new THREE.Shape();
  shape.moveTo(0, -1.6);
  shape.lineTo(1.25, -0.2);
  shape.lineTo(0.85, 0.2);
  shape.lineTo(0, -0.75);
  shape.lineTo(-0.85, 0.2);
  shape.lineTo(-1.25, -0.2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export class HorizonEngine {
  private canvas: HTMLCanvasElement;
  private callbacks: EngineCallbacks;
  private saveState: SaveState;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private fogExp: THREE.FogExp2;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private envMap: THREE.Texture | null = null;

  private track = new TrackGenerator();
  private carSample: TrackSample = {
    pos: new THREE.Vector3(),
    forward: new THREE.Vector3(0, 0, -1),
    right: new THREE.Vector3(1, 0, 0),
    normal: new THREE.Vector3(0, 1, 0),
    curvature: 0,
    bank: 0,
    pitch: 0,
  };
  private lookSample: TrackSample = {
    pos: new THREE.Vector3(),
    forward: new THREE.Vector3(0, 0, -1),
    right: new THREE.Vector3(1, 0, 0),
    normal: new THREE.Vector3(0, 1, 0),
    curvature: 0,
    bank: 0,
    pitch: 0,
  };

  private maxAnisotropy = 4;
  private asphaltTexture: THREE.CanvasTexture;
  private shoulderTexture: THREE.CanvasTexture;
  private contactShadowTexture: THREE.CanvasTexture;
  private headlightBeamTexture: THREE.CanvasTexture;
  private taillightRibbonTexture: THREE.CanvasTexture;
  private roadMaterial: THREE.MeshStandardMaterial;
  private terrainMaterial: THREE.MeshStandardMaterial;
  private canopyMaterial: THREE.MeshStandardMaterial;
  private boulderMaterial: THREE.MeshStandardMaterial;
  private postMaterial: THREE.MeshStandardMaterial;
  private skyShaderMaterial: THREE.ShaderMaterial;

  private roadGeo: THREE.BufferGeometry;
  private leftShoulderGeo: THREE.BufferGeometry;
  private rightShoulderGeo: THREE.BufferGeometry;
  private leftTerrainGeo: THREE.BufferGeometry;
  private rightTerrainGeo: THREE.BufferGeometry;
  private skyDome: THREE.Mesh;

  private postsInstanced: THREE.InstancedMesh;
  private trunksInstanced: THREE.InstancedMesh;
  private canopiesInstanced: THREE.InstancedMesh;
  private starsInstanced: THREE.InstancedMesh;
  private starHalosInstanced: THREE.InstancedMesh;
  private particlesInstanced: THREE.InstancedMesh;
  private bouldersInstanced: THREE.InstancedMesh;
  private rampsInstanced: THREE.InstancedMesh;
  private boostPadsInstanced: THREE.InstancedMesh;

  private stars: StarEntity[] = [];
  private gates: GateEntity[] = [];
  private boostPads: BoostPadEntity[] = [];
  private boulders: BoulderEntity[] = [];
  private ramps: RampEntity[] = [];
  private trafficCars: TrafficCarEntity[] = [];
  private particles: BurstParticle[] = [];

  private vehicleRig!: VehicleRig;
  private ghostCar: { root: THREE.Group; material: THREE.MeshBasicMaterial; dispose: () => void };
  private activeBuiltChassisTier = -1;
  private activeBuiltSkinId: CarSkinId | '' = '';
  private previewSkinId: CarSkinId | null = null;
  private garageInspect = false;
  private inspectBlend = 0;
  private activeBuiltRoadTier = -1;
  private activeBuiltLanes = -1;
  private currentRoadWidth = 9.4;

  // Driving physics state
  private playerS = 0;
  private sessionDistance = 0;
  private speedMps = 8;
  private laneOffset = 0;
  private lateralVel = 0;
  private steerInput = 0;
  private visualSteer = 0;
  private wheelSpinAngle = 0;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private currentFov = 56;
  private cameraShake = 0;

  // Airtime, curves, streak, slipstream & periodic events
  private airHeight = 0;
  private airVel = 0;
  private airTime = 0;
  private prevTrackPitch = 0;
  private slipstreamTimer = 0;
  private overdrivePadTimer = 0;
  private cleanCurveStreakSec = 0;
  private streakMultiplier = 1.0;
  private activeEvent: ActiveTrackEvent | null = null;
  private nextEventCooldownSec = 135;
  private nextEventKind: TrackEventType = 'starRush';
  private bonusEventSeq = 1;
  private currentBiomeDarkness = 0;
  private currentBiomeId = BIOME_DEFINITIONS[0].id;
  private currentBiomeName = BIOME_DEFINITIONS[0].name;

  // Ghost Pace Split & Micro-Contract batching
  private splitElapsedSec = 0;
  private splitStartS = 0;
  private splitSamples: number[] = [0];
  private lastSplitSecondRecorded = 0;
  private contractCleanDistAcc = 0;
  private contractHighSpeedDistAcc = 0;
  private contractAirtimeAcc = 0;
  private contractFlushTimer = 0;

  // Spawner cursors
  private nextStarSpawnS = 28;
  private nextGateSpawnS = 240;
  private nextBoostPadSpawnS = 80;
  private nextBoulderSpawnS = 90;
  private nextRampSpawnS = 140;
  private nextTrafficSpawnS = 110;
  private starLineOffset = 0;
  private starLineTarget = 0;
  private starLineCountRemaining = 0;
  private lastPostBucket = -999999;
  private lastTreeBucket = -999999;
  private dripMeterAccumulator = 0;
  private dripSecAccumulator = 0;

  private appliedQuality: GraphicsQuality | null = null;
  private particleDensityScale = 1.0;

  private keys = new Set<string>();
  private activeTouchDirs = new Map<number, number>();
  private buttonSteerDir = 0;

  private clock = new THREE.Clock();
  private frameId = 0;
  private paused = false;
  private disposed = false;
  private elapsed = 0;
  private lastHudEmit = 0;
  private camPos = new THREE.Vector3(0, 4, 10);
  private camTarget = new THREE.Vector3(0, 1.2, -10);

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(canvas: HTMLCanvasElement, initialState: SaveState, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.saveState = initialState;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    const horizonColor = new THREE.Color(BIOME_DEFINITIONS[0].fogHex);
    this.scene.background = horizonColor;
    this.fogExp = new THREE.FogExp2(BIOME_DEFINITIONS[0].fogHex, BIOME_DEFINITIONS[0].fogDensity);
    this.scene.fog = this.fogExp;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.envMap = envTarget.texture;
    this.scene.environment = this.envMap;
    roomEnv.dispose();
    pmrem.dispose();

    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.currentFov = aspect < 0.88 ? 66 : 54;
    this.camera = new THREE.PerspectiveCamera(this.currentFov, aspect, 0.3, 480);

    this.hemiLight = new THREE.HemisphereLight(
      BIOME_DEFINITIONS[0].hemiSkyHex,
      BIOME_DEFINITIONS[0].hemiGroundHex,
      BIOME_DEFINITIONS[0].hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      BIOME_DEFINITIONS[0].sunColorHex,
      BIOME_DEFINITIONS[0].sunIntensity
    );
    this.keyLight.position.set(22, 34, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    const shadowBound = 24;
    this.keyLight.shadow.camera.left = -shadowBound;
    this.keyLight.shadow.camera.right = shadowBound;
    this.keyLight.shadow.camera.top = shadowBound;
    this.keyLight.shadow.camera.bottom = -shadowBound;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight(0x9bd1ff, 0.55);
    rimLight.position.set(-20, 14, -26);
    this.scene.add(rimLight);

    const effectiveLanes = this.getTargetLanes();
    this.currentRoadWidth = this.getTargetRoadWidth();
    this.asphaltTexture = createAsphaltTexture(effectiveLanes, this.maxAnisotropy);
    this.shoulderTexture = createShoulderTexture(this.maxAnisotropy);
    this.contactShadowTexture = createContactShadowTexture();
    this.headlightBeamTexture = createHeadlightBeamTexture();
    this.taillightRibbonTexture = createTaillightRibbonTexture();

    const skyGeo = this.trackDisposable(new THREE.SphereGeometry(360, 20, 14));
    this.skyShaderMaterial = this.trackDisposable(
      new THREE.ShaderMaterial({
        uniforms: {
          uTopColor: { value: new THREE.Color(BIOME_DEFINITIONS[0].skyTopHex) },
          uMidColor: { value: new THREE.Color(BIOME_DEFINITIONS[0].skyMidHex) },
          uHorizonColor: { value: new THREE.Color(BIOME_DEFINITIONS[0].skyHorizonHex) },
        },
        vertexShader: `
          varying vec3 vLocalDir;
          void main() {
            vLocalDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          varying vec3 vLocalDir;
          void main() {
            float h = clamp(vLocalDir.y, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, h));
            col = mix(col, uTopColor, smoothstep(0.32, 0.92, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      })
    );
    this.skyDome = new THREE.Mesh(skyGeo, this.skyShaderMaterial);
    this.scene.add(this.skyDome);

    const nRows = this.track.totalNodes;
    this.roadGeo = this.trackDisposable(this.createRibbonGeometry(nRows));
    this.leftShoulderGeo = this.trackDisposable(this.createRibbonGeometry(nRows));
    this.rightShoulderGeo = this.trackDisposable(this.createRibbonGeometry(nRows));
    this.leftTerrainGeo = this.trackDisposable(this.createRibbonGeometry(nRows));
    this.rightTerrainGeo = this.trackDisposable(this.createRibbonGeometry(nRows));

    this.roadMaterial = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        map: this.asphaltTexture,
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    const shoulderMaterial = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        map: this.shoulderTexture,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    this.terrainMaterial = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: BIOME_DEFINITIONS[0].groundHex,
        roughness: 0.94,
        metalness: 0.0,
      })
    );

    const roadMesh = new THREE.Mesh(this.roadGeo, this.roadMaterial);
    roadMesh.receiveShadow = true;
    roadMesh.frustumCulled = false;

    const leftShoulder = new THREE.Mesh(this.leftShoulderGeo, shoulderMaterial);
    leftShoulder.receiveShadow = true;
    leftShoulder.frustumCulled = false;

    const rightShoulder = new THREE.Mesh(this.rightShoulderGeo, shoulderMaterial);
    rightShoulder.receiveShadow = true;
    rightShoulder.frustumCulled = false;

    const leftTerrain = new THREE.Mesh(this.leftTerrainGeo, this.terrainMaterial);
    leftTerrain.receiveShadow = true;
    leftTerrain.frustumCulled = false;

    const rightTerrain = new THREE.Mesh(this.rightTerrainGeo, this.terrainMaterial);
    rightTerrain.receiveShadow = true;
    rightTerrain.frustumCulled = false;

    this.scene.add(leftTerrain, rightTerrain, leftShoulder, rightShoulder, roadMesh);

    const postGeo = this.trackDisposable(new THREE.BoxGeometry(0.16, 0.85, 0.16));
    postGeo.translate(0, 0.425, 0);
    this.postMaterial = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      })
    );
    this.postsInstanced = new THREE.InstancedMesh(postGeo, this.postMaterial, MAX_POSTS);
    this.postsInstanced.frustumCulled = false;
    this.scene.add(this.postsInstanced);

    const trunkGeo = this.trackDisposable(new THREE.CylinderGeometry(0.22, 0.34, 1.8, 6));
    trunkGeo.translate(0, 0.9, 0);
    const trunkMat = this.trackDisposable(new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.92 }));
    this.trunksInstanced = new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_TREES);
    this.trunksInstanced.frustumCulled = false;
    this.trunksInstanced.castShadow = !this.isSoftwareGl;

    const canopyGeo = this.trackDisposable(new THREE.ConeGeometry(1.65, 4.4, 7));
    canopyGeo.translate(0, 3.6, 0);
    this.canopyMaterial = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: BIOME_DEFINITIONS[0].canopyHex,
        roughness: 0.85,
        flatShading: true,
      })
    );
    this.canopiesInstanced = new THREE.InstancedMesh(canopyGeo, this.canopyMaterial, MAX_TREES);
    this.canopiesInstanced.frustumCulled = false;
    this.canopiesInstanced.castShadow = !this.isSoftwareGl;
    this.scene.add(this.trunksInstanced, this.canopiesInstanced);

    // Off-road Boulders & Jump Ramps
    const boulderGeo = this.trackDisposable(new THREE.DodecahedronGeometry(1.0, 0));
    boulderGeo.translate(0, 0.65, 0);
    this.boulderMaterial = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: BIOME_DEFINITIONS[0].boulderHex,
        roughness: 0.9,
        flatShading: true,
      })
    );
    this.bouldersInstanced = new THREE.InstancedMesh(boulderGeo, this.boulderMaterial, MAX_BOULDERS);
    this.bouldersInstanced.frustumCulled = false;
    this.bouldersInstanced.castShadow = !this.isSoftwareGl;
    this.scene.add(this.bouldersInstanced);

    for (let i = 0; i < MAX_BOULDERS; i++) {
      this.boulders.push({
        active: false,
        smashed: false,
        s: 0,
        laneOffset: 0,
        radius: 1.1,
        scale: 1,
        rotY: 0,
        worldPos: new THREE.Vector3(),
      });
      this.hideInstance(this.bouldersInstanced, i);
    }

    const rampGeo = this.trackDisposable(createRampGeometry());
    const rampMat = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.25,
        roughness: 0.45,
        metalness: 0.2,
      })
    );
    this.rampsInstanced = new THREE.InstancedMesh(rampGeo, rampMat, MAX_RAMPS);
    this.rampsInstanced.frustumCulled = false;
    this.scene.add(this.rampsInstanced);

    for (let i = 0; i < MAX_RAMPS; i++) {
      this.ramps.push({
        active: false,
        triggered: false,
        s: 0,
        laneOffset: 0,
        worldPos: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
      });
      this.hideInstance(this.rampsInstanced, i);
    }

    // Overdrive Boost Pads (pooled InstancedMesh for Overdrive Zone event)
    const boostPadGeo = this.trackDisposable(createBoostPadGeometry());
    const boostPadMat = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.4,
      })
    );
    this.boostPadsInstanced = new THREE.InstancedMesh(boostPadGeo, boostPadMat, MAX_BOOST_PADS);
    this.boostPadsInstanced.frustumCulled = false;
    this.scene.add(this.boostPadsInstanced);

    for (let i = 0; i < MAX_BOOST_PADS; i++) {
      this.boostPads.push({
        active: false,
        triggered: false,
        s: 0,
        laneOffset: 0,
        worldPos: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
      });
      this.hideInstance(this.boostPadsInstanced, i);
    }

    this.initTrafficPool();

    const starGeo = this.trackDisposable(createStarGeometry());
    const starMat = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.72,
        metalness: 0.65,
        roughness: 0.22,
      })
    );
    this.starsInstanced = new THREE.InstancedMesh(starGeo, starMat, MAX_STARS);
    this.starsInstanced.frustumCulled = false;
    this.scene.add(this.starsInstanced);

    const haloGeo = this.trackDisposable(new THREE.RingGeometry(0.45, 0.74, 18));
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = this.trackDisposable(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    this.starHalosInstanced = new THREE.InstancedMesh(haloGeo, haloMat, MAX_STARS);
    this.starHalosInstanced.frustumCulled = false;
    this.scene.add(this.starHalosInstanced);

    for (let i = 0; i < MAX_STARS; i++) {
      this.stars.push({
        active: false,
        s: 0,
        laneOffset: 0,
        worldPos: new THREE.Vector3(),
        isSuper: false,
        magnetized: false,
        missedCounted: false,
        phase: Math.random() * Math.PI * 2,
      });
      this.hideInstance(this.starsInstanced, i);
      this.hideInstance(this.starHalosInstanced, i);
    }

    const pillarGeo = this.trackDisposable(new THREE.BoxGeometry(0.45, 5.2, 0.45));
    pillarGeo.translate(0, 2.6, 0);
    const pillarMat = this.trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 })
    );
    const topBarGeo = this.trackDisposable(new THREE.BoxGeometry(1, 0.42, 0.52));

    for (let i = 0; i < MAX_GATES; i++) {
      const group = new THREE.Group();
      const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
      leftPillar.position.x = -5;
      const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
      rightPillar.position.x = 5;

      const barMaterial = this.trackDisposable(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        })
      );
      const topBar = new THREE.Mesh(topBarGeo, barMaterial);
      topBar.position.y = 5.1;
      topBar.scale.x = 10.6;

      group.add(leftPillar, rightPillar, topBar);
      group.visible = false;
      this.scene.add(group);

      this.gates.push({
        active: false,
        s: 0,
        triggered: false,
        group,
        barMaterial,
      });
    }

    const particleGeo = this.trackDisposable(new THREE.OctahedronGeometry(0.16, 0));
    const particleMat = this.trackDisposable(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.particlesInstanced = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    this.particlesInstanced.frustumCulled = false;
    this.scene.add(this.particlesInstanced);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
        color: new THREE.Color(0xfbbf24),
      });
      this.hideInstance(this.particlesInstanced, i);
    }

    this.ghostCar = buildGhostPaceCar();
    this.scene.add(this.ghostCar.root);

    this.syncWorldConfig(this.saveState);
    this.updateBiomeAtmosphere(this.saveState.currentRunDistanceMeters);
    this.rebuildRoadRibbons();
    this.updateStaticPropsIfNeeded(true);
    this.spawnAheadCollectibles();

    this.track.sampleAtS(this.playerS, this.carSample);
    this.prevTrackPitch = this.carSample.pitch;
    this.camPos
      .copy(this.carSample.pos)
      .addScaledVector(this.carSample.forward, -8.5)
      .addScaledVector(this.carSample.normal, 3.8);
    this.camTarget.copy(this.carSample.pos).addScaledVector(this.carSample.forward, 12);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resize();
    this.bindEvents();
    this.clock.start();
    this.scheduleNextFrame();
  }

  private initTrafficPool(): void {
    const bodyGeo = this.trackDisposable(new THREE.BoxGeometry(1.72, 0.55, 3.9));
    const cabinGeo = this.trackDisposable(new THREE.BoxGeometry(1.42, 0.44, 1.9));
    const wheelBase = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10);
    wheelBase.rotateZ(Math.PI / 2);
    const wPos: Array<[number, number]> = [
      [-0.82, -1.2],
      [0.82, -1.2],
      [-0.82, 1.2],
      [0.82, 1.2],
    ];
    const wheelParts = wPos.map(([wx, wz]) => {
      const g = wheelBase.clone();
      g.translate(wx, 0.3, wz);
      return g;
    });
    const mergedTiresGeo = this.trackDisposable(mergeGeometries(wheelParts));
    wheelBase.dispose();
    wheelParts.forEach((g) => g.dispose());

    const tailGeo = this.trackDisposable(new THREE.BoxGeometry(1.36, 0.1, 0.08));

    const darkMat = this.trackDisposable(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));
    const tireMat = this.trackDisposable(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));
    const tailMat = this.trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xff3b4e, emissive: 0xef4444, emissiveIntensity: 1.2 })
    );

    const trafficColors = [0x64748b, 0x475569, 0x0f766e, 0x3b82f6, 0x94a3b8, 0x6366f1];

    for (let i = 0; i < MAX_TRAFFIC; i++) {
      const group = new THREE.Group();
      const bodyMat = this.trackDisposable(
        new THREE.MeshStandardMaterial({
          color: trafficColors[i % trafficColors.length],
          metalness: 0.35,
          roughness: 0.35,
        })
      );
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.48;
      body.castShadow = !this.isSoftwareGl;

      const cabin = new THREE.Mesh(cabinGeo, darkMat);
      cabin.position.set(0, 0.92, 0.15);

      const tail = new THREE.Mesh(tailGeo, tailMat);
      tail.position.set(0, 0.56, 1.96);

      const tires = new THREE.Mesh(mergedTiresGeo, tireMat);

      group.add(body, cabin, tail, tires);
      group.visible = false;
      this.scene.add(group);
      this.trafficCars.push({
        active: false,
        s: 0,
        laneOffset: 0,
        speedMps: 18,
        slipstreamed: false,
        bumpedCooldown: 0,
        group,
        bodyMaterial: bodyMat,
      });
    }
  }

  private trackDisposable<T extends { dispose: () => void }>(obj: T): T {
    this.disposables.push(obj);
    return obj;
  }

  private getActiveRoadSpec() {
    return ROAD_TIERS[Math.max(0, Math.min(ROAD_TIERS.length - 1, this.saveState.roadTier - 1))];
  }

  private getTargetLanes(): number {
    if (this.saveState.trackRulesEnabled.wideRoad) return 5;
    return this.getActiveRoadSpec().lanes;
  }

  private getTargetRoadWidth(): number {
    if (this.saveState.trackRulesEnabled.wideRoad) return 19.2;
    return this.getActiveRoadSpec().roadWidth;
  }

  private getActiveChassisSpec() {
    return CHASSIS_SPECS[Math.max(0, Math.min(CHASSIS_SPECS.length - 1, this.saveState.activeChassisTier - 1))];
  }

  updateSaveState(nextState: SaveState): void {
    this.saveState = nextState;
    this.syncWorldConfig(nextState);
  }

  setSkinPreview(skinId: CarSkinId | null): void {
    if (this.previewSkinId === skinId) return;
    this.previewSkinId = skinId;
    this.syncActiveSkin();
  }

  setGarageInspect(enabled: boolean): void {
    this.garageInspect = enabled;
  }

  private syncActiveSkin(): void {
    if (!this.vehicleRig) return;
    const effectiveSkinId = this.previewSkinId ?? this.saveState.equippedSkinId;
    const skinSpec = getEquippedSkinSpec(effectiveSkinId);
    if (this.activeBuiltSkinId !== skinSpec.id) {
      applyVehicleSkin(this.vehicleRig, this.getActiveChassisSpec(), skinSpec, this.maxAnisotropy);
      this.activeBuiltSkinId = skinSpec.id;
    }
  }

  setButtonSteer(dir: number): void {
    this.buttonSteerDir = THREE.MathUtils.clamp(dir, -1, 1);
  }

  resetRunPosition(): void {
    this.playerS = 0;
    this.sessionDistance = 0;
    this.speedMps = 8;
    this.laneOffset = 0;
    this.lateralVel = 0;
    this.airHeight = 0;
    this.airVel = 0;
    this.airTime = 0;
    this.slipstreamTimer = 0;
    this.overdrivePadTimer = 0;
    this.cleanCurveStreakSec = 0;
    this.streakMultiplier = 1.0;
    this.activeEvent = null;
    this.nextEventCooldownSec = 135;
    this.nextStarSpawnS = 28;
    this.nextGateSpawnS = 240;
    this.nextBoostPadSpawnS = 80;
    this.nextBoulderSpawnS = 90;
    this.nextRampSpawnS = 140;
    this.nextTrafficSpawnS = 110;
    this.lastPostBucket = -999999;
    this.lastTreeBucket = -999999;
    this.dripMeterAccumulator = 0;
    this.dripSecAccumulator = 0;
    this.splitElapsedSec = 0;
    this.splitStartS = 0;
    this.splitSamples = [0];
    this.lastSplitSecondRecorded = 0;
    this.contractCleanDistAcc = 0;
    this.contractHighSpeedDistAcc = 0;
    this.contractAirtimeAcc = 0;
    this.contractFlushTimer = 0;
    this.track.reset(0);

    for (let i = 0; i < MAX_STARS; i++) {
      this.stars[i].active = false;
      this.hideInstance(this.starsInstanced, i);
      this.hideInstance(this.starHalosInstanced, i);
    }
    for (let i = 0; i < MAX_GATES; i++) {
      this.gates[i].active = false;
      this.gates[i].group.visible = false;
    }
    for (let i = 0; i < MAX_BOOST_PADS; i++) {
      this.boostPads[i].active = false;
      this.hideInstance(this.boostPadsInstanced, i);
    }
    this.boostPadsInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_BOULDERS; i++) {
      this.boulders[i].active = false;
      this.hideInstance(this.bouldersInstanced, i);
    }
    for (let i = 0; i < MAX_RAMPS; i++) {
      this.ramps[i].active = false;
      this.hideInstance(this.rampsInstanced, i);
    }
    for (let i = 0; i < MAX_TRAFFIC; i++) {
      this.trafficCars[i].active = false;
      this.trafficCars[i].group.visible = false;
    }

    this.rebuildRoadRibbons();
    this.updateStaticPropsIfNeeded(true);
    this.spawnAheadCollectibles();
  }

  private syncWorldConfig(state: SaveState): void {
    const roadSpec = this.getActiveRoadSpec();
    const targetLanes = this.getTargetLanes();
    let needsRibbonRebuild = false;

    if (this.activeBuiltRoadTier !== roadSpec.tier) {
      this.activeBuiltRoadTier = roadSpec.tier;
      this.track.setBankStrength(roadSpec.bankStrength);
      this.track.refreshBanking();
      needsRibbonRebuild = true;
    }

    if (this.activeBuiltLanes !== targetLanes) {
      this.activeBuiltLanes = targetLanes;
      const oldTex = this.asphaltTexture;
      this.asphaltTexture = createAsphaltTexture(targetLanes, this.maxAnisotropy);
      this.roadMaterial.map = this.asphaltTexture;
      this.roadMaterial.needsUpdate = true;
      oldTex.dispose();

      const halfW = this.getTargetRoadWidth() / 2 + 0.6;
      this.gates.forEach((gate) => {
        const left = gate.group.children[0];
        const right = gate.group.children[1];
        const bar = gate.group.children[2];
        if (left) left.position.x = -halfW;
        if (right) right.position.x = halfW;
        if (bar) bar.scale.x = halfW * 2 + 0.7;
      });
      needsRibbonRebuild = true;
    }

    if (
      this.track.setModifiers(
        state.trackRulesEnabled.elevation,
        state.trackRulesEnabled.hairpins,
        this.playerS
      )
    ) {
      needsRibbonRebuild = true;
      this.updateStaticPropsIfNeeded(true);
    }

    if (!state.trackRulesEnabled.offroadProps) {
      for (let i = 0; i < MAX_BOULDERS; i++) {
        this.boulders[i].active = false;
        this.hideInstance(this.bouldersInstanced, i);
      }
      for (let i = 0; i < MAX_RAMPS; i++) {
        this.ramps[i].active = false;
        this.hideInstance(this.rampsInstanced, i);
      }
      this.bouldersInstanced.instanceMatrix.needsUpdate = true;
      this.rampsInstanced.instanceMatrix.needsUpdate = true;
    }
    if (!state.trackRulesEnabled.traffic) {
      for (let i = 0; i < MAX_TRAFFIC; i++) {
        this.trafficCars[i].active = false;
        this.trafficCars[i].group.visible = false;
      }
    }

    if (needsRibbonRebuild) {
      this.rebuildRoadRibbons();
      this.updateStaticPropsIfNeeded(true);
    }

    const chassisSpec = this.getActiveChassisSpec();
    const effectiveSkinId = this.previewSkinId ?? state.equippedSkinId;
    const skinSpec = getEquippedSkinSpec(effectiveSkinId);

    if (this.activeBuiltChassisTier !== chassisSpec.tier) {
      if (this.vehicleRig) {
        this.scene.remove(this.vehicleRig.root);
        this.vehicleRig.dispose();
      }
      this.vehicleRig = buildVehicleModel(
        chassisSpec,
        skinSpec,
        this.contactShadowTexture,
        this.headlightBeamTexture,
        this.taillightRibbonTexture,
        this.maxAnisotropy
      );
      this.scene.add(this.vehicleRig.root);
      this.activeBuiltChassisTier = chassisSpec.tier;
      this.activeBuiltSkinId = skinSpec.id;
      this.updateBiomeAtmosphere(this.saveState.currentRunDistanceMeters + this.dripMeterAccumulator);
    } else if (this.activeBuiltSkinId !== skinSpec.id && this.vehicleRig) {
      applyVehicleSkin(this.vehicleRig, chassisSpec, skinSpec, this.maxAnisotropy);
      this.activeBuiltSkinId = skinSpec.id;
    }

    if (this.appliedQuality !== state.graphicsQuality) {
      this.applyGraphicsQuality(state.graphicsQuality);
    }
  }

  private getPixelRatioForQuality(quality: GraphicsQuality): number {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'battery') return 1;
    if (quality === 'balanced') return Math.min(dpr, 1.5);
    return Math.min(dpr, 2);
  }

  private applyGraphicsQuality(quality: GraphicsQuality): void {
    this.appliedQuality = quality;
    const shadowsEnabled = !this.isSoftwareGl && quality !== 'battery';
    this.particleDensityScale = quality === 'high' ? 1.0 : quality === 'balanced' ? 0.7 : 0.4;

    this.renderer.setPixelRatio(this.getPixelRatioForQuality(quality));
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.renderer.shadowMap.needsUpdate = true;

    this.keyLight.castShadow = shadowsEnabled;
    this.trunksInstanced.castShadow = shadowsEnabled;
    this.canopiesInstanced.castShadow = shadowsEnabled;
    this.bouldersInstanced.castShadow = shadowsEnabled;

    for (let i = 0; i < MAX_TRAFFIC; i++) {
      const body = this.trafficCars[i].group.children[0];
      if (body) body.castShadow = shadowsEnabled;
    }
  }

  private createRibbonGeometry(rows: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(rows * 2 * 3);
    const normals = new Float32Array(rows * 2 * 3);
    const uvs = new Float32Array(rows * 2 * 2);
    const indices: number[] = [];

    for (let i = 0; i < rows - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  private rebuildRoadRibbons(): void {
    const nodes = this.track.nodes;
    const halfRoad = this.currentRoadWidth / 2;
    const shoulderWidth = 2.2;
    const terrainWidth = 84;

    const roadPos = this.roadGeo.attributes.position as THREE.BufferAttribute;
    const roadNorm = this.roadGeo.attributes.normal as THREE.BufferAttribute;
    const roadUv = this.roadGeo.attributes.uv as THREE.BufferAttribute;

    const lsPos = this.leftShoulderGeo.attributes.position as THREE.BufferAttribute;
    const lsNorm = this.leftShoulderGeo.attributes.normal as THREE.BufferAttribute;
    const lsUv = this.leftShoulderGeo.attributes.uv as THREE.BufferAttribute;

    const rsPos = this.rightShoulderGeo.attributes.position as THREE.BufferAttribute;
    const rsNorm = this.rightShoulderGeo.attributes.normal as THREE.BufferAttribute;
    const rsUv = this.rightShoulderGeo.attributes.uv as THREE.BufferAttribute;

    const ltPos = this.leftTerrainGeo.attributes.position as THREE.BufferAttribute;
    const ltNorm = this.leftTerrainGeo.attributes.normal as THREE.BufferAttribute;
    const ltUv = this.leftTerrainGeo.attributes.uv as THREE.BufferAttribute;

    const rtPos = this.rightTerrainGeo.attributes.position as THREE.BufferAttribute;
    const rtNorm = this.rightTerrainGeo.attributes.normal as THREE.BufferAttribute;
    const rtUv = this.rightTerrainGeo.attributes.uv as THREE.BufferAttribute;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const vRoad = n.s / 14;
      const vShoulder = n.s / 6;

      const outerUndulationL = Math.sin(n.s * 0.045) * 2.4 + Math.cos(n.s * 0.017) * 3.1;
      const outerUndulationR = Math.cos(n.s * 0.041 + 1.1) * 2.4 + Math.sin(n.s * 0.019) * 3.1;

      const idx0 = i * 2;
      const idx1 = i * 2 + 1;

      _vecA.copy(n.pos).addScaledVector(n.right, -halfRoad).addScaledVector(n.normal, 0.025);
      _vecB.copy(n.pos).addScaledVector(n.right, halfRoad).addScaledVector(n.normal, 0.025);
      roadPos.setXYZ(idx0, _vecA.x, _vecA.y, _vecA.z);
      roadPos.setXYZ(idx1, _vecB.x, _vecB.y, _vecB.z);
      roadNorm.setXYZ(idx0, n.normal.x, n.normal.y, n.normal.z);
      roadNorm.setXYZ(idx1, n.normal.x, n.normal.y, n.normal.z);
      roadUv.setXY(idx0, 0, vRoad);
      roadUv.setXY(idx1, 1, vRoad);

      _vecA.copy(n.pos).addScaledVector(n.right, -(halfRoad + shoulderWidth)).addScaledVector(n.normal, -0.02);
      _vecB.copy(n.pos).addScaledVector(n.right, -halfRoad).addScaledVector(n.normal, 0.015);
      lsPos.setXYZ(idx0, _vecA.x, _vecA.y, _vecA.z);
      lsPos.setXYZ(idx1, _vecB.x, _vecB.y, _vecB.z);
      lsNorm.setXYZ(idx0, n.normal.x, n.normal.y, n.normal.z);
      lsNorm.setXYZ(idx1, n.normal.x, n.normal.y, n.normal.z);
      lsUv.setXY(idx0, 1, vShoulder);
      lsUv.setXY(idx1, 0, vShoulder);

      _vecA.copy(n.pos).addScaledVector(n.right, halfRoad).addScaledVector(n.normal, 0.015);
      _vecB.copy(n.pos).addScaledVector(n.right, halfRoad + shoulderWidth).addScaledVector(n.normal, -0.02);
      rsPos.setXYZ(idx0, _vecA.x, _vecA.y, _vecA.z);
      rsPos.setXYZ(idx1, _vecB.x, _vecB.y, _vecB.z);
      rsNorm.setXYZ(idx0, n.normal.x, n.normal.y, n.normal.z);
      rsNorm.setXYZ(idx1, n.normal.x, n.normal.y, n.normal.z);
      rsUv.setXY(idx0, 0, vShoulder);
      rsUv.setXY(idx1, 1, vShoulder);

      _vecA.copy(n.pos).addScaledVector(n.right, -(halfRoad + shoulderWidth + terrainWidth));
      _vecA.y += outerUndulationL - 0.6;
      _vecB.copy(n.pos).addScaledVector(n.right, -(halfRoad + shoulderWidth - 0.2)).addScaledVector(n.normal, -0.04);
      ltPos.setXYZ(idx0, _vecA.x, _vecA.y, _vecA.z);
      ltPos.setXYZ(idx1, _vecB.x, _vecB.y, _vecB.z);
      ltNorm.setXYZ(idx0, 0, 1, 0);
      ltNorm.setXYZ(idx1, n.normal.x, n.normal.y, n.normal.z);
      ltUv.setXY(idx0, 0, vRoad);
      ltUv.setXY(idx1, 1, vRoad);

      _vecA.copy(n.pos).addScaledVector(n.right, halfRoad + shoulderWidth - 0.2).addScaledVector(n.normal, -0.04);
      _vecB.copy(n.pos).addScaledVector(n.right, halfRoad + shoulderWidth + terrainWidth);
      _vecB.y += outerUndulationR - 0.6;
      rtPos.setXYZ(idx0, _vecA.x, _vecA.y, _vecA.z);
      rtPos.setXYZ(idx1, _vecB.x, _vecB.y, _vecB.z);
      rtNorm.setXYZ(idx0, n.normal.x, n.normal.y, n.normal.z);
      rtNorm.setXYZ(idx1, 0, 1, 0);
      rtUv.setXY(idx0, 0, vRoad);
      rtUv.setXY(idx1, 1, vRoad);
    }

    roadPos.needsUpdate = true;
    roadNorm.needsUpdate = true;
    roadUv.needsUpdate = true;
    lsPos.needsUpdate = true;
    lsNorm.needsUpdate = true;
    lsUv.needsUpdate = true;
    rsPos.needsUpdate = true;
    rsNorm.needsUpdate = true;
    rsUv.needsUpdate = true;
    ltPos.needsUpdate = true;
    ltNorm.needsUpdate = true;
    ltUv.needsUpdate = true;
    rtPos.needsUpdate = true;
    rtNorm.needsUpdate = true;
    rtUv.needsUpdate = true;
  }

  private updateStaticPropsIfNeeded(force = false): void {
    const postBucket = Math.floor(this.playerS / POST_SPACING_M);
    const treeBucket = Math.floor(this.playerS / TREE_SPACING_M);
    const halfEdge = this.currentRoadWidth / 2 + 1.85;

    if (force || postBucket !== this.lastPostBucket) {
      this.lastPostBucket = postBucket;
      const firstS = this.track.nodes[0]?.s ?? 0;
      const lastS = this.track.nodes[this.track.nodes.length - 1]?.s ?? 400;
      const startPostS = Math.ceil(firstS / POST_SPACING_M) * POST_SPACING_M;

      let idx = 0;
      for (let s = startPostS; s < lastS - 4 && idx < MAX_POSTS - 1; s += POST_SPACING_M) {
        if (!this.track.sampleAtS(s, this.lookSample)) continue;

        for (const side of [-1, 1]) {
          if (idx >= MAX_POSTS) break;
          _vecA.copy(this.lookSample.pos).addScaledVector(this.lookSample.right, side * halfEdge);
          _euler.set(0, Math.atan2(-this.lookSample.forward.x, -this.lookSample.forward.z), 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _mat4.compose(_vecA, _quat, _scale);
          this.postsInstanced.setMatrixAt(idx, _mat4);
          idx++;
        }
      }
      for (let i = idx; i < MAX_POSTS; i++) {
        this.hideInstance(this.postsInstanced, i);
      }
      this.postsInstanced.instanceMatrix.needsUpdate = true;
    }

    if (force || treeBucket !== this.lastTreeBucket) {
      this.lastTreeBucket = treeBucket;
      const firstS = this.track.nodes[0]?.s ?? 0;
      const lastS = this.track.nodes[this.track.nodes.length - 1]?.s ?? 400;
      const startTreeS = Math.ceil(firstS / TREE_SPACING_M) * TREE_SPACING_M;

      let idx = 0;
      for (let s = startTreeS; s < lastS - 8 && idx < MAX_TREES - 1; s += TREE_SPACING_M) {
        if (!this.track.sampleAtS(s, this.lookSample)) continue;

        for (const side of [-1, 1]) {
          if (idx >= MAX_TREES) break;
          const hash = Math.abs(Math.sin(s * 12.9898 + side * 78.233) * 43758.5453) % 1;
          const hash2 = Math.abs(Math.sin(s * 39.346 + side * 11.135) * 23421.631) % 1;

          const distFromCenter = halfEdge + 7.5 + hash * 18;
          _vecA.copy(this.lookSample.pos).addScaledVector(this.lookSample.right, side * distFromCenter);
          _vecA.y -= 0.25;

          const treeScale = 0.85 + hash2 * 0.34;
          _euler.set(0, hash * Math.PI * 2, 0);
          _quat.setFromEuler(_euler);
          _scale.set(treeScale, treeScale * (0.9 + hash * 0.25), treeScale);
          _mat4.compose(_vecA, _quat, _scale);

          this.trunksInstanced.setMatrixAt(idx, _mat4);
          this.canopiesInstanced.setMatrixAt(idx, _mat4);

          const lum = 0.8 + hash * 0.26;
          _color.setRGB(lum, lum, lum);
          this.canopiesInstanced.setColorAt(idx, _color);
          idx++;
        }
      }
      for (let i = idx; i < MAX_TREES; i++) {
        this.hideInstance(this.trunksInstanced, i);
        this.hideInstance(this.canopiesInstanced, i);
      }
      this.trunksInstanced.instanceMatrix.needsUpdate = true;
      this.canopiesInstanced.instanceMatrix.needsUpdate = true;
      if (this.canopiesInstanced.instanceColor) {
        this.canopiesInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private findInactiveStar(): StarEntity | null {
    for (let i = 0; i < MAX_STARS; i++) {
      if (!this.stars[i].active) return this.stars[i];
    }
    return null;
  }

  private findInactiveBoostPadIdx(): number {
    for (let i = 0; i < MAX_BOOST_PADS; i++) {
      if (!this.boostPads[i].active) return i;
    }
    return -1;
  }

  private findInactiveGate(): GateEntity | null {
    for (let i = 0; i < MAX_GATES; i++) {
      if (!this.gates[i].active) return this.gates[i];
    }
    return null;
  }

  private findInactiveBoulderIdx(): number {
    for (let i = 0; i < MAX_BOULDERS; i++) {
      if (!this.boulders[i].active) return i;
    }
    return -1;
  }

  private findInactiveRampIdx(): number {
    for (let i = 0; i < MAX_RAMPS; i++) {
      if (!this.ramps[i].active) return i;
    }
    return -1;
  }

  private findInactiveTrafficCar(): TrafficCarEntity | null {
    for (let i = 0; i < MAX_TRAFFIC; i++) {
      if (!this.trafficCars[i].active) return this.trafficCars[i];
    }
    return null;
  }

  private spawnAheadCollectibles(): void {
    const lastNodeS = this.track.nodes[this.track.nodes.length - 1]?.s ?? 400;
    const horizonS = Math.min(lastNodeS - 18, this.playerS + 340);
    const lanes = this.getTargetLanes();
    const maxLane = this.currentRoadWidth / 2 - 1.15;

    const isStarRush = this.activeEvent?.type === 'starRush';
    const isOverdrive = this.activeEvent?.type === 'overdrive';

    const densityMult =
      getStarDensityMultiplier(this.saveState.upgrades.density) *
      (this.saveState.trackRulesEnabled.wideRoad ? 1.35 : 1.0) *
      (isStarRush ? 1.65 : 1.0);
    const spacing = Math.max(3.2, 12.2 / densityMult);

    // 1. Stars
    while (this.nextStarSpawnS < horizonS) {
      const slot = this.findInactiveStar();
      if (!slot) break;

      if (this.starLineCountRemaining <= 0) {
        const laneChoices =
          lanes === 2
            ? LANE_CHOICES_2
            : lanes === 3
              ? LANE_CHOICES_3
              : lanes === 4
                ? LANE_CHOICES_4
                : LANE_CHOICES_5;
        const pick = laneChoices[Math.floor(Math.random() * laneChoices.length)];
        this.starLineTarget = pick * maxLane;
        this.starLineCountRemaining = 4 + Math.floor(Math.random() * (lanes >= 5 || isStarRush ? 7 : 5));
      }

      this.starLineOffset = THREE.MathUtils.lerp(this.starLineOffset, this.starLineTarget, 0.38);
      this.starLineCountRemaining--;

      if (this.track.sampleAtS(this.nextStarSpawnS, this.lookSample)) {
        const clampedLane = THREE.MathUtils.clamp(this.starLineOffset, -maxLane, maxLane);
        slot.active = true;
        slot.s = this.nextStarSpawnS;
        slot.laneOffset = clampedLane;
        slot.isSuper = Math.random() < (isStarRush ? 0.14 : 0.08) + this.saveState.upgrades.starValue * 0.0025;
        slot.magnetized = false;
        slot.missedCounted = false;
        slot.worldPos
          .copy(this.lookSample.pos)
          .addScaledVector(this.lookSample.right, clampedLane)
          .addScaledVector(this.lookSample.normal, 0.95);
      }

      this.nextStarSpawnS += spacing;
    }

    // 2. Overdrive Zone Boost Pads (during Overdrive Zone Track Event)
    if (isOverdrive) {
      while (this.nextBoostPadSpawnS < horizonS) {
        const idx = this.findInactiveBoostPadIdx();
        if (idx === -1) break;

        if (this.track.sampleAtS(this.nextBoostPadSpawnS, this.lookSample)) {
          const laneIdx = Math.floor(Math.random() * lanes);
          const laneWidth = this.currentRoadWidth / lanes;
          const laneOffset = -this.currentRoadWidth / 2 + (laneIdx + 0.5) * laneWidth;

          const pad = this.boostPads[idx];
          pad.active = true;
          pad.triggered = false;
          pad.s = this.nextBoostPadSpawnS;
          pad.laneOffset = laneOffset;
          pad.worldPos
            .copy(this.lookSample.pos)
            .addScaledVector(this.lookSample.right, laneOffset)
            .addScaledVector(this.lookSample.normal, 0.045);

          _mat4.makeBasis(
            this.lookSample.right,
            this.lookSample.normal,
            _vecC.copy(this.lookSample.forward).negate()
          );
          pad.quat.setFromRotationMatrix(_mat4);
          _scale.set(1, 1, 1);
          _mat4.compose(pad.worldPos, pad.quat, _scale);
          this.boostPadsInstanced.setMatrixAt(idx, _mat4);
        }
        this.nextBoostPadSpawnS += 42 + Math.random() * 18;
      }
      this.boostPadsInstanced.instanceMatrix.needsUpdate = true;
    } else {
      this.nextBoostPadSpawnS = Math.max(this.nextBoostPadSpawnS, this.playerS + 65);
    }

    // 3. Telemetry Gates
    if (this.saveState.telemetryUnlocked) {
      const gateSpacing = Math.max(140, 290 - this.saveState.upgrades.gateBoost * 3.5);
      while (this.nextGateSpawnS < horizonS) {
        const gateSlot = this.findInactiveGate();
        if (!gateSlot) break;

        if (this.track.sampleAtS(this.nextGateSpawnS, this.lookSample)) {
          gateSlot.active = true;
          gateSlot.s = this.nextGateSpawnS;
          gateSlot.triggered = false;
          gateSlot.barMaterial.emissive.setHex(0x06b6d4);
          gateSlot.barMaterial.color.setHex(0x38bdf8);
          gateSlot.group.position.copy(this.lookSample.pos);

          _mat4.makeBasis(
            this.lookSample.right,
            this.lookSample.normal,
            _vecC.copy(this.lookSample.forward).negate()
          );
          gateSlot.group.quaternion.setFromRotationMatrix(_mat4);
          gateSlot.group.visible = true;
        }
        this.nextGateSpawnS += gateSpacing;
      }
    } else {
      this.nextGateSpawnS = Math.max(this.nextGateSpawnS, this.playerS + 160);
    }

    // 4. Off-Road Boulders & Jump Ramps
    if (this.saveState.trackRulesEnabled.offroadProps) {
      const halfRoad = this.currentRoadWidth / 2;
      while (this.nextBoulderSpawnS < horizonS) {
        const idx = this.findInactiveBoulderIdx();
        if (idx === -1) break;

        if (this.track.sampleAtS(this.nextBoulderSpawnS, this.lookSample)) {
          const side = Math.random() > 0.5 ? 1 : -1;
          const offsetFromRoad = 3.2 + Math.random() * 9.5;
          const laneOffset = side * (halfRoad + offsetFromRoad);
          const b = this.boulders[idx];
          b.active = true;
          b.smashed = false;
          b.s = this.nextBoulderSpawnS;
          b.laneOffset = laneOffset;
          b.scale = 0.85 + Math.random() * 0.65;
          b.radius = 1.15 * b.scale;
          b.rotY = Math.random() * Math.PI * 2;
          b.worldPos.copy(this.lookSample.pos).addScaledVector(this.lookSample.right, laneOffset);

          _euler.set(0, b.rotY, 0);
          _quat.setFromEuler(_euler);
          _scale.set(b.scale * 1.15, b.scale * 0.9, b.scale);
          _mat4.compose(b.worldPos, _quat, _scale);
          this.bouldersInstanced.setMatrixAt(idx, _mat4);
          const bLum = 0.8 + Math.random() * 0.24;
          _color.setRGB(bLum, bLum, bLum);
          this.bouldersInstanced.setColorAt(idx, _color);
        }
        this.nextBoulderSpawnS += PROP_SPACING_M + Math.random() * 10;
      }
      this.bouldersInstanced.instanceMatrix.needsUpdate = true;
      if (this.bouldersInstanced.instanceColor) this.bouldersInstanced.instanceColor.needsUpdate = true;

      while (this.nextRampSpawnS < horizonS) {
        const idx = this.findInactiveRampIdx();
        if (idx === -1) break;

        if (this.track.sampleAtS(this.nextRampSpawnS, this.lookSample)) {
          const side = Math.random() > 0.5 ? 1 : -1;
          const laneOffset = side * (halfRoad + 4.8 + Math.random() * 5.0);
          const r = this.ramps[idx];
          r.active = true;
          r.triggered = false;
          r.s = this.nextRampSpawnS;
          r.laneOffset = laneOffset;
          r.worldPos.copy(this.lookSample.pos).addScaledVector(this.lookSample.right, laneOffset);

          _mat4.makeBasis(
            this.lookSample.right,
            this.lookSample.normal,
            _vecC.copy(this.lookSample.forward).negate()
          );
          r.quat.setFromRotationMatrix(_mat4);
          _scale.set(1, 1, 1);
          _mat4.compose(r.worldPos, r.quat, _scale);
          this.rampsInstanced.setMatrixAt(idx, _mat4);
        }
        this.nextRampSpawnS += RAMP_SPACING_M + Math.random() * 35;
      }
      this.rampsInstanced.instanceMatrix.needsUpdate = true;
    } else {
      this.nextBoulderSpawnS = Math.max(this.nextBoulderSpawnS, this.playerS + 80);
      this.nextRampSpawnS = Math.max(this.nextRampSpawnS, this.playerS + 120);
    }

    // 5. AI Traffic Cars
    if (this.saveState.trackRulesEnabled.traffic) {
      const topSpeedMps =
        getEffectiveTopSpeedKmh(this.saveState.upgrades.topSpeed, this.saveState.activeChassisTier) / 3.6;

      while (this.nextTrafficSpawnS < horizonS) {
        const car = this.findInactiveTrafficCar();
        if (!car) break;

        const laneWidth = this.currentRoadWidth / lanes;
        const laneIdx = Math.floor(Math.random() * lanes);
        const laneCenter = -this.currentRoadWidth / 2 + (laneIdx + 0.5) * laneWidth;

        car.active = true;
        car.s = Math.max(this.nextTrafficSpawnS, this.playerS + 140);
        car.laneOffset = laneCenter;
        car.speedMps = topSpeedMps * (0.46 + Math.random() * 0.16);
        car.slipstreamed = false;
        car.bumpedCooldown = 0;
        car.group.visible = true;

        this.nextTrafficSpawnS = car.s + 65 + Math.random() * 55;
      }
    } else {
      this.nextTrafficSpawnS = Math.max(this.nextTrafficSpawnS, this.playerS + 110);
    }
  }

  private emitBurst(origin: THREE.Vector3, hexColor: number, count = 12): void {
    const targetCount = Math.max(2, Math.round(count * this.particleDensityScale));
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < targetCount; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.38 + Math.random() * 0.25;
      p.pos.copy(origin);
      const angle = Math.random() * Math.PI * 2;
      const spd = 3.5 + Math.random() * 6.5;
      p.vel.set(Math.cos(angle) * spd, 2.5 + Math.random() * 5.0, Math.sin(angle) * spd);
      p.scale = 0.8 + Math.random() * 0.7;
      p.color.setHex(hexColor);
      spawned++;
    }
  }

  private pushBonusEvent(label: string, tone: BonusEvent['tone']): void {
    this.callbacks.onBonusEvent({
      id: this.bonusEventSeq++,
      label,
      tone,
    });
  }

  private hideInstance(mesh: THREE.InstancedMesh, index: number): void {
    _mat4.makeScale(0, 0, 0);
    mesh.setMatrixAt(index, _mat4);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = (): void => {
    this.resize();
  };

  resize(): void {
    const w = this.canvas.parentElement?.clientWidth || window.innerWidth;
    const h = this.canvas.parentElement?.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(this.getPixelRatioForQuality(this.saveState.graphicsQuality));
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'KeyA', 'KeyD', 'KeyS'].includes(e.code)) {
      soundEngine.unlock();
      this.keys.add(e.code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    soundEngine.unlock();
    const rect = this.canvas.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const dir = relX < 0.5 ? -1 : 1;
    this.activeTouchDirs.set(e.pointerId, dir);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.activeTouchDirs.has(e.pointerId)) return;
    const rect = this.canvas.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    this.activeTouchDirs.set(e.pointerId, relX < 0.5 ? -1 : 1);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    this.activeTouchDirs.delete(e.pointerId);
  };

  pauseSimulation(): void {
    if (this.paused || this.disposed) return;
    this.paused = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.keys.clear();
    this.activeTouchDirs.clear();
    this.buttonSteerDir = 0;
    soundEngine.suspend();
  }

  resumeSimulation(): void {
    if (!this.paused || this.disposed) return;
    this.paused = false;
    soundEngine.resume();
    this.clock.getDelta();
    this.scheduleNextFrame();
  }

  private updateBiomeAtmosphere(runDistMeters: number): void {
    const { primaryIndex, secondaryIndex, alpha, displayBiome } = getBiomeBlendForDistance(runDistMeters);
    const biomeA = BIOME_DEFINITIONS[primaryIndex];
    const biomeB = BIOME_DEFINITIONS[secondaryIndex];
    this.currentBiomeId = displayBiome.id;
    this.currentBiomeName = displayBiome.name;

    const uTop = this.skyShaderMaterial.uniforms.uTopColor.value as THREE.Color;
    const uMid = this.skyShaderMaterial.uniforms.uMidColor.value as THREE.Color;
    const uHor = this.skyShaderMaterial.uniforms.uHorizonColor.value as THREE.Color;

    uTop.copy(_colorA.set(biomeA.skyTopHex)).lerp(_colorB.set(biomeB.skyTopHex), alpha);
    uMid.copy(_colorA.set(biomeA.skyMidHex)).lerp(_colorB.set(biomeB.skyMidHex), alpha);
    uHor.copy(_colorA.set(biomeA.skyHorizonHex)).lerp(_colorB.set(biomeB.skyHorizonHex), alpha);

    this.fogExp.color.copy(_colorA.set(biomeA.fogHex)).lerp(_colorB.set(biomeB.fogHex), alpha);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.fogExp.color);
    }
    this.fogExp.density = THREE.MathUtils.lerp(biomeA.fogDensity, biomeB.fogDensity, alpha);

    this.keyLight.color
      .copy(_colorA.set(biomeA.sunColorHex))
      .lerp(_colorB.set(biomeB.sunColorHex), alpha);
    this.keyLight.intensity = THREE.MathUtils.lerp(biomeA.sunIntensity, biomeB.sunIntensity, alpha);

    this.hemiLight.color
      .copy(_colorA.set(biomeA.hemiSkyHex))
      .lerp(_colorB.set(biomeB.hemiSkyHex), alpha);
    this.hemiLight.groundColor
      .copy(_colorA.set(biomeA.hemiGroundHex))
      .lerp(_colorB.set(biomeB.hemiGroundHex), alpha);
    this.hemiLight.intensity = THREE.MathUtils.lerp(biomeA.hemiIntensity, biomeB.hemiIntensity, alpha);

    this.terrainMaterial.color
      .copy(_colorA.set(biomeA.groundHex))
      .lerp(_colorB.set(biomeB.groundHex), alpha);
    this.canopyMaterial.color
      .copy(_colorA.set(biomeA.canopyHex))
      .lerp(_colorB.set(biomeB.canopyHex), alpha);
    this.boulderMaterial.color
      .copy(_colorA.set(biomeA.boulderHex))
      .lerp(_colorB.set(biomeB.boulderHex), alpha);

    const darkness = THREE.MathUtils.lerp(biomeA.darkness, biomeB.darkness, alpha);
    this.currentBiomeDarkness = darkness;
    this.postMaterial.emissiveIntensity = 0.55 + darkness * 1.15;

    if (this.vehicleRig) {
      this.vehicleRig.headlightMaterial.emissiveIntensity = 0.9 + darkness * 2.1;
      this.vehicleRig.headlightBeamMaterial.opacity = darkness * 0.36;
      this.vehicleRig.taillightRibbonMaterial.opacity = 0.06 + darkness * 0.34;
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = (): void => {
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.clock.getDelta();
    this.callbacks.onContextLost(false);
    if (!this.paused) {
      this.scheduleNextFrame();
    }
  };

  private computeSteeringInput(): number {
    let dir = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dir -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dir += 1;

    if (this.activeTouchDirs.size > 0) {
      let touchSum = 0;
      for (const v of this.activeTouchDirs.values()) {
        touchSum += v;
      }
      dir = THREE.MathUtils.clamp(dir + Math.sign(touchSum), -1, 1);
    }

    if (this.buttonSteerDir !== 0) {
      dir = this.buttonSteerDir;
    }

    return dir;
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed || this.paused) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepSimulation(dt: number): void {
    const currentRunDist = this.saveState.currentRunDistanceMeters + this.dripMeterAccumulator;
    this.updateBiomeAtmosphere(currentRunDist);

    const equippedSkin = getEquippedSkinSpec(this.saveState.equippedSkinId);
    const roadSpec = this.getActiveRoadSpec();
    const tuningMods = getTuningModifiers(this.saveState.tuning, this.saveState.unlockedChassisTier);
    const gripStability = Math.min(
      0.96,
      getCornerStability(this.saveState.upgrades.grip) *
        (1 + (equippedSkin.perk.gripPct ?? 0)) *
        tuningMods.gripMult
    );
    const streakMax = getStreakHardCap(this.saveState.upgrades.streakCap);
    const decayMult = getStreakDecayMultiplier(this.saveState.apexUpgrades.streakDecay);
    const telemetryYieldMult =
      getTelemetryYieldMultiplier(this.saveState.apexUpgrades.telemetryYield) *
      (1 + (equippedSkin.perk.telemetryPct ?? 0));

    // Periodic Track Events (every 2.25 - 2.75 minutes)
    if (this.activeEvent) {
      this.activeEvent.remainingSec -= dt;
      if (this.activeEvent.remainingSec <= 0) {
        this.activeEvent = null;
        this.nextEventCooldownSec = 135 + Math.random() * 30;
      }
    } else {
      this.nextEventCooldownSec -= dt;
      if (this.nextEventCooldownSec <= 0) {
        const type = this.nextEventKind;
        this.nextEventKind = type === 'starRush' ? 'overdrive' : 'starRush';
        this.activeEvent = {
          type,
          remainingSec: 15,
          durationSec: 15,
        };
        this.nextBoostPadSpawnS = this.playerS + 42;
        this.pushBonusEvent(
          type === 'starRush' ? 'Star Rush Sector (15s)' : 'Overdrive Zone (15s)',
          'boost'
        );
        soundEngine.playGatePass();
      }
    }

    // Smoothly animate road width expansion
    const targetRoadWidth = this.getTargetRoadWidth();
    if (Math.abs(this.currentRoadWidth - targetRoadWidth) > 0.015) {
      this.currentRoadWidth = THREE.MathUtils.damp(this.currentRoadWidth, targetRoadWidth, 5.5, dt);
      this.rebuildRoadRibbons();
      this.updateStaticPropsIfNeeded(true);
    }
    const halfRoad = this.currentRoadWidth / 2;

    // 1. Sample track at playerS
    this.track.sampleAtS(this.playerS, this.carSample);

    // 2. Speed, Bounded Boosts & Automatic Acceleration
    if (this.slipstreamTimer > 0) {
      this.slipstreamTimer = Math.max(0, this.slipstreamTimer - dt);
    }
    if (this.overdrivePadTimer > 0) {
      this.overdrivePadTimer = Math.max(0, this.overdrivePadTimer - dt);
    }

    const baseTopSpeedKmh = Math.round(
      getEffectiveTopSpeedKmh(this.saveState.upgrades.topSpeed, this.saveState.activeChassisTier) *
        tuningMods.topSpeedMult
    );
    // Bounded additive speed boost (capped at +26% even if Slipstream + Overdrive overlap)
    const speedBoostPct = Math.min(
      0.26,
      (this.slipstreamTimer > 0 ? 0.2 : 0) + (this.overdrivePadTimer > 0 ? 0.18 : 0)
    );
    const topSpeedKmh = Math.round(baseTopSpeedKmh * (1 + speedBoostPct));
    const topSpeedMps = topSpeedKmh / 3.6;
    const accel =
      getAccelerationMps2(this.saveState.upgrades.acceleration) *
      tuningMods.accelMult *
      (speedBoostPct > 0 ? 1.55 : 1);

    const curveMagnitude = Math.min(1, Math.abs(this.carSample.curvature) / 0.019);
    const curveDrag = curveMagnitude * (1 - gripStability) * 0.25;
    const braking = this.keys.has('ArrowDown') || this.keys.has('KeyS');

    const offroadAllowed = this.saveState.trackRulesEnabled.offroadProps;
    const onShoulder = Math.abs(this.laneOffset) > halfRoad - 0.55;
    const deepOffroad = Math.abs(this.laneOffset) > halfRoad + (offroadAllowed ? 2.8 : 1.35);

    let targetSpeedMps = topSpeedMps * (1 - curveDrag);
    if (braking) {
      targetSpeedMps *= 0.48;
    } else if (deepOffroad) {
      targetSpeedMps *= offroadAllowed ? 0.72 : 0.46;
    } else if (onShoulder) {
      targetSpeedMps *= offroadAllowed ? 0.86 : 0.66;
    }

    if (this.speedMps < targetSpeedMps) {
      this.speedMps = Math.min(targetSpeedMps, this.speedMps + accel * dt);
    } else {
      const decelRate = braking ? 28 : deepOffroad ? 14 : 9;
      this.speedMps = Math.max(targetSpeedMps, this.speedMps - decelRate * dt);
    }

    // Smoothly decay streak if grazing shoulder or driving off-road
    if (onShoulder && this.airHeight < 0.05) {
      this.streakMultiplier = Math.max(1.0, this.streakMultiplier - 0.24 * decayMult * dt);
    }

    this.vehicleRig.taillightMaterial.emissiveIntensity =
      braking || onShoulder ? 2.8 : 1.1 + this.currentBiomeDarkness * 1.2;

    // 3. Steering & Lateral Physics
    this.steerInput = this.computeSteeringInput();
    const steerSpeed =
      getSteeringSpeed(
        this.saveState.upgrades.grip,
        this.saveState.activeChassisTier,
        this.saveState.sensitivity
      ) * tuningMods.steerMult;
    const targetLatVel = this.steerInput * steerSpeed * (this.airHeight > 0.2 ? 0.45 : 1);
    this.lateralVel = THREE.MathUtils.damp(this.lateralVel, targetLatVel, 12, dt);

    const centrifugal =
      this.carSample.curvature * this.speedMps * this.speedMps * (1 - gripStability * 0.8) * 0.032;
    this.laneOffset += (this.lateralVel + centrifugal) * dt;

    const maxExcursion = halfRoad + (offroadAllowed ? 13.5 : 2.35);
    if (Math.abs(this.laneOffset) > maxExcursion) {
      this.laneOffset = THREE.MathUtils.clamp(this.laneOffset, -maxExcursion, maxExcursion);
      this.lateralVel *= 0.4;
    } else if (!offroadAllowed && deepOffroad && Math.sign(this.steerInput) !== Math.sign(this.laneOffset)) {
      this.laneOffset -= Math.sign(this.laneOffset) * 2.1 * dt;
    }

    // 4. Advance Distance & Crest Airtime
    const ds = this.speedMps * dt;
    this.playerS += ds;
    this.sessionDistance += ds;

    const pitchRate = (this.carSample.pitch - this.prevTrackPitch) / Math.max(0.001, dt);
    this.prevTrackPitch = this.carSample.pitch;

    if (
      this.saveState.trackRulesEnabled.elevation &&
      this.airHeight <= 0.02 &&
      pitchRate < -0.22 &&
      this.speedMps > 24
    ) {
      const launchVel = Math.min(
        9.2,
        (-pitchRate - 0.2) * (this.speedMps * 0.42) * tuningMods.airLaunchMult
      );
      if (launchVel > 1.8) {
        this.airVel = launchVel;
      }
    }

    const baseStarVal = Math.max(
      1,
      Math.round(
        getStarBaseValue(this.saveState.upgrades.starValue) *
          roadSpec.yieldMultiplier *
          (1 + (equippedSkin.perk.starPct ?? 0)) *
          tuningMods.starYieldMult
      )
    );

    if (this.airHeight > 0 || this.airVel > 0) {
      this.airVel -= 22 * dt;
      this.airHeight += this.airVel * dt;
      if (this.airHeight > 0.16) {
        this.airTime += dt;
        this.contractAirtimeAcc += dt;
      }
      if (this.airHeight <= 0) {
        this.airHeight = 0;
        this.airVel = 0;
        if (this.airTime >= 0.28) {
          const maxCap = Math.max(8, baseStarVal * 10);
          const airBonus = Math.min(maxCap, Math.max(2, Math.round(this.airTime * 9 * baseStarVal)));
          this.callbacks.onStarCollected(airBonus, false);
          soundEngine.playStarCollect(false);
          this.pushBonusEvent(`Airtime +${airBonus} ★`, 'star');
          this.cameraShake = 0.08;
        }
        this.airTime = 0;
      }
    }

    // Clean-line high-speed curve bonus
    if (
      this.saveState.trackRulesEnabled.hairpins &&
      curveMagnitude > 0.42 &&
      this.speedMps >= topSpeedMps * 0.72 &&
      !onShoulder
    ) {
      this.cleanCurveStreakSec += dt;
      if (this.cleanCurveStreakSec >= 1.5) {
        this.cleanCurveStreakSec = 0;
        const apexBonus = Math.max(3, Math.round(baseStarVal * 3.0));
        this.callbacks.onStarCollected(apexBonus, false);
        this.callbacks.onContractBatch({ cleanApex: 1 });
        soundEngine.playStarCollect(false);
        this.pushBonusEvent(`Clean Apex +${apexBonus} ★`, 'star');
      }
    } else if (onShoulder || curveMagnitude < 0.25) {
      this.cleanCurveStreakSec = Math.max(0, this.cleanCurveStreakSec - dt * 1.5);
    }

    // Continuous Micro-Contract accumulation & throttled flush
    if (!onShoulder) {
      this.contractCleanDistAcc += ds;
    }
    if (this.speedMps >= topSpeedMps * 0.85) {
      this.contractHighSpeedDistAcc += ds;
    }
    this.contractFlushTimer += dt;
    if (this.contractFlushTimer >= 0.4) {
      this.contractFlushTimer = 0;
      if (
        this.contractCleanDistAcc > 0.5 ||
        this.contractHighSpeedDistAcc > 0.5 ||
        this.contractAirtimeAcc > 0.05
      ) {
        this.callbacks.onContractBatch({
          cleanDistance: this.contractCleanDistAcc,
          highSpeedDistance: this.contractHighSpeedDistAcc,
          airtimeSec: this.contractAirtimeAcc,
        });
        this.contractCleanDistAcc = 0;
        this.contractHighSpeedDistAcc = 0;
        this.contractAirtimeAcc = 0;
      }
    }

    // Ghost Pace Split recording & 1-draw-call Ghost Car playback
    this.splitElapsedSec += dt;
    const intSec = Math.floor(this.splitElapsedSec);
    while (this.lastSplitSecondRecorded < intSec && this.lastSplitSecondRecorded < GHOST_SPLIT_DURATION_SEC) {
      this.lastSplitSecondRecorded++;
      this.splitSamples.push(this.playerS - this.splitStartS);
    }
    if (this.splitElapsedSec >= GHOST_SPLIT_DURATION_SEC) {
      const totalSplitMeters = this.playerS - this.splitStartS;
      if (this.splitSamples.length >= GHOST_SPLIT_SAMPLE_COUNT) {
        this.splitSamples[GHOST_SPLIT_SAMPLE_COUNT - 1] = totalSplitMeters;
      } else {
        this.splitSamples.push(totalSplitMeters);
      }
      if (totalSplitMeters > this.saveState.bestSplitTotalMeters + 10) {
        this.callbacks.onBestSplitRecorded(this.splitSamples.slice(0, GHOST_SPLIT_SAMPLE_COUNT), totalSplitMeters);
        if (this.saveState.bestSplitTotalMeters > 0) {
          this.pushBonusEvent('New 30s Pace Split!', 'boost');
        }
      }
      this.splitStartS = this.playerS;
      this.splitElapsedSec = 0;
      this.splitSamples = [0];
      this.lastSplitSecondRecorded = 0;
    }

    if (this.saveState.bestSplitDistances.length >= 2) {
      const ghostRelDist = sampleGhostSplitDistance(this.saveState.bestSplitDistances, this.splitElapsedSec);
      const ghostS = this.splitStartS + ghostRelDist;
      const deltaS = ghostS - this.playerS;
      if (deltaS > -25 && deltaS < 220 && this.track.sampleAtS(ghostS, this.lookSample)) {
        this.ghostCar.root.visible = true;
        this.ghostCar.root.position
          .copy(this.lookSample.pos)
          .addScaledVector(this.lookSample.normal, 0.04);
        _mat4.makeBasis(
          this.lookSample.right,
          this.lookSample.normal,
          _vecB.copy(this.lookSample.forward).negate()
        );
        this.ghostCar.root.quaternion.setFromRotationMatrix(_mat4);
        const fade = Math.min(1, this.splitElapsedSec * 1.2, (GHOST_SPLIT_DURATION_SEC - this.splitElapsedSec) * 1.2);
        this.ghostCar.material.opacity = 0.22 * Math.max(0.05, fade);
      } else {
        this.ghostCar.root.visible = false;
      }
    } else {
      this.ghostCar.root.visible = false;
    }

    // Passive Distance Drip + 1x Playtime Tracking
    this.dripMeterAccumulator += ds;
    this.dripSecAccumulator += dt;
    if (this.dripMeterAccumulator >= 25) {
      const dripPerKm = getDistanceDripPerKm(this.saveState.upgrades.distanceDrip) * roadSpec.yieldMultiplier;
      const earned = Math.max(1, Math.round((this.dripMeterAccumulator / 1000) * dripPerKm));
      this.callbacks.onDistanceDrip(earned, this.dripMeterAccumulator, this.dripSecAccumulator);
      this.dripMeterAccumulator = 0;
      this.dripSecAccumulator = 0;
    }

    if (this.track.advanceTo(this.playerS)) {
      this.rebuildRoadRibbons();
      this.updateStaticPropsIfNeeded(false);
      this.spawnAheadCollectibles();
    }

    // Floating-origin rebase every ~3.5 km
    this.track.sampleAtS(this.playerS, this.carSample);
    if (this.carSample.pos.lengthSq() > 3500 * 3500) {
      const shift = _vecC.copy(this.carSample.pos);
      this.track.rebaseOrigin(shift);
      this.camPos.sub(shift);
      this.camTarget.sub(shift);
      for (let i = 0; i < MAX_STARS; i++) {
        if (this.stars[i].active) this.stars[i].worldPos.sub(shift);
      }
      for (let i = 0; i < MAX_GATES; i++) {
        if (this.gates[i].active) this.gates[i].group.position.sub(shift);
      }
      for (let i = 0; i < MAX_BOOST_PADS; i++) {
        if (this.boostPads[i].active) {
          this.boostPads[i].worldPos.sub(shift);
          if (!this.boostPads[i].triggered) {
            _scale.set(1, 1, 1);
            _mat4.compose(this.boostPads[i].worldPos, this.boostPads[i].quat, _scale);
            this.boostPadsInstanced.setMatrixAt(i, _mat4);
          }
        }
      }
      this.boostPadsInstanced.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < MAX_BOULDERS; i++) {
        if (this.boulders[i].active) {
          this.boulders[i].worldPos.sub(shift);
          if (!this.boulders[i].smashed) {
            _euler.set(0, this.boulders[i].rotY, 0);
            _quat.setFromEuler(_euler);
            _scale.set(this.boulders[i].scale * 1.15, this.boulders[i].scale * 0.9, this.boulders[i].scale);
            _mat4.compose(this.boulders[i].worldPos, _quat, _scale);
            this.bouldersInstanced.setMatrixAt(i, _mat4);
          }
        }
      }
      this.bouldersInstanced.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < MAX_RAMPS; i++) {
        if (this.ramps[i].active) {
          this.ramps[i].worldPos.sub(shift);
          _scale.set(1, 1, 1);
          _mat4.compose(this.ramps[i].worldPos, this.ramps[i].quat, _scale);
          this.rampsInstanced.setMatrixAt(i, _mat4);
        }
      }
      this.rampsInstanced.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (this.particles[i].active) this.particles[i].pos.sub(shift);
      }
      this.rebuildRoadRibbons();
      this.updateStaticPropsIfNeeded(true);
      this.track.sampleAtS(this.playerS, this.carSample);
    }

    // 5. Update Vehicle Transform
    const carWorldPos = _vecA
      .copy(this.carSample.pos)
      .addScaledVector(this.carSample.right, this.laneOffset)
      .addScaledVector(this.carSample.normal, 0.025 + this.airHeight);

    this.vehicleRig.root.position.copy(carWorldPos);

    _mat4.makeBasis(
      this.carSample.right,
      this.carSample.normal,
      _vecB.copy(this.carSample.forward).negate()
    );
    this.vehicleRig.root.quaternion.setFromRotationMatrix(_mat4);

    this.visualSteer = THREE.MathUtils.damp(this.visualSteer, this.steerInput, 14, dt);
    this.vehicleRig.root.rotateY(-this.visualSteer * 0.14);

    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, -this.visualSteer * 0.065, 10, dt);
    const targetPitch =
      this.airHeight > 0.1
        ? THREE.MathUtils.clamp(this.airVel * 0.022, -0.18, 0.22)
        : braking
          ? -0.04
          : (this.speedMps / Math.max(1, topSpeedMps)) * 0.025;
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 8, dt);
    this.vehicleRig.bodyGroup.rotation.z = this.bodyRoll;
    this.vehicleRig.bodyGroup.rotation.x = this.bodyPitch;

    if (onShoulder && this.airHeight < 0.05 && this.speedMps > 8) {
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0.04, 18, dt);
      this.vehicleRig.bodyGroup.position.y = Math.sin(this.elapsed * 55) * 0.022;
      soundEngine.playShoulderRumble();
    } else {
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
      this.vehicleRig.bodyGroup.position.y = 0;
    }

    this.wheelSpinAngle += (this.speedMps / 0.33) * dt;
    for (let i = 0; i < this.vehicleRig.wheels.length; i++) {
      this.vehicleRig.wheels[i].rotation.x = -this.wheelSpinAngle;
    }
    for (let i = 0; i < this.vehicleRig.frontWheelPivots.length; i++) {
      this.vehicleRig.frontWheelPivots[i].rotation.y = -this.visualSteer * 0.32;
    }

    // 6. Update Stars, Streak Combo & Collection
    const magnetRadius =
      getMagnetRadius(this.saveState.upgrades.magnet) *
      (1 + (equippedSkin.perk.magnetPct ?? 0)) *
      tuningMods.magnetRadiusMult;
    const magnetPullRadius = magnetRadius + 4.8;

    for (let i = 0; i < MAX_STARS; i++) {
      const star = this.stars[i];
      if (!star.active) continue;

      // Missed star smoothly decays combo streak
      if (!star.missedCounted && !star.magnetized && star.s < this.playerS - 4.5) {
        star.missedCounted = true;
        this.streakMultiplier = Math.max(1.0, this.streakMultiplier - 0.07 * decayMult);
      }

      if (star.s < this.playerS - 18) {
        star.active = false;
        this.hideInstance(this.starsInstanced, i);
        this.hideInstance(this.starHalosInstanced, i);
        continue;
      }

      const distToCar = star.worldPos.distanceTo(carWorldPos);
      if (distToCar < magnetPullRadius) {
        star.magnetized = true;
      }

      if (star.magnetized) {
        const pullSpeed = Math.max(24, this.speedMps * 1.45);
        _vecB.copy(carWorldPos).addScaledVector(this.carSample.normal, 0.75).sub(star.worldPos);
        const len = _vecB.length();
        if (len <= Math.max(1.35, magnetRadius * 0.55) || distToCar <= magnetRadius * 0.78) {
          star.active = false;
          this.hideInstance(this.starsInstanced, i);
          this.hideInstance(this.starHalosInstanced, i);

          // Bounded clean-driving streak growth (capped strictly at 2.5x -> 4.0x)
          if (!onShoulder) {
            this.streakMultiplier = Math.min(streakMax, this.streakMultiplier + 0.06);
          }

          const rawValue = star.isSuper ? baseStarVal * 5 : baseStarVal;
          const earned = Math.max(1, Math.round(rawValue * this.streakMultiplier));
          this.emitBurst(star.worldPos, star.isSuper ? 0x38bdf8 : 0xfbbf24, star.isSuper ? 18 : 10);
          soundEngine.playStarCollect(star.isSuper);
          this.callbacks.onStarCollected(earned, star.isSuper);
          this.callbacks.onContractBatch({ collectStars: 1 });
          continue;
        }
        _vecB.normalize();
        star.worldPos.addScaledVector(_vecB, pullSpeed * dt);
      }

      const bob = Math.sin(this.elapsed * 3.8 + star.phase) * 0.18;
      _vecB.copy(star.worldPos);
      _vecB.y += bob;
      _euler.set(0, this.elapsed * 2.4 + star.phase, 0);
      _quat.setFromEuler(_euler);
      const sScale = star.isSuper ? 1.32 : 1.0;
      _scale.set(sScale, sScale, sScale);
      _mat4.compose(_vecB, _quat, _scale);
      this.starsInstanced.setMatrixAt(i, _mat4);
      _color.setHex(star.isSuper ? 0x38bdf8 : 0xfbbf24);
      this.starsInstanced.setColorAt(i, _color);

      _vecB.copy(star.worldPos);
      _vecB.y -= 0.84;
      _quat.identity();
      const pulse = 0.92 + Math.sin(this.elapsed * 4.5 + star.phase) * 0.1;
      _scale.set(sScale * pulse, 1, sScale * pulse);
      _mat4.compose(_vecB, _quat, _scale);
      this.starHalosInstanced.setMatrixAt(i, _mat4);
    }
    this.starsInstanced.instanceMatrix.needsUpdate = true;
    if (this.starsInstanced.instanceColor) this.starsInstanced.instanceColor.needsUpdate = true;
    this.starHalosInstanced.instanceMatrix.needsUpdate = true;

    // 7. Update Overdrive Boost Pads
    let boostPadsChanged = false;
    for (let i = 0; i < MAX_BOOST_PADS; i++) {
      const pad = this.boostPads[i];
      if (!pad.active) continue;

      if (pad.s < this.playerS - 18) {
        pad.active = false;
        this.hideInstance(this.boostPadsInstanced, i);
        boostPadsChanged = true;
        continue;
      }

      if (!pad.triggered && this.airHeight < 0.8) {
        const dsPad = Math.abs(this.playerS - pad.s);
        const dlPad = Math.abs(this.laneOffset - pad.laneOffset);
        if (dsPad < 2.2 && dlPad < 2.0) {
          pad.triggered = true;
          this.overdrivePadTimer = 2.2;
          this.hideInstance(this.boostPadsInstanced, i);
          boostPadsChanged = true;
          const padBonus = Math.max(3, Math.round(baseStarVal * 2.5));
          this.callbacks.onStarCollected(padBonus, true);
          this.emitBurst(pad.worldPos, 0x22d3ee, 16);
          soundEngine.playGatePass();
          this.pushBonusEvent(`Overdrive +${padBonus} ★`, 'boost');
        }
      }
    }
    if (boostPadsChanged) {
      this.boostPadsInstanced.instanceMatrix.needsUpdate = true;
    }

    // 8. Update Telemetry Gates
    for (let i = 0; i < MAX_GATES; i++) {
      const gate = this.gates[i];
      if (!gate.active) continue;

      if (gate.s < this.playerS - 20) {
        gate.active = false;
        gate.group.visible = false;
        continue;
      }

      if (!gate.triggered && this.playerS >= gate.s - 1.2) {
        gate.triggered = true;
        gate.barMaterial.emissive.setHex(0x10b981);
        gate.barMaterial.color.setHex(0x34d399);

        const speedRatio = THREE.MathUtils.clamp(this.speedMps / Math.max(1, topSpeedMps), 0.4, 1.2);
        const baseGateData = getGateDataYield(this.saveState.upgrades.gateBoost);
        const dataEarned = Math.max(
          1,
          Math.round(baseGateData * roadSpec.yieldMultiplier * telemetryYieldMult * (0.6 + speedRatio * 0.6))
        );
        this.emitBurst(carWorldPos, 0x38bdf8, 16);
        soundEngine.playGatePass();
        this.callbacks.onDataCollected(dataEarned);
        this.callbacks.onContractBatch({ telemetryGates: 1 });
        this.pushBonusEvent(`Gate +${dataEarned} Data`, 'data');
      }
    }

    // 9. Update Off-Road Boulders & Ramps
    if (this.saveState.trackRulesEnabled.offroadProps) {
      let bouldersChanged = false;
      const reinforced = this.saveState.activeChassisTier >= 5 || this.saveState.upgrades.grip >= 12;

      for (let i = 0; i < MAX_BOULDERS; i++) {
        const b = this.boulders[i];
        if (!b.active) continue;
        if (b.s < this.playerS - 18) {
          b.active = false;
          this.hideInstance(this.bouldersInstanced, i);
          bouldersChanged = true;
          continue;
        }
        if (!b.smashed && this.airHeight < 1.2) {
          const dsProp = Math.abs(this.playerS - b.s);
          const dlProp = Math.abs(this.laneOffset - b.laneOffset);
          if (dsProp < 2.2 && dlProp < b.radius + 0.9) {
            b.smashed = true;
            this.hideInstance(this.bouldersInstanced, i);
            bouldersChanged = true;

            if (reinforced) {
              const smashData = Math.max(
                2,
                Math.round(
                  (2 + this.saveState.activeChassisTier * 0.6) * roadSpec.yieldMultiplier * telemetryYieldMult
                )
              );
              this.emitBurst(b.worldPos, 0x38bdf8, 16);
              soundEngine.playGatePass();
              this.callbacks.onContractBatch({ propSmashes: 1 });
              if (!this.saveState.telemetryUnlocked) {
                this.callbacks.onStarCollected(smashData * 5, false);
              } else {
                this.callbacks.onDataCollected(smashData);
                this.pushBonusEvent(`Smash +${smashData} Data`, 'data');
              }
            } else {
              this.speedMps *= 0.66;
              this.streakMultiplier = Math.max(1.0, this.streakMultiplier - 0.45 * decayMult);
              this.cameraShake = 0.14;
              this.emitBurst(b.worldPos, 0xf97316, 14);
              soundEngine.playShoulderRumble();
            }
          }
        }
      }
      if (bouldersChanged) {
        this.bouldersInstanced.instanceMatrix.needsUpdate = true;
      }

      let rampsChanged = false;
      for (let i = 0; i < MAX_RAMPS; i++) {
        const r = this.ramps[i];
        if (!r.active) continue;
        if (r.s < this.playerS - 20) {
          r.active = false;
          this.hideInstance(this.rampsInstanced, i);
          rampsChanged = true;
          continue;
        }
        if (!r.triggered && this.airHeight < 0.8) {
          const dsRamp = Math.abs(this.playerS - r.s);
          const dlRamp = Math.abs(this.laneOffset - r.laneOffset);
          if (dsRamp < 2.6 && dlRamp < 2.1) {
            r.triggered = true;
            this.airVel = Math.max(this.airVel, 8.8 + this.speedMps * 0.12);
            this.emitBurst(r.worldPos, 0xfbbf24, 14);
            soundEngine.playStarCollect(true);
          }
        }
      }
      if (rampsChanged) {
        this.rampsInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    // 10. Update AI Traffic & Slipstream Pass Mechanics
    if (this.saveState.trackRulesEnabled.traffic) {
      for (let i = 0; i < MAX_TRAFFIC; i++) {
        const tCar = this.trafficCars[i];
        if (!tCar.active) continue;

        tCar.s += tCar.speedMps * dt;
        if (tCar.bumpedCooldown > 0) tCar.bumpedCooldown -= dt;

        if (tCar.s < this.playerS - 26 || tCar.s > this.playerS + 390) {
          tCar.active = false;
          tCar.group.visible = false;
          continue;
        }

        if (this.track.sampleAtS(tCar.s, this.lookSample)) {
          _vecB
            .copy(this.lookSample.pos)
            .addScaledVector(this.lookSample.right, tCar.laneOffset)
            .addScaledVector(this.lookSample.normal, 0.025);
          tCar.group.position.copy(_vecB);
          _mat4.makeBasis(
            this.lookSample.right,
            this.lookSample.normal,
            _vecC.copy(this.lookSample.forward).negate()
          );
          tCar.group.quaternion.setFromRotationMatrix(_mat4);
        }

        if (this.airHeight < 1.3) {
          const dsDiff = tCar.s - this.playerS;
          const dlDiff = Math.abs(this.laneOffset - tCar.laneOffset);

          if (Math.abs(dsDiff) < 3.6 && dlDiff < 1.8 && tCar.bumpedCooldown <= 0) {
            tCar.bumpedCooldown = 1.0;
            this.speedMps *= 0.72;
            this.streakMultiplier = Math.max(1.0, this.streakMultiplier - 0.55 * decayMult);
            const nudgeDir = this.laneOffset >= tCar.laneOffset ? 1 : -1;
            this.laneOffset += nudgeDir * 0.9;
            this.cameraShake = 0.14;
            this.emitBurst(carWorldPos, 0xf97316, 14);
            soundEngine.playShoulderRumble();
          } else if (
            !tCar.slipstreamed &&
            Math.abs(dsDiff) < 5.5 &&
            dlDiff >= 1.8 &&
            dlDiff < 3.7 &&
            this.speedMps > tCar.speedMps + 4
          ) {
            tCar.slipstreamed = true;
            this.slipstreamTimer = 2.6;
            this.streakMultiplier = Math.min(streakMax, this.streakMultiplier + 0.15);
            const slipBonus = Math.max(5, Math.round(baseStarVal * 3.5 * this.streakMultiplier));
            this.callbacks.onStarCollected(slipBonus, true);
            this.callbacks.onContractBatch({ slipstreamPasses: 1 });
            this.emitBurst(carWorldPos, 0x38bdf8, 16);
            soundEngine.playGatePass();
            this.pushBonusEvent(`Near-Miss +${slipBonus} ★`, 'boost');
          }
        }
      }
    }

    // 11. Update Burst Particles
    let anyParticleUpdated = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticleUpdated = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.hideInstance(this.particlesInstanced, i);
        continue;
      }
      p.vel.y -= 14 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      _quat.setFromEuler(_euler.set(p.life * 6, p.life * 8, 0));
      _scale.setScalar(p.scale * t);
      _mat4.compose(p.pos, _quat, _scale);
      this.particlesInstanced.setMatrixAt(i, _mat4);
      this.particlesInstanced.setColorAt(i, p.color);
    }
    if (anyParticleUpdated) {
      this.particlesInstanced.instanceMatrix.needsUpdate = true;
      if (this.particlesInstanced.instanceColor) {
        this.particlesInstanced.instanceColor.needsUpdate = true;
      }
    }

    // 12. Responsive Chase Camera & Shadow Tracking
    const aspect = this.camera.aspect || 1;
    const isPortrait = aspect < 0.92;
    const speedRatio = THREE.MathUtils.clamp((this.speedMps * 3.6 - 80) / 260, 0, 1);

    const baseFov = isPortrait ? 65 : 53;
    const targetFov = baseFov + speedRatio * 9 + (speedBoostPct > 0 ? 4.5 : 0);
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 5, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const chaseDist = isPortrait ? 9.6 : 7.8;
    const chaseHeight = isPortrait ? 4.4 : 3.35;

    this.inspectBlend = THREE.MathUtils.damp(this.inspectBlend, this.garageInspect ? 1 : 0, 6.5, dt);

    const desiredCamPos = _vecB
      .copy(carWorldPos)
      .addScaledVector(this.carSample.forward, -chaseDist)
      .addScaledVector(this.carSample.normal, chaseHeight)
      .addScaledVector(this.carSample.right, -this.laneOffset * 0.22);

    if (this.inspectBlend > 0.001) {
      _vecD
        .copy(carWorldPos)
        .addScaledVector(this.carSample.forward, -chaseDist * 0.62)
        .addScaledVector(this.carSample.normal, chaseHeight * 0.72)
        .addScaledVector(this.carSample.right, isPortrait ? 2.9 : 3.6);
      desiredCamPos.lerp(_vecD, this.inspectBlend);
    }

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredCamPos.x, 9, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredCamPos.y, 8, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredCamPos.z, 9, dt);

    if (this.track.sampleAtS(this.playerS + 16, this.lookSample)) {
      _vecC
        .copy(this.lookSample.pos)
        .addScaledVector(this.lookSample.right, this.laneOffset * 0.35)
        .addScaledVector(this.lookSample.normal, 1.1);

      if (this.inspectBlend > 0.001) {
        _vecD
          .copy(carWorldPos)
          .addScaledVector(this.carSample.forward, 1.2)
          .addScaledVector(this.carSample.normal, isPortrait ? -0.45 : -0.35);
        _vecC.lerp(_vecD, this.inspectBlend);
      }

      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, _vecC.x, 10, dt);
      this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, _vecC.y, 10, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, _vecC.z, 10, dt);
    }

    this.camera.position.copy(this.camPos);
    if (this.cameraShake > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
    }
    this.camera.lookAt(this.camTarget);
    this.camera.rotateZ(
      (-this.carSample.bank * 0.55 - this.visualSteer * 0.025) * (1 - this.inspectBlend)
    );

    this.skyDome.position.copy(carWorldPos);
    this.keyLight.position.set(carWorldPos.x + 22, carWorldPos.y + 34, carWorldPos.z + 18);
    this.keyLight.target.position.copy(carWorldPos);
    this.keyLight.target.updateMatrixWorld();

    // 13. Emit Telemetry (~20 Hz)
    if (this.elapsed - this.lastHudEmit >= 0.05) {
      this.lastHudEmit = this.elapsed;
      this.callbacks.onTelemetry({
        speedKmh: Math.round(this.speedMps * 3.6),
        topSpeedKmh,
        distanceMeters: this.saveState.totalDistanceMeters + this.sessionDistance,
        currentRunDistanceMeters: this.saveState.currentRunDistanceMeters + this.dripMeterAccumulator,
        sessionDistanceMeters: this.sessionDistance,
        biomeId: this.currentBiomeId,
        biomeName: this.currentBiomeName,
        onShoulder,
        airborne: this.airHeight > 0.25,
        slipstreamActive: speedBoostPct > 0,
        streakMultiplier: Number(this.streakMultiplier.toFixed(2)),
        streakMaxMultiplier: streakMax,
        activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
        cleanCurveStreakSec: this.cleanCurveStreakSec,
        curveFactor: curveMagnitude,
        steeringInput: this.steerInput,
      });
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();

    if (this.vehicleRig) {
      this.vehicleRig.dispose();
    }
    this.ghostCar.dispose();
    this.asphaltTexture.dispose();
    this.shoulderTexture.dispose();
    this.contactShadowTexture.dispose();
    this.headlightBeamTexture.dispose();
    this.taillightRibbonTexture.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.envMap?.dispose();
    this.renderer.dispose();
  }
}
