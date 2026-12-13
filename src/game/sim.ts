import {
  TYPES,
  VARIANT_CURVE,
  ALL_DROIDS,
  findDroidDef,
  SHOP_ODDS,
  SHOP_OFFERS,
  SHOP_REFRESH_SECONDS,
  SHOP_REROLL_PRICE,
  MODULES,
  FACILITIES,
  RESEARCH,
  facilityCost,
  wireCap,
  quote,
  nextRand,
  blackStock,
} from "./catalog";
import type {
  TypeId,
  Variant,
  Rarity,
  Droid,
  ShopOffer,
  GameState,
  Job,
  ModuleId,
  Policies,
  ResearchId,
  FacilityId,
  Pocket,
  Focus,
  WageBand,
} from "./types";
import { FACILITY_IDS, RESEARCH_IDS, TYPE_IDS } from "./types";
import { freshId, makePaycode } from "./wire";

const NAMES = [
  "Nock", "Pell", "Vesper", "Quill", "Brine", "Hatch", "Loom", "Keel", "Sable", "Moth",
  "Cairn", "Wick", "Pinion", "Gray", "Solace", "Umber", "Tack", "Vale", "Hinge", "Cinder",
];

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function capacity(s: GameState) {
  return 2 + 2 * s.facilities.berths;
}

export function moduleSlots(d: Droid) {
  return d.tier >= 4 ? 3 : 2;
}

export function netWorth(s: GameState) {
  const fac = FACILITY_IDS.reduce((sum, id) => sum + s.facilities[id], 0);
  const droidValue = s.droids.reduce((sum, d) => {
    const def = findDroidDef(d.type, d.variant);
    return sum + (def ? def.price * 0.6 : 100);
  }, 0);
  return (
    s.credits +
    s.scrap * 2 +
    s.cells * 6 +
    s.firmware * 20 +
    droidValue +
    fac * 220 +
    s.research.length * 150
  );
}

export function reforgeAt(archive: number) {
  return 12000 + archive * 18000;
}

export function knows(s: GameState, id: ResearchId) {
  return s.research.includes(id);
}

function log(s: GameState, text: string) {
  s.log = [{ t: Math.floor(s.tick), text }, ...s.log].slice(0, 40);
}

function award(s: GameState, id: string, text: string) {
  if (s.milestones.includes(id)) return;
  s.milestones = [...s.milestones, id];
  log(s, text);
}

export function canAfford(s: GameState, cost: Partial<Pocket> | undefined) {
  if (!cost) return true;
  return (
    s.credits >= (cost.c ?? 0) &&
    s.scrap >= (cost.s ?? 0) &&
    s.cells >= (cost.e ?? 0) &&
    s.firmware >= (cost.f ?? 0)
  );
}

function spend(s: GameState, cost: Partial<Pocket> | undefined) {
  if (!cost) return;
  s.credits -= cost.c ?? 0;
  s.scrap -= cost.s ?? 0;
  s.cells -= cost.e ?? 0;
  s.firmware -= cost.f ?? 0;
}

function focusMul(focus: Focus, key: "c" | "s" | "e" | "f") {
  if (focus === "balanced") return 1;
  const map = { c: "credits", s: "scrap", e: "cells", f: "firmware" } as const;
  return focus === map[key] ? 1.2 : 0.9;
}

function outputMult(d: Droid, s: GameState) {
  const curve = VARIANT_CURVE[d.variant];
  let m = curve.outputMul;
  m *= 1 + (d.tier - 1) * 0.42; // keep promote
  m *= 0.25 + 0.75 * (d.condition / 100);
  m *= 0.8 + 0.004 * s.morale;
  m *= 0.7 + 0.3 * (d.spirit / 100);
  if (s.heat > 60) m *= Math.max(0.5, 1 - (s.heat - 60) / 90);
  if (s.policies.overtime) m *= 1.22;
  if (s.policies.safety) m *= 0.84;
  if (s.policies.night && knows(s, "night")) m *= 1.12;
  return m;
}

function channel(d: Droid, s: GameState, key: "c" | "s" | "e" | "f") {
  const def = findDroidDef(d.type, d.variant);
  const base = def ? def.output : 1;
  let v = (key === "c" ? base : base * 0.15) * outputMult(d, s) * focusMul(s.policies.focus, key);
  // module modifiers (simplified from old chassis-specific ones)
  if (key === "c" && d.modules.includes("ledger")) v *= 1.22;
  if (key === "c" && d.modules.includes("cargo")) v *= 1.12;
  if (key === "s" && d.modules.includes("claws")) v *= 1.28;
  if (key === "s" && d.modules.includes("sieve")) v *= 1.18;
  if (key === "s" && d.modules.includes("cargo")) v *= 1.12;
  if (key === "e" && d.modules.includes("seam")) v *= 1.32;
  if (key === "f" && d.modules.includes("ghost")) v *= 1.4;
  if (d.modules.includes("coil")) v *= 1.22;
  if (d.modules.includes("luck")) v *= 1.06;
  return v;
}

function heatOf(d: Droid, s: GameState) {
  let h = 0.03 + d.variant * 0.005;
  if (d.modules.includes("quiet")) h *= 0.68;
  if (d.modules.includes("loop")) h *= 0.72;
  if (d.modules.includes("coil")) h *= 1.35;
  if (s.policies.overtime) h *= 1.3;
  return h;
}

export function lineRates(s: GameState) {
  let c = 0;
  let scrap = 0;
  let e = 0;
  let f = 0;
  let heat = 0;
  for (const d of s.droids) {
    if (d.duty !== "floor") continue;
    c += channel(d, s, "c");
    scrap += channel(d, s, "s");
    e += channel(d, s, "e");
    f += channel(d, s, "f");
    heat += heatOf(d, s);
  }
  c *= 1 + 0.06 * s.facilities.desk;
  scrap *= 1 + 0.1 * s.facilities.yard;
  e *= 1 + 0.12 * s.facilities.forge;
  f *= 1 + 0.12 * s.facilities.lab;
  const reactor = 1 + 0.04 * s.facilities.reactor;
  c *= reactor;
  scrap *= reactor;
  e *= reactor;
  f *= reactor;
  const arch = 1 + 0.04 * s.archive;
  c *= arch;
  scrap *= arch;
  e *= arch;
  f *= arch;
  heat += 0.04 * s.facilities.reactor;
  return { c, s: scrap, e, f, heat };
}

export function wageOf(d: Droid, s: GameState) {
  const def = findDroidDef(d.type, d.variant);
  let w = def ? def.output * 0.08 : 0.05;
  if (s.policies.wages === "stingy") w *= 0.68;
  if (s.policies.wages === "generous") w *= 1.42;
  if (s.policies.union && knows(s, "union")) w *= 1.18;
  if (knows(s, "wage")) w *= 0.92;
  if (d.modules.includes("chip")) w *= 0.72;
  return w;
}

export function wageRate(s: GameState) {
  return s.droids.reduce((sum, d) => (d.duty === "down" ? sum : sum + wageOf(d, s)), 0);
}

// --- Shop ---

function rollRarity(s: GameState): Rarity {
  const r = nextRand(s);
  let acc = 0;
  for (const [rarity, odds] of Object.entries(SHOP_ODDS) as [Rarity, number][]) {
    acc += odds;
    if (r < acc) return rarity;
  }
  return "common";
}

function rollOffer(s: GameState): ShopOffer {
  const rarity = rollRarity(s);
  const pool = ALL_DROIDS.filter((d) => d.rarity === rarity);
  const def = pool[Math.floor(nextRand(s) * pool.length)]!;
  return {
    id: `o${s.serial++}`,
    type: def.type,
    variant: def.variant,
    rarity: def.rarity,
    price: def.price,
  };
}

export function refreshShop(s: GameState) {
  s.shop.offers = [];
  for (let i = 0; i < SHOP_OFFERS; i++) {
    s.shop.offers.push(rollOffer(s));
  }
  s.shop.nextRefresh = SHOP_REFRESH_SECONDS;
  s.shop.lastRoll = s.tick;
}

export function buyOffer(prev: GameState, offerId: string) {
  return act(prev, (s) => {
    const offer = s.shop.offers.find((o) => o.id === offerId);
    if (!offer || s.credits < offer.price) return;
    if (s.droids.length >= capacity(s)) return;
    s.credits -= offer.price;
    pushDroid(s, offer.type, offer.variant);
    s.shop.offers = s.shop.offers.filter((o) => o.id !== offerId);
    log(s, `Bought ${findDroidDef(offer.type, offer.variant)?.name ?? "frame"} from the shop.`);
  });
}

export function rerollShop(prev: GameState) {
  return act(prev, (s) => {
    if (s.credits < SHOP_REROLL_PRICE) return;
    s.credits -= SHOP_REROLL_PRICE;
    refreshShop(s);
    log(s, "Shop rerolled.");
  });
}

// --- Fusion ---

const HYBRID_MAP: Record<string, TypeId> = {
  "battle+astro": "striker",
  "astro+battle": "striker",
  "battle+building": "breacher",
  "building+battle": "breacher",
  "astro+building": "assembler",
  "building+astro": "assembler",
};

export function fuseDroids(prev: GameState, idA: string, idB: string) {
  return act(prev, (s) => {
    const a = s.droids.find((d) => d.id === idA);
    const b = s.droids.find((d) => d.id === idB);
    if (!a || !b || a.id === b.id) return;
    if (a.variant !== b.variant || a.variant >= 7) return;
    if (a.duty === "job" || b.duty === "job") return;

    const nextVariant = (a.variant + 1) as Variant;
    let nextType: TypeId;

    if (a.type === b.type) {
      nextType = a.type;
    } else {
      const key = [a.type, b.type].sort().join("+");
      nextType = HYBRID_MAP[key] ?? a.type;
    }

    // remove both
    s.droids = s.droids.filter((d) => d.id !== a.id && d.id !== b.id);
    pushDroid(s, nextType, nextVariant, `${findDroidDef(nextType, nextVariant)?.name ?? "Fused"}`);
    log(s, `Fused two ${a.variant}s into a ${nextType} ${nextVariant}.`);
  });
}

// --- Core sim helpers (adapted) ---

function pushDroid(s: GameState, type: TypeId, variant: Variant, name?: string) {
  const def = findDroidDef(type, variant);
  const d: Droid = {
    id: `d${s.serial++}`,
    name: name ?? def?.name ?? nameFor(s),
    type,
    variant,
    rarity: def?.rarity ?? "common",
    tier: 1,
    condition: 100,
    spirit: 70,
    modules: [],
    duty: "floor",
    jobId: null,
  };
  s.droids.push(d);
  return d;
}

function nameFor(s: GameState) {
  const used = new Set(s.droids.map((d) => d.name));
  const free = NAMES.filter((n) => !used.has(n));
  if (free.length) return free[Math.floor(nextRand(s) * free.length)]!;
  return `Frame ${s.serial}`;
}

function act(prev: GameState, fn: (s: GameState) => void): GameState {
  const next = structuredClone(prev);
  fn(next);
  return next;
}

// Stub for the rest of the old sim surface so GameApp still typechecks.
// Full port of jobs, events, facilities, research, etc. can follow once the UI is wired.

export function createGame(seed: number, company = "Helix Yard"): GameState {
  const s: GameState = {
    version: 2,
    company,
    seed,
    rng: seed,
    serial: 1,
    seenIntro: false,
    credits: 200,
    scrap: 40,
    cells: 12,
    firmware: 4,
    heat: 15,
    morale: 70,
    reputation: 20,
    archive: 0,
    tick: 0,
    bucket: 0,
    speed: 1,
    sound: true,
    facilities: Object.fromEntries(FACILITY_IDS.map((id) => [id, id === "berths" ? 1 : 0])) as any,
    research: [],
    labProgress: {},
    researching: null,
    droids: [],
    locker: [],
    shop: { offers: [], nextRefresh: SHOP_REFRESH_SECONDS, lastRoll: 0 },
    jobs: [],
    jobRefresh: 16,
    event: null,
    eventIn: 40,
    policies: {
      autoAssign: false,
      overtime: false,
      safety: false,
      night: false,
      bids: false,
      autoRepair: true,
      repairAt: 30,
      scrapDown: false,
      sellCells: false,
      pr: false,
      union: false,
      cover: false,
      wages: "fair",
      focus: "balanced",
    },
    log: [],
    milestones: [],
    redeemed: [],
    vouchersMinted: 0,
    lastWire: null,
    goalsDismissed: false,
    lesson: 0,
    objectives: { build: false, job: false, works: false },
    stats: {
      earned: 0,
      wages: 0,
      wiredOut: 0,
      wiredIn: 0,
      bonuses: 0,
      built: 0,
      scrapped: 0,
      jobs: 0,
      fails: 0,
      events: 0,
      peak: 0,
    },
    history: [],
    offlineNote: null,
    lastWall: Date.now(),
  };
  // start with one Common (variant 1) of a random pure type
  const startType = (["battle", "astro", "building"] as TypeId[])[Math.floor(nextRand(s) * 3)]!;
  pushDroid(s, startType, 1);
  refreshShop(s);
  s.history = [{ t: 0, worth: Math.round(netWorth(s)) }];
  s.stats.peak = netWorth(s);
  log(s, "The yard is yours. One frame is already on the clock.");
  return s;
}

export function openYard(prev: GameState, company: string) {
  return act(prev, (s) => {
    const name = company.trim().slice(0, 24);
    if (name) s.company = name;
    s.seenIntro = true;
  });
}

export function setSpeed(prev: GameState, speed: 0 | 1 | 3) {
  return act(prev, (s) => {
    s.speed = speed;
  });
}

export function toggleSound(prev: GameState) {
  return act(prev, (s) => {
    s.sound = !s.sound;
  });
}

export function dismissOffline(prev: GameState) {
  return act(prev, (s) => {
    s.offlineNote = null;
  });
}

export function dismissGoals(prev: GameState) {
  return act(prev, (s) => {
    s.goalsDismissed = true;
  });
}

export function setLesson(prev: GameState, lesson: number) {
  return act(prev, (s) => {
    s.lesson = Math.max(-1, Math.min(5, Math.floor(lesson)));
  });
}

export function clearWire(prev: GameState) {
  return act(prev, (s) => {
    s.lastWire = null;
  });
}

export function renameCompany(prev: GameState, company: string) {
  return act(prev, (s) => {
    const name = company.trim().slice(0, 24);
    if (name) s.company = name;
  });
}

// Minimal stubs for the functions GameApp currently calls.
// Expand these as you wire the new Shop / Fuse screens.

export function chooseEvent(prev: GameState, _index: number) {
  return act(prev, (s) => {
    s.event = null;
  });
}

export function renameDroid(prev: GameState, id: string, name: string) {
  return act(prev, (s) => {
    const d = s.droids.find((x) => x.id === id);
    if (d) {
      const next = name.trim().slice(0, 16);
      if (next) d.name = next;
    }
  });
}

export function scrapDroid(prev: GameState, id: string) {
  return act(prev, (s) => {
    s.droids = s.droids.filter((d) => d.id !== id);
  });
}

export function promoteDroid(prev: GameState, id: string) {
  return act(prev, (s) => {
    const d = s.droids.find((x) => x.id === id);
    if (!d || d.tier >= 5) return;
    const def = findDroidDef(d.type, d.variant);
    const cost = def ? Math.round(def.price * d.tier * 0.4) : 100;
    if (s.credits < cost) return;
    s.credits -= cost;
    d.tier += 1;
    log(s, `${d.name} is now tier ${d.tier}.`);
  });
}

export function setRepair(prev: GameState, id: string, repair: boolean) {
  return act(prev, (s) => {
    const d = s.droids.find((x) => x.id === id);
    if (!d || d.duty === "job") return;
    d.duty = repair ? "repair" : "floor";
  });
}

export function patchFrame(prev: GameState, id: string) {
  return act(prev, (s) => {
    const d = s.droids.find((x) => x.id === id);
    if (!d || s.scrap < 8 || d.condition >= 100) return;
    s.scrap -= 8;
    d.condition = Math.min(100, d.condition + 30);
    if (d.duty === "down") d.duty = "floor";
  });
}

export function buyAndFit(prev: GameState, _droidId: string, _moduleId: ModuleId) {
  return prev; // stub
}
export function fitFromLocker(prev: GameState, _droidId: string, _index: number) {
  return prev;
}
export function unequip(prev: GameState, _droidId: string, _moduleId: ModuleId) {
  return prev;
}
export function buyBlack(prev: GameState, _moduleId: ModuleId) {
  return prev;
}
export function sellLocker(prev: GameState, _index: number) {
  return prev;
}
export function assignJob(prev: GameState, _jobId: string, _droidId: string) {
  return prev;
}
export function unassign(prev: GameState, _droidId: string) {
  return prev;
}
export function callDock(prev: GameState) {
  return prev;
}
export function raiseFacility(prev: GameState, id: FacilityId) {
  return act(prev, (s) => {
    const level = s.facilities[id];
    if (level >= FACILITIES[id].max) return;
    const cost = facilityCost(id, level);
    if (!canAfford(s, cost)) return;
    spend(s, cost);
    s.facilities[id] = level + 1;
    s.objectives.works = true;
  });
}
export function selectResearch(prev: GameState, id: ResearchId) {
  return act(prev, (s) => {
    if (!s.research.includes(id)) s.researching = id;
  });
}
export function fundResearch(prev: GameState) {
  return prev;
}
export function patchPolicy<K extends keyof Policies>(prev: GameState, key: K, value: Policies[K]) {
  return act(prev, (s) => {
    s.policies[key] = value;
  });
}
export function trade(prev: GameState, _good: "scrap" | "cells" | "firmware", _side: "buy" | "sell", _qty: number) {
  return prev;
}
export function payBonus(prev: GameState) {
  return prev;
}
export function mintWire(prev: GameState, _amount: number, _note: string) {
  return prev;
}
export function redeemWire(prev: GameState, _id: string, _credits: number, _from: string, _note: string) {
  return prev;
}
export function reforge(prev: GameState) {
  return prev;
}
export function blackRows(s: GameState) {
  return blackStock(s);
}

// Tick loop hook — call from store's step
export function stepShop(s: GameState, dt: number) {
  s.shop.nextRefresh -= dt;
  if (s.shop.nextRefresh <= 0) {
    refreshShop(s);
  }
}
