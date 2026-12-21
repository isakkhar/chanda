import React, { useMemo, useState } from 'react';
import { ArrowRight, Eye, EyeOff, MapPin, RotateCcw, Truck } from 'lucide-react';
import {
  RAM_SPEED_KMH,
  CHASE_REQUIRED_SECONDS,
  TOLL_MAX_SPEED_KMH,
  ROUTES,
  STARTING_CAPITAL,
  VEGETABLES,
  VEHICLES,
  formatBDT,
  formatNumBn,
} from '../data/gameData';
import { renderVehicleThumbnails } from '../three/models';
import { RouteId, SavedTripRecord, TripConfig, VehicleId } from '../types/game';

interface MenuOverlayProps {
  selectedVehicleId: VehicleId;
  onSelectVehicle: (id: VehicleId) => void;
  onStartTrip: (config: TripConfig) => void;
  recentTrips: SavedTripRecord[];
  onClearHistory: () => void;
}

export const MenuOverlay: React.FC<MenuOverlayProps> = ({
  selectedVehicleId,
  onSelectVehicle,
  onStartTrip,
  recentTrips,
  onClearHistory,
}) => {
  const [selectedRouteId, setSelectedRouteId] = useState<RouteId>('jessore');
  const [previewOnly, setPreviewOnly] = useState(false);

  const thumbnails = useMemo(() => {
    const sampleCargo = [
      { item: VEGETABLES[0], kg: 200 },
      { item: VEGETABLES[3], kg: 200 },
      { item: VEGETABLES[6], kg: 200 },
    ];
    return renderVehicleThumbnails(VEHICLES, sampleCargo);
  }, []);

  const route = ROUTES.find((r) => r.id === selectedRouteId) ?? ROUTES[1];
  const vehicle = VEHICLES.find((v) => v.id === selectedVehicleId) ?? VEHICLES[0];

  const handleLaunch = () => {
    const startingCash = STARTING_CAPITAL - vehicle.rentCost;
    onStartTrip({
      route,
      vehicle,
      cargoItems: [],
      totalCargoKg: 0,
      farmPurchaseCost: 0,
      avgFarmPricePerKg: 0,
      avgMarketBasePricePerKg: 58,
      upgrades: [],
      startingCash,
    });
  };

  return (
    <div className="relative z-20 min-h-screen w-full overflow-y-auto py-6 px-4 flex flex-col items-center justify-center bg-[#1a110b]/55">
      <div className="w-full max-w-3xl mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setPreviewOnly((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1a110b]/92 hover:bg-[#2a1c13] border border-[#f2a03d]/40 text-xs font-bold text-[#f2a03d] shadow-lg transition-colors"
        >
          {previewOnly ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          <span>{previewOnly ? 'মেনু কার্ড দেখুন' : '৩ডি ট্রাক ও রাস্তা দেখুন'}</span>
        </button>

        {previewOnly && (
          <button
            type="button"
            onClick={handleLaunch}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#f2a03d] hover:bg-[#f5b056] text-[#1a110b] font-bold text-xs shadow-lg transition-colors"
          >
            <span>খেলা শুরু</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {!previewOnly && (
        <div className="w-full max-w-3xl bg-[#22160f]/95 border border-[#f2a03d]/30 rounded-2xl p-6 sm:p-7 text-[#fbeedd] shadow-2xl space-y-6">
          {/* Header */}
          <div className="border-b border-[#f2a03d]/20 pb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 text-[#f2a03d]">
                <Truck className="w-7 h-7" />
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#fbeedd]">
                  সবজির ট্রাক
                </h1>
              </div>
              <p className="mt-1.5 text-sm sm:text-base text-[#fbeedd]/80">
                ক্ষেতে সস্তা, বাজারে আগুন — মাঝের রাস্তাটা একবার নিজে চালিয়ে দেখুন।
              </p>
            </div>
            <div className="text-right tabular-nums bg-[#1a110b] border border-[#f2a03d]/25 rounded-xl px-4 py-2">
              <span className="text-xs text-[#fbeedd]/60 block">হাতে পুঁজি</span>
              <span className="font-mono text-lg font-bold text-[#f2a03d]">
                {formatBDT(STARTING_CAPITAL - vehicle.rentCost)}
              </span>
            </div>
          </div>

          {/* How to play */}
          <section>
            <h2 className="text-sm font-bold text-[#f2a03d] mb-2">কীভাবে খেলবেন</h2>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#fbeedd]/80 leading-relaxed">
              <li>
                • ট্রাক চালিয়ে গ্রামের ক্ষেতের পাশের সবুজ জায়গায় থামুন এবং নিজের ইচ্ছেমতো সবজি কিনুন।
              </li>
              <li>
                • ঢাকা কাওরান বাজারের পথে রওনা দিন; W/↑ গ্যাস, S/↓ ব্রেক ও রিভার্স, A/D স্টিয়ারিং, Space/H হর্ন।
              </li>
              <li>
                • চাঁদার ব্যারিকেড: থেমে চাঁদা দিন, অথবা {formatNumBn(RAM_SPEED_KMH)}+ কিমি গতিতে ভেঙে টানা {formatNumBn(CHASE_REQUIRED_SECONDS)} সেকেন্ড পালিয়ে বাঁচুন!
              </li>
              <li>
                • সেতুর টোল প্লাজায় {formatNumBn(TOLL_MAX_SPEED_KMH)} কিমি/ঘণ্টার নিচে নামুন; উল্টো দিকের বাস-ট্রাক ও রেলক্রসিং থেকে সাবধান!
              </li>
            </ul>
          </section>

          {/* Vehicle Selection with live 3D thumbnails */}
          <section>
            <h2 className="text-sm font-bold text-[#f2a03d] mb-2.5">কোন গাড়ি চালাবেন?</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {VEHICLES.map((v) => {
                const active = v.id === selectedVehicleId;
                const thumb = thumbnails[v.id];
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVehicle(v.id)}
                    className={`text-left rounded-xl border overflow-hidden transition-colors flex flex-col ${
                      active
                        ? 'bg-[#362317] border-[#f2a03d] text-[#fbeedd]'
                        : 'bg-[#1a110b] border-[#f2a03d]/20 hover:border-[#f2a03d]/55 text-[#fbeedd]/85'
                    }`}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={v.nameBn}
                        className="w-full h-28 object-cover border-b border-[#f2a03d]/15"
                      />
                    ) : (
                      <div className="w-full h-28 bg-[#2a1c13] flex items-center justify-center border-b border-[#f2a03d]/15">
                        <Truck className="w-10 h-10 text-[#f2a03d]/60" />
                      </div>
                    )}
                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="font-bold text-base text-[#fbeedd]">{v.nameBn}</p>
                        <p className="text-xs text-[#fbeedd]/70 mt-1 leading-snug">{v.aboutBn}</p>
                      </div>
                      <div className="mt-2.5 pt-2 border-t border-[#f2a03d]/15 text-[11px] text-[#f2a03d] font-semibold tabular-nums">
                        {formatNumBn(v.capacityKg)} কেজি · সর্বোচ্চ {formatNumBn(v.maxSpeedKmh)} কিমি/ঘ.
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Route Selection */}
          <section>
            <h2 className="text-sm font-bold text-[#f2a03d] mb-2.5">কোথা থেকে রওনা দেবেন?</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ROUTES.map((r) => {
                const active = r.id === selectedRouteId;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRouteId(r.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#362317] border-[#f2a03d] text-[#fbeedd]'
                        : 'bg-[#1a110b] border-[#f2a03d]/20 hover:border-[#f2a03d]/50 text-[#fbeedd]/85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-[#f2a03d] mb-1 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <MapPin className="w-3.5 h-3.5" />
                        {r.difficultyLabel} · {formatNumBn(r.distanceKm)} কিমি
                      </span>
                      <span>চাঁদা {formatNumBn(r.chandaSpotsCount)}টি</span>
                    </div>
                    <p className="font-bold text-sm sm:text-base">{r.nameBn}</p>
                    <p className="text-xs text-[#fbeedd]/70 mt-1">{r.pathBn}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Launch Action */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#f2a03d]/20">
            <p className="text-xs text-[#fbeedd]/75">
              নির্বাচিত: <strong className="text-[#f2a03d]">{vehicle.nameBn}</strong> · রুট: {route.nameBn}
            </p>
            <button
              type="button"
              onClick={handleLaunch}
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#f2a03d] hover:bg-[#f5b056] text-[#1a110b] font-bold text-base shadow-lg transition-colors"
            >
              <span>খেলা শুরু</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>

          {/* Controls Legend */}
          <p className="text-[11px] text-[#fbeedd]/60 text-center">
            W/↑ গ্যাস · S/↓ ব্রেক ও রিভার্স · A/← বা D/→ স্টিয়ারিং · Space/H হর্ন · C ক্যামেরা · P/Esc বিরতি
          </p>

          {/* Recent Trip History */}
          {recentTrips.length > 0 && (
            <section className="pt-4 border-t border-[#f2a03d]/20">
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-xs font-bold text-[#f2a03d]">আগের ট্রিপের হিসাব</h2>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1 text-xs text-[#fbeedd]/60 hover:text-[#e2483d]"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>মুছুন</span>
                </button>
              </div>
              <div className="space-y-1.5 text-xs tabular-nums">
                {recentTrips.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-[#1a110b] border border-[#f2a03d]/15 rounded-lg px-3 py-2"
                  >
                    <div>
                      <span className="font-bold text-[#fbeedd]">{t.routeName}</span>
                      <span className="text-[#fbeedd]/60 ml-2">
                        {t.cargoSummary} ({formatNumBn(t.cargoDeliveredKg)} কেজি)
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-[#f2a03d]">চাঁদা {formatBDT(t.chandaPaid)}</span>
                      <span
                        className={`font-bold ${
                          t.netProfit >= 0 ? 'text-emerald-400' : 'text-[#e2483d]'
                        }`}
                      >
                        {formatBDT(t.netProfit)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
