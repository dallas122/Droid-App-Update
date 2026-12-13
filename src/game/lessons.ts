import type { GameState, Tab } from "./types";

export type Lesson = {
  tab: Tab;
  title: string;
  body: string;
  cta: string;
  ready: (game: GameState) => boolean;
};

export const LESSONS: Lesson[] = [
  {
    tab: "yard",
    title: "The yard is already working",
    body: "Your first frame earns while the shift runs. Credits, scrap, cells, and firmware show in the strip. Heat slows everyone. Morale keeps them willing. 1 is real time, 3 is faster, and pause stops the clock.",
    cta: "Show me the shop",
    ready: () => true,
  },
  {
    tab: "shop",
    title: "Buy from the shop",
    body: "The shop shows four offers. Each rolls a rarity then a random droid of that rarity. Tap Buy if you have the credits and an open berth. Reroll costs 25 credits.",
    cta: "Frame bought",
    ready: (game) => game.droids.length > 1 || game.stats.built > 0,
  },
  {
    tab: "fuse",
    title: "Fuse matching variants",
    body: "Two droids of the same variant become one of the next variant. Same type keeps the type. Mixed types become a hybrid: Striker, Breacher, or Assembler. Variant 7 cannot fuse.",
    cta: "Next",
    ready: () => true,
  },
  {
    tab: "jobs",
    title: "Send someone out",
    body: "A job pays a lump when its clock finishes. Assign a free frame. They stop line pay while they are out.",
    cta: "They're out",
    ready: (game) => game.objectives.job || game.droids.some((d) => d.duty === "job"),
  },
  {
    tab: "works",
    title: "Raise a works",
    body: "Works are permanent. Berths add room. Cooling stacks bleed heat. The wire office raises how much you can pay a friend.",
    cta: "Works are up",
    ready: (game) => game.objectives.works,
  },
  {
    tab: "yard",
    title: "Where the rest lives",
    body: "More holds jobs, pay, the lab, the market, payroll orders, and the book. Firmware unlocks modules. Orders set wages and overtime. The book can replay this lesson.",
    cta: "Run the yard",
    ready: () => true,
  },
];
