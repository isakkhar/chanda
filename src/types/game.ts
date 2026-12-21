export type GameScreen =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'TRIP_SUMMARY'
  | 'GAME_OVER';

export type VehicleId = 'open' | 'covered' | 'pickup';

export interface VehicleSpec {
  id: VehicleId;
  nameBn: string;
  nickname: string;
  aboutBn: string;
  prosBn: string;
  backSlogan: string;
  capacityKg: number;
  maxSpeedKmh: number;
  acceleration: number;
  braking: number;
  steerSpeed: number;
  fuelCapacityL: number;
  fuelBurnPerKm: number;
  chandaFactor: number;
  feeFactor: number;
  ramPower: number;
  primaryColor: string;
  accentColor: string;
  rentCost: number;
}

export type RouteId = 'jessore' | 'rajshahi' | 'rangpur' | 'faridpur';

export interface RouteSpec {
  id: RouteId;
  nameBn: string;
  pathBn: string;
  bridgeName: string;
  distanceKm: number;
  difficultyLabel: string;
  difficultyLevel: 1 | 2 | 3;
  tollFeeBase: number;
  chandaSpotsCount: number;
  potholeCount: number;
  railCrossings: number;
  trafficDensity: number;
}

export interface VegetableItem {
  id: string;
  nameBn: string;
  farmPricePerKg: number;
  karwanBazarPricePerKg: number;
  color: string;
}

export interface CargoSelection {
  item: VegetableItem;
  kg: number;
}

export type UpgradeId = 'hydraulic_horn' | 'steel_bumper' | 'extra_fuel' | 'tea_fund';

export interface UpgradeSpec {
  id: UpgradeId;
  nameBn: string;
  descriptionBn: string;
  cost: number;
}

export type EncounterType = 'chanda' | 'toll' | 'railway' | 'pothole' | 'fuel_pump';

export interface RoadEncounter {
  id: string;
  type: EncounterType;
  distanceKm: number;
  laneOffset: number; // -1..1 across road width
  labelBn: string;
  dialogueBn: string;
  baseFee: number;
  resolved: boolean;
  outcome?: 'paid' | 'rammed' | 'negotiated' | 'dodged' | 'hit' | 'refueled' | 'fined';
  trainTimer?: number;
  trainActive?: boolean;
}

export type TrafficKind = 'bus' | 'opposite_truck' | 'cng' | 'car' | 'micro' | 'nosimon';

export interface TripConfig {
  route: RouteSpec;
  vehicle: VehicleSpec;
  cargoItems: CargoSelection[];
  totalCargoKg: number;
  farmPurchaseCost: number;
  avgFarmPricePerKg: number;
  avgMarketBasePricePerKg: number;
  upgrades: UpgradeId[];
  startingCash: number;
}

export interface TripStats {
  distanceCoveredKm: number;
  cargoRemainingKg: number;
  cargoSpoiledKg: number;
  cashRemaining: number;
  chandaPaidTotal: number;
  chandaSpotsCleared: number;
  chandaBarricadesRammed: number;
  chasesEscaped: number;
  tollPaidTotal: number;
  finesPaidTotal: number;
  fuelBoughtTotal: number;
  fuelRemainingL: number;
  potholesHit: number;
  trafficCollisions: number;
  elapsedSeconds: number;
  marketSalePricePerKg: number;
  grossRevenue: number;
  netProfit: number;
  endReason?: 'arrived' | 'crash' | 'toll_seized' | 'no_fuel' | 'bankrupt' | 'cargo_destroyed';
}

export interface SavedTripRecord {
  id: string;
  dateLabel: string;
  routeName: string;
  vehicleName: string;
  cargoSummary: string;
  cargoDeliveredKg: number;
  chandaPaid: number;
  netProfit: number;
}
