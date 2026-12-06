import type { CanvasRenderingContext2D, CanvasSize } from "nsh";
import { BRIDGES, HEIGHT, WIDTH, type Battle, type FieldEffect, type Position, type Team, type Tower, type Unit } from "./battle";
import type { Rule } from "./rules";

const TILE = 20;
const TAU = Math.PI * 2;
const colors = ["#438bdf", "#d66559"] as const;
const ink = ["#234e84", "#853f39"] as const;
const light = ["#d2ebff", "#ffe3d5"] as const;

export function terrain(ctx: CanvasRenderingContext2D, size: CanvasSize) {
  ctx.scale(size.width / WIDTH, size.height / HEIGHT);
  const green = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  green.addColorStop(0, "#61965c"); green.addColorStop(0.5, "#82af68"); green.addColorStop(1, "#61965c");
  ctx.fillStyle = green; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#274d3120"; ctx.beginPath();
  for (let y = 0; y < HEIGHT; y++) for (let x = y % 2; x < WIDTH; x += 2) ctx.rect(x, y, 1, 1);
  ctx.fill();
  ctx.fillStyle = "#436e56"; ctx.fillRect(0, 14.85, WIDTH, 2.3);
  ctx.fillStyle = "#3883ab"; ctx.fillRect(0, 15, WIDTH, 2);
  ctx.fillStyle = "#6daec2";
  for (let i = 0; i < 9; i++) ctx.fillRect(i * 2 + 0.3, 15.4 + (i % 3) / 3, 0.8, 0.08);
  for (const x of BRIDGES) {
    ctx.fillStyle = "#644631"; ctx.fillRect(x - 1.05, 14.85, 2.1, 2.3);
    ctx.fillStyle = "#d9ab69";
    for (let i = 0; i < 6; i++) ctx.fillRect(x - 0.94, 14.85 + i * 0.38, 1.88, 0.31);
  }
}

function disk(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill();
}
function ring(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, width: number) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.stroke();
}
function health(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, fraction: number, team: Team) {
  ctx.fillStyle = "#192f39"; ctx.fillRect(x - width / 2, y, width, 3);
  ctx.fillStyle = light[team]; ctx.fillRect(x - width / 2, y, fraction * width, 3);
}

function drawTower(ctx: CanvasRenderingContext2D, t: Tower) {
  const x = t.x * TILE, y = t.y * TILE, r = t.r * TILE;
  ctx.fillStyle = "#274d3159"; ctx.beginPath(); ctx.ellipse(x, y + r * 0.8, r * 1.2, r * 0.44, 0, 0, TAU); ctx.fill();
  if (t.hp <= 0) {
    ctx.fillStyle = "#677267"; ctx.fillRect(x - 0.9 * r, y, r * 1.6, 0.55 * r);
    ctx.fillStyle = "#535e53"; ctx.fillRect(x + 0.22 * r, y - 0.24 * r, r * 0.65, r * 0.5); return;
  }
  ctx.fillStyle = ink[t.team]; ctx.fillRect(x - r * 0.87, y - r * 0.8, r * 1.74, r * 1.66);
  ctx.fillStyle = colors[t.team]; ctx.fillRect(x - r, y - r * 0.96, 2 * r, r * 0.63);
  ctx.fillStyle = "#e7d4ad"; ctx.fillRect(x - r, y - r * 0.98, 2 * r, r * 0.2);
  for (let i = -1; i <= 1; i++) ctx.fillRect(x + (i * 0.79 - 0.19) * r, y - r * 1.22, r * 0.38, r * 0.34);
  ctx.fillStyle = "#1e303b"; ctx.fillRect(x - r * 0.2, y - r * 0.1, r * 0.4, r * 0.6);
  if (t.kind === "king") {
    ctx.fillStyle = "#f9d371"; ctx.beginPath(); ctx.moveTo(x - 9, y - r * 1.22);
    ctx.lineTo(x - 10, y - r * 1.56); ctx.lineTo(x - 4, y - r * 1.43); ctx.lineTo(x, y - r * 1.67);
    ctx.lineTo(x + 4, y - r * 1.43); ctx.lineTo(x + 10, y - r * 1.56); ctx.lineTo(x + 9, y - r * 1.22); ctx.closePath(); ctx.fill();
    if (!t.awake) { ctx.fillStyle = "#edf2db"; ctx.font = "bold 9px sans-serif"; ctx.fillText("zZ", x + r, y - r); }
  }
  health(ctx, x, y + r, r * 2, t.hp / t.maxHp, t.team);
  ctx.font = "bold 10px sans-serif"; ctx.lineWidth = 2; ctx.strokeStyle = "#263c30"; ctx.fillStyle = "#fff9e8";
  const hp = String(Math.ceil(t.hp)); ctx.strokeText(hp, x, y + r + 13); ctx.fillText(hp, x, y + r + 13);
}

function drawUnit(ctx: CanvasRenderingContext2D, u: Unit) {
  const x = u.x * TILE, base = u.y * TILE, y = base - (u.card.flies ? 9 : 0), r = u.r * TILE;
  ctx.fillStyle = "#253d3360"; ctx.beginPath(); ctx.ellipse(x + 1, base + r * 0.56, r * 0.95, r * 0.36, 0, 0, TAU); ctx.fill();
  if (u.deploy > 0) ctx.globalAlpha = 0.62;
  const fill = u.freeze > 0 || u.clone ? "#83bfd8" : ink[u.team];
  if (u.card.type === "B") {
    ctx.fillStyle = fill; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = colors[u.team]; ctx.lineWidth = 2; ctx.strokeRect(x - r, y - r, r * 2, r * 2);
  } else { disk(ctx, x, y, r, fill); ring(ctx, x, y, r, colors[u.team], 2); }
  const halo = u.stun > 0 ? "#ffe47a" : u.rage > 0 ? "#efaaef" : u.slow > 0 ? "#b9e8fb" : null;
  if (halo) ring(ctx, x, y, r + 2.5, halo, 1.6);
  ctx.font = "bold 9px sans-serif"; ctx.fillStyle = "#ffffff"; ctx.fillText(u.card.mark, x, y + 3, 2 * r - 2);
  ctx.globalAlpha = 1;
  if (u.hp < u.maxHp) health(ctx, x, y - r - 5, Math.max(14, r * 2), u.hp / u.maxHp, u.team);
  if (u.deploy > 0) {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, u.deploy / (u.card.extra.deploy || 1))); ctx.stroke();
  }
}

function drawEffect(ctx: CanvasRenderingContext2D, f: FieldEffect) {
  const x = f.x * TILE, y = f.y * TILE, r = f.r * TILE, p = Math.min(1, f.t / f.duration);
  switch (f.kind) {
    case "roll": {
      const yy = y + (f.team === 0 ? -1 : 1) * f.length * TILE * p;
      ctx.fillStyle = "#795334"; ctx.fillRect(x - r, yy - 5, 2 * r, 10); ctx.fillStyle = "#cf9c61"; ctx.fillRect(x - r + 2, yy - 3, 2 * r - 4, 2); break;
    }
    case "target": ring(ctx, x, y, r, light[f.team], 1.5); break;
    case "rage": disk(ctx, x, y, r, "#bd54c64f"); break;
    case "grave": ring(ctx, x, y, r, "#48435fa0", 2); break;
    case "poison": disk(ctx, x, y, r, "#9ccd4c66"); break;
    case "freeze": disk(ctx, x, y, r, "#acd6f177"); break;
    case "hit": case "blast": case "fall": case "deploy":
      ctx.globalAlpha = 1 - p;
      if (f.kind === "deploy") ring(ctx, x, y, r * (0.3 + p), light[f.team], 2);
      else disk(ctx, x, y, r * (0.5 + p * 0.7), f.kind === "hit" ? "#fff9cf" : "#f6af58");
      ctx.globalAlpha = 1; break;
  }
}

export function battlefield(ctx: CanvasRenderingContext2D, size: CanvasSize, battle: Battle, card: Rule | null, aim: Position | null) {
  ctx.scale(size.width / (WIDTH * TILE), size.height / (HEIGHT * TILE));
  ctx.textAlign = "center";
  if (card) {
    ctx.fillStyle = "#fffff92a";
    if (card.type === "S" || card.extra.anywhere) ctx.fillRect(0, 0, WIDTH * TILE, HEIGHT * TILE);
    else {
      ctx.fillRect(0, 17 * TILE, WIDTH * TILE, 15 * TILE);
      for (const t of battle.towers) if (t.team === 1 && t.kind === "princess" && t.hp <= 0) ctx.fillRect(t.x < WIDTH / 2 ? 0 : WIDTH * TILE / 2, 9 * TILE, WIDTH * TILE / 2, 8 * TILE);
    }
  }
  for (const t of battle.towers) drawTower(ctx, t);
  for (const u of battle.units) if (!u.card.flies) drawUnit(ctx, u);
  for (const f of battle.effects) drawEffect(ctx, f);
  for (const s of battle.shots) {
    const f = Math.min(1, s.t / s.duration);
    disk(ctx, (s.x + (s.end.x - s.x) * f) * TILE, (s.y + (s.end.y - s.y) * f) * TILE - Math.sin(f * Math.PI) * (s.spell ? 32 : 6), s.spell ? 4.5 : 2.5, s.spell ? "#ffcc82" : light[s.team]);
  }
  for (const u of battle.units) if (u.card.flies) drawUnit(ctx, u);
  ctx.font = "bold 10px sans-serif";
  for (const n of battle.damageNumbers) {
    ctx.globalAlpha = 1 - n.t / 0.9; ctx.fillStyle = light[n.team]; ctx.strokeStyle = "#20323b"; ctx.lineWidth = 2;
    const text = String(n.amount), yy = n.y * TILE - n.t * 17;
    ctx.strokeText(text, n.x * TILE, yy); ctx.fillText(text, n.x * TILE, yy);
  }
  ctx.globalAlpha = 1;
  if (card && aim) {
    const okay = battle.players[0].elixir >= card.cost && battle.allowed(0, card, aim);
    const x = aim.x * TILE, y = aim.y * TILE;
    ring(ctx, x, y, card.type === "S" ? card.range * TILE : 14, okay ? "#bbf68d" : "#ff9b91", 3);
    ctx.fillStyle = "#192c30"; ctx.fillRect(x - 2, y - 5, 4, 10); ctx.fillRect(x - 5, y - 2, 10, 4);
  }
}
