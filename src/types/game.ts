export type UpgradeTab = 'vehicle' | 'collector' | 'chassis' | 'track' | 'garage' | 'apex';

export type RepeatableUpgradeKey =
  | 'topSpeed'
  | 'acceleration'
  | 'grip'
  | 'magnet'
  | 'density'
  | 'starValue'
  | 'streakCap'
  | 'gateBoost'
  | 'distanceDrip'
  | 'refinerSpeed';

export type ApexUpgradeKey =
  | 'startingTier'
  | 'telemetryYield'
  | 'streakDecay'
  | 'costScaling';

export type TrackRuleKey =
  | 'elevation'
  | 'wideRoad'
  | 'hairpins'
  | 'offroadProps'
  | 'traffic';

export type TrackEventType = 'starRush' | 'overdrive';

export interface ActiveTrackEvent {
  type: TrackEventType;
  remainingSec: number;
  durationSec: number;
}

export interface TrackRuleDefinition {
  key: TrackRuleKey;
  title: string;
  phaseLabel: string;
  description: string;
  rewardSummary: string;
  starCost: number;
  dataCost: number;
}

export const TRACK_RULE_DEFINITIONS: TrackRuleDefinition[] = [
  {
    key: 'elevation',
    title: 'Elevation & Hills',
    phaseLabel: 'Early-Mid',
    description: 'Rolling hills and steep crests ahead.',
    rewardSummary: 'Catching airtime over crests awards capped bonus Stars.',
    starCost: 160,
    dataCost: 0,
  },
  {
    key: 'wideRoad',
    title: '5-Lane Superhighway',
    phaseLabel: 'Mid',
    description: 'Expands the asphalt ribbon up to 5 wide lanes.',
    rewardSummary: 'Increases Star cluster capacity & spawn density.',
    starCost: 3200,
    dataCost: 24,
  },
  {
    key: 'hairpins',
    title: 'Sharp Hairpins',
    phaseLabel: 'Mid',
    description: 'Carves tight drift bends and sweeping apex curves.',
    rewardSummary: 'High-speed clean lines without shoulder hits earn bonus Stars.',
    starCost: 14500,
    dataCost: 95,
  },
  {
    key: 'offroadProps',
    title: 'Off-Road & Terrain Props',
    phaseLabel: 'Mid-Late',
    description: 'Widens off-road clearance with boulders, trees & jump ramps.',
    rewardSummary: 'Tier 5+ reinforced chassis smashes props for bonus Telemetry Data.',
    starCost: 95000,
    dataCost: 380,
  },
  {
    key: 'traffic',
    title: 'Traffic & Slipstream',
    phaseLabel: 'Late',
    description: 'Spawns slower highway traffic ahead in active lanes.',
    rewardSummary: 'Close passes trigger a bounded slipstream boost + bonus Stars.',
    starCost: 650000,
    dataCost: 1400,
  },
];

export type CoupePaintId = 'crimson' | 'cobalt' | 'amber' | 'emerald' | 'pearl' | 'obsidian';

export interface CoupePaintOption {
  id: CoupePaintId;
  label: string;
  hex: string;
}

export const COUPE_PAINTS: CoupePaintOption[] = [
  { id: 'crimson', label: 'Crimson', hex: '#e11d48' },
  { id: 'cobalt', label: 'Cobalt', hex: '#0284c7' },
  { id: 'amber', label: 'Solar', hex: '#d97706' },
  { id: 'emerald', label: 'Alpine', hex: '#059669' },
  { id: 'pearl', label: 'Pearl', hex: '#e2e8f0' },
  { id: 'obsidian', label: 'Carbon', hex: '#334155' },
];

export type CarSkinId =
  | 'crimson-gloss'
  | 'matte-slate'
  | 'cobalt-stripes'
  | 'solar-two-tone'
  | 'brushed-titanium'
  | 'carbon-weave'
  | 'emerald-pearl'
  | 'midnight-chrome'
  | 'gold-foil'
  | 'holographic-pulse'
  | 'obsidian-neon';

export type CarSkinTier = 'early' | 'mid' | 'prestige';

export type CarSkinPattern =
  | 'solid'
  | 'stripes'
  | 'twoTone'
  | 'brushed'
  | 'carbon'
  | 'hex'
  | 'neonEdge';

export interface CarSkinPerk {
  label: string;
  magnetPct?: number;
  telemetryPct?: number;
  starPct?: number;
  gripPct?: number;
}

export interface CarSkinDefinition {
  id: CarSkinId;
  name: string;
  tier: CarSkinTier;
  tierLabel: string;
  pattern: CarSkinPattern;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  emissiveHex: string;
  emissiveIntensity: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  currency: 'free' | 'stars' | 'data' | 'apex' | 'milestone';
  cost: number;
  milestoneLabel?: string;
  perk: CarSkinPerk;
}

export const CAR_SKINS: CarSkinDefinition[] = [
  // Starter & Early Finishes (Stars)
  {
    id: 'crimson-gloss',
    name: 'Crimson Gloss',
    tier: 'early',
    tierLabel: 'Factory',
    pattern: 'solid',
    primaryHex: '#e11d48',
    secondaryHex: '#9f1239',
    accentHex: '#f59e0b',
    emissiveHex: '#000000',
    emissiveIntensity: 0,
    roughness: 0.24,
    metalness: 0.42,
    clearcoat: 0.95,
    currency: 'free',
    cost: 0,
    perk: { label: 'Factory Finish' },
  },
  {
    id: 'matte-slate',
    name: 'Matte Slate',
    tier: 'early',
    tierLabel: 'Early',
    pattern: 'solid',
    primaryHex: '#475569',
    secondaryHex: '#1e293b',
    accentHex: '#cbd5e1',
    emissiveHex: '#000000',
    emissiveIntensity: 0,
    roughness: 0.72,
    metalness: 0.18,
    clearcoat: 0.1,
    currency: 'stars',
    cost: 120,
    perk: { label: '+2% Magnet Radius', magnetPct: 0.02 },
  },
  {
    id: 'cobalt-stripes',
    name: 'Cobalt Racing Stripes',
    tier: 'early',
    tierLabel: 'Early',
    pattern: 'stripes',
    primaryHex: '#0284c7',
    secondaryHex: '#f8fafc',
    accentHex: '#38bdf8',
    emissiveHex: '#000000',
    emissiveIntensity: 0,
    roughness: 0.22,
    metalness: 0.48,
    clearcoat: 0.92,
    currency: 'stars',
    cost: 850,
    perk: { label: '+3% Magnet Radius', magnetPct: 0.03 },
  },
  {
    id: 'solar-two-tone',
    name: 'Solar Yellow Two-Tone',
    tier: 'early',
    tierLabel: 'Early',
    pattern: 'twoTone',
    primaryHex: '#f59e0b',
    secondaryHex: '#18181b',
    accentHex: '#fde047',
    emissiveHex: '#000000',
    emissiveIntensity: 0,
    roughness: 0.26,
    metalness: 0.4,
    clearcoat: 0.9,
    currency: 'stars',
    cost: 4200,
    perk: { label: '+2% Star Value', starPct: 0.02 },
  },

  // Mid-Game Finishes (Telemetry Data)
  {
    id: 'brushed-titanium',
    name: 'Brushed Titanium',
    tier: 'mid',
    tierLabel: 'Mid-Game',
    pattern: 'brushed',
    primaryHex: '#cbd5e1',
    secondaryHex: '#94a3b8',
    accentHex: '#38bdf8',
    emissiveHex: '#000000',
    emissiveIntensity: 0,
    roughness: 0.28,
    metalness: 0.88,
    clearcoat: 0.45,
    currency: 'data',
    cost: 45,
    perk: { label: '+2% Telemetry Yield', telemetryPct: 0.02 },
  },
  {
    id: 'carbon-weave',
    name: 'Carbon Fiber Weave',
    tier: 'mid',
    tierLabel: 'Mid-Game',
    pattern: 'carbon',
    primaryHex: '#27272a',
    secondaryHex: '#09090b',
    accentHex: '#ef4444',
    emissiveHex: '#000000',
    emissiveIntensity: 0,
    roughness: 0.36,
    metalness: 0.32,
    clearcoat: 0.85,
    currency: 'data',
    cost: 180,
    perk: { label: '+3% Corner Grip', gripPct: 0.03 },
  },
  {
    id: 'emerald-pearl',
    name: 'Emerald Pearlescent',
    tier: 'mid',
    tierLabel: 'Mid-Game',
    pattern: 'twoTone',
    primaryHex: '#059669',
    secondaryHex: '#06b6d4',
    accentHex: '#34d399',
    emissiveHex: '#022c22',
    emissiveIntensity: 0.16,
    roughness: 0.18,
    metalness: 0.65,
    clearcoat: 1.0,
    currency: 'data',
    cost: 520,
    perk: { label: '+3% Magnet Radius', magnetPct: 0.03 },
  },
  {
    id: 'midnight-chrome',
    name: 'Midnight Chrome',
    tier: 'mid',
    tierLabel: 'Mid-Game',
    pattern: 'solid',
    primaryHex: '#1e293b',
    secondaryHex: '#0f172a',
    accentHex: '#60a5fa',
    emissiveHex: '#0f172a',
    emissiveIntensity: 0.12,
    roughness: 0.08,
    metalness: 0.96,
    clearcoat: 1.0,
    currency: 'data',
    cost: 1350,
    perk: { label: '+3% Star Value', starPct: 0.03 },
  },

  // Prestige & Milestone Finishes (Apex Tokens / Milestones)
  {
    id: 'gold-foil',
    name: 'Championship Gold Foil',
    tier: 'prestige',
    tierLabel: 'Prestige',
    pattern: 'stripes',
    primaryHex: '#eab308',
    secondaryHex: '#fef08a',
    accentHex: '#ffffff',
    emissiveHex: '#713f12',
    emissiveIntensity: 0.18,
    roughness: 0.14,
    metalness: 0.94,
    clearcoat: 1.0,
    currency: 'apex',
    cost: 4,
    perk: { label: '+4% Star Value', starPct: 0.04 },
  },
  {
    id: 'holographic-pulse',
    name: 'Holographic Pulse',
    tier: 'prestige',
    tierLabel: 'Prestige',
    pattern: 'hex',
    primaryHex: '#6366f1',
    secondaryHex: '#06b6d4',
    accentHex: '#c084fc',
    emissiveHex: '#312e81',
    emissiveIntensity: 0.34,
    roughness: 0.16,
    metalness: 0.82,
    clearcoat: 1.0,
    currency: 'apex',
    cost: 8,
    perk: { label: '+4% Telemetry Yield', telemetryPct: 0.04 },
  },
  {
    id: 'obsidian-neon',
    name: 'Obsidian Neon Trim',
    tier: 'prestige',
    tierLabel: 'Milestone',
    pattern: 'neonEdge',
    primaryHex: '#0f172a',
    secondaryHex: '#06b6d4',
    accentHex: '#22d3ee',
    emissiveHex: '#0891b2',
    emissiveIntensity: 0.42,
    roughness: 0.26,
    metalness: 0.52,
    clearcoat: 0.9,
    currency: 'milestone',
    cost: 0,
    milestoneLabel: 'Reach 2.50x Streak or Drive 50 km',
    perk: { label: '+4% Magnet Radius', magnetPct: 0.04 },
  },
];

export function getEquippedSkinSpec(skinId: CarSkinId): CarSkinDefinition {
  return CAR_SKINS.find((s) => s.id === skinId) ?? CAR_SKINS[0];
}

export function isSkinMilestoneMet(skinId: CarSkinId, state: SaveState): boolean {
  if (skinId === 'obsidian-neon') {
    return state.bestStreakMultiplier >= 2.5 || state.totalDistanceMeters >= 50000;
  }
  return true;
}

// 1. Distance-Based Visual Biomes (0–10 km, 10–35 km, 35–80 km, 80+ km)
export type BiomeId = 'coastalDawn' | 'sunsetCanyon' | 'twilightCircuit' | 'solarSaltFlats';

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  minMeters: number;
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  fogHex: string;
  fogDensity: number;
  sunColorHex: string;
  sunIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  groundHex: string;
  canopyHex: string;
  boulderHex: string;
  darkness: number;
}

export const BIOME_DEFINITIONS: BiomeDefinition[] = [
  {
    id: 'coastalDawn',
    name: 'Coastal Dawn',
    minMeters: 0,
    skyTopHex: '#1d406b',
    skyMidHex: '#3d72a4',
    skyHorizonHex: '#bdd4e5',
    fogHex: '#bdd4e5',
    fogDensity: 0.0045,
    sunColorHex: '#fff1d6',
    sunIntensity: 1.85,
    hemiSkyHex: '#cbe5ff',
    hemiGroundHex: '#3b4d3f',
    hemiIntensity: 0.92,
    groundHex: '#4b745d',
    canopyHex: '#3f7653',
    boulderHex: '#64748b',
    darkness: 0.0,
  },
  {
    id: 'sunsetCanyon',
    name: 'Sunset Canyon',
    minMeters: 10000,
    skyTopHex: '#2e1d4a',
    skyMidHex: '#b94e48',
    skyHorizonHex: '#f4a261',
    fogHex: '#e59866',
    fogDensity: 0.0049,
    sunColorHex: '#ffb066',
    sunIntensity: 1.62,
    hemiSkyHex: '#ffbe8f',
    hemiGroundHex: '#5c3a2e',
    hemiIntensity: 0.84,
    groundHex: '#945538',
    canopyHex: '#a36133',
    boulderHex: '#8d5b46',
    darkness: 0.36,
  },
  {
    id: 'twilightCircuit',
    name: 'Twilight Circuit',
    minMeters: 35000,
    skyTopHex: '#070b1a',
    skyMidHex: '#19224a',
    skyHorizonHex: '#3b3466',
    fogHex: '#23274d',
    fogDensity: 0.0054,
    sunColorHex: '#94b3ff',
    sunIntensity: 0.85,
    hemiSkyHex: '#5b6fc2',
    hemiGroundHex: '#181e30',
    hemiIntensity: 0.58,
    groundHex: '#232c40',
    canopyHex: '#274059',
    boulderHex: '#475569',
    darkness: 1.0,
  },
  {
    id: 'solarSaltFlats',
    name: 'Solar Salt Flats',
    minMeters: 80000,
    skyTopHex: '#0c4a6e',
    skyMidHex: '#38bdf8',
    skyHorizonHex: '#f4ebd9',
    fogHex: '#ece2cf',
    fogDensity: 0.0041,
    sunColorHex: '#fff9ea',
    sunIntensity: 1.98,
    hemiSkyHex: '#e0f2fe',
    hemiGroundHex: '#b0a287',
    hemiIntensity: 1.0,
    groundHex: '#cfc5af',
    canopyHex: '#878b63',
    boulderHex: '#a8a29e',
    darkness: 0.06,
  },
];

export function getBiomeBlendForDistance(distanceMeters: number): {
  primaryIndex: number;
  secondaryIndex: number;
  alpha: number;
  displayBiome: BiomeDefinition;
} {
  const d = Math.max(0, distanceMeters);
  const transitionSpan = 1600;
  for (let i = BIOME_DEFINITIONS.length - 1; i >= 1; i--) {
    const boundary = BIOME_DEFINITIONS[i].minMeters;
    if (d >= boundary) {
      const t = Math.min(1, (d - boundary) / transitionSpan);
      const smooth = t * t * (3 - 2 * t);
      return {
        primaryIndex: i - 1,
        secondaryIndex: i,
        alpha: smooth,
        displayBiome: BIOME_DEFINITIONS[i],
      };
    }
  }
  return {
    primaryIndex: 0,
    secondaryIndex: 0,
    alpha: 0,
    displayBiome: BIOME_DEFINITIONS[0],
  };
}

// 2. Vehicle Tuning Sliders (Trade-Off Customization, unlocked at Tier 3 Chassis)
export type GarageSubTab = 'paint' | 'tuning';

export interface VehicleTuning {
  gearRatio: number; // -1 (Acceleration) to +1 (Top Speed)
  aero: number; // -1 (Corner Grip) to +1 (Low Drag)
  magnetFocus: number; // -1 (Wide Radius) to +1 (Focused Star Yield)
}

export interface TuningModifiers {
  topSpeedMult: number;
  accelMult: number;
  gripMult: number;
  steerMult: number;
  airLaunchMult: number;
  magnetRadiusMult: number;
  starYieldMult: number;
}

export function getTuningModifiers(
  tuning: VehicleTuning,
  unlockedChassisTier: number
): TuningModifiers {
  if (unlockedChassisTier < 3) {
    return {
      topSpeedMult: 1,
      accelMult: 1,
      gripMult: 1,
      steerMult: 1,
      airLaunchMult: 1,
      magnetRadiusMult: 1,
      starYieldMult: 1,
    };
  }
  const g = Math.max(-1, Math.min(1, tuning.gearRatio));
  const a = Math.max(-1, Math.min(1, tuning.aero));
  const m = Math.max(-1, Math.min(1, tuning.magnetFocus));

  // Gear Ratio: -1 -> +22% accel / -9% top speed; +1 -> -14% accel / +12% top speed
  const gearTopMult = g >= 0 ? 1 + g * 0.12 : 1 + g * 0.09;
  const gearAccelMult = g >= 0 ? 1 - g * 0.14 : 1 - g * 0.22;

  // Aero: -1 -> +20% grip & +14% steer / -6% top speed; +1 -> -15% grip / +7% top speed & +14% airtime launch
  const aeroTopMult = a >= 0 ? 1 + a * 0.07 : 1 + a * 0.06;
  const aeroGripMult = a >= 0 ? 1 - a * 0.15 : 1 - a * 0.2;
  const aeroSteerMult = a >= 0 ? 1 - a * 0.06 : 1 - a * 0.14;
  const airLaunchMult = a >= 0 ? 1 + a * 0.14 : 1 + a * 0.05;

  // Magnet Focus: -1 -> +30% radius / -10% star yield; +1 -> -22% radius / +18% star yield
  const magnetRadiusMult = m >= 0 ? 1 - m * 0.22 : 1 - m * 0.3;
  const starYieldMult = m >= 0 ? 1 + m * 0.18 : 1 + m * 0.1;

  return {
    topSpeedMult: gearTopMult * aeroTopMult,
    accelMult: gearAccelMult,
    gripMult: aeroGripMult,
    steerMult: aeroSteerMult,
    airLaunchMult,
    magnetRadiusMult,
    starYieldMult,
  };
}

// 3. Rotating Micro-Contracts (2 active short-term contracts)
export type MicroContractKind =
  | 'cleanDistance'
  | 'collectStars'
  | 'highSpeedDistance'
  | 'telemetryGates'
  | 'airtimeSec'
  | 'cleanApex'
  | 'propSmashes'
  | 'slipstreamPasses';

export interface MicroContract {
  id: string;
  kind: MicroContractKind;
  title: string;
  unit: 'm' | 'stars' | 'gates' | 's' | 'apex' | 'props' | 'passes';
  target: number;
  progress: number;
  rewardCurrency: 'stars' | 'data';
  rewardAmount: number;
}

export function generateMicroContract(
  state: SaveState,
  excludeKinds: MicroContractKind[] = [],
  seqSeed = 1
): MicroContract {
  const roadSpec = ROAD_TIERS[Math.max(0, Math.min(ROAD_TIERS.length - 1, state.roadTier - 1))];
  const baseStarVal = getStarBaseValue(state.upgrades.starValue);
  const gateYield = getGateDataYield(state.upgrades.gateBoost);
  const telemetryMult =
    getTelemetryYieldMultiplier(state.apexUpgrades.telemetryYield) *
    (1 + (getEquippedSkinSpec(state.equippedSkinId).perk.telemetryPct ?? 0));

  const pool: MicroContractKind[] = ['cleanDistance', 'collectStars', 'highSpeedDistance'];
  if (state.telemetryUnlocked) pool.push('telemetryGates');
  if (state.trackRulesEnabled.elevation || state.trackRulesEnabled.offroadProps) pool.push('airtimeSec');
  if (state.trackRulesEnabled.hairpins) pool.push('cleanApex');
  if (state.trackRulesEnabled.offroadProps && state.activeChassisTier >= 5) pool.push('propSmashes');
  if (state.trackRulesEnabled.traffic) pool.push('slipstreamPasses');

  const filtered = pool.filter((k) => !excludeKinds.includes(k));
  const choices = filtered.length > 0 ? filtered : pool;
  const kind = choices[Math.floor(Math.random() * choices.length)];

  const starReward = (mult: number) =>
    Math.max(25, Math.round(baseStarVal * roadSpec.yieldMultiplier * (16 + state.activeChassisTier * 5) * mult));
  const dataReward = (mult: number) =>
    Math.max(2, Math.round(gateYield * roadSpec.yieldMultiplier * telemetryMult * (1.6 + state.activeChassisTier * 0.2) * mult));

  const useData =
    state.telemetryUnlocked &&
    (kind === 'telemetryGates' || kind === 'propSmashes' || Math.random() < 0.32);

  const id = `mc_${Date.now().toString(36)}_${seqSeed}_${Math.floor(Math.random() * 999)}`;

  switch (kind) {
    case 'cleanDistance': {
      const target = Math.round((800 + state.activeChassisTier * 220) / 50) * 50;
      return {
        id,
        kind,
        title: `Clean Cruise ${target}m`,
        unit: 'm',
        target,
        progress: 0,
        rewardCurrency: useData ? 'data' : 'stars',
        rewardAmount: useData ? dataReward(0.95) : starReward(1.0),
      };
    }
    case 'collectStars': {
      const target = 24 + state.activeChassisTier * 4;
      return {
        id,
        kind,
        title: `Collect ${target} Stars`,
        unit: 'stars',
        target,
        progress: 0,
        rewardCurrency: useData ? 'data' : 'stars',
        rewardAmount: useData ? dataReward(0.9) : starReward(0.95),
      };
    }
    case 'highSpeedDistance': {
      const target = Math.round((700 + state.activeChassisTier * 240) / 50) * 50;
      return {
        id,
        kind,
        title: `Redline ${target}m`,
        unit: 'm',
        target,
        progress: 0,
        rewardCurrency: useData ? 'data' : 'stars',
        rewardAmount: useData ? dataReward(1.05) : starReward(1.1),
      };
    }
    case 'telemetryGates': {
      const target = Math.min(4, 2 + Math.floor(state.activeChassisTier / 4));
      return {
        id,
        kind,
        title: `Pass ${target} Gates`,
        unit: 'gates',
        target,
        progress: 0,
        rewardCurrency: 'data',
        rewardAmount: dataReward(1.15),
      };
    }
    case 'airtimeSec': {
      const target = 3 + Math.min(4, Math.floor(state.activeChassisTier / 3));
      return {
        id,
        kind,
        title: `Catch ${target}s Airtime`,
        unit: 's',
        target,
        progress: 0,
        rewardCurrency: useData ? 'data' : 'stars',
        rewardAmount: useData ? dataReward(1.1) : starReward(1.15),
      };
    }
    case 'cleanApex': {
      const target = 2 + Math.min(3, Math.floor(state.activeChassisTier / 4));
      return {
        id,
        kind,
        title: `${target} Clean Apexes`,
        unit: 'apex',
        target,
        progress: 0,
        rewardCurrency: useData ? 'data' : 'stars',
        rewardAmount: useData ? dataReward(1.1) : starReward(1.15),
      };
    }
    case 'propSmashes': {
      const target = 5 + Math.min(6, Math.floor(state.activeChassisTier / 2));
      return {
        id,
        kind,
        title: `Smash ${target} Boulders`,
        unit: 'props',
        target,
        progress: 0,
        rewardCurrency: 'data',
        rewardAmount: dataReward(1.2),
      };
    }
    case 'slipstreamPasses': {
      const target = 3 + Math.min(4, Math.floor(state.activeChassisTier / 3));
      return {
        id,
        kind,
        title: `${target} Slipstream Passes`,
        unit: 'passes',
        target,
        progress: 0,
        rewardCurrency: useData ? 'data' : 'stars',
        rewardAmount: useData ? dataReward(1.2) : starReward(1.25),
      };
    }
  }
}

export type SteeringSensitivity = 'normal' | 'sharp';
export type GraphicsQuality = 'high' | 'balanced' | 'battery';

export type UpgradeLevels = Record<RepeatableUpgradeKey, number>;
export type ApexUpgradeLevels = Record<ApexUpgradeKey, number>;
export type TrackRuleFlags = Record<TrackRuleKey, boolean>;

export interface ApexUpgradeDefinition {
  key: ApexUpgradeKey;
  title: string;
  subtitle: string;
  maxLevel: number;
  costs: number[];
  formatStat: (level: number) => string;
  formatNextStat: (level: number) => string;
}

export const APEX_UPGRADE_DEFINITIONS: ApexUpgradeDefinition[] = [
  {
    key: 'startingTier',
    title: 'Starting Tier',
    subtitle: 'Begin Championship resets at a higher Chassis & Road tier',
    maxLevel: 3,
    costs: [2, 5, 10],
    formatStat: (lvl) => `Chassis T${1 + lvl}`,
    formatNextStat: (lvl) => `Chassis T${2 + lvl}`,
  },
  {
    key: 'telemetryYield',
    title: 'Telemetry Yield',
    subtitle: 'Permanently boosts Telemetry Data from Gates, Props & Refiner',
    maxLevel: 5,
    costs: [1, 2, 4, 7, 11],
    formatStat: (lvl) => `+${lvl * 25}% Data`,
    formatNextStat: (lvl) => `+${(lvl + 1) * 25}% Data`,
  },
  {
    key: 'streakDecay',
    title: 'Streak Retention',
    subtitle: 'Reduces combo decay when grazing shoulders or missing stars',
    maxLevel: 4,
    costs: [1, 2, 4, 7],
    formatStat: (lvl) => `-${lvl * 18}% Decay`,
    formatNextStat: (lvl) => `-${(lvl + 1) * 18}% Decay`,
  },
  {
    key: 'costScaling',
    title: 'Cost Efficiency',
    subtitle: 'Smooths Star upgrade exponential cost growth curve',
    maxLevel: 5,
    costs: [2, 4, 7, 11, 16],
    formatStat: (lvl) => `-${(lvl * 1.2).toFixed(1)}% Slope`,
    formatNextStat: (lvl) => `-${((lvl + 1) * 1.2).toFixed(1)}% Slope`,
  },
];

export interface ChassisSpec {
  tier: number;
  name: string;
  classLabel: string;
  speedBonusPct: number;
  gripBonusPct: number;
  starCost: number;
  dataCost: number;
  bodyStyle:
    | 'coupe'
    | 'gt'
    | 'roadster'
    | 'track'
    | 'endurance'
    | 'aero'
    | 'interceptor'
    | 'lemans'
    | 'quantum'
    | 'hypercar';
  lengthScale: number;
  widthScale: number;
  heightScale: number;
  spoilerType: 'none' | 'lip' | 'gt' | 'twin' | 'fin' | 'blade';
  hasSplitter: boolean;
  hasVents: boolean;
  hasGlowTrim: boolean;
  defaultAccentHex: string;
}

export const CHASSIS_SPECS: ChassisSpec[] = [
  {
    tier: 1,
    name: 'Starter Coupe',
    classLabel: 'Class D · Compact Fastback',
    speedBonusPct: 0,
    gripBonusPct: 0,
    starCost: 0,
    dataCost: 0,
    bodyStyle: 'coupe',
    lengthScale: 1.0,
    widthScale: 1.0,
    heightScale: 1.0,
    spoilerType: 'lip',
    hasSplitter: false,
    hasVents: false,
    hasGlowTrim: false,
    defaultAccentHex: '#f59e0b',
  },
  {
    tier: 2,
    name: 'Street GT',
    classLabel: 'Class C · Widebody Coupe',
    speedBonusPct: 12,
    gripBonusPct: 10,
    starCost: 240,
    dataCost: 0,
    bodyStyle: 'gt',
    lengthScale: 1.04,
    widthScale: 1.06,
    heightScale: 0.96,
    spoilerType: 'lip',
    hasSplitter: true,
    hasVents: false,
    hasGlowTrim: false,
    defaultAccentHex: '#38bdf8',
  },
  {
    tier: 3,
    name: 'Twin-Turbo Roadster',
    classLabel: 'Class B · Open Speedster',
    speedBonusPct: 26,
    gripBonusPct: 22,
    starCost: 1800,
    dataCost: 18,
    bodyStyle: 'roadster',
    lengthScale: 1.05,
    widthScale: 1.08,
    heightScale: 0.88,
    spoilerType: 'none',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: false,
    defaultAccentHex: '#fb7185',
  },
  {
    tier: 4,
    name: 'Track Spec RS',
    classLabel: 'Class A · Clubsport Aero',
    speedBonusPct: 45,
    gripBonusPct: 38,
    starCost: 11000,
    dataCost: 65,
    bodyStyle: 'track',
    lengthScale: 1.08,
    widthScale: 1.12,
    heightScale: 0.92,
    spoilerType: 'gt',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: false,
    defaultAccentHex: '#facc15',
  },
  {
    tier: 5,
    name: 'Apex Endurance',
    classLabel: 'Class S · Reinforced GT3',
    speedBonusPct: 68,
    gripBonusPct: 55,
    starCost: 58000,
    dataCost: 220,
    bodyStyle: 'endurance',
    lengthScale: 1.12,
    widthScale: 1.15,
    heightScale: 0.9,
    spoilerType: 'gt',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: true,
    defaultAccentHex: '#22d3ee',
  },
  {
    tier: 6,
    name: 'Valkyrie Aero',
    classLabel: 'Class S+ · Wedge Concept',
    speedBonusPct: 95,
    gripBonusPct: 75,
    starCost: 290000,
    dataCost: 700,
    bodyStyle: 'aero',
    lengthScale: 1.15,
    widthScale: 1.16,
    heightScale: 0.85,
    spoilerType: 'twin',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: true,
    defaultAccentHex: '#34d399',
  },
  {
    tier: 7,
    name: 'Phantom Interceptor',
    classLabel: 'Class R · Stealth Pursuit',
    speedBonusPct: 128,
    gripBonusPct: 98,
    starCost: 1450000,
    dataCost: 2100,
    bodyStyle: 'interceptor',
    lengthScale: 1.18,
    widthScale: 1.18,
    heightScale: 0.84,
    spoilerType: 'blade',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: true,
    defaultAccentHex: '#38bdf8',
  },
  {
    tier: 8,
    name: 'Nova LM-X',
    classLabel: 'Class X · Endurance Prototype',
    speedBonusPct: 165,
    gripBonusPct: 125,
    starCost: 7200000,
    dataCost: 6400,
    bodyStyle: 'lemans',
    lengthScale: 1.22,
    widthScale: 1.2,
    heightScale: 0.82,
    spoilerType: 'fin',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: true,
    defaultAccentHex: '#f59e0b',
  },
  {
    tier: 9,
    name: 'Quantum GT-R',
    classLabel: 'Class X+ · Longtail Aero',
    speedBonusPct: 210,
    gripBonusPct: 155,
    starCost: 36000000,
    dataCost: 19000,
    bodyStyle: 'quantum',
    lengthScale: 1.26,
    widthScale: 1.22,
    heightScale: 0.8,
    spoilerType: 'twin',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: true,
    defaultAccentHex: '#a78bfa',
  },
  {
    tier: 10,
    name: 'Prototype Hypercar',
    classLabel: 'Apex Tier · Teardrop Hyper',
    speedBonusPct: 265,
    gripBonusPct: 190,
    starCost: 175000000,
    dataCost: 56000,
    bodyStyle: 'hypercar',
    lengthScale: 1.3,
    widthScale: 1.24,
    heightScale: 0.78,
    spoilerType: 'fin',
    hasSplitter: true,
    hasVents: true,
    hasGlowTrim: true,
    defaultAccentHex: '#fbbf24',
  },
];

export interface RoadTierSpec {
  tier: number;
  name: string;
  description: string;
  lanes: number;
  roadWidth: number;
  bankStrength: number;
  yieldMultiplier: number;
  starCost: number;
  dataCost: number;
}

export const ROAD_TIERS: RoadTierSpec[] = [
  {
    tier: 1,
    name: '2-Lane Coastal Road',
    description: 'Compact scenic highway with gentle curves.',
    lanes: 2,
    roadWidth: 9.4,
    bankStrength: 0.0,
    yieldMultiplier: 1.0,
    starCost: 0,
    dataCost: 0,
  },
  {
    tier: 2,
    name: '3-Lane Express',
    description: 'Wider asphalt, 3 lanes, +35% Star & Telemetry yield.',
    lanes: 3,
    roadWidth: 12.8,
    bankStrength: 0.035,
    yieldMultiplier: 1.35,
    starCost: 650,
    dataCost: 0,
  },
  {
    tier: 3,
    name: '4-Lane Grand Highway',
    description: 'Broad interstate ribbon, +90% Star & Telemetry yield.',
    lanes: 4,
    roadWidth: 16.2,
    bankStrength: 0.065,
    yieldMultiplier: 1.9,
    starCost: 24000,
    dataCost: 110,
  },
  {
    tier: 4,
    name: 'Banked Apex Expressway',
    description: 'High-speed banked curves, +200% Star & Telemetry yield.',
    lanes: 4,
    roadWidth: 16.8,
    bankStrength: 0.16,
    yieldMultiplier: 3.0,
    starCost: 1200000,
    dataCost: 1850,
  },
];

export interface SaveState {
  stars: number;
  telemetryData: number;
  telemetryUnlocked: boolean;
  // Current-run tracking for Championship Reset
  currentRunStars: number;
  currentRunDistanceMeters: number;
  // Lifetime records
  totalStarsEarned: number;
  totalDataEarned: number;
  totalDistanceMeters: number;
  totalPlaytimeSec: number;
  lastActiveAt: number;
  bestSpeedKmh: number;
  bestStreakMultiplier: number;
  // Prestige / Championship meta-progression
  apexTokens: number;
  totalApexTokensEarned: number;
  prestigeCount: number;
  apexUpgrades: ApexUpgradeLevels;
  // Run upgrades
  upgrades: UpgradeLevels;
  unlockedChassisTier: number;
  activeChassisTier: number;
  roadTier: number;
  trackRulesUnlocked: TrackRuleFlags;
  trackRulesEnabled: TrackRuleFlags;
  refinerCooldownEndsAt: number;
  muted: boolean;
  sensitivity: SteeringSensitivity;
  graphicsQuality: GraphicsQuality;
  compactHud: boolean;
  showTouchHints: boolean;
  paintId: CoupePaintId;
  unlockedSkins: CarSkinId[];
  equippedSkinId: CarSkinId;
  tuning: VehicleTuning;
  contracts: MicroContract[];
  contractsCompleted: number;
  bestSplitDistances: number[];
  bestSplitTotalMeters: number;
}

export interface OfflineProgressReport {
  elapsedSec: number;
  cappedSec: number;
  starsEarned: number;
  dataEarned: number;
  distanceMeters: number;
}

export interface MilestoneDefinition {
  id: string;
  title: string;
  targetLabel: string;
  isUnlocked: (state: SaveState) => boolean;
}

export const MILESTONE_DEFINITIONS: MilestoneDefinition[] = [
  {
    id: 'first-km',
    title: 'First Mile',
    targetLabel: 'Drive 1.6 km total',
    isUnlocked: (s) => s.totalDistanceMeters >= 1600,
  },
  {
    id: 'star-1k',
    title: 'Star Collector',
    targetLabel: 'Earn 1,000 lifetime Stars',
    isUnlocked: (s) => s.totalStarsEarned >= 1000,
  },
  {
    id: 'telemetry',
    title: 'Telemetry Online',
    targetLabel: 'Unlock Telemetry Data',
    isUnlocked: (s) => s.telemetryUnlocked,
  },
  {
    id: 'play-15m',
    title: 'Warm-Up Cruise',
    targetLabel: '15 min active drive time',
    isUnlocked: (s) => s.totalPlaytimeSec >= 900,
  },
  {
    id: 'chassis-4',
    title: 'Clubsport Spec',
    targetLabel: 'Unlock Chassis Tier 4',
    isUnlocked: (s) => s.unlockedChassisTier >= 4,
  },
  {
    id: 'dist-50k',
    title: 'Grand Tourer',
    targetLabel: 'Drive 50 km total',
    isUnlocked: (s) => s.totalDistanceMeters >= 50000,
  },
  {
    id: 'play-1h',
    title: 'Mid-Season Grind',
    targetLabel: '1 hour active drive time',
    isUnlocked: (s) => s.totalPlaytimeSec >= 3600,
  },
  {
    id: 'prestige-1',
    title: 'First Championship',
    targetLabel: 'Complete 1 Championship Reset',
    isUnlocked: (s) => s.prestigeCount >= 1,
  },
  {
    id: 'play-2h30',
    title: 'Endurance Driver',
    targetLabel: '2.5 hours active drive time',
    isUnlocked: (s) => s.totalPlaytimeSec >= 9000,
  },
  {
    id: 'all-rules',
    title: 'Master of Rules',
    targetLabel: 'Unlock all 5 Track Rules',
    isUnlocked: (s) =>
      s.trackRulesUnlocked.elevation &&
      s.trackRulesUnlocked.wideRoad &&
      s.trackRulesUnlocked.hairpins &&
      s.trackRulesUnlocked.offroadProps &&
      s.trackRulesUnlocked.traffic,
  },
  {
    id: 'chassis-10',
    title: 'Apex Prototype',
    targetLabel: 'Unlock Chassis Tier 10',
    isUnlocked: (s) => s.unlockedChassisTier >= 10,
  },
  {
    id: 'play-5h',
    title: '5-Hour Horizon Legend',
    targetLabel: '5 hours active drive time',
    isUnlocked: (s) => s.totalPlaytimeSec >= 18000,
  },
];

export interface TelemetrySnapshot {
  speedKmh: number;
  topSpeedKmh: number;
  distanceMeters: number;
  sessionDistanceMeters: number;
  currentRunDistanceMeters: number;
  biomeId: BiomeId;
  biomeName: string;
  onShoulder: boolean;
  airborne: boolean;
  slipstreamActive: boolean;
  streakMultiplier: number;
  streakMaxMultiplier: number;
  activeEvent: ActiveTrackEvent | null;
  cleanCurveStreakSec: number;
  curveFactor: number;
  steeringInput: number;
}

export interface BonusEvent {
  id: number;
  label: string;
  tone: 'star' | 'data' | 'boost';
}

export interface UpgradeDefinition {
  key: RepeatableUpgradeKey;
  tab: UpgradeTab;
  title: string;
  subtitle: string;
  maxLevel: number;
  baseCost: number;
  costGrowth: number;
  requiresTelemetryUnlock?: boolean;
  formatStat: (level: number) => string;
  formatNextStat: (level: number) => string;
}

export const UPGRADE_DEFINITIONS: UpgradeDefinition[] = [
  // Vehicle tab
  {
    key: 'topSpeed',
    tab: 'vehicle',
    title: 'Top Speed',
    subtitle: 'Raises peak cruise velocity',
    maxLevel: 50,
    baseCost: 10,
    costGrowth: 1.21,
    formatStat: (lvl) => `${getBaseTopSpeedKmh(lvl)} km/h`,
    formatNextStat: (lvl) => `${getBaseTopSpeedKmh(lvl + 1)} km/h`,
  },
  {
    key: 'acceleration',
    tab: 'vehicle',
    title: 'Acceleration',
    subtitle: 'Faster launch & recovery after corners',
    maxLevel: 45,
    baseCost: 12,
    costGrowth: 1.2,
    formatStat: (lvl) => `${getAccelerationMps2(lvl).toFixed(1)} m/s²`,
    formatNextStat: (lvl) => `${getAccelerationMps2(lvl + 1).toFixed(1)} m/s²`,
  },
  {
    key: 'grip',
    tab: 'vehicle',
    title: 'Cornering Grip',
    subtitle: 'Prevents speed loss on sharp curves',
    maxLevel: 40,
    baseCost: 15,
    costGrowth: 1.22,
    formatStat: (lvl) => `${Math.round(getCornerStability(lvl) * 100)}%`,
    formatNextStat: (lvl) => `${Math.round(getCornerStability(lvl + 1) * 100)}%`,
  },

  // Collector tab
  {
    key: 'magnet',
    tab: 'collector',
    title: 'Magnet Radius',
    subtitle: 'Pulls nearby Stars into your lane',
    maxLevel: 40,
    baseCost: 14,
    costGrowth: 1.23,
    formatStat: (lvl) => `${getMagnetRadius(lvl).toFixed(1)} m`,
    formatNextStat: (lvl) => `${getMagnetRadius(lvl + 1).toFixed(1)} m`,
  },
  {
    key: 'density',
    tab: 'collector',
    title: 'Star Spawn Density',
    subtitle: 'Increases Star clusters ahead',
    maxLevel: 35,
    baseCost: 20,
    costGrowth: 1.25,
    formatStat: (lvl) => `${getStarDensityMultiplier(lvl).toFixed(2)}x`,
    formatNextStat: (lvl) => `${getStarDensityMultiplier(lvl + 1).toFixed(2)}x`,
  },
  {
    key: 'starValue',
    tab: 'collector',
    title: 'Star Base Value',
    subtitle: 'Boosts Stars gained per pickup',
    maxLevel: 50,
    baseCost: 18,
    costGrowth: 1.27,
    formatStat: (lvl) => `${formatCompactNumber(getStarBaseValue(lvl))} / star`,
    formatNextStat: (lvl) => `${formatCompactNumber(getStarBaseValue(lvl + 1))} / star`,
  },
  {
    key: 'streakCap',
    tab: 'collector',
    title: 'Combo Limit',
    subtitle: 'Raises clean-driving streak cap (hard cap 4.0x)',
    maxLevel: 6,
    baseCost: 450,
    costGrowth: 2.35,
    formatStat: (lvl) => `${getStreakHardCap(lvl).toFixed(2)}x`,
    formatNextStat: (lvl) => `${getStreakHardCap(lvl + 1).toFixed(2)}x`,
  },

  // Track Rules tab (repeatable systems)
  {
    key: 'distanceDrip',
    tab: 'track',
    title: 'Cruise Drip',
    subtitle: 'Passive Stars earned per km driven',
    maxLevel: 40,
    baseCost: 24,
    costGrowth: 1.24,
    formatStat: (lvl) => `${formatCompactNumber(getDistanceDripPerKm(lvl))}/km`,
    formatNextStat: (lvl) => `${formatCompactNumber(getDistanceDripPerKm(lvl + 1))}/km`,
  },
  {
    key: 'gateBoost',
    tab: 'track',
    title: 'Telemetry Gates',
    subtitle: 'Boosts Data output from highway gates',
    maxLevel: 35,
    baseCost: 180,
    costGrowth: 1.26,
    requiresTelemetryUnlock: true,
    formatStat: (lvl) => `+${getGateDataYield(lvl)} Data`,
    formatNextStat: (lvl) => `+${getGateDataYield(lvl + 1)} Data`,
  },
  {
    key: 'refinerSpeed',
    tab: 'track',
    title: 'Refiner Throughput',
    subtitle: 'More Data per refine & shorter cooldown',
    maxLevel: 30,
    baseCost: 220,
    costGrowth: 1.28,
    requiresTelemetryUnlock: true,
    formatStat: (lvl) => `${getRefinerBatch(lvl).dataYield} Data / ${getRefinerBatch(lvl).cooldownSec}s`,
    formatNextStat: (lvl) => `${getRefinerBatch(lvl + 1).dataYield} Data / ${getRefinerBatch(lvl + 1).cooldownSec}s`,
  },
];

export function getEffectiveCostGrowth(baseGrowth: number, costScalingLevel: number): number {
  const reduction = Math.min(0.06, costScalingLevel * 0.012);
  return Math.max(1.12, baseGrowth - reduction);
}

export function getUpgradeCost(
  def: UpgradeDefinition,
  currentLevel: number,
  costScalingLevel = 0
): number {
  const growth = getEffectiveCostGrowth(def.costGrowth, costScalingLevel);
  return Math.round(def.baseCost * Math.pow(growth, currentLevel));
}

export function getMultiBuyInfo(
  def: UpgradeDefinition,
  currentLevel: number,
  availableStars: number,
  mode: 1 | 'max',
  costScalingLevel = 0
): { levelsToBuy: number; totalCost: number } {
  const remaining = def.maxLevel - currentLevel;
  if (remaining <= 0) return { levelsToBuy: 0, totalCost: 0 };

  if (mode === 1) {
    const cost = getUpgradeCost(def, currentLevel, costScalingLevel);
    return availableStars >= cost ? { levelsToBuy: 1, totalCost: cost } : { levelsToBuy: 0, totalCost: cost };
  }

  let count = 0;
  let totalCost = 0;
  while (count < remaining) {
    const nextCost = getUpgradeCost(def, currentLevel + count, costScalingLevel);
    if (totalCost + nextCost > availableStars) break;
    totalCost += nextCost;
    count++;
  }
  if (count === 0) {
    return { levelsToBuy: 0, totalCost: getUpgradeCost(def, currentLevel, costScalingLevel) };
  }
  return { levelsToBuy: count, totalCost };
}

export function getStreakHardCap(streakCapLevel: number): number {
  return Math.min(4.0, 2.5 + streakCapLevel * 0.25);
}

export function getTelemetryYieldMultiplier(telemetryYieldLevel: number): number {
  return 1 + telemetryYieldLevel * 0.25;
}

export function getStreakDecayMultiplier(streakDecayLevel: number): number {
  return Math.max(0.28, 1 - streakDecayLevel * 0.18);
}

export function getChampionshipRequirements(prestigeCount: number): {
  minChassisTier: number;
  minRunStars: number;
  minRunDistanceMeters: number;
} {
  return {
    minChassisTier: 4,
    minRunStars: Math.round(50000 * Math.pow(4.5, prestigeCount)),
    minRunDistanceMeters: Math.round(15000 * Math.pow(2.5, prestigeCount)),
  };
}

export function computeChampionshipRewardTokens(
  currentRunStars: number,
  currentRunDistanceMeters: number,
  unlockedChassisTier: number,
  prestigeCount: number
): { eligible: boolean; tokens: number; req: ReturnType<typeof getChampionshipRequirements> } {
  const req = getChampionshipRequirements(prestigeCount);
  const eligible =
    unlockedChassisTier >= req.minChassisTier &&
    currentRunStars >= req.minRunStars &&
    currentRunDistanceMeters >= req.minRunDistanceMeters;

  if (!eligible) {
    return { eligible: false, tokens: 0, req };
  }

  // Strictly logarithmic diminishing reward curve
  const starRatio = currentRunStars / Math.max(1, req.minRunStars);
  const tokens = Math.max(1, Math.floor(6 * Math.log10(starRatio + 1)));
  return { eligible: true, tokens, req };
}

export function getBaseTopSpeedKmh(topSpeedLevel: number): number {
  return Math.round(105 + topSpeedLevel * 8 + Math.pow(topSpeedLevel, 1.18) * 1.4);
}

export function getEffectiveTopSpeedKmh(topSpeedLevel: number, chassisTier: number): number {
  const chassis = CHASSIS_SPECS[Math.max(0, Math.min(CHASSIS_SPECS.length - 1, chassisTier - 1))];
  return Math.round(getBaseTopSpeedKmh(topSpeedLevel) * (1 + chassis.speedBonusPct / 100));
}

export function getAccelerationMps2(accelLevel: number): number {
  return 11.5 + accelLevel * 1.25;
}

export function getCornerStability(gripLevel: number): number {
  return Math.min(0.96, 0.35 + (1 - Math.exp(-gripLevel * 0.085)) * 0.61);
}

export function getSteeringSpeed(gripLevel: number, chassisTier: number, sensitivity: SteeringSensitivity): number {
  const chassis = CHASSIS_SPECS[Math.max(0, Math.min(CHASSIS_SPECS.length - 1, chassisTier - 1))];
  const base = (7.4 + gripLevel * 0.35) * (1 + chassis.gripBonusPct / 300);
  return sensitivity === 'sharp' ? base * 1.24 : base;
}

export function getMagnetRadius(magnetLevel: number): number {
  return 2.3 + magnetLevel * 0.42;
}

export function getStarDensityMultiplier(densityLevel: number): number {
  return 1 + densityLevel * 0.14;
}

export function getStarBaseValue(starValueLevel: number): number {
  return Math.round(1 + starValueLevel * 1.5 + Math.pow(1.22, starValueLevel) - 1);
}

export function getDistanceDripPerKm(dripLevel: number): number {
  return Math.round(12 + dripLevel * 10 + (Math.pow(1.2, dripLevel) - 1) * 18);
}

export function getGateDataYield(gateBoostLevel: number): number {
  return Math.round(3 + gateBoostLevel * 2 + Math.pow(1.16, gateBoostLevel) - 1);
}

export function getRefinerBatch(refinerLevel: number): {
  starInput: number;
  dataYield: number;
  cooldownSec: number;
} {
  const starInput = Math.round(120 * Math.pow(1.24, refinerLevel));
  const dataYield = Math.round(4 + refinerLevel * 2 + Math.pow(1.18, refinerLevel) * 1.5);
  const cooldownSec = Math.max(18, Math.round(55 - refinerLevel * 1.2));
  return { starInput, dataYield, cooldownSec };
}

export function formatCompactNumber(value: number): string {
  const n = Math.floor(value);
  if (n < 1000) return n.toLocaleString();
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 2 : 1)}K`;
  if (n < 1_000_000_000) return `${(n / 1_000_000).toFixed(n < 10_000_000 ? 2 : 1)}M`;
  return `${(n / 1_000_000_000).toFixed(2)}B`;
}

export const STORAGE_KEY = 'horizon_drift_save_v2';
export const STORAGE_BACKUP_KEY = 'horizon_drift_save_v2_backup';
export const GHOST_SPLIT_DURATION_SEC = 30;
export const GHOST_SPLIT_SAMPLE_COUNT = 31;

export function sampleGhostSplitDistance(samples: number[], elapsedSec: number): number {
  if (!samples || samples.length < 2) return 0;
  const maxIdx = samples.length - 1;
  const clamped = Math.max(0, Math.min(maxIdx, elapsedSec));
  const lo = Math.floor(clamped);
  const hi = Math.min(maxIdx, lo + 1);
  const alpha = clamped - lo;
  return samples[lo] + (samples[hi] - samples[lo]) * alpha;
}

function createDefaultTrackRuleFlags(): TrackRuleFlags {
  return {
    elevation: false,
    wideRoad: false,
    hairpins: false,
    offroadProps: false,
    traffic: false,
  };
}

export const OFFLINE_MAX_SECONDS = 2 * 60 * 60; // 2 hours max
export const OFFLINE_EFFICIENCY = 0.25; // 25% conservative efficiency

export function computeOfflineProgress(
  state: SaveState,
  nowMs = Date.now()
): OfflineProgressReport | null {
  if (!state.lastActiveAt || state.lastActiveAt <= 0) return null;
  const elapsedSec = Math.floor((nowMs - state.lastActiveAt) / 1000);
  if (elapsedSec < 60) return null;

  const cappedSec = Math.min(OFFLINE_MAX_SECONDS, elapsedSec);
  const roadSpec = ROAD_TIERS[Math.max(0, Math.min(ROAD_TIERS.length - 1, state.roadTier - 1))];
  const topSpeedMps =
    getEffectiveTopSpeedKmh(state.upgrades.topSpeed, state.activeChassisTier) / 3.6;

  const distanceMeters = Math.max(
    10,
    Math.round(topSpeedMps * 0.72 * cappedSec * OFFLINE_EFFICIENCY)
  );
  const dripStars =
    (distanceMeters / 1000) *
    getDistanceDripPerKm(state.upgrades.distanceDrip) *
    roadSpec.yieldMultiplier;
  const pickupTrickleStars =
    cappedSec *
    OFFLINE_EFFICIENCY *
    1.05 *
    getStarDensityMultiplier(state.upgrades.density) *
    getStarBaseValue(state.upgrades.starValue) *
    roadSpec.yieldMultiplier;

  const starsEarned = Math.max(1, Math.round(dripStars + pickupTrickleStars));
  const dataEarned = state.telemetryUnlocked
    ? Math.floor(
        (cappedSec / 180) *
          OFFLINE_EFFICIENCY *
          getGateDataYield(state.upgrades.gateBoost) *
          roadSpec.yieldMultiplier *
          getTelemetryYieldMultiplier(state.apexUpgrades.telemetryYield)
      )
    : 0;

  return {
    elapsedSec,
    cappedSec,
    starsEarned,
    dataEarned,
    distanceMeters,
  };
}

export function createDefaultSaveState(): SaveState {
  const base: SaveState = {
    stars: 0,
    telemetryData: 0,
    telemetryUnlocked: false,
    currentRunStars: 0,
    currentRunDistanceMeters: 0,
    totalStarsEarned: 0,
    totalDataEarned: 0,
    totalDistanceMeters: 0,
    totalPlaytimeSec: 0,
    lastActiveAt: Date.now(),
    bestSpeedKmh: 0,
    bestStreakMultiplier: 1.0,
    apexTokens: 0,
    totalApexTokensEarned: 0,
    prestigeCount: 0,
    apexUpgrades: {
      startingTier: 0,
      telemetryYield: 0,
      streakDecay: 0,
      costScaling: 0,
    },
    upgrades: {
      topSpeed: 0,
      acceleration: 0,
      grip: 0,
      magnet: 0,
      density: 0,
      starValue: 0,
      streakCap: 0,
      gateBoost: 0,
      distanceDrip: 0,
      refinerSpeed: 0,
    },
    unlockedChassisTier: 1,
    activeChassisTier: 1,
    roadTier: 1,
    trackRulesUnlocked: createDefaultTrackRuleFlags(),
    trackRulesEnabled: createDefaultTrackRuleFlags(),
    refinerCooldownEndsAt: 0,
    muted: false,
    sensitivity: 'normal',
    graphicsQuality: 'balanced',
    compactHud: false,
    showTouchHints: true,
    paintId: 'crimson',
    unlockedSkins: ['crimson-gloss'],
    equippedSkinId: 'crimson-gloss',
    tuning: {
      gearRatio: 0,
      aero: 0,
      magnetFocus: 0,
    },
    contracts: [],
    contractsCompleted: 0,
    bestSplitDistances: [],
    bestSplitTotalMeters: 0,
  };
  base.contracts = ensureActiveContracts(base);
  return base;
}

function ensureActiveContracts(state: SaveState): MicroContract[] {
  const validKinds = new Set<MicroContractKind>([
    'cleanDistance',
    'collectStars',
    'highSpeedDistance',
    'telemetryGates',
    'airtimeSec',
    'cleanApex',
    'propSmashes',
    'slipstreamPasses',
  ]);
  const list: MicroContract[] = Array.isArray(state.contracts)
    ? state.contracts
        .filter(
          (c): c is MicroContract =>
            Boolean(c) &&
            typeof c.id === 'string' &&
            validKinds.has(c.kind) &&
            typeof c.target === 'number' &&
            c.target > 0
        )
        .slice(0, 2)
        .map((c) => ({
          ...c,
          progress: Math.max(0, Math.min(c.target, Number.isFinite(c.progress) ? c.progress : 0)),
          rewardAmount: Math.max(1, Math.floor(c.rewardAmount)),
        }))
    : [];

  while (list.length < 2) {
    const exclude = list.map((c) => c.kind);
    list.push(generateMicroContract(state, exclude, list.length + 1));
  }
  return list;
}

function clampInt(val: unknown, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function sanitizeSaveData(parsed: Partial<SaveState>): SaveState {
  const def = createDefaultSaveState();

  const upgrades: UpgradeLevels = {
    topSpeed: clampInt(parsed.upgrades?.topSpeed, 0, 50),
    acceleration: clampInt(parsed.upgrades?.acceleration, 0, 45),
    grip: clampInt(parsed.upgrades?.grip, 0, 40),
    magnet: clampInt(parsed.upgrades?.magnet, 0, 40),
    density: clampInt(parsed.upgrades?.density, 0, 35),
    starValue: clampInt(parsed.upgrades?.starValue, 0, 50),
    streakCap: clampInt(parsed.upgrades?.streakCap, 0, 6),
    gateBoost: clampInt(parsed.upgrades?.gateBoost, 0, 35),
    distanceDrip: clampInt(parsed.upgrades?.distanceDrip, 0, 40),
    refinerSpeed: clampInt(parsed.upgrades?.refinerSpeed, 0, 30),
  };

  const apexUpgrades: ApexUpgradeLevels = {
    startingTier: clampInt(parsed.apexUpgrades?.startingTier, 0, 3),
    telemetryYield: clampInt(parsed.apexUpgrades?.telemetryYield, 0, 5),
    streakDecay: clampInt(parsed.apexUpgrades?.streakDecay, 0, 4),
    costScaling: clampInt(parsed.apexUpgrades?.costScaling, 0, 5),
  };

  const trackRulesUnlocked: TrackRuleFlags = {
    elevation: Boolean(parsed.trackRulesUnlocked?.elevation),
    wideRoad: Boolean(parsed.trackRulesUnlocked?.wideRoad),
    hairpins: Boolean(parsed.trackRulesUnlocked?.hairpins),
    offroadProps: Boolean(parsed.trackRulesUnlocked?.offroadProps),
    traffic: Boolean(parsed.trackRulesUnlocked?.traffic),
  };

  const trackRulesEnabled: TrackRuleFlags = {
    elevation: trackRulesUnlocked.elevation && Boolean(parsed.trackRulesEnabled?.elevation),
    wideRoad: trackRulesUnlocked.wideRoad && Boolean(parsed.trackRulesEnabled?.wideRoad),
    hairpins: trackRulesUnlocked.hairpins && Boolean(parsed.trackRulesEnabled?.hairpins),
    offroadProps: trackRulesUnlocked.offroadProps && Boolean(parsed.trackRulesEnabled?.offroadProps),
    traffic: trackRulesUnlocked.traffic && Boolean(parsed.trackRulesEnabled?.traffic),
  };

  const unlockedChassisTier = clampInt(parsed.unlockedChassisTier, 1, CHASSIS_SPECS.length);
  const activeChassisTier = clampInt(parsed.activeChassisTier, 1, unlockedChassisTier);
  const roadTier = clampInt(parsed.roadTier, 1, ROAD_TIERS.length);
  const telemetryUnlocked =
    Boolean(parsed.telemetryUnlocked) || unlockedChassisTier >= 2 || roadTier >= 2;

  const totalStarsEarned =
    typeof parsed.totalStarsEarned === 'number' && Number.isFinite(parsed.totalStarsEarned)
      ? Math.max(0, Math.floor(parsed.totalStarsEarned))
      : def.totalStarsEarned;
  const totalDistanceMeters =
    typeof parsed.totalDistanceMeters === 'number' && Number.isFinite(parsed.totalDistanceMeters)
      ? Math.max(0, parsed.totalDistanceMeters)
      : def.totalDistanceMeters;

  const graphicsQuality: GraphicsQuality =
    parsed.graphicsQuality === 'high' ||
    parsed.graphicsQuality === 'balanced' ||
    parsed.graphicsQuality === 'battery'
      ? parsed.graphicsQuality
      : 'balanced';

  const validSkinIds = new Set<CarSkinId>(CAR_SKINS.map((s) => s.id));
  const rawUnlockedSkins = Array.isArray(parsed.unlockedSkins)
    ? parsed.unlockedSkins.filter((id): id is CarSkinId => validSkinIds.has(id as CarSkinId))
    : [];
  const unlockedSkins: CarSkinId[] = Array.from(new Set<CarSkinId>(['crimson-gloss', ...rawUnlockedSkins]));

  const legacyPaintToSkin: Record<CoupePaintId, CarSkinId> = {
    crimson: 'crimson-gloss',
    cobalt: 'cobalt-stripes',
    amber: 'solar-two-tone',
    emerald: 'emerald-pearl',
    pearl: 'brushed-titanium',
    obsidian: 'carbon-weave',
  };
  const fallbackPaintId = COUPE_PAINTS.some((p) => p.id === parsed.paintId)
    ? (parsed.paintId as CoupePaintId)
    : 'crimson';
  const equippedSkinId: CarSkinId =
    typeof parsed.equippedSkinId === 'string' && unlockedSkins.includes(parsed.equippedSkinId as CarSkinId)
      ? (parsed.equippedSkinId as CarSkinId)
      : unlockedSkins.includes(legacyPaintToSkin[fallbackPaintId])
        ? legacyPaintToSkin[fallbackPaintId]
        : 'crimson-gloss';

  const clampTuning = (val: unknown): number => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
    return Math.round(Math.max(-1, Math.min(1, val)) * 10) / 10;
  };

  const tuning: VehicleTuning = {
    gearRatio: clampTuning(parsed.tuning?.gearRatio),
    aero: clampTuning(parsed.tuning?.aero),
    magnetFocus: clampTuning(parsed.tuning?.magnetFocus),
  };

  const bestSplitDistances = Array.isArray(parsed.bestSplitDistances)
    ? parsed.bestSplitDistances
        .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0)
        .slice(0, GHOST_SPLIT_SAMPLE_COUNT)
    : [];
  const bestSplitTotalMeters =
    bestSplitDistances.length === GHOST_SPLIT_SAMPLE_COUNT &&
    typeof parsed.bestSplitTotalMeters === 'number' &&
    Number.isFinite(parsed.bestSplitTotalMeters)
      ? Math.max(0, parsed.bestSplitTotalMeters)
      : 0;

  const sanitizedBase: SaveState = {
    stars:
      typeof parsed.stars === 'number' && Number.isFinite(parsed.stars)
        ? Math.max(0, Math.floor(parsed.stars))
        : def.stars,
    telemetryData:
      typeof parsed.telemetryData === 'number' && Number.isFinite(parsed.telemetryData)
        ? Math.max(0, Math.floor(parsed.telemetryData))
        : def.telemetryData,
    telemetryUnlocked,
    currentRunStars:
      typeof parsed.currentRunStars === 'number' && Number.isFinite(parsed.currentRunStars)
        ? Math.max(0, Math.floor(parsed.currentRunStars))
        : totalStarsEarned,
    currentRunDistanceMeters:
      typeof parsed.currentRunDistanceMeters === 'number' && Number.isFinite(parsed.currentRunDistanceMeters)
        ? Math.max(0, parsed.currentRunDistanceMeters)
        : totalDistanceMeters,
    totalStarsEarned,
    totalDataEarned:
      typeof parsed.totalDataEarned === 'number' && Number.isFinite(parsed.totalDataEarned)
        ? Math.max(0, Math.floor(parsed.totalDataEarned))
        : def.totalDataEarned,
    totalDistanceMeters,
    totalPlaytimeSec:
      typeof parsed.totalPlaytimeSec === 'number' && Number.isFinite(parsed.totalPlaytimeSec)
        ? Math.max(0, parsed.totalPlaytimeSec)
        : 0,
    lastActiveAt:
      typeof parsed.lastActiveAt === 'number' && Number.isFinite(parsed.lastActiveAt) && parsed.lastActiveAt > 0
        ? parsed.lastActiveAt
        : Date.now(),
    bestSpeedKmh:
      typeof parsed.bestSpeedKmh === 'number' && Number.isFinite(parsed.bestSpeedKmh)
        ? Math.max(0, Math.round(parsed.bestSpeedKmh))
        : def.bestSpeedKmh,
    bestStreakMultiplier:
      typeof parsed.bestStreakMultiplier === 'number' && Number.isFinite(parsed.bestStreakMultiplier)
        ? Math.max(1.0, Math.min(4.0, parsed.bestStreakMultiplier))
        : 1.0,
    apexTokens:
      typeof parsed.apexTokens === 'number' && Number.isFinite(parsed.apexTokens)
        ? Math.max(0, Math.floor(parsed.apexTokens))
        : 0,
    totalApexTokensEarned:
      typeof parsed.totalApexTokensEarned === 'number' && Number.isFinite(parsed.totalApexTokensEarned)
        ? Math.max(0, Math.floor(parsed.totalApexTokensEarned))
        : 0,
    prestigeCount:
      typeof parsed.prestigeCount === 'number' && Number.isFinite(parsed.prestigeCount)
        ? Math.max(0, Math.floor(parsed.prestigeCount))
        : 0,
    apexUpgrades,
    upgrades,
    unlockedChassisTier,
    activeChassisTier,
    roadTier,
    trackRulesUnlocked,
    trackRulesEnabled,
    refinerCooldownEndsAt:
      typeof parsed.refinerCooldownEndsAt === 'number' && Number.isFinite(parsed.refinerCooldownEndsAt)
        ? parsed.refinerCooldownEndsAt
        : 0,
    muted: Boolean(parsed.muted),
    sensitivity: parsed.sensitivity === 'sharp' ? 'sharp' : 'normal',
    graphicsQuality,
    compactHud: Boolean(parsed.compactHud),
    showTouchHints: parsed.showTouchHints !== undefined ? Boolean(parsed.showTouchHints) : true,
    paintId: fallbackPaintId,
    unlockedSkins,
    equippedSkinId,
    tuning,
    contracts: Array.isArray(parsed.contracts) ? parsed.contracts : [],
    contractsCompleted: clampInt(parsed.contractsCompleted, 0, 1_000_000),
    bestSplitDistances: bestSplitTotalMeters > 0 ? bestSplitDistances : [],
    bestSplitTotalMeters,
  };
  sanitizedBase.contracts = ensureActiveContracts(sanitizedBase);
  return sanitizedBase;
}

function tryParseSaveKey(key: string): SaveState | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.stars !== 'number') return null;
    return sanitizeSaveData(parsed);
  } catch {
    return null;
  }
}

export function loadSaveState(): SaveState {
  const primary = tryParseSaveKey(STORAGE_KEY);
  if (primary) return primary;
  const backup = tryParseSaveKey(STORAGE_BACKUP_KEY);
  if (backup) return backup;
  return createDefaultSaveState();
}

export function hasBackupSaveSlot(): boolean {
  return tryParseSaveKey(STORAGE_BACKUP_KEY) !== null;
}

export function restoreBackupSaveSlot(): SaveState | null {
  const backup = tryParseSaveKey(STORAGE_BACKUP_KEY);
  if (!backup) return null;
  backup.lastActiveAt = Date.now();
  return backup;
}

export function persistSaveState(state: SaveState): void {
  try {
    const prevRaw = window.localStorage.getItem(STORAGE_KEY);
    if (prevRaw) {
      try {
        const prevParsed = JSON.parse(prevRaw) as Partial<SaveState>;
        if (prevParsed && typeof prevParsed === 'object' && typeof prevParsed.stars === 'number') {
          window.localStorage.setItem(STORAGE_BACKUP_KEY, prevRaw);
        }
      } catch {
        // Never overwrite a valid backup with corrupted primary data
      }
    }

    const snapshot: SaveState = {
      ...state,
      lastActiveAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors
  }
}

export function clearSaveState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_BACKUP_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function exportSaveString(state: SaveState): string {
  const payload = JSON.stringify({ ...state, lastActiveAt: Date.now() });
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `HD2:${btoa(binary)}`;
}

export function importSaveString(encoded: string): SaveState | null {
  try {
    const trimmed = encoded.trim();
    if (!trimmed) return null;
    let jsonText = trimmed;
    if (trimmed.startsWith('HD2:')) {
      const b64 = trimmed.slice(4);
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      jsonText = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(jsonText) as Partial<SaveState>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.stars !== 'number') {
      return null;
    }
    const sanitized = sanitizeSaveData(parsed);
    sanitized.lastActiveAt = Date.now();
    return sanitized;
  } catch {
    return null;
  }
}
