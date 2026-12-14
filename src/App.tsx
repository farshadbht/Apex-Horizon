import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { HudOverlay } from './components/HudOverlay';
import { HorizonEngine } from './game/HorizonEngine';
import {
  APEX_UPGRADE_DEFINITIONS,
  ApexUpgradeKey,
  BIOME_DEFINITIONS,
  BonusEvent,
  CAR_SKINS,
  CHASSIS_SPECS,
  CarSkinId,
  GraphicsQuality,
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
  clearSaveState,
  computeChampionshipRewardTokens,
  computeOfflineProgress,
  createDefaultSaveState,
  formatCompactNumber,
  generateMicroContract,
  getBiomeBlendForDistance,
  getEquippedSkinSpec,
  getMultiBuyInfo,
  getRefinerBatch,
  getTelemetryYieldMultiplier,
  hasBackupSaveSlot,
  importSaveString,
  isSkinMilestoneMet,
  loadSaveState,
  persistSaveState,
  restoreBackupSaveSlot,
} from './types/game';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HorizonEngine | null>(null);

  const [initialBoot] = useState(() => {
    const loaded = loadSaveState();
    const report = computeOfflineProgress(loaded, Date.now());
    return { loaded, report };
  });

  const [saveState, setSaveState] = useState<SaveState>(() => {
    soundEngine.setMuted(initialBoot.loaded.muted);
    return initialBoot.loaded;
  });
  const saveStateRef = useRef<SaveState>(saveState);

  const [offlineReport, setOfflineReport] = useState<OfflineProgressReport | null>(
    () => initialBoot.report
  );

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(() => {
    const initialBiome = getBiomeBlendForDistance(saveState.currentRunDistanceMeters).displayBiome;
    return {
      speedKmh: 30,
      topSpeedKmh: 105,
      distanceMeters: saveState.totalDistanceMeters,
      currentRunDistanceMeters: saveState.currentRunDistanceMeters,
      sessionDistanceMeters: 0,
      biomeId: initialBiome.id,
      biomeName: initialBiome.name,
      onShoulder: false,
      airborne: false,
      slipstreamActive: false,
      streakMultiplier: 1.0,
      streakMaxMultiplier: 2.5,
      activeEvent: null,
      cleanCurveStreakSec: 0,
      curveFactor: 0,
      steeringInput: 0,
    };
  });

  const [bonusEvent, setBonusEvent] = useState<BonusEvent | null>(null);
  const bonusTimeoutRef = useRef<number>(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<UpgradeTab>('vehicle');
  const [buyMode, setBuyMode] = useState<1 | 'max'>(1);
  const [previewSkinId, setPreviewSkinId] = useState<CarSkinId | null>(null);
  const [garageInspect, setGarageInspect] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [starFlashKey, setStarFlashKey] = useState(0);
  const [dataFlashKey, setDataFlashKey] = useState(0);

  const applyStateUpdate = useCallback((updater: (prev: SaveState) => SaveState, persistNow = false) => {
    setSaveState((prev) => {
      const next = updater(prev);
      saveStateRef.current = next;
      engineRef.current?.updateSaveState(next);
      if (persistNow) {
        persistSaveState(next);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new HorizonEngine(canvas, saveStateRef.current, {
      onTelemetry: (snapshot) => {
        setTelemetry(snapshot);
        if (snapshot.speedKmh > saveStateRef.current.bestSpeedKmh) {
          saveStateRef.current = {
            ...saveStateRef.current,
            bestSpeedKmh: snapshot.speedKmh,
          };
        }
        if (snapshot.streakMultiplier > saveStateRef.current.bestStreakMultiplier) {
          const crossedMilestone =
            snapshot.streakMultiplier >= 2.5 && saveStateRef.current.bestStreakMultiplier < 2.5;
          saveStateRef.current = {
            ...saveStateRef.current,
            bestStreakMultiplier: snapshot.streakMultiplier,
          };
          if (crossedMilestone) {
            setSaveState((prev) => ({
              ...prev,
              bestStreakMultiplier: Math.max(prev.bestStreakMultiplier, snapshot.streakMultiplier),
            }));
          }
        }
      },
      onStarCollected: (amount) => {
        setStarFlashKey((k) => k + 1);
        applyStateUpdate((prev) => ({
          ...prev,
          stars: prev.stars + amount,
          currentRunStars: prev.currentRunStars + amount,
          totalStarsEarned: prev.totalStarsEarned + amount,
        }));
      },
      onDataCollected: (amount) => {
        setDataFlashKey((k) => k + 1);
        applyStateUpdate((prev) => ({
          ...prev,
          telemetryData: prev.telemetryData + amount,
          totalDataEarned: prev.totalDataEarned + amount,
        }));
      },
      onDistanceDrip: (starsEarned, deltaMeters, deltaSec) => {
        applyStateUpdate((prev) => ({
          ...prev,
          stars: prev.stars + starsEarned,
          currentRunStars: prev.currentRunStars + starsEarned,
          totalStarsEarned: prev.totalStarsEarned + starsEarned,
          currentRunDistanceMeters: prev.currentRunDistanceMeters + deltaMeters,
          totalDistanceMeters: prev.totalDistanceMeters + deltaMeters,
          totalPlaytimeSec: prev.totalPlaytimeSec + deltaSec,
        }));
      },
      onContractBatch: (deltas) => {
        let completedStarReward = 0;
        let completedDataReward = 0;
        let completedLabel: string | null = null;

        applyStateUpdate((prev) => {
          let changed = false;
          let starGain = 0;
          let dataGain = 0;
          let completedNow = 0;

          const updated = prev.contracts.map((c) => {
            const delta = deltas[c.kind] ?? 0;
            if (delta <= 0) return c;
            changed = true;
            const nextProgress = Math.min(c.target, c.progress + delta);
            return { ...c, progress: nextProgress };
          });

          if (!changed) return prev;

          const activeKinds = updated.map((c) => c.kind);
          const nextContracts = updated.map((c, idx) => {
            if (c.progress < c.target) return c;
            completedNow++;
            if (c.rewardCurrency === 'data') {
              dataGain += c.rewardAmount;
            } else {
              starGain += c.rewardAmount;
            }
            const usedKinds = activeKinds.filter((_, i) => i !== idx);
            const replacement = generateMicroContract(
              prev,
              usedKinds,
              prev.contractsCompleted + completedNow + idx + 1
            );
            activeKinds[idx] = replacement.kind;
            return replacement;
          });

          completedStarReward = starGain;
          completedDataReward = dataGain;
          if (completedNow > 0) {
            completedLabel =
              dataGain > 0 && starGain > 0
                ? `Contracts: +${formatCompactNumber(starGain)} ★ · +${formatCompactNumber(dataGain)} Data`
                : dataGain > 0
                  ? `Contract: +${formatCompactNumber(dataGain)} Data`
                  : `Contract: +${formatCompactNumber(starGain)} ★`;
          }

          return {
            ...prev,
            stars: prev.stars + starGain,
            currentRunStars: prev.currentRunStars + starGain,
            totalStarsEarned: prev.totalStarsEarned + starGain,
            telemetryData: prev.telemetryData + dataGain,
            totalDataEarned: prev.totalDataEarned + dataGain,
            contracts: nextContracts,
            contractsCompleted: prev.contractsCompleted + completedNow,
          };
        }, completedStarReward > 0 || completedDataReward > 0);

        if (completedStarReward > 0) setStarFlashKey((k) => k + 1);
        if (completedDataReward > 0) setDataFlashKey((k) => k + 1);
        if (completedLabel) {
          soundEngine.playGatePass();
          setBonusEvent({
            id: Date.now(),
            label: completedLabel,
            tone: completedDataReward > 0 ? 'data' : 'star',
          });
          window.clearTimeout(bonusTimeoutRef.current);
          bonusTimeoutRef.current = window.setTimeout(() => {
            setBonusEvent(null);
          }, 1800);
        }
      },
      onBestSplitRecorded: (samples, totalMeters) => {
        applyStateUpdate((prev) => ({
          ...prev,
          bestSplitDistances: samples,
          bestSplitTotalMeters: totalMeters,
        }), true);
      },
      onBonusEvent: (event) => {
        setBonusEvent(event);
        window.clearTimeout(bonusTimeoutRef.current);
        bonusTimeoutRef.current = window.setTimeout(() => {
          setBonusEvent(null);
        }, 1600);
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });

    engineRef.current = engine;

    const autoSaveId = window.setInterval(() => {
      persistSaveState(saveStateRef.current);
    }, 3000);

    const handleBeforeUnload = () => {
      persistSaveState(saveStateRef.current);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        engine.pauseSimulation();
        const stamped: SaveState = {
          ...saveStateRef.current,
          lastActiveAt: Date.now(),
        };
        saveStateRef.current = stamped;
        persistSaveState(stamped);
      } else {
        engine.resumeSimulation();
        const report = computeOfflineProgress(saveStateRef.current, Date.now());
        if (report) {
          setOfflineReport(report);
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(autoSaveId);
      window.clearTimeout(bonusTimeoutRef.current);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      persistSaveState(saveStateRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [applyStateUpdate]);

  useEffect(() => {
    const inGarage = drawerOpen && activeTab === 'garage';
    engineRef.current?.setSkinPreview(inGarage ? previewSkinId : null);
    engineRef.current?.setGarageInspect(inGarage && garageInspect);
  }, [drawerOpen, activeTab, previewSkinId, garageInspect]);

  const handleClaimOfflineProgress = useCallback(() => {
    if (!offlineReport) return;
    soundEngine.unlock();
    soundEngine.playGatePass();
    const report = offlineReport;
    setOfflineReport(null);
    applyStateUpdate(
      (prev) => ({
        ...prev,
        stars: prev.stars + report.starsEarned,
        currentRunStars: prev.currentRunStars + report.starsEarned,
        totalStarsEarned: prev.totalStarsEarned + report.starsEarned,
        telemetryData: prev.telemetryData + report.dataEarned,
        totalDataEarned: prev.totalDataEarned + report.dataEarned,
        currentRunDistanceMeters: prev.currentRunDistanceMeters + report.distanceMeters,
        totalDistanceMeters: prev.totalDistanceMeters + report.distanceMeters,
        lastActiveAt: Date.now(),
      }),
      true
    );
  }, [applyStateUpdate, offlineReport]);

  const handleBuyUpgrade = useCallback(
    (key: RepeatableUpgradeKey) => {
      const def = UPGRADE_DEFINITIONS.find((d) => d.key === key);
      if (!def) return;
      soundEngine.unlock();

      applyStateUpdate((prev) => {
        if (def.requiresTelemetryUnlock && !prev.telemetryUnlocked) return prev;
        const currentLevel = prev.upgrades[key];
        const info = getMultiBuyInfo(def, currentLevel, prev.stars, buyMode, prev.apexUpgrades.costScaling);
        if (info.levelsToBuy <= 0 || prev.stars < info.totalCost) return prev;

        soundEngine.playUpgradePurchase();
        return {
          ...prev,
          stars: prev.stars - info.totalCost,
          upgrades: {
            ...prev.upgrades,
            [key]: currentLevel + info.levelsToBuy,
          },
        };
      }, true);
    },
    [applyStateUpdate, buyMode]
  );

  const handleBuyApexUpgrade = useCallback(
    (key: ApexUpgradeKey) => {
      const def = APEX_UPGRADE_DEFINITIONS.find((d) => d.key === key);
      if (!def) return;
      soundEngine.unlock();

      applyStateUpdate((prev) => {
        const level = prev.apexUpgrades[key];
        if (level >= def.maxLevel) return prev;
        const cost = def.costs[level] ?? 999;
        if (prev.apexTokens < cost) return prev;

        soundEngine.playUpgradePurchase();
        const nextApex = {
          ...prev.apexUpgrades,
          [key]: level + 1,
        };

        const minChassis = 1 + nextApex.startingTier;
        const minRoad = 1 + Math.min(2, nextApex.startingTier);

        return {
          ...prev,
          apexTokens: prev.apexTokens - cost,
          apexUpgrades: nextApex,
          unlockedChassisTier: Math.max(prev.unlockedChassisTier, minChassis),
          roadTier: Math.max(prev.roadTier, minRoad),
          telemetryUnlocked: prev.telemetryUnlocked || minChassis >= 2 || minRoad >= 2,
        };
      }, true);
    },
    [applyStateUpdate]
  );

  const handleChampionshipReset = useCallback(() => {
    soundEngine.unlock();
    const freshDefaults = createDefaultSaveState();

    applyStateUpdate((prev) => {
      const reward = computeChampionshipRewardTokens(
        prev.currentRunStars,
        prev.currentRunDistanceMeters,
        prev.unlockedChassisTier,
        prev.prestigeCount
      );
      if (!reward.eligible) return prev;

      const startChassis = Math.min(CHASSIS_SPECS.length, 1 + prev.apexUpgrades.startingTier);
      const startRoad = Math.min(ROAD_TIERS.length, 1 + Math.min(2, prev.apexUpgrades.startingTier));

      soundEngine.playGatePass();
      return {
        ...freshDefaults,
        totalStarsEarned: prev.totalStarsEarned,
        totalDataEarned: prev.totalDataEarned,
        totalDistanceMeters: prev.totalDistanceMeters,
        totalPlaytimeSec: prev.totalPlaytimeSec,
        bestSpeedKmh: prev.bestSpeedKmh,
        apexTokens: prev.apexTokens + reward.tokens,
        totalApexTokensEarned: prev.totalApexTokensEarned + reward.tokens,
        prestigeCount: prev.prestigeCount + 1,
        apexUpgrades: prev.apexUpgrades,
        unlockedChassisTier: startChassis,
        activeChassisTier: startChassis,
        roadTier: startRoad,
        telemetryUnlocked: startChassis >= 2 || startRoad >= 2,
        muted: prev.muted,
        sensitivity: prev.sensitivity,
        graphicsQuality: prev.graphicsQuality,
        compactHud: prev.compactHud,
        showTouchHints: prev.showTouchHints,
        paintId: prev.paintId,
        unlockedSkins: prev.unlockedSkins,
        equippedSkinId: prev.equippedSkinId,
        bestStreakMultiplier: prev.bestStreakMultiplier,
        contractsCompleted: prev.contractsCompleted,
        bestSplitDistances: [],
        bestSplitTotalMeters: 0,
      };
    }, true);

    engineRef.current?.resetRunPosition();
  }, [applyStateUpdate]);

  const handleUnlockChassis = useCallback(
    (tier: number) => {
      const spec = CHASSIS_SPECS.find((c) => c.tier === tier);
      if (!spec) return;
      soundEngine.unlock();

      applyStateUpdate((prev) => {
        if (tier !== prev.unlockedChassisTier + 1) return prev;
        if (prev.stars < spec.starCost || prev.telemetryData < spec.dataCost) return prev;

        soundEngine.playUpgradePurchase();
        return {
          ...prev,
          stars: prev.stars - spec.starCost,
          telemetryData: prev.telemetryData - spec.dataCost,
          unlockedChassisTier: tier,
          activeChassisTier: tier,
          telemetryUnlocked: prev.telemetryUnlocked || tier >= 2,
        };
      }, true);
    },
    [applyStateUpdate]
  );

  const handleEquipChassis = useCallback(
    (tier: number) => {
      soundEngine.unlock();
      soundEngine.playUiTick();
      applyStateUpdate((prev) => {
        if (tier < 1 || tier > prev.unlockedChassisTier) return prev;
        return { ...prev, activeChassisTier: tier };
      }, true);
    },
    [applyStateUpdate]
  );

  const handleUnlockRoadTier = useCallback(
    (tier: number) => {
      const spec = ROAD_TIERS.find((r) => r.tier === tier);
      if (!spec) return;
      soundEngine.unlock();

      applyStateUpdate((prev) => {
        if (tier !== prev.roadTier + 1) return prev;
        if (prev.stars < spec.starCost || prev.telemetryData < spec.dataCost) return prev;

        soundEngine.playUpgradePurchase();
        return {
          ...prev,
          stars: prev.stars - spec.starCost,
          telemetryData: prev.telemetryData - spec.dataCost,
          roadTier: tier,
          telemetryUnlocked: prev.telemetryUnlocked || tier >= 2,
        };
      }, true);
    },
    [applyStateUpdate]
  );

  const handleUnlockTrackRule = useCallback(
    (key: TrackRuleKey) => {
      const def = TRACK_RULE_DEFINITIONS.find((r) => r.key === key);
      if (!def) return;
      soundEngine.unlock();

      applyStateUpdate((prev) => {
        if (prev.trackRulesUnlocked[key]) return prev;
        if (prev.stars < def.starCost || prev.telemetryData < def.dataCost) return prev;

        soundEngine.playUpgradePurchase();
        return {
          ...prev,
          stars: prev.stars - def.starCost,
          telemetryData: prev.telemetryData - def.dataCost,
          trackRulesUnlocked: {
            ...prev.trackRulesUnlocked,
            [key]: true,
          },
          trackRulesEnabled: {
            ...prev.trackRulesEnabled,
            [key]: true,
          },
        };
      }, true);
    },
    [applyStateUpdate]
  );

  const handleToggleTrackRule = useCallback(
    (key: TrackRuleKey) => {
      soundEngine.unlock();
      soundEngine.playUiTick();
      applyStateUpdate((prev) => {
        if (!prev.trackRulesUnlocked[key]) return prev;
        return {
          ...prev,
          trackRulesEnabled: {
            ...prev.trackRulesEnabled,
            [key]: !prev.trackRulesEnabled[key],
          },
        };
      }, true);
    },
    [applyStateUpdate]
  );

  const handleRefineStars = useCallback(() => {
    soundEngine.unlock();
    const now = Date.now();

    applyStateUpdate((prev) => {
      if (!prev.telemetryUnlocked) return prev;
      if (now < prev.refinerCooldownEndsAt) return prev;

      const batch = getRefinerBatch(prev.upgrades.refinerSpeed);
      if (prev.stars < batch.starInput) return prev;
      const skinTelemetryMult = 1 + (getEquippedSkinSpec(prev.equippedSkinId).perk.telemetryPct ?? 0);
      const yielded = Math.round(
        batch.dataYield * getTelemetryYieldMultiplier(prev.apexUpgrades.telemetryYield) * skinTelemetryMult
      );

      soundEngine.playGatePass();
      setDataFlashKey((k) => k + 1);
      return {
        ...prev,
        stars: prev.stars - batch.starInput,
        telemetryData: prev.telemetryData + yielded,
        totalDataEarned: prev.totalDataEarned + yielded,
        refinerCooldownEndsAt: now + batch.cooldownSec * 1000,
      };
    }, true);
  }, [applyStateUpdate]);

  const handleToggleMute = useCallback(() => {
    applyStateUpdate((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) {
        soundEngine.unlock();
        soundEngine.playUiTick();
      }
      return { ...prev, muted: nextMuted };
    }, true);
  }, [applyStateUpdate]);

  const handleChangeSensitivity = useCallback(
    (sensitivity: SteeringSensitivity) => {
      soundEngine.unlock();
      soundEngine.playUiTick();
      applyStateUpdate((prev) => ({ ...prev, sensitivity }), true);
    },
    [applyStateUpdate]
  );

  const handleChangeGraphicsQuality = useCallback(
    (graphicsQuality: GraphicsQuality) => {
      soundEngine.unlock();
      soundEngine.playUiTick();
      applyStateUpdate((prev) => ({ ...prev, graphicsQuality }), true);
    },
    [applyStateUpdate]
  );

  const handleToggleCompactHud = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiTick();
    applyStateUpdate((prev) => ({ ...prev, compactHud: !prev.compactHud }), true);
  }, [applyStateUpdate]);

  const handleToggleTouchHints = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiTick();
    applyStateUpdate((prev) => ({ ...prev, showTouchHints: !prev.showTouchHints }), true);
  }, [applyStateUpdate]);

  const handlePreviewSkin = useCallback((skinId: CarSkinId | null) => {
    soundEngine.unlock();
    soundEngine.playUiTick();
    setPreviewSkinId(skinId);
  }, []);

  const handleToggleGarageInspect = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiTick();
    setGarageInspect((v) => !v);
  }, []);

  const handleUnlockSkin = useCallback(
    (skinId: CarSkinId) => {
      const skin = CAR_SKINS.find((s) => s.id === skinId);
      if (!skin) return;
      soundEngine.unlock();

      applyStateUpdate((prev) => {
        if (prev.unlockedSkins.includes(skinId)) {
          return { ...prev, equippedSkinId: skinId };
        }
        if (skin.currency === 'stars' && prev.stars < skin.cost) return prev;
        if (skin.currency === 'data' && prev.telemetryData < skin.cost) return prev;
        if (skin.currency === 'apex' && prev.apexTokens < skin.cost) return prev;
        if (skin.currency === 'milestone' && !isSkinMilestoneMet(skinId, prev)) return prev;

        soundEngine.playUpgradePurchase();
        return {
          ...prev,
          stars: skin.currency === 'stars' ? prev.stars - skin.cost : prev.stars,
          telemetryData: skin.currency === 'data' ? prev.telemetryData - skin.cost : prev.telemetryData,
          apexTokens: skin.currency === 'apex' ? prev.apexTokens - skin.cost : prev.apexTokens,
          unlockedSkins: [...prev.unlockedSkins, skinId],
          equippedSkinId: skinId,
        };
      }, true);
      setPreviewSkinId(skinId);
    },
    [applyStateUpdate]
  );

  const handleEquipSkin = useCallback(
    (skinId: CarSkinId) => {
      soundEngine.unlock();
      soundEngine.playUiTick();
      applyStateUpdate((prev) => {
        if (!prev.unlockedSkins.includes(skinId)) return prev;
        return { ...prev, equippedSkinId: skinId };
      }, true);
      setPreviewSkinId(skinId);
    },
    [applyStateUpdate]
  );

  const handleChangeTuning = useCallback(
    (key: keyof VehicleTuning, value: number) => {
      soundEngine.unlock();
      const clamped = Math.round(Math.max(-1, Math.min(1, value)) * 10) / 10;
      applyStateUpdate(
        (prev) => ({
          ...prev,
          tuning: {
            ...prev.tuning,
            [key]: clamped,
          },
        }),
        true
      );
    },
    [applyStateUpdate]
  );

  const handleResetTuning = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiTick();
    applyStateUpdate(
      (prev) => ({
        ...prev,
        tuning: {
          gearRatio: 0,
          aero: 0,
          magnetFocus: 0,
        },
      }),
      true
    );
  }, [applyStateUpdate]);

  const handleImportSave = useCallback((encoded: string): boolean => {
    const parsed = importSaveString(encoded);
    if (!parsed) return false;
    soundEngine.unlock();
    soundEngine.setMuted(parsed.muted);
    soundEngine.playGatePass();
    saveStateRef.current = parsed;
    setSaveState(parsed);
    setOfflineReport(null);
    setBonusEvent(null);
    engineRef.current?.updateSaveState(parsed);
    engineRef.current?.resetRunPosition();
    persistSaveState(parsed);
    return true;
  }, []);

  const handleRestoreBackupSlot = useCallback((): boolean => {
    const backup = restoreBackupSaveSlot();
    if (!backup) return false;
    soundEngine.unlock();
    soundEngine.setMuted(backup.muted);
    soundEngine.playGatePass();
    saveStateRef.current = backup;
    setSaveState(backup);
    setOfflineReport(null);
    setBonusEvent(null);
    engineRef.current?.updateSaveState(backup);
    engineRef.current?.resetRunPosition();
    persistSaveState(backup);
    return true;
  }, []);

  const handleResetSave = useCallback(() => {
    clearSaveState();
    const fresh = createDefaultSaveState();
    soundEngine.setMuted(fresh.muted);
    saveStateRef.current = fresh;
    setSaveState(fresh);
    setOfflineReport(null);
    setBonusEvent(null);
    engineRef.current?.updateSaveState(fresh);
    engineRef.current?.resetRunPosition();
    setTelemetry({
      speedKmh: 30,
      topSpeedKmh: 105,
      distanceMeters: 0,
      currentRunDistanceMeters: 0,
      sessionDistanceMeters: 0,
      biomeId: BIOME_DEFINITIONS[0].id,
      biomeName: BIOME_DEFINITIONS[0].name,
      onShoulder: false,
      airborne: false,
      slipstreamActive: false,
      streakMultiplier: 1.0,
      streakMaxMultiplier: 2.5,
      activeEvent: null,
      cleanCurveStreakSec: 0,
      curveFactor: 0,
      steeringInput: 0,
    });
    persistSaveState(fresh);
  }, []);

  const handleSteerButton = useCallback((dir: number) => {
    soundEngine.unlock();
    engineRef.current?.setButtonSteer(dir);
  }, []);

  return (
    <main className="relative h-full w-full touch-none overflow-hidden bg-slate-950">
      <canvas
        ref={canvasRef}
        className="touch-canvas block h-full w-full"
        aria-label="Horizon Drift 3D endless driving viewport"
      />

      {contextLost && (
        <div className="safe-modal-insets fixed inset-0 z-30 flex items-center justify-center bg-slate-950/90 text-center">
          <div className="max-w-xs rounded-2xl border border-white/12 bg-slate-900 p-5">
            <h2 className="text-base font-semibold text-white">Graphics Context Paused</h2>
            <p className="mt-1.5 text-xs text-slate-400">
              Restoring your 3D driving session automatically.
            </p>
          </div>
        </div>
      )}

      <HudOverlay
        saveState={saveState}
        telemetry={telemetry}
        bonusEvent={bonusEvent}
        offlineReport={offlineReport}
        onClaimOffline={handleClaimOfflineProgress}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => {
          soundEngine.unlock();
          soundEngine.playUiTick();
          setDrawerOpen((o) => {
            if (o) {
              setPreviewSkinId(null);
              setGarageInspect(false);
            }
            return !o;
          });
        }}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          soundEngine.unlock();
          soundEngine.playUiTick();
          if (tab !== 'garage') {
            setPreviewSkinId(null);
            setGarageInspect(false);
          }
          setActiveTab(tab);
        }}
        buyMode={buyMode}
        onChangeBuyMode={(m) => {
          soundEngine.unlock();
          soundEngine.playUiTick();
          setBuyMode(m);
        }}
        onBuyUpgrade={handleBuyUpgrade}
        onBuyApexUpgrade={handleBuyApexUpgrade}
        onChampionshipReset={handleChampionshipReset}
        onUnlockChassis={handleUnlockChassis}
        onEquipChassis={handleEquipChassis}
        onUnlockRoadTier={handleUnlockRoadTier}
        onUnlockTrackRule={handleUnlockTrackRule}
        onToggleTrackRule={handleToggleTrackRule}
        onRefineStars={handleRefineStars}
        onToggleMute={handleToggleMute}
        onToggleCompactHud={handleToggleCompactHud}
        onChangeSensitivity={handleChangeSensitivity}
        onChangeGraphicsQuality={handleChangeGraphicsQuality}
        onToggleTouchHints={handleToggleTouchHints}
        previewSkinId={previewSkinId}
        garageInspect={garageInspect}
        onPreviewSkin={handlePreviewSkin}
        onToggleGarageInspect={handleToggleGarageInspect}
        onUnlockSkin={handleUnlockSkin}
        onEquipSkin={handleEquipSkin}
        onChangeTuning={handleChangeTuning}
        onResetTuning={handleResetTuning}
        hasBackupSlot={hasBackupSaveSlot()}
        onRestoreBackupSlot={handleRestoreBackupSlot}
        onImportSave={handleImportSave}
        onResetSave={handleResetSave}
        onSteerButton={handleSteerButton}
        starFlashKey={starFlashKey}
        dataFlashKey={dataFlashKey}
      />
    </main>
  );
}
