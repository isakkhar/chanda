import React from 'react';
import { RotateCcw, Map } from 'lucide-react';
import { formatBDT, formatNumBn } from '../data/gameData';
import { TripConfig, TripStats } from '../types/game';

interface TripSummaryProps {
  config: TripConfig;
  stats: TripStats;
  onPlayAgain: () => void;
  onBackHome: () => void;
}

export const TripSummary: React.FC<TripSummaryProps> = ({
  config,
  stats,
  onPlayAgain,
  onBackHome,
}) => {
  const arrived = stats.endReason === 'arrived';

  const getFailureHeadline = () => {
    if (stats.endReason === 'crash') return 'সংঘর্ষে যাত্রা শেষ — মাল পৌঁছায়নি';
    if (stats.endReason === 'toll_seized') return 'টোল প্লাজায় ট্রাক জব্দ — মাল পৌঁছায়নি';
    if (stats.endReason === 'no_fuel') return 'মাঝপথে ডিজেল শেষ!';
    if (stats.endReason === 'cargo_destroyed') return 'সব মালামাল পথেই নষ্ট হয়ে গেছে!';
    if (stats.endReason === 'bankrupt') return 'হাতের সব টাকা শেষ — যাত্রা বাতিল!';
    return 'যাত্রা সম্পন্ন হয়নি';
  };

  const extraHighwayCost =
    stats.chandaPaidTotal + stats.tollPaidTotal + stats.finesPaidTotal + stats.fuelBoughtTotal;
  const avgFarm = Math.round(config.avgFarmPricePerKg);
  const priceJump = stats.marketSalePricePerKg - avgFarm;
  const cargoNames = config.cargoItems.map((c) => c.item.nameBn).join(', ');

  return (
    <div className="min-h-screen bg-[#1a110b] text-[#fbeedd] py-10 px-4 sm:px-6 flex justify-center items-start">
      <div className="w-full max-w-3xl bg-[#22160f] border border-[#f2a03d]/35 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="border-b border-[#f2a03d]/20 pb-6 mb-6">
          <p className="text-xs font-semibold text-[#f2a03d] mb-1">
            {config.route.nameBn} · {config.vehicle.nameBn} ({config.vehicle.nickname})
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#fbeedd]">
            {arrived
              ? stats.cargoRemainingKg > 0
                ? `কাওরান বাজারে পৌঁছেছেন — ${formatNumBn(stats.cargoRemainingKg)} কেজি মাল ডেলিভারি`
                : 'কাওরান বাজারে পৌঁছেছেন — কিন্তু ট্রাক খালি'
              : getFailureHeadline()}
          </h1>
          <p className="text-sm text-[#fbeedd]/75 mt-2">
            মালামাল: {cargoNames} · মোট দূরত্ব {formatNumBn(stats.distanceCoveredKm, 1)} কিমি
          </p>
        </div>

        {/* 4 Key Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-[#f2a03d]/20 tabular-nums">
          <div>
            <p className="text-xs text-[#fbeedd]/60">চাঁদা মোট</p>
            <p className="font-mono text-xl font-bold text-[#f2a03d] mt-1">
              {formatBDT(stats.chandaPaidTotal)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#fbeedd]/60">টোল ও জরিমানা</p>
            <p className="font-mono text-xl font-bold text-[#fbeedd] mt-1">
              {formatBDT(stats.tollPaidTotal + stats.finesPaidTotal)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#fbeedd]/60">পথে নষ্ট মাল</p>
            <p className="font-mono text-xl font-bold text-[#e2483d] mt-1">
              {formatNumBn(stats.cargoSpoiledKg)} কেজি
            </p>
          </div>
          <div>
            <p className="text-xs text-[#fbeedd]/60">নিট লাভ / ক্ষতি</p>
            <p
              className={`font-mono text-xl font-bold mt-1 ${
                stats.netProfit >= 0 ? 'text-emerald-400' : 'text-[#e2483d]'
              }`}
            >
              {formatBDT(stats.netProfit)}
            </p>
          </div>
        </div>

        {arrived && (
          <div className="my-6 bg-[#1a110b] border border-[#f2a03d]/25 rounded-xl p-5">
            <h2 className="text-base font-bold text-[#f2a03d] mb-2">
              ক্ষেতের {formatBDT(avgFarm)} দামের সবজি কীভাবে {formatBDT(stats.marketSalePricePerKg)} হলো?
            </h2>
            <p className="text-sm text-[#fbeedd]/80 leading-relaxed mb-4">
              ক্ষেতে কেনা ছিল প্রতি কেজি গড়ে {formatBDT(avgFarm)}। পথে{' '}
              {formatBDT(stats.chandaPaidTotal)} চাঁদা, {formatBDT(stats.tollPaidTotal)} টোল, ও{' '}
              {formatNumBn(stats.cargoSpoiledKg)} কেজি নষ্ট মালের ক্ষতি মিলিয়ে কাওরান বাজারে
              কেজিপ্রতি +{formatBDT(priceJump)} বেড়েছে!
            </p>

            <div className="grid grid-cols-3 gap-2.5 text-xs tabular-nums">
              <div className="bg-[#22160f] border border-[#f2a03d]/20 rounded-lg p-3">
                <span className="text-[#fbeedd]/60 block">ক্ষেতের দর</span>
                <span className="font-mono font-bold text-sm text-emerald-400">
                  {formatBDT(avgFarm)}/কেজি
                </span>
              </div>
              <div className="bg-[#22160f] border border-[#f2a03d]/20 rounded-lg p-3">
                <span className="text-[#fbeedd]/60 block">রাস্তার বাড়তি খরচ</span>
                <span className="font-mono font-bold text-sm text-[#f2a03d]">
                  {formatBDT(extraHighwayCost)}
                </span>
              </div>
              <div className="bg-[#22160f] border border-[#f2a03d]/20 rounded-lg p-3">
                <span className="text-[#fbeedd]/60 block">কাওরান বাজার দর</span>
                <span className="font-mono font-bold text-sm text-[#e2483d]">
                  {formatBDT(stats.marketSalePricePerKg)}/কেজি
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Itemized Receipt Table */}
        <div className="space-y-2.5 text-sm tabular-nums mb-8">
          <h3 className="text-base font-bold text-[#f2a03d] mb-2">যাত্রার পূর্ণ হিসাব</h3>
          <div className="flex justify-between py-1.5 border-b border-[#f2a03d]/10">
            <span className="text-[#fbeedd]/75">
              মোট বিক্রয় ({formatNumBn(stats.cargoRemainingKg)} কেজি × গড়{' '}
              {formatBDT(stats.marketSalePricePerKg)})
            </span>
            <span className="font-mono font-bold text-emerald-400">
              +{formatBDT(stats.grossRevenue)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#f2a03d]/10">
            <span className="text-[#fbeedd]/75">
              ক্ষেত থেকে মালামাল ক্রয় ({formatNumBn(config.totalCargoKg)} কেজি)
            </span>
            <span className="font-mono">-{formatBDT(config.farmPurchaseCost)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#f2a03d]/10">
            <span className="text-[#fbeedd]/75">ট্রাক ভাড়া ({config.vehicle.nameBn})</span>
            <span className="font-mono">-{formatBDT(config.vehicle.rentCost)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#f2a03d]/10">
            <span className="text-[#fbeedd]/75">
              চাঁদা পরিশোধ ({formatNumBn(stats.chandaBarricadesRammed)}টি ভাঙা ·{' '}
              {formatNumBn(stats.chasesEscaped)} বার ধাওয়ায় পালানো)
            </span>
            <span className="font-mono text-[#f2a03d]">-{formatBDT(stats.chandaPaidTotal)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#f2a03d]/10">
            <span className="text-[#fbeedd]/75">সরকারি সেতু টোল</span>
            <span className="font-mono">-{formatBDT(stats.tollPaidTotal)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#f2a03d]/10">
            <span className="text-[#fbeedd]/75">
              জরিমানা ({formatNumBn(stats.trafficCollisions)}টি ধাক্কা) ও ডিজেল
            </span>
            <span className="font-mono text-[#e2483d]">
              -{formatBDT(stats.finesPaidTotal + stats.fuelBoughtTotal)}
            </span>
          </div>
          <div className="flex justify-between pt-2 font-bold text-base">
            <span>চূড়ান্ত নিট লাভ / ক্ষতি</span>
            <span
              className={`font-mono ${
                stats.netProfit >= 0 ? 'text-emerald-400' : 'text-[#e2483d]'
              }`}
            >
              {formatBDT(stats.netProfit)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#f2a03d] hover:bg-[#f5b056] text-[#1a110b] font-bold text-sm whitespace-nowrap transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>একই রুটে আবার খেলুন</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1a110b] hover:bg-[#2a1c13] border border-[#f2a03d]/30 text-[#fbeedd] font-semibold text-sm whitespace-nowrap transition-colors"
          >
            <Map className="w-4 h-4" />
            <span>নতুন রুট ও মালামাল বাছুন</span>
          </button>
        </div>
      </div>
    </div>
  );
};
