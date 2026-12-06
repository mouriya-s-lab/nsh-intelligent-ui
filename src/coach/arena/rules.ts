import { findCard } from "../cards";

export interface Powers {
  life?: number;
  deploy?: number;
  spawn?: { card: string; every?: number; first?: number; count: number; single?: boolean; n?: number };
  death?: { card?: string; count?: number; dmg?: number; r?: number; slow?: number; rage?: number };
  jump?: { min: number; max: number; dmg: number };
  charge?: number;
  heal?: number;
  elixirEvery?: number;
  minRange?: number;
  ramp?: number;
  anywhere?: boolean;
  roll?: number;
  push?: number;
  pull?: number;
  dot?: { dps: number; duration: number };
  grave?: { every: number; delay: number; duration: number };
  freeze?: number;
  stun?: number;
  slow?: number;
  top?: number;
  rage?: number;
  clone?: boolean;
  shared?: boolean;
  buildingDmg?: number;
  reflect?: number;
  spawnDmg?: number;
  spawnR?: number;
}

type Kind = "T" | "B" | "S";
type Row = [Kind, number, number, number, number, number, number, string, number, Powers?];

const rows: Record<string, Row> = {
  "Knight": ["T", 1766, 202, 1.2, 1.2, 1.0, 1, "", 0],
  "Archers": ["T", 304, 107, 0.9, 5, 1.0, 2, "A", 0],
  "Bomber": ["T", 332, 222, 1.6, 4.5, 1.0, 1, "", 1.5],
  "Goblins": ["T", 202, 120, 1.1, 0.8, 2.0, 3, "", 0],
  "Spear Goblins": ["T", 133, 67, 1.1, 5, 2.0, 3, "A", 0],
  "Skeletons": ["T", 81, 81, 1.0, 0.8, 1.5, 3, "", 0],
  "Minions": ["T", 230, 100, 1.0, 2, 1.5, 3, "AF", 0],
  "Minion Horde": ["T", 230, 100, 1.0, 2, 1.5, 6, "AF", 0],
  "Barbarians": ["T", 670, 192, 1.4, 0.8, 1.0, 5, "", 0],
  "Elite Barbarians": ["T", 1341, 318, 1.4, 0.8, 1.5, 2, "", 0],
  "Royal Giant": ["T", 3025, 340, 1.7, 5, 0.75, 1, "B", 0],
  "Firecracker": ["T", 272, 150, 3.0, 6, 1.5, 1, "A", 1.2],
  "Royal Recruits": ["T", 900, 141, 1.3, 1.0, 1.0, 6, "", 0],
  "Skeleton Barrel": ["T", 528, 100, 1.0, 0.8, 1.5, 1, "BF", 0, { death: { card: "Skeletons", count: 6 } }],
  "Goblin Gang": ["T", 170, 100, 1.1, 1.5, 2.0, 5, "A", 0],
  "Bats": ["T", 81, 81, 1.3, 0.8, 2.0, 5, "AF", 0],
  "Electro Spirit": ["T", 230, 150, 0.3, 1.5, 2.0, 1, "AK", 1.5, { stun: 0.5 }],
  "Fire Spirit": ["T", 230, 190, 0.3, 1.5, 2.0, 1, "AK", 2],
  "Ice Spirit": ["T", 230, 86, 0.3, 1.5, 2.0, 1, "AK", 1.5, { freeze: 1.3 }],
  "Skeleton Dragons": ["T", 400, 100, 1.6, 3.5, 1.5, 2, "AF", 1],
  "Rascals": ["T", 700, 110, 1.2, 3, 1.0, 3, "A", 0],
  "Berserker": ["T", 700, 150, 0.8, 0.8, 2.0, 1, "", 0],
  "Arrows": ["S", 0, 366, 0.8, 4, 0, 0, "", 0],
  "Zap": ["S", 0, 192, 0.1, 2.5, 0, 0, "", 0, { stun: 0.5 }],
  "Giant Snowball": ["S", 0, 192, 0.8, 2.5, 0, 0, "", 0, { slow: 2.5 }],
  "Royal Delivery": ["S", 0, 300, 1.5, 3, 0, 0, "G", 0, { spawn: { card: "Royal Recruits", count: 1, single: true } }],
  "Cannon": ["B", 822, 127, 1.0, 5.5, 0, 1, "", 0, { life: 30 }],
  "Mortar": ["B", 1157, 364, 5.0, 11, 0, 1, "", 2, { life: 30, minRange: 3.5, deploy: 3.5 }],
  "Tesla": ["B", 1182, 190, 1.1, 5.5, 0, 1, "A", 0, { life: 35 }],
  "Musketeer": ["T", 720, 218, 1.1, 6, 1.0, 1, "A", 0],
  "Valkyrie": ["T", 1908, 243, 1.5, 1.0, 1.0, 1, "", 1.3],
  "Mini P.E.K.K.A": ["T", 1361, 720, 1.6, 0.8, 1.5, 1, "", 0],
  "Hog Rider": ["T", 1696, 319, 1.6, 0.8, 2.0, 1, "B", 0],
  "Giant": ["T", 4091, 254, 1.5, 1.0, 0.75, 1, "B", 0],
  "Wizard": ["T", 720, 281, 1.4, 5.5, 1.0, 1, "A", 1.5],
  "Battle Ram": ["T", 762, 286, 1.5, 0.8, 1.0, 1, "B", 0, { charge: 3, death: { card: "Barbarians", count: 2 } }],
  "Ice Golem": ["T", 1256, 84, 2.5, 0.8, 0.75, 1, "B", 0, { death: { dmg: 70, r: 2, slow: 2 } }],
  "Dart Goblin": ["T", 256, 123, 0.7, 6.5, 2.0, 1, "A", 0],
  "Flying Machine": ["T", 578, 169, 1.1, 6, 1.5, 1, "AF", 0],
  "Zappies": ["T", 540, 67, 2.1, 4.5, 1.0, 3, "A", 0, { stun: 0.5 }],
  "Battle Healer": ["T", 1800, 140, 1.5, 1.0, 1.0, 1, "", 0, { heal: 60 }],
  "Elixir Golem": ["T", 2400, 170, 1.3, 0.8, 0.75, 1, "B", 0],
  "Three Musketeers": ["T", 720, 218, 1.1, 6, 1.0, 3, "A", 0],
  "Royal Hogs": ["T", 790, 72, 1.2, 0.8, 2.0, 4, "B", 0],
  "Heal Spirit": ["T", 230, 60, 0.3, 1.5, 2.0, 1, "AK", 2, { heal: 300 }],
  "Goblin Demolisher": ["T", 1250, 180, 1.8, 5, 1.0, 1, "", 2],
  "Mega Minion": ["T", 835, 290, 1.6, 2, 1.0, 1, "AF", 0],
  "Furnace": ["B", 1000, 0, 0, 0, 0, 1, "", 0, { life: 28, spawn: { card: "Fire Spirit", every: 5, count: 1 } }],
  "Goblin Hut": ["B", 1100, 0, 0, 0, 0, 1, "", 0, { life: 29, spawn: { card: "Spear Goblins", every: 3.5, count: 1 } }],
  "Bomb Tower": ["B", 1300, 215, 1.6, 6, 0, 1, "", 1.5, { life: 30, death: { dmg: 215, r: 2 } }],
  "Inferno Tower": ["B", 1400, 120, 0.4, 6, 0, 1, "A", 0, { life: 30, ramp: 6 }],
  "Elixir Collector": ["B", 1100, 0, 0, 0, 0, 1, "", 0, { life: 70, elixirEvery: 8.5 }],
  "Tombstone": ["B", 600, 0, 0, 0, 0, 1, "", 0, { life: 30, spawn: { card: "Skeletons", every: 3.5, count: 2 }, death: { card: "Skeletons", count: 4 } }],
  "Goblin Cage": ["B", 1100, 0, 0, 0, 0, 1, "", 0, { life: 20, death: { card: "Goblin Brawler", count: 1 } }],
  "Goblin Brawler": ["T", 1000, 230, 1.1, 0.8, 1.5, 1, "", 0],
  "Fireball": ["S", 0, 689, 1.0, 2.5, 0, 0, "", 0, { push: 1 }],
  "Rocket": ["S", 0, 1484, 1.6, 2, 0, 0, "", 0],
  "Earthquake": ["S", 0, 150, 0.5, 3.5, 0, 0, "G", 0, { buildingDmg: 500, slow: 1 }],
  "P.E.K.K.A": ["T", 3760, 816, 1.8, 1.0, 0.75, 1, "", 0],
  "Golem": ["T", 4784, 312, 2.5, 1.0, 0.75, 1, "B", 0, { deploy: 3, death: { card: "Golemite", count: 2, dmg: 200, r: 2 } }],
  "Golemite": ["T", 1000, 100, 2.5, 0.8, 0.75, 1, "B", 0, { death: { dmg: 80, r: 1.5 } }],
  "Prince": ["T", 1920, 392, 1.4, 1.0, 1.0, 1, "", 0, { charge: 2 }],
  "Dark Prince": ["T", 1600, 230, 1.3, 1.0, 1.0, 1, "", 1.2, { charge: 2 }],
  "Baby Dragon": ["T", 1152, 160, 1.5, 3.5, 1.5, 1, "AF", 1.5],
  "Witch": ["T", 838, 114, 1.1, 5, 1.0, 1, "A", 1, { spawn: { card: "Skeletons", every: 7, count: 4, first: 1 } }],
  "Skeleton Army": ["T", 81, 81, 1.0, 0.8, 1.5, 15, "", 0],
  "Balloon": ["T", 1680, 800, 3.0, 0.8, 1.0, 1, "BF", 0, { death: { dmg: 250, r: 2 } }],
  "Giant Skeleton": ["T", 3300, 250, 1.5, 1.0, 1.0, 1, "", 0, { death: { dmg: 1500, r: 3 } }],
  "Bowler": ["T", 2040, 290, 2.5, 5, 0.75, 1, "", 1.5, { push: 1 }],
  "Executioner": ["T", 1100, 230, 2.4, 4.5, 1.0, 1, "A", 1.5],
  "Hunter": ["T", 800, 350, 2.2, 4, 1.0, 1, "A", 0],
  "Guards": ["T", 350, 100, 1.1, 0.8, 1.5, 3, "", 0],
  "Cannon Cart": ["T", 1100, 200, 1.0, 5.5, 1.0, 1, "", 0],
  "Electro Dragon": ["T", 1000, 190, 2.1, 3.5, 1.0, 1, "AF", 1.2, { stun: 0.5 }],
  "Goblin Giant": ["T", 3600, 185, 1.7, 1.0, 1.0, 1, "B", 0, { death: { card: "Spear Goblins", count: 1 } }],
  "Electro Giant": ["T", 3900, 150, 1.2, 1.0, 0.75, 1, "B", 0, { reflect: 100 }],
  "Wall Breakers": ["T", 300, 350, 0.3, 0.8, 2.0, 2, "BK", 1.5],
  "X-Bow": ["B", 1000, 39, 0.3, 11.5, 0, 1, "", 0, { life: 30, minRange: 0, deploy: 3.5 }],
  "Goblin Barrel": ["S", 0, 0, 1.1, 1, 0, 0, "", 0, { spawn: { card: "Goblins", count: 1 }, anywhere: true }],
  "Goblin Drill": ["B", 1200, 0, 0, 0, 0, 1, "", 0, { life: 9, spawn: { card: "Goblins", every: 3, count: 1 }, anywhere: true }],
  "Barbarian Barrel": ["S", 0, 205, 0.3, 1.2, 0, 0, "G", 0, { roll: 5, spawn: { card: "Barbarians", count: 1, single: true } }],
  "Tornado": ["S", 0, 118, 0.2, 5.5, 0, 0, "", 0, { pull: 1 }],
  "Poison": ["S", 0, 0, 0.5, 3.5, 0, 0, "", 0, { dot: { dps: 72, duration: 8 } }],
  "Freeze": ["S", 0, 72, 0.3, 3, 0, 0, "", 0, { freeze: 4 }],
  "Lightning": ["S", 0, 877, 1.0, 3.5, 0, 0, "", 0, { top: 3, stun: 0.5 }],
  "Rage": ["S", 0, 0, 0.2, 5, 0, 0, "", 0, { rage: 6 }],
  "Clone": ["S", 0, 0, 0.2, 3, 0, 0, "", 0, { clone: true }],
  "Void": ["S", 0, 530, 0.6, 2.5, 0, 0, "", 0, { shared: true }],
  "Goblin Curse": ["S", 0, 0, 0.3, 3, 0, 0, "", 0, { dot: { dps: 46, duration: 6 } }],
  "Miner": ["T", 1210, 160, 1.2, 0.8, 1.5, 1, "", 0, { anywhere: true }],
  "Princess": ["T", 261, 160, 3.0, 9, 1.0, 1, "A", 2],
  "Ice Wizard": ["T", 650, 75, 1.7, 5.5, 1.0, 1, "A", 1.5, { slow: 2 }],
  "Electro Wizard": ["T", 650, 192, 1.8, 5, 1.5, 1, "A", 0, { stun: 0.5, spawnDmg: 160, spawnR: 2.5 }],
  "Inferno Dragon": ["T", 1100, 100, 0.4, 3.5, 1.0, 1, "AF", 0, { ramp: 5 }],
  "Lumberjack": ["T", 1200, 220, 0.8, 0.8, 2.0, 1, "", 0, { death: { rage: 6, r: 3 } }],
  "Bandit": ["T", 850, 190, 1.0, 0.8, 1.5, 1, "", 0, { charge: 2 }],
  "Night Witch": ["T", 850, 290, 1.5, 0.8, 1.0, 1, "", 0, { spawn: { card: "Bats", every: 5, count: 1, n: 2 }, death: { card: "Bats", count: 3 } }],
  "Royal Ghost": ["T", 1000, 216, 1.8, 0.8, 1.5, 1, "", 1],
  "Magic Archer": ["T", 490, 120, 1.1, 7, 1.0, 1, "A", 0],
  "Ram Rider": ["T", 1500, 300, 1.5, 0.8, 1.0, 1, "B", 0, { charge: 2 }],
  "Sparky": ["T", 1300, 1500, 5.0, 5, 0.75, 1, "", 2],
  "Lava Hound": ["T", 3581, 48, 1.3, 2, 0.75, 1, "BF", 0, { death: { card: "Lava Pup", count: 6 } }],
  "Lava Pup": ["T", 180, 45, 1.0, 1.5, 1.5, 1, "AF", 0],
  "Mega Knight": ["T", 3300, 240, 1.7, 1.2, 1.0, 1, "", 1.2, { jump: { min: 3.5, max: 5, dmg: 536 } }],
  "Fisherman": ["T", 850, 160, 1.3, 0.8, 1.0, 1, "", 0],
  "Mother Witch": ["T", 550, 125, 1.2, 5.5, 1.0, 1, "A", 0],
  "Phoenix": ["T", 1000, 200, 1.1, 2, 1.0, 1, "AF", 1],
  "Goblin Machine": ["T", 1800, 180, 1.2, 2, 1.0, 1, "A", 0],
  "Graveyard": ["S", 0, 0, 0.5, 4, 0, 0, "", 0, { grave: { every: 0.5, delay: 2.2, duration: 9.5 }, anywhere: true }],
  "The Log": ["S", 0, 240, 0.2, 1.9, 0, 0, "G", 0, { roll: 10, push: 1 }],
  "Archer Queen": ["T", 1000, 225, 1.2, 5, 1.0, 1, "A", 0],
  "Golden Knight": ["T", 1800, 160, 0.9, 0.8, 1.0, 1, "", 0],
  "Skeleton King": ["T", 2300, 190, 1.6, 1.0, 1.0, 1, "", 1],
  "Mighty Miner": ["T", 2000, 250, 0.8, 0.8, 1.0, 1, "", 0, { anywhere: true }],
  "Monk": ["T", 1700, 150, 0.9, 0.8, 1.0, 1, "", 0],
  "Little Prince": ["T", 420, 100, 0.9, 5.5, 1.0, 1, "A", 0],
  "Goblinstein": ["T", 2800, 220, 1.5, 1.0, 0.75, 1, "", 0],
  "Boss Bandit": ["T", 2000, 250, 1.1, 0.8, 1.5, 1, "", 0, { charge: 2 }],
};

export interface Rule {
  name: string;
  mark: string;
  type: Kind;
  cost: number;
  hp: number;
  dmg: number;
  hitSpeed: number;
  range: number;
  speed: number;
  count: number;
  flies: boolean;
  hitsAir: boolean;
  onlyBuildings: boolean;
  kamikaze: boolean;
  ground: boolean;
  splash: number;
  extra: Powers;
}

const rules = new Map<string, Rule>();
for (const [name, [type, hp, dmg, hitSpeed, range, speed, count, flags, splash, extra = {}]] of Object.entries(rows)) {
  const words = name.replace(/\./g, "").split(/\s+/);
  const mark = (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
  rules.set(name, { name, mark, type, hp, dmg, hitSpeed, range, speed, count, splash, extra,
    cost: findCard(name)?.elixir ?? 0, flies: flags.includes("F"), hitsAir: flags.includes("A"),
    onlyBuildings: flags.includes("B"), kamikaze: flags.includes("K"), ground: flags.includes("G") });
}

export function rule(name: string): Rule {
  const value = rules.get(name);
  if (!value) throw new Error(`Unknown arena rule: ${name}`);
  return value;
}

export const opponentDecks: Readonly<Record<string, readonly string[]>> = {
  "Hog Cycle": ["Hog Rider", "Musketeer", "Ice Golem", "Cannon", "Ice Spirit", "Skeletons", "Fireball", "The Log"],
  "Golem Beatdown": ["Golem", "Night Witch", "Baby Dragon", "Lumberjack", "Tornado", "Lightning", "Barbarian Barrel", "Mega Minion"],
  "Lava Loon": ["Lava Hound", "Balloon", "Mega Minion", "Minions", "Skeleton Dragons", "Tombstone", "Fireball", "Zap"],
  "Log Bait": ["Goblin Barrel", "Princess", "Goblin Gang", "Knight", "Inferno Tower", "Ice Spirit", "Rocket", "The Log"],
  "X-Bow Siege": ["X-Bow", "Tesla", "Archers", "Knight", "Ice Spirit", "Skeletons", "Fireball", "The Log"],
  "Mega Knight": ["Mega Knight", "Bats", "Bandit", "Ram Rider", "Electro Wizard", "Zap", "Fireball", "Inferno Dragon"],
  "P.E.K.K.A Bridge Spam": ["P.E.K.K.A", "Battle Ram", "Bandit", "Electro Wizard", "Royal Ghost", "Magic Archer", "Zap", "Poison"],
  "Graveyard": ["Graveyard", "Ice Wizard", "Knight", "Baby Dragon", "Tornado", "Poison", "Barbarian Barrel", "Bats"],
};
