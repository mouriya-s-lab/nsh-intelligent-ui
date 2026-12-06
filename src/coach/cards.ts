export type Rarity = "Common" | "Rare" | "Epic" | "Legendary" | "Champion";
export type CardType = "Troop" | "Spell" | "Building";
export type Targets = "Ground" | "Air & ground" | "Buildings";

export interface GameCardInfo {
  name: string;
  elixir: number;
  rarity: Rarity;
  type: CardType;
  targets: Targets;
  flies: boolean;
  roles: string[];
}

export const ROLES = [
  "win condition",
  "tank",
  "mini tank",
  "splash",
  "anti-air",
  "swarm",
  "cycle",
  "big spell",
  "small spell",
  "defensive building",
  "support",
  "reset",
  "spawner",
] as const;

const cardsByName = new Map<string, GameCardInfo>();

function normalizedName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/s$/, "");
}

function card(
  name: string,
  elixir: number,
  rarity: Rarity,
  type: CardType,
  targets: Targets,
  flies: boolean,
  roles: (typeof ROLES)[number][],
  aliases?: readonly string[],
): GameCardInfo {
  const info = { name, elixir, rarity, type, targets, flies, roles };
  cardsByName.set(normalizedName(name), info);
  if (aliases) {
    for (const alias of aliases) cardsByName.set(alias, info);
  }
  return info;
}

export const CARDS: GameCardInfo[] = [
  card("Knight", 3, "Common", "Troop", "Ground", false, ["mini tank"]),
  card("Archers", 3, "Common", "Troop", "Air & ground", false, ["anti-air", "support"]),
  card("Bomber", 2, "Common", "Troop", "Ground", false, ["splash"]),
  card("Goblins", 2, "Common", "Troop", "Ground", false, ["swarm", "cycle"]),
  card("Spear Goblins", 2, "Common", "Troop", "Air & ground", false, ["swarm", "anti-air", "cycle"]),
  card("Skeletons", 1, "Common", "Troop", "Ground", false, ["swarm", "cycle"]),
  card("Minions", 3, "Common", "Troop", "Air & ground", true, ["anti-air", "swarm"]),
  card("Minion Horde", 5, "Common", "Troop", "Air & ground", true, ["anti-air", "swarm"]),
  card("Barbarians", 5, "Common", "Troop", "Ground", false, ["swarm"]),
  card("Elite Barbarians", 6, "Common", "Troop", "Ground", false, ["support"], ["ebarb", "elitebarb"]),
  card("Royal Giant", 6, "Common", "Troop", "Buildings", false, ["win condition", "tank"], ["rg"]),
  card("Firecracker", 3, "Common", "Troop", "Air & ground", false, ["splash", "anti-air", "support"]),
  card("Royal Recruits", 7, "Common", "Troop", "Ground", false, ["swarm", "mini tank"]),
  card("Skeleton Barrel", 3, "Common", "Troop", "Ground", true, ["win condition", "swarm"]),
  card("Goblin Gang", 3, "Common", "Troop", "Air & ground", false, ["swarm", "anti-air"]),
  card("Bats", 2, "Common", "Troop", "Air & ground", true, ["anti-air", "swarm", "cycle"]),
  card("Electro Spirit", 1, "Common", "Troop", "Air & ground", false, ["cycle", "reset"]),
  card("Fire Spirit", 1, "Common", "Troop", "Air & ground", false, ["cycle", "splash"]),
  card("Ice Spirit", 1, "Common", "Troop", "Air & ground", false, ["cycle"]),
  card("Skeleton Dragons", 4, "Common", "Troop", "Air & ground", true, ["splash", "anti-air"]),
  card("Rascals", 5, "Common", "Troop", "Air & ground", false, ["mini tank", "anti-air"]),
  card("Berserker", 2, "Common", "Troop", "Ground", false, ["cycle"]),
  card("Arrows", 3, "Common", "Spell", "Air & ground", false, ["small spell"]),
  card("Zap", 2, "Common", "Spell", "Air & ground", false, ["small spell", "reset"]),
  card("Giant Snowball", 2, "Common", "Spell", "Air & ground", false, ["small spell"]),
  card("Royal Delivery", 3, "Common", "Spell", "Ground", false, ["small spell"]),
  card("Cannon", 3, "Common", "Building", "Ground", false, ["defensive building"]),
  card("Mortar", 4, "Common", "Building", "Ground", false, ["win condition", "defensive building"]),
  card("Tesla", 4, "Common", "Building", "Air & ground", false, ["defensive building"]),
  card("Musketeer", 4, "Rare", "Troop", "Air & ground", false, ["anti-air", "support"], ["musk"]),
  card("Valkyrie", 4, "Rare", "Troop", "Ground", false, ["splash", "mini tank"], ["valk"]),
  card("Mini P.E.K.K.A", 4, "Rare", "Troop", "Ground", false, ["support"]),
  card("Hog Rider", 4, "Rare", "Troop", "Buildings", false, ["win condition"], ["hog"]),
  card("Giant", 5, "Rare", "Troop", "Buildings", false, ["win condition", "tank"]),
  card("Wizard", 5, "Rare", "Troop", "Air & ground", false, ["splash", "anti-air", "support"]),
  card("Battle Ram", 4, "Rare", "Troop", "Buildings", false, ["win condition"]),
  card("Ice Golem", 2, "Rare", "Troop", "Buildings", false, ["mini tank", "cycle"]),
  card("Dart Goblin", 3, "Rare", "Troop", "Air & ground", false, ["anti-air", "support"]),
  card("Flying Machine", 4, "Rare", "Troop", "Air & ground", true, ["anti-air", "support"]),
  card("Zappies", 4, "Rare", "Troop", "Air & ground", false, ["reset", "anti-air"]),
  card("Battle Healer", 4, "Rare", "Troop", "Ground", false, ["mini tank", "support"]),
  card("Elixir Golem", 3, "Rare", "Troop", "Buildings", false, ["tank"]),
  card("Three Musketeers", 9, "Rare", "Troop", "Air & ground", false, ["anti-air", "support"], ["3m"]),
  card("Royal Hogs", 5, "Rare", "Troop", "Buildings", false, ["win condition", "swarm"]),
  card("Heal Spirit", 1, "Rare", "Troop", "Air & ground", false, ["cycle"]),
  card("Goblin Demolisher", 4, "Rare", "Troop", "Ground", false, ["splash", "support"]),
  card("Mega Minion", 3, "Rare", "Troop", "Air & ground", true, ["anti-air", "support"]),
  card("Furnace", 4, "Rare", "Building", "Air & ground", false, ["spawner", "splash"]),
  card("Goblin Hut", 5, "Rare", "Building", "Air & ground", false, ["spawner"]),
  card("Bomb Tower", 4, "Rare", "Building", "Ground", false, ["defensive building", "splash"]),
  card("Inferno Tower", 5, "Rare", "Building", "Air & ground", false, ["defensive building"], ["inferno"]),
  card("Elixir Collector", 6, "Rare", "Building", "Ground", false, ["support"]),
  card("Tombstone", 3, "Rare", "Building", "Ground", false, ["defensive building", "spawner"]),
  card("Goblin Cage", 4, "Rare", "Building", "Ground", false, ["defensive building"]),
  card("Fireball", 4, "Rare", "Spell", "Air & ground", false, ["big spell"]),
  card("Rocket", 6, "Rare", "Spell", "Air & ground", false, ["big spell"]),
  card("Earthquake", 3, "Rare", "Spell", "Ground", false, ["big spell"]),
  card("P.E.K.K.A", 7, "Epic", "Troop", "Ground", false, ["tank"]),
  card("Golem", 8, "Epic", "Troop", "Buildings", false, ["win condition", "tank"]),
  card("Prince", 5, "Epic", "Troop", "Ground", false, ["win condition"]),
  card("Dark Prince", 4, "Epic", "Troop", "Ground", false, ["splash", "mini tank"]),
  card("Baby Dragon", 4, "Epic", "Troop", "Air & ground", true, ["splash", "anti-air"], ["babydrag"]),
  card("Witch", 5, "Epic", "Troop", "Air & ground", false, ["splash", "anti-air", "spawner"]),
  card("Skeleton Army", 3, "Epic", "Troop", "Ground", false, ["swarm"], ["skarmy"]),
  card("Balloon", 5, "Epic", "Troop", "Buildings", true, ["win condition"]),
  card("Giant Skeleton", 6, "Epic", "Troop", "Ground", false, ["tank", "splash"]),
  card("Bowler", 5, "Epic", "Troop", "Ground", false, ["splash", "mini tank"]),
  card("Executioner", 5, "Epic", "Troop", "Air & ground", false, ["splash", "anti-air"]),
  card("Hunter", 4, "Epic", "Troop", "Air & ground", false, ["anti-air", "support"]),
  card("Guards", 3, "Epic", "Troop", "Ground", false, ["swarm"]),
  card("Cannon Cart", 5, "Epic", "Troop", "Ground", false, ["support"]),
  card("Electro Dragon", 5, "Epic", "Troop", "Air & ground", true, ["anti-air", "reset", "splash"], ["edrag"]),
  card("Goblin Giant", 6, "Epic", "Troop", "Buildings", false, ["win condition", "tank", "anti-air"]),
  card("Electro Giant", 7, "Epic", "Troop", "Buildings", false, ["win condition", "tank", "reset"], ["egiant"]),
  card("Wall Breakers", 2, "Epic", "Troop", "Buildings", false, ["win condition", "cycle"]),
  card("X-Bow", 6, "Epic", "Building", "Ground", false, ["win condition", "defensive building"]),
  card("Goblin Barrel", 3, "Epic", "Spell", "Ground", false, ["win condition"], ["gobbarrel"]),
  card("Goblin Drill", 4, "Epic", "Building", "Ground", false, ["win condition", "spawner"]),
  card("Barbarian Barrel", 2, "Epic", "Spell", "Ground", false, ["small spell"], ["barbbarrel"]),
  card("Tornado", 3, "Epic", "Spell", "Air & ground", false, ["small spell"]),
  card("Poison", 4, "Epic", "Spell", "Air & ground", false, ["big spell"]),
  card("Freeze", 4, "Epic", "Spell", "Air & ground", false, ["support"]),
  card("Lightning", 6, "Epic", "Spell", "Air & ground", false, ["big spell", "reset"]),
  card("Rage", 2, "Epic", "Spell", "Air & ground", false, ["support"]),
  card("Clone", 3, "Epic", "Spell", "Air & ground", false, ["support"]),
  card("Void", 3, "Epic", "Spell", "Air & ground", false, ["big spell"]),
  card("Goblin Curse", 2, "Epic", "Spell", "Air & ground", false, ["small spell"]),
  card("Miner", 3, "Legendary", "Troop", "Ground", false, ["win condition", "mini tank"]),
  card("Princess", 3, "Legendary", "Troop", "Air & ground", false, ["splash", "anti-air"]),
  card("Ice Wizard", 3, "Legendary", "Troop", "Air & ground", false, ["splash", "anti-air", "support"], ["icewiz"]),
  card("Electro Wizard", 4, "Legendary", "Troop", "Air & ground", false, ["reset", "anti-air"], ["ewiz"]),
  card("Inferno Dragon", 4, "Legendary", "Troop", "Air & ground", true, ["anti-air"]),
  card("Lumberjack", 4, "Legendary", "Troop", "Ground", false, ["support"]),
  card("Bandit", 3, "Legendary", "Troop", "Ground", false, ["mini tank"]),
  card("Night Witch", 4, "Legendary", "Troop", "Ground", false, ["spawner", "support"]),
  card("Royal Ghost", 3, "Legendary", "Troop", "Ground", false, ["splash"]),
  card("Magic Archer", 4, "Legendary", "Troop", "Air & ground", false, ["anti-air", "support"]),
  card("Ram Rider", 5, "Legendary", "Troop", "Buildings", false, ["win condition"]),
  card("Sparky", 6, "Legendary", "Troop", "Ground", false, ["splash"]),
  card("Lava Hound", 7, "Legendary", "Troop", "Buildings", true, ["win condition", "tank"], ["lava"]),
  card("Mega Knight", 7, "Legendary", "Troop", "Ground", false, ["tank", "splash"], ["mk"]),
  card("Fisherman", 3, "Legendary", "Troop", "Ground", false, ["support"]),
  card("Mother Witch", 4, "Legendary", "Troop", "Air & ground", false, ["anti-air", "support"]),
  card("Phoenix", 4, "Legendary", "Troop", "Air & ground", true, ["anti-air", "splash"]),
  card("Goblin Machine", 5, "Legendary", "Troop", "Ground", false, ["mini tank"]),
  card("Graveyard", 5, "Legendary", "Spell", "Ground", false, ["win condition"]),
  card("The Log", 2, "Legendary", "Spell", "Ground", false, ["small spell"], ["log"]),
  card("Archer Queen", 5, "Champion", "Troop", "Air & ground", false, ["anti-air", "support"], ["aq"]),
  card("Golden Knight", 4, "Champion", "Troop", "Ground", false, ["mini tank"], ["gk"]),
  card("Skeleton King", 4, "Champion", "Troop", "Ground", false, ["mini tank", "spawner"], ["sk"]),
  card("Mighty Miner", 4, "Champion", "Troop", "Ground", false, ["mini tank"]),
  card("Monk", 5, "Champion", "Troop", "Ground", false, ["mini tank"]),
  card("Little Prince", 3, "Champion", "Troop", "Air & ground", false, ["anti-air", "support"]),
  card("Goblinstein", 5, "Champion", "Troop", "Ground", false, ["tank"]),
  card("Boss Bandit", 6, "Champion", "Troop", "Ground", false, ["mini tank"]),
];

export function findCard(name: unknown): GameCardInfo | null {
  return typeof name === "string" ? cardsByName.get(normalizedName(name)) ?? null : null;
}

export interface DeckStats {
  cards: string[];
  unknown: string[];
  count: number;
  avgElixir: number;
  cycle: number;
  winConditions: string[];
  spells: string[];
  buildings: string[];
  antiAir: string[];
  splash: string[];
  tanks: string[];
  style: string;
  warnings: string[];
}

function deckStyle(average: number): string {
  if (average === 0) return "Empty";
  if (average <= 3) return "Fast cycle";
  if (average <= 3.8) return "Balanced";
  if (average <= 4.3) return "Beatdown";
  return "Heavy beatdown";
}

export function deckStats(names: unknown): DeckStats {
  const stats: DeckStats = {
    cards: [],
    unknown: [],
    count: 0,
    avgElixir: 0,
    cycle: 0,
    winConditions: [],
    spells: [],
    buildings: [],
    antiAir: [],
    splash: [],
    tanks: [],
    style: "Empty",
    warnings: [],
  };
  if (!Array.isArray(names)) return stats;

  const costs: number[] = [];
  const miniTanks: string[] = [];
  let total = 0;
  let champions = 0;
  names.forEach((entry: unknown) => {
    const info = findCard(entry);
    if (!info) {
      stats.unknown.push(String(entry));
      return;
    }
    const { name, elixir, roles, type, targets, rarity } = info;
    stats.cards.push(name);
    costs.push(elixir);
    total += elixir;
    if (type === "Spell") stats.spells.push(name);
    if (type === "Building") stats.buildings.push(name);
    if (type !== "Spell" && targets === "Air & ground") stats.antiAir.push(name);
    if (roles.includes("win condition")) stats.winConditions.push(name);
    if (roles.includes("splash") || roles.includes("big spell") || roles.includes("small spell")) stats.splash.push(name);
    if (roles.includes("tank")) stats.tanks.push(name);
    if (roles.includes("mini tank")) miniTanks.push(name);
    if (rarity === "Champion") champions++;
  });
  for (const name of miniTanks) stats.tanks.push(name);
  stats.count = stats.cards.length;
  if (stats.count) stats.avgElixir = Math.round((total / stats.count) * 10) / 10;
  stats.style = deckStyle(stats.avgElixir);
  costs.sort((a, b) => a - b);
  let cycleSize = 0;
  for (const cost of costs) {
    if (cycleSize === 4) break;
    stats.cycle += cost;
    cycleSize++;
  }

  const { count, warnings } = stats;
  if (count && count < 8) warnings.push(`Only ${count} of 8 cards`);
  if (count > 8) warnings.push(`${count} cards: a deck holds 8`);
  if (count && !stats.winConditions.length) warnings.push("No win condition");
  if (count >= 6 && stats.antiAir.length < 2) warnings.push("Weak to air: fewer than 2 air defenders");
  if (count >= 6 && !stats.spells.length) warnings.push("No spell");
  if (count >= 6 && !stats.splash.length) warnings.push("No splash: swarms will hurt");
  if (stats.avgElixir > 4.5) warnings.push("Very heavy: expect to fall behind on elixir early");
  if (new Set(stats.cards).size !== count) warnings.push("Duplicate cards");
  if (champions > 1) warnings.push("Only one Champion per deck");
  if (stats.unknown.length) warnings.push(`Unknown: ${stats.unknown.join(", ")}`);
  return stats;
}
