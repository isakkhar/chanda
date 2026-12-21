import { RouteSpec, UpgradeSpec, VegetableItem, VehicleSpec } from '../types/game';

export const STARTING_CAPITAL = 50000;
export const FUEL_PRICE_PER_LITER = 109;
export const RAM_SPEED_KMH = 50;
export const CHASE_REQUIRED_SECONDS = 6;
export const TOLL_MAX_SPEED_KMH = 18;

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'open',
    nameBn: 'খোলা ট্রাক',
    nickname: 'মায়ের দোয়া',
    aboutBn: '১৬১৩ মডেলের কাঠের বডি, মাথায় মুকুট, গায়ে ট্রাক আর্ট',
    prosBn: 'মাল সবচেয়ে বেশি · ভারী, ধীরে টানে',
    backSlogan: 'হর্ন দিন · মায়ের দোয়া',
    capacityKg: 1500,
    maxSpeedKmh: 92,
    acceleration: 24,
    braking: 54,
    steerSpeed: 7.5,
    fuelCapacityL: 80,
    fuelBurnPerKm: 0.48,
    chandaFactor: 1.0,
    feeFactor: 1.0,
    ramPower: 2,
    primaryColor: '#EAB308',
    accentColor: '#0F766E',
    rentCost: 4200,
  },
  {
    id: 'covered',
    nameBn: 'কাভার্ড ভ্যান',
    nickname: 'বিসমিল্লাহ পরিবহন',
    aboutBn: 'স্টিলের বাক্স বডি, পেছনে তালা দেওয়া দরজা',
    prosBn: 'তালাবন্ধ সুরক্ষা · ধাক্কায় মাল কম নষ্ট হয়',
    backSlogan: 'হিংসা নয়, চেষ্টা করুন',
    capacityKg: 2100,
    maxSpeedKmh: 84,
    acceleration: 20,
    braking: 48,
    steerSpeed: 6.4,
    fuelCapacityL: 95,
    fuelBurnPerKm: 0.65,
    chandaFactor: 1.25,
    feeFactor: 1.2,
    ramPower: 3,
    primaryColor: '#1D4ED8',
    accentColor: '#F97316',
    rentCost: 6500,
  },
  {
    id: 'pickup',
    nameBn: 'পিকআপ',
    nickname: 'সোনার বাংলা',
    aboutBn: 'এক কেবিনের পিকআপ, পেছনে লোহার খাঁচা',
    prosBn: 'দ্রুত, সহজে ঘোরে · চাঁদা ও টোল কম',
    backSlogan: 'দেখেশুনে ওভারটেক করুন',
    capacityKg: 850,
    maxSpeedKmh: 105,
    acceleration: 34,
    braking: 66,
    steerSpeed: 9.2,
    fuelCapacityL: 55,
    fuelBurnPerKm: 0.34,
    chandaFactor: 0.65,
    feeFactor: 0.65,
    ramPower: 1,
    primaryColor: '#047857',
    accentColor: '#FBBF24',
    rentCost: 2400,
  },
];

export const ROUTES: RouteSpec[] = [
  {
    id: 'faridpur',
    nameBn: 'ফরিদপুর → কাওরান বাজার',
    pathBn: 'ভাঙ্গা ইন্টারচেঞ্জ → পদ্মা সেতু → এক্সপ্রেসওয়ে → ঢাকা',
    bridgeName: 'পদ্মা সেতু',
    distanceKm: 56,
    difficultyLabel: 'সহজ',
    difficultyLevel: 1,
    tollFeeBase: 650,
    chandaSpotsCount: 3,
    potholeCount: 6,
    railCrossings: 1,
    trafficDensity: 1,
  },
  {
    id: 'jessore',
    nameBn: 'যশোর → কাওরান বাজার',
    pathBn: 'যশোর → ঝিনাইদহ → ভাঙ্গা → পদ্মা সেতু → ঢাকা',
    bridgeName: 'পদ্মা সেতু',
    distanceKm: 78,
    difficultyLabel: 'মাঝারি',
    difficultyLevel: 2,
    tollFeeBase: 950,
    chandaSpotsCount: 5,
    potholeCount: 9,
    railCrossings: 2,
    trafficDensity: 2,
  },
  {
    id: 'rajshahi',
    nameBn: 'রাজশাহী → কাওরান বাজার',
    pathBn: 'রাজশাহী → নাটোর → সিরাজগঞ্জ → যমুনা সেতু → গাজীপুর',
    bridgeName: 'যমুনা সেতু',
    distanceKm: 88,
    difficultyLabel: 'মাঝারি',
    difficultyLevel: 2,
    tollFeeBase: 850,
    chandaSpotsCount: 6,
    potholeCount: 10,
    railCrossings: 2,
    trafficDensity: 2,
  },
  {
    id: 'rangpur',
    nameBn: 'রংপুর → কাওরান বাজার',
    pathBn: 'রংপুর → বগুড়া → যমুনা সেতু → টাঙ্গাইল → ঢাকা',
    bridgeName: 'যমুনা সেতু',
    distanceKm: 102,
    difficultyLabel: 'কঠিন',
    difficultyLevel: 3,
    tollFeeBase: 1150,
    chandaSpotsCount: 7,
    potholeCount: 12,
    railCrossings: 2,
    trafficDensity: 3,
  },
];

export const VEGETABLES: VegetableItem[] = [
  {
    id: 'tomato',
    nameBn: 'টমেটো',
    farmPricePerKg: 20,
    karwanBazarPricePerKg: 58,
    color: '#DC2626',
  },
  {
    id: 'potato',
    nameBn: 'আলু',
    farmPricePerKg: 18,
    karwanBazarPricePerKg: 34,
    color: '#CA8A04',
  },
  {
    id: 'onion',
    nameBn: 'পেঁয়াজ',
    farmPricePerKg: 35,
    karwanBazarPricePerKg: 72,
    color: '#DB2777',
  },
  {
    id: 'brinjal',
    nameBn: 'বেগুন',
    farmPricePerKg: 22,
    karwanBazarPricePerKg: 60,
    color: '#7C3AED',
  },
  {
    id: 'cauliflower',
    nameBn: 'ফুলকপি',
    farmPricePerKg: 18,
    karwanBazarPricePerKg: 50,
    color: '#EAB308',
  },
  {
    id: 'cabbage',
    nameBn: 'বাঁধাকপি',
    farmPricePerKg: 12,
    karwanBazarPricePerKg: 38,
    color: '#65A30D',
  },
  {
    id: 'chili',
    nameBn: 'কাঁচা মরিচ',
    farmPricePerKg: 40,
    karwanBazarPricePerKg: 110,
    color: '#16A34A',
  },
  {
    id: 'gourd',
    nameBn: 'লাউ ও কুমড়া',
    farmPricePerKg: 15,
    karwanBazarPricePerKg: 42,
    color: '#059669',
  },
];

export const UPGRADES: UpgradeSpec[] = [
  {
    id: 'hydraulic_horn',
    nameBn: 'হাইড্রোলিক হর্ন',
    descriptionBn: 'জোরালো শব্দে সামনের সিএনজি ও বাস দ্রুত সাইড দেয়।',
    cost: 1200,
  },
  {
    id: 'steel_bumper',
    nameBn: 'স্টিল বাম্পার গার্ড',
    descriptionBn: 'ব্যারিকেড ভাঙলে বা ধাক্কায় সবজির ক্ষতি ৫০% কম হয়।',
    cost: 2200,
  },
  {
    id: 'extra_fuel',
    nameBn: 'অতিরিক্ত ডিজেল জেরিক্যান',
    descriptionBn: 'যাত্রার শুরুতেই ট্যাংকের সাথে অতিরিক্ত ২০ লিটার ডিজেল।',
    cost: 1800,
  },
  {
    id: 'tea_fund',
    nameBn: 'চা-নাস্তার খুচরা ফান্ড',
    descriptionBn: 'ব্যারিকেডে মিষ্টি কথায় চাঁদা কমানোর সুযোগ বাড়ায়।',
    cost: 1000,
  },
];

export const CHANDA_DIALOGUES = [
  {
    labelBn: 'ভাই-ব্রাদার মোড় সিন্ডিকেট',
    dialogueBn: 'ওস্তাদ গাড়ি সাইড করেন! সবজির ট্রাক পার করতে হলে সমিতির রসিদ কাটতে হবে।',
  },
  {
    labelBn: 'বাঁশকল ঘাট তল্লাশি',
    dialogueBn: 'রাস্তা উন্নয়নের নামে চাঁদা তুলছি ভাই, ঝামেলা না করে তাড়াতাড়ি দিয়ে যান।',
  },
  {
    labelBn: 'কাঁচামাল পরিবহন কুপন',
    dialogueBn: 'এটা আমাগো এলাকা! টোকেন ছাড়া একটা বেগুনও ঢাকা ঢুকতে পারবে না।',
  },
  {
    labelBn: 'বাজার ইজারা চেকপোস্ট',
    dialogueBn: 'ঢাকায় মাল বেচবেন, আমাগো চা-পানির খরচ না দিয়ে যাবেন কই?',
  },
  {
    labelBn: 'হাইওয়ে মাস্তান ব্যারিকেড',
    dialogueBn: 'স্পিড কমান! চাকা ঘুরতে হলে আগে পকেট হালকা করতে হবে।',
  },
  {
    labelBn: 'আড়ত গেট লাইনম্যান',
    dialogueBn: 'ঢোকার আগে লাইনম্যানের সালামি লাগবে, নইলে বাঁশ নামাবো না!',
  },
];

export function formatBDT(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toLocaleString('bn-BD');
  return rounded < 0 ? `-৳${absFormatted}` : `৳${absFormatted}`;
}

export function formatNumBn(val: number, decimals = 0): string {
  return val.toLocaleString('bn-BD', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
