import { useCallback, useEffect, useMemo, useState } from 'react';
import { Game3DView } from './components/Game3DView';
import { MenuOverlay } from './components/MenuOverlay';
import { TripSummary } from './components/TripSummary';
import { ROUTES, STARTING_CAPITAL, VEGETABLES, VEHICLES } from './data/gameData';
import { GameScreen, SavedTripRecord, TripConfig, TripStats, VehicleId } from './types/game';

const STORAGE_KEY = 'chanda_truck_3d_history_v1';

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [previewVehicleId, setPreviewVehicleId] = useState<VehicleId>('open');
  const [tripConfig, setTripConfig] = useState<TripConfig | null>(null);
  const [tripStats, setTripStats] = useState<TripStats | null>(null);
  const [tripRunId, setTripRunId] = useState<number>(1);

  const [recentTrips, setRecentTrips] = useState<SavedTripRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedTripRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recentTrips));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentTrips]);

  const previewVehicle = VEHICLES.find((v) => v.id === previewVehicleId) ?? VEHICLES[0];
  const menuPreviewConfig = useMemo<TripConfig>(
    () => ({
      route: ROUTES[1],
      vehicle: previewVehicle,
      cargoItems: [
        { item: VEGETABLES[0], kg: 250 },
        { item: VEGETABLES[3], kg: 250 },
        { item: VEGETABLES[6], kg: 200 },
      ],
      totalCargoKg: 700,
      farmPurchaseCost: 0,
      avgFarmPricePerKg: 20,
      avgMarketBasePricePerKg: 58,
      upgrades: [],
      startingCash: STARTING_CAPITAL,
    }),
    [previewVehicle]
  );

  const noop = useCallback(() => {}, []);

  const handleStartTrip = useCallback((config: TripConfig) => {
    setTripConfig(config);
    setTripStats(null);
    setTripRunId((n) => n + 1);
    setScreen('PLAYING');
  }, []);

  const handleTripComplete = useCallback((stats: TripStats, finalizedConfig: TripConfig) => {
    setTripConfig(finalizedConfig);
    setTripStats(stats);
    setScreen(stats.endReason === 'arrived' ? 'TRIP_SUMMARY' : 'GAME_OVER');

    const cargoSummary =
      finalizedConfig.cargoItems.length === 0
        ? 'সবজি'
        : finalizedConfig.cargoItems.length > 2
        ? `${finalizedConfig.cargoItems[0].item.nameBn} ও আরও ${finalizedConfig.cargoItems.length - 1}টি`
        : finalizedConfig.cargoItems.map((c) => c.item.nameBn).join(', ');

    const record: SavedTripRecord = {
      id: `${Date.now()}`,
      dateLabel: new Date().toLocaleDateString('bn-BD'),
      routeName: finalizedConfig.route.nameBn,
      vehicleName: `${finalizedConfig.vehicle.nameBn} (${finalizedConfig.vehicle.nickname})`,
      cargoSummary,
      cargoDeliveredKg: stats.cargoRemainingKg,
      chandaPaid: stats.chandaPaidTotal,
      netProfit: stats.netProfit,
    };
    setRecentTrips((prev) => [record, ...prev].slice(0, 8));
  }, []);

  const handleTogglePause = useCallback(() => {
    setScreen((prev) => (prev === 'PAUSED' ? 'PLAYING' : 'PAUSED'));
  }, []);

  const handleExitToMenu = useCallback(() => {
    setScreen('TITLE_MENU');
  }, []);

  if (screen === 'TITLE_MENU') {
    return (
      <div className="relative min-h-screen w-full bg-[#1a110b]">
        <div className="fixed inset-0 z-0 pointer-events-none">
          <Game3DView
            key={`preview-${previewVehicleId}`}
            mode="menu"
            config={menuPreviewConfig}
            isPaused={false}
            onTogglePause={noop}
            onComplete={noop}
            onExitToMenu={noop}
          />
        </div>
        <MenuOverlay
          selectedVehicleId={previewVehicleId}
          onSelectVehicle={setPreviewVehicleId}
          onStartTrip={handleStartTrip}
          recentTrips={recentTrips}
          onClearHistory={() => setRecentTrips([])}
        />
      </div>
    );
  }

  if ((screen === 'PLAYING' || screen === 'PAUSED') && tripConfig) {
    return (
      <Game3DView
        key={tripRunId}
        mode="playing"
        config={tripConfig}
        isPaused={screen === 'PAUSED'}
        onTogglePause={handleTogglePause}
        onComplete={handleTripComplete}
        onExitToMenu={handleExitToMenu}
      />
    );
  }

  if ((screen === 'TRIP_SUMMARY' || screen === 'GAME_OVER') && tripConfig && tripStats) {
    return (
      <TripSummary
        config={tripConfig}
        stats={tripStats}
        onPlayAgain={() =>
          handleStartTrip({
            ...tripConfig,
            cargoItems: [],
            totalCargoKg: 0,
            farmPurchaseCost: 0,
            upgrades: [],
            startingCash: STARTING_CAPITAL - tripConfig.vehicle.rentCost,
          })
        }
        onBackHome={() => setScreen('TITLE_MENU')}
      />
    );
  }

  return null;
}
