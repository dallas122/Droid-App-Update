import type { TypeId, Variant, Rarity, Pocket, GameState, ModuleId, ResearchId, FacilityId } from "./types";

export type TypeSpec = {
  name: string;
  role: string;
  blurb: string;
  basePrice: number;
  baseOutput: number; // credits per second
};

export const TYPES: Record<TypeId, TypeSpec> = {
  battle: {
    name: "Battle Droid",
    role: "Yard defence and heavy jobs",
    blurb: "Tough frames built for the rough work.",
    basePrice: 100,
    baseOutput: 1,
  },
  astro: {
    name: "Astro Droid",
    role: "Long-haul and space jobs",
    blurb: "Built for distance and thin air.",
    basePrice: 150,
    baseOutput: 1.5,
  },
  building: {
    name: "Building Droid",
    role: "Construction and repair jobs",
    blurb: "Keeps the yard standing and the frames moving.",
    basePrice: 60,
    baseOutput: 0.6,
  },
  striker: {
    name: "Striker",
    role: "Hybrid assault",
    blurb: "Battle speed with astro reach.",
    basePrice: 125,
    baseOutput: 1.25,
  },
  breacher: {
    name: "Breacher",
    role: "Hybrid siege",
    blurb: "Battle toughness with building endurance.",
    basePrice: 80,
    baseOutput: 0.8,
  },
  assembler: {
    name: "Assembler",
    role: "Hybrid orbital",
    blurb: "Astro range with building precision.",
    basePrice: 105,
    baseOutput: 1.05,
  },
};

// Variant curve from the spreadsheet
export const VARIANT_CURVE: Record<Variant, { priceMul: number; outputMul: number; rarity: Rarity }> = {
  1: { priceMul: 1, outputMul: 1, rarity: "common" },
  2: { priceMul: 2.5, outputMul: 2.2, rarity: "common" },
  3: { priceMul: 6, outputMul: 5, rarity: "uncommon" },
  4: { priceMul: 15, outputMul: 11, rarity: "uncommon" },
  5: { priceMul: 36, outputMul: 24, rarity: "rare" },
  6: { priceMul: 90, outputMul: 52, rarity: "epic" },
  7: { priceMul: 220, outputMul: 115, rarity: "legendary" },
};

export type DroidDef = {
  name: string;
  type: TypeId;
  variant: Variant;
  rarity: Rarity;
  price: number;
  output: number; // credits/sec
};

// Pure types — names from the spreadsheet
const PURE: DroidDef[] = [
  // Battle
  { name: "Skirmisher", type: "battle", variant: 1, rarity: "common", price: 100, output: 1 },
  { name: "Trooper", type: "battle", variant: 2, rarity: "common", price: 250, output: 2.2 },
  { name: "Lancer", type: "battle", variant: 3, rarity: "uncommon", price: 600, output: 5 },
  { name: "Vanguard", type: "battle", variant: 4, rarity: "uncommon", price: 1500, output: 11 },
  { name: "Warden", type: "battle", variant: 5, rarity: "rare", price: 3600, output: 24 },
  { name: "Juggernaut", type: "battle", variant: 6, rarity: "epic", price: 9000, output: 52 },
  { name: "Overlord", type: "battle", variant: 7, rarity: "legendary", price: 22000, output: 115 },
  // Astro
  { name: "Drifter", type: "astro", variant: 1, rarity: "common", price: 150, output: 1.5 },
  { name: "Pilot", type: "astro", variant: 2, rarity: "common", price: 375, output: 3.3 },
  { name: "Navigator", type: "astro", variant: 3, rarity: "uncommon", price: 900, output: 7.5 },
  { name: "Cartographer", type: "astro", variant: 4, rarity: "uncommon", price: 2250, output: 16.5 },
  { name: "Voyager", type: "astro", variant: 5, rarity: "rare", price: 5400, output: 36 },
  { name: "Pathfinder", type: "astro", variant: 6, rarity: "epic", price: 13500, output: 78 },
  { name: "Starweaver", type: "astro", variant: 7, rarity: "legendary", price: 33000, output: 172.5 },
  // Building
  { name: "Laborer", type: "building", variant: 1, rarity: "common", price: 60, output: 0.6 },
  { name: "Welder", type: "building", variant: 2, rarity: "common", price: 150, output: 1.32 },
  { name: "Mason", type: "building", variant: 3, rarity: "uncommon", price: 360, output: 3 },
  { name: "Foreman", type: "building", variant: 4, rarity: "uncommon", price: 900, output: 6.6 },
  { name: "Architect", type: "building", variant: 5, rarity: "rare", price: 2160, output: 14.4 },
  { name: "Engineer", type: "building", variant: 6, rarity: "epic", price: 5400, output: 31.2 },
  { name: "Titan", type: "building", variant: 7, rarity: "legendary", price: 13200, output: 69 },
];

// Hybrid variants — generated from parent bases × curve
function hybridDefs(type: TypeId, names: string[]): DroidDef[] {
  const spec = TYPES[type];
  return names.map((name, i) => {
    const v = (i + 1) as Variant;
    const curve = VARIANT_CURVE[v];
    return {
      name,
      type,
      variant: v,
      rarity: curve.rarity,
      price: Math.round(spec.basePrice * curve.priceMul),
      output: Number((spec.baseOutput * curve.outputMul).toFixed(2)),
    };
  });
}

const HYBRIDS: DroidDef[] = [
  ...hybridDefs("striker", ["Spark", "Flare", "Bolt", "Blaze", "Nova", "Pulse", "Apex"]),
  ...hybridDefs("breacher", ["Ram", "Hammer", "Anvil", "Siege", "Bastion", "Citadel", "Colossus"]),
  ...hybridDefs("assembler", ["Joiner", "Fitter", "Linker", "Weaver", "Orbit", "Array", "Nexus"]),
];

export const ALL_DROIDS: DroidDef[] = [...PURE, ...HYBRIDS];

export function findDroidDef(type: TypeId, variant: Variant): DroidDef | undefined {
  return ALL_DROIDS.find((d) => d.type === type && d.variant === variant);
}

// Shop odds from spreadsheet
export const SHOP_ODDS: Record<Rarity, number> = {
  common: 0.55,
  uncommon: 0.27,
  rare: 0.12,
  epic: 0.05,
  legendary: 0.01,
};

export const SHOP_OFFERS = 4;
export const SHOP_REFRESH_SECONDS = 60;
export const SHOP_REROLL_PRICE = 25;

export type ModuleSpec = {
  name: string;
  detail: string;
  unlock: ResearchId | null;
  cost: Pocket;
};

export const MODULES: Record<ModuleId, ModuleSpec> = {
  plating: { name: "Plating", detail: "Wear drops sharply.", unlock: null, cost: { c: 36, s: 8, e: 0, f: 0 } },
  quiet: { name: "Quiet servos", detail: "Less heat off this frame.", unlock: null, cost: { c: 32, s: 4, e: 0, f: 0 } },
  claws: { name: "Grip claws", detail: "More scrap from this frame.", unlock: null, cost: { c: 40, s: 10, e: 0, f: 0 } },
  ledger: { name: "Ledger chip", detail: "More credits from this frame.", unlock: null, cost: { c: 48, s: 0, e: 0, f: 0 } },
  chip: { name: "Wage chip", detail: "This frame draws a lighter wage.", unlock: null, cost: { c: 44, s: 0, e: 2, f: 0 } },
  cargo: { name: "Cargo rack", detail: "A little more credits and scrap.", unlock: null, cost: { c: 38, s: 12, e: 0, f: 0 } },
  loop: { name: "Cooling loop", detail: "Cuts this frame's heat.", unlock: null, cost: { c: 42, s: 6, e: 2, f: 0 } },
  spare: { name: "Spare core", detail: "Wear is gentler.", unlock: null, cost: { c: 52, s: 8, e: 4, f: 0 } },
  seam: { name: "Seam reader", detail: "More cells from this frame.", unlock: "seam", cost: { c: 70, s: 6, e: 4, f: 1 } },
  charm: { name: "Charm protocol", detail: "Jobs this frame joins fail less often.", unlock: "charm", cost: { c: 64, s: 0, e: 0, f: 2 } },
  optics: { name: "Night optics", detail: "Sharper on risky jobs.", unlock: "optics", cost: { c: 66, s: 4, e: 2, f: 1 } },
  coil: { name: "Overclock coil", detail: "More of everything. More wear and heat.", unlock: "coil", cost: { c: 80, s: 10, e: 6, f: 0 } },
  ghost: { name: "Ghost firmware", detail: "A lot more firmware. Riskier on jobs.", unlock: "ghost", cost: { c: 90, s: 0, e: 4, f: 3 } },
  beacon: { name: "Mend beacon", detail: "Helps the yard's worst frame, more on a mender.", unlock: "mender", cost: { c: 74, s: 8, e: 2, f: 0 } },
  luck: { name: "Lucky stamp", detail: "A small lift to output and safer jobs.", unlock: "sure", cost: { c: 60, s: 0, e: 0, f: 2 } },
  sieve: { name: "Salvage sieve", detail: "Extra scrap on an already dirty frame.", unlock: "breaker", cost: { c: 58, s: 16, e: 0, f: 0 } },
};

export type FacilitySpec = {
  name: string;
  detail: string;
  max: number;
  base: Pocket;
};

export const FACILITIES: Record<FacilityId, FacilitySpec> = {
  berths: { name: "Assembly berths", detail: "Two more frames per level.", max: 8, base: { c: 160, s: 40, e: 0, f: 0 } },
  yard: { name: "Scrap yard", detail: "+10% scrap per level.", max: 8, base: { c: 120, s: 30, e: 0, f: 0 } },
  forge: { name: "Cell forge", detail: "+12% cells per level.", max: 8, base: { c: 160, s: 16, e: 4, f: 0 } },
  lab: { name: "Firmware lab", detail: "+12% firmware and faster research spend.", max: 8, base: { c: 200, s: 8, e: 6, f: 0 } },
  stacks: { name: "Cooling stacks", detail: "The yard sheds heat faster.", max: 8, base: { c: 140, s: 36, e: 0, f: 0 } },
  desk: { name: "Contract desk", detail: "+6% credits and richer posted jobs.", max: 6, base: { c: 180, s: 0, e: 0, f: 0 } },
  gate: { name: "Gatehouse", detail: "Jobs fail less often.", max: 6, base: { c: 130, s: 24, e: 0, f: 0 } },
  reactor: { name: "Yard reactor", detail: "+4% all line output. Adds heat.", max: 5, base: { c: 260, s: 40, e: 8, f: 0 } },
  dock: { name: "Transit dock", detail: "One more open job on the board.", max: 5, base: { c: 170, s: 20, e: 0, f: 0 } },
  canteen: { name: "Canteen", detail: "Morale settles higher.", max: 5, base: { c: 100, s: 16, e: 0, f: 0 } },
  wire: { name: "Wire office", detail: "Raises how much you can pay a friend in one code.", max: 3, base: { c: 90, s: 0, e: 0, f: 0 } },
  cover: { name: "Mutual cover", detail: "Failed jobs pay more when the policy is on.", max: 4, base: { c: 150, s: 0, e: 0, f: 0 } },
};

export const RESEARCH: Record<ResearchId, { name: string; detail: string; cost: number; requires: ResearchId[] }> = {
  sentry: { name: "Gate doctrine", detail: "Build Sentry droids.", cost: 8, requires: [] },
  rigger: { name: "Berth crews", detail: "Build Rigger droids.", cost: 10, requires: [] },
  scribe: { name: "Soft archive", detail: "Build Scribe droids.", cost: 12, requires: [] },
  night: { name: "Night charter", detail: "Unlock the night-shift order.", cost: 8, requires: [] },
  seam: { name: "Seam readers", detail: "Fit seam modules.", cost: 10, requires: ["scribe"] },
  bids: { name: "Hard bids", detail: "Unlock aggressive bidding.", cost: 10, requires: ["sentry"] },
  breaker: { name: "Breaker frames", detail: "Build Breaker droids.", cost: 14, requires: ["rigger"] },
  charm: { name: "Charm protocol", detail: "Fit charm modules.", cost: 12, requires: ["sentry"] },
  optics: { name: "Night optics", detail: "Fit optics modules.", cost: 12, requires: ["night"] },
  envoy: { name: "Client desk", detail: "Build Envoy droids.", cost: 18, requires: ["charm"] },
  surveyor: { name: "Survey charts", detail: "Build Surveyor droids.", cost: 18, requires: ["seam"] },
  union: { name: "Yard compact", detail: "Unlock the union order.", cost: 14, requires: ["bids"] },
  mender: { name: "Mender oath", detail: "Build Mender droids.", cost: 20, requires: ["breaker"] },
  coil: { name: "Overclock coils", detail: "Fit coil modules.", cost: 16, requires: ["breaker"] },
  ghost: { name: "Ghost firmware", detail: "Fit ghost modules and open the back catalog sooner.", cost: 22, requires: ["scribe"] },
  wage: { name: "Payroll math", detail: "Wages run 8% lighter.", cost: 16, requires: ["union"] },
  prime: { name: "Prime pattern", detail: "Build a Prime.", cost: 40, requires: ["envoy", "surveyor"] },
  sure: { name: "Surety drills", detail: "Jobs fail less often. Unlocks the lucky stamp.", cost: 18, requires: ["optics"] },
};

// Helpers that used to live in catalog
export function facilityCost(id: FacilityId, level: number): Pocket {
  const base = FACILITIES[id].base;
  const k = Math.pow(1.58, level);
  return {
    c: Math.round(base.c * k),
    s: Math.round(base.s * k),
    e: Math.round(base.e * k),
    f: Math.round(base.f * k),
  };
}

export function wireCap(level: number): number {
  if (level <= 0) return 250;
  if (level === 1) return 2500;
  if (level === 2) return 25000;
  return 100000;
}

export function quote(tick: number, seed: number, good: "scrap" | "cells" | "firmware") {
  const wave = 1 + 0.08 * Math.sin(tick / 48 + (seed % 7));
  if (good === "scrap") return { buy: 2.4 * wave, sell: 1.55 * wave };
  if (good === "cells") return { buy: 8 * wave, sell: 5 * wave };
  return { buy: 26 * wave, sell: 15 * wave };
}

export function nextRand(s: GameState): number {
  let a = s.rng | 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  s.rng = (t ^ (t >>> 14)) >>> 0;
  return s.rng / 4294967296;
}

export function blackStock(s: GameState): { id: ModuleId; price: number }[] {
  const open = s.facilities.wire >= 1 || s.research.includes("ghost");
  if (!open) return [];
  const ids = Object.keys(MODULES) as ModuleId[];
  const bucket = Math.floor(s.tick / 75) + (s.seed % 17);
  const a = ids[bucket % ids.length]!;
  const b = ids[(bucket * 3 + 5) % ids.length]!;
  const rows = a === b ? [a] : [a, b];
  return rows.map((id) => ({
    id,
    price: Math.round((MODULES[id].cost.c + MODULES[id].cost.e * 6 + MODULES[id].cost.f * 20) * 2.1) + 24,
  }));
}
