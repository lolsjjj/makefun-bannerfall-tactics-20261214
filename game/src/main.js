// Bannerfall — a complete turn-based tactics game.
// 8 campaign maps · 12 unit kinds · 20 skills · 10 terrains that fight back.
// Initiative turn order, BFS movement over terrain costs, counterattacks,
// status effects (poison / stun / buffs / shields), enemy AI, win & lose.
import { TERRAIN, SKILLS, CLASSES, MAPS, NAMES_P, NAMES_E } from './data.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 800, TILE = 56, BX = 24, BY = 104, COLS = 14, ROWS = 10;
const PX = 832, PW = 424; // right panel
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed') || 1) >>> 0;
function rng() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (x, y) => x + ',' + y;

let S = null; // game state
let buttons = [];
let aiToken = 0;

function makeUnit(cls, team, x, y, i) {
  const c = CLASSES[cls];
  return {
    id: team + i + cls, cls, team, x, y, name: (team === 'P' ? NAMES_P : NAMES_E)[i % 8],
    hp: c.hp, maxHp: c.hp, shield: 0, cd: {}, poison: 0, stun: 0, buffAtk: 0, buffTurns: 0,
    acted: false, flash: 0,
  };
}
function spawnSlots(team, n, grid) {
  const slots = [];
  const xs = team === 'P' ? [1, 2, 0, 3] : [12, 11, 13, 10];
  for (const x of xs) for (let y = 0; y < ROWS; y++) {
    if (TERRAIN[grid[y][x]].cost < 99 && !slots.some(s => s.x === x && s.y === y)) slots.push({ x, y });
  }
  // spread vertically: pick evenly spaced slots from the first column run
  const picked = [];
  const step = Math.max(1, Math.floor(slots.length / n));
  for (let i = 0; i < n; i++) picked.push(slots[Math.min(slots.length - 1, i * step + (team === 'P' ? 0 : 1))]);
  return picked;
}
function loadMap(idx, keepScore) {
  const m = MAPS[idx];
  const units = [];
  spawnSlots('P', m.player.length, m.grid).forEach((s, i) => units.push(makeUnit(m.player[i], 'P', s.x, s.y, i)));
  spawnSlots('E', m.enemy.length, m.grid).forEach((s, i) => units.push(makeUnit(m.enemy[i], 'E', s.x, s.y, i)));
  S = {
    mapIdx: idx, map: m, units, round: 1, queue: [], qi: 0, activeId: null,
    mode: 'move', skillId: null, cursor: { x: 6, y: 5 }, hover: null,
    log: [`${m.name} — ${m.goal}`], floaters: [], over: null,
    score: keepScore ? S.score : 0, kills: keepScore ? S.kills : 0, banner: m.name, bannerT: 2.2,
  };
  startRound();
}
function alive(team) { return S.units.filter(u => u.hp > 0 && (!team || u.team === team)); }
function unitAt(x, y) { return alive().find(u => u.x === x && u.y === y); }
function active() { return S.units.find(u => u.id === S.activeId); }
function terrainAt(x, y) { return TERRAIN[S.map.grid[y][x]]; }
function log(msg) { S.log.push(msg); if (S.log.length > 30) S.log.shift(); }
function floater(x, y, text, col) { S.floaters.push({ x, y, text, col, t: 0 }); }

function startRound() {
  S.queue = alive().sort((a, b) =>
    (CLASSES[b.cls].spd - CLASSES[a.cls].spd) || (a.team === 'P' ? -1 : 1)).map(u => u.id);
  S.qi = 0;
  nextActivation();
}
function nextActivation() {
  if (checkEnd()) return;
  while (S.qi < S.queue.length) {
    const u = S.units.find(v => v.id === S.queue[S.qi]);
    if (u && u.hp > 0) { beginActivation(u); return; }
    S.qi++;
  }
  S.round++;
  log(`— Round ${S.round} —`);
  startRound();
}
function beginActivation(u) {
  S.activeId = u.id; S.mode = 'move'; S.skillId = null;
  S.cursor = { x: u.x, y: u.y };
  // start-of-turn terrain + status
  const t = terrainAt(u.x, u.y);
  if (t.heal && u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + t.heal); floater(u.x, u.y, '+' + t.heal, '#8fe388'); log(`${u.name} rests in the fort (+${t.heal} HP).`); }
  if (t.poison) hurt(u, t.poison, 'the mire');
  if (t.burn) hurt(u, t.burn, 'ember cracks');
  if (u.poison > 0) { u.poison--; hurt(u, 3, 'poison'); }
  if (u.buffTurns > 0 && --u.buffTurns === 0) u.buffAtk = 0;
  for (const k in u.cd) if (u.cd[k] > 0) u.cd[k]--;
  if (checkEnd()) return;
  if (u.hp <= 0) { S.qi++; nextActivation(); return; }
  if (u.stun > 0) {
    u.stun--; log(`${u.name} is stunned and loses the turn!`);
    floater(u.x, u.y, 'STUNNED', '#ffd75e');
    S.qi++; setTimeout(nextActivation, SHOT ? 0 : 500); return;
  }
  if (u.team === 'E' && !SHOT) { const tok = ++aiToken; setTimeout(() => aiAct(u, tok), 550); }
}
function endActivation() {
  const u = active(); if (u) u.acted = true;
  S.qi++; S.mode = 'move'; S.skillId = null;
  if (!checkEnd()) nextActivation();
}
function checkEnd() {
  if (S.over) return true;
  if (alive('E').length === 0) {
    S.over = 'win'; S.score += 500 + alive('P').length * 100;
    log('Victory! The banner still flies.');
    return true;
  }
  if (alive('P').length === 0) { S.over = 'lose'; log('Defeat. The banner has fallen.'); return true; }
  return false;
}

// ---- movement: Dijkstra over terrain costs ----
function moveTiles(u) {
  const c = CLASSES[u.cls], best = new Map([[key(u.x, u.y), 0]]), pq = [{ x: u.x, y: u.y, cost: 0 }];
  while (pq.length) {
    pq.sort((a, b) => a.cost - b.cost);
    const cur = pq.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const t = terrainAt(x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(x, y);
      if (occ && occ.team !== u.team) continue; // cannot pass through foes
      const cost = cur.cost + t.cost;
      if (cost > c.move) continue;
      if (best.has(key(x, y)) && best.get(key(x, y)) <= cost) continue;
      best.set(key(x, y), cost); pq.push({ x, y, cost });
    }
  }
  // cannot stop on an occupied tile (except own)
  for (const k of [...best.keys()]) {
    const [x, y] = k.split(',').map(Number), occ = unitAt(x, y);
    if (occ && occ !== u) best.delete(k);
  }
  return best;
}
function rangeTiles(u, range) {
  const out = [];
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++)
    if (Math.abs(x - u.x) + Math.abs(y - u.y) <= range && (x !== u.x || y !== u.y)) out.push({ x, y });
  return out;
}
function attackTargets(u) {
  return alive(u.team === 'P' ? 'E' : 'P').filter(e => dist(u, e) <= CLASSES[u.cls].range);
}
function hurt(u, dmg, src) {
  let left = dmg;
  if (u.shield > 0) { const absorbed = Math.min(u.shield, left); u.shield -= absorbed; left -= absorbed; }
  u.hp -= left; u.flash = 0.35;
  floater(u.x, u.y, '-' + dmg, '#ff7a6b');
  if (u.hp <= 0) {
    u.hp = 0; log(`${u.name} the ${CLASSES[u.cls].name} falls to ${src}!`);
    if (u.team === 'E') { S.kills++; S.score += 100; }
  }
}
function strike(att, def, power, label, canCounter = true) {
  const a = CLASSES[att.cls], d = CLASSES[def.cls];
  const dmg = Math.max(1, power + att.buffAtk + terrainAt(att.x, att.y).atk
    - d.def - terrainAt(def.x, def.y).def + ri(-1, 2));
  log(`${att.name} ${label} ${def.name} for ${dmg}.`);
  hurt(def, dmg, att.name);
  if (canCounter && def.hp > 0 && dist(att, def) <= d.range) {
    const cd = Math.max(1, Math.floor((d.atk - a.def) / 2) + ri(0, 1));
    log(`${def.name} counters for ${cd}.`);
    hurt(att, cd, def.name + "'s counter");
  }
}
function useSkill(u, skillId, tx, ty) {
  const sk = SKILLS[skillId];
  u.cd[skillId] = sk.cd + 1;
  const foes = alive(u.team === 'P' ? 'E' : 'P'), friends = alive(u.team);
  if (sk.kind === 'aoe') {
    const cx = sk.range <= 1 ? u.x : tx, cy = sk.range <= 1 ? u.y : ty;
    const hit = foes.filter(e => Math.abs(e.x - cx) <= 1 && Math.abs(e.y - cy) <= 1);
    log(`${u.name} unleashes ${sk.name}! (${hit.length} hit)`);
    floater(cx, cy, sk.icon + ' ' + sk.name, '#ffb35e');
    for (const e of hit) {
      hurt(e, Math.max(1, sk.power - CLASSES[e.cls].def + ri(-1, 2)), sk.name);
      if (skillId === 'frost' && rng() < 0.5 && e.hp > 0) { e.stun = 1; floater(e.x, e.y, 'FROZEN', '#9fdcff'); }
    }
  } else if (sk.kind === 'heal' || sk.kind === 'shield' || sk.kind === 'buff') {
    const target = sk.range === 0 ? u : unitAt(tx, ty);
    if (!target) return false;
    if (sk.kind === 'heal') { target.hp = Math.min(target.maxHp, target.hp + sk.power); floater(target.x, target.y, '+' + sk.power, '#8fe388'); log(`${u.name} casts ${sk.name} on ${target.name} (+${sk.power}).`); }
    if (sk.kind === 'shield') { target.shield += sk.power; floater(target.x, target.y, '⛨' + sk.power, '#9fdcff'); log(`${u.name} shields ${target.name} (${sk.power}).`); }
    if (sk.kind === 'buff') {
      const hit = friends.filter(f => dist(u, f) <= sk.range);
      for (const f of hit) { f.buffAtk = sk.power; f.buffTurns = 3; floater(f.x, f.y, '+ATK', '#ffd75e'); }
      log(`${u.name} sings ${sk.name}: ${hit.length} allies +${sk.power} ATK.`);
    }
  } else { // dmg / debuff / drain on one foe
    const target = unitAt(tx, ty);
    if (!target || target.team === u.team) return false;
    if (sk.kind === 'dmg') strike(u, target, sk.power, 'uses ' + sk.name + ' on', false);
    if (sk.kind === 'drain') { hurt(target, sk.power, sk.name); u.hp = Math.min(u.maxHp, u.hp + Math.floor(sk.power / 2)); floater(u.x, u.y, '+' + Math.floor(sk.power / 2), '#8fe388'); log(`${u.name} drains ${target.name}.`); }
    if (sk.kind === 'debuff') {
      hurt(target, sk.power, sk.name);
      target.poison = Math.max(target.poison, 2);
      if (skillId === 'roots') { target.stun = 1; floater(target.x, target.y, 'ROOTED', '#b6e388'); }
      if (skillId === 'dirge') { target.buffAtk = -2; target.buffTurns = 2; }
      log(`${u.name} afflicts ${target.name} with ${sk.name}.`);
    }
  }
  return true;
}
function skillTargets(u, skillId) {
  const sk = SKILLS[skillId];
  if (sk.range === 0 || sk.kind === 'buff') return [{ x: u.x, y: u.y }];
  if (sk.kind === 'aoe' && sk.range <= 1) return [{ x: u.x, y: u.y }];
  return rangeTiles(u, sk.range);
}

// ---- enemy AI: heal, skill, move to best tile, strike weakest ----
function aiAct(u, tok) {
  if (tok !== aiToken || S.over || u.hp <= 0 || active() !== u) return;
  const c = CLASSES[u.cls];
  const [s1, s2] = c.skills;
  const ready = id => !(u.cd[id] > 0);
  // 1) support skills first
  for (const id of c.skills) {
    const sk = SKILLS[id];
    if (!ready(id)) continue;
    if (sk.kind === 'heal') {
      const hurtAlly = alive('E').filter(a => a.hp < a.maxHp * 0.6 && dist(u, a) <= sk.range)
        .sort((a, b) => a.hp - b.hp)[0];
      if (hurtAlly) { useSkill(u, id, hurtAlly.x, hurtAlly.y); return finishAi(); }
    }
    if (sk.kind === 'buff' && alive('E').filter(a => dist(u, a) <= sk.range).length >= 2) {
      useSkill(u, id, u.x, u.y); return finishAi();
    }
    if (sk.kind === 'shield' && sk.range === 0 && u.hp < u.maxHp * 0.5) {
      useSkill(u, id, u.x, u.y); return finishAi();
    }
  }
  // 2) move: prefer tiles that can attack, with terrain defence, near foes
  const tiles = [...moveTiles(u).keys()].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; });
  let bestTile = { x: u.x, y: u.y }, bestScore = -1e9;
  for (const t of tiles) {
    const foes = alive('P');
    const nearest = Math.min(...foes.map(f => Math.abs(f.x - t.x) + Math.abs(f.y - t.y)));
    const canHit = foes.some(f => Math.abs(f.x - t.x) + Math.abs(f.y - t.y) <= c.range);
    const terr = terrainAt(t.x, t.y);
    const score = (canHit ? 100 : 0) - nearest * 6 + terr.def * 4 + terr.atk * 3
      - (terr.poison || terr.burn ? 25 : 0) + (terr.heal ? 8 : 0) + rng() * 2;
    if (score > bestScore) { bestScore = score; bestTile = t; }
  }
  u.x = bestTile.x; u.y = bestTile.y;
  // 3) act: AoE if it catches 2+, else skill / basic on weakest in range
  setTimeout(() => {
    if (tok !== aiToken || S.over) return;
    for (const id of c.skills) {
      const sk = SKILLS[id];
      if (!ready(id)) continue;
      if (sk.kind === 'aoe') {
        let bestT = null, bestN = 1;
        for (const t of skillTargets(u, id)) {
          const n = alive('P').filter(e => Math.abs(e.x - t.x) <= 1 && Math.abs(e.y - t.y) <= 1).length;
          if (n > bestN) { bestN = n; bestT = t; }
        }
        if (bestT) { useSkill(u, id, bestT.x, bestT.y); return finishAi(); }
      }
      if ((sk.kind === 'dmg' || sk.kind === 'debuff' || sk.kind === 'drain')) {
        const t = alive('P').filter(e => dist(u, e) <= sk.range).sort((a, b) => a.hp - b.hp)[0];
        if (t && (sk.kind !== 'dmg' || t.hp <= sk.power + 2 || rng() < 0.4)) {
          useSkill(u, id, t.x, t.y); return finishAi();
        }
      }
    }
    const targets = attackTargets(u).sort((a, b) => a.hp - b.hp);
    if (targets.length) strike(u, targets[0], c.atk, 'strikes');
    else log(`${u.name} advances.`);
    finishAi();
  }, 420);
  function finishAi() { setTimeout(() => { if (tok === aiToken) endActivation(); }, 420); }
}

// ---- player input ----
function playerClick(x, y) {
  const u = active();
  if (!u || u.team !== 'P' || S.over) return;
  S.cursor = { x, y };
  if (S.mode === 'move') {
    if (moveTiles(u).has(key(x, y))) { u.x = x; u.y = y; S.mode = 'act'; log(`${u.name} moves to ${terrainAt(x, y).name}.`); }
  } else if (S.mode === 'act') {
    const t = unitAt(x, y);
    if (t && t.team === 'E' && dist(u, t) <= CLASSES[u.cls].range) {
      strike(u, t, CLASSES[u.cls].atk, 'strikes'); endActivation();
    }
  } else if (S.mode === 'skill') {
    const sk = SKILLS[S.skillId];
    const ok = skillTargets(u, S.skillId).some(t => t.x === x && t.y === y);
    if (ok && useSkill(u, S.skillId, x, y)) endActivation();
    else if (!ok) { S.mode = 'act'; S.skillId = null; }
  }
}
function chooseSkill(id) {
  const u = active();
  if (!u || u.team !== 'P' || S.over || u.cd[id] > 0) return;
  if (S.mode === 'move') { S.mode = 'act'; } // skill from standing tile
  const sk = SKILLS[id];
  if (sk.range === 0 || sk.kind === 'buff' || (sk.kind === 'aoe' && sk.range <= 1)) {
    if (useSkill(u, id, u.x, u.y)) endActivation();
  } else { S.mode = 'skill'; S.skillId = id; }
}
cv.addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
  S.hover = { x: Math.floor((mx - BX) / TILE), y: Math.floor((my - BY) / TILE) };
  if (S.hover.x >= 0 && S.hover.x < COLS && S.hover.y >= 0 && S.hover.y < ROWS) S.cursor = { ...S.hover };
});
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
  for (const b of buttons) if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { b.fn(); return; }
  const x = Math.floor((mx - BX) / TILE), y = Math.floor((my - BY) / TILE);
  if (x >= 0 && x < COLS && y >= 0 && y < ROWS) playerClick(x, y);
});
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'arrowleft' || k === 'a') S.cursor.x = clamp(S.cursor.x - 1, 0, COLS - 1);
  if (k === 'arrowright' || k === 'd') S.cursor.x = clamp(S.cursor.x + 1, 0, COLS - 1);
  if (k === 'arrowup' || k === 'w') S.cursor.y = clamp(S.cursor.y - 1, 0, ROWS - 1);
  if (k === 'arrowdown' || k === 's') S.cursor.y = clamp(S.cursor.y + 1, 0, ROWS - 1);
  const u = active();
  if (k === 'enter') playerClick(S.cursor.x, S.cursor.y);
  if (k === ' ' && u && u.team === 'P' && !S.over) { log(`${u.name} waits.`); endActivation(); }
  if (k === 'q' && u) chooseSkill(CLASSES[u.cls].skills[0]);
  if (k === 'e' && u) chooseSkill(CLASSES[u.cls].skills[1]);
  if (k === 'escape') { S.mode = S.mode === 'skill' ? 'act' : S.mode; S.skillId = null; }
  if (k === 'r') loadMap(S.mapIdx, true);
  if (k === 'n' && S.over === 'win' && S.mapIdx < MAPS.length - 1) loadMap(S.mapIdx + 1, true);
});

// ---- drawing ----
function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(str, x, y, size, col, align = 'left', bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function drawTile(x, y, tNow) {
  const ch = S.map.grid[y][x], t = TERRAIN[ch];
  const px = BX + x * TILE, py = BY + y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.col : t.col2;
  ctx.fillRect(px, py, TILE, TILE);
  const h1 = hash(x, y), h2 = hash(y + 40, x + 9);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(px + 6 + h1 * 40, py + 8 + h2 * 38, 3, 3);
  ctx.fillRect(px + 10 + h2 * 36, py + 14 + h1 * 30, 2, 2);
  if (ch === 'f') { // pine trees
    for (const [ox, oy, s] of [[16, 34, 1], [38, 30, 0.8], [27, 44, 0.65]]) {
      ctx.fillStyle = '#5a4230'; ctx.fillRect(px + ox - 2, py + oy, 4, 7);
      ctx.fillStyle = '#2e5c33';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(px + ox, py + oy - 22 * s + i * 7 * s);
        ctx.lineTo(px + ox - (13 - i * 3) * s, py + oy - 4 * s + i * 5 * s);
        ctx.lineTo(px + ox + (13 - i * 3) * s, py + oy - 4 * s + i * 5 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (ch === 'h') {
    ctx.fillStyle = '#8a7148';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 44); ctx.lineTo(px + 28, py + 12); ctx.lineTo(px + 48, py + 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath(); ctx.moveTo(px + 21, py + 23); ctx.lineTo(px + 28, py + 12); ctx.lineTo(px + 35, py + 23); ctx.lineTo(px + 28, py + 19); ctx.closePath(); ctx.fill();
  } else if (ch === 'w') {
    ctx.strokeStyle = 'rgba(220,240,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const yy = py + 14 + i * 15 + Math.sin(tNow * 2 + x + i) * 1.5;
      ctx.moveTo(px + 6, yy); ctx.quadraticCurveTo(px + 18, yy - 4, px + 28, yy);
      ctx.quadraticCurveTo(px + 38, yy + 4, px + 50, yy); ctx.stroke();
    }
  } else if (ch === 'm') {
    ctx.fillStyle = '#55525c';
    ctx.beginPath(); ctx.moveTo(px + 4, py + 48); ctx.lineTo(px + 20, py + 10); ctx.lineTo(px + 34, py + 34); ctx.lineTo(px + 42, py + 16); ctx.lineTo(px + 52, py + 48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9d9e2';
    ctx.beginPath(); ctx.moveTo(px + 15, py + 20); ctx.lineTo(px + 20, py + 10); ctx.lineTo(px + 25, py + 20); ctx.closePath(); ctx.fill();
  } else if (ch === 'F') {
    ctx.fillStyle = '#8d7c5c'; ctx.fillRect(px + 5, py + 30, 46, 20);
    ctx.fillStyle = '#a08c66';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 5 + i * 12, py + 22, 8, 10);
    ctx.strokeStyle = '#4a3b28'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 28, py + 30); ctx.lineTo(px + 28, py + 6); ctx.stroke();
    ctx.fillStyle = '#b5502e';
    ctx.beginPath(); ctx.moveTo(px + 28, py + 6); ctx.lineTo(px + 44, py + 11); ctx.lineTo(px + 28, py + 16); ctx.closePath(); ctx.fill();
  } else if (ch === 'b') {
    ctx.fillStyle = '#7d7466';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 13, 50, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(px, py, 5, TILE); ctx.fillRect(px + TILE - 5, py, 5, TILE);
  } else if (ch === 'l') {
    ctx.fillStyle = '#3a2a26';
    ctx.beginPath(); ctx.moveTo(px + 6, py + 40); ctx.lineTo(px + 22, py + 18); ctx.lineTo(px + 36, py + 30); ctx.lineTo(px + 50, py + 14); ctx.lineTo(px + 50, py + 46); ctx.lineTo(px + 6, py + 46); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff8a3c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 10, py + 42); ctx.lineTo(px + 24, py + 26); ctx.lineTo(px + 34, py + 34); ctx.lineTo(px + 46, py + 20); ctx.stroke();
    ctx.fillStyle = 'rgba(255,150,60,0.8)';
    ctx.beginPath(); ctx.arc(px + 28, py + 36, 3 + Math.sin(tNow * 5 + x) * 1.2, 0, 7); ctx.fill();
  } else if (ch === 's') {
    ctx.fillStyle = 'rgba(70,90,50,0.7)';
    ctx.beginPath(); ctx.ellipse(px + 18, py + 20, 13, 6, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + 38, py + 38, 15, 7, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#54663c'; ctx.lineWidth = 2;
    for (const ox of [12, 26, 44]) { ctx.beginPath(); ctx.moveTo(px + ox, py + 46); ctx.lineTo(px + ox - 3, py + 30); ctx.stroke(); }
  } else if (ch === 'r') {
    ctx.fillStyle = 'rgba(120,95,60,0.35)';
    ctx.fillRect(px + 4 + h1 * 8, py + 12, 8, 5); ctx.fillRect(px + 30, py + 34 + h2 * 6, 9, 5);
  }
  ctx.strokeStyle = 'rgba(40,32,20,0.18)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}
function drawUnit(u, tNow) {
  const c = CLASSES[u.cls];
  const px = BX + u.x * TILE + TILE / 2, py = BY + u.y * TILE + TILE / 2;
  const bob = Math.sin(tNow * 3 + u.x * 2 + u.y) * 1.2;
  const isActive = u.id === S.activeId;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(px, py + 20, 16, 5, 0, 0, 7); ctx.fill();
  if (isActive) {
    ctx.strokeStyle = u.team === 'P' ? '#ffd75e' : '#ff7a6b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py + 19, 20 + Math.sin(tNow * 5) * 2, 7, 0, 0, 7); ctx.stroke();
  }
  // team banner pennant
  ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px - 15, py + 16); ctx.lineTo(px - 15, py - 22 + bob); ctx.stroke();
  ctx.fillStyle = u.team === 'P' ? '#2e6fd8' : '#c22e2e';
  ctx.beginPath(); ctx.moveTo(px - 15, py - 22 + bob); ctx.lineTo(px - 2, py - 18 + bob); ctx.lineTo(px - 15, py - 13 + bob); ctx.closePath(); ctx.fill();
  // cloak body
  const dim = u.acted && !isActive;
  ctx.globalAlpha = dim ? 0.62 : 1;
  ctx.fillStyle = u.flash > 0 ? '#ffffff' : c.col;
  ctx.beginPath();
  ctx.moveTo(px - 13, py + 19); ctx.quadraticCurveTo(px - 11, py - 6 + bob, px, py - 8 + bob);
  ctx.quadraticCurveTo(px + 11, py - 6 + bob, px + 13, py + 19); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.moveTo(px, py - 8 + bob); ctx.quadraticCurveTo(px + 11, py - 6 + bob, px + 13, py + 19); ctx.lineTo(px, py + 19); ctx.closePath(); ctx.fill();
  // belt + class icon on chest
  ctx.fillStyle = '#e8d9a8'; ctx.fillRect(px - 9, py + 8 + bob, 18, 3);
  text(c.icon, px, py + 1 + bob, 15, '#fff7dd', 'center', true);
  // head + headgear by shape
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(px, py - 15 + bob, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(px - 3, py - 15 + bob, 1.4, 0, 7); ctx.arc(px + 3, py - 15 + bob, 1.4, 0, 7); ctx.fill();
  if (c.shape === 'helm') {
    ctx.fillStyle = '#b9c2cc';
    ctx.beginPath(); ctx.arc(px, py - 17 + bob, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(px - 9, py - 18 + bob, 18, 3);
    ctx.fillStyle = u.team === 'P' ? '#2e6fd8' : '#c22e2e';
    ctx.fillRect(px - 2, py - 30 + bob, 4, 7);
  } else if (c.shape === 'hat') {
    ctx.fillStyle = c.col;
    ctx.beginPath(); ctx.moveTo(px, py - 34 + bob); ctx.lineTo(px - 10, py - 18 + bob); ctx.lineTo(px + 10, py - 18 + bob); ctx.closePath(); ctx.fill();
    ctx.fillRect(px - 12, py - 19 + bob, 24, 3);
  } else if (c.shape === 'antler') {
    ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(px + s * 6, py - 20 + bob);
      ctx.quadraticCurveTo(px + s * 13, py - 28 + bob, px + s * 12, py - 34 + bob);
      ctx.moveTo(px + s * 10, py - 26 + bob); ctx.lineTo(px + s * 16, py - 29 + bob); ctx.stroke();
    }
    ctx.fillStyle = '#5e7a35'; ctx.beginPath(); ctx.arc(px, py - 20 + bob, 8, Math.PI, 0); ctx.fill();
  } else { // hood
    ctx.fillStyle = c.col;
    ctx.beginPath(); ctx.arc(px, py - 15 + bob, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(px - 10, py - 15 + bob); ctx.lineTo(px, py - 28 + bob); ctx.lineTo(px + 10, py - 15 + bob); ctx.closePath(); ctx.fill();
  }
  // weapon
  ctx.strokeStyle = '#d7dde6'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(px + 11, py + 6 + bob); ctx.lineTo(px + 19, py - 10 + bob); ctx.stroke();
  ctx.globalAlpha = 1;
  // HP + shield bars
  const bw = 40, bx = px - bw / 2, by = py + 23;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
  ctx.fillStyle = u.team === 'P' ? '#57c84e' : '#e0483e';
  ctx.fillRect(bx, by, bw * clamp(u.hp / u.maxHp, 0, 1), 5);
  if (u.shield > 0) { ctx.fillStyle = '#9fdcff'; ctx.fillRect(bx, by - 4, bw * clamp(u.shield / 14, 0, 1), 3); }
  const badges = (u.poison ? '☠' : '') + (u.stun ? '✦' : '') + (u.buffAtk > 0 ? '▲' : u.buffAtk < 0 ? '▼' : '');
  if (badges) text(badges, px + 17, py - 20, 12, '#ffd75e', 'center', true);
}
function panelBox(x, y, w, h, title) {
  ctx.fillStyle = 'rgba(28,22,16,0.92)'; rr(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#8a7148'; ctx.lineWidth = 1.6; rr(x, y, w, h, 10); ctx.stroke();
  if (title) text(title, x + 14, y + 16, 15, '#e8d9a8', 'left', true);
}
function drawButton(x, y, w, h, label, fn, enabled = true, hot = false) {
  ctx.fillStyle = !enabled ? '#3a352c' : hot ? '#8a5a1e' : '#54452c';
  rr(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = enabled ? '#c9a86a' : '#5a5348'; ctx.lineWidth = 1.4; rr(x, y, w, h, 8); ctx.stroke();
  text(label, x + w / 2, y + h / 2, 14.5, enabled ? '#fff3d6' : '#8d8574', 'center', true);
  if (enabled) buttons.push({ x, y, w, h, fn });
}
function drawPanel(tNow) {
  const u = active();
  const inspect = unitAt(S.cursor.x, S.cursor.y) || u;
  // turn order
  panelBox(PX, BY, PW, 196, `⚑ TURN ORDER · Round ${S.round}`);
  const upcoming = S.queue.slice(S.qi).map(id => S.units.find(v => v.id === id)).filter(v => v && v.hp > 0);
  const shown = upcoming.slice(0, 7);
  shown.forEach((v, i) => {
    const y = BY + 42 + i * 21, c = CLASSES[v.cls];
    if (i === 0) { ctx.fillStyle = 'rgba(255,215,94,0.16)'; rr(PX + 8, y - 10, PW - 16, 20, 6); ctx.fill(); }
    ctx.fillStyle = v.team === 'P' ? '#2e6fd8' : '#c22e2e';
    ctx.beginPath(); ctx.arc(PX + 24, y, 7, 0, 7); ctx.fill();
    text(c.icon, PX + 24, y + 0.5, 11, '#fff', 'center', true);
    text(`${v.name} · ${c.name}`, PX + 40, y, 14.5, i === 0 ? '#ffd75e' : '#e6dcc2', 'left', i === 0);
    text(`SPD ${c.spd}`, PX + 268, y, 13, '#b8a888');
    text(`${v.hp}/${v.maxHp} HP`, PX + PW - 14, y, 13.5, v.hp <= v.maxHp * 0.35 ? '#ff8a7a' : '#bfe8b0', 'right', true);
  });
  if (upcoming.length > 7) text(`+ ${upcoming.length - 7} more in queue…`, PX + 40, BY + 42 + 7 * 21, 12.5, '#9a8c70');
  // unit card
  const cy = BY + 206;
  panelBox(PX, cy, PW, 196, 'UNIT');
  if (inspect) {
    const c = CLASSES[inspect.cls];
    ctx.fillStyle = c.col; rr(PX + 14, cy + 32, 54, 54, 9); ctx.fill();
    ctx.strokeStyle = inspect.team === 'P' ? '#2e6fd8' : '#c22e2e'; ctx.lineWidth = 3; rr(PX + 14, cy + 32, 54, 54, 9); ctx.stroke();
    text(c.icon, PX + 41, cy + 60, 30, '#fff7dd', 'center', true);
    text(`${inspect.name} the ${c.name}`, PX + 80, cy + 44, 19, '#fff3d6', 'left', true);
    text(inspect.team === 'P' ? 'Azure Banner (you)' : 'Crimson Banner (enemy)', PX + 80, cy + 66, 13.5,
      inspect.team === 'P' ? '#8fc1ff' : '#ff9a8a');
    // hp bar
    ctx.fillStyle = '#241d14'; rr(PX + 80, cy + 76, PW - 94, 13, 5); ctx.fill();
    ctx.fillStyle = inspect.team === 'P' ? '#57c84e' : '#e0483e';
    rr(PX + 80, cy + 76, (PW - 94) * clamp(inspect.hp / inspect.maxHp, 0, 1), 13, 5); ctx.fill();
    text(`${inspect.hp} / ${inspect.maxHp} HP${inspect.shield ? '  ⛨ ' + inspect.shield : ''}`,
      PX + 80 + (PW - 94) / 2, cy + 83, 12.5, '#fff', 'center', true);
    const stats = [['ATK', c.atk + inspect.buffAtk], ['DEF', c.def], ['MOVE', c.move], ['RANGE', c.range], ['SPD', c.spd]];
    stats.forEach(([k, v], i) => {
      const x = PX + 14 + i * 82;
      ctx.fillStyle = 'rgba(255,243,214,0.07)'; rr(x, cy + 98, 74, 40, 7); ctx.fill();
      text(k, x + 37, cy + 109, 11, '#b8a888', 'center', true);
      text(String(v), x + 37, cy + 127, 18, '#fff3d6', 'center', true);
    });
    c.skills.forEach((id, i) => {
      const sk = SKILLS[id], cd = inspect.cd[id] || 0;
      text(`${sk.icon} ${sk.name}${cd ? ' (cd ' + cd + ')' : ''} — ${sk.desc}`,
        PX + 14, cy + 154 + i * 20, 13, cd ? '#8d8574' : '#e6dcc2');
    });
  }
  const terr = terrainAt(S.cursor.x, S.cursor.y);
  text(`Tile: ${terr.name}${terr.def ? ' · +' + terr.def + ' DEF' : ''}${terr.atk ? ' · +' + terr.atk + ' ATK' : ''}${terr.heal ? ' · heals ' + terr.heal : ''}${terr.poison ? ' · poison ' + terr.poison : ''}${terr.burn ? ' · burn ' + terr.burn : ''}${terr.cost >= 99 ? ' · impassable' : ' · move cost ' + terr.cost}`,
    PX + 14, cy + 186, 12.5, '#cbbd97');
  // actions
  const ay = cy + 206;
  panelBox(PX, ay, PW, 92, 'ACTIONS');
  const mine = u && u.team === 'P' && !S.over;
  const hint = S.over ? 'Battle over.' : !mine ? 'Enemy is acting…'
    : S.mode === 'move' ? `${u.name}: click a blue tile to move (or act in place).`
    : S.mode === 'skill' ? `Choose a target for ${SKILLS[S.skillId].name}. Esc cancels.`
    : `${u.name}: click a red foe to strike, use a skill, or Wait.`;
  text(hint, PX + 14, ay + 38, 13.5, '#e6dcc2');
  if (u) {
    const [s1, s2] = CLASSES[u.cls].skills;
    drawButton(PX + 14, ay + 50, 128, 34, `Q ${SKILLS[s1].icon} ${SKILLS[s1].name.split(' ').pop()}`,
      () => chooseSkill(s1), mine && !(u.cd[s1] > 0), S.skillId === s1);
    drawButton(PX + 150, ay + 50, 128, 34, `E ${SKILLS[s2].icon} ${SKILLS[s2].name.split(' ').pop()}`,
      () => chooseSkill(s2), mine && !(u.cd[s2] > 0), S.skillId === s2);
    drawButton(PX + 286, ay + 50, 124, 34, '␣ Wait', () => { log(`${u.name} waits.`); endActivation(); }, mine);
  }
  // log
  const ly = ay + 102;
  panelBox(PX, ly, PW, 800 - ly - 14, 'BATTLE LOG');
  S.log.slice(-6).forEach((line, i) =>
    text(line.length > 58 ? line.slice(0, 57) + '…' : line, PX + 14, ly + 40 + i * 19, 13, i === 5 ? '#fff3d6' : '#c4b694'));
}
function draw(tNow) {
  buttons = [];
  // parchment-dark backdrop
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b2118'); g.addColorStop(1, '#1c150f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // header banner
  ctx.fillStyle = '#3d2c1a'; ctx.fillRect(0, 0, W, 90);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(0, 88, W, 3);
  for (const [x, col] of [[30, '#2e6fd8'], [W - 62, '#c22e2e']]) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x + 32, 8); ctx.lineTo(x + 32, 58); ctx.lineTo(x + 16, 46); ctx.lineTo(x, 58); ctx.closePath(); ctx.fill();
    text('⚑', x + 16, 30, 20, '#fff3d6', 'center', true);
  }
  text('BANNERFALL', W / 2, 32, 40, '#f3dfae', 'center', true);
  text('8 Maps · 12 Unit Kinds · 20 Skills · 10 Terrains That Fight Back', W / 2, 66, 17, '#cbbd97', 'center', true);
  text(`${S.map.name}   ·   Azure ${alive('P').length} vs Crimson ${alive('E').length}   ·   Score ${S.score} · Kills ${S.kills}`,
    BX, 97 - 4, 0.1, 'transparent'); // (kept for layout parity; real line below)
  // board frame
  ctx.fillStyle = '#241a10'; rr(BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = '#8a7148'; ctx.lineWidth = 2; rr(BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(x, y, tNow);
  const u = active();
  // highlights
  if (u && u.team === 'P' && !S.over) {
    if (S.mode === 'move') {
      for (const k of moveTiles(u).keys()) {
        const [x, y] = k.split(',').map(Number);
        ctx.fillStyle = 'rgba(70,140,255,0.34)'; ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(160,205,255,0.9)'; ctx.lineWidth = 1.6;
        ctx.strokeRect(BX + x * TILE + 2.5, BY + y * TILE + 2.5, TILE - 5, TILE - 5);
      }
      // attack-range preview from current tile, shown alongside movement
      for (const t of rangeTiles(u, CLASSES[u.cls].range)) {
        const foe = unitAt(t.x, t.y);
        if (foe && foe.team === 'E') {
          ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3;
          ctx.strokeRect(BX + t.x * TILE + 3, BY + t.y * TILE + 3, TILE - 6, TILE - 6);
          text('⚔', BX + t.x * TILE + TILE - 11, BY + t.y * TILE + 12, 15, '#ff5040', 'center', true);
        }
      }
    } else if (S.mode === 'act') {
      for (const e of attackTargets(u)) {
        ctx.fillStyle = 'rgba(255,60,40,0.30)'; ctx.fillRect(BX + e.x * TILE + 2, BY + e.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3;
        ctx.strokeRect(BX + e.x * TILE + 3, BY + e.y * TILE + 3, TILE - 6, TILE - 6);
      }
    } else if (S.mode === 'skill') {
      const sk = SKILLS[S.skillId];
      for (const t of skillTargets(u, S.skillId)) {
        ctx.fillStyle = 'rgba(190,110,255,0.30)'; ctx.fillRect(BX + t.x * TILE + 2, BY + t.y * TILE + 2, TILE - 4, TILE - 4);
      }
      if (sk.kind === 'aoe' && sk.range > 1) { // 3×3 preview at cursor
        ctx.strokeStyle = '#ffb35e'; ctx.lineWidth = 3;
        ctx.strokeRect(BX + (S.cursor.x - 1) * TILE + 3, BY + (S.cursor.y - 1) * TILE + 3, TILE * 3 - 6, TILE * 3 - 6);
      }
    }
  }
  // units, back row first
  for (const v of [...alive()].sort((a, b) => a.y - b.y)) drawUnit(v, tNow);
  // cursor
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  const cxp = BX + S.cursor.x * TILE, cyp = BY + S.cursor.y * TILE;
  for (const [ox, oy, dx, dy] of [[2, 2, 1, 1], [TILE - 2, 2, -1, 1], [2, TILE - 2, 1, -1], [TILE - 2, TILE - 2, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cxp + ox + dx * 12, cyp + oy); ctx.lineTo(cxp + ox, cyp + oy); ctx.lineTo(cxp + ox, cyp + oy + dy * 12); ctx.stroke();
  }
  // floaters
  for (const f of S.floaters) {
    ctx.globalAlpha = clamp(1.4 - f.t, 0, 1);
    text(f.text, BX + f.x * TILE + TILE / 2, BY + f.y * TILE + 6 - f.t * 26, 17, f.col, 'center', true);
    ctx.globalAlpha = 1;
  }
  // footer strip under board
  text(`${S.map.name} — ${S.map.goal}`, BX, BY + ROWS * TILE + 34, 16, '#f3dfae', 'left', true);
  text(`Azure ${alive('P').length} ⚑ vs ⚑ Crimson ${alive('E').length} · Score ${S.score} · Kills ${S.kills}`,
    BX + COLS * TILE, BY + ROWS * TILE + 34, 15, '#cbbd97', 'right', true);
  text('Mouse: click tiles & buttons · Arrows/WASD: cursor · Enter: confirm · Q/E: skills · Space: wait · R: restart map',
    BX, BY + ROWS * TILE + 62, 13.5, '#9a8c70');
  drawPanel(tNow);
  // map banner
  if (S.bannerT > 0 && !SHOT) {
    ctx.globalAlpha = clamp(S.bannerT, 0, 1) * 0.92;
    ctx.fillStyle = '#1c150f'; rr(BX + 140, BY + 210, COLS * TILE - 280, 92, 14); ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; rr(BX + 140, BY + 210, COLS * TILE - 280, 92, 14); ctx.stroke();
    text(S.banner, BX + COLS * TILE / 2, BY + 242, 30, '#f3dfae', 'center', true);
    text(S.map.goal, BX + COLS * TILE / 2, BY + 274, 16, '#cbbd97', 'center');
    ctx.globalAlpha = 1;
  }
  // end overlay
  if (S.over) {
    ctx.fillStyle = 'rgba(16,11,7,0.72)'; ctx.fillRect(BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16);
    const win = S.over === 'win', last = S.mapIdx >= MAPS.length - 1;
    text(win ? (last ? '🏆 THE WAR IS WON' : '⚑ VICTORY') : '✕ DEFEAT',
      BX + COLS * TILE / 2, BY + 200, 54, win ? '#ffd75e' : '#ff8a7a', 'center', true);
    text(win ? `${S.map.name} is yours. ${alive('P').length} heroes stand.` : 'The crimson banner flies over the field.',
      BX + COLS * TILE / 2, BY + 248, 19, '#f3dfae', 'center');
    text(`Score ${S.score} · Kills ${S.kills} · Rounds ${S.round}`, BX + COLS * TILE / 2, BY + 282, 17, '#cbbd97', 'center');
    if (win && !last) drawButton(BX + COLS * TILE / 2 - 190, BY + 318, 180, 46, '▶ Next Map (N)', () => loadMap(S.mapIdx + 1, true));
    drawButton(BX + COLS * TILE / 2 + (win && !last ? 10 : -90), BY + 318, 180, 46,
      win && last ? '↻ Play Again' : '↻ Retry Map (R)',
      () => loadMap(win && last ? 0 : S.mapIdx, !(win && last)));
  }
}

// ---- deterministic screenshot scenes ----
function place(team, cls, x, y, hpFrac = 1) {
  const u = S.units.find(v => v.team === team && v.cls === cls && v.hp > 0);
  if (u) { u.x = x; u.y = y; u.hp = Math.max(1, Math.round(u.maxHp * hpFrac)); }
  return u;
}
function shotScene(name) {
  if (name === 'cover') {
    loadMap(2, false); // Bannerfall Keep
    place('P', 'paladin', 5, 4, 0.82); place('P', 'knight', 4, 6, 0.66);
    place('P', 'archer', 3, 3, 1); place('P', 'mage', 5, 6, 0.9); place('P', 'cleric', 3, 7, 0.75);
    place('E', 'warden', 7, 4, 0.7); place('E', 'knight', 8, 6, 0.58);
    place('E', 'archer', 10, 3, 1); place('E', 'warlock', 8, 3, 0.85);
    place('E', 'lancer', 9, 7, 0.92); place('E', 'cleric', 11, 5, 1);
    const mage = S.units.find(v => v.team === 'P' && v.cls === 'mage');
    S.queue = [mage.id, ...S.queue.filter(id => id !== mage.id)]; S.qi = 0;
    S.activeId = mage.id; S.mode = 'move'; S.cursor = { x: mage.x, y: mage.y };
    S.round = 3; S.score = 640; S.kills = 2; S.bannerT = 0;
    S.log = ['Round 3 — the keep is contested.', 'Aldric holds the fort gate (+4 HP).',
      'Ulgor hexes Bryn: poisoned!', 'Elowen mends Cato for 12.', 'Dessa the Ember Mage to act — blue: move, red: in range.'];
    floater(7, 4, '-9', '#ff7a6b'); floater(3, 7, '+12', '#8fe388');
  } else if (name === 'battle') {
    loadMap(5, false); // Two Bridges
    place('P', 'knight', 6, 3, 0.74); place('P', 'warden', 5, 6, 0.88);
    place('P', 'archer', 3, 4, 1); place('P', 'mage', 3, 6, 0.8);
    place('P', 'cleric', 2, 5, 0.95); place('P', 'lancer', 4, 8, 0.62);
    place('E', 'lancer', 7, 3, 0.55); place('E', 'rogue', 8, 6, 0.7);
    place('E', 'archer', 10, 4, 1); place('E', 'mage', 10, 7, 0.9);
    place('E', 'knight', 9, 5, 0.8); place('E', 'warlock', 11, 6, 1);
    const k = S.units.find(v => v.team === 'P' && v.cls === 'knight');
    k.shield = 8;
    S.queue = [k.id, ...S.queue.filter(id => id !== k.id)]; S.qi = 0;
    S.activeId = k.id; S.mode = 'act'; S.cursor = { x: 7, y: 3 };
    S.round = 4; S.score = 920; S.kills = 3; S.bannerT = 0;
    S.log = ['Round 4 — both bridges held.', 'Morvain charges the north bridge!',
      'Aldric counters for 4.', 'Elowen shields Aldric (⛨8).', 'Aldric to strike — red foe in range.'];
    floater(7, 3, '-11', '#ff7a6b'); floater(6, 3, '⛨8', '#9fdcff');
  } else if (name === 'skill') {
    loadMap(4, false); // Ember Crack
    place('P', 'mage', 5, 5, 0.9); place('P', 'knight', 4, 3, 0.7);
    place('P', 'archer', 3, 6, 1); place('P', 'paladin', 5, 7, 0.85);
    place('P', 'rogue', 6, 2, 0.6); place('P', 'cleric', 2, 4, 1);
    place('E', 'mage', 8, 4, 0.8); place('E', 'warlock', 8, 5, 0.95);
    place('E', 'lancer', 8, 6, 0.65); place('E', 'archer', 10, 3, 1);
    place('E', 'warden', 9, 8, 0.9); place('E', 'rogue', 7, 8, 0.75);
    const mage = S.units.find(v => v.team === 'P' && v.cls === 'mage');
    S.queue = [mage.id, ...S.queue.filter(id => id !== mage.id)]; S.qi = 0;
    S.activeId = mage.id; S.mode = 'skill'; S.skillId = 'fireball';
    S.cursor = { x: 8, y: 5 };
    S.round = 2; S.score = 410; S.kills = 1; S.bannerT = 0;
    S.log = ['Round 2 — the crack glows.', 'Vex steps on ember: -3 HP.',
      'Dessa holds the hill (+2 ATK).', 'Aldric aims Ember Orb — 3 foes in the blast!'];
    floater(5, 5, '✹ Ember Orb', '#ffb35e');
  } else if (name === 'victory') {
    loadMap(7, false); // Bannerfall finale
    place('P', 'knight', 6, 3, 0.58); place('P', 'paladin', 7, 3, 0.71);
    place('P', 'archer', 4, 5, 0.9); place('P', 'mage', 5, 6, 0.66);
    place('P', 'cleric', 6, 7, 1); place('P', 'rogue', 8, 5, 0.5);
    place('P', 'lancer', 9, 6, 0.83); place('P', 'bard', 5, 8, 0.95);
    for (const e of alive('E')) e.hp = 0;
    S.over = 'win'; S.round = 9; S.score = 3850; S.kills = 8; S.bannerT = 0;
    S.activeId = S.units.find(v => v.team === 'P').id; S.cursor = { x: 6, y: 3 };
    S.log = ['Morvain the Warden falls!', 'The crimson banner comes down.',
      'Eight maps, one banner still flying.', 'Victory! The banner still flies.'];
  }
}

loadMap(0, false);
if (SHOT) shotScene(SHOT);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.bannerT > 0) S.bannerT -= dt;
  for (const u of S.units) if (u.flash > 0) u.flash -= dt;
  for (const f of S.floaters) f.t += dt;
  S.floaters = S.floaters.filter(f => f.t < 1.5);
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
