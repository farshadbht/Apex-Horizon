import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Gauge,
  Layers,
  Lock,
  Magnet,
  Palette,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Route,
  Settings,
  Sliders,
  Star,
  Target,
  Upload,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  APEX_UPGRADE_DEFINITIONS,
  ApexUpgradeKey,
  BonusEvent,
  CAR_SKINS,
  CHASSIS_SPECS,
  CarSkinDefinition,
  CarSkinId,
  GarageSubTab,
  GraphicsQuality,
  MILESTONE_DEFINITIONS,
  OfflineProgressReport,
  ROAD_TIERS,
  RepeatableUpgradeKey,
  SaveState,
  SteeringSensitivity,
  TRACK_RULE_DEFINITIONS,
  TelemetrySnapshot,
  TrackRuleKey,
  UPGRADE_DEFINITIONS,
  UpgradeTab,
  VehicleTuning,
  computeChampionshipRewardTokens,
  exportSaveString,
  formatCompactNumber,
  getAccelerationMps2,
  getCornerStability,
  getEffectiveTopSpeedKmh,
  getEquippedSkinSpec,
  getMagnetRadius,
  getMultiBuyInfo,
  getRefinerBatch,
  getTelemetryYieldMultiplier,
  getTuningModifiers,
  isSkinMilestoneMet,
} from '../types/game';
import { getCachedSkinTexture } from '../game/skinTextures';

const SkinSwatch: React.FC<{ skin: CarSkinDefinition; compact?: boolean }> = ({ skin, compact }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (skin.pattern === 'solid') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, skin.primaryHex);
      grad.addColorStop(1, skin.secondaryHex);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (skin.clearcoat > 0.5) {
        const gloss = ctx.createLinearGradient(0, 0, w, h * 0.7);
        gloss.addColorStop(0, 'rgba(255,255,255,0.42)');
        gloss.addColorStop(0.45, 'rgba(255,255,255,0.06)');
        gloss.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gloss;
        ctx.fillRect(0, 0, w, h);
      }

      // Accent trim bar along bottom edge
      ctx.fillStyle = skin.accentHex;
      ctx.fillRect(0, h - 4, w, 4);
    } else {
      const tex = getCachedSkinTexture(skin, 1);
      const img = tex.image as HTMLCanvasElement | undefined;
      if (img) {
        ctx.drawImage(img, 0, 0, w, h);
      }
      ctx.fillStyle = skin.accentHex;
      ctx.fillRect(0, h - 3, w, 3);
    }
  }, [skin]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={44}
      aria-hidden="true"
      className={
        compact
          ? 'h-8 w-11 shrink-0 rounded-md border border-white/20'
          : 'h-11 w-14 shrink-0 rounded-lg border border-white/20'
      }
    />
  );
};

interface HudOverlayProps {
  saveState: SaveState;
  telemetry: TelemetrySnapshot;
  bonusEvent: BonusEvent | null;
  offlineReport: OfflineProgressReport | null;
  onClaimOffline: () => void;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  activeTab: UpgradeTab;
  onSelectTab: (tab: UpgradeTab) => void;
  buyMode: 1 | 'max';
  onChangeBuyMode: (mode: 1 | 'max') => void;
  onBuyUpgrade: (key: RepeatableUpgradeKey) => void;
  onBuyApexUpgrade: (key: ApexUpgradeKey) => void;
  onChampionshipReset: () => void;
  onUnlockChassis: (tier: number) => void;
  onEquipChassis: (tier: number) => void;
  onUnlockRoadTier: (tier: number) => void;
  onUnlockTrackRule: (key: TrackRuleKey) => void;
  onToggleTrackRule: (key: TrackRuleKey) => void;
  onRefineStars: () => void;
  onToggleMute: () => void;
  onToggleCompactHud: () => void;
  onChangeSensitivity: (s: SteeringSensitivity) => void;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  onToggleTouchHints: () => void;
  previewSkinId: CarSkinId | null;
  garageInspect: boolean;
  onPreviewSkin: (skinId: CarSkinId | null) => void;
  onToggleGarageInspect: () => void;
  onUnlockSkin: (skinId: CarSkinId) => void;
  onEquipSkin: (skinId: CarSkinId) => void;
  onChangeTuning: (key: keyof VehicleTuning, value: number) => void;
  onResetTuning: () => void;
  hasBackupSlot: boolean;
  onRestoreBackupSlot: () => boolean;
  onImportSave: (encoded: string) => boolean;
  onResetSave: () => void;
  onSteerButton: (dir: number) => void;
  starFlashKey: number;
  dataFlashKey: number;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.floor(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  if (mins > 0) {
    return `${mins}m ${String(remSec).padStart(2, '0')}s`;
  }
  return `${remSec}s`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  saveState,
  telemetry,
  bonusEvent,
  offlineReport,
  onClaimOffline,
  drawerOpen,
  onToggleDrawer,
  activeTab,
  onSelectTab,
  buyMode,
  onChangeBuyMode,
  onBuyUpgrade,
  onBuyApexUpgrade,
  onChampionshipReset,
  onUnlockChassis,
  onEquipChassis,
  onUnlockRoadTier,
  onUnlockTrackRule,
  onToggleTrackRule,
  onRefineStars,
  onToggleMute,
  onToggleCompactHud,
  onChangeSensitivity,
  onChangeGraphicsQuality,
  onToggleTouchHints,
  previewSkinId,
  garageInspect,
  onPreviewSkin,
  onToggleGarageInspect,
  onUnlockSkin,
  onEquipSkin,
  onChangeTuning,
  onResetTuning,
  hasBackupSlot,
  onRestoreBackupSlot,
  onImportSave,
  onResetSave,
  onSteerButton,
  starFlashKey,
  dataFlashKey,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [garageSubTab, setGarageSubTab] = useState<GarageSubTab>('paint');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmPrestige, setConfirmPrestige] = useState(false);
  const [exportCode, setExportCode] = useState<string | null>(null);
  const [exportCopied, setExportCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [backupRestoreStatus, setBackupRestoreStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!drawerOpen || saveState.refinerCooldownEndsAt <= Date.now()) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [drawerOpen, saveState.refinerCooldownEndsAt]);

  const costScalingLvl = saveState.apexUpgrades.costScaling;

  const affordableCount = UPGRADE_DEFINITIONS.reduce((acc, def) => {
    if (def.requiresTelemetryUnlock && !saveState.telemetryUnlocked) return acc;
    const lvl = saveState.upgrades[def.key];
    const info = getMultiBuyInfo(def, lvl, saveState.stars, 1, costScalingLvl);
    return acc + (info.levelsToBuy > 0 ? 1 : 0);
  }, 0);

  const equippedSkin = getEquippedSkinSpec(saveState.equippedSkinId);
  const previewingSkin = previewSkinId ? getEquippedSkinSpec(previewSkinId) : null;
  const refinerBatch = getRefinerBatch(saveState.upgrades.refinerSpeed);
  const telemetryYieldMult =
    getTelemetryYieldMultiplier(saveState.apexUpgrades.telemetryYield) *
    (1 + (equippedSkin.perk.telemetryPct ?? 0));
  const effectiveRefinerData = Math.round(refinerBatch.dataYield * telemetryYieldMult);

  const refinerRemainingMs = Math.max(0, saveState.refinerCooldownEndsAt - nowMs);
  const refinerCooling = refinerRemainingMs > 0;
  const refinerCanAfford = saveState.stars >= refinerBatch.starInput;

  const championship = computeChampionshipRewardTokens(
    saveState.currentRunStars,
    saveState.currentRunDistanceMeters,
    saveState.unlockedChassisTier,
    saveState.prestigeCount
  );

  const currentTabDefs = UPGRADE_DEFINITIONS.filter((d) => d.tab === activeTab);

  const statusText = telemetry.slipstreamActive
    ? 'Slipstream'
    : telemetry.airborne
      ? 'Airborne'
      : telemetry.onShoulder
        ? 'Shoulder'
        : `${telemetry.biomeName} · Max ${telemetry.topSpeedKmh}`;

  const tuningUnlocked = saveState.unlockedChassisTier >= 3;
  const tuningMods = getTuningModifiers(saveState.tuning, saveState.unlockedChassisTier);
  const tunedTopSpeedKmh = Math.round(
    getEffectiveTopSpeedKmh(saveState.upgrades.topSpeed, saveState.activeChassisTier) *
      tuningMods.topSpeedMult
  );
  const tunedAccelMps2 = getAccelerationMps2(saveState.upgrades.acceleration) * tuningMods.accelMult;
  const tunedGripPct = Math.round(
    Math.min(
      0.96,
      getCornerStability(saveState.upgrades.grip) *
        (1 + (equippedSkin.perk.gripPct ?? 0)) *
        tuningMods.gripMult
    ) * 100
  );
  const tunedMagnetMeters =
    getMagnetRadius(saveState.upgrades.magnet) *
    (1 + (equippedSkin.perk.magnetPct ?? 0)) *
    tuningMods.magnetRadiusMult;

  const unlockedMilestonesCount = MILESTONE_DEFINITIONS.filter((m) => m.isUnlocked(saveState)).length;
  const fiveHourPct = Math.min(100, (saveState.totalPlaytimeSec / 18000) * 100);
  const activeChassisSpec =
    CHASSIS_SPECS[Math.max(0, Math.min(CHASSIS_SPECS.length - 1, saveState.activeChassisTier - 1))];
  const activeRoadSpec =
    ROAD_TIERS[Math.max(0, Math.min(ROAD_TIERS.length - 1, saveState.roadTier - 1))];

  const handleExportClick = async () => {
    const code = exportSaveString(saveState);
    setExportCode(code);
    setExportCopied(false);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        setExportCopied(true);
      }
    } catch {
      // Clipboard fallback is already displayed in the textarea
    }
  };

  const handleImportSubmit = () => {
    const ok = onImportSave(importText);
    if (ok) {
      setImportStatus('ok');
      setImportText('');
    } else {
      setImportStatus('error');
    }
  };

  return (
    <div className="safe-hud-insets pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top Minimal HUD (Edge-hugging, center driving sightline unobstructed) */}
      <div className="flex flex-col gap-2">
        {saveState.compactHud && !drawerOpen ? (
          <header className="flex items-center justify-between gap-2">
            {/* Compact Speed Chip */}
            <div className="pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-slate-950/82 px-3 py-1.5 shadow-lg">
              <span
                className={`font-numeric text-lg font-bold tracking-tight ${
                  telemetry.slipstreamActive ? 'text-cyan-300' : 'text-white'
                }`}
              >
                {telemetry.speedKmh}
              </span>
              <span className="text-[11px] font-medium text-slate-400">km/h</span>
              {telemetry.streakMultiplier > 1.01 && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-numeric text-xs font-bold text-amber-200">
                    {telemetry.streakMultiplier.toFixed(2)}x
                  </span>
                </>
              )}
            </div>

            {/* Compact Currency & Expand HUD Button */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-slate-950/82 px-3 py-1.5 shadow-lg">
                <div key={starFlashKey} className="flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-numeric text-sm font-bold text-amber-300">
                    {formatCompactNumber(saveState.stars)}
                  </span>
                </div>
                {saveState.telemetryUnlocked && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <div key={dataFlashKey} className="flex items-center gap-1">
                      <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                      <span className="font-numeric text-sm font-bold text-cyan-300">
                        {formatCompactNumber(saveState.telemetryData)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleCompactHud}
                aria-label="Expand HUD"
                title="Expand HUD"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-slate-950/82 text-slate-200 transition-colors hover:bg-slate-800/90 active:scale-95"
              >
                <Eye className="h-4 w-4" />
              </button>
            </div>
          </header>
        ) : (
          <header className="flex items-start justify-between gap-2">
            {/* Speed & Distance Cluster */}
            <div className="pointer-events-auto flex min-h-[44px] items-center gap-2.5 rounded-xl border border-white/12 bg-slate-950/82 px-3 py-1.5 shadow-lg sm:gap-3 sm:px-3.5 sm:py-2">
              <div className="flex items-baseline gap-1">
                <span
                  className={`font-numeric text-lg font-bold tracking-tight sm:text-2xl ${
                    telemetry.slipstreamActive ? 'text-cyan-300' : 'text-white'
                  }`}
                >
                  {telemetry.speedKmh}
                </span>
                <span className="text-[11px] font-medium text-slate-400 sm:text-xs">km/h</span>
              </div>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <div className="flex flex-col leading-tight">
                <span className="font-numeric text-xs font-semibold text-slate-100 sm:text-sm">
                  {formatDistance(telemetry.distanceMeters)}
                </span>
                <span
                  className={`text-[11px] ${
                    telemetry.slipstreamActive
                      ? 'font-semibold text-cyan-300'
                      : telemetry.airborne
                        ? 'font-semibold text-amber-300'
                        : 'text-slate-400'
                  }`}
                >
                  {statusText}
                </span>
              </div>
            </div>

            {/* Currencies, Streak & Utility Buttons */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
              <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-slate-950/82 px-3 py-1.5 shadow-lg sm:gap-2.5 sm:px-3.5 sm:py-2">
                <div key={starFlashKey} className="flex items-center gap-1.5">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span className="font-numeric text-sm font-bold text-amber-300 sm:text-base">
                    {formatCompactNumber(saveState.stars)}
                  </span>
                </div>

                {telemetry.streakMultiplier > 1.01 && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-numeric text-xs font-bold sm:text-sm ${
                        telemetry.streakMultiplier >= telemetry.streakMaxMultiplier - 0.05
                          ? 'text-emerald-300'
                          : 'text-amber-200'
                      }`}
                      title={`Clean streak (cap ${telemetry.streakMaxMultiplier.toFixed(2)}x)`}
                    >
                      {telemetry.streakMultiplier.toFixed(2)}x
                    </span>
                  </>
                )}

                {saveState.telemetryUnlocked && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <div key={dataFlashKey} className="flex items-center gap-1.5">
                      <Cpu className="h-4 w-4 text-cyan-400" />
                      <span className="font-numeric text-sm font-bold text-cyan-300 sm:text-base">
                        {formatCompactNumber(saveState.telemetryData)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatsOpen(true)}
                  aria-label="Open stats and milestones"
                  title="Stats & Milestones"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-slate-950/82 text-slate-200 transition-colors hover:bg-slate-800/90 active:scale-95"
                >
                  <BarChart3 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onToggleCompactHud}
                  aria-label="Compact HUD mode"
                  title="Compact HUD"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-slate-950/82 text-slate-200 transition-colors hover:bg-slate-800/90 active:scale-95"
                >
                  <EyeOff className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={saveState.muted ? 'Unmute audio' : 'Mute audio'}
                  title={saveState.muted ? 'Unmute' : 'Mute'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-slate-950/82 text-slate-200 transition-colors hover:bg-slate-800/90 active:scale-95"
                >
                  {saveState.muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    setExportCode(null);
                    setImportStatus('idle');
                    setBackupRestoreStatus('idle');
                    setSettingsOpen(true);
                  }}
                  aria-label="Open settings"
                  title="Settings"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-slate-950/82 text-slate-200 transition-colors hover:bg-slate-800/90 active:scale-95"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>
        )}

        {/* Rotating Micro-Contracts (Edge-hugging compact bar) */}
        {!saveState.compactHud && !drawerOpen && saveState.contracts.length > 0 && (
          <div className="grid grid-cols-2 gap-2 self-start sm:max-w-lg">
            {saveState.contracts.map((contract) => {
              const pct = Math.min(100, Math.round((contract.progress / Math.max(1, contract.target)) * 100));
              const progLabel =
                contract.unit === 'm' || contract.unit === 's'
                  ? Math.floor(contract.progress)
                  : Math.round(contract.progress);
              return (
                <div
                  key={contract.id}
                  className="rounded-xl border border-white/10 bg-slate-950/76 px-2.5 py-1.5 shadow-md"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex min-w-0 items-center gap-1 font-semibold text-slate-100">
                      <Target className="h-3 w-3 shrink-0 text-amber-400" />
                      <span className="truncate">{contract.title}</span>
                    </span>
                    <span
                      className={`font-numeric shrink-0 font-bold ${
                        contract.rewardCurrency === 'data' ? 'text-cyan-300' : 'text-amber-300'
                      }`}
                    >
                      +{formatCompactNumber(contract.rewardAmount)}{' '}
                      {contract.rewardCurrency === 'data' ? 'Data' : '★'}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          contract.rewardCurrency === 'data' ? 'bg-cyan-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-numeric text-[10px] text-slate-400">
                      {progLabel}/{contract.target}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Active Periodic Track Event Banner */}
        {telemetry.activeEvent && (
          <div className="flex justify-center">
            <div
              className={`rounded-lg border px-3 py-1 text-xs font-semibold shadow-md ${
                telemetry.activeEvent.type === 'starRush'
                  ? 'border-amber-400/50 bg-slate-950/88 text-amber-300'
                  : 'border-cyan-400/50 bg-slate-950/88 text-cyan-300'
              }`}
            >
              <span>
                {telemetry.activeEvent.type === 'starRush' ? 'Star Rush Sector' : 'Overdrive Zone'}
              </span>
              <span className="mx-1.5 text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="font-numeric">{Math.ceil(telemetry.activeEvent.remainingSec)}s</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Area: Transient Bonus Callout + Upgrade Drawer + Touch Steer */}
      <div className="flex flex-col items-center gap-2.5">
        {bonusEvent && !drawerOpen && (
          <div
            key={bonusEvent.id}
            className={`rounded-lg border px-3 py-1 text-xs font-bold shadow-md ${
              bonusEvent.tone === 'boost'
                ? 'border-cyan-400/50 bg-slate-950/85 text-cyan-300'
                : bonusEvent.tone === 'data'
                  ? 'border-emerald-400/50 bg-slate-950/85 text-emerald-300'
                  : 'border-amber-400/50 bg-slate-950/85 text-amber-300'
            }`}
          >
            {bonusEvent.label}
          </div>
        )}

        {/* Expandable Upgrade Drawer */}
        {drawerOpen && (
          <section
            aria-label="Upgrades and Vehicle Garage"
            className="pointer-events-auto flex max-h-[60vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/14 bg-slate-950/92 shadow-2xl"
          >
            {/* Drawer Header & Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
              <div className="flex flex-1 items-center gap-1 overflow-x-auto rounded-lg bg-slate-900 p-1">
                {(
                  [
                    { id: 'vehicle', label: 'Vehicle', icon: Gauge },
                    { id: 'collector', label: 'Collector', icon: Magnet },
                    { id: 'chassis', label: 'Chassis', icon: Layers },
                    { id: 'track', label: 'Track', icon: Route },
                    { id: 'garage', label: 'Garage', icon: Palette },
                    { id: 'apex', label: 'Apex', icon: Award },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setConfirmPrestige(false);
                        onSelectTab(tab.id);
                      }}
                      className={`flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                {(activeTab === 'vehicle' || activeTab === 'collector' || activeTab === 'track') && (
                  <div className="flex items-center rounded-lg bg-slate-900 p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => onChangeBuyMode(1)}
                      className={`min-h-[44px] rounded-md px-2.5 transition-colors ${
                        buyMode === 1 ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Buy 1
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeBuyMode('max')}
                      className={`min-h-[44px] rounded-md px-2.5 transition-colors ${
                        buyMode === 'max' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Max
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onToggleDrawer}
                  aria-label="Close upgrades"
                  className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="scroll-drawer flex-1 overflow-y-auto p-3.5">
              {/* Vehicle & Collector Repeatable Upgrades */}
              {(activeTab === 'vehicle' || activeTab === 'collector') && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {currentTabDefs.map((def) => {
                    const level = saveState.upgrades[def.key];
                    const isMaxed = level >= def.maxLevel;
                    const buyInfo = getMultiBuyInfo(def, level, saveState.stars, buyMode, costScalingLvl);
                    const canBuy = !isMaxed && buyInfo.levelsToBuy > 0;

                    return (
                      <div
                        key={def.key}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/80 p-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-white">{def.title}</h3>
                            <span className="font-numeric text-xs font-medium text-slate-400">
                              Lv {level}/{def.maxLevel}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">{def.subtitle}</p>
                          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
                            <span className="font-numeric font-semibold text-slate-100">
                              {def.formatStat(level)}
                            </span>
                            {!isMaxed && (
                              <>
                                <span className="text-slate-500">→</span>
                                <span className="font-numeric font-semibold text-emerald-400">
                                  {def.formatNextStat(level)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuyUpgrade(def.key)}
                          className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                            isMaxed
                              ? 'bg-slate-800 text-slate-500'
                              : canBuy
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-[0.98]'
                                : 'bg-slate-800 text-slate-400 opacity-75'
                          }`}
                        >
                          {isMaxed ? (
                            <span>Maxed</span>
                          ) : (
                            <>
                              <Star className="h-3.5 w-3.5 fill-current" />
                              <span className="font-numeric">{formatCompactNumber(buyInfo.totalCost)}</span>
                              {buyMode === 'max' && buyInfo.levelsToBuy > 1 && (
                                <span className="font-numeric">(+{buyInfo.levelsToBuy})</span>
                              )}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Chassis Tab: Active Finish Shortcut + 10 Vehicle Classes */}
              {activeTab === 'chassis' && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <SkinSwatch skin={equippedSkin} compact />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">{equippedSkin.name}</div>
                        <div className="text-[11px] text-slate-400">{equippedSkin.perk.label}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTab('garage')}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-amber-300 transition-colors hover:bg-slate-700"
                    >
                      <Palette className="h-3.5 w-3.5" />
                      <span>Paint Shop</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {CHASSIS_SPECS.map((spec) => {
                      const isUnlocked = spec.tier <= saveState.unlockedChassisTier;
                      const isEquipped = spec.tier === saveState.activeChassisTier;
                      const isNextUnlock = spec.tier === saveState.unlockedChassisTier + 1;
                      const canAfford =
                        saveState.stars >= spec.starCost && saveState.telemetryData >= spec.dataCost;

                      return (
                        <div
                          key={spec.tier}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                            isEquipped
                              ? 'border-amber-400/60 bg-slate-900'
                              : 'border-white/10 bg-slate-900/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-white">
                                {spec.tier}. {spec.name}
                              </span>
                            </div>
                            <p className="truncate text-xs text-slate-400">{spec.classLabel}</p>
                            <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-emerald-400">
                              <span className="font-numeric">+{spec.speedBonusPct}% Speed</span>
                              <span className="text-slate-600">·</span>
                              <span className="font-numeric">+{spec.gripBonusPct}% Grip</span>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {isEquipped ? (
                              <span className="inline-flex min-h-[44px] items-center rounded-lg bg-amber-400/15 px-3 text-xs font-semibold text-amber-300">
                                Active
                              </span>
                            ) : isUnlocked ? (
                              <button
                                type="button"
                                onClick={() => onEquipChassis(spec.tier)}
                                className="min-h-[44px] rounded-lg bg-slate-800 px-3.5 text-xs font-semibold text-white hover:bg-slate-700"
                              >
                                Equip
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!isNextUnlock || !canAfford}
                                onClick={() => onUnlockChassis(spec.tier)}
                                className={`flex min-h-[44px] flex-col items-end justify-center rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  isNextUnlock && canAfford
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'bg-slate-800 text-slate-400 opacity-75'
                                }`}
                              >
                                {!isNextUnlock ? (
                                  <span className="flex items-center gap-1">
                                    <Lock className="h-3 w-3" />
                                    Tier {spec.tier - 1}
                                  </span>
                                ) : (
                                  <div className="flex flex-col items-end leading-tight">
                                    <span className="flex items-center gap-1 font-numeric">
                                      <Star className="h-3 w-3 fill-current" />
                                      {formatCompactNumber(spec.starCost)}
                                    </span>
                                    {spec.dataCost > 0 && (
                                      <span
                                        className={`flex items-center gap-1 font-numeric text-[11px] ${
                                          canAfford ? 'text-cyan-950' : 'text-cyan-300'
                                        }`}
                                      >
                                        <Cpu className="h-3 w-3" />
                                        {formatCompactNumber(spec.dataCost)}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Track Rules Tab */}
              {activeTab === 'track' && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-slate-300">Track Rule Modifiers</h3>
                      <span className="text-[11px] text-slate-400">Toggle anytime once unlocked</span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {TRACK_RULE_DEFINITIONS.map((rule) => {
                        const unlocked = saveState.trackRulesUnlocked[rule.key];
                        const enabled = saveState.trackRulesEnabled[rule.key];
                        const canAfford =
                          saveState.stars >= rule.starCost && saveState.telemetryData >= rule.dataCost;

                        return (
                          <div
                            key={rule.key}
                            className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 ${
                              enabled
                                ? 'border-amber-400/50 bg-slate-900'
                                : 'border-white/10 bg-slate-900/75'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-white">{rule.title}</span>
                                <span className="text-[11px] font-medium text-slate-400">
                                  {rule.phaseLabel}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-300">{rule.description}</p>
                              <p className="mt-1 text-[11px] text-emerald-400">{rule.rewardSummary}</p>
                            </div>

                            {unlocked ? (
                              <div className="flex items-center justify-between border-t border-white/10 pt-1.5">
                                <span className="text-xs font-medium text-slate-300">
                                  {enabled ? 'Active on Road' : 'Disabled'}
                                </span>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={enabled}
                                  aria-label={`Toggle ${rule.title}`}
                                  onClick={() => onToggleTrackRule(rule.key)}
                                  className="flex min-h-[44px] min-w-[52px] items-center justify-end"
                                >
                                  <span
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                      enabled ? 'bg-amber-400' : 'bg-slate-700'
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                                        enabled ? 'translate-x-6' : 'translate-x-1'
                                      }`}
                                    />
                                  </span>
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => onUnlockTrackRule(rule.key)}
                                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  canAfford
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'bg-slate-800 text-slate-400 opacity-75'
                                }`}
                              >
                                <span className="flex items-center gap-1 font-numeric">
                                  <Star className="h-3.5 w-3.5 fill-current" />
                                  {formatCompactNumber(rule.starCost)}
                                </span>
                                {rule.dataCost > 0 && (
                                  <span
                                    className={`flex items-center gap-1 font-numeric ${
                                      canAfford ? 'text-cyan-950' : 'text-cyan-300'
                                    }`}
                                  >
                                    <Cpu className="h-3.5 w-3.5" />
                                    {formatCompactNumber(rule.dataCost)}
                                  </span>
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Star Refiner Module */}
                  <div className="rounded-xl border border-white/12 bg-slate-900/90 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <RefreshCw className="h-4 w-4 text-cyan-400" />
                          <h3 className="text-sm font-semibold text-white">Star-to-Data Refiner</h3>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {saveState.telemetryUnlocked
                            ? `Convert ${formatCompactNumber(refinerBatch.starInput)} Stars into ${formatCompactNumber(effectiveRefinerData)} Telemetry Data.`
                            : 'Unlocks at Chassis Tier 2 (Street GT) or Track Tier 2 (3-Lane Express).'}
                        </p>
                      </div>

                      {saveState.telemetryUnlocked ? (
                        <button
                          type="button"
                          disabled={refinerCooling || !refinerCanAfford}
                          onClick={onRefineStars}
                          className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                            !refinerCooling && refinerCanAfford
                              ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 active:scale-[0.98]'
                              : 'bg-slate-800 text-slate-400 opacity-80'
                          }`}
                        >
                          {refinerCooling ? (
                            <span className="font-numeric">
                              Cooldown {Math.ceil(refinerRemainingMs / 1000)}s
                            </span>
                          ) : (
                            <>
                              <Star className="h-3.5 w-3.5 fill-current" />
                              <span className="font-numeric">{formatCompactNumber(refinerBatch.starInput)}</span>
                              <span>→</span>
                              <Cpu className="h-3.5 w-3.5" />
                              <span className="font-numeric">+{formatCompactNumber(effectiveRefinerData)}</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-400">
                          <Lock className="h-3.5 w-3.5" />
                          Tier 2 Required
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Road Tiers */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {ROAD_TIERS.map((tier) => {
                      const unlocked = tier.tier <= saveState.roadTier;
                      const isNext = tier.tier === saveState.roadTier + 1;
                      const canAfford =
                        saveState.stars >= tier.starCost && saveState.telemetryData >= tier.dataCost;

                      return (
                        <div
                          key={tier.tier}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                            tier.tier === saveState.roadTier
                              ? 'border-cyan-400/50 bg-slate-900'
                              : 'border-white/10 bg-slate-900/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-semibold text-white">{tier.name}</h4>
                            <p className="text-xs text-slate-400">{tier.description}</p>
                            <div className="mt-1 text-[11px] font-medium text-cyan-300 font-numeric">
                              {tier.lanes} Lanes · {tier.yieldMultiplier.toFixed(2)}x Yield
                            </div>
                          </div>

                          <div className="shrink-0">
                            {unlocked ? (
                              <span className="inline-flex min-h-[44px] items-center rounded-lg bg-cyan-400/15 px-3 text-xs font-semibold text-cyan-300">
                                {tier.tier === saveState.roadTier ? 'Active' : 'Unlocked'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!isNext || !canAfford}
                                onClick={() => onUnlockRoadTier(tier.tier)}
                                className={`flex min-h-[44px] flex-col items-end justify-center rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                  isNext && canAfford
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'bg-slate-800 text-slate-400 opacity-75'
                                }`}
                              >
                                {!isNext ? (
                                  <span className="flex items-center gap-1">
                                    <Lock className="h-3 w-3" />
                                    Locked
                                  </span>
                                ) : (
                                  <div className="flex flex-col items-end leading-tight">
                                    <span className="flex items-center gap-1 font-numeric">
                                      <Star className="h-3 w-3 fill-current" />
                                      {formatCompactNumber(tier.starCost)}
                                    </span>
                                    {tier.dataCost > 0 && (
                                      <span
                                        className={`flex items-center gap-1 font-numeric text-[11px] ${
                                          canAfford ? 'text-cyan-950' : 'text-cyan-300'
                                        }`}
                                      >
                                        <Cpu className="h-3 w-3" />
                                        {formatCompactNumber(tier.dataCost)}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Repeatable Track Systems */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {currentTabDefs.map((def) => {
                      const lockedByTelemetry = Boolean(def.requiresTelemetryUnlock && !saveState.telemetryUnlocked);
                      const level = saveState.upgrades[def.key];
                      const isMaxed = level >= def.maxLevel;
                      const buyInfo = getMultiBuyInfo(def, level, saveState.stars, buyMode, costScalingLvl);
                      const canBuy = !lockedByTelemetry && !isMaxed && buyInfo.levelsToBuy > 0;

                      return (
                        <div
                          key={def.key}
                          className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-slate-900/80 p-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <h4 className="text-sm font-semibold text-white">{def.title}</h4>
                              <span className="font-numeric text-xs text-slate-400">
                                Lv {level}/{def.maxLevel}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-400">{def.subtitle}</p>
                            <div className="mt-2 flex items-center gap-1 text-xs">
                              <span className="font-numeric font-semibold text-slate-100">
                                {def.formatStat(level)}
                              </span>
                              {!isMaxed && !lockedByTelemetry && (
                                <>
                                  <span className="text-slate-500">→</span>
                                  <span className="font-numeric font-semibold text-emerald-400">
                                    {def.formatNextStat(level)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onBuyUpgrade(def.key)}
                            className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                              lockedByTelemetry
                                ? 'bg-slate-800 text-slate-500'
                                : isMaxed
                                  ? 'bg-slate-800 text-slate-500'
                                  : canBuy
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'bg-slate-800 text-slate-400 opacity-75'
                            }`}
                          >
                            {lockedByTelemetry ? (
                              <span className="flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                Tier 2
                              </span>
                            ) : isMaxed ? (
                              <span>Maxed</span>
                            ) : (
                              <>
                                <Star className="h-3.5 w-3.5 fill-current" />
                                <span className="font-numeric">{formatCompactNumber(buyInfo.totalCost)}</span>
                                {buyMode === 'max' && buyInfo.levelsToBuy > 1 && (
                                  <span className="font-numeric">(+{buyInfo.levelsToBuy})</span>
                                )}
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Garage Tab: Paint Shop & Vehicle Tuning Sub-tabs */}
              {activeTab === 'garage' && (
                <div className="flex flex-col gap-3">
                  {/* Sub-Tab Switcher */}
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900 p-1">
                    <button
                      type="button"
                      onClick={() => setGarageSubTab('paint')}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        garageSubTab === 'paint'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Palette className="h-3.5 w-3.5" />
                      <span>Paint Shop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGarageSubTab('tuning')}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        garageSubTab === 'tuning'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Sliders className="h-3.5 w-3.5" />
                      <span>Tuning</span>
                      {!tuningUnlocked && <Lock className="h-3 w-3 opacity-70" />}
                    </button>
                  </div>

                  {garageSubTab === 'tuning' ? (
                    !tuningUnlocked ? (
                      <div className="rounded-xl border border-white/10 bg-slate-900/80 p-5 text-center">
                        <Lock className="mx-auto h-6 w-6 text-slate-400" />
                        <h3 className="mt-2 text-sm font-semibold text-white">
                          Vehicle Tuning Locked
                        </h3>
                        <p className="mt-1 text-xs text-slate-400">
                          Unlock Chassis Tier 3 (Twin-Turbo Roadster) to customize gear ratio, aero balance, and magnet focus for your active Track Rules.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {/* Live Tuned Summary Strip */}
                        <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-slate-900/85 p-3 text-xs sm:grid-cols-4">
                          <div>
                            <div className="text-slate-400">Top Speed</div>
                            <div className="font-numeric mt-0.5 font-bold text-white">
                              {tunedTopSpeedKmh} km/h
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Accel</div>
                            <div className="font-numeric mt-0.5 font-bold text-white">
                              {tunedAccelMps2.toFixed(1)} m/s²
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Corner Grip</div>
                            <div className="font-numeric mt-0.5 font-bold text-emerald-300">
                              {tunedGripPct}%
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Magnet / Yield</div>
                            <div className="font-numeric mt-0.5 font-bold text-amber-300">
                              {tunedMagnetMeters.toFixed(1)}m · {Math.round(tuningMods.starYieldMult * 100)}%
                            </div>
                          </div>
                        </div>

                        {/* 3 Trade-Off Sliders */}
                        <div className="space-y-2.5 rounded-xl border border-white/10 bg-slate-900/80 p-3.5">
                          <div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-white">Gear Ratio</span>
                              <span className="font-numeric text-slate-300">
                                {saveState.tuning.gearRatio === 0
                                  ? 'Balanced'
                                  : saveState.tuning.gearRatio < 0
                                    ? `Short (${Math.round(saveState.tuning.gearRatio * 10)})`
                                    : `Tall (+${Math.round(saveState.tuning.gearRatio * 10)})`}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-10}
                              max={10}
                              step={1}
                              aria-label="Gear Ratio tuning"
                              value={Math.round(saveState.tuning.gearRatio * 10)}
                              onChange={(e) => onChangeTuning('gearRatio', Number(e.target.value) / 10)}
                              className="mt-1.5 h-8 w-full cursor-pointer accent-amber-400"
                            />
                            <div className="flex justify-between text-[11px] text-slate-400">
                              <span>Acceleration (+22%)</span>
                              <span>Top Speed (+12%)</span>
                            </div>
                          </div>

                          <div className="border-t border-white/10 pt-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-white">Aero Balance</span>
                              <span className="font-numeric text-slate-300">
                                {saveState.tuning.aero === 0
                                  ? 'Balanced'
                                  : saveState.tuning.aero < 0
                                    ? `High Grip (${Math.round(saveState.tuning.aero * 10)})`
                                    : `Low Drag (+${Math.round(saveState.tuning.aero * 10)})`}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-10}
                              max={10}
                              step={1}
                              aria-label="Aero Balance tuning"
                              value={Math.round(saveState.tuning.aero * 10)}
                              onChange={(e) => onChangeTuning('aero', Number(e.target.value) / 10)}
                              className="mt-1.5 h-8 w-full cursor-pointer accent-amber-400"
                            />
                            <div className="flex justify-between text-[11px] text-slate-400">
                              <span>Corner Grip (+20%)</span>
                              <span>Low Drag (+7% Speed)</span>
                            </div>
                          </div>

                          <div className="border-t border-white/10 pt-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-white">Magnet Focus</span>
                              <span className="font-numeric text-slate-300">
                                {saveState.tuning.magnetFocus === 0
                                  ? 'Balanced'
                                  : saveState.tuning.magnetFocus < 0
                                    ? `Wide (${Math.round(saveState.tuning.magnetFocus * 10)})`
                                    : `Focused (+${Math.round(saveState.tuning.magnetFocus * 10)})`}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-10}
                              max={10}
                              step={1}
                              aria-label="Magnet Focus tuning"
                              value={Math.round(saveState.tuning.magnetFocus * 10)}
                              onChange={(e) => onChangeTuning('magnetFocus', Number(e.target.value) / 10)}
                              className="mt-1.5 h-8 w-full cursor-pointer accent-amber-400"
                            />
                            <div className="flex justify-between text-[11px] text-slate-400">
                              <span>Wide Radius (+30%)</span>
                              <span>Star Yield (+18%)</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={onResetTuning}
                          className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reset Balanced Setup</span>
                        </button>
                      </div>
                    )
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/85 p-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <SkinSwatch skin={previewingSkin ?? equippedSkin} compact />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                              <span className="truncate">
                                {previewingSkin && previewingSkin.id !== equippedSkin.id
                                  ? `Preview: ${previewingSkin.name}`
                                  : `Equipped: ${equippedSkin.name}`}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-slate-400">
                              Active Perk: {equippedSkin.perk.label} · Equipped skin only
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {previewingSkin && previewingSkin.id !== equippedSkin.id && (
                            <button
                              type="button"
                              onClick={() => onPreviewSkin(null)}
                              className="min-h-[44px] rounded-lg bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                            >
                              Reset View
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={onToggleGarageInspect}
                            aria-pressed={garageInspect}
                            className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                              garageInspect
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                            }`}
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>Inspect Angle</span>
                          </button>
                        </div>
                      </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {CAR_SKINS.map((skin) => {
                      const isUnlocked = saveState.unlockedSkins.includes(skin.id);
                      const isEquipped = saveState.equippedSkinId === skin.id;
                      const isPreviewed = (previewSkinId ?? saveState.equippedSkinId) === skin.id;
                      const milestoneMet =
                        skin.currency === 'milestone' ? isSkinMilestoneMet(skin.id, saveState) : true;
                      const canAfford =
                        skin.currency === 'free'
                          ? true
                          : skin.currency === 'stars'
                            ? saveState.stars >= skin.cost
                            : skin.currency === 'data'
                              ? saveState.telemetryData >= skin.cost
                              : skin.currency === 'apex'
                                ? saveState.apexTokens >= skin.cost
                                : milestoneMet;

                      return (
                        <div
                          key={skin.id}
                          className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                            isEquipped
                              ? 'border-amber-400/60 bg-slate-900'
                              : isPreviewed
                                ? 'border-cyan-400/50 bg-slate-900/90'
                                : 'border-white/10 bg-slate-900/70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <button
                              type="button"
                              onClick={() => onPreviewSkin(skin.id)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                              aria-label={`Preview ${skin.name}`}
                            >
                              <SkinSwatch skin={skin} />
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-white">
                                  {skin.name}
                                </div>
                                <div className="mt-0.5 truncate text-[11px] text-slate-400">
                                  {skin.tierLabel} · {skin.perk.label}
                                </div>
                                {skin.milestoneLabel && (
                                  <div className="mt-0.5 truncate text-[11px] text-cyan-300">
                                    {skin.milestoneLabel}
                                  </div>
                                )}
                              </div>
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPreviewSkin(skin.id)}
                              className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                                isPreviewed && !isEquipped
                                  ? 'bg-cyan-400/20 text-cyan-300'
                                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                              }`}
                            >
                              {isPreviewed && !isEquipped ? 'Previewing' : 'Preview'}
                            </button>

                            {isEquipped ? (
                              <span className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-amber-400/15 px-3 text-xs font-semibold text-amber-300">
                                Equipped
                              </span>
                            ) : isUnlocked ? (
                              <button
                                type="button"
                                onClick={() => onEquipSkin(skin.id)}
                                className="min-h-[44px] flex-1 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-white hover:bg-slate-700"
                              >
                                Equip
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => onUnlockSkin(skin.id)}
                                className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                                  canAfford
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-[0.98]'
                                    : 'bg-slate-800 text-slate-400 opacity-75'
                                }`}
                              >
                                {skin.currency === 'milestone' ? (
                                  milestoneMet ? (
                                    <span>Claim Free</span>
                                  ) : (
                                    <>
                                      <Lock className="h-3.5 w-3.5" />
                                      <span>Locked</span>
                                    </>
                                  )
                                ) : skin.currency === 'stars' ? (
                                  <>
                                    <Star className="h-3.5 w-3.5 fill-current" />
                                    <span className="font-numeric">{formatCompactNumber(skin.cost)}</span>
                                  </>
                                ) : skin.currency === 'data' ? (
                                  <>
                                    <Cpu className="h-3.5 w-3.5" />
                                    <span className="font-numeric">{formatCompactNumber(skin.cost)}</span>
                                  </>
                                ) : (
                                  <>
                                    <Award className="h-3.5 w-3.5" />
                                    <span className="font-numeric">{skin.cost} Tokens</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                    </>
                  )}
                </div>
              )}

              {/* Apex Tab: Championship Reset & Permanent Meta Upgrades */}
              {activeTab === 'apex' && (
                <div className="flex flex-col gap-3.5">
                  <div className="rounded-xl border border-amber-400/35 bg-slate-900 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Award className="h-4 w-4 text-amber-400" />
                          <h3 className="text-sm font-bold text-white">Championship Reset</h3>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Resets current run Stars, Data, Chassis, and Track Upgrades in exchange for permanent Apex Tokens.
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-950/80 px-3 py-1.5 text-right">
                        <div className="text-[11px] text-slate-400">Apex Tokens</div>
                        <div className="font-numeric text-sm font-bold text-amber-300">
                          {saveState.apexTokens} · Reset #{saveState.prestigeCount}
                        </div>
                      </div>
                    </div>

                    {/* Eligibility Checklist */}
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-950/60 p-2.5 text-xs">
                      <div>
                        <div className="text-slate-400">Chassis Tier</div>
                        <div
                          className={`font-numeric font-semibold ${
                            saveState.unlockedChassisTier >= championship.req.minChassisTier
                              ? 'text-emerald-400'
                              : 'text-slate-200'
                          }`}
                        >
                          {saveState.unlockedChassisTier} / {championship.req.minChassisTier}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Run Stars</div>
                        <div
                          className={`font-numeric font-semibold ${
                            saveState.currentRunStars >= championship.req.minRunStars
                              ? 'text-emerald-400'
                              : 'text-slate-200'
                          }`}
                        >
                          {formatCompactNumber(saveState.currentRunStars)} /{' '}
                          {formatCompactNumber(championship.req.minRunStars)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Run Distance</div>
                        <div
                          className={`font-numeric font-semibold ${
                            saveState.currentRunDistanceMeters >= championship.req.minRunDistanceMeters
                              ? 'text-emerald-400'
                              : 'text-slate-200'
                          }`}
                        >
                          {formatDistance(saveState.currentRunDistanceMeters)} /{' '}
                          {formatDistance(championship.req.minRunDistanceMeters)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3">
                      {!championship.eligible ? (
                        <div className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-400">
                          <Lock className="h-3.5 w-3.5" />
                          <span>Meet all 3 thresholds to unlock Championship Reset</span>
                        </div>
                      ) : !confirmPrestige ? (
                        <button
                          type="button"
                          onClick={() => setConfirmPrestige(true)}
                          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                        >
                          <Award className="h-4 w-4" />
                          <span>Claim +{championship.tokens} Apex Tokens & Reset Run</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmPrestige(false)}
                            className="min-h-[44px] flex-1 rounded-lg bg-slate-800 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmPrestige(false);
                              onChampionshipReset();
                            }}
                            className="min-h-[44px] flex-1 rounded-lg bg-emerald-400 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                          >
                            Confirm Reset (+{championship.tokens})
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Permanent Apex Upgrades */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {APEX_UPGRADE_DEFINITIONS.map((def) => {
                      const level = saveState.apexUpgrades[def.key];
                      const isMaxed = level >= def.maxLevel;
                      const cost = isMaxed ? 0 : def.costs[level] ?? 999;
                      const canBuy = !isMaxed && saveState.apexTokens >= cost;

                      return (
                        <div
                          key={def.key}
                          className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-slate-900/80 p-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-sm font-semibold text-white">{def.title}</h4>
                              <span className="font-numeric text-xs text-slate-400">
                                Lv {level}/{def.maxLevel}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-400">{def.subtitle}</p>
                            <div className="mt-2 flex items-center gap-1.5 text-xs">
                              <span className="font-numeric font-semibold text-slate-100">
                                {def.formatStat(level)}
                              </span>
                              {!isMaxed && (
                                <>
                                  <span className="text-slate-500">→</span>
                                  <span className="font-numeric font-semibold text-emerald-400">
                                    {def.formatNextStat(level)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onBuyApexUpgrade(def.key)}
                            className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                              isMaxed
                                ? 'bg-slate-800 text-slate-500'
                                : canBuy
                                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                  : 'bg-slate-800 text-slate-400 opacity-75'
                            }`}
                          >
                            {isMaxed ? (
                              <span>Maxed</span>
                            ) : (
                              <>
                                <Award className="h-3.5 w-3.5" />
                                <span className="font-numeric">{cost} Tokens</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Bottom Control Row */}
        <div className="flex w-full items-end justify-between">
          {saveState.showTouchHints && !drawerOpen ? (
            <button
              type="button"
              aria-label="Steer left"
              onPointerDown={() => onSteerButton(-1)}
              onPointerUp={() => onSteerButton(0)}
              onPointerLeave={() => onSteerButton(0)}
              onPointerCancel={() => onSteerButton(0)}
              className={`pointer-events-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/14 transition-colors sm:h-14 sm:w-14 ${
                telemetry.steeringInput < -0.2
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-950/75 text-slate-200 hover:bg-slate-900'
              }`}
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          ) : (
            <div className="w-12" />
          )}

          <button
            type="button"
            onClick={onToggleDrawer}
            className="pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-xl border border-white/14 bg-slate-950/88 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-slate-900 active:scale-[0.98]"
          >
            <Wrench className="h-4 w-4 text-amber-400" />
            <span>Upgrades</span>
            {affordableCount > 0 && !drawerOpen && (
              <span className="font-numeric rounded-md bg-amber-400 px-1.5 py-0.5 text-xs font-bold text-slate-950">
                {affordableCount}
              </span>
            )}
            {drawerOpen ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronUp className="h-4 w-4 text-slate-400" />}
          </button>

          {saveState.showTouchHints && !drawerOpen ? (
            <button
              type="button"
              aria-label="Steer right"
              onPointerDown={() => onSteerButton(1)}
              onPointerUp={() => onSteerButton(0)}
              onPointerLeave={() => onSteerButton(0)}
              onPointerCancel={() => onSteerButton(0)}
              className={`pointer-events-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/14 transition-colors sm:h-14 sm:w-14 ${
                telemetry.steeringInput > 0.2
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-950/75 text-slate-200 hover:bg-slate-900'
              }`}
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          ) : (
            <div className="w-12" />
          )}
        </div>
      </div>

      {/* Offline Progress Summary Modal */}
      {offlineReport && (
        <div className="safe-modal-insets pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/78">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/35 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-bold text-white">Welcome Back</h2>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Your car cruised for{' '}
              <span className="font-numeric font-semibold text-white">
                {formatDuration(offlineReport.cappedSec)}
              </span>{' '}
              at 25% offline efficiency
              {offlineReport.elapsedSec > offlineReport.cappedSec ? ' (2h cap reached).' : '.'}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs">
              <div>
                <div className="text-slate-400">Stars Earned</div>
                <div className="font-numeric mt-0.5 flex items-center gap-1 text-sm font-bold text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  +{formatCompactNumber(offlineReport.starsEarned)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Distance Covered</div>
                <div className="font-numeric mt-0.5 text-sm font-bold text-slate-100">
                  +{formatDistance(offlineReport.distanceMeters)}
                </div>
              </div>
              {offlineReport.dataEarned > 0 && (
                <div className="col-span-2 border-t border-white/10 pt-2">
                  <div className="text-slate-400">Telemetry Data</div>
                  <div className="font-numeric mt-0.5 flex items-center gap-1 text-sm font-bold text-cyan-300">
                    <Cpu className="h-3.5 w-3.5" />
                    +{formatCompactNumber(offlineReport.dataEarned)}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClaimOffline}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 active:scale-[0.98]"
            >
              Claim Earnings
            </button>
          </div>
        </div>
      )}

      {/* Run Statistics & Milestones Modal */}
      {statsOpen && (
        <div className="safe-modal-insets pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-slate-950/75">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/14 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-amber-400" />
                <h2 className="text-base font-bold text-white">Stats & Milestones</h2>
              </div>
              <button
                type="button"
                onClick={() => setStatsOpen(false)}
                aria-label="Close stats"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scroll-drawer flex-1 overflow-y-auto p-5">
              {/* 5-Hour Completion Goal Bar */}
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">5-Hour Horizon Goal (1x Drive)</span>
                  <span className="font-numeric font-bold text-amber-300">
                    {formatDuration(saveState.totalPlaytimeSec)} / 5h 00m ({fiveHourPct.toFixed(1)}%)
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${fiveHourPct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{activeChassisSpec.name}</span>
                  <span>{activeRoadSpec.name}</span>
                </div>
              </div>

              {/* Run & Lifetime Numbers Grid */}
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-slate-400">Playtime (1x)</div>
                  <div className="font-numeric mt-0.5 font-semibold text-white">
                    {formatDuration(saveState.totalPlaytimeSec)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Total Distance</div>
                  <div className="font-numeric mt-0.5 font-semibold text-white">
                    {formatDistance(saveState.totalDistanceMeters)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Peak Speed</div>
                  <div className="font-numeric mt-0.5 font-semibold text-white">
                    {saveState.bestSpeedKmh} km/h
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Lifetime Stars</div>
                  <div className="font-numeric mt-0.5 font-semibold text-amber-300">
                    {formatCompactNumber(saveState.totalStarsEarned)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Contracts Done</div>
                  <div className="font-numeric mt-0.5 font-semibold text-emerald-300">
                    {saveState.contractsCompleted}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Best 30s Split</div>
                  <div className="font-numeric mt-0.5 font-semibold text-cyan-300">
                    {saveState.bestSplitTotalMeters > 0
                      ? formatDistance(saveState.bestSplitTotalMeters)
                      : '30s Sector...'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Apex Tokens</div>
                  <div className="font-numeric mt-0.5 font-semibold text-amber-300">
                    {saveState.apexTokens} ({saveState.totalApexTokensEarned} total)
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Prestige Resets</div>
                  <div className="font-numeric mt-0.5 font-semibold text-cyan-300">
                    {saveState.prestigeCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Current Biome</div>
                  <div className="mt-0.5 truncate font-semibold text-slate-200">
                    {telemetry.biomeName}
                  </div>
                </div>
              </div>

              {/* Milestone Badges */}
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <h3 className="font-semibold text-slate-200">Career Milestones</h3>
                  <span className="font-numeric text-slate-400">
                    {unlockedMilestonesCount} / {MILESTONE_DEFINITIONS.length} Unlocked
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {MILESTONE_DEFINITIONS.map((m) => {
                    const unlocked = m.isUnlocked(saveState);
                    return (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                          unlocked
                            ? 'border-emerald-400/40 bg-emerald-500/10'
                            : 'border-white/10 bg-slate-950/50 opacity-75'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">{m.title}</div>
                          <div className="truncate text-[11px] text-slate-400">{m.targetLabel}</div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${
                            unlocked ? 'bg-emerald-400/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {unlocked ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Done
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              Locked
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settings, Graphics Quality, Save Backup & Reset Modal */}
      {settingsOpen && (
        <div className="safe-modal-insets pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-slate-950/75">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/14 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h2 className="text-base font-bold text-white">Settings</h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scroll-drawer flex-1 space-y-3 overflow-y-auto p-5">
              {/* Graphics Quality */}
              <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-200">Graphics Quality</span>
                  <span className="text-[11px] text-slate-400">
                    {saveState.graphicsQuality === 'high'
                      ? '2.0x DPR · Full FX'
                      : saveState.graphicsQuality === 'balanced'
                        ? '1.5x DPR · 60 FPS'
                        : '1.0x DPR · No Shadows'}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-800 p-1 text-xs font-semibold">
                  {(
                    [
                      { id: 'high', label: 'High' },
                      { id: 'balanced', label: 'Balanced' },
                      { id: 'battery', label: 'Battery' },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onChangeGraphicsQuality(q.id)}
                      className={`min-h-[44px] rounded-md px-2 transition-colors ${
                        saveState.graphicsQuality === q.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2">
                <span className="text-sm font-medium text-slate-200">Sound Effects</span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`min-h-[44px] rounded-lg px-4 text-xs font-semibold ${
                    saveState.muted ? 'bg-slate-800 text-slate-400' : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {saveState.muted ? 'Muted' : 'Enabled'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2">
                <span className="text-sm font-medium text-slate-200">Steering</span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-800 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => onChangeSensitivity('normal')}
                    className={`min-h-[44px] rounded-md px-3 ${
                      saveState.sensitivity === 'normal' ? 'bg-slate-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    Normal
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSensitivity('sharp')}
                    className={`min-h-[44px] rounded-md px-3 ${
                      saveState.sensitivity === 'sharp' ? 'bg-slate-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    Sharp
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2">
                <span className="text-sm font-medium text-slate-200">Steer Buttons</span>
                <button
                  type="button"
                  onClick={onToggleTouchHints}
                  className={`min-h-[44px] rounded-lg px-4 text-xs font-semibold ${
                    saveState.showTouchHints ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {saveState.showTouchHints ? 'Visible' : 'Hidden'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2">
                <span className="text-sm font-medium text-slate-200">Compact HUD</span>
                <button
                  type="button"
                  onClick={onToggleCompactHud}
                  className={`min-h-[44px] rounded-lg px-4 text-xs font-semibold ${
                    saveState.compactHud ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {saveState.compactHud ? 'On' : 'Off'}
                </button>
              </div>

              {/* Save Backup (Export / Import) */}
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5">
                <div className="text-xs font-semibold text-slate-200">Save Backup (Offline)</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportClick}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{exportCopied ? 'Copied' : 'Export Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportOpen((v) => !v);
                      setImportStatus('idle');
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Save</span>
                  </button>
                </div>

                {hasBackupSlot && (
                  <button
                    type="button"
                    onClick={() => {
                      const ok = onRestoreBackupSlot();
                      setBackupRestoreStatus(ok ? 'ok' : 'error');
                    }}
                    className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Restore Previous Auto-Backup Slot</span>
                  </button>
                )}

                {backupRestoreStatus === 'ok' && (
                  <p className="mt-1.5 text-[11px] font-medium text-emerald-400">
                    Previous save slot restored.
                  </p>
                )}
                {backupRestoreStatus === 'error' && (
                  <p className="mt-1.5 text-[11px] font-medium text-rose-400">
                    No valid backup slot found.
                  </p>
                )}

                {exportCode && (
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Backup String</span>
                      <span className="flex items-center gap-1 text-emerald-400">
                        <Copy className="h-3 w-3" />
                        {exportCopied ? 'Copied to clipboard' : 'Select & copy'}
                      </span>
                    </div>
                    <textarea
                      readOnly
                      value={exportCode}
                      onFocus={(e) => e.currentTarget.select()}
                      rows={2}
                      className="font-numeric mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-2 text-[11px] text-slate-300"
                    />
                  </div>
                )}

                {importOpen && (
                  <div className="mt-2.5 space-y-2">
                    <textarea
                      value={importText}
                      onChange={(e) => {
                        setImportText(e.target.value);
                        setImportStatus('idle');
                      }}
                      placeholder="Paste HD2:... save string"
                      rows={2}
                      className="font-numeric w-full rounded-lg border border-white/12 bg-slate-950 p-2 text-[11px] text-slate-100 placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleImportSubmit}
                      className="min-h-[44px] w-full rounded-lg bg-cyan-400 text-xs font-bold text-slate-950 hover:bg-cyan-300"
                    >
                      Restore Save
                    </button>
                    {importStatus === 'ok' && (
                      <p className="text-[11px] font-medium text-emerald-400">Save restored successfully.</p>
                    )}
                    {importStatus === 'error' && (
                      <p className="text-[11px] font-medium text-rose-400">Invalid backup string.</p>
                    )}
                  </div>
                )}
              </div>

              <p className="text-center text-[11px] text-slate-400">
                Steer with A/D, Arrow keys, or touch left/right screen halves. 100% offline auto-save.
              </p>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[44px] w-full rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  Reset Save Data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] flex-1 rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetSave();
                      setConfirmReset(false);
                      setSettingsOpen(false);
                    }}
                    className="min-h-[44px] flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    Confirm Reset
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
