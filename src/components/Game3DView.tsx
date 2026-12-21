import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Fuel,
  Gauge,
  Megaphone,
  Minus,
  Pause,
  Play,
  Plus,
  ShoppingBasket,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHANDA_DIALOGUES,
  CHASE_REQUIRED_SECONDS,
  FUEL_PRICE_PER_LITER,
  RAM_SPEED_KMH,
  TOLL_MAX_SPEED_KMH,
  UPGRADES,
  VEGETABLES,
  formatBDT,
  formatNumBn,
} from '../data/gameData';
import {
  createBananaTree,
  createBangladeshiTruck,
  createChandaBarricadeMesh,
  createChaseBikeMesh,
  createElectricPole,
  createFarmStallMesh,
  createKilnChimney,
  createPalmTree,
  createRailwayCrossingMesh,
  createRoadTree,
  createThiefMesh,
  createTollPlazaMesh,
  createTongShop,
  createTrafficVehicleMesh,
  createVillageHut,
  ThiefRig,
  TruckRig,
} from '../three/models';
import { createRoadTexture, createSignboardTexture } from '../three/proceduralTextures';
import {
  CargoSelection,
  RoadEncounter,
  TrafficKind,
  TripConfig,
  TripStats,
  UpgradeId,
} from '../types/game';
import { soundEngine } from '../utils/sound';

interface Game3DViewProps {
  mode: 'menu' | 'playing';
  config: TripConfig;
  isPaused: boolean;
  onTogglePause: () => void;
  onComplete: (stats: TripStats, finalizedConfig: TripConfig) => void;
  onExitToMenu: () => void;
}

interface ActiveTraffic {
  id: number;
  kind: TrafficKind;
  isOncoming: boolean;
  z: number;
  laneX: number;
  targetLaneX: number;
  speedMps: number;
  halfW: number;
  halfL: number;
  honked: boolean;
  hitCooldown: number;
  mesh: THREE.Group;
}

interface EncounterVisual {
  encounter: RoadEncounter;
  z: number;
  group: THREE.Group;
  pole?: THREE.Mesh;
  arm?: THREE.Mesh;
  train?: THREE.Group;
  gateArm?: THREE.Group;
  lampMat?: THREE.MeshStandardMaterial;
}

interface HudSnapshot {
  phase: 'FARM' | 'HIGHWAY';
  distanceKm: number;
  speedKmh: number;
  fuelL: number;
  maxFuelL: number;
  cargoKg: number;
  cash: number;
  chandaTotal: number;
  costPerKg: number;
  progressPct: number;
  weatherLabel: string;
  chaseActive: boolean;
  chaseProgressPct: number;
  thiefState: 'idle' | 'approaching' | 'stealing' | 'fleeing';
  toastText: string | null;
  toastColor: string;
  upcomingEncounter: RoadEncounter | null;
  nearFarm: boolean;
}

const METERS_PER_KM = 54;
const SPEED_SCALE = 0.62;
const ROAD_WIDTH = 9.4;
const SEG_COUNT = 38;
const SEG_LEN = 7.5;
const FARM_Z = -26;
const FARM_GATE_Z = -48;

// Pre-allocated math helpers (zero GC inside animation loop)
const _tmpVec = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _cDawn = new THREE.Color(0xfdba74);
const _cDay = new THREE.Color(0x93c5fd);
const _cRain = new THREE.Color(0x475569);
const _cSunset = new THREE.Color(0xea580c);
const _cNight = new THREE.Color(0x0f172a);

function roadCenterAt(z: number): number {
  if (z > -55) return 0; // Straight village approach by farm
  const hz = z + 55;
  return Math.sin(hz * 0.0085) * 11 + Math.sin(hz * 0.0031) * 7;
}

function roadHeadingAt(z: number): number {
  const dx = roadCenterAt(z - 1) - roadCenterAt(z + 1);
  // Truck forward vector is (-sin(heading), 0, -cos(heading)) when rotation.y = heading
  // Wait: in Three.js, rotation.y = theta turns local -Z to (-sin(theta), 0, -cos(theta)).
  // Wait: to match x += sin(heading) or -sin(heading), let's keep consistent:
  // If truck moves along forward = (sin(h), 0, -cos(h)), then rotation.y MUST be -h!
  // Check: local (0,0,-1) rotated around Y by angle a -> (-sin(a), 0, -cos(a)).
  // So if rotation.y = -h, local (0,0,-1) becomes (sin(h), 0, -cos(h))!
  return Math.atan2(dx, 2);
}

function generateEncounters(config: TripConfig): RoadEncounter[] {
  const { route, vehicle } = config;
  const totalKm = route.distanceKm;
  const list: RoadEncounter[] = [];

  const bridgeStart = totalKm * 0.44;
  const tollKm = Number((bridgeStart - 0.7).toFixed(2));
  const fuelKm = Number((totalKm * 0.62).toFixed(2));

  list.push({
    id: 'toll-bridge',
    type: 'toll',
    distanceKm: tollKm,
    laneOffset: 0,
    labelBn: `${route.bridgeName} টোল প্লাজা`,
    dialogueBn: `সরকারি সেতু টোল: গতি ১৮ কিমি/ঘণ্টার নিচে নামিয়ে টোল দিন!`,
    baseFee: Math.round(route.tollFeeBase * vehicle.feeFactor),
    resolved: false,
  });

  list.push({
    id: 'fuel-station',
    type: 'fuel_pump',
    distanceKm: fuelKm,
    laneOffset: -0.9,
    labelBn: 'হাইওয়ে ফিলিং স্টেশন',
    dialogueBn: 'ডিজেল ট্যাংক দেখে নিন! ঢাকা ঢোকার আগে জ্বালানি ভরতে পারেন।',
    baseFee: FUEL_PRICE_PER_LITER * 15,
    resolved: false,
  });

  const occupied = [tollKm, fuelKm];
  const isNearOccupied = (km: number, minGap = 3.2) =>
    occupied.some((o) => Math.abs(o - km) < minGap);

  const chandaSpan = totalKm - 9;
  for (let i = 0; i < route.chandaSpotsCount; i++) {
    let km = 5.5 + (chandaSpan / route.chandaSpotsCount) * (i + 0.35);
    let safety = 0;
    while (isNearOccupied(km, 3.4) && safety < 10) {
      km += 2.2;
      safety++;
    }
    if (km < totalKm - 3) {
      occupied.push(km);
      const script = CHANDA_DIALOGUES[(i + route.difficultyLevel) % CHANDA_DIALOGUES.length];
      const rawFee = 550 + route.difficultyLevel * 180 + (i % 3) * 150;
      list.push({
        id: `chanda-${i}`,
        type: 'chanda',
        distanceKm: Number(km.toFixed(2)),
        laneOffset: 0,
        labelBn: script.labelBn,
        dialogueBn: script.dialogueBn,
        baseFee: Math.round((rawFee * vehicle.chandaFactor) / 50) * 50,
        resolved: false,
      });
    }
  }

  for (let i = 0; i < route.railCrossings; i++) {
    let km = totalKm * (i === 0 ? 0.27 : 0.76);
    while (isNearOccupied(km, 2.8)) km += 1.6;
    occupied.push(km);
    list.push({
      id: `rail-${i}`,
      type: 'railway',
      distanceKm: Number(km.toFixed(2)),
      laneOffset: 0,
      labelBn: 'আন্তঃনগর রেল ক্রসিং',
      dialogueBn: 'সাবধান! লাল বাতি জ্বলছে — গেট পড়ছে, ট্রেন পার হওয়া পর্যন্ত থামুন!',
      baseFee: 0,
      resolved: false,
      trainTimer: 10.5,
      trainActive: false,
    });
  }

  for (let i = 0; i < route.potholeCount; i++) {
    const km = 3.5 + ((totalKm - 7) / route.potholeCount) * (i + 0.45);
    if (!isNearOccupied(km, 1.4)) {
      const lanes = [-0.55, -0.25, 0.2, -0.45];
      list.push({
        id: `pothole-${i}`,
        type: 'pothole',
        distanceKm: Number(km.toFixed(2)),
        laneOffset: lanes[i % lanes.length],
        labelBn: 'রাস্তার বড় গর্ত',
        dialogueBn: 'ডানে/বামে কাটিয়ে যান অথবা গতি কমান!',
        baseFee: 0,
        resolved: false,
      });
    }
  }

  return list.sort((a, b) => a.distanceKm - b.distanceKm);
}

export const Game3DView: React.FC<Game3DViewProps> = ({
  mode,
  config,
  isPaused,
  onTogglePause,
  onComplete,
  onExitToMenu,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [cameraMode, setCameraMode] = useState<'chase' | 'cockpit'>('chase');
  const cameraModeRef = useRef<'chase' | 'cockpit'>('chase');
  const snapCamPendingRef = useRef(false);

  // Farm Buy Modal State (matching chanda-truck.rasel.me FARM -> buyPanel -> depart)
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const buyModalOpenRef = useRef(false);
  const [cargoMap, setCargoMap] = useState<Record<string, number>>({
    tomato: 250,
    potato: 300,
    brinjal: 200,
  });
  const [selectedUpgrades, setSelectedUpgrades] = useState<UpgradeId[]>([]);

  // Live refs so Three.js loop never tears down on UI state changes
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const configRef = useRef<TripConfig>(config);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onTogglePauseRef = useRef(onTogglePause);
  onTogglePauseRef.current = onTogglePause;
  const truckRigRef = useRef<TruckRig | null>(null);

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next = prev === 'chase' ? 'cockpit' : 'chase';
      cameraModeRef.current = next;
      snapCamPendingRef.current = true;
      return next;
    });
  }, []);

  const simRef = useRef({
    phase: (config.totalCargoKg > 0 ? 'HIGHWAY' : 'FARM') as 'FARM' | 'HIGHWAY',
    farmArmed: true,
    z: 0,
    x: -1.8,
    heading: 0,
    steer: 0,
    yawRate: 0,
    speedMps: 0, // real m/s (kmh = speedMps * 3.6)
    distanceKm: 0,
    fuelL: config.vehicle.fuelCapacityL,
    cargoKg: config.totalCargoKg,
    cash: config.startingCash,
    chandaPaidTotal: 0,
    chandaSpotsCleared: 0,
    chandaBarricadesRammed: 0,
    chasesEscaped: 0,
    tollPaidTotal: 0,
    finesPaidTotal: 0,
    fuelBoughtTotal: 0,
    potholesHit: 0,
    trafficCollisions: 0,
    elapsedSeconds: 0,
    shakeIntensity: 0,
    hornTimer: 0,
    chaseActive: false,
    chaseSeconds: 0,
    chaseGraceTimer: 0,
    thiefState: 'idle' as 'idle' | 'approaching' | 'stealing' | 'fleeing',
    thiefLocalX: -7.2,
    thiefLocalZ: 2.8,
    thiefWalkPhase: 0,
    thiefCooldown: 0,
    stoppedAtRoadTimer: 0,
    negotiateUsedIds: new Set<string>(),
    encounters: generateEncounters(config),
    toastText:
      mode === 'playing' && config.totalCargoKg === 0
        ? 'সামনের সবুজ ক্ষেতের পাশে থেমে সবজি কিনুন (W/↑ চালিয়ে যান)'
        : (null as string | null),
    toastColor: '#22c55e',
    toastTimer: 4.5,
    finished: false,
    gasPressed: false,
    brakePressed: false,
    leftPressed: false,
    rightPressed: false,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    phase: simRef.current.phase,
    distanceKm: 0,
    speedKmh: 0,
    fuelL: config.vehicle.fuelCapacityL,
    maxFuelL: config.vehicle.fuelCapacityL,
    cargoKg: config.totalCargoKg,
    cash: config.startingCash,
    chandaTotal: 0,
    costPerKg: 0,
    progressPct: 0,
    weatherLabel: 'সকাল',
    chaseActive: false,
    chaseProgressPct: 0,
    thiefState: 'idle',
    toastText: simRef.current.toastText,
    toastColor: '#22c55e',
    upcomingEncounter: null,
    nearFarm: false,
  });

  const showToast = useCallback((text: string, color = '#f2a03d') => {
    const s = simRef.current;
    s.toastText = text;
    s.toastColor = color;
    s.toastTimer = 2.8;
  }, []);

  const openBuyPanel = useCallback(() => {
    const s = simRef.current;
    s.speedMps = 0;
    s.gasPressed = false;
    s.brakePressed = false;
    s.leftPressed = false;
    s.rightPressed = false;
    buyModalOpenRef.current = true;
    setBuyModalOpen(true);
  }, []);

  // Farm Buy Calculations
  const totalBuyKg = VEGETABLES.reduce((sum, v) => sum + (cargoMap[v.id] || 0), 0);
  const buyCargoItems: CargoSelection[] = VEGETABLES.map((item) => ({
    item,
    kg: cargoMap[item.id] || 0,
  })).filter((c) => c.kg > 0);
  const buyFarmCost = buyCargoItems.reduce((sum, c) => sum + c.kg * c.item.farmPricePerKg, 0);
  const buyEstimatedGross = buyCargoItems.reduce(
    (sum, c) => sum + c.kg * c.item.karwanBazarPricePerKg,
    0
  );
  const buyUpgradesCost = selectedUpgrades.reduce((acc, id) => {
    const u = UPGRADES.find((item) => item.id === id);
    return acc + (u ? u.cost : 0);
  }, 0);
  const baseStartingCash = config.startingCash;
  const remainingCashAfterBuy = baseStartingCash - buyFarmCost - buyUpgradesCost;

  // Update 3D truck basket colors & count live while shopping at the farm!
  useEffect(() => {
    const rig = truckRigRef.current;
    if (!rig || simRef.current.phase !== 'FARM') return;
    const fillPct = Math.min(1, totalBuyKg / Math.max(1, config.vehicle.capacityKg * 0.65));
    rig.cargoMeshes.forEach((cm, idx) => {
      cm.visible = totalBuyKg > 0 && idx / Math.max(1, rig.cargoMeshes.length) < fillPct;
    });
    rig.cargoMoundMats.forEach((mat, idx) => {
      const veg = buyCargoItems[idx % Math.max(1, buyCargoItems.length)]?.item;
      if (veg) mat.color.set(veg.color);
    });
  }, [totalBuyKg, buyCargoItems, config.vehicle.capacityKg]);

  const adjustBuyCargo = (vegId: string, delta: number) => {
    setCargoMap((prev) => {
      const current = prev[vegId] || 0;
      const otherTotal = totalBuyKg - current;
      const maxForItem = Math.max(0, config.vehicle.capacityKg - otherTotal);
      const next = Math.max(0, Math.min(maxForItem, current + delta));
      return { ...prev, [vegId]: next };
    });
  };

  const toggleUpgrade = (id: UpgradeId) => {
    setSelectedUpgrades((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const departOntoHighway = () => {
    if (totalBuyKg < 50 || remainingCashAfterBuy < 500) return;
    soundEngine.unlock();
    const hasExtraFuel = selectedUpgrades.includes('extra_fuel');
    const maxFuel = config.vehicle.fuelCapacityL + (hasExtraFuel ? 20 : 0);

    const finalized: TripConfig = {
      ...config,
      cargoItems: buyCargoItems,
      totalCargoKg: totalBuyKg,
      farmPurchaseCost: buyFarmCost,
      avgFarmPricePerKg: buyFarmCost / totalBuyKg,
      avgMarketBasePricePerKg: buyEstimatedGross / totalBuyKg,
      upgrades: selectedUpgrades,
      startingCash: remainingCashAfterBuy,
    };
    configRef.current = finalized;

    const s = simRef.current;
    s.phase = 'HIGHWAY';
    s.cargoKg = totalBuyKg;
    s.cash = remainingCashAfterBuy;
    s.fuelL = maxFuel;
    s.farmArmed = false;
    buyModalOpenRef.current = false;
    setBuyModalOpen(false);
    soundEngine.playPaySound();
    showToast('ঢাকার কাওরান বাজারের পথে রওনা! সাবধানে চালান', '#22c55e');
  };

  const finishGame = useCallback((endReason: TripStats['endReason']) => {
    const s = simRef.current;
    if (s.finished) return;
    s.finished = true;
    soundEngine.stopEngine();

    const activeCfg = configRef.current;
    const deliveredKg = Math.max(0, Math.round(s.cargoKg));
    const spoiledKg = Math.max(0, activeCfg.totalCargoKg - deliveredKg);

    const extraCostPerKg =
      deliveredKg > 0
        ? (s.chandaPaidTotal + s.tollPaidTotal + s.finesPaidTotal) / deliveredKg
        : 0;
    const marketSalePricePerKg = Math.round(
      activeCfg.avgMarketBasePricePerKg + Math.min(22, extraCostPerKg * 0.9)
    );

    const grossRevenue = endReason === 'arrived' ? deliveredKg * marketSalePricePerKg : 0;
    const totalExpense =
      activeCfg.farmPurchaseCost +
      activeCfg.vehicle.rentCost +
      s.chandaPaidTotal +
      s.tollPaidTotal +
      s.finesPaidTotal +
      s.fuelBoughtTotal;
    const netProfit = grossRevenue - totalExpense;

    if (endReason === 'arrived') soundEngine.playVictorySound();
    else soundEngine.playGameOverSound();

    onCompleteRef.current(
      {
        distanceCoveredKm: Number(s.distanceKm.toFixed(1)),
        cargoRemainingKg: deliveredKg,
        cargoSpoiledKg: spoiledKg,
        cashRemaining: Math.round(s.cash),
        chandaPaidTotal: Math.round(s.chandaPaidTotal),
        chandaSpotsCleared: s.chandaSpotsCleared,
        chandaBarricadesRammed: s.chandaBarricadesRammed,
        chasesEscaped: s.chasesEscaped,
        tollPaidTotal: Math.round(s.tollPaidTotal),
        finesPaidTotal: Math.round(s.finesPaidTotal),
        fuelBoughtTotal: Math.round(s.fuelBoughtTotal),
        fuelRemainingL: Number(s.fuelL.toFixed(1)),
        potholesHit: s.potholesHit,
        trafficCollisions: s.trafficCollisions,
        elapsedSeconds: Math.round(s.elapsedSeconds),
        marketSalePricePerKg,
        grossRevenue,
        netProfit,
        endReason,
      },
      activeCfg
    );
  }, []);

  const triggerHorn = useCallback(() => {
    if (mode !== 'playing' || isPausedRef.current || buyModalOpenRef.current) return;
    soundEngine.unlock();
    const s = simRef.current;
    if (s.finished) return;
    const hasHorn = configRef.current.upgrades.includes('hydraulic_horn');
    soundEngine.playTruckHorn(hasHorn);
    s.hornTimer = 0.5;
    if (s.thiefState === 'approaching' || s.thiefState === 'stealing') {
      s.thiefState = 'fleeing';
      s.stoppedAtRoadTimer = 0;
      soundEngine.playPaySound();
      showToast('হর্ন শুনে চোর পালিয়ে যাচ্ছে!', '#22c55e');
    }
  }, [mode, showToast]);

  const handleEncounterAction = useCallback(
    (
      action:
        | 'pay'
        | 'ram'
        | 'negotiate'
        | 'skip_toll'
        | 'refuel_half'
        | 'refuel_full'
        | 'skip_fuel'
    ) => {
      if (mode !== 'playing') return;
      soundEngine.unlock();
      const s = simRef.current;
      const activeCfg = configRef.current;
      const hasSteelBumper = activeCfg.upgrades.includes('steel_bumper');
      const hasTeaFund = activeCfg.upgrades.includes('tea_fund');
      const hasExtraFuel = activeCfg.upgrades.includes('extra_fuel');
      const maxFuel = activeCfg.vehicle.fuelCapacityL + (hasExtraFuel ? 20 : 0);

      const active = s.encounters.find(
        (e) =>
          !e.resolved &&
          (e.type === 'chanda' || e.type === 'toll' || e.type === 'fuel_pump') &&
          e.distanceKm - s.distanceKm <= 1.15 &&
          e.distanceKm - s.distanceKm >= -0.25
      );
      if (!active) return;

      const speedKmh = s.speedMps * 3.6;

      if (active.type === 'chanda') {
        if (action === 'pay') {
          if (s.cash >= active.baseFee) {
            s.cash -= active.baseFee;
            s.chandaPaidTotal += active.baseFee;
            s.chandaSpotsCleared += 1;
            active.resolved = true;
            active.outcome = 'paid';
            soundEngine.playPaySound();
            showToast(`-${formatBDT(active.baseFee)} চাঁদা পরিশোধ`, '#f2a03d');
          } else {
            showToast('হাতে টাকা কম! ৫০+ কিমি গতিতে ব্যারিকেড ভাঙুন!', '#e2483d');
          }
        } else if (action === 'negotiate') {
          if (s.negotiateUsedIds.has(active.id)) return;
          s.negotiateUsedIds.add(active.id);
          const chance = hasTeaFund ? 0.88 : 0.6;
          if (Math.random() < chance) {
            const discount = hasTeaFund ? 0.45 : 0.3;
            active.baseFee = Math.max(150, Math.round((active.baseFee * (1 - discount)) / 50) * 50);
            soundEngine.playPaySound();
            showToast(`কথা বলে চাঁদা কমে ${formatBDT(active.baseFee)} হলো!`, '#22c55e');
          } else {
            active.baseFee += 200;
            soundEngine.playBumpSound();
            showToast('মাস্তান রেগে +৳২০০ বাড়িয়ে দিল!', '#e2483d');
          }
        } else if (action === 'ram') {
          active.resolved = true;
          active.outcome = 'rammed';
          s.chandaBarricadesRammed += 1;
          s.chandaSpotsCleared += 1;
          s.speedMps = Math.max((RAM_SPEED_KMH + 8) / 3.6, s.speedMps);
          s.shakeIntensity = 0.65;
          soundEngine.playCrashSound();
          soundEngine.playChaseAlert();

          const baseSpillPct = Math.max(0.025, 0.075 - activeCfg.vehicle.ramPower * 0.015);
          const actualSpillPct = hasSteelBumper ? baseSpillPct * 0.45 : baseSpillPct;
          const lostKg = Math.round(s.cargoKg * actualSpillPct);
          s.cargoKg = Math.max(0, s.cargoKg - lostKg);

          s.chaseActive = true;
          s.chaseSeconds = 0;
          s.chaseGraceTimer = 2.4;

          showToast(
            `ব্যারিকেড ভাঙা! -${lostKg} কেজি সবজি · টানা ৬ সেকেন্ড ৫০+ গতিতে পালাও!`,
            '#f2a03d'
          );
        }
      } else if (active.type === 'toll') {
        if (action === 'pay') {
          if (speedKmh > TOLL_MAX_SPEED_KMH) {
            showToast(`আগে গতি ${formatNumBn(TOLL_MAX_SPEED_KMH)} কিমির নিচে নামান!`, '#f2a03d');
            return;
          }
          s.cash -= active.baseFee;
          s.tollPaidTotal += active.baseFee;
          active.resolved = true;
          active.outcome = 'paid';
          soundEngine.playPaySound();
          showToast(`-${formatBDT(active.baseFee)} সেতু টোল পরিশোধ`, '#22c55e');
        } else if (action === 'skip_toll') {
          finishGame('toll_seized');
        }
      } else if (active.type === 'fuel_pump') {
        if (action === 'refuel_half' || action === 'refuel_full') {
          const needed = maxFuel - s.fuelL;
          const liters = action === 'refuel_full' ? needed : Math.min(needed, 15);
          const cost = Math.round(liters * FUEL_PRICE_PER_LITER);
          if (liters < 1) {
            active.resolved = true;
            showToast('ট্যাংক আগেই ভরা আছে!', '#22c55e');
            return;
          }
          if (s.cash >= cost) {
            s.cash -= cost;
            s.fuelBoughtTotal += cost;
            s.fuelL = Math.min(maxFuel, s.fuelL + liters);
            active.resolved = true;
            active.outcome = 'refueled';
            soundEngine.playPaySound();
            showToast(`+${Math.round(liters)} লিটার ডিজেল (${formatBDT(cost)})`, '#22c55e');
          } else {
            showToast('ডিজেল নেওয়ার মতো টাকা নেই!', '#e2483d');
          }
        } else if (action === 'skip_fuel') {
          active.resolved = true;
          active.outcome = 'dodged';
        }
      }
    },
    [mode, finishGame, showToast]
  );

  // Keyboard Listeners
  useEffect(() => {
    if (mode !== 'playing') return;

    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      const s = simRef.current;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') s.gasPressed = true;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') s.brakePressed = true;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') s.leftPressed = true;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') s.rightPressed = true;
      else if (e.code === 'Space' || e.code === 'KeyH') triggerHorn();
      else if (e.code === 'KeyC') toggleCameraMode();
      else if (e.code === 'Digit1') handleEncounterAction('pay');
      else if (e.code === 'Digit2') handleEncounterAction('ram');
      else if (e.code === 'Digit3') handleEncounterAction('negotiate');
      else if (e.code === 'Escape' || e.code === 'KeyP') onTogglePauseRef.current();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') s.gasPressed = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') s.brakePressed = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') s.leftPressed = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') s.rightPressed = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      soundEngine.stopEngine();
    };
  }, [mode, triggerHorn, toggleCameraMode, handleEncounterAction]);

  // Three.js Scene Lifecycle (runs once per mount/mode/vehicle, never reset by pause/modals!)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const testCanvas = document.createElement('canvas');
        const gl = testCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth || window.innerWidth);
    const initH = Math.max(240, container.clientHeight || window.innerHeight);
    renderer.setSize(initW, initH);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x93c5fd);
    scene.fog = new THREE.FogExp2(0x93c5fd, 0.0034);

    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      // Safe fallback if PMREM fails in restricted WebGL
    }

    const camera = new THREE.PerspectiveCamera(58, initW / initH, 0.2, 300);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.9);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.7);
    sunLight.position.set(24, 38, 16);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 110;
      sunLight.shadow.camera.left = -32;
      sunLight.shadow.camera.right = 32;
      sunLight.shadow.camera.top = 32;
      sunLight.shadow.camera.bottom = -32;
      sunLight.shadow.bias = -0.0005;
    }
    scene.add(sunLight, sunLight.target);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const roadTex = createRoadTexture(maxAniso);

    // Build Truck Rig
    const activeCfg = configRef.current;
    const defaultPreviewCargo =
      activeCfg.cargoItems.length > 0
        ? activeCfg.cargoItems
        : [
            { item: VEGETABLES[0], kg: 200 },
            { item: VEGETABLES[3], kg: 200 },
            { item: VEGETABLES[6], kg: 200 },
          ];
    const truckRig: TruckRig = createBangladeshiTruck(
      activeCfg.vehicle,
      defaultPreviewCargo,
      maxAniso
    );
    truckRigRef.current = truckRig;
    if (mode === 'playing' && simRef.current.phase === 'FARM') {
      truckRig.cargoMeshes.forEach((cm) => {
        cm.visible = false;
      });
    }
    scene.add(truckRig.group);

    // Build Farm Stall right ahead at z = FARM_Z (-26)
    const farmVisual = createFarmStallMesh(ROAD_WIDTH, maxAniso);
    farmVisual.group.position.set(roadCenterAt(FARM_Z), 0, FARM_Z);
    scene.add(farmVisual.group);

    // Build Chase Bike & Roadside Thief
    const chaseBike = createChaseBikeMesh();
    chaseBike.visible = false;
    scene.add(chaseBike);

    const thiefRig: ThiefRig = createThiefMesh();
    thiefRig.group.visible = false;
    scene.add(thiefRig.group);

    // Build Road Segments
    const bridgeStartZ = -activeCfg.route.distanceKm * 0.44 * METERS_PER_KM;
    const bridgeEndZ = -activeCfg.route.distanceKm * 0.56 * METERS_PER_KM;

    const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85, metalness: 0.05 });
    const grassMatA = new THREE.MeshStandardMaterial({ color: 0x3f7d20, roughness: 0.94 });
    const grassMatB = new THREE.MeshStandardMaterial({ color: 0x4d8b26, roughness: 0.94 });
    const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.95 });
    const riverMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.35 });
    const bridgeWallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.6 });

    interface RoadSegment {
      z: number;
      grassMat: THREE.MeshStandardMaterial;
      group: THREE.Group;
      ground: THREE.Mesh;
      railL: THREE.Mesh;
      railR: THREE.Mesh;
      propL: THREE.Group;
      propR: THREE.Group;
      pole?: THREE.Group;
      kiln?: THREE.Group;
      milestone?: THREE.Group;
    }

    const segments: RoadSegment[] = [];
    const roadGeo = new THREE.BoxGeometry(ROAD_WIDTH, 0.2, SEG_LEN + 0.15);
    const shoulderGeo = new THREE.BoxGeometry(ROAD_WIDTH + 3.6, 0.14, SEG_LEN + 0.15);
    const groundGeo = new THREE.PlaneGeometry(180, SEG_LEN + 0.2);
    groundGeo.rotateX(-Math.PI / 2);
    const railGeo = new THREE.BoxGeometry(0.32, 1.05, SEG_LEN + 0.15);
    const postBaseMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    const postCapMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });

    for (let i = 0; i < SEG_COUNT; i++) {
      const z = 18 - i * SEG_LEN;
      const g = new THREE.Group();
      const segGrass = i % 2 === 0 ? grassMatA : grassMatB;

      const ground = new THREE.Mesh(groundGeo, segGrass);
      ground.position.y = -0.04;
      ground.receiveShadow = true;
      g.add(ground);

      const shoulder = new THREE.Mesh(shoulderGeo, shoulderMat);
      shoulder.position.y = -0.01;
      shoulder.receiveShadow = true;
      g.add(shoulder);

      const road = new THREE.Mesh(roadGeo, roadMat);
      road.position.y = 0.02;
      road.receiveShadow = true;
      g.add(road);

      const railL = new THREE.Mesh(railGeo, bridgeWallMat);
      railL.position.set(-ROAD_WIDTH * 0.5 - 0.3, 0.55, 0);
      const railR = new THREE.Mesh(railGeo, bridgeWallMat);
      railR.position.set(ROAD_WIDTH * 0.5 + 0.3, 0.55, 0);
      g.add(railL, railR);

      let propL: THREE.Group;
      if (i % 7 === 1 && Math.abs(z - FARM_Z) > 15) {
        propL = createTongShop('বিসমিল্লাহ টি স্টল', maxAniso);
      } else if (i % 7 === 4 && Math.abs(z - FARM_Z) > 15) {
        propL = createTongShop('মায়ের দোয়া হোটেল', maxAniso);
      } else if (i % 4 === 2) {
        propL = createBananaTree();
      } else if (i % 3 === 0) {
        propL = createVillageHut();
      } else if (i % 2 === 0) {
        propL = createPalmTree();
      } else {
        propL = createRoadTree();
      }
      propL.position.set(-ROAD_WIDTH * 0.5 - 6.2 - (i % 3) * 1.1, 0, 0);
      g.add(propL);

      let propR: THREE.Group;
      if (i % 5 === 2) propR = createPalmTree();
      else if (i % 4 === 3) propR = createBananaTree();
      else if (i % 4 === 1) propR = createVillageHut();
      else propR = createRoadTree();
      propR.position.set(ROAD_WIDTH * 0.5 + 5.8 + ((i + 1) % 3) * 1.2, 0, 0);
      g.add(propR);

      let pole: THREE.Group | undefined;
      if (i % 3 === 0) {
        pole = createElectricPole();
        pole.position.set(ROAD_WIDTH * 0.5 + 2.25, 0, 0);
        g.add(pole);
      }

      let kiln: THREE.Group | undefined;
      if (i % 10 === 6) {
        kiln = createKilnChimney();
        kiln.position.set(ROAD_WIDTH * 0.5 + 21, 0, 0);
        g.add(kiln);
      }

      let milestone: THREE.Group | undefined;
      if (i % 4 === 0) {
        milestone = new THREE.Group();
        const stone = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.22), postBaseMat);
        stone.position.y = 0.36;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.24, 0.24), postCapMat);
        cap.position.y = 0.78;
        milestone.add(stone, cap);
        milestone.position.set(-ROAD_WIDTH * 0.5 - 1.15, 0, 0);
        g.add(milestone);
      }

      const cx = roadCenterAt(z);
      const angle = roadHeadingAt(z);
      g.position.set(cx, 0, z);
      g.rotation.y = -angle;

      const onBridge = z <= bridgeStartZ && z >= bridgeEndZ;
      ground.material = onBridge ? riverMat : segGrass;
      ground.position.y = onBridge ? -1.8 : -0.04;
      railL.visible = onBridge;
      railR.visible = onBridge;
      propL.visible = !onBridge && Math.abs(z - FARM_Z) > 12;
      propR.visible = !onBridge;
      if (pole) pole.visible = !onBridge;
      if (kiln) kiln.visible = !onBridge;
      if (milestone) milestone.visible = !onBridge;

      scene.add(g);
      segments.push({ z, grassMat: segGrass, group: g, ground, railL, railR, propL, propR, pole, kiln, milestone });
    }

    // Destination Welcome Arch
    const destZ = -activeCfg.route.distanceKm * METERS_PER_KM;
    const archGroup = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4 });
    [-ROAD_WIDTH * 0.55, ROAD_WIDTH * 0.55].forEach((px) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.9), pillarMat);
      p.position.set(px, 2.6, 0);
      archGroup.add(p);
    });
    const archTex = createSignboardTexture(
      '#064e3b',
      '#facc15',
      '#fef08a',
      'স্বাগতম — কাওরান বাজার আড়ত',
      'সবজির পাইকারি বাজার, ঢাকা',
      maxAniso
    );
    const archBanner = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 3.2, 1.8, 0.45),
      new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.35 })
    );
    archBanner.position.set(0, 5.1, 0);
    archGroup.add(archBanner);
    archGroup.position.set(roadCenterAt(destZ), 0, destZ);
    archGroup.rotation.y = -roadHeadingAt(destZ);
    scene.add(archGroup);

    // Encounters
    const encounterVisuals: EncounterVisual[] = [];
    for (const enc of simRef.current.encounters) {
      const ez = -enc.distanceKm * METERS_PER_KM;
      const ex = roadCenterAt(ez);
      const eRot = -roadHeadingAt(ez);

      if (enc.type === 'chanda') {
        const { group, pole } = createChandaBarricadeMesh(
          ROAD_WIDTH,
          `চাঁদা: ${formatBDT(enc.baseFee)}`,
          maxAniso
        );
        group.position.set(ex, 0, ez);
        group.rotation.y = eRot;
        scene.add(group);
        encounterVisuals.push({ encounter: enc, z: ez, group, pole });
      } else if (enc.type === 'toll') {
        const { group, arm } = createTollPlazaMesh(ROAD_WIDTH, activeCfg.route.bridgeName, maxAniso);
        group.position.set(ex, 0, ez);
        group.rotation.y = eRot;
        scene.add(group);
        encounterVisuals.push({ encounter: enc, z: ez, group, arm });
      } else if (enc.type === 'railway') {
        const { group, train, lampMat, gateArm } = createRailwayCrossingMesh(ROAD_WIDTH);
        group.position.set(ex, 0, ez);
        group.rotation.y = eRot;
        scene.add(group);
        encounterVisuals.push({ encounter: enc, z: ez, group, train, gateArm, lampMat });
      } else if (enc.type === 'pothole') {
        const holeGroup = new THREE.Group();
        const crater = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 0.9, 0.14, 14),
          new THREE.MeshStandardMaterial({ color: 0x3b1e08, roughness: 0.95 })
        );
        crater.position.set(enc.laneOffset * (ROAD_WIDTH * 0.42), 0.1, 0);
        holeGroup.add(crater);
        holeGroup.position.set(ex, 0, ez);
        holeGroup.rotation.y = eRot;
        scene.add(holeGroup);
        encounterVisuals.push({ encounter: enc, z: ez, group: holeGroup });
      } else if (enc.type === 'fuel_pump') {
        const pumpGroup = new THREE.Group();
        const shed = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.8, 4.2),
          new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 })
        );
        shed.position.set(-ROAD_WIDTH * 0.72, 1.4, 0);
        pumpGroup.add(shed);
        pumpGroup.position.set(ex, 0, ez);
        pumpGroup.rotation.y = eRot;
        scene.add(pumpGroup);
        encounterVisuals.push({ encounter: enc, z: ez, group: pumpGroup });
      }
    }

    // Rain Particles
    const rainCount = 320;
    const rainPositions = new Float32Array(rainCount * 6);
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    rainLines.frustumCulled = false;
    scene.add(rainLines);

    // Exhaust Smoke Pool
    const smokeGeo = new THREE.SphereGeometry(0.16, 6, 6);
    interface SmokePuff {
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      active: boolean;
      life: number;
      maxLife: number;
      vx: number;
      vy: number;
      vz: number;
    }
    const smokePool: SmokePuff[] = [];
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.42 });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      smokePool.push({ mesh, mat, active: false, life: 0, maxLife: 0.85, vx: 0, vy: 1.6, vz: 2 });
    }
    let smokeSpawnTimer = 0;
    const _exhaustWorld = new THREE.Vector3();

    // Dynamic 3D Bangladeshi Traffic (Bus, Truck, CNG, Car, Microbus, Nosimon)
    const activeTraffic: ActiveTraffic[] = [];
    let trafficIdCounter = 1;
    let nextSpawnZ = -95;

    const spawnTraffic = (playerZ: number) => {
      const spawnZ = playerZ - 145;
      const isOncoming = Math.random() < 0.62;
      let kind: TrafficKind;
      let laneX: number;
      let speedMps: number;
      let halfW: number;
      let halfL: number;

      if (isOncoming) {
        const roll = Math.random();
        if (roll < 0.3) {
          kind = 'bus';
          speedMps = 25 + Math.random() * 7;
          halfW = 1.12;
          halfL = 3.7;
          laneX = Math.random() < 0.2 ? 0.65 : 2.3;
        } else if (roll < 0.54) {
          kind = 'opposite_truck';
          speedMps = 20 + Math.random() * 5;
          halfW = 1.05;
          halfL = 2.85;
          laneX = 2.3;
        } else if (roll < 0.72) {
          kind = 'micro';
          speedMps = 23 + Math.random() * 6;
          halfW = 0.92;
          halfL = 2.25;
          laneX = 2.35;
        } else if (roll < 0.9) {
          kind = 'car';
          speedMps = 24 + Math.random() * 6;
          halfW = 0.88;
          halfL = 2.08;
          laneX = 2.4;
        } else {
          kind = 'nosimon';
          speedMps = 11 + Math.random() * 4;
          halfW = 0.72;
          halfL = 1.3;
          laneX = 2.7;
        }
      } else {
        const roll = Math.random();
        if (roll < 0.36) {
          kind = 'cng';
          speedMps = 11 + Math.random() * 4;
          halfW = 0.68;
          halfL = 1.15;
        } else if (roll < 0.6) {
          kind = 'car';
          speedMps = 14 + Math.random() * 4;
          halfW = 0.88;
          halfL = 2.08;
        } else if (roll < 0.84) {
          kind = 'micro';
          speedMps = 13 + Math.random() * 4;
          halfW = 0.92;
          halfL = 2.25;
        } else {
          kind = 'nosimon';
          speedMps = 8 + Math.random() * 3;
          halfW = 0.72;
          halfL = 1.3;
        }
        laneX = -2.15;
      }

      const mesh = createTrafficVehicleMesh(kind, isOncoming, maxAniso);
      scene.add(mesh);
      activeTraffic.push({
        id: trafficIdCounter++,
        kind,
        isOncoming,
        z: spawnZ,
        laneX,
        targetLaneX: laneX,
        speedMps,
        halfW,
        halfL,
        honked: false,
        hitCooldown: 0,
        mesh,
      });
    };

    // Snap initial truck & camera position immediately so Truck is 100% visible on Frame 0!
    const snapCameraToTruck = () => {
      const s = simRef.current;
      truckRig.group.position.set(s.x, 0, s.z);
      truckRig.group.rotation.y = -s.heading;
      truckRig.group.updateMatrixWorld();

      const isPortrait = camera.aspect < 1;
      const dist = isPortrait ? 14.5 : 12.2;
      const height = isPortrait ? 6.8 : 5.3;
      const lookAhead = isPortrait ? 7.5 : 9.5;
      const lookHeight = isPortrait ? 0.8 : 1.25;

      _camFwd.set(Math.sin(s.heading), 0, -Math.cos(s.heading));
      camera.position.set(s.x, height, s.z).addScaledVector(_camFwd, -dist);
      _camTarget.set(s.x, lookHeight, s.z).addScaledVector(_camFwd, lookAhead);
      camera.lookAt(_camTarget);
      camera.fov = isPortrait ? 74 : 58;
      camera.updateProjectionMatrix();
    };

    snapCameraToTruck();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let hudTick = 0;
    let railBellCooldown = 0;
    let smoothCamHeading = simRef.current.heading;
    const smoothCamLook = new THREE.Vector3().copy(_camTarget);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 70);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 70);
      }
    }

    const animate = () => {
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const s = simRef.current;
      const curCfg = configRef.current;
      const pausedNow = isPausedRef.current || buyModalOpenRef.current;

      const progress = Math.min(1, s.distanceKm / curCfg.route.distanceKm);
      const isRaining = mode === 'playing' && s.phase === 'HIGHWAY' && progress >= 0.56 && progress <= 0.72;
      const isNight = mode === 'playing' && s.phase === 'HIGHWAY' && progress > 0.74;

      // Animate green farm stall zone & farmer wave
      s.elapsedSeconds += dt;
      farmVisual.zoneMat.opacity = s.phase === 'FARM' ? 0.34 + Math.sin(s.elapsedSeconds * 4.5) * 0.14 : 0.08;
      farmVisual.farmerArm.rotation.x = s.phase === 'FARM' ? 2.2 + Math.sin(s.elapsedSeconds * 6) * 0.5 : 0;

      if (mode === 'menu') {
        // Live 3D showcase: truck cleanly visible on the Bangladeshi village/highway road!
        s.z -= dt * 7.5;
        s.x = roadCenterAt(s.z) - 1.65;
        s.heading = roadHeadingAt(s.z);
        truckRig.group.position.set(s.x, 0, s.z);
        truckRig.group.rotation.y = -s.heading;
        truckRig.group.updateMatrixWorld();

        truckRig.wheels.forEach((w) => {
          w.rotation.x -= dt * 6;
        });
        truckRig.tassels.forEach((t, idx) => {
          t.rotation.x = 0.14 + Math.sin(s.elapsedSeconds * 11 + idx) * 0.14;
        });

        // Clean chase cam matching chanda-truck.rasel.me snap
        const isPortrait = camera.aspect < 1;
        const dist = isPortrait ? 14.5 : 12.2;
        const height = isPortrait ? 6.6 : 5.2;
        const lookAhead = isPortrait ? 7.5 : 9.5;
        _camFwd.set(Math.sin(s.heading), 0, -Math.cos(s.heading));
        camera.position.set(s.x + 1.8, height, s.z).addScaledVector(_camFwd, -dist);
        _camTarget.set(s.x, 1.35, s.z).addScaledVector(_camFwd, lookAhead);
        camera.lookAt(_camTarget);
      } else if (!pausedNow && !s.finished) {
        railBellCooldown = Math.max(0, railBellCooldown - dt);
        s.hornTimer = Math.max(0, s.hornTimer - dt);
        s.shakeIntensity = Math.max(0, s.shakeIntensity - dt * 1.4);
        if (s.toastTimer > 0) {
          s.toastTimer -= dt;
          if (s.toastTimer <= 0) s.toastText = null;
        }

        // Authentic chanda-truck.rasel.me truck driving physics (t_ + _d):
        const maxSpeedMps = curCfg.vehicle.maxSpeedKmh / 3.6;
        const reverseMaxMps = 15 / 3.6;
        const loadFrac = Math.min(1, s.cargoKg / Math.max(1, curCfg.vehicle.capacityKg));
        const engineAccel = curCfg.vehicle.acceleration * 0.145; // m/s^2 scaled for responsive web feel
        const brakeDecel = curCfg.vehicle.braking * 0.19;
        const reverseAccel = 3.2;

        let accel = 0;
        if (s.fuelL > 0) {
          if (s.gasPressed) {
            if (s.speedMps >= -0.3) {
              const spdFrac = Math.max(0, s.speedMps) / maxSpeedMps;
              accel +=
                engineAccel *
                Math.max(0.12, 1 - Math.pow(spdFrac, 2.2)) *
                (1 - 0.24 * loadFrac);
            } else {
              accel += brakeDecel;
            }
          }
          if (s.brakePressed) {
            if (s.speedMps > 0.35) {
              accel -= brakeDecel * (isRaining ? 0.72 : 1.0);
            } else if (!s.gasPressed && s.speedMps > -reverseMaxMps) {
              accel -= reverseAccel;
            }
          }
        }

        s.speedMps += accel * dt;

        // Rolling resistance & aerodynamic drag + offroad shoulder penalty
        const laneD = s.x - roadCenterAt(s.z);
        const isOffRoad = Math.abs(laneD) > ROAD_WIDTH * 0.5 - 0.5;
        let drag = 0.35 + 0.00045 * s.speedMps * s.speedMps;
        if (isOffRoad && Math.abs(s.speedMps) > 5) drag += 3.2;

        if (!(s.brakePressed && s.speedMps <= 0.35 && !s.gasPressed) || s.speedMps > 0) {
          if (!s.gasPressed && !s.brakePressed) {
            const drop = Math.min(Math.abs(s.speedMps), drag * dt);
            s.speedMps -= Math.sign(s.speedMps) * drop;
          }
        }

        if (s.fuelL <= 0) {
          s.speedMps = Math.max(0, s.speedMps - 4 * dt);
          if (s.speedMps < 0.2) finishGame('no_fuel');
        }
        s.speedMps = THREE.MathUtils.clamp(s.speedMps, -reverseMaxMps, maxSpeedMps);

        // Steering & Yaw Physics (A/← Left, D/→ Right)
        const targetSteer = (s.rightPressed ? 1 : 0) - (s.leftPressed ? 1 : 0);
        const steerRate = targetSteer !== 0 ? 3.0 : 4.5;
        s.steer = THREE.MathUtils.damp(s.steer, targetSteer, steerRate * 3.2, dt);

        const absSpeed = Math.abs(s.speedMps);
        const speedKmh = absSpeed * 3.6;
        const tSpd = THREE.MathUtils.clamp(speedKmh / 95, 0, 1);
        const maxYaw = THREE.MathUtils.lerp(0.75, 0.26, tSpd) * Math.min(1, absSpeed / 3.5);
        const steerSign = s.speedMps < -0.05 ? -1 : 1;
        const targetYaw = s.steer * maxYaw * SPEED_SCALE * steerSign;
        s.yawRate = THREE.MathUtils.damp(s.yawRate, targetYaw, 6.5, dt);
        s.heading += s.yawRate * dt;

        const rHead = roadHeadingAt(s.z);
        s.heading = THREE.MathUtils.clamp(s.heading, rHead - 0.85, rHead + 0.85);

        // Integrate World Position
        const moveStep = s.speedMps * SPEED_SCALE * 1.45 * dt;
        const prevZ = s.z;
        s.x += Math.sin(s.heading) * moveStep;
        s.z -= Math.cos(s.heading) * moveStep;

        // Prevent reversing past start or leaving Farm without buying veggies!
        if (s.z > 4) {
          s.z = 4;
          if (s.speedMps < 0) s.speedMps = 0;
        }
        if (s.phase === 'FARM' && s.z < FARM_GATE_Z) {
          s.z = FARM_GATE_Z;
          if (s.speedMps > 0) s.speedMps = 0;
          showToast('হাইওয়েতে ওঠার আগে ক্ষেতের সবুজ জায়গায় থেমে সবজি কিনুন!', '#f2a03d');
        }

        // Clamp lateral road boundary (scraping slowdown on guard verge)
        const newRoadC = roadCenterAt(s.z);
        let newD = s.x - newRoadC;
        const maxD = ROAD_WIDTH * 0.5 + 0.6;
        if (newD < -maxD || newD > maxD) {
          newD = THREE.MathUtils.clamp(newD, -maxD, maxD);
          s.x = newRoadC + newD;
          s.speedMps *= 1 - Math.min(1, 1.4 * dt);
          s.heading = THREE.MathUtils.damp(s.heading, rHead, 5, dt);
        }

        // Farm Stop Trigger! (matches chanda-truck.rasel.me Nw.update)
        const nearFarmZone = Math.abs(s.z - FARM_Z) < 7.5;
        if (!nearFarmZone) s.farmArmed = true;
        if (
          s.phase === 'FARM' &&
          nearFarmZone &&
          s.farmArmed &&
          !buyModalOpenRef.current &&
          Math.abs(s.speedMps * 3.6) < 6.5
        ) {
          s.farmArmed = false;
          openBuyPanel();
        }

        // Distance & Fuel (only counts once departed onto HIGHWAY)
        const dz = Math.max(0, prevZ - s.z);
        if (s.phase === 'HIGHWAY') {
          s.distanceKm = Math.min(curCfg.route.distanceKm, -(s.z - FARM_GATE_Z) / METERS_PER_KM);
          s.fuelL = Math.max(0, s.fuelL - (dz / METERS_PER_KM) * curCfg.vehicle.fuelBurnPerKm);
        }

        const displayKmh = Math.abs(s.speedMps * 3.6);
        soundEngine.updateEngine(displayKmh, curCfg.vehicle.maxSpeedKmh, s.gasPressed, false);

        // Blocking Encounters Check (Highway phase)
        if (s.phase === 'HIGHWAY') {
          const blockingEnc = s.encounters.find(
            (e) =>
              !e.resolved &&
              (e.type === 'chanda' || e.type === 'toll') &&
              e.distanceKm - s.distanceKm <= 0.14 &&
              e.distanceKm - s.distanceKm >= -0.05
          );
          if (blockingEnc) {
            if (blockingEnc.type === 'chanda') {
              if (displayKmh >= RAM_SPEED_KMH) {
                handleEncounterAction('ram');
              } else if (displayKmh > 12) {
                s.speedMps = 0;
                s.finesPaidTotal += 300;
                s.cash -= 300;
                soundEngine.playBumpSound();
                showToast('আস্তে ধাক্কা! -৳৩০০ জরিমানা · ৫০+ গতিতে ভাঙুন অথবা চাঁদা দিন', '#e2483d');
              } else {
                s.speedMps = Math.min(0, s.speedMps);
              }
            } else if (blockingEnc.type === 'toll') {
              if (displayKmh > TOLL_MAX_SPEED_KMH) {
                finishGame('toll_seized');
                return;
              } else {
                s.speedMps = Math.min(0, s.speedMps);
              }
            }
          }

          // Mastan Chase Update
          if (s.chaseActive) {
            if (displayKmh >= RAM_SPEED_KMH) {
              s.chaseSeconds += dt;
              s.chaseGraceTimer = 2.4;
              if (s.chaseSeconds >= CHASE_REQUIRED_SECONDS) {
                s.chaseActive = false;
                s.chasesEscaped += 1;
                chaseBike.visible = false;
                soundEngine.playPaySound();
                showToast('সাবাস! মাস্তানদের ধাওয়া থেকে পালিয়ে এসেছেন!', '#22c55e');
              }
            } else {
              s.chaseSeconds = Math.max(0, s.chaseSeconds - dt * 1.3);
              s.chaseGraceTimer -= dt;
              if (s.chaseGraceTimer <= 0) {
                s.chaseActive = false;
                chaseBike.visible = false;
                const penalty = 1200;
                s.cash -= penalty;
                s.finesPaidTotal += penalty;
                s.speedMps = 0;
                soundEngine.playCrashSound();
                showToast(`ধাওয়ায় ধরা! -${formatBDT(penalty)} দ্বিগুণ চাঁদা আদায়!`, '#e2483d');
              }
            }
          }

          // Walking Thief State Machine: approaches step-by-step when stopped -> steals -> flees on horn!
          s.thiefCooldown = Math.max(0, s.thiefCooldown - dt);
          if (displayKmh < 10 && s.cargoKg > 0 && s.thiefCooldown <= 0 && s.thiefState === 'idle') {
            s.stoppedAtRoadTimer += dt;
            if (s.stoppedAtRoadTimer >= 1.0) {
              s.thiefState = 'approaching';
              s.thiefLocalX = -7.2;
              s.thiefLocalZ = 2.8;
              s.thiefWalkPhase = 0;
              thiefRig.basket.visible = false;
              soundEngine.playChaseAlert();
              showToast('সাবধান! রাস্তার পাশ থেকে চোর হেঁটে ট্রাকের দিকে আসছে!', '#f2a03d');
            }
          } else if (displayKmh >= 10) {
            s.stoppedAtRoadTimer = Math.max(0, s.stoppedAtRoadTimer - dt * 2);
          }

          if (s.thiefState !== 'idle') {
            // If player drives away fast while thief is approaching or stealing, thief flees!
            if ((s.thiefState === 'approaching' || s.thiefState === 'stealing') && displayKmh > 22) {
              s.thiefState = 'fleeing';
              s.stoppedAtRoadTimer = 0;
            }

            const cosH = Math.cos(s.heading);
            const sinH = Math.sin(s.heading);
            let thiefFaceLocal = Math.PI / 2;

            if (s.thiefState === 'approaching') {
              const targetX = -1.42;
              const targetZ = 2.35;
              const dx = targetX - s.thiefLocalX;
              const dz = targetZ - s.thiefLocalZ;
              const dist = Math.hypot(dx, dz);

              if (dist <= 0.25) {
                s.thiefState = 'stealing';
                thiefRig.basket.visible = true;
                showToast('চোর ট্রাক থেকে মাল নামাচ্ছে! তাড়াতে হর্ন (Space / H) দিন!', '#e2483d');
              } else {
                const walkSpeed = 2.25;
                s.thiefLocalX += (dx / dist) * walkSpeed * dt;
                s.thiefLocalZ += (dz / dist) * walkSpeed * dt;
                s.thiefWalkPhase += dt * 9.5;
                thiefFaceLocal = Math.atan2(dx, dz);
                const stride = Math.sin(s.thiefWalkPhase) * 0.62;
                thiefRig.leftLeg.rotation.x = stride;
                thiefRig.rightLeg.rotation.x = -stride;
                thiefRig.leftArm.rotation.x = -stride * 0.7;
                thiefRig.rightArm.rotation.x = stride * 0.7;
              }
            } else if (s.thiefState === 'stealing') {
              s.thiefWalkPhase += dt * 6.5;
              thiefFaceLocal = Math.PI / 2; // Facing right toward truck bed
              thiefRig.leftLeg.rotation.x = 0;
              thiefRig.rightLeg.rotation.x = 0;
              thiefRig.leftArm.rotation.x = -0.85 + Math.sin(s.thiefWalkPhase) * 0.35;
              thiefRig.rightArm.rotation.x = -0.85 - Math.sin(s.thiefWalkPhase) * 0.35;
              thiefRig.basket.visible = true;
              const stealRate = curCfg.vehicle.id === 'covered' ? 7 : 18;
              s.cargoKg = Math.max(0, s.cargoKg - stealRate * dt);
              if (s.cargoKg <= 0) s.thiefState = 'fleeing';
            } else if (s.thiefState === 'fleeing') {
              const fleeX = -10.8;
              const fleeZ = 4.6;
              const dx = fleeX - s.thiefLocalX;
              const dz = fleeZ - s.thiefLocalZ;
              const dist = Math.hypot(dx, dz);

              if (dist <= 0.45) {
                s.thiefState = 'idle';
                s.thiefCooldown = 8;
                thiefRig.group.visible = false;
                thiefRig.basket.visible = false;
              } else {
                const runSpeed = 4.5;
                s.thiefLocalX += (dx / dist) * runSpeed * dt;
                s.thiefLocalZ += (dz / dist) * runSpeed * dt;
                s.thiefWalkPhase += dt * 15;
                thiefFaceLocal = Math.atan2(dx, dz);
                const stride = Math.sin(s.thiefWalkPhase) * 0.85;
                thiefRig.leftLeg.rotation.x = stride;
                thiefRig.rightLeg.rotation.x = -stride;
                thiefRig.leftArm.rotation.x = -stride * 0.85;
                thiefRig.rightArm.rotation.x = stride * 0.85;
              }
            }

            if (s.thiefState !== 'idle') {
              const bobY =
                s.thiefState === 'stealing'
                  ? Math.abs(Math.sin(s.thiefWalkPhase)) * 0.05
                  : Math.abs(Math.sin(s.thiefWalkPhase)) * 0.1;
              thiefRig.group.position.set(
                s.x + s.thiefLocalX * cosH - s.thiefLocalZ * sinH,
                bobY,
                s.z + s.thiefLocalX * sinH + s.thiefLocalZ * cosH
              );
              thiefRig.group.rotation.y = -s.heading + thiefFaceLocal;
              thiefRig.group.visible = true;
            }
          } else {
            thiefRig.group.visible = false;
          }

          // Horn moves same-lane traffic ahead to the RIGHT (+X) so player passes safely
          if (s.hornTimer > 0.35) {
            let yieldedRight = 0;
            activeTraffic.forEach((tv) => {
              const distAhead = s.z - tv.z;
              if (distAhead > 0 && distAhead < 120 && !tv.honked) {
                tv.honked = true;
                if (!tv.isOncoming) {
                  tv.targetLaneX = Math.min(3.45, Math.max(1.45, tv.laneX + 3.4));
                  yieldedRight += 1;
                } else if (tv.laneX < 1.5) {
                  tv.targetLaneX = 2.65;
                }
              }
            });
            if (yieldedRight > 0 && s.thiefState === 'idle') {
              showToast('হর্ন শুনে সামনের গাড়ি ডানে সাইড দিয়েছে!', '#38bdf8');
            }
          }

          // Spawn Oncoming & Same-Lane Traffic
          const nearCheckpoint = s.encounters.some(
            (e) =>
              !e.resolved &&
              e.type !== 'pothole' &&
              Math.abs(-e.distanceKm * METERS_PER_KM + FARM_GATE_Z - (s.z - 145)) < 48
          );
          if (s.z <= nextSpawnZ && s.distanceKm < curCfg.route.distanceKm - 2 && !nearCheckpoint) {
            spawnTraffic(s.z);
            const spacing = 52 - curCfg.route.trafficDensity * 9 + Math.random() * 24;
            nextSpawnZ = s.z - Math.max(26, spacing);
          }

          // Update Traffic & Collisions
          const hasSteelBumper = curCfg.upgrades.includes('steel_bumper');
          for (let i = activeTraffic.length - 1; i >= 0; i--) {
            const tv = activeTraffic[i];
            tv.hitCooldown = Math.max(0, tv.hitCooldown - dt);
            tv.laneX = THREE.MathUtils.damp(tv.laneX, tv.targetLaneX, 4.5, dt);

            if (tv.isOncoming) tv.z += tv.speedMps * dt;
            else tv.z -= tv.speedMps * dt;

            const tc = roadCenterAt(tv.z);
            const tHead = roadHeadingAt(tv.z);
            tv.mesh.position.set(
              tc + tv.laneX * Math.cos(tHead),
              0,
              tv.z + tv.laneX * Math.sin(tHead)
            );
            tv.mesh.rotation.y = -tHead;

            const zDiff = Math.abs(tv.z - s.z);
            const xDiff = Math.abs(tv.laneX - newD);
            const truckHalfW = curCfg.vehicle.id === 'pickup' ? 0.85 : 1.05;
            const truckHalfL = curCfg.vehicle.id === 'pickup' ? 2.1 : 2.8;

            if (
              tv.hitCooldown <= 0 &&
              zDiff < tv.halfL + truckHalfL - 0.3 &&
              xDiff < tv.halfW + truckHalfW - 0.2
            ) {
              tv.hitCooldown = 1.4;
              s.trafficCollisions += 1;
              s.shakeIntensity = 0.8;
              soundEngine.playCrashSound();

              if (tv.isOncoming && (tv.kind === 'bus' || tv.kind === 'opposite_truck') && displayKmh > 62) {
                finishGame('crash');
                return;
              }

              const dmgMult = hasSteelBumper ? 0.5 : 1;
              const lostKg = Math.max(
                10,
                Math.round(s.cargoKg * (tv.isOncoming ? 0.08 : 0.035) * dmgMult)
              );
              const fine = tv.isOncoming ? 850 : 400;
              s.cargoKg = Math.max(0, s.cargoKg - lostKg);
              s.cash -= fine;
              s.finesPaidTotal += fine;
              s.speedMps *= 0.35;
              showToast(`ধাক্কা লেগেছে! -${lostKg} কেজি সবজি ও -${formatBDT(fine)}`, '#e2483d');
            }

            if (tv.z > s.z + 32 || tv.z < s.z - 220) {
              scene.remove(tv.mesh);
              activeTraffic.splice(i, 1);
            }
          }

          // Update Encounter Visuals & Triggers
          for (const ev of encounterVisuals) {
            const enc = ev.encounter;
            const distKmDiff = enc.distanceKm - s.distanceKm;

            if (enc.type === 'chanda' && ev.pole) {
              ev.pole.rotation.x = THREE.MathUtils.damp(ev.pole.rotation.x, enc.resolved ? -1.1 : 0, 8, dt);
            }
            if (enc.type === 'toll' && ev.arm) {
              ev.arm.rotation.z = THREE.MathUtils.damp(ev.arm.rotation.z, enc.resolved ? 1.15 : 0, 8, dt);
            }

            if (!enc.resolved && enc.type === 'pothole') {
              if (Math.abs(distKmDiff) <= 0.06) {
                const holeX = enc.laneOffset * (ROAD_WIDTH * 0.42);
                if (Math.abs(holeX - newD) < 1.35) {
                  enc.resolved = true;
                  if (displayKmh > 46) {
                    enc.outcome = 'hit';
                    s.potholesHit += 1;
                    s.shakeIntensity = 0.5;
                    const lostKg = Math.max(8, Math.round(s.cargoKg * 0.045));
                    s.cargoKg = Math.max(0, s.cargoKg - lostKg);
                    s.speedMps *= 0.72;
                    soundEngine.playBumpSound();
                    showToast(`গর্তে ঝাঁকুনি! -${lostKg} কেজি সবজি পড়ে গেছে`, '#f2a03d');
                  } else {
                    enc.outcome = 'dodged';
                    soundEngine.playBumpSound();
                  }
                }
              } else if (distKmDiff < -0.1) {
                enc.resolved = true;
              }
            }

            if (enc.type === 'railway') {
              if (ev.lampMat) {
                ev.lampMat.emissiveIntensity =
                  !enc.resolved && Math.floor(Date.now() / 220) % 2 === 0 ? 1.4 : 0.15;
              }
              if (ev.gateArm) {
                const gateOpen = enc.resolved || distKmDiff > 1.9;
                ev.gateArm.rotation.z = THREE.MathUtils.damp(
                  ev.gateArm.rotation.z,
                  gateOpen ? 1.15 : 0,
                  5,
                  dt
                );
              }
              if (!enc.resolved && distKmDiff < 1.9 && distKmDiff > -0.2) {
                if (!enc.trainActive) enc.trainActive = true;
                if (railBellCooldown <= 0 && (enc.trainTimer ?? 0) > 0) {
                  soundEngine.playRailBell();
                  railBellCooldown = 0.72;
                }
                if ((enc.trainTimer ?? 0) > 0) {
                  enc.trainTimer = Math.max(0, (enc.trainTimer ?? 0) - dt);
                  if (ev.train) {
                    const tp = 1 - (enc.trainTimer ?? 0) / 10.5;
                    ev.train.position.x = -62 + tp * 130;
                  }
                  if (distKmDiff <= 0.16 && distKmDiff >= -0.05) {
                    if (displayKmh > 12) {
                      finishGame('crash');
                      return;
                    }
                    s.speedMps = Math.min(0, s.speedMps);
                  }
                } else {
                  enc.resolved = true;
                  enc.outcome = 'dodged';
                  showToast('ট্রেন চলে গেছে — পথ পরিষ্কার!', '#22c55e');
                }
              }
            }
          }

          // Update Visible Cargo Baskets on Truck
          const cargoPct = s.cargoKg / Math.max(1, curCfg.totalCargoKg);
          truckRig.cargoMeshes.forEach((cm, idx) => {
            cm.visible = idx / Math.max(1, truckRig.cargoMeshes.length) < cargoPct;
          });

          if (s.cargoKg <= 0) finishGame('cargo_destroyed');
          else if (s.cash < -5000) finishGame('bankrupt');
          else if (s.distanceKm >= curCfg.route.distanceKm) finishGame('arrived');
        }

        // Update Truck Mesh Transform & Suspension Roll
        truckRig.group.position.set(s.x, 0, s.z);
        truckRig.group.rotation.y = -s.heading;
        truckRig.group.rotation.z = -s.steer * 0.045 * Math.min(1, displayKmh / 45);
        truckRig.group.updateMatrixWorld();

        const wheelSpin = moveStep * 2.1;
        truckRig.wheels.forEach((w) => {
          w.rotation.x -= wheelSpin;
        });
        truckRig.frontWheelPivots.forEach((p) => {
          p.rotation.y = -s.steer * 0.32;
        });
        truckRig.brakeLightsMat.emissiveIntensity = s.brakePressed ? 2.2 : 0.45;
        truckRig.tassels.forEach((t, idx) => {
          t.rotation.x = 0.14 + Math.sin(s.elapsedSeconds * 14 + idx) * (displayKmh > 5 ? 0.24 : 0.04);
        });

        // Chase Bike behind Truck
        if (s.chaseActive) {
          chaseBike.visible = true;
          const bikeZ = s.z + 6.5 + (s.chaseSeconds / CHASE_REQUIRED_SECONDS) * 7.5;
          const bikeLane = newD + Math.sin(s.elapsedSeconds * 3.5) * 1.1;
          const bc = roadCenterAt(bikeZ);
          const bHead = roadHeadingAt(bikeZ);
          chaseBike.position.set(bc + bikeLane * Math.cos(bHead), 0, bikeZ + bikeLane * Math.sin(bHead));
          chaseBike.rotation.y = -bHead;
        }

        // Camera Follow (matching chanda-truck.rasel.me kh.update!)
        const isPortrait = camera.aspect < 1;
        const dist = isPortrait ? 15 : 13;
        const height = isPortrait ? 7.2 : 5.6;
        const lookAhead = isPortrait ? 7 : 9;
        const lookHeight = isPortrait ? 0.6 : 1.2;

        if (snapCamPendingRef.current) {
          snapCamPendingRef.current = false;
          smoothCamHeading = s.heading;
        } else {
          smoothCamHeading = THREE.MathUtils.damp(smoothCamHeading, s.heading, 2.8, dt);
        }

        const shakeX = s.shakeIntensity > 0 ? (Math.random() - 0.5) * 0.5 * s.shakeIntensity : 0;
        const shakeY = s.shakeIntensity > 0 ? (Math.random() - 0.5) * 0.4 * s.shakeIntensity : 0;

        if (cameraModeRef.current === 'cockpit') {
          _tmpVec.copy(truckRig.cockpitEyeLocal).applyMatrix4(truckRig.group.matrixWorld);
          _tmpVec.x += shakeX * 0.45;
          _tmpVec.y += shakeY * 0.45;
          camera.position.copy(_tmpVec);

          _camFwd.set(Math.sin(s.heading), 0, -Math.cos(s.heading));
          _camTarget.set(s.x, 1.55, s.z).addScaledVector(_camFwd, 22);
          camera.lookAt(_camTarget);
        } else {
          _camFwd.set(Math.sin(smoothCamHeading), 0, -Math.cos(smoothCamHeading));
          _tmpVec.set(s.x + shakeX, height + shakeY, s.z).addScaledVector(_camFwd, -dist);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _tmpVec.x, 4.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _tmpVec.y, 3.6, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _tmpVec.z, 7.2, dt);

          _camTarget.set(s.x, lookHeight, s.z).addScaledVector(_camFwd, lookAhead);
          smoothCamLook.x = THREE.MathUtils.damp(smoothCamLook.x, _camTarget.x, 8, dt);
          smoothCamLook.y = THREE.MathUtils.damp(smoothCamLook.y, _camTarget.y, 5, dt);
          smoothCamLook.z = THREE.MathUtils.damp(smoothCamLook.z, _camTarget.z, 12, dt);
          camera.lookAt(smoothCamLook);
        }

        const targetFov = (isPortrait ? 74 : 58) + (displayKmh / curCfg.vehicle.maxSpeedKmh) * 14;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
          camera.updateProjectionMatrix();
        }
      } else {
        soundEngine.updateEngine(0, curCfg.vehicle.maxSpeedKmh, false, true);
      }

      // Pooled Diesel Exhaust Smoke
      if (mode === 'menu' || (!pausedNow && !s.finished)) {
        smokeSpawnTimer += dt;
        const spawnInterval = mode === 'menu' ? 0.12 : s.gasPressed ? 0.07 : 0.22;
        if (smokeSpawnTimer >= spawnInterval) {
          smokeSpawnTimer = 0;
          const freePuff = smokePool.find((p) => !p.active);
          if (freePuff) {
            _exhaustWorld.copy(truckRig.exhaustTipLocal).applyMatrix4(truckRig.group.matrixWorld);
            freePuff.active = true;
            freePuff.life = 0;
            freePuff.maxLife = 0.75;
            freePuff.vx = (Math.random() - 0.5) * 0.4;
            freePuff.vy = 1.6 + Math.random() * 0.6;
            freePuff.vz = 2.2 + (mode === 'menu' ? 3.5 : Math.abs(s.speedMps) * 0.45);
            freePuff.mesh.position.copy(_exhaustWorld);
            freePuff.mesh.scale.setScalar(0.8);
            freePuff.mesh.visible = true;
          }
        }
        for (const p of smokePool) {
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            p.mesh.visible = false;
          } else {
            const t = p.life / p.maxLife;
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            p.mesh.scale.setScalar(0.8 + t * 2.1);
            p.mat.opacity = 0.42 * (1 - t);
          }
        }
      }

      // Recycle Road Segments Ahead of Truck
      for (const seg of segments) {
        if (seg.z > s.z + 28) {
          seg.z -= SEG_COUNT * SEG_LEN;
          const cx = roadCenterAt(seg.z);
          const angle = roadHeadingAt(seg.z);
          seg.group.position.set(cx, 0, seg.z);
          seg.group.rotation.y = -angle;

          const onBridge = seg.z <= bridgeStartZ && seg.z >= bridgeEndZ;
          seg.ground.material = onBridge ? riverMat : seg.grassMat;
          seg.ground.position.y = onBridge ? -1.8 : -0.04;
          seg.railL.visible = onBridge;
          seg.railR.visible = onBridge;
          seg.propL.visible = !onBridge;
          seg.propR.visible = !onBridge;
          if (seg.pole) seg.pole.visible = !onBridge;
          if (seg.kiln) seg.kiln.visible = !onBridge;
          if (seg.milestone) seg.milestone.visible = !onBridge;
        }
      }

      // Dynamic Sky, Sun & Headlights
      if (mode === 'menu' || s.phase === 'FARM') {
        _skyColor.copy(_cDay);
        sunLight.intensity = 1.75;
      } else if (progress < 0.35) {
        _skyColor.lerpColors(_cDawn, _cDay, progress / 0.35);
        sunLight.intensity = 1.65;
      } else if (isRaining) {
        _skyColor.copy(_cRain);
        sunLight.intensity = 0.85;
      } else if (progress < 0.78) {
        _skyColor.lerpColors(_cDay, _cSunset, (progress - 0.35) / 0.43);
        sunLight.intensity = 1.2;
      } else {
        _skyColor.lerpColors(_cSunset, _cNight, (progress - 0.78) / 0.22);
        sunLight.intensity = 0.5;
      }

      (scene.background as THREE.Color).copy(_skyColor);
      const sceneFog = scene.fog as THREE.FogExp2;
      sceneFog.color.copy(_skyColor);
      sceneFog.density = mode === 'menu' ? 0.0032 : isRaining ? 0.0072 : isNight ? 0.0062 : 0.0036;
      hemiLight.intensity = isNight ? 0.4 : isRaining ? 0.6 : 0.88;

      const hlIntensity = isNight ? 28 : isRaining ? 10 : 0;
      truckRig.headlightSpotL.intensity = hlIntensity;
      truckRig.headlightSpotR.intensity = hlIntensity;
      truckRig.headlightMat.emissiveIntensity = isNight || isRaining ? 1.8 : 0.45;

      sunLight.position.set(truckRig.group.position.x + 22, 36, s.z + 16);
      sunLight.target.position.set(truckRig.group.position.x, 0, s.z - 14);
      sunLight.target.updateMatrixWorld();

      rainLines.visible = isRaining;
      if (isRaining) {
        const pos = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const rx = truckRig.group.position.x + ((i * 37) % 36) - 18;
          const ry = (i * 19 + s.elapsedSeconds * 26) % 16;
          const rz = s.z - ((i * 53) % 44) + 8;
          const dropY = 16 - ry;
          pos.setXYZ(i * 2, rx, dropY, rz);
          pos.setXYZ(i * 2 + 1, rx - 0.15, dropY - 1.1, rz + 0.35);
        }
        pos.needsUpdate = true;
      }

      renderer.render(scene, camera);

      // Sync HUD at ~12Hz
      if (mode === 'playing') {
        hudTick += dt;
        if (hudTick >= 0.08) {
          hudTick = 0;
          const upcoming =
            s.phase === 'HIGHWAY'
              ? s.encounters.find(
                  (e) =>
                    !e.resolved &&
                    e.distanceKm - s.distanceKm <= 2.1 &&
                    e.distanceKm - s.distanceKm >= -0.25
                ) || null
              : null;

          const totalSpentSoFar =
            curCfg.farmPurchaseCost +
            s.chandaPaidTotal +
            s.tollPaidTotal +
            s.finesPaidTotal +
            s.fuelBoughtTotal;
          const costPerKg = s.cargoKg > 0 ? Math.round(totalSpentSoFar / s.cargoKg) : 0;
          const hasExtraFuel = curCfg.upgrades.includes('extra_fuel');
          const maxFuel = curCfg.vehicle.fuelCapacityL + (hasExtraFuel ? 20 : 0);

          const weatherLabel = isNight
            ? 'রাত'
            : isRaining
            ? 'বৃষ্টি ও ঝড়'
            : progress > 0.65
            ? 'সন্ধ্যা'
            : progress > 0.25
            ? 'দুপুর'
            : 'সকাল';

          setHud({
            phase: s.phase,
            distanceKm: s.distanceKm,
            speedKmh: Math.abs(s.speedMps * 3.6),
            fuelL: s.fuelL,
            maxFuelL: maxFuel,
            cargoKg: s.cargoKg,
            cash: s.cash,
            chandaTotal: s.chandaPaidTotal,
            costPerKg,
            progressPct: Math.min(100, (s.distanceKm / curCfg.route.distanceKm) * 100),
            weatherLabel,
            chaseActive: s.chaseActive,
            chaseProgressPct: Math.min(100, (s.chaseSeconds / CHASE_REQUIRED_SECONDS) * 100),
            thiefState: s.thiefState,
            toastText: s.toastText,
            toastColor: s.toastColor,
            upcomingEncounter: upcoming ? { ...upcoming } : null,
            nearFarm: s.phase === 'FARM' && Math.abs(s.z - FARM_Z) < 12,
          });
        }
      }

      if (isSoftwareGl) afterDraw(animate);
      else frameId = requestAnimationFrame(animate);
    };

    if (isSoftwareGl) afterDraw(animate);
    else frameId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const cw = Math.max(320, container.clientWidth || window.innerWidth);
      const ch = Math.max(240, container.clientHeight || window.innerHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      soundEngine.stopEngine();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mode, config.vehicle.id, config.route.id, finishGame, handleEncounterAction, openBuyPanel, showToast]);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const activePrompt =
    mode === 'playing' &&
    hud.phase === 'HIGHWAY' &&
    hud.upcomingEncounter &&
    (hud.upcomingEncounter.type === 'chanda' ||
      hud.upcomingEncounter.type === 'toll' ||
      hud.upcomingEncounter.type === 'fuel_pump') &&
    hud.upcomingEncounter.distanceKm - hud.distanceKm <= 1.15
      ? hud.upcomingEncounter
      : null;

  const warningBanner =
    mode === 'playing' &&
    hud.phase === 'HIGHWAY' &&
    hud.upcomingEncounter &&
    (hud.upcomingEncounter.type === 'railway' || hud.upcomingEncounter.type === 'pothole')
      ? hud.upcomingEncounter
      : null;

  return (
    <div className="relative w-full h-[100dvh] bg-[#1a110b] overflow-hidden select-none">
      {/* Full-Viewport 3D WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {mode === 'playing' && (
        <>
          {/* Warm Espresso Top HUD */}
          <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#1a110b]/92 border-b border-[#f2a03d]/25 text-[#fbeedd]">
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-[#fbeedd]/60">নগদ</span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    hud.cash < 1000 ? 'text-[#e2483d]' : 'text-[#f2a03d]'
                  }`}
                >
                  {formatBDT(hud.cash)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-[#fbeedd]/60">মাল</span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#fbeedd]">
                  {formatNumBn(Math.round(hud.cargoKg))} কেজি
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-1.5">
                <span className="text-xs text-[#fbeedd]/60">কেজিপ্রতি খরচ</span>
                <span className="font-mono text-sm font-bold tabular-nums text-emerald-400">
                  {hud.cargoKg > 0 ? formatBDT(hud.costPerKg) : '৳০'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-[#fbeedd]/60">চাঁদা মোট</span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#e2483d]">
                  {formatBDT(hud.chandaTotal)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Fuel className={`w-4 h-4 ${hud.fuelL < 10 ? 'text-[#e2483d]' : 'text-sky-400'}`} />
                <span className="font-mono text-sm font-bold tabular-nums">
                  {formatNumBn(Math.round(hud.fuelL))} লি.
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-[#f2a03d]" />
                <span className="font-mono text-sm font-bold tabular-nums">
                  {formatNumBn(Math.round(hud.speedKmh))} কিমি/ঘ.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="hidden md:inline text-xs text-[#fbeedd]/70">
                {hud.phase === 'FARM'
                  ? 'গ্রামের ক্ষেত (সবজি লোড)'
                  : `${formatNumBn(hud.distanceKm, 1)} / ${formatNumBn(
                      config.route.distanceKm
                    )} কিমি · ${hud.weatherLabel}`}
              </span>
              <button
                type="button"
                onClick={toggleCameraMode}
                title="ক্যামেরার দৃশ্য বদলান (C)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] border border-[#f2a03d]/25 text-xs font-semibold text-[#fbeedd] whitespace-nowrap transition-colors"
              >
                <Eye className="w-3.5 h-3.5 text-[#f2a03d]" />
                <span className="hidden sm:inline">
                  {cameraMode === 'chase' ? 'বাইরের দৃশ্য' : 'ককপিট'}
                </span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'শব্দ চালু করুন' : 'শব্দ বন্ধ করুন'}
                className="p-2 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] border border-[#f2a03d]/25 text-[#fbeedd] transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onTogglePause}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] border border-[#f2a03d]/25 text-xs font-semibold text-[#fbeedd] whitespace-nowrap transition-colors"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{isPaused ? 'চালু' : 'বিরতি'}</span>
              </button>
            </div>
          </header>

          {/* Route Progress Strip */}
          <div className="relative z-20 w-full h-1.5 bg-[#2a1c13]">
            <div
              className="h-full bg-[#f2a03d] transition-[width] duration-150"
              style={{ width: `${hud.progressPct}%` }}
            />
          </div>

          {/* Farm Arrival Helper Banner */}
          {hud.phase === 'FARM' && !buyModalOpen && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-lg bg-[#142617]/95 border border-emerald-500/60 rounded-xl px-4 py-3 text-[#fbeedd] shadow-xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                <ShoppingBasket className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>
                  {hud.nearFarm
                    ? 'ব্রেক করে ট্রাক থামান — সবজির বাজার খুলে যাবে!'
                    : 'সামনের সবুজ ক্ষেতের পাশে ট্রাক চালিয়ে থামুন ও সবজি কিনুন (W/↑)'}
                </span>
              </div>
              <button
                type="button"
                onClick={openBuyPanel}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0b190d] font-bold text-xs whitespace-nowrap transition-colors"
              >
                সরাসরি সবজি কিনুন
              </button>
            </div>
          )}

          {/* Mastan Chase Escape Meter */}
          {hud.chaseActive && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[90%] max-w-md bg-[#2a120e]/95 border border-[#e2483d] rounded-xl px-4 py-2.5 shadow-xl">
              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                <span className="text-[#e2483d]">মাস্তান বাইক ধাওয়া করছে! ৫০+ গতিতে থাকুন!</span>
                <span className="font-mono text-[#fbeedd] tabular-nums">
                  {formatNumBn(Math.round(hud.chaseProgressPct))}%
                </span>
              </div>
              <div className="w-full h-2 bg-[#1a110b] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#f2a03d] transition-[width] duration-100"
                  style={{ width: `${hud.chaseProgressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Thief Alert Banner */}
          {(hud.thiefState === 'approaching' || hud.thiefState === 'stealing') &&
            hud.phase === 'HIGHWAY' && (
              <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-lg bg-[#3b0f0c]/95 border border-[#e2483d] rounded-xl px-4 py-2.5 shadow-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#fbeedd]">
                  <AlertTriangle className="w-4 h-4 text-[#e2483d] shrink-0" />
                  <span>
                    {hud.thiefState === 'approaching'
                      ? 'রাস্তার পাশ থেকে চোর হেঁটে আসছে! হর্ন (Space / H) দিলে চলে যাবে!'
                      : 'চোর ট্রাক থেকে মাল নামাচ্ছে! তাড়াতে হর্ন (Space / H) দিন!'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={triggerHorn}
                  className="px-3 py-1.5 rounded-lg bg-[#f2a03d] hover:bg-[#f5b056] text-[#1a110b] font-bold text-xs whitespace-nowrap transition-colors"
                >
                  হর্ন দিন
                </button>
              </div>
            )}

          {/* Toast Notification */}
          {hud.toastText &&
            !hud.chaseActive &&
            hud.thiefState !== 'approaching' &&
            hud.thiefState !== 'stealing' &&
            hud.phase === 'HIGHWAY' && (
              <div
                className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-[#1a110b]/92 border text-xs sm:text-sm font-bold shadow-lg text-center max-w-md"
                style={{ borderColor: hud.toastColor, color: hud.toastColor }}
              >
                {hud.toastText}
              </div>
            )}

          {/* Railway / Pothole Warning */}
          {warningBanner && !activePrompt && !hud.chaseActive && (
            <div className="absolute top-28 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2a1c13]/95 border border-[#f2a03d] text-[#fbeedd] shadow-lg max-w-md">
              <AlertTriangle className="w-4 h-4 text-[#f2a03d] shrink-0" />
              <div className="text-xs sm:text-sm font-medium">
                <span className="font-bold text-[#f2a03d]">{warningBanner.labelBn}: </span>
                {warningBanner.dialogueBn}
              </div>
            </div>
          )}

          {/* Farm Buy Vegetables Modal (matching chanda-truck.rasel.me buyPanel) */}
          {buyModalOpen && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#1a110b]/82 p-3 sm:p-5 overflow-y-auto">
              <div className="w-full max-w-2xl bg-[#22160f] border border-[#f2a03d]/45 rounded-2xl p-5 sm:p-6 text-[#fbeedd] shadow-2xl space-y-5 my-auto max-h-[92dvh] overflow-y-auto">
                <div className="border-b border-[#f2a03d]/20 pb-3.5 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#f2a03d]">
                      গ্রামের ক্ষেত — সবজি কিনুন
                    </h2>
                    <p className="text-xs sm:text-sm text-[#fbeedd]/75 mt-0.5">
                      “ভাই, একদম তাজা ক্ষেতের মাল! পছন্দমতো ওজন তুলে ঢাকার পথে রওনা দিন।”
                    </p>
                  </div>
                  <div className="text-right tabular-nums bg-[#1a110b] border border-[#f2a03d]/25 rounded-xl px-3.5 py-2">
                    <span className="text-[11px] text-[#fbeedd]/60 block">হাতে নগদ</span>
                    <span
                      className={`font-mono text-lg font-bold ${
                        remainingCashAfterBuy < 500 ? 'text-[#e2483d]' : 'text-[#f2a03d]'
                      }`}
                    >
                      {formatBDT(remainingCashAfterBuy)}
                    </span>
                  </div>
                </div>

                {/* Custom Multi-Cargo Selector */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <p className="text-xs sm:text-sm text-[#fbeedd]/80 tabular-nums">
                      ট্রাকের লোড:{' '}
                      <strong className="text-[#f2a03d]">
                        {formatNumBn(totalBuyKg)} / {formatNumBn(config.vehicle.capacityKg)} কেজি
                      </strong>{' '}
                      · খরচ {formatBDT(buyFarmCost)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const rem = config.vehicle.capacityKg - totalBuyKg;
                        if (rem > 0) adjustBuyCargo(buyCargoItems[0]?.item.id ?? 'tomato', rem);
                      }}
                      className="px-3 py-1 rounded-lg bg-[#362317] hover:bg-[#462e1e] border border-[#f2a03d]/30 text-xs font-semibold text-[#f2a03d]"
                    >
                      বাকি জায়গা ভরুন
                    </button>
                  </div>

                  <div className="divide-y divide-[#f2a03d]/10 bg-[#1a110b] border border-[#f2a03d]/20 rounded-xl px-3.5">
                    {VEGETABLES.map((veg) => {
                      const qty = cargoMap[veg.id] || 0;
                      return (
                        <div
                          key={veg.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: veg.color }}
                            />
                            <div>
                              <span className="font-bold text-sm text-[#fbeedd]">{veg.nameBn}</span>
                              <span className="text-xs text-[#fbeedd]/60 ml-2 tabular-nums">
                                ক্ষেত {formatBDT(veg.farmPricePerKg)} → বাজার ~
                                {formatBDT(veg.karwanBazarPricePerKg)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 tabular-nums">
                            <button
                              type="button"
                              onClick={() => adjustBuyCargo(veg.id, -50)}
                              disabled={qty <= 0}
                              aria-label={`${veg.nameBn} ৫০ কেজি কমান`}
                              className="w-8 h-8 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] disabled:opacity-35 flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-20 text-center font-mono text-sm font-bold">
                              {formatNumBn(qty)} কেজি
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustBuyCargo(veg.id, 50)}
                              disabled={totalBuyKg + 50 > config.vehicle.capacityKg}
                              aria-label={`${veg.nameBn} ৫০ কেজি বাড়ান`}
                              className="w-8 h-8 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] disabled:opacity-35 flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Upgrades */}
                <div>
                  <h3 className="text-xs font-bold text-[#f2a03d] mb-2">হাইওয়ে প্রস্তুতি (ঐচ্ছিক)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {UPGRADES.map((u) => {
                      const checked = selectedUpgrades.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleUpgrade(u.id)}
                          className={`text-left p-3 rounded-xl border flex items-start justify-between gap-2 transition-colors ${
                            checked
                              ? 'bg-[#362317] border-[#f2a03d]'
                              : 'bg-[#1a110b] border-[#f2a03d]/20 hover:border-[#f2a03d]/45'
                          }`}
                        >
                          <div>
                            <p className="font-bold text-xs sm:text-sm">{u.nameBn}</p>
                            <p className="text-[11px] text-[#fbeedd]/70 mt-0.5">{u.descriptionBn}</p>
                            <p className="font-mono text-xs font-bold text-[#f2a03d] mt-1 tabular-nums">
                              {formatBDT(u.cost)}
                            </p>
                          </div>
                          <div
                            className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border ${
                              checked
                                ? 'bg-[#f2a03d] border-[#f2a03d] text-[#1a110b]'
                                : 'border-[#f2a03d]/35'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#f2a03d]/20">
                  <button
                    type="button"
                    onClick={() => {
                      buyModalOpenRef.current = false;
                      setBuyModalOpen(false);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#1a110b] hover:bg-[#2a1c13] border border-[#f2a03d]/25 text-xs font-semibold text-[#fbeedd]"
                  >
                    পরে কিনব
                  </button>
                  <button
                    type="button"
                    disabled={totalBuyKg < 50 || remainingCashAfterBuy < 500}
                    onClick={departOntoHighway}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#f2a03d] hover:bg-[#f5b056] disabled:bg-[#3a271b] disabled:text-[#fbeedd]/40 text-[#1a110b] font-bold text-sm transition-colors"
                  >
                    <span>শহরের দিকে রওনা</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Highway Checkpoint Card */}
          {activePrompt && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-xl bg-[#1a110b]/95 border border-[#f2a03d]/60 rounded-2xl p-4 shadow-2xl text-[#fbeedd]">
              <div className="flex items-start justify-between gap-4 mb-2">
                <div>
                  <p className="text-xs font-semibold text-[#f2a03d]">
                    {activePrompt.type === 'chanda'
                      ? 'চাঁদার ব্যারিকেড'
                      : activePrompt.type === 'toll'
                      ? 'সরকারি সেতু টোল'
                      : 'হাইওয়ে ফুয়েল পাম্প'}
                    {' · '}
                    {formatNumBn(Math.max(0, activePrompt.distanceKm - hud.distanceKm), 1)} কিমি সামনে
                  </p>
                  <h3 className="text-base sm:text-lg font-bold mt-0.5">{activePrompt.labelBn}</h3>
                </div>
                {activePrompt.type !== 'fuel_pump' && (
                  <div className="text-right shrink-0">
                    <span className="text-xs text-[#fbeedd]/60 block">দাবি</span>
                    <span className="font-mono text-lg font-bold text-[#f2a03d] tabular-nums">
                      {formatBDT(activePrompt.baseFee)}
                    </span>
                  </div>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#fbeedd]/80 mb-3 leading-relaxed">
                “{activePrompt.dialogueBn}”
              </p>

              {activePrompt.type === 'chanda' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEncounterAction('pay')}
                    className="px-3 py-2.5 rounded-lg bg-[#f2a03d] hover:bg-[#f5b056] text-[#1a110b] text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
                  >
                    ১. চাঁদা দিন ({formatBDT(activePrompt.baseFee)})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEncounterAction('ram')}
                    className="px-3 py-2.5 rounded-lg bg-[#e2483d] hover:bg-[#ef5b50] text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
                  >
                    ২. ব্যারিকেড ভাঙুন! (৫০+)
                  </button>
                  <button
                    type="button"
                    disabled={simRef.current.negotiateUsedIds.has(activePrompt.id)}
                    onClick={() => handleEncounterAction('negotiate')}
                    className="px-3 py-2.5 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] border border-[#f2a03d]/30 disabled:opacity-40 text-[#fbeedd] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
                  >
                    ৩. মিষ্টি কথায় কমান
                  </button>
                </div>
              )}

              {activePrompt.type === 'toll' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEncounterAction('pay')}
                    className="px-3 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
                  >
                    ১. টোল দিন ({formatBDT(activePrompt.baseFee)})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEncounterAction('skip_toll')}
                    className="px-3 py-2.5 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] border border-[#e2483d]/40 text-[#fbeedd] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
                  >
                    টোল না দিয়ে পার হওয়ার চেষ্টা
                  </button>
                </div>
              )}

              {activePrompt.type === 'fuel_pump' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEncounterAction('refuel_half')}
                    className="px-3 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
                  >
                    ১৫ লিটার নিন
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEncounterAction('refuel_full')}
                    className="px-3 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
                  >
                    ফুল ট্যাংক করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEncounterAction('skip_fuel')}
                    className="px-3 py-2.5 rounded-lg bg-[#2a1c13] hover:bg-[#3a271b] text-[#fbeedd] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
                  >
                    এগিয়ে যান
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Pause Overlay */}
          {isPaused && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#1a110b]/85 p-4">
              <div className="w-full max-w-sm bg-[#241811] border border-[#f2a03d]/40 rounded-2xl p-6 text-center text-[#fbeedd] shadow-2xl">
                <h2 className="text-2xl font-bold mb-2">যাত্রা বিরতি</h2>
                <p className="text-sm text-[#fbeedd]/70 mb-6">
                  রাস্তার পাশে ট্রাক থামিয়ে চা-বিরতি নিচ্ছেন।
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="w-full py-3 px-4 rounded-xl bg-[#f2a03d] hover:bg-[#f5b056] text-[#1a110b] font-bold text-sm transition-colors"
                  >
                    আবার চালানো শুরু করুন
                  </button>
                  <button
                    type="button"
                    onClick={onExitToMenu}
                    className="w-full py-3 px-4 rounded-xl bg-[#1a110b] hover:bg-[#2f2017] border border-[#f2a03d]/25 text-[#fbeedd] font-semibold text-sm transition-colors"
                  >
                    মূল মেনুতে ফিরে যান
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Controls */}
          <div className="absolute bottom-4 inset-x-4 z-20 flex items-end justify-between pointer-events-none">
            <div className="flex flex-col items-start gap-2 pointer-events-auto">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="বামে মোড় নিন"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    simRef.current.leftPressed = true;
                  }}
                  onPointerUp={() => {
                    simRef.current.leftPressed = false;
                  }}
                  onPointerLeave={() => {
                    simRef.current.leftPressed = false;
                  }}
                  onPointerCancel={() => {
                    simRef.current.leftPressed = false;
                  }}
                  className="arcade-pedal w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#1a110b]/90 hover:bg-[#2a1c13] active:scale-95 border border-[#f2a03d]/40 text-[#fbeedd] flex items-center justify-center shadow-lg transition-transform"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  aria-label="ডানে মোড় নিন"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    simRef.current.rightPressed = true;
                  }}
                  onPointerUp={() => {
                    simRef.current.rightPressed = false;
                  }}
                  onPointerLeave={() => {
                    simRef.current.rightPressed = false;
                  }}
                  onPointerCancel={() => {
                    simRef.current.rightPressed = false;
                  }}
                  className="arcade-pedal w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#1a110b]/90 hover:bg-[#2a1c13] active:scale-95 border border-[#f2a03d]/40 text-[#fbeedd] flex items-center justify-center shadow-lg transition-transform"
                >
                  <ArrowRight className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    triggerHorn();
                  }}
                  className="arcade-pedal h-14 sm:h-16 px-4 rounded-2xl bg-[#f2a03d] hover:bg-[#f5b056] active:scale-95 text-[#1a110b] font-bold text-sm shadow-lg flex items-center gap-2 transition-transform"
                >
                  <Megaphone className="w-5 h-5" />
                  <span className="hidden sm:inline whitespace-nowrap">হর্ন</span>
                </button>
              </div>
              <p className="hidden md:block text-xs text-[#fbeedd]/85 bg-[#1a110b]/85 border border-[#f2a03d]/20 px-2.5 py-1 rounded-md">
                কিবোর্ড: W/↑ গ্যাস · S/↓ ব্রেক ও রিভার্স · A/← বামে · D/→ ডানে · Space/H হর্ন · C ক্যামেরা · ১/২/৩ সিদ্ধান্ত
              </p>
            </div>

            <div className="flex items-center gap-3 pointer-events-auto">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundEngine.unlock();
                  simRef.current.brakePressed = true;
                }}
                onPointerUp={() => {
                  simRef.current.brakePressed = false;
                }}
                onPointerLeave={() => {
                  simRef.current.brakePressed = false;
                }}
                onPointerCancel={() => {
                  simRef.current.brakePressed = false;
                }}
                className="arcade-pedal w-16 h-20 sm:w-20 sm:h-24 rounded-2xl bg-[#e2483d]/95 hover:bg-[#ef5b50] active:scale-95 border-2 border-rose-300/40 text-white font-bold text-sm shadow-xl flex flex-col items-center justify-center transition-transform"
              >
                <span>ব্রেক</span>
                <span className="text-[11px] opacity-80 mt-0.5">S / ↓</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundEngine.unlock();
                  simRef.current.gasPressed = true;
                }}
                onPointerUp={() => {
                  simRef.current.gasPressed = false;
                }}
                onPointerLeave={() => {
                  simRef.current.gasPressed = false;
                }}
                onPointerCancel={() => {
                  simRef.current.gasPressed = false;
                }}
                className="arcade-pedal w-20 h-24 sm:w-24 sm:h-28 rounded-2xl bg-emerald-600/95 hover:bg-emerald-500 active:scale-95 border-2 border-emerald-300/40 text-white font-bold text-base shadow-xl flex flex-col items-center justify-center transition-transform"
              >
                <span>গ্যাস</span>
                <span className="text-[11px] opacity-85 mt-0.5">W / ↑</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
