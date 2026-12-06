import { opponentDecks, rule, type Powers, type Rule } from "./rules";

export const WIDTH = 18;
export const HEIGHT = 32;
export const BRIDGES = [3.5, 14.5] as const;
const SOUTH = 17;
const NORTH = 15;
const fillers = ["Knight", "Archers", "Fireball", "Skeletons", "Musketeer", "Giant", "Zap", "Minions"];

export type Team = 0 | 1;
export type Position = { x: number; y: number };
type PlacementError = "elixir" | "zone" | "finished";
export type Placement = "placed" | PlacementError;
type Result = "Victory" | "Defeat" | "Draw";
const other = (team: Team): Team => team === 0 ? 1 : 0;
export const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const bridge = (x: number) => x < WIDTH / 2 ? BRIDGES[0] : BRIDGES[1];
const bank = (y: number) => y < NORTH ? 1 : y >= SOUTH ? 0 : -1;
const inWater = (x: number, y: number) => bank(y) === -1 && Math.abs(bridge(x) - x) > 1;

interface Body extends Position {
  team: Team;
  r: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  stun: number;
  freeze: number;
  slow: number;
  target: Actor | null;
}
export interface Tower extends Body { kind: "king" | "princess"; awake: boolean }
export interface Unit extends Body {
  kind: "unit";
  card: Rule;
  deploy: number;
  rage: number;
  ramp: number;
  traveled: number;
  retarget: number;
  jumpCooldown: number;
  spawnCooldown: number;
  elixirCooldown: number;
  healCooldown: number;
  noticedAt: number | null;
  clone: boolean;
}
export type Actor = Tower | Unit;
const building = (a: Actor) => a.kind !== "unit" || a.card.type === "B";
const flying = (a: Actor) => a.kind === "unit" && a.card.flies;
const canHit = (u: Unit, a: Actor) => (!flying(a) || u.card.hitsAir) && (!u.card.onlyBuildings || building(a));

function tower(team: Team, kind: Tower["kind"], x: number, y: number): Tower {
  const king = kind === "king";
  const hp = king ? 6144 : 3584;
  return { team, kind, x, y, hp, maxHp: hp, r: king ? 1.4 : 1.1, cooldown: 0, stun: 0, slow: 0, freeze: 0, awake: !king, target: null };
}
interface Player { hand: Rule[]; queue: Rule[]; crowns: number; elixir: number }
function player(names: readonly string[]): Player {
  const deck = names.slice(0, 8).map(rule);
  while (deck.length < 8) deck.push(rule(fillers[deck.length]));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { hand: deck.splice(0, 4), queue: deck, crowns: 0, elixir: 5 };
}

type Impact = Pick<Powers, "freeze" | "slow" | "stun" | "push" | "buildingDmg" | "shared" | "top"> & { towerMul?: number; ground?: boolean };
interface Timed extends Position { t: number; duration: number; r: number; team: Team }
export type FieldEffect = Timed & (
  | { kind: "blast" | "target" | "deploy" | "freeze" | "rage" | "hit" | "fall" }
  | { kind: "poison"; dps: number }
  | { kind: "grave"; acc: number; every: number }
  | { kind: "roll"; hit: Set<Actor>; length: number; damage: number; knockback: boolean; spawn?: string }
);
export interface Shot extends Position { team: Team; end: Position; t: number; duration: number; spell: boolean; impact: () => void }
export interface DamageNumber extends Position { amount: number; t: number; team: Team }

export class Battle {
  readonly players: [Player, Player];
  readonly towers: Tower[] = [tower(1, "princess", 3.5, 6.5), tower(1, "princess", 14.5, 6.5), tower(1, "king", 9, 2.5), tower(0, "princess", 3.5, 25.5), tower(0, "princess", 14.5, 25.5), tower(0, "king", 9, 29.5)];
  readonly units: Unit[] = [];
  readonly effects: FieldEffect[] = [];
  readonly shots: Shot[] = [];
  readonly damageNumbers: DamageNumber[] = [];
  result: Result | null = null;
  time = 0;
  overtime = false;
  message = "";
  private messageUntil = 0;
  private thinkIn = 0;

  constructor(names: readonly string[], opponent: string) {
    this.players = [player(names), player(opponentDecks[opponent])];
  }

  get secondsLeft() { return Math.max(0, Math.floor((this.overtime ? 240 : 180) - this.time)); }

  announce(text: string) { this.message = text; this.messageUntil = this.time + 2.2; }

  private inDeploymentZone(team: Team, card: Rule, p: Position) {
    if (p.x < 0 || p.x >= WIDTH || p.y < 0 || p.y >= HEIGHT) return false;
    if (card.type === "S" || card.extra.anywhere || bank(p.y) === team) return true;
    const leftLane = p.x < WIDTH / 2;
    return (team === 0 ? p.y >= 9 && p.y < SOUTH : p.y >= NORTH && p.y < HEIGHT - 9) &&
      this.towers.some(t => t.team !== team && t.kind === "princess" && (t.x < WIDTH / 2) === leftLane && t.hp <= 0);
  }

  placementError(team: Team, card: Rule, p: Position): PlacementError | null {
    if (this.result !== null) return "finished";
    if (this.players[team].elixir < card.cost) return "elixir";
    return this.inDeploymentZone(team, card, p) ? null : "zone";
  }

  play(team: Team, index: number, p: Position): Placement {
    const side = this.players[team];
    const card = side.hand[index];
    const error = this.placementError(team, card, p);
    if (error !== null) return error;
    side.elixir -= card.cost;
    side.hand[index] = side.queue[0];
    side.queue.copyWithin(0, 1);
    side.queue[side.queue.length - 1] = card;
    if (card.type === "S") this.cast(team, card, p);
    else {
      const unit = this.spawn(team, card, p, card.count, card.extra.deploy ?? 1);
      if (card.extra.spawnDmg) this.splash(team, p, card.extra.spawnR ?? 2, card.extra.spawnDmg, unit, { stun: 0.5 });
      this.ring("deploy", team, p, 1.2, 0.5);
    }
    return "placed";
  }

  private spawn(team: Team, card: Rule, p: Position, count: number, deploy = 0, clone = false): Unit {
    const start = this.units.length;
    const extra = card.extra;
    const spread = count > 1 ? 0.45 + count * 0.05 : 0;
    for (let i = 0; i < count; i++) {
      const angle = 2 * Math.PI * i / count;
      const hp = clone ? 1 : card.hp;
      this.units.push({ kind: "unit", card, team, deploy, clone, hp, maxHp: hp, x: clamp(p.x + Math.cos(angle) * spread, 0.5, WIDTH - 0.5), y: clamp(p.y + Math.sin(angle) * spread, 0.5, HEIGHT - 0.5),
        r: card.type === "B" ? 0.9 : Math.min(0.75, 0.28 + Math.sqrt(card.hp) / 90), cooldown: card.hitSpeed / 2, target: null,
        stun: 0, slow: 0, freeze: 0, rage: 0, ramp: 0, traveled: 0, retarget: 0, jumpCooldown: 0, noticedAt: null,
        spawnCooldown: extra.spawn?.first ?? extra.spawn?.every ?? 0, healCooldown: 0, elixirCooldown: extra.elixirEvery ?? 0 });
    }
    return this.units[start];
  }

  private ring(kind: "blast" | "target" | "deploy" | "freeze" | "rage" | "hit" | "fall", team: Team, p: Position, r: number, duration: number) {
    this.effects.push({ kind, x: p.x, y: p.y, team, r, duration, t: 0 });
  }

  private heal(team: Team, p: Position, radius: number, amount: number) {
    for (const u of this.units) if (u.hp > 0 && u.team === team && !building(u) && distance(u, p) <= radius) u.hp = Math.min(u.maxHp, u.hp + amount);
  }

  private damage(t: Actor, amount: number, from: Actor | null, impact?: Impact) {
    if (t.hp <= 0) return;
    if (t.kind === "king") t.awake = true;
    if (impact?.stun) t.stun = Math.max(t.stun, impact.stun);
    if (impact?.freeze) t.freeze = Math.max(t.freeze, impact.freeze);
    if (impact?.slow) t.slow = Math.max(t.slow, impact.slow);
    if (!impact && from?.kind === "unit" && from.card.extra.ramp) from.ramp = Math.min(from.card.extra.ramp, from.ramp + 1);
    if (amount >= 1) this.damageNumbers.push({ x: t.x, y: t.y - t.r, amount: Math.round(amount), team: from?.team ?? other(t.team), t: 0 });
    t.hp -= amount;
    if (t.hp <= 0) this.die(t);
  }

  private die(t: Actor) {
    t.hp = 0;
    if (t.kind !== "unit") {
      this.ring("fall", t.team, t, 2.5, 0.8);
      const winner = other(t.team);
      if (t.kind === "king") this.players[winner].crowns = 3;
      else {
        this.players[winner].crowns++;
        for (const king of this.towers) if (king.team === t.team && king.kind === "king") king.awake = true;
        this.announce(t.team === 0 ? "Your tower is down!" : "Their tower is down!");
      }
      if (!this.result && (t.kind === "king" || this.overtime)) this.result = winner === 0 ? "Victory" : "Defeat";
      return;
    }
    const death = t.card.extra.death;
    if (death?.dmg) this.splash(t.team, t, death.r ?? 1.5, death.dmg, t, { slow: death.slow });
    if (death?.card) this.spawn(t.team, rule(death.card), t, death.count ?? 1);
    if (death?.rage) this.ring("rage", t.team, t, death.r ?? 3, death.rage);
  }

  private splash(team: Team, p: Position, radius: number, amount: number, from: Actor | null, impact: Impact) {
    let victims: Actor[] = [];
    const matches = (a: Actor) => a.hp > 0 && a.team !== team && !(impact.ground && flying(a)) && distance(p, a) <= radius + a.r * 0.5;
    for (const u of this.units) if (matches(u)) victims.push(u);
    if (impact.top) victims = victims.sort((a, b) => b.hp - a.hp).slice(0, impact.top);
    for (const t of this.towers) if (matches(t)) { victims.push(t); if (impact.top) break; }
    for (const a of victims) {
      const dmg = impact.shared ? amount * (victims.length >= 4 ? 0.35 : victims.length >= 2 ? 0.6 : 1) : a.kind !== "unit" ? amount * (impact.towerMul ?? 0.35) : building(a) ? (impact.buildingDmg ?? amount) : amount;
      this.damage(a, dmg, from, impact);
      if (impact.push && a.hp > 0 && !building(a)) {
        const d = distance(a, p) || 1;
        a.x = clamp(a.x + 0.8 * (a.x - p.x) / d, 0.4, WIDTH - 0.4);
        a.y = clamp(a.y + 0.8 * (a.y - p.y) / d, 0.4, HEIGHT - 0.4);
      }
    }
  }

  private cast(team: Team, card: Rule, p: Position) {
    const e = card.extra;
    this.ring("target", team, p, card.range, card.hitSpeed + 0.3);
    if (e.roll) {
      this.effects.push({ kind: "roll", x: p.x, y: p.y + (team === 0 ? 1 : -1), r: card.range, t: 0, duration: e.roll / 5, team, hit: new Set(), length: e.roll, damage: card.dmg, knockback: !!e.push, spawn: e.spawn?.card });
      return;
    }
    this.shots.push({ team, x: 9, y: team === 0 ? 29 : 3, end: p, t: 0, duration: card.hitSpeed, spell: true, impact: () => {
      const base = { team, x: p.x, y: p.y, r: card.range, t: 0 };
      if (e.spawn) { const child = rule(e.spawn.card); this.spawn(team, child, p, e.spawn.single ? 1 : child.count); }
      if (e.grave) this.effects.push({ ...base, kind: "grave", acc: -e.grave.delay, every: e.grave.every, duration: e.grave.duration });
      if (e.dot) this.effects.push({ ...base, kind: "poison", dps: e.dot.dps, duration: e.dot.duration });
      if (e.rage) this.ring("rage", team, p, card.range, e.rage);
      const n = this.units.length;
      if (e.pull || e.clone) for (let i = 0; i < n; i++) {
        const u = this.units[i];
        if (u.hp <= 0 || building(u) || distance(p, u) > card.range) continue;
        if (e.pull && u.team !== team) { u.x += (p.x - u.x) * 0.8; u.y += (p.y - u.y) * 0.8; }
        if (e.clone && u.team === team) this.spawn(team, u.card, { x: u.x + 0.4, y: u.y + 0.4 }, 1, 0, true);
      }
      if (card.dmg) this.splash(team, p, card.range, card.dmg, null, { ...e, ground: card.ground, towerMul: card.name === "Rocket" || card.name === "Lightning" ? 0.5 : 0.35 });
      this.ring(e.freeze ? "freeze" : "blast", team, p, card.range, e.freeze ?? 0.45);
    } });
  }

  private target(u: Unit): Actor | null {
    let best: Actor | null = null, gap = 5.5;
    if (!u.card.onlyBuildings) for (const unit of this.units) {
      if (unit.team === u.team || unit.hp <= 0 || building(unit) || !canHit(u, unit)) continue;
      const d = distance(u, unit) - unit.r;
      if (d < gap) { best = unit; gap = d; }
    }
    if (best) return best;
    gap = Infinity;
    for (const structure of this.units) {
      if (structure.team === u.team || structure.hp <= 0 || !building(structure)) continue;
      const d = distance(u, structure) - structure.r;
      if (d < gap) { best = structure; gap = d; }
    }
    for (const tower of this.towers) {
      if (tower.team === u.team || tower.hp <= 0) continue;
      const d = distance(u, tower) - tower.r;
      if (d < gap) { best = tower; gap = d; }
    }
    return best;
  }

  private approach(u: Unit, t: Actor, dt: number) {
    const bx = bridge(u.x);
    let x = t.x, y = t.y;
    if (!u.card.flies && bank(u.y) !== -1 && bank(t.y) !== -1 && bank(u.y) !== bank(t.y)) {
      x = bx;
      y = Math.abs(u.x - bx) <= 0.6 ? (u.team === 0 ? NORTH - 1 : SOUTH + 1) : (u.team === 0 ? Math.max(u.y, SOUTH + 0.3) : Math.min(u.y, NORTH - 0.3));
    }
    const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
    if (d < 0.001) return;
    const charged = u.card.extra.charge && u.traveled >= u.card.extra.charge;
    const length = Math.min(d, dt * u.card.speed * (charged ? 2 : 1) * (u.rage > 0 ? 1.35 : 1) * (u.slow > 0 ? 0.65 : 1));
    let nx = u.x + dx / d * length, ny = u.y + dy / d * length;
    if (!u.card.flies && inWater(nx, ny)) { nx = u.x + Math.sign(bx - u.x) * length; ny = u.y; if (inWater(nx, ny)) nx = u.x; }
    u.x = clamp(nx, 0.4, WIDTH - 0.4); u.y = clamp(ny, 0.4, HEIGHT - 0.4); u.traveled += length;
    u.cooldown = Math.max(u.card.hitSpeed / 2, u.cooldown - dt);
  }

  private attack(u: Unit, t: Actor) {
    const c = u.card, e = c.extra;
    const damage = c.dmg * (1 + u.ramp * 0.8) * (e.charge && u.traveled >= e.charge ? 2 : 1);
    if (c.kamikaze && e.heal) this.heal(u.team, u, 2.5, e.heal);
    const hit = () => {
      if (t.hp <= 0) return;
      if (c.splash) this.splash(u.team, t, c.splash, damage, u, { stun: e.stun, slow: e.slow, freeze: e.freeze, towerMul: 1, ground: !c.hitsAir });
      else this.damage(t, damage, u, e.stun || e.freeze || e.slow ? e : undefined);
      this.ring("hit", u.team, t, 0.35, 0.15);
    };
    if (c.range >= 2.5 && !building(u)) this.shots.push({ team: u.team, x: u.x, y: u.y, end: t, t: 0, duration: Math.max(0.1, distance(u, t) / 9), spell: false, impact: hit });
    else hit();
    if (e.reflect && !building(t) && distance(u, t) < 1.5) this.damage(t, e.reflect, u);
    if (c.kamikaze) { u.hp = 0; this.ring("blast", u.team, u, c.splash || 1, 0.4); }
    u.traveled = 0;
  }

  private updateUnit(u: Unit, dt: number) {
    if (u.hp <= 0) return;
    const c = u.card, e = c.extra;
    if (e.elixirEvery && (u.elixirCooldown -= dt) <= 0) {
      u.elixirCooldown = e.elixirEvery;
      this.players[u.team].elixir = Math.min(10, this.players[u.team].elixir + 1);
    }
    if (u.deploy > 0) { u.deploy -= dt; return; }
    if (e.life && (u.hp -= u.maxHp * dt / e.life) <= 0) { this.die(u); return; }
    if (u.jumpCooldown > 0) u.jumpCooldown -= dt;
    if (u.stun > 0) { u.stun -= dt; u.traveled = 0; }
    if (u.freeze > 0) { u.freeze -= dt; return; }
    if (u.slow > 0) u.slow -= dt;
    if (u.rage > 0) u.rage -= dt;
    if (e.spawn?.every && (u.spawnCooldown -= dt) <= 0) {
      u.spawnCooldown = e.spawn.every;
      this.spawn(u.team, rule(e.spawn.card), { x: u.x, y: u.y + (u.team === 0 ? -1 : 1) }, e.spawn.n ?? e.spawn.count);
    }
    if (e.heal && c.name === "Battle Healer" && (u.healCooldown -= dt) <= 0) { u.healCooldown = 1; this.heal(u.team, u, 3, e.heal); }
    if (building(u) && !c.dmg) return;
    u.retarget -= dt;
    if (!u.target || u.target.hp <= 0 || u.retarget <= 0) {
      const next = this.target(u);
      if (u.target !== next) u.ramp = 0;
      u.target = next; u.retarget = 0.4;
    }
    const t = u.target;
    if (!t || u.stun > 0) return;
    const gap = distance(u, t) - t.r - (building(u) ? 0 : u.r * 0.3);
    if (gap <= Math.max(c.range, 0.6)) {
      if (e.minRange && gap < e.minRange) { u.target = null; return; }
      if ((u.cooldown -= dt * (u.rage > 0 ? 1.35 : 1)) <= 0) { u.cooldown = c.hitSpeed; this.attack(u, t); }
    } else if (!building(u)) {
      if (e.jump && t.kind === "unit" && gap >= e.jump.min && gap <= e.jump.max && u.jumpCooldown <= 0) {
        const fraction = t.r / Math.max(0.01, distance(u, t));
        u.x = t.x + (u.x - t.x) * fraction; u.y = t.y + (u.y - t.y) * fraction;
        this.splash(u.team, u, 2.2, e.jump.dmg, u, { towerMul: 1, ground: true });
        this.ring("fall", u.team, u, 2.2, 0.4); u.cooldown = c.hitSpeed; u.jumpCooldown = 2;
      } else this.approach(u, t, dt);
    }
  }

  private updateTower(t: Tower, dt: number) {
    if (!t.awake || t.hp <= 0) return;
    const range = t.kind === "king" ? 7 : 7.5;
    t.cooldown -= dt;
    let target = t.target;
    if (!target || target.hp <= 0 || distance(t, target) - target.r > range) {
      target = null;
      let best = Infinity;
      for (const u of this.units) if (u.hp > 0 && u.team !== t.team) {
        const d = distance(t, u) - u.r;
        if (d <= range && d < best) { best = d; target = u; }
      }
      t.target = target;
    }
    if (target && t.cooldown <= 0) {
      const end = target;
      t.cooldown = t.kind === "king" ? 1 : 0.8;
      this.shots.push({ team: t.team, x: t.x, y: t.y - 0.6, t: 0, duration: Math.max(0.15, distance(t, end) / 9), end, spell: false, impact: () => this.damage(end, 128, t) });
    }
  }

  private updateEffect(f: FieldEffect, dt: number) {
    f.t += dt;
    if (f.kind === "roll") {
      const dir = f.team === 0 ? -1 : 1, y = f.y + dir * f.length * Math.min(1, f.t / f.duration);
      const hit = (u: Actor) => {
        if (u.team === f.team || u.hp <= 0 || flying(u) || f.hit.has(u) || Math.abs(u.x - f.x) > f.r + u.r * 0.5 || Math.abs(u.y - y) > 0.8) return;
        f.hit.add(u); this.damage(u, f.damage * (u.kind === "unit" ? 1 : 0.35), null);
        if (f.knockback && !building(u)) u.y = clamp(u.y + dir * 0.8, 0.4, HEIGHT - 0.4);
      };
      this.units.forEach(hit); this.towers.forEach(hit);
      if (f.t >= f.duration && f.spawn) this.spawn(f.team, rule(f.spawn), { x: f.x, y }, 1);
    } else if (f.kind === "grave") {
      f.acc += dt;
      while (f.acc >= f.every) {
        f.acc -= f.every;
        const angle = Math.random() * Math.PI * 2, r = Math.random() * f.r;
        this.spawn(f.team, rule("Skeletons"), { x: f.x + Math.cos(angle) * r, y: f.y + Math.sin(angle) * r }, 1);
      }
    } else if (f.kind === "poison") {
      const poison = (a: Actor) => { if (a.team !== f.team && a.hp > 0 && distance(f, a) <= f.r + a.r / 2) this.damage(a, f.dps * dt * (a.kind === "unit" ? 1 : 0.35), null); };
      this.units.forEach(poison); this.towers.forEach(poison);
    } else if (f.kind === "rage") {
      for (const u of this.units) if (u.team === f.team && distance(f, u) <= f.r) u.rage = Math.max(0.3, u.rage);
    }
  }

  private think() {
    const p = this.players[1];
    const threats: Unit[] = [];
    let threat: Unit | null = null, highest = -1;
    for (const u of this.units) {
      if (u.team === 1 || u.hp <= 0 || u.y >= SOUTH + 2) { u.noticedAt = null; continue; }
      if (u.noticedAt === null) u.noticedAt = this.time + 0.8 + Math.random() * 0.8;
      if (this.time < u.noticedAt) continue;
      threats.push(u);
      const value = u.hp / 400 + (u.card.onlyBuildings ? 2 : 0) + (u.card.flies ? 0.5 : 0);
      if (value > highest) { highest = value; threat = u; }
    }
    if (threat) {
      const lead = threat;
      const cluster = threats.filter(u => distance(u, lead) < 3).length;
      let best = -1, bestScore = 0;
      for (let i = 0; i < 4; i++) {
        const s = p.hand[i];
        if (s.cost > p.elixir) continue;
        if (s.type === "S") {
          const kills = threats.filter(u => distance(u, lead) < s.range && u.hp <= s.dmg * 0.95).length;
          if ((cluster >= 3 && s.dmg >= 150) || kills >= 2 || (kills && s.cost <= 3 && lead.hp <= s.dmg)) {
            if (this.play(1, i, { x: lead.x, y: lead.y }) === "placed") return;
          }
        } else {
          const score = (lead.card.flies ? s.hitsAir ? 3 : -5 : 0) + (lead.card.onlyBuildings && s.type === "B" ? 3 : 0) +
            (lead.hp > 2000 ? s.dmg / Math.max(0.3, s.hitSpeed) / 150 : 0) + (cluster >= 3 && s.splash ? 2 : 0) +
            (lead.hp < 400 && s.count >= 3 ? 1 : 0) + Math.min(2, s.hp / 1000) - s.cost * 0.25 - (s.onlyBuildings ? 4 : 0);
          if (score > bestScore) { best = i; bestScore = score; }
        }
      }
      if (best >= 0) {
        const card = p.hand[best], defensiveBuilding = card.type === "B";
        const pos = { x: defensiveBuilding ? 9 : clamp(lead.x + (lead.x < 9 ? 0.5 : -0.5), 1, 17), y: defensiveBuilding ? 9.5 : lead.y + (6.5 - lead.y) * 0.45 };
        if (!this.inDeploymentZone(1, card, pos)) pos.y = NORTH - 1.5;
        if (this.play(1, best, pos) === "placed") return;
      }
    }
    const x = Math.random() < 0.5 ? BRIDGES[0] : BRIDGES[1];
    for (let i = 0; i < 4; i++) {
      const c = p.hand[i], spare = p.elixir - c.cost;
      if (spare < 0) continue;
      if (c.type === "T" && c.onlyBuildings && (c.hp >= 2500 ? p.elixir >= 8 : spare >= 2 || this.time > 120)) {
        this.play(1, i, { x, y: c.hp >= 2500 ? 2.5 : NORTH - 1 }); return;
      }
      if (c.type === "B" && c.range > 8 && spare >= 3 && !this.units.some(u => u.team === 1 && u.hp > 0 && building(u))) {
        this.play(1, i, { x, y: NORTH - 3 }); return;
      }
      if (c.type === "S" && c.extra.anywhere && spare >= 1 && Math.random() < 0.5) {
        const tower = this.towers.find(t => t.team === 0 && t.hp > 0);
        if (tower) { this.play(1, i, { x: tower.x, y: tower.y + 1.5 }); return; }
      }
    }
    let lead: Unit | null = null;
    for (const u of this.units) if (u.team === 1 && u.hp > 0 && !building(u) && u.y > 8 && (!lead || u.y > lead.y)) lead = u;
    if (lead) for (let i = 0; i < 4; i++) {
      const c = p.hand[i];
      if (c.type === "T" && !c.onlyBuildings && (c.hitsAir || c.splash || c.range >= 4) && this.play(1, i, { x: lead.x, y: lead.y - 2 }) === "placed") return;
    }
    if (p.elixir >= 9.6) {
      let cheapest = -1;
      for (let i = 0; i < 4; i++) if (p.hand[i].type === "T" && (cheapest < 0 || p.hand[i].cost < p.hand[cheapest].cost)) cheapest = i;
      if (cheapest >= 0) this.play(1, cheapest, { x, y: 3 });
    }
  }

  step(dt: number) {
    if (this.result) return;
    const before = this.time;
    this.time += dt;
    if (this.message && this.time >= this.messageUntil) this.message = "";
    if (!this.overtime && this.time >= 180) {
      const margin = this.players[0].crowns - this.players[1].crowns;
      if (margin) { this.result = margin > 0 ? "Victory" : "Defeat"; return; }
      this.overtime = true; this.announce("Overtime! First tower wins");
    }
    if (this.overtime && this.time >= 240) { this.result = "Draw"; return; }
    if (before < 120 && this.time >= 120) this.announce("Double elixir!");
    const regen = dt * (this.overtime ? 3 : this.time >= 120 ? 2 : 1) / 2.8;
    for (const p of this.players) p.elixir = Math.min(10, p.elixir + regen);
    if ((this.thinkIn -= dt) <= 0) { this.thinkIn = 0.8 + Math.random() * 0.6; this.think(); }
    for (const u of this.units) this.updateUnit(u, dt);
    for (let i = 0; i < this.units.length; i++) {
      const a = this.units[i];
      if (a.hp <= 0 || building(a)) continue;
      for (let j = i + 1; j < this.units.length; j++) {
        const b = this.units[j];
        if (b.hp <= 0 || building(b) || a.card.flies !== b.card.flies) continue;
        const d = distance(a, b), min = (a.r + b.r) * 0.9;
        if (d >= min || d < 0.0001) continue;
        const f = (min - d) / (2 * d), dx = (b.x - a.x) * f, dy = (b.y - a.y) * f;
        a.x -= dx; a.y -= dy; b.x += dx; b.y += dy;
      }
    }
    for (const t of this.towers) this.updateTower(t, dt);
    let stored = 0;
    for (const s of this.shots) { if ((s.t += dt) >= s.duration) s.impact(); else this.shots[stored++] = s; }
    this.shots.length = stored;
    stored = 0;
    for (const f of this.effects) { this.updateEffect(f, dt); if (f.t < f.duration) this.effects[stored++] = f; }
    this.effects.length = stored;
    stored = 0;
    for (const number of this.damageNumbers) if ((number.t += dt) < 0.9) this.damageNumbers[stored++] = number;
    this.damageNumbers.length = stored;
    stored = 0;
    for (const u of this.units) if (u.hp > 0) this.units[stored++] = u;
    this.units.length = stored;
  }
}
