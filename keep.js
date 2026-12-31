// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines: the game itself. It knows nothing about screens or speech: view(st) gives a page
// of text and choices, and worldKey(st, key) plays one move in the block world.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var TK = (function () {
var K = TKW, B = K.B, BLOCKS = K.BLOCKS, W = K.W, H = K.H, DAY = 260, DUSK = 170;
var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], COMPASS = ["north", "east", "south", "west"];
var LOOKS = { "2": "straight up", "1": "up ahead", "0": "straight ahead", "-1": "down at the ground ahead", "-2": "straight down" };
function plural(id, n) { var name = K.ITEMS[id] || id; return n + " " + (n === 1 ? name : (K.PLURAL[id] || name + "s")); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function an(s) { return (/^[aeiou]/i.test(s) ? "an " : "a ") + s; }
function listOf(a) { return a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }

// ---- A new game, and mending old ones
function newState(seed) {
  return { v: 1, name: "", page: "name", seed: seed >>> 0, rs: seed >>> 0, mode: "adventure", quiz: 1, xp: 0, health: 10, food: 10, level: 1, best: 1, done: false, dog: false,
    inv: {}, hand: "", worlds: {}, cur: null, tut: null, q: null, seen: [], n: {}, badges: [], brief: false, pop: true, cues: 1, note: "" };
}
function fixState(g) {
  if (!g || typeof g !== "object" || g.v !== 1) return null;
  var d = newState(g.seed || 1); for (var k in d) if (!(k in g)) g[k] = d[k];
  if (g.cur !== null && !g.worlds[g.cur]) { g.cur = null; if (g.page === "world") g.page = "hub"; }
  return g;
}
function rnd(st) { st.rs = (st.rs + 0x6D2B79F5) >>> 0; var t = st.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function pick(st, a) { return a[Math.floor(rnd(st) * a.length)]; }
function rankOf(xp) { var r = K.RANKS[0][1]; K.RANKS.forEach(function (x) { if (xp >= x[0]) r = x[1]; }); return r; }

// ---- The world the player is in. Only the changes are saved; the land is made again from its seed.
var LAND = new WeakMap();
function land(w) {
  var c = LAND.get(w);
  if (!c) { c = K.build(w.id, w.seed); c.edits = 0; for (var i in w.edits) c.cells[i] = w.edits[i]; LAND.set(w, c); }
  return c;
}
function world(st) { return st.worlds[st.cur]; }
function lev(st) { return K.levelOf(st.cur); }
function get(w, x, y, z) { return K.inside(x, y, z) ? land(w).cells[K.at(x, y, z)] : (y >= H ? B.air : B.oldrock); }
function put(w, x, y, z, b) { if (!K.inside(x, y, z)) return; var i = K.at(x, y, z), c = land(w); c.cells[i] = b; c.edits++; w.edits[i] = b; }
function openWorld(st, id, again) {
  var w = st.worlds[id];
  if (!w || again) {
    w = { id: id, seed: (st.seed + id * 104729 + (again ? Math.floor(rnd(st) * 1e6) : 0)) >>> 0, edits: {}, n: {}, t: 0, grow: [], target: null, pq: 40, passed: false, shorn: {} };
    var l = land(w); w.ents = l.ents.map(function (e) { return { k: e.k, x: e.x, y: e.y, z: e.z }; });
    w.x = l.start.x; w.y = l.start.y; w.z = l.start.z; w.f = l.start.f; w.look = 0; w.fly = false; w.place = "";
    st.worlds[id] = w;
  }
  st.cur = id; return w;
}
function regionOf(w, x, z) { var r = land(w).regions; for (var i = 0; i < r.length; i++) if (x >= r[i].x0 && x <= r[i].x1 && z >= r[i].z0 && z <= r[i].z1) return r[i].name; return "the edge of the land"; }
function isNight(w) { return w.t % DAY >= DUSK && w.id !== 0 && w.id !== 99; }
function timeText(w) { if (K.levelOf(w.id).dark) return "It is dark down here."; var t = w.t % DAY; return t < 50 ? "It is morning." : t < 110 ? "It is the middle of the day." : t < DUSK ? "It is late in the day." : "It is night."; }

// ---- Counting, experience and badges
function count(st, k, n) {
  n = n || 1; st.n[k] = (st.n[k] || 0) + n; if (st.cur !== null && world(st)) { var c = world(st).n; c[k] = (c[k] || 0) + n; }
}
function badge(st, id, out) {
  if (st.badges.indexOf(id) >= 0) return ""; st.badges.push(id); st.xp += 30;
  var t = "You earned the badge " + K.BADGES[id][0] + "!"; if (out) msg(out, t, "badge"); return " " + t;
}
function checkBadges(st, out) {
  var n = st.n, t = "", g = function (c, id) { if (c) t += badge(st, id, out); };
  g(n["make:bench"], "bench"); g(n.stone >= 10, "stone10"); g(n.right >= 50, "q50"); g(n.right >= 100, "q100"); g(n.shoo >= 10, "shoo10"); g(n.chest >= 5, "chest5"); g(n.feed, "nessa"); g(n.ring, "bell");
  g(n["make:porridge"] && n["make:bannock"] && n["make:cake"], "cook"); g(n.placed >= 200, "build200"); g(n.sleep, "sleep"); g(n.farmed, "farm"); g(n["make:pick4"], "pick4"); g(st.done, "keeper"); return t;
}
function has(st, id) { return st.inv[id] || 0; }
function give(st, id, n) { st.inv[id] = has(st, id) + n; if (!st.hand && (K.PLACE[id] || K.FOOD[id])) st.hand = id; }
function take(st, id, n) { st.inv[id] = has(st, id) - n; if (st.inv[id] <= 0) { delete st.inv[id]; if (st.hand === id && st.cur !== 99) st.hand = ""; } }
function free(st) { return st.cur === 99; }

// ---- Messages: what is said and heard after a move
function msg(out, text, sound, w, x, z, urgent) { var m = { text: text || "", sound: sound || "", pan: 0, vol: 1, urgent: !!urgent }; if (w && x !== undefined) { var p = side(w, x, z); m.pan = p.pan; m.vol = p.vol; } out.msgs.push(m); return m; }
function side(w, x, z) {
  var dx = x - w.x, dz = z - w.z, r = DIRS[(w.f + 1) % 4], right = dx * r[0] + dz * r[1], d = Math.hypot(dx, dz);
  return { pan: d < 0.5 ? 0 : Math.max(-1, Math.min(1, right / d)), vol: Math.max(0.12, 1 / (1 + d / 5)) };
}
// Where something is, seen from the player: "6 ahead, 2 to the right, 1 up"
function rel(w, x, y, z) {
  var dx = x - w.x, dz = z - w.z, f = DIRS[w.f], r = DIRS[(w.f + 1) % 4], a = dx * f[0] + dz * f[1], b = dx * r[0] + dz * r[1], t = [];
  if (a) t.push(Math.abs(a) + (a > 0 ? " ahead" : " behind")); if (b) t.push(Math.abs(b) + (b > 0 ? " to the right" : " to the left")); if (y > w.y + 1) t.push((y - w.y) + " up"); if (y < w.y - 1) t.push((w.y - y) + " down");
  return t.join(", ") || "right here";
}

// ---- Walking
function solid(w, x, y, z) { return BLOCKS[get(w, x, y, z)].solid; }
function open(w, x, y, z) { var b = BLOCKS[get(w, x, y, z)]; return !b.solid && b.id !== B.water; }
function holds(w, x, y, z) { return solid(w, x, y - 1, z) || get(w, x, y - 1, z) === B.ladder || get(w, x, y, z) === B.ladder || get(w, x, y - 1, z) === B.water; }
// Where one step in a direction ends: { x, y, z } or { stop: "why" }.
function stepTo(w, x, y, z, d) {
  var nx = x + DIRS[d][0], nz = z + DIRS[d][1];
  if (nx < 0 || nz < 0 || nx >= W || nz >= W) return { stop: "edge" };
  if (get(w, nx, y, nz) === B.water) return { stop: "water" };
  if (!open(w, nx, y, nz)) { if (open(w, nx, y + 1, nz) && open(w, nx, y + 2, nz) && open(w, x, y + 2, z)) return { x: nx, y: y + 1, z: nz, up: true }; return { stop: "wall" }; }
  if (!open(w, nx, y + 1, nz)) return { stop: "low" };
  var ny = y; if (w.fly) return { x: nx, y: ny, z: nz };
  while (ny > 1 && !holds(w, nx, ny, nz)) ny--;
  if (get(w, nx, ny - 1, nz) === B.water) return { stop: "water" };
  if (y - ny > 3) return { stop: "cliff", drop: y - ny, x: nx, y: ny, z: nz };
  return { x: nx, y: ny, z: nz, drop: y - ny };
}
function mobAt(w, x, y, z, except) { for (var i = 0; i < w.ents.length; i++) { var e = w.ents[i]; if (e !== except && e.x === x && e.z === z && Math.abs(e.y - y) <= 1) return e; } return null; }
// What the player faces, for the way they look.
function facing(w) {
  var f = DIRS[w.f], x = w.x + f[0], z = w.z + f[1], y = w.y;
  if (w.look === 2) return { x: w.x, y: y + 2, z: w.z }; if (w.look === -2) return { x: w.x, y: y - 1, z: w.z };
  var e = w.look <= 1 ? mobAt(w, x, y, z) : null; if (e && w.look !== 1) return { x: x, y: e.y, z: z, mob: e };
  if (w.look === 1) return { x: x, y: y + 2, z: z }; if (w.look === -1) return { x: x, y: y - 1, z: z };
  if (get(w, x, y, z) !== B.air) return { x: x, y: y, z: z };
  if (get(w, x, y + 1, z) !== B.air) return { x: x, y: y + 1, z: z, head: true };
  return { x: x, y: y, z: z };
}
function nameAt(w, t) { return t.mob ? K.MOBS[t.mob.k].name + (t.mob.shorn > w.t ? ", shorn" : "") : BLOCKS[get(w, t.x, t.y, t.z)].name; }
// A few words about what is in front.
function ahead(w) {
  var t = facing(w), b = get(w, t.x, t.y, t.z);
  if (t.mob || b !== B.air) return cap(nameAt(w, t)) + (t.head ? " at head height" : "") + (w.look ? ", " + LOOKS[w.look] : " ahead") + ".";
  if (w.look) return "Nothing " + LOOKS[w.look] + ".";
  var s = stepTo(w, w.x, w.y, w.z, w.f);
  if (s.stop === "water") return "Water ahead."; if (s.stop === "edge") return "The edge of the land is ahead."; if (s.stop === "cliff") return "A drop of " + s.drop + " ahead."; if (s.drop > 1) return "A drop of " + s.drop + " ahead.";
  return "";
}
function walkSound(w) { var b = BLOCKS[get(w, w.x, w.y - 1, w.z)]; return get(w, w.x, w.y, w.z) === B.ladder ? "step_wood" : { grass: "step_grass", dirt: "step_grass", stone: "step_stone", sand: "step_sand", wood: "step_wood", glass: "step_stone", bell: "step_stone" }[b.mat] || "step_grass"; }
function arrive(st, w, x, y, z, out, quiet) {
  var was = regionOf(w, w.x, w.z), wasB = get(w, w.x, w.y - 1, w.z), old = w.y; w.x = x; w.y = y; w.z = z;
  if (quiet) return;
  msg(out, "", walkSound(w));
  var t = [], now = regionOf(w, x, z);
  if (y > old) t.push("Up " + (y - old) + "."); if (y < old) t.push("Down " + (old - y) + ".");
  if (now !== was) t.push("You enter " + now + "."); else if (!st.brief && wasB !== get(w, x, y - 1, z) && BLOCKS[get(w, x, y - 1, z)].name !== BLOCKS[wasB].name) t.push("You stand on " + BLOCKS[get(w, x, y - 1, z)].name + ".");
  var here = get(w, x, y, z); if (here !== B.air) t.push(cap(BLOCKS[here].name) + " here.");
  t.push(ahead(w)); t = t.filter(Boolean); if (t.length) msg(out, t.join(" "));
  if (y >= 11 && !w.n.high) { count(st, "high"); msg(out, "You are at height " + y + ". What a view!", "right"); }
}
function walk(st, w, d, out) {
  var s = stepTo(w, w.x, w.y, w.z, d), e = !s.stop && mobAt(w, s.x, s.y, s.z);
  if (e) { msg(out, cap(K.MOBS[e.k].name) + " is in the way." + (e.k === "bogle" ? " Press X to shoo it!" : ""), K.MOBS[e.k].sound, w, e.x, e.z); return tick(st, w, out); }
  if (s.stop === "cliff" && w.cliff === d + "," + w.x + "," + w.z) { w.cliff = ""; hurt(st, w, s.drop - 3, "You land hard.", out); arrive(st, w, s.x, s.y, s.z, out); msg(out, "", "thud"); return tick(st, w, out); }
  if (s.stop) {
    var nx = w.x + DIRS[d][0], nz = w.z + DIRS[d][1], why = { edge: "This is the edge of the land.", water: "The water is too deep. Look down with Page Down and press P to put a block in it.", low: "It is too low to walk under. " + cap(BLOCKS[get(w, nx, w.y + 1, nz)].name) + " at head height.", cliff: "Careful! A drop of " + s.drop + ". Step again if you really want to jump down." }[s.stop];
    if (s.stop === "cliff") w.cliff = d + "," + w.x + "," + w.z;
    if (s.stop === "wall") { var b = get(w, nx, w.y, nz); why = cap(BLOCKS[b].name) + " is in the way." + (b === B.door ? " Press Enter to open it." : b === B.gate ? " Press Enter at the gate." : ""); }
    msg(out, why, s.stop === "water" ? "splash" : "bump", w, nx, nz); return;
  }
  w.cliff = ""; count(st, "step"); arrive(st, w, s.x, s.y, s.z, out); tick(st, w, out);
}
function settle(st, w, out) { // fall if there is nothing below
  if (w.fly) return; var y = w.y; while (w.y > 1 && !holds(w, w.x, w.y, w.z)) w.y--;
  if (y > w.y) { msg(out, "You drop down " + (y - w.y) + ".", "thud"); if (y - w.y > 3) hurt(st, w, y - w.y - 3, "", out);
    if ([0, 1, 2, 3].every(function (d) { return stepTo(w, w.x, w.y, w.z, d).stop; })) msg(out, "You are in a hole. To get out, look straight down with Page Down, and press P to build under your feet. Or press Escape and choose I am stuck."); }
}

// ---- Health, food, time, creatures
function hurt(st, w, n, text, out) {
  if (st.mode === "peaceful" || free(st) || w.id === 0 || n <= 0) return;
  st.health -= n; msg(out, (text ? text + " " : "") + "Ouch! Health " + Math.max(0, st.health) + " of 10.", "hurt", null, 0, 0, true);
  if (st.health <= 0) { var s = land(w).start; count(st, "faint"); w.x = s.x; w.z = s.z; w.y = H - 2; while (w.y > 1 && !holds(w, w.x, w.y, w.z)) w.y--; if (K.levelOf(w.id).dark) w.y = s.y; w.f = 0; w.look = 0; st.health = 10; st.food = Math.max(6, st.food); w.t = Math.floor(w.t / DAY) * DAY + (isNight(w) ? DAY : 0);
    msg(out, "Everything goes dark. Then you smell porridge. Hamish the ghost piper has carried you back to where you started. You still have everything in your pack.", "faint", null, 0, 0, true); }
}
function wander(st, w, e, d) { var s = stepTo(w, e.x, e.y, e.z, d); if (s.stop || Math.abs(s.y - e.y) > 1 || (s.x === w.x && s.z === w.z) || mobAt(w, s.x, s.y, s.z, e)) return false; if (get(w, s.x, s.y, s.z) === B.ladder || usable(get(w, s.x, s.y - 1, s.z))) return false; e.x = s.x; e.y = s.y; e.z = s.z; return true; }
function litNear(w, x, z, n) { var c = land(w); if (c.lampsAt !== c.edits) { c.lamps = []; for (var i = 0; i < c.cells.length; i++) if (c.cells[i] === B.torch || c.cells[i] === B.lantern) c.lamps.push([i % W, Math.floor(i / W) % W, Math.floor(i / W / W), c.cells[i] === B.lantern ? 2 : 0]); c.lampsAt = c.edits; } return c.lamps.some(function (l) { return Math.abs(l[0] - x) + Math.abs(l[1] - z) <= n + l[3]; }); }
function tick(st, w, out) {
  w.t++; var dark = K.levelOf(w.id).dark, night = isNight(w), i;
  if (!dark && w.id && w.id !== 99) { if (w.t % DAY === DUSK) msg(out, "The sun goes down. Night is here." + (st.mode === "peaceful" ? "" : " Bogles do not like light, so stay close to a torch, or sleep in a bed."), "owl"); if (w.t % DAY === 0) msg(out, "A rooster crows. It is morning.", "rooster"); }
  // Things that grow
  for (i = w.grow.length - 1; i >= 0; i--) { var g = w.grow[i]; if (w.t < g.t) continue; w.grow.splice(i, 1); var gb = get(w, g.x, g.y, g.z);
    if (gb === B.sprout) { put(w, g.x, g.y, g.z, B.oats); w.mine = w.mine || {}; w.mine[K.at(g.x, g.y, g.z)] = 1; msg(out, "The oats you planted are ripe.", "ding", w, g.x, g.z); }
    if (gb === B.sapling && Math.hypot(g.x - w.x, g.z - w.z) > 2) { for (var h = 0; h < 4; h++) { put(w, g.x, g.y + h, g.z, B.log); if (h > 1) DIRS.forEach(function (d) { if (get(w, g.x + d[0], g.y + h, g.z + d[1]) === B.air) put(w, g.x + d[0], g.y + h, g.z + d[1], B.leaves); }); } put(w, g.x, g.y + 4, g.z, B.leaves); msg(out, "The young pine you planted is a tall tree now.", "ding", w, g.x, g.z); } }
  // Food and health
  if (st.mode !== "peaceful" && w.id && !free(st)) {
    if (w.t % (st.mode === "brave" ? 45 : 70) === 0 && st.food > 0) { st.food--; if (st.food === 4 || st.food === 2) msg(out, "Your tummy rumbles. Food " + st.food + " of 10. Press F to eat.", "tummy"); }
    if (st.food === 0 && w.t % 25 === 0) { if (st.health > 2) hurt(st, w, 1, "You are very hungry.", out); }
    if (st.food >= 4 && st.health < 10 && w.t % 12 === 0) st.health++;
  } else st.health = 10;
  // Creatures
  var near = null;
  for (i = w.ents.length - 1; i >= 0; i--) {
    var e = w.ents[i], dist = Math.abs(e.x - w.x) + Math.abs(e.z - w.z);
    if (e.k === "piper" || e.k === "nessa") continue;
    if (e.k === "bogle") {
      if (!dark && !night) { w.ents.splice(i, 1); if (dist < 8) msg(out, "A bogle squeaks at the daylight and is gone.", "bogle", w, e.x, e.z); continue; }
      if (dist < 9 && (!near || dist < near.d)) near = { d: dist, e: e };
      if (st.mode === "peaceful" || w.id === 0 || dist > 9 || (e.rest || 0) > w.t) { if (rnd(st) < 0.3) wander(st, w, e, Math.floor(rnd(st) * 4)); continue; }
      if (dist <= 1 && Math.abs(e.y - w.y) <= 1) { if (!litNear(w, w.x, w.z, 3) && rnd(st) < (st.mode === "brave" ? 0.6 : 0.35)) { hurt(st, w, 1, "A bogle pinches you!", out); e.rest = w.t + 3; } continue; }
      if (rnd(st) < 0.6) { var best = -1, bd = dist; for (var d = 0; d < 4; d++) { var q = Math.abs(e.x + DIRS[d][0] - w.x) + Math.abs(e.z + DIRS[d][1] - w.z); if (q < bd && !litNear(w, e.x + DIRS[d][0], e.z + DIRS[d][1], 3) && !stepTo(w, e.x, e.y, e.z, d).stop) { bd = q; best = d; } } if (best >= 0) wander(st, w, e, best); else if (rnd(st) < 0.5) wander(st, w, e, Math.floor(rnd(st) * 4)); }
    } else {
      if (rnd(st) < 0.15) wander(st, w, e, Math.floor(rnd(st) * 4));
      if (dist < 9 && rnd(st) < 0.03) msg(out, "", K.MOBS[e.k].sound, w, e.x, e.z);
    }
  }
  if (near && (w.warn || 0) <= w.t) { w.warn = w.t + 7; msg(out, (st.dog ? "Biscuit barks! A bogle, " : "You hear a giggle. A bogle, ") + rel(w, near.e.x, near.e.y, near.e.z) + ".", st.dog ? "dog" : "bogle", w, near.e.x, near.e.z); }
  if (night && st.mode !== "peaceful" && w.t % 14 === 0 && w.ents.filter(function (e) { return e.k === "bogle"; }).length < (st.mode === "brave" ? 3 : 2)) {
    for (var a = 0; a < 12; a++) { var x = w.x + Math.floor(rnd(st) * 17) - 8, z = w.z + Math.floor(rnd(st) * 17) - 8; if (x < 1 || z < 3 || x > W - 2 || z > W - 2 || Math.abs(x - w.x) + Math.abs(z - w.z) < 6 || litNear(w, x, z, 4)) continue; var y = H - 2; while (y > 1 && !solid(w, x, y - 1, z)) { if (get(w, x, y - 1, z) === B.water) { y = 0; break; } y--; } if (y > 1 && y < 11 && open(w, x, y, z)) { w.ents.push({ k: "bogle", x: x, y: y, z: z }); break; } }
  }
  // Sounds of the place, and the piper's question
  if (w.t % 23 === 0) msg(out, "", dark ? "drip" : night ? "owl" : pick(st, ["wind", "bird", "bird"]));
  if (st.pop && w.id && w.t >= w.pq && !w.ask) { w.ask = true; msg(out, "Far away, Hamish plays his pipes. He has a question for you. Press Q when you want to hear it.", "pipes"); }
  if (w.target && w.t % 4 === 0) ping(st, w, out);
}
function ping(st, w, out) { var t = targetNow(w); if (t) msg(out, "", "ping", w, t.x, t.z); }

// ---- Digging, placing, using
var DIGSOUND = { grass: "dig_dirt", dirt: "dig_dirt", stone: "dig_stone", wood: "dig_wood", sand: "dig_dirt", glass: "dig_glass", bell: "dig_stone" };
function tier(st) { return free(st) ? 4 : has(st, "pick4") ? 4 : has(st, "pick3") ? 3 : has(st, "pick2") ? 2 : has(st, "pick1") ? 1 : 0; }
function dig(st, w, out) {
  var t = facing(w);
  if (t.mob) { hit(st, w, t.mob, out); return tick(st, w, out); }
  var b = get(w, t.x, t.y, t.z), bl = BLOCKS[b];
  if (!K.inside(t.x, t.y, t.z) || b === B.air) { msg(out, "There is nothing to dig " + LOOKS[w.look] + ".", "bump"); return; }
  if (bl.tier === 9) { msg(out, { water: "You splash the water. It splashes back.", gate: "The gate is much too strong. Press Enter to use it.", chest: "Press Enter to open the chest.", qstone: "The question stone hums. Press Enter to hear its question.", donestone: "This stone is asleep now.", wall: "The wall is enchanted. Nothing can scratch it.", oldrock: "This rock is as old as the world. It will not break." }[bl.key] || "You cannot dig this.", b === B.water ? "splash" : "clang"); return; }
  if (bl.tier > tier(st)) { msg(out, cap(bl.name) + " is too hard. You need " + an(K.ITEMS["pick" + bl.tier]) + " for it.", "clang"); return; }
  breakAt(st, w, t.x, t.y, t.z, out); settle(st, w, out); tick(st, w, out);
}
function breakAt(st, w, x, y, z, out) {
  var b = get(w, x, y, z), bl = BLOCKS[b], drop = bl.drop, n = 1, t;
  put(w, x, y, z, B.air);
  if (b === B.door || b === B.dooropen) [1, -1].forEach(function (d) { var o = get(w, x, y + d, z); if (o === B.door || o === B.dooropen) put(w, x, y + d, z, B.air); });
  if (drop === "sapling?") { t = rnd(st); drop = t < 0.25 ? "sapling" : t < 0.45 ? "stick" : null; }
  if (b === B.log && has(st, "axe")) n = 2; if (b === B.bush) n = 3; if (b === B.sprout) n = 1;
  if (b === B.oats) { n = 2; var i = K.at(x, y, z); if (w.mine && w.mine[i]) { delete w.mine[i]; n = 3; count(st, "farmed"); } }
  if (b === B.grass && rnd(st) < 0.08) { give(st, "oats", 1); msg(out, "You find some oats in the grass."); }
  count(st, "dug");
  if (drop && !free(st)) { give(st, drop, n); count(st, "get:" + drop, n); msg(out, "You dig " + bl.name + ". You have " + plural(drop, has(st, drop)) + ".", DIGSOUND[bl.mat] || "dig_dirt"); }
  else msg(out, "You clear away the " + bl.name + ".", DIGSOUND[bl.mat] || "dig_dirt");
  var up = get(w, x, y + 1, z); if (BLOCKS[up].plant && up !== B.ladder && up !== B.dooropen && up !== B.banner) breakAt(st, w, x, y + 1, z, out);
}
function hit(st, w, e, out) {
  if (e.k !== "bogle") { msg(out, { sheep: "The sheep looks at you, hurt. Press Enter to shear it instead.", cow: "The cow does not even notice. Press Enter to milk it.", hen: "The hen hops aside and scolds you.", piper: "Your hand goes right through Hamish. He raises one eyebrow.", nessa: "Nessa blinks. Better give her some food with Enter." }[e.k] || "It looks at you, puzzled.", K.MOBS[e.k].sound, w, e.x, e.z); return; }
  e.hp = (e.hp || 3) - (has(st, "sword2") ? 3 : has(st, "sword1") ? 2 : 1);
  if (e.hp > 0) { msg(out, "You tap the bogle. It giggles and wobbles.", "bop"); e.rest = w.t + 2; return; }
  w.ents.splice(w.ents.indexOf(e), 1); count(st, "shoo"); give(st, "moondust", 1); st.xp += 8; msg(out, "Poof! The bogle vanishes. You get some moon dust.", "poof"); checkBadges(st, out);
  if (K.levelOf(w.id).dark && w.ents.filter(function (x) { return x.k === "bogle"; }).length < 2) for (var a = 0; a < 200; a++) { var x = 2 + Math.floor(rnd(st) * 28), z = 5 + Math.floor(rnd(st) * 25); if (Math.abs(x - w.x) + Math.abs(z - w.z) > 9 && open(w, x, K.G + 1, z) && open(w, x, K.G + 2, z) && solid(w, x, K.G, z)) { w.ents.push({ k: "bogle", x: x, y: K.G + 1, z: z }); break; } }
}
function placeables(st) { return Object.keys(free(st) ? K.PLACE : st.inv).filter(function (k) { return K.PLACE[k]; }); }
function holdables(st) { return free(st) ? Object.keys(K.PLACE) : Object.keys(st.inv).filter(function (k) { return K.PLACE[k] || K.FOOD[k]; }); }
function place(st, w, out) {
  var id = st.hand;
  if (!id || (!free(st) && !has(st, id))) { msg(out, "Your hands are empty. Press E to choose something from your pack.", "bump"); return; }
  if (!K.PLACE[id]) { msg(out, "You cannot put down " + K.ITEMS[id] + "." + (K.FOOD[id] ? " Press F to eat." : ""), "bump"); return; }
  var t = facing(w), f = DIRS[w.f], b = K.PLACE[id], under, bridge = false;
  if (w.look === -2) { // build a pillar under your own feet
    if (!BLOCKS[b].solid || b === B.door) { msg(out, "You need a solid block to stand on.", "bump"); return; }
    if (!open(w, w.x, w.y + 2, w.z) || w.y >= H - 3) { msg(out, "There is no room above your head.", "bump"); return; }
    if (get(w, w.x, w.y, w.z) !== B.air) breakAt(st, w, w.x, w.y, w.z, out);
    put(w, w.x, w.y, w.z, b); w.y++; if (!free(st)) take(st, id, 1); count(st, "place:" + id); count(st, "placed");
    msg(out, "You jump and put " + K.ITEMS[id] + " under your feet. Height " + w.y + ".", "place_" + placeSound(b));
    if (w.y >= 11 && !w.n.high) { count(st, "high"); msg(out, "What a view!", "right"); }
    checkBadges(st, out); return tick(st, w, out);
  }
  if (t.mob) { msg(out, cap(K.MOBS[t.mob.k].name) + " is standing there.", "bump"); return; }
  if (w.look === 0) { t = { x: w.x + f[0], y: w.y, z: w.z + f[1] }; if (BLOCKS[get(w, t.x, t.y, t.z)].solid || (get(w, t.x, t.y, t.z) !== B.air && BLOCKS[b].plant)) t.y++; }
  // A bell on top of a hearth could not be used any more, so ask for a free place.
  if (w.look === 0 && t.y > w.y && usable(b) && usable(get(w, t.x, w.y, t.z)) && b !== get(w, t.x, w.y, t.z)) { msg(out, cap(BLOCKS[get(w, t.x, w.y, t.z)].name) + " is there. Turn to a free place first.", "bump"); return; }
  if (w.look === 2) { msg(out, "You cannot build above your own head. Look down and build under your feet instead.", "bump"); return; }
  var now = get(w, t.x, t.y, t.z);
  if (!K.inside(t.x, t.y, t.z) || t.y >= H - 1) { msg(out, "You cannot build there. That is the edge of the land.", "bump"); return; }
  if (BLOCKS[now].solid || now === B.ladder || now === B.dooropen) { msg(out, cap(BLOCKS[now].name) + " is already there.", "bump"); return; }
  under = get(w, t.x, t.y - 1, t.z);
  if ((b === B.sprout || b === B.sapling || b === B.bush || b === B.heather || b === B.thistle) && under !== B.grass && under !== B.dirt) { msg(out, cap(K.ITEMS[id]) + " can only grow on grass or dirt.", "bump"); return; }
  if (b === B.door && !open(w, t.x, t.y + 1, t.z)) { msg(out, "A door needs two blocks of height.", "bump"); return; }
  if (now === B.water) { if (!BLOCKS[b].solid) { msg(out, "It would float away. Use a solid block.", "splash"); return; } bridge = true; }
  else if (now !== B.air) breakAt(st, w, t.x, t.y, t.z, out);
  put(w, t.x, t.y, t.z, b); if (b === B.door) put(w, t.x, t.y + 1, t.z, B.door);
  if (b === B.sprout) w.grow.push({ x: t.x, y: t.y, z: t.z, t: w.t + 60 }); if (b === B.sapling) w.grow.push({ x: t.x, y: t.y, z: t.z, t: w.t + 90 });
  if (!free(st)) take(st, id, 1); count(st, "place:" + id); count(st, "placed"); if (bridge) count(st, "bridge");
  msg(out, (b === B.sprout || b === B.sapling || b === B.bush ? "You plant " : "You put down ") + K.ITEMS[id] + (bridge ? " in the water. You can walk on it" : t.y > w.y ? " at head height" : t.y < w.y ? " in the ground ahead" : "") + "." + (free(st) ? "" : " " + (has(st, id) ? has(st, id) + " left." : "That was the last one.")), bridge ? "splash" : "place_" + placeSound(b));
  checkBadges(st, out); tick(st, w, out);
}
function placeSound(b) { var m = BLOCKS[b].mat; return m === "stone" || m === "bell" || m === "glass" ? "stone" : m === "wood" ? "wood" : "soft"; }
function use(st, w, out) {
  var t = facing(w), e = t.mob, b = get(w, t.x, t.y, t.z);
  if (!e && w.look === 0) { e = mobAt(w, w.x + DIRS[w.f][0], w.y - 1, w.z + DIRS[w.f][1]); }
  if (e) return useMob(st, w, e, out);
  if (w.look === 0 && !usable(b)) { var y2 = get(w, t.x, w.y + 1, t.z); if (usable(y2)) { b = y2; t.y = w.y + 1; } }
  if (b === B.door || b === B.dooropen) { var nb = b === B.door ? B.dooropen : B.door; put(w, t.x, t.y, t.z, nb); [1, -1].forEach(function (d) { if (get(w, t.x, t.y + d, t.z) === b) put(w, t.x, t.y + d, t.z, nb); }); msg(out, nb === B.door ? "You close the door." : "You open the door.", "door"); return tick(st, w, out); }
  if (b === B.qstone) { ask(st, "stone", K.at(t.x, t.y, t.z)); out.page = true; return; }
  if (b === B.chest) { ask(st, "chest", K.at(t.x, t.y, t.z)); out.page = true; return; }
  if (b === B.gate) { st.page = "gate"; out.page = true; return; }
  if (b === B.bench || b === B.hearth) { st.page = "craft"; st.note = ""; count(st, "open:craft"); out.page = true; return; }
  if (b === B.bed) {
    count(st, "sleep"); st.health = 10; var day = K.levelOf(w.id).dark || !isNight(w); if (!day) w.t = (Math.floor(w.t / DAY) + 1) * DAY; w.ents = w.ents.filter(function (x) { return x.k !== "bogle" || K.levelOf(w.id).dark; });
    msg(out, day ? "You take a nap in the bed. You feel fresh again." : "You sleep like a stone. A rooster wakes you. It is morning.", day ? "sleep" : "rooster"); checkBadges(st, out); return;
  }
  if (b === B.bell) { count(st, "ring"); msg(out, "You ring the castle bell. It rolls out over the hills and comes back again.", "bell"); checkBadges(st, out); return tick(st, w, out); }
  if (b === B.shelf) { var topic = pick(st, Object.keys(TK_TRIVIA)), q = pick(st, TK_TRIVIA[topic].list); msg(out, "You take down a book and read a line. " + q[5], "page"); return; }
  if (b === B.donestone) { msg(out, "The stone sleeps. You have answered its question.", "bump"); return; }
  if (st.hand && K.FOOD[st.hand] && !K.PLACE[st.hand]) return eat(st, w, out, st.hand);
  var a = ahead(w); msg(out, a ? a + " There is nothing to use there." : "There is nothing to use there.", "bump");
}
function usable(b) { return [B.door, B.dooropen, B.qstone, B.chest, B.gate, B.bench, B.hearth, B.bed, B.bell, B.shelf, B.donestone].indexOf(b) >= 0; }
function useMob(st, w, e, out) {
  var s = K.MOBS[e.k].sound, say = function (t, snd) { msg(out, t, snd || s, w, e.x, e.z); };
  if (e.k === "piper") { st.page = "piper"; out.page = true; return; }
  if (e.k === "sheep") { if (e.shorn > w.t) say("This sheep has no wool right now. It grows back later."); else { e.shorn = w.t + 80; give(st, "wool", 2); count(st, "get:wool", 2); say("Snip, snip. The sheep feels lighter. You have " + plural("wool", has(st, "wool")) + ".", "shear"); } }
  else if (e.k === "cow") { if (e.shorn > w.t) say("The cow has no more milk right now. Try again later."); else { e.shorn = w.t + 40; give(st, "milk", 1); count(st, "get:milk"); say("The shaggy cow stands still for you. You get a jug of milk."); } }
  else if (e.k === "hen") { if (e.shorn > w.t) say("The hen has no egg right now."); else { e.shorn = w.t + 50; give(st, "egg", 1); count(st, "get:egg"); say("The hen gets up and clucks proudly. You get an egg."); } }
  else if (e.k === "squirrel") { if (e.shorn > w.t) say("The squirrel is busy hiding nuts."); else { e.shorn = w.t + 60; give(st, "nut", 2); say("The squirrel drops two hazelnuts in your hand."); } }
  else if (e.k === "puffin") say("The puffin tilts its bright beak, looks you up and down, and waddles in a circle.");
  else if (e.k === "nessa") {
    var f = ["bannock", "berries", "egg", "nut", "porridge", "cake", "oats", "milk"].filter(function (k) { return has(st, k); })[0];
    if (!f) say("Nessa sniffs your pack and sighs. She is hungry. Bring her some food, like berries."); else { take(st, f, 1); count(st, "feed"); st.xp += 20; say("You hold out " + K.ITEMS[f] + ". Nessa takes it as gently as a kitten, and hums so low that the water shivers."); checkBadges(st, out); }
  } else if (e.k === "bogle") say("The bogle sticks out its tongue. Press X to shoo it.");
  tick(st, w, out);
}
function eat(st, w, out, id) {
  if (!id) { var order = ["berries", "nut", "egg", "milk", "bannock", "porridge", "cake"].filter(function (k) { return has(st, k); }); if (!order.length) { msg(out, "You have nothing to eat. Look for berry bushes, or bake bannocks.", "bump"); return; } var need = 10 - st.food; id = order.filter(function (k) { return K.FOOD[k] <= need; }).pop() || order[0]; }
  if (st.food >= 10 && st.health >= 10) { msg(out, "You are not hungry now.", "bump"); return; }
  take(st, id, 1); st.food = Math.min(10, st.food + K.FOOD[id]); st.health = Math.min(10, st.health + 1); count(st, "eat");
  msg(out, "You eat " + K.ITEMS[id] + ". Food " + st.food + " of 10. Health " + st.health + " of 10.", "eat"); tick(st, w, out);
}

// ---- Finding things, and walking there by yourself
// Visits every place you can walk to from here, nearest first.
function flood(w) {
  var seen = {}, q = [{ x: w.x, y: w.y, z: w.z, n: 0, p: null }], fly = w.fly; w.fly = false; seen[K.at(w.x, w.y, w.z)] = q[0];
  var add = function (c, x, y, z) { var i = K.at(x, y, z); if (!seen[i]) { seen[i] = { x: x, y: y, z: z, n: c.n + 1, p: c }; q.push(seen[i]); } };
  for (var i = 0; i < q.length; i++) { var c = q[i];
    for (var d = 0; d < 4; d++) { var s = stepTo(w, c.x, c.y, c.z, d); if (!s.stop) add(c, s.x, s.y, s.z); }
    if (get(w, c.x, c.y, c.z) === B.ladder && open(w, c.x, c.y + 1, c.z) && open(w, c.x, c.y + 2, c.z)) add(c, c.x, c.y + 1, c.z);
    if (get(w, c.x, c.y - 1, c.z) === B.ladder) add(c, c.x, c.y - 1, c.z);
  }
  w.fly = fly; return q;
}
// The cells you can reach from one place, with the way to face and look. (Never straight down: that digs people into a hole.)
function reach(w, c, fn) {
  for (var d = 0; d < 4; d++) { var x = c.x + DIRS[d][0], z = c.z + DIRS[d][1]; if (!K.inside(x, 1, z)) continue;
    var feet = get(w, x, c.y, z); var head = get(w, x, c.y + 1, z); if (feet !== B.air) fn(x, c.y, z, d, 0); if (feet === B.air ? head !== B.air : usable(head) && !usable(feet)) fn(x, c.y + 1, z, d, 0);
    fn(x, c.y - 1, z, d, -1); fn(x, c.y + 2, z, d, 1); }
}
var FIND = ["gate", "qstone", "chest", "log", "stone", "coal", "iron", "gold", "crystal", "slate", "sand", "water", "bush", "oats", "heather", "thistle", "bench", "hearth", "bed", "bell", "ladder", "castle", "shelf", "leaves"];
function finder(st, w) {
  var found = {}, q = flood(w), want = {}; FIND.forEach(function (k) { want[B[k]] = k; });
  q.forEach(function (c) {
    reach(w, c, function (x, y, z, d, l) { var k = want[get(w, x, y, z)]; if (k && !found[k]) found[k] = { k: k, x: x, y: y, z: z, n: c.n, c: c }; });
    w.ents.forEach(function (e, i) { if (!found["*" + e.k] && Math.abs(e.x - c.x) + Math.abs(e.z - c.z) === 1 && Math.abs(e.y - c.y) <= 1) found["*" + e.k] = { k: "*" + e.k, mob: e, x: e.x, y: e.y, z: e.z, n: c.n, c: c }; });
  });
  // Far things you cannot walk to yet
  var far = function (k, x, y, z, mob) { var d = Math.abs(x - w.x) + Math.abs(z - w.z); if (found[k] && !found[k].far) return; if (!found[k] || found[k].n > d) found[k] = { k: k, x: x, y: y, z: z, n: d, far: true, mob: mob }; };
  var cells = land(w).cells; for (var i = 0; i < cells.length; i++) { var kk = want[cells[i]]; if (kk === "gate" || kk === "qstone" || kk === "chest" || kk === "ladder" || (kk && tier(st) >= 2 && (kk === "iron" || kk === "gold" || kk === "crystal"))) far(kk, i % W, Math.floor(i / W / W), Math.floor(i / W) % W); }
  w.ents.forEach(function (e) { far("*" + e.k, e.x, e.y, e.z, e); });
  return found;
}
function thingName(k) { return k.charAt(0) === "*" ? K.MOBS[k.slice(1)].name : BLOCKS[B[k]].name; }
function targetNow(w) {
  var t = w.target; if (!t) return null;
  if (t.k.charAt(0) === "*") { var e = w.ents.filter(function (e) { return "*" + e.k === t.k; }).sort(function (a, b) { return Math.abs(a.x - t.x) + Math.abs(a.z - t.z) - Math.abs(b.x - t.x) - Math.abs(b.z - t.z); })[0]; if (!e) { w.target = null; return null; } t.x = e.x; t.y = e.y; t.z = e.z; return t; }
  if (get(w, t.x, t.y, t.z) !== B[t.k]) { w.target = null; return null; } return t;
}
function journey(st, w, out) {
  var t = targetNow(w), k = w.last || "";
  // The old one is gone (dug up or answered): go to the next of the same kind.
  if (!t && k) { var f = finder(st, w)[k]; if (f) t = w.target = { k: k, x: f.x, y: f.y, z: f.z }; }
  if (!t) { msg(out, "Choose something to find first. Press N.", "bump"); return; }
  var q = flood(w), goal = null, mob = t.k.charAt(0) === "*";
  for (var i = 0; i < q.length && !goal; i++) { var c = q[i];
    if (mob) { if (Math.abs(t.x - c.x) + Math.abs(t.z - c.z) === 1 && Math.abs(t.y - c.y) <= 1) goal = { c: c, look: 0, d: dirTo(c, t) }; }
    else reach(w, c, function (x, y, z, d, l) { if (!goal && x === t.x && y === t.y && z === t.z) goal = { c: c, d: d, look: l }; }); }
  if (!goal) { msg(out, "You cannot walk to the " + thingName(t.k) + " yet. It is " + rel(w, t.x, t.y, t.z) + ". You may have to dig, climb or build a bridge.", "bump"); return; }
  var path = []; for (var p = goal.c; p.p; p = p.p) path.unshift(p);
  count(st, "journey");
  for (var j = 0; j < path.length; j++) {
    var hp = st.health; arrive(st, w, path[j].x, path[j].y, path[j].z, out, true); if (j < 8) out.steps = (out.steps || 0) + 1; count(st, "step");
    var before = out.msgs.length; tick(st, w, out); if (st.health < hp || (out.msgs.length > before && out.msgs.slice(before).some(function (m) { return m.sound === "dog" || m.sound === "bogle"; }) && t.k !== "*bogle" && st.mode !== "peaceful")) { msg(out, "You stop after " + (j + 1) + " steps. Press J to go on."); w.look = 0; return; }
    if (mob) { targetNow(w); if (w.target && Math.abs(w.target.x - w.x) + Math.abs(w.target.z - w.z) === 1 && Math.abs(w.target.y - w.y) <= 1) { goal.d = dirTo(w, w.target); j = path.length; } }
  }
  if (mob && w.target) { if (Math.abs(w.target.x - w.x) + Math.abs(w.target.z - w.z) !== 1) { if ((w.chase = (w.chase || 0) + 1) < 6) return journey(st, w, out); w.chase = 0; msg(out, "The " + thingName(t.k).replace(/^the /i, "") + " moved away. Press J again."); return; } goal.d = dirTo(w, w.target); }
  w.chase = 0; w.f = goal.d; w.look = goal.look; if (w.y >= 11 && !w.n.high) count(st, "high");
  var nm = thingName(t.k);
  msg(out, (path.length ? "You walk " + path.length + (path.length === 1 ? " step. " : " steps. ") : "") + cap(nm) + (w.look === -1 ? " is low, in front of you" : w.look === 1 ? " is up, in front of you" : " is right in front of you") + ". You are in " + regionOf(w, w.x, w.z) + ".", walkSound(w));
}
function dirTo(a, b) { return b.x > a.x ? 1 : b.x < a.x ? 3 : b.z > a.z ? 2 : 0; }

// ---- Looking around
function around(w) {
  var t = [], f = facing(w); t.push(ahead(w) || "Open ground ahead.");
  [["left", 3], ["right", 1], ["behind you", 2]].forEach(function (s) { var d = (w.f + s[1]) % 4, x = w.x + DIRS[d][0], z = w.z + DIRS[d][1], e = mobAt(w, x, w.y, z), a = get(w, x, w.y, z), h = get(w, x, w.y + 1, z), st2 = stepTo(w, w.x, w.y, w.z, d); var what = e ? K.MOBS[e.k].name : a !== B.air ? BLOCKS[a].name : h !== B.air ? BLOCKS[h].name + " at head height" : st2.stop === "water" ? "water" : st2.stop === "edge" ? "the edge of the land" : st2.stop === "cliff" || st2.drop > 1 ? "a drop" : "open"; t.push(cap(s[0]) + ": " + what + "."); });
  t.push("You stand on " + BLOCKS[get(w, w.x, w.y - 1, w.z)].name + "."); var up = 0; for (var y = w.y + 2; y < H; y++) if (get(w, w.x, y, w.z) !== B.air) { up = y; break; } if (up) t.push(cap(BLOCKS[get(w, w.x, up, w.z)].name) + " above you, " + (up - w.y) + " up.");
  return t.join(" ");
}
function scan(st, w) {
  var f = finder(st, w), t = [];
  Object.keys(f).filter(function (k) { return ["castle", "leaves", "water", "ladder", "shelf"].indexOf(k) < 0 && f[k].n <= 25; }).sort(function (a, b) { return f[a].n - f[b].n; }).slice(0, 8).forEach(function (k) { t.push(cap(thingName(k)) + ", " + rel(w, f[k].x, f[k].y, f[k].z) + (f[k].far ? ", no way there yet" : "") + "."); });
  return t.length ? t.join(" ") : "Nothing special is near.";
}
function goalsLeft(st) { return lev(st).goals.filter(function (g) { return !goalDone(st, g); }); }
function goalDone(st, g) { var w = world(st), n = w.n[g.k] || 0; if (/^make:/.test(g.k) && K.TOOLS.indexOf(g.k.slice(5)) >= 0 && has(st, g.k.slice(5))) return true; if (g.k === "make:pick1" && tier(st) >= 1) return true; if (g.k === "make:pick2" && tier(st) >= 2) return true; if (g.k === "make:pick3" && tier(st) >= 3) return true; return n >= g.n; }
function goalLine(st, g) { var n = Math.min(g.n, world(st).n[g.k] || 0), d = goalDone(st, g); return g.text + (d ? ": done." : g.n > 1 ? ": " + n + " of " + g.n + " so far." : ": not yet."); }
function hud(st) {
  var w = world(st); if (!w) return "";
  return (free(st) || w.id === 0 ? "" : "Health " + st.health + " of 10. Food " + st.food + " of 10. ") + "Holding: " + (st.hand ? K.ITEMS[st.hand] + (free(st) ? "" : ", " + has(st, st.hand)) : "nothing") + ". Facing " + COMPASS[w.f] + (w.look ? ", looking " + LOOKS[w.look] : "") + ". Height " + w.y + ". " + cap(regionOf(w, w.x, w.z)) + ".";
}

// ---- One key in the world. Gives { msgs, page }: page is true when another page opens.
function worldKey(st, k) {
  var w = world(st), out = { msgs: [] }, wasDone = w.id && w.id !== 99 ? goalsLeft(st).length : 0, pages = { pack: "pack", craft: "craft", find: "find", goals: "goals", menu: "menu" };
  if (pages[k]) { st.page = pages[k]; st.note = ""; count(st, "open:" + k); out.page = true; }
  else if (k === "forward") walk(st, w, w.f, out);
  else if (k === "back") walk(st, w, (w.f + 2) % 4, out);
  else if (k === "sideleft") walk(st, w, (w.f + 3) % 4, out);
  else if (k === "sideright") walk(st, w, (w.f + 1) % 4, out);
  else if (k === "left" || k === "right") { w.f = (w.f + (k === "left" ? 3 : 1)) % 4; w.look = 0; w.cliff = ""; count(st, "turn"); msg(out, cap(COMPASS[w.f]) + ". " + ahead(w), "turn"); ping(st, w, out); }
  else if (k === "lookup" || k === "lookdown" || k === "looklevel") { w.look = k === "looklevel" ? 0 : Math.max(-2, Math.min(2, w.look + (k === "lookup" ? 1 : -1))); count(st, "look"); if (w.look < 0) count(st, "lookdown"); var a = ahead(w); msg(out, a && w.look ? a : cap(LOOKS[w.look]) + ". " + a, "click"); }
  else if (k === "jump") {
    var up = get(w, w.x, w.y, w.z) === B.ladder || w.fly;
    if (up && open(w, w.x, w.y + 1, w.z) && open(w, w.x, w.y + 2, w.z) && w.y < H - 3) { w.y++; msg(out, (w.fly ? "Up. " : "You climb. ") + "Height " + w.y + ". " + ahead(w), w.fly ? "wind" : "step_wood"); if (w.y >= 11 && !w.n.high) { count(st, "high"); msg(out, "What a view!", "right"); } tick(st, w, out); }
    else if (up) msg(out, "You cannot go any higher here.", "bump");
    else { var s = stepTo(w, w.x, w.y, w.z, w.f); if (s.up) walk(st, w, w.f, out); else msg(out, "You hop.", "jump"); }
  }
  else if (k === "down") {
    if (w.fly) { if (open(w, w.x, w.y - 1, w.z) && w.y > 1) { w.y--; msg(out, "Down. Height " + w.y + ".", "wind"); } else msg(out, "You are on the ground.", "bump"); }
    else if (get(w, w.x, w.y - 1, w.z) === B.ladder) { w.y--; msg(out, "You climb down. Height " + w.y + ".", "step_wood"); tick(st, w, out); } else msg(out, "There is no ladder below you.", "bump");
  }
  else if (k === "fly") { if (!free(st)) msg(out, "You can only fly in Free Build.", "bump"); else { w.fly = !w.fly; msg(out, w.fly ? "You float! Space goes up, Z goes down." : "You stop flying.", "wind"); settle(st, w, out); } }
  else if (k === "dig") dig(st, w, out);
  else if (k === "place") place(st, w, out);
  else if (k === "use") use(st, w, out);
  else if (k === "eat") eat(st, w, out);
  else if (k === "journey") journey(st, w, out);
  else if (k === "beacon") { var t = targetNow(w); if (!t) msg(out, "You are not looking for anything. Press N to choose.", "bump"); else msg(out, cap(thingName(t.k)) + ": " + rel(w, t.x, t.y, t.z) + ".", "ping", w, t.x, t.z); }
  else if (k === "look") { count(st, "lookaround"); msg(out, around(w)); }
  else if (k === "scan") { count(st, "scan"); msg(out, scan(st, w), "scan"); }
  else if (k === "where") msg(out, "You are in " + regionOf(w, w.x, w.z) + ", in " + lev(st).name + ". Facing " + COMPASS[w.f] + ", height " + w.y + ". " + timeText(w));
  else if (k === "health") msg(out, hud(st));
  else if (k === "question") { if (w.ask) { w.ask = false; w.pq = w.t + 70 + Math.floor(rnd(st) * 40); ask(st, "pipes"); out.page = true; } else msg(out, "Hamish has no question for you right now. You can always ask him yourself: find him with N.", "bump"); }
  else if (k === "prev" || k === "next" || /^hold\d$/.test(k)) {
    var a2 = holdables(st); if (!a2.length) msg(out, "Your pack has nothing to hold yet.", "bump");
    else { var i = a2.indexOf(st.hand); i = /^hold/.test(k) ? parseInt(k.slice(4), 10) - 1 : k === "next" ? (i + 1) % a2.length : (i <= 0 ? a2.length : i) - 1; if (!a2[i]) msg(out, "That place in your pack is empty.", "bump"); else { st.hand = a2[i]; count(st, "hold"); msg(out, cap(K.ITEMS[st.hand]) + (free(st) ? "" : ", " + has(st, st.hand)) + ".", "click"); } }
  }
  else if (k === "hint") { var tu = tutText(st); if (tu) msg(out, tu); else { var g = goalsLeft(st)[0]; msg(out, w.id === 99 ? "Build whatever you like. Press K for the builder's book." : g ? "Next goal: " + goalLine(st, g) + " " + g.tip : "All goals are done. Go to the gate in the north: press N, choose the castle gate, and then press J."); } }
  else if (k === "builder") { if (free(st)) { st.page = "builder"; out.page = true; } else msg(out, "The builder's book is for Free Build.", "bump"); }
  else if (k === "cue") msg(out, whatNow(st, w), "cue");
  if (st.page === "world") { after(st, out, wasDone); cues(st, w, out, k); }
  return out;
}
function after(st, out, wasLeft) {
  var w = world(st); if (!w) return;
  if (w.id && w.id !== 99) { var left = goalsLeft(st).length; if (left < wasLeft) { st.xp += 15; msg(out, left ? "Goal done! " + left + (left === 1 ? " goal" : " goals") + " to go." : "All goals are done! Now go to the castle gate in the north and answer the Gatekeeper.", left ? "right" : "fanfare"); } checkBadges(st, out); }
  tutCheck(st, out);
}

// ---- Voice cues: short help that comes by itself after a move: which key works here, where the target is,
// how far the goals are, and what to watch out for. st.cues: 0 off, 1 some (not the same one again and again), 2 all.
var MOVES = ["forward", "back", "sideleft", "sideright", "left", "right", "lookup", "lookdown", "looklevel", "jump", "down", "dig", "place", "use", "eat", "journey"], STEPS = MOVES.slice(0, 4), CUEWORD = ["off", "some", "all"];
function foodIn(st) { return ["berries", "nut", "egg", "milk", "bannock", "porridge", "cake"].some(function (k) { return has(st, k); }); }
// The keys that work on what is in front: { id, text }, or null.
function hereCue(st, w) {
  var t = facing(w), b = get(w, t.x, t.y, t.z), y2, bl;
  if (t.mob) { var k = t.mob.k; if (k === "sheep" || k === "cow" || k === "hen" || k === "squirrel") { if (t.mob.shorn > w.t) return null; } if (k === "nessa" && !foodIn(st) && !has(st, "oats")) return { id: "nessa0", text: "She would like some food, such as berries." };
    return { id: k, text: { bogle: "Press X to shoo it.", sheep: "Press Enter to shear it.", cow: "Press Enter to milk it.", hen: "Press Enter to look for an egg.", squirrel: "Press Enter to say hello.", puffin: "Press Enter to say hello.", piper: "Press Enter to talk to him.", nessa: "Press Enter to feed her." }[k] }; }
  if (w.look === 0 && !usable(b)) { y2 = get(w, t.x, w.y + 1, t.z); if (usable(y2)) b = y2; }
  bl = BLOCKS[b];
  if (b === B.gate) return { id: "gate", text: world(st).passed || L0(st) || !goalsLeft(st).length ? "Press Enter to use the gate." : "Finish your goals first. Press G to hear them." };
  if (usable(b)) { if (b === B.donestone) return null; return { id: bl.key, text: { door: "Press Enter to open it.", dooropen: "Walk through, or press Enter to close it.", qstone: "Press Enter to hear its question.", chest: "Press Enter to open it.", bench: free(st) ? "" : "Press C to craft next to it.", hearth: free(st) ? "" : "Press C to cook or melt next to it.", bed: "Press Enter to sleep.", bell: "Press Enter to ring it.", shelf: "Press Enter to read a line." }[bl.key] }; }
  if (get(w, w.x, w.y, w.z) === B.ladder) return { id: "onladder", text: "Press Space to climb up, or Z to climb down." };
  if (b === B.ladder) return { id: "ladder", text: "Walk into it, and then press Space to climb." };
  if (b === B.water) return w.look === -1 ? { id: "water-1", text: "Press P to put a block in it." } : null;
  if (b === B.air) return w.look === 0 && stepTo(w, w.x, w.y, w.z, w.f).stop === "water" ? { id: "water", text: "To build a bridge, press Page Down, and then P." } : null;
  if (bl.tier === 9) return null;
  if (bl.tier > tier(st)) return { id: "hard" + bl.tier, text: "You need " + an(K.ITEMS["pick" + bl.tier]) + " to dig it." };
  return { id: "dig:" + bl.key, text: "Press X to dig it." };
}
function L0(st) { return st.cur === 0; }
function targetCue(w) { var t = targetNow(w); return t ? cap(thingName(t.k)) + ": " + rel(w, t.x, t.y, t.z) + "." : ""; }
function nextCue(st, w) { if (!w.id || w.id === 99 || w.passed) return ""; var g = goalsLeft(st)[0]; return g ? "Next goal: " + (g.n > 1 ? goalLine(st, g) : g.text + ".") + " Press T for a hint." : "All goals are done. Press N, choose the castle gate, and then press J."; }
// Key O: everything you can do here, also when the cues are off.
function whatNow(st, w) {
  var h = hereCue(st, w), a = ahead(w), t = [a || "Nothing is in your way.", h ? h.text : ""];
  if (st.hand) t.push(K.PLACE[st.hand] ? "P puts down " + K.ITEMS[st.hand] + "." : K.FOOD[st.hand] ? "F eats something." : ""); t.push(targetCue(w)); t.push(L0(st) ? tutText(st) : nextCue(st, w)); return t.filter(Boolean).join(" ");
}
function cues(st, w, out, k) {
  if (!st.cues || MOVES.indexOf(k) < 0) return;
  var c = w.cue = w.cue || { n: 0, at: {}, idle: 0 }, all = st.cues === 2, list = [], said = out.msgs.map(function (m) { return m.text; }).join(" "), goals = w.id && w.id !== 99 && !w.passed, i;
  var add = function (text, fn) { if (!text || list.length >= (all ? 3 : 2)) return; list.push(text); if (fn) fn(); }; c.n++;
  // Danger first: a bogle at your side, low health, and the evening.
  if (st.mode !== "peaceful" && !free(st) && w.id) {
    for (i = 1; i < 4; i++) { var d = (w.f + i) % 4, e = mobAt(w, w.x + DIRS[d][0], w.y, w.z + DIRS[d][1]); if (e && e.k === "bogle") { var key = i + "," + w.x + "," + w.z; if (c.bog !== key || all) add(["", "The bogle is on your right. Turn right and press X.", "The bogle is behind you. Turn around and press X.", "The bogle is on your left. Turn left and press X."][i], function () { c.bog = key; }); break; } }
    if (st.health <= 4) { if (!c.low) add("Your health is low, " + st.health + " of 10. " + (foodIn(st) ? "Press F to eat." : "Look for berry bushes with N."), function () { c.low = 1; }); } else if (st.health > 6) c.low = 0;
    var day = Math.floor(w.t / DAY), tm = w.t % DAY; if (!K.levelOf(w.id).dark && tm >= DUSK - 15 && tm < DUSK && c.dusk !== day) add("The sun is low. It will be night soon. " + (has(st, "bed") ? "You have a bed with you." : has(st, "torch") ? "Put a torch down near you." : "Light or a bed will keep the bogles away."), function () { c.dusk = day; });
  }
  // The key for what is in front, unless a key was just named.
  var h = hereCue(st, w), front = h ? h.id + "," + w.x + "," + w.y + "," + w.z + "," + w.f + "," + w.look : "";
  if (h && front !== c.front && !/Press |Well done/.test(said) && (all || c.at[h.id] === undefined || c.n - c.at[h.id] > 40)) add(h.text, function () { c.at[h.id] = c.n; });
  c.front = front;
  // Goals: how far you are, what comes next, and when you have all you need.
  if (goals) {
    var L = lev(st).goals, now = L.map(function (g) { return goalDone(st, g) ? -1 : (w.n[g.k] || 0); }), was = c.goals, moved = false;
    if (was && was.length === now.length) for (i = 0; i < now.length; i++) if (now[i] !== was[i]) { moved = true; if (now[i] > 0) add(goalLine(st, L[i])); else if (now[i] < 0 && goalsLeft(st).length) add("Next goal: " + goalsLeft(st)[0].text + "."); }
    c.goals = now; c.idle = moved ? 0 : c.idle + 1;
    var ready = ""; goalsLeft(st).forEach(function (g) { var p = g.k.split(":"), r = p[0] === "make" && K.RECIPES.filter(function (q) { return q.id === p[1]; })[0], m, name = K.ITEMS[p[1]]; if (ready) return;
      if (r) { m = canMake(st, r); if (!m.miss.length) ready = p[1] + (m.place ? "0" : "1") + "|You have everything for " + (r.n === 1 ? an(name).replace(/^a Crown/, "the Crown") : K.PLURAL[r.id] || name + "s") + ". " + (m.place ? "Go to a " + K.ITEMS[m.place] + ", and press C to craft." : "Press C to craft."); }
      else if (p[0] === "place" && has(st, p[1]) && st.hand !== p[1]) ready = p[1] + "2|You carry " + plural(p[1], has(st, p[1])) + ". Press E to hold " + (has(st, p[1]) === 1 ? "it" : "one") + ", and P to put it down."; });
    if (ready && ready.split("|")[0] !== c.ready) add(ready.split("|")[1], function () { c.ready = ready.split("|")[0]; c.idle = 0; }); if (!ready) c.ready = "";
    if (c.idle >= (all ? 25 : 45)) add(nextCue(st, w), function () { c.idle = 0; });
  }
  // The way to the target, every few steps.
  var tg = targetNow(w); if (tg) { var far = Math.abs(tg.x - w.x) + Math.abs(tg.z - w.z), id = tg.k + "," + tg.x + "," + tg.z;
    if (c.tid !== id) { c.tid = id; c.far = far; c.walk = 0; }
    if (STEPS.indexOf(k) >= 0 && far > 1 && ++c.walk >= (all ? 2 : 4)) add((far < c.far ? "Closer. " : far > c.far ? "Farther away. " : "") + targetCue(w), function () { c.walk = 0; c.far = far; }); if (k === "journey") { c.far = far; c.walk = 0; } }
  list.forEach(function (t, i) { msg(out, t, i ? "" : "cue").vol = 0.5; });
}

// ---- The tutorial: small steps in a quiet meadow. Each waits until you have done it.
var TUT = [
  ["step", 3, "Welcome! This is a world made of blocks. Each step you take is one block. Press the Up arrow, or W, to walk forward. Walk 3 steps."],
  ["turn", 2, "Good. Now turn. Press the Left or Right arrow. You will hear which way you face, and what is ahead. Turn 2 times."],
  ["lookaround", 1, "Nice. Press L to look around. You will hear what is ahead, to the left, to the right and behind you."],
  ["scan", 1, "Press R to hear what is near you: trees, animals, stones and more, and how far away they are."],
  ["open:find", 1, "Now let us find a tree. Press N to open the Finder. Then choose Pine log. The game will remember it as your target."],
  ["journey", 1, "Press J to walk to your target by yourself. If you did not choose pine log yet, press N first. You can also press B at any time to hear where your target is. The pings come from its side."],
  ["get:log", 2, "The tree is right in front of you. Press X to dig. Get 2 pine logs. If there is nothing to dig, press J to walk to the next one."],
  ["make:planks", 4, "You have wood! Press C to craft. Then choose planks. One log makes 4 planks. Press Escape when you are done crafting."],
  ["hold", 1, "Press the period key or the comma key to choose what you hold in your hand. The numbers 1 to 9 work too, and E opens your whole pack."],
  ["placed", 2, "Now build! Press P to put down what you hold. The first block goes in front of your feet, and the next one goes on top of it. Put down 2 blocks."],
  ["lookdown", 1, "You can also look up and down. Press Page Down once to look at the ground ahead. That is how you dig holes and build bridges. Home looks straight ahead again."],
  ["stone", 1, "Last thing: questions! A question stone is waiting to the north. Press N, choose Question stone, press J to walk there, and press Enter to hear the question."],
  ["gate", 1, "Every level ends at a castle gate. When your goals are done, the Gatekeeper asks you questions, and right answers open the gate. Press N, choose Castle gate, press J, and then press Enter."]
];
function tutText(st) { if (st.cur !== 0 || !st.tut || st.tut.i >= TUT.length) return ""; var t = TUT[st.tut.i]; return "Lesson " + (st.tut.i + 1) + " of " + TUT.length + ". " + t[2]; }
function startTutorial(st) { st.tut = { i: 0, base: 0, inv: st.inv, hand: st.hand }; st.inv = {}; st.hand = ""; openWorld(st, 0, true); st.page = "world"; }
function tutCheck(st, out) {
  if (st.cur !== 0 || !st.tut) return "";
  var t = TUT[st.tut.i], n = world(st).n, moved = "";
  while (t && (n[t[0]] || 0) - st.tut.base >= t[1]) { st.tut.i++; t = TUT[st.tut.i]; st.tut.base = 0; if (t && (t[0] === "hold" || t[0] === "journey" || t[0] === "open:find")) st.tut.base = n[t[0]] || 0; moved = "Well done! " + tutText(st); }
  if (moved && out) msg(out, moved, "right"); return moved;
}
function endTutorial(st) { if (st.tut) { st.inv = st.tut.inv || {}; st.hand = st.tut.hand || ""; } st.tut = null; delete st.worlds[0]; st.cur = null; }

// ---- Questions
function pickQuestion(st, topic) {
  var pool = [], topics = topic ? [topic] : Object.keys(TK_TRIVIA), max = st.quiz === 1 ? 1 : st.quiz === 2 ? 2 : 3, min = st.quiz === 3 ? 2 : 1;
  topics.forEach(function (t) { TK_TRIVIA[t].list.forEach(function (q, i) { pool.push({ t: t, i: i, d: q[0], id: t + i }); }); });
  var fresh = function (a) { return a.filter(function (q) { return st.seen.indexOf(q.id) < 0; }); }, fit = pool.filter(function (q) { return q.d <= max && q.d >= min; });
  // Fresh ones first, then a little harder ones, and then the ones seen longest ago.
  var p = fresh(fit); if (!p.length) p = fresh(pool.filter(function (q) { return q.d <= max + 1; })); if (!p.length) p = fit.sort(function (a, b) { return st.seen.indexOf(a.id) - st.seen.indexOf(b.id); }).slice(0, 6);
  var q = pick(st, p), at = st.seen.indexOf(q.id); if (at >= 0) st.seen.splice(at, 1); st.seen.push(q.id); return q;
}
function ask(st, from, cell, run) {
  var topic = run ? run.topic : from === "stone" || from === "gate" ? lev(st).topic : null; if (st.cur === 10 && from !== "quiz") topic = rnd(st) < 0.5 ? null : topic; if (st.cur === 99 && !run) topic = null;
  var q = pickQuestion(st, topic), o = [2, 3, 4]; for (var i = 2; i > 0; i--) { var j = Math.floor(rnd(st) * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
  st.q = { from: from, cell: cell, t: q.t, i: q.i, o: o, run: run || null, out: -1 }; st.page = "question";
}
var PRIZES = { stone: [["torch", 3], ["berries", 4], ["coal", 3], ["planks", 6], ["oats", 3], ["thistle", 1], ["wool", 1]], chest: [["ironbar", 2], ["torch", 6], ["castle", 12], ["bannock", 3], ["glass", 6], ["tartan", 4], ["coal", 6], ["planks", 12]], pipes: [["berries", 3], ["thistle", 2], ["stick", 6], ["heather", 3], ["nut", 4]] };
function prize(st, from) { var p = pick(st, PRIZES[from] || PRIZES.pipes); give(st, p[0], p[1]); return plural(p[0], p[1]); }
function answer(st, c) {
  var q = st.q, item = TK_TRIVIA[q.t].list[q.i], right = q.o[c] === 2, t = "", w = world(st), wasLeft = w && w.id && w.id !== 99 ? goalsLeft(st).length : 0;
  count(st, "asked"); q.right = right;
  if (right) {
    count(st, "right"); st.xp += 5 + item[0] * 5; t = pick(st, ["Right!", "That is right!", "Yes!", "Well done!", "Spot on!"]) + " " + item[2] + ". " + item[5];
    if (q.from === "stone") { put(w, q.cell % W, Math.floor(q.cell / W / W), Math.floor(q.cell / W) % W, B.donestone); count(st, "stone"); t += free(st) || w.id === 0 ? " The stone falls asleep, smiling." : " The stone falls asleep and leaves you " + prize(st, "stone") + "."; }
    if (q.from === "chest") { put(w, q.cell % W, Math.floor(q.cell / W / W), Math.floor(q.cell / W) % W, B.emptychest); count(st, "chest"); t += " The chest springs open! Inside: " + prize(st, "chest") + " and " + prize(st, "chest") + "."; }
    if (q.from === "pipes" || q.from === "piper") t += " Hamish gives you " + prize(st, "pipes") + ".";
  } else t = "Not quite. The answer is: " + item[2] + ". " + item[5] + (q.from === "stone" || q.from === "chest" ? " You can try again with a new question." : "");
  if (q.run) { q.run.done++; if (right) q.run.right++; t += " " + (q.run.done < q.run.ask ? q.run.right + " right so far, " + (q.run.ask - q.run.done) + " to go." : ""); }
  t += checkBadges(st);
  if (w && wasLeft && st.cur !== null && !q.run) { var left = goalsLeft(st).length; if (left < wasLeft) { st.xp += 15; t += left ? " Goal done! " + left + (left === 1 ? " goal" : " goals") + " to go." : " All goals are done! Now go to the castle gate."; } }
  var tu = tutCheck(st); if (tu) t += " " + tu;
  st.note = t; st.page = "answer";
}
// ---- After the last question at a gate, or in the quiz hall
function finishRun(st) {
  var r = st.q.run, w = world(st); st.run = null;
  if (st.q.from === "quiz") { count(st, "quizzes"); st.page = "quizend"; st.run = r; return; }
  st.run = r;
  if (r.right >= r.need) {
    if (r.right === r.ask && st.cur > 0) badge(st, "perfect");
    if (st.cur === 0) { count(st, "gate"); badge(st, "tutorial"); endTutorial(st); st.page = "tutend"; return; }
    w.passed = true; st.xp += 60 + st.cur * 10; if (st.cur === 1) st.dog = true; if (st.cur === 10) st.done = true; st.best = Math.max(st.best, Math.min(10, st.cur + 1)); st.level = Math.min(10, st.cur + 1); checkBadges(st); st.page = "levelend";
  } else st.page = "gatefail";
}

// ---- Crafting
function nearBlock(w, b) { for (var y = w.y - 2; y <= w.y + 3; y++) for (var z = w.z - 4; z <= w.z + 4; z++) for (var x = w.x - 4; x <= w.x + 4; x++) if (K.inside(x, y, z) && get(w, x, y, z) === b) return true; return false; }
function canMake(st, r) { var miss = []; for (var k in r.need) if (has(st, k) < r.need[k]) miss.push(plural(k, r.need[k] - has(st, k))); var place = r.at && !nearBlock(world(st), B[r.at]) ? r.at : ""; return { ok: !miss.length && !place, miss: miss, place: place }; }
function needText(r) { return listOf(Object.keys(r.need).map(function (k) { return plural(k, r.need[k]); })) + (r.at ? ", next to a " + K.ITEMS[r.at] : ""); }
function craft(st, r) {
  var c = canMake(st, r); if (!c.ok) { st.note = "You cannot make that yet. " + (c.miss.length ? "You still need " + listOf(c.miss) + ". " : "") + (c.place ? "Stand near a " + K.ITEMS[c.place] + ". " : ""); return false; }
  var wasLeft = goalsLeft(st).length; for (var k in r.need) take(st, k, r.need[k]); give(st, r.id, r.n); count(st, "make:" + r.id, r.n); st.xp += 3; if (K.PLACE[r.id] && (r.id === "bench" || r.id === "hearth" || r.id === "bed" || r.id === "bell")) st.hand = r.id;
  st.note = "You made " + (r.n === 1 ? an(K.ITEMS[r.id]).replace(/^a Crown/, "the Crown") : plural(r.id, r.n)) + ". " + (K.TOOLS.indexOf(r.id) < 0 ? "You have " + has(st, r.id) + " now. " : r.id === "crown" ? "It glows in your hands. " : "It is used by itself whenever you need it. ") + (r.id === "bench" ? "Press Escape, and put it down with P. " : "");
  var left = goalsLeft(st).length; if (st.cur && left < wasLeft) { st.xp += 15; st.note += left ? "Goal done! " + left + " to go. " : "All goals are done! Now go to the castle gate. "; }
  st.note += checkBadges(st).trim(); tutCheck(st); var tu = tutText(st); if (st.cur === 0 && tu) st.note += " " + tu;
  return true;
}
function stamp(st, p) {
  var w = world(st), f = DIRS[w.f], r = DIRS[(w.f + 1) % 4], n = 0;
  p.make().forEach(function (c) { var x = w.x + r[0] * c[0] + f[0] * (c[2] + 2), z = w.z + r[1] * c[0] + f[1] * (c[2] + 2), y = w.y + c[1]; if (K.inside(x, y, z) && y < H - 1 && y > 0 && !(x === w.x && z === w.z)) { put(w, x, y, z, B[c[3]]); n++; } });
  w.ents = w.ents.filter(function (e) { return open(w, e.x, e.y, e.z); }); count(st, "placed", n); st.note = "Done! " + p.name + " now stands two steps in front of you.";
}

// ---- Pages
// text is a string, or a list of [who, words]: who is "narrator", "hamish" or "keeper" (the Gatekeeper).
function page(title, text, choices, extra) {
  if (typeof text !== "string") { var said = text.map(function (t) { return [t[0], t[1].replace(/  +/g, " ").trim()]; }).filter(function (t) { return t[1]; }); extra = extra || {}; extra.said = said; text = said.map(function (t) { return t[1]; }).join(" "); }
  var p = { title: title, text: text.replace(/  +/g, " ").trim(), choices: choices }; for (var k in extra || {}) p[k] = extra[k]; return p; }
function view(st) {
  var go = function (p, fn) { return function () { if (fn) fn(); st.page = p; return view(st); }; }, ch = function (label, fn) { return { label: label, go: fn }; };
  var w = st.cur !== null ? st.worlds[st.cur] : null, toWorld = ch("Back to the world", go("world")), L = st.cur !== null ? lev(st) : null, run = function (fn) { return function () { fn(); return view(st); }; };
  switch (st.page) {
  case "name": return page("Welcome to Scottish Mines", "Welcome to Scottish Mines, a block-building adventure in a Scottish castle! Dig, gather, craft and build. Meet shaggy cows, a ghost piper and a shy loch monster, and answer questions to open the castle gates. What is your name, builder?", [], { input: { label: "Your name", go: function (v) { st.name = v.trim().slice(0, 30); st.page = "mode"; return view(st); } }, sound: "pipes" });
  case "mode": return page("How do you want to play?", "Hello, " + st.name + "! How do you want to play? You can change this later. The game waits for you: time only passes when you do something.", [
    ch("Peaceful: no hunger, and bogles never pinch", go("quizlevel", function () { st.mode = "peaceful"; })), ch("Adventure: you get hungry, and bogles come at night", go("quizlevel", function () { st.mode = "adventure"; })), ch("Brave: more bogles, and you get hungry faster", go("quizlevel", function () { st.mode = "brave"; }))]);
  case "quizlevel": return page("How hard should the questions be?", "How hard should the questions be?", [ch("Easy: good for children and beginners", go("tutask", function () { st.quiz = 1; })), ch("Medium", go("tutask", function () { st.quiz = 2; })), ch("Hard: for real quiz lovers", go("tutask", function () { st.quiz = 3; }))]);
  case "tutask": return page("Tutorial", "Would you like to learn how to play first? The tutorial takes about five minutes. You learn by doing, one small lesson at a time.", [ch("Yes, start the tutorial", run(function () { startTutorial(st); })), ch("No, go straight to the castle", go("intro"))]);
  case "hub": return page("Scottish Mines", st.name + ", " + rankOf(st.xp) + ". Experience: " + st.xp + ". " + (st.done ? "You are the keeper of the castle. " : "You have reached level " + st.best + " of 10, " + K.LEVELS[st.best].name + ". ") + "What would you like to do?", [
    ch("Play level " + st.level + ", " + K.LEVELS[st.level].name, go("intro")), ch("Tutorial: learn how to play", run(function () { startTutorial(st); })), ch("Choose a level", go("levels")), ch("Free Build: every block is free", run(function () { openWorld(st, 99); st.page = "world"; if (!K.PLACE[st.hand]) st.hand = "castle"; })),
    ch("Quiz Hall: just the questions", go("quizhall")), ch("My records and badges", go("records")), ch("Read the guide: all keys and tips", go("guide")), ch("Game options", go("options")), { label: "Sign in and save my progress", app: "account" }], { sound: "chime" });
  case "levels": return page("Choose a level", "Choose a level. You have opened " + st.best + " of 10. A level stays the way you left it.", K.LEVELS.slice(1, st.best + 1).map(function (l) { return ch(l.name + (st.worlds[l.id] && st.worlds[l.id].passed ? ", gate open" : ""), go("intro", function () { st.level = l.id; })); }).concat(ch("Back", go("hub"))), { back: go("hub") });
  case "intro": { var l = K.LEVELS[st.level]; if (!st.worlds[l.id]) openWorld(st, l.id); st.cur = l.id; var again = st.worlds[l.id].t > 0; return page("Level " + l.id + ": " + l.name, (again ? "" : l.story + " ") + "Your goals: " + l.goals.map(function (g) { return goalLine(st, g); }).join(" ") + " Then answer the Gatekeeper's questions at the gate.", [ch(again ? "Go on" : "Begin", go("world"))].concat(again ? [ch("Start this level again, with a new land", go("intro", function () { openWorld(st, l.id, true); }))] : []).concat(ch("Back to the main menu", go("hub"))), { back: go("hub"), sound: "pipes" }); }
  case "world": if (!w) { st.page = "hub"; return view(st); } return page(L.id && L.id !== 99 ? "Level " + L.id + ": " + L.name : L.name, (L.id === 0 ? tutText(st) : L.id === 99 ? "Free Build. Press K for the builder's book, V to fly, and E to choose a block." : "You are in " + regionOf(w, w.x, w.z) + ". " + timeText(w)) + " " + ahead(w), [], { world: true, back: go("menu") });
  case "menu": return page("Game menu", "The game is paused. " + hud(st), [toWorld].concat(L.id === 0 ? [ch("Skip this lesson", go("world", function () { st.tut.i = Math.min(TUT.length - 1, st.tut.i + 1); st.tut.base = 0; })), ch("Leave the tutorial", go("hub", function () { endTutorial(st); }))] : [ch(L.id === 99 ? "Builder's book" : "My goals", go(L.id === 99 ? "builder" : "goals")), ch("Read the guide: all keys and tips", go("guide")), ch("Game options", go("options"))], [{ label: "Save my progress now", app: "save" }], L.id === 0 ? [] : [ch("I am stuck: take me back to the start", go("world", unstick)), ch("Main menu", go("hub"))]), { back: go("world") });
  case "goals": return page("My goals", L.id === 0 ? tutText(st) : L.id === 99 ? "Free Build has no goals. Build anything you like!" : L.goals.map(function (g) { return goalLine(st, g) + (goalDone(st, g) ? "" : " " + g.tip); }).join("\n") + "\nThen go to the castle gate in the north.", [toWorld], { back: go("world") });
  case "pack": { var ids = free(st) ? Object.keys(K.PLACE) : Object.keys(st.inv); return page("My pack", free(st) ? "Every block is free here. Choose one to hold." : ids.length ? "You carry: " + listOf(ids.map(function (k) { return plural(k, st.inv[k]); })) + ". Choose something to hold." : "Your pack is empty. Dig something with X!", ids.filter(function (k) { return K.PLACE[k] || K.FOOD[k]; }).map(function (k) { return ch("Hold " + (free(st) ? K.ITEMS[k] : plural(k, st.inv[k])) + (st.hand === k ? ", in your hand now" : ""), go("world", function () { st.hand = k; count(st, "hold"); })); }).concat(toWorld), { back: go("world"), sound: "page" }); }
  case "craft": { if (free(st)) return page("Craft", "In Free Build you do not need to craft. Every block is free: press E.", [toWorld], { back: go("world") });
    var can = K.RECIPES.filter(function (r) { return canMake(st, r).ok; }), note = st.note; st.note = ""; return page("Craft", (note ? note + " " : "") + (can.length ? "You can make " + can.length + (can.length === 1 ? " thing" : " things") + " now." : "You cannot make anything right now."), can.map(function (r) { return ch(cap(r.n > 1 ? plural(r.id, r.n) : K.ITEMS[r.id]) + ", from " + needText(r), function () { craft(st, r); var p = view(st); p.sound = "craft"; return p; }); }).concat(ch("Recipe book: everything I can learn to make", go("recipes")), toWorld), { back: go("world"), sound: "page" }); }
  case "recipes": return page("Recipe book", "Choose a recipe to hear what you still need.", K.RECIPES.map(function (r) { return ch(cap(K.ITEMS[r.id]) + (canMake(st, r).ok ? ", you can make this now" : ""), function () { var c = canMake(st, r); if (c.ok) craft(st, r); else st.note = cap(K.ITEMS[r.id]) + (r.n > 1 ? " (makes " + r.n + ")" : "") + " takes " + needText(r) + "." + (c.miss.length ? " You still need " + listOf(c.miss) + "." : "") + (c.place ? " You are not near a " + K.ITEMS[c.place] + "." : ""); st.page = "craft"; return view(st); }); }).concat(ch("Back", go("craft"))), { back: go("craft") });
  case "find": { var f = finder(st, w), prio = { gate: 0, qstone: 1, chest: 2, "*piper": 3 }, need = L.goals.length ? goalsLeft(st).map(function (g) { return g.k.replace("get:", ""); }) : [], ks = Object.keys(f).filter(function (k) { return k !== "leaves" && k !== "castle"; });
    var score = function (k) { return (st.cur === 0 && k === "log" && st.tut && st.tut.i < 8 ? -500 : 0) + (need.indexOf(k) >= 0 || (k === "qstone" && need.indexOf("stone") >= 0) || (k === "*sheep" && need.indexOf("wool") >= 0) || (k === "*cow" && need.indexOf("milk") >= 0) || (k === "*bogle" && need.indexOf("shoo") >= 0) || (k === "*nessa" && need.indexOf("feed") >= 0) || (k === "bush" && need.indexOf("feed") >= 0) || (k === "ladder" && need.indexOf("high") >= 0) ? -300 : 0) + (k in prio ? -100 + prio[k] : 0) + f[k].n; };
    if (L.goals.length && !need.length && f.gate) f.gate.n -= 1000;
    ks.sort(function (a, b) { return score(a) - score(b); });
    return page("Finder", "What do you want to find? The things you need most come first. Choose one, then press J to walk there.", ks.map(function (k) { var o = f[k]; return ch(cap(thingName(k)) + ", " + rel(w, o.x, o.y, o.z) + (o.far ? ", no way there yet" : ""), go("world", function () { w.target = { k: k, x: o.x, y: o.y, z: o.z }; w.last = k; st.greet = cap(thingName(k)) + " is your target: " + rel(w, o.x, o.y, o.z) + ". Press J to walk there."; })); }).concat(toWorld), { back: go("world"), sound: "page" }); }
  case "builder": { var bn = st.note; st.note = ""; return page("Builder's book", (bn ? bn + " " : "") + "Choose a building. It is built two steps in front of you, the way you face.", K.PLANS.map(function (p) { return ch(p.name, function () { stamp(st, p); var v = view(st); v.sound = "craft"; return v; }); }).concat(toWorld), { back: go("world") }); }
  case "piper": { var gp = L.id && L.id !== 99 ? goalsLeft(st)[0] : null; return page("Hamish the ghost piper", [["narrator", "Hamish lowers his pipes and bows."], ["hamish", (gp ? "Aye, " + st.name + ". Your next job: " + gp.text.charAt(0).toLowerCase() + gp.text.slice(1) + ". " + gp.tip : L.id === 99 ? "Bonnie building, " + st.name + "!" : "You have done it all, " + st.name + ". Off to the gate with you!") + " Would you like a question? A right answer earns a gift."]], [ch("Yes, ask me a question", run(function () { ask(st, "piper"); })), ch("Play me a tune", function () { var p = page("Hamish the ghost piper", "Hamish plays a tune of his own. The hills seem to lean in and listen.", [toWorld], { back: go("world"), sound: "tune" }); return p; }), toWorld], { back: go("world"), sound: "piper" }); }
  case "question": { var q = st.q, it = TK_TRIVIA[q.t].list[q.i], who = { stone: "The question stone asks", chest: "The lock on the chest whispers", pipes: "Hamish asks", piper: "Hamish asks", gate: "The Gatekeeper asks", quiz: "Question" }[q.from];
    var cs = q.o.map(function (k, i) { return ch(i === q.out ? it[k] + " (this is not it)" : it[k], run(function () { answer(st, i); })); });
    if (q.out < 0 && has(st, "thistle") && q.from !== "quiz") cs.push(ch("Use a thistle for a clue. You have " + has(st, "thistle"), run(function () { take(st, "thistle", 1); var wrong = [0, 1, 2].filter(function (i) { return q.o[i] !== 2; }); q.out = pick(st, wrong); })));
    if (!q.run) cs.push(ch("Leave it for now", go("world"))); else if (q.from === "quiz") cs.push(ch("Stop the quiz", go("quizhall"))); else cs.push(ch("Step away from the gate", go("world")));
    return page(q.run ? "Question " + (q.run.done + 1) + " of " + q.run.ask : "A question", [["narrator", who + (q.run ? ", number " + (q.run.done + 1) + " of " + q.run.ask : "") + ":"], [q.from === "gate" ? "keeper" : q.from === "pipes" || q.from === "piper" ? "hamish" : "narrator", it[1] + " " + q.o.map(function (k, i) { return i === q.out ? "" : (i + 1) + ": " + it[k] + "."; }).join(" ")], ["narrator", q.out >= 0 ? "The thistle says: it is not " + it[q.o[q.out]] + "." : ""]], cs, { sound: "harp", back: go(q.from === "quiz" ? "quizhall" : "world") }); }
  case "answer": { var a = st.q, more = a.run && a.run.done < a.run.ask, last = a.run && !more, retry = !a.right && (a.from === "stone" || a.from === "chest");
    return page(a.right ? "Right!" : "Not quite", st.note, more ? [ch("Next question", run(function () { ask(st, a.from, null, a.run); }))] : last ? [ch("Hear how you did", run(function () { finishRun(st); }))] : (retry ? [ch("Try a new question", run(function () { ask(st, a.from, a.cell); }))] : []).concat(toWorld), { sound: a.right ? "right" : "wrong", back: more || last ? null : go("world") }); }
  case "gate": { if (L.id === 0) return page("The castle gate", [["narrator", "This is a castle gate. A little door in it opens, and a pair of friendly eyes looks out."], ["keeper", "I am the Gatekeeper. In the real castle I ask " + K.LEVELS[1].ask + " questions, and " + K.LEVELS[1].need + " right answers open the gate. Here I ask just one. Ready?"]], [ch("Yes, ask me", run(function () { ask(st, "gate", null, { ask: 1, need: 1, right: 0, done: 0, topic: "castles" }); })), toWorld], { back: go("world"), sound: "knock" });
    if (w.passed) return page("The open gate", "This gate is open.", [ch(st.cur < 10 ? "Go on to level " + (st.cur + 1) + ", " + K.LEVELS[st.cur + 1].name : "Go to the main menu", go(st.cur < 10 ? "intro" : "hub", function () { st.level = Math.min(10, st.cur + 1); })), toWorld], { back: go("world"), sound: "gate" });
    var left = goalsLeft(st); if (left.length) return page("The castle gate", [["narrator", "The Gatekeeper opens a little door in the gate."], ["keeper", "Not yet, builder. First: " + left.map(function (g) { return goalLine(st, g); }).join(" ")]], [toWorld], { back: go("world"), sound: "knock" });
    var nd = st.mode === "peaceful" ? L.need - 1 : L.need; return page("The castle gate", [["narrator", "The Gatekeeper opens a little door in the gate."], ["keeper", "You have done fine work, builder. Now answer " + L.ask + " questions about " + TK_TRIVIA[L.topic].name.toLowerCase().replace("scot", "Scot") + (L.id === 10 ? " and everything you have learned" : "") + ". Get " + nd + " right, and the gate is yours."]], [ch("I am ready", run(function () { ask(st, "gate", null, { ask: L.ask, need: nd, right: 0, done: 0, topic: L.topic }); })), toWorld], { back: go("world"), sound: "knock" }); }
  case "gatefail": return page("Almost!", [["narrator", "You had " + st.run.right + " of " + st.run.ask + " right, and you need " + st.run.need + "."], ["keeper", "Never mind, builder. Now you know more than before. Try again whenever you like."]], [ch("Try again now", run(function () { ask(st, "gate", null, { ask: st.run.ask, need: st.run.need, right: 0, done: 0, topic: L.topic }); })), toWorld], { back: go("world"), sound: "wrong" });
  case "levelend": return page("The gate opens!", "You had " + st.run.right + " of " + st.run.ask + " right. The gate opens! " + L.end + " You are now " + rankOf(st.xp) + ", with " + st.xp + " experience.", (st.cur < 10 ? [ch("Go on to level " + (st.cur + 1) + ", " + K.LEVELS[st.cur + 1].name, go("intro"))] : [ch("Build your own castle in Free Build", run(function () { openWorld(st, 99); st.page = "world"; if (!K.PLACE[st.hand]) st.hand = "castle"; }))]).concat(ch("Stay here a while", go("world")), ch("Main menu", go("hub"))), { back: go("hub"), sound: st.cur < 10 ? "gate" : "cheer" });
  case "tutend": return page("You know it all!", "The practice gate opens. Well done, " + st.name + "! You can walk, find, dig, craft, build and answer. You earned the badge Quick Learner. If you ever forget a key, press F1, or T for a hint.", [ch("Go to level " + st.level + ", " + K.LEVELS[st.level].name, go("intro")), ch("Main menu", go("hub"))], { back: go("hub"), sound: "fanfare" });
  case "quizhall": { var start = function (t) { return run(function () { st.cur = null; ask(st, "quiz", null, { ask: 10, need: 7, right: 0, done: 0, topic: t }); }); }; return page("Quiz Hall", "Ten questions, with a fact to remember after each one. Choose a subject.", [ch("A mix of everything", start(null))].concat(Object.keys(TK_TRIVIA).map(function (t) { return ch(TK_TRIVIA[t].name, start(t)); }), ch("Back", go("hub"))), { back: go("hub") }); }
  case "quizend": return page("Quiz finished", "You had " + st.run.right + " of " + st.run.ask + " right. " + (st.run.right === st.run.ask ? "Perfect! The whole hall stamps its feet." : st.run.right >= 7 ? "Very well done!" : st.run.right >= 4 ? "Good work. Every fact you heard is yours now." : "That was a hard one. You will know more next time."), [ch("Another quiz", go("quizhall")), ch("Main menu", go("hub"))], { back: go("hub"), sound: st.run.right >= 7 ? "cheer" : "chime" });
  case "records": return page("My records", journal(st), [ch("Back", go("hub"))], { back: go("hub") });
  case "guide": return page("The guide", GUIDE, [ch("Back", go(w ? "menu" : "hub"))], { back: go(w ? "menu" : "hub") });
  case "options": { var bk = go(w ? "menu" : "hub"), md = ["peaceful", "adventure", "brave"], ql = ["", "easy", "medium", "hard"]; return page("Game options", "You play in " + st.mode + " mode, with " + ql[st.quiz] + " questions.", [
    ch("Mode: " + st.mode + ". Change it", run(function () { st.mode = md[(md.indexOf(st.mode) + 1) % 3]; })), ch("Questions: " + ql[st.quiz] + ". Change it", run(function () { st.quiz = st.quiz % 3 + 1; })), ch("What is said while walking: " + (st.brief ? "short" : "full") + ". Change it", run(function () { st.brief = !st.brief; })), ch("Voice cues, help that comes by itself: " + CUEWORD[st.cues] + ". Change it", run(function () { nextCues(st); })), ch("Extra questions from Hamish during play: " + (st.pop ? "on" : "off") + ". Change it", run(function () { st.pop = !st.pop; })), ch("Back", bk)], { back: bk }); }
  }
  st.page = "hub"; return view(st);
  function unstick() { var s = land(w).start; w.x = s.x; w.z = s.z; w.y = s.y; w.f = 0; w.look = 0; w.fly = false; while (!open(w, w.x, w.y, w.z) && w.y < H - 2) w.y++; }
}
function nextCues(st) { st.cues = (st.cues + 1) % 3; return CUEWORD[st.cues]; }
function journal(st) {
  var n = st.n, s = function (k) { return n[k] || 0; };
  return st.name + ", " + rankOf(st.xp) + ", with " + st.xp + " experience.\n" + (st.done ? "You finished all ten levels." : "Levels opened: " + st.best + " of 10.") + "\nQuestions answered right: " + s("right") + " of " + s("asked") + ".\nQuestion stones: " + s("stone") + ". Treasure chests: " + s("chest") + ".\nBlocks dug: " + s("dug") + ". Blocks put down: " + s("placed") + ".\nSteps walked: " + s("step") + ". Bogles shooed: " + s("shoo") + ".\n\nBadges, " + st.badges.length + " of " + Object.keys(K.BADGES).length + ":\n" +
    Object.keys(K.BADGES).map(function (b) { return K.BADGES[b][0] + ": " + (st.badges.indexOf(b) >= 0 ? "yours!" : K.BADGES[b][1] + "."); }).join("\n");
}
var GUIDE = [
  "Scottish Mines is a world made of blocks. You dig blocks, carry them, craft new things from them and build. There are ten castle levels. In each one you finish a few goals, and then you answer the Gatekeeper's questions to open the gate to the next level.",
  "Nothing hurries you. Time only passes when you do something.",
  "Walking\nUp arrow or W: one step forward. Down arrow or S: one step back.\nLeft and Right arrow: turn. A and D: step sideways without turning.\nYou climb up one block by yourself. Space: climb up a ladder, or fly up. Z: climb down.",
  "Looking\nL: what is ahead, left, right, behind and under you.\nR: what is near, and where it is.\nI: where you are, and the time of day.\nPage Up and Page Down: look up or down. Home: look straight ahead.",
  "Finding\nN: the Finder. Choose what you want to find.\nJ: walk there by yourself. Press J again for the next one of the same kind.\nB: hear where it is. The ping comes from its side, and it gets louder when you are close.",
  "Doing\nX: dig what is in front of you, or shoo a bogle.\nP: put down what you hold.\nEnter: use what is in front of you: open a door or a chest, shear a sheep, milk a cow, ask a question stone, sleep in a bed, talk to Hamish.\nF: eat something.\nQ: hear Hamish's question, when you hear his pipes.",
  "Your things\nE: your pack. C: craft. Comma and period: choose what you hold. Numbers 1 to 9: hold that thing.\nH: health, food and what you hold.\nG: your goals. T: a hint for the next goal, or the lesson again in the tutorial.",
  "Voice cues\nThe voice helps you by itself while you play. It says which key works on the thing in front of you, if you are getting closer to your target, how far your goals are, and when you have everything to make something. It also warns you about low health, the evening, and a bogle at your side. A soft double note comes before each cue.\nO: what can I do here? This works at any time.\nIn Settings, or in the game options, choose some cues, all cues, or none.",
  "Building\nLook straight ahead and press P twice to build a wall two blocks high.\nPress Page Down once and then P to fill a hole or put a block in water. That is how you build a bridge.\nPress Page Down twice and then P to build a pillar under your own feet. Dig it away with X to come down again.",
  "Tools\nTools work by themselves once you have them. A wooden pick digs stone. A stone pick digs iron. An iron pick digs gold and crystals. An axe gives two logs instead of one. A sword shoos bogles faster.",
  "Bogles\nBogles come out at night and in dark places. They only pinch. They stay away from torches. Tap them with X, sleep in a bed, or choose Peaceful in the game options.",
  "Questions\nThere are 360 questions in 24 subjects: castles, clans, food, music, history, nature, legends, inventions, places, rocks, the sea, mines, weather, space, animals, the human body, plants, birds, words, numbers, countries, sports, life in a castle and everyday science. A wrong answer costs nothing: you hear the right one and try another question. A thistle in your pack can take away one wrong answer.",
  "Free Build\nEvery block is free. V: fly. Space goes up and Z goes down. K: the builder's book, which builds a whole tower, cottage, bridge or castle for you.",
  "Everywhere\nControl and S: save your progress. Your game also saves by itself.\nEscape: go back, or the game menu. F1: help. F2: voice on or off. F3: sounds on or off. F5: hear the last message again. On most pages, the numbers choose, and R reads the page again."
].join("\n\n");
var HELP_TEXT = "Scottish Mines, version " + K.VERSION + ".\nA block-building adventure in a Scottish castle, for blind and sighted players.\n\n" + GUIDE + "\n\nScottish Mines is an original game. It is not made by, or connected with, the makers of any other block game.\nCopyright (C) 2026 Carol and Josh (jhdrummer3). Free software: GNU Affero General Public License, version 3 or later.\n\nSign in and save progress: make a profile with your name, and a password if you like. Your game then saves by itself, and Control and S saves at any time. Each person at this computer or phone has their own game. Nothing is sent anywhere.\n\nThe voices are natural Piper voices that work without the internet. The storyteller is Alba, from the University of Edinburgh (Creative Commons Attribution 4.0). Hamish and the Gatekeeper use the Northern English Male voice, from OpenSLR 83 (Creative Commons Attribution-ShareAlike 4.0).";
// The world page, after a page closes: something to say first.
function greeting(st) { var g = st.greet || ""; delete st.greet; return g; }
return { VERSION: K.VERSION, APP_NAME: K.APP_NAME, HELP_TEXT: HELP_TEXT, GUIDE: GUIDE, TUT: TUT, newState: newState, fixState: fixState, view: view, worldKey: worldKey, journal: journal, rankOf: rankOf, hud: hud, greeting: greeting, tutText: tutText, nextCues: nextCues, CUEWORD: CUEWORD, checkBadges: checkBadges,
  world: world, land: land, get: get, put: put, facing: facing, finder: finder, flood: flood, goalsLeft: goalsLeft, goalDone: goalDone, openWorld: openWorld, has: has, isNight: isNight, holdables: holdables, litNear: litNear, DIRS: DIRS, COMPASS: COMPASS, DAY: DAY, DUSK: DUSK, tier: tier };
})();
