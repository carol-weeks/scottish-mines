// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for Scottish Mines: node tests/test_keep.js [number of whole games]
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), www = path.join(__dirname, "..", "www");
const { TK, TKW, TK_TRIVIA, TKS, SK } = (0, eval)(["sounds.js", "trivia.js", "world.js", "keep.js", "scene.js"].map(f => fs.readFileSync(path.join(www, f), "utf8")).join("\n;\n") + "\n;({ TK, TKW, TK_TRIVIA, TKS, SK })");
const makeRobot = require("./robot.js"), B = TKW.B;
// ---- Questions
let n = 0; const seen = new Set();
for (const t in TK_TRIVIA) for (const q of TK_TRIVIA[t].list) { n++; assert(q.length === 6 && [1, 2, 3].includes(q[0]) && new Set(q.slice(2, 5)).size === 3 && q[1].endsWith("?") && q[5].length > 10, q[1]); assert(!seen.has(q[1]), "twice: " + q[1]); seen.add(q[1]); }
assert(n === 360 && TK.GUIDE.includes("There are " + n + " questions in " + Object.keys(TK_TRIVIA).length + " subjects"), "the guide tells the right number, " + n);
// ---- Recipes, sounds, and names
for (const r of TKW.RECIPES) { assert(TKW.ITEMS[r.id], r.id); for (const k in r.need) assert(TKW.ITEMS[k], k); }
const src = fs.readFileSync(path.join(www, "keep.js"), "utf8") + fs.readFileSync(path.join(www, "world.js"), "utf8");
for (const m of src.matchAll(/sound: "(\w+)"/g)) assert(SK.SOUND_NAMES.includes(m[1]), "no sound " + m[1]);
for (const k of SK.SOUND_NAMES) { const b = SK.makeSound(k); let peak = 0; for (const v of b.l) peak = Math.max(peak, Math.abs(v)); for (const v of b.r) peak = Math.max(peak, Math.abs(v)); assert(peak > 0.03 && peak <= 1, "sound " + k + " peak " + peak); }
{ const v = new DataView(SK.wavBytes(SK.makeSound("click")).buffer); assert(v.getUint16(22, true) === 2 && v.getUint32(24, true) === 48000 && v.getUint16(34, true) === 24, "24-bit, 48 kHz, stereo"); }
function begin(seed, mode, quiz) { const st = TK.newState(seed); let p = TK.view(st); p = p.input.go("Robin"); p.choices[mode].go(); TK.view(st).choices[quiz].go(); return st; }
// ---- Whole games: the tutorial and all ten levels, in every mode
let cued = 0, pressed = 0; const cueSaid = {}, cueKinds = new Set();
const GAMES = parseInt(process.argv[2] || "4", 10), played = new Set(); let total = 0;
for (let i = 0; i < GAMES; i++) {
  let st = begin(1000 + i * 77, i % 3, (i >> 1) % 3), r = makeRobot(TK, TKW, TK_TRIVIA, st, { key: k => { const o = TK.worldKey(st, k); const at = o.msgs.findIndex(m => m.sound === "cue"); pressed++; if (at >= 0) { cued++; o.msgs.slice(at).forEach(m => { const t = m.text.replace(/\d+/g, "#"); cueSaid[t] = (cueSaid[t] || 0) + 1; cueKinds.add(t); }); assert(o.msgs.length - at <= 3, "not too many cues"); } o.msgs.forEach(m => { if (m.sound) { played.add(m.sound); assert(SK.SOUND_NAMES.includes(m.sound), "no sound " + m.sound); } assert(Math.abs(m.pan) <= 1 && !/undefined|NaN|  /.test(m.text), m.text); }); assert(st.health > 0); return o; } });
  try {
    r.choose(/Yes, start/); r.tutorial(); r.choose(/Go to level 1/);
    for (let l = 1; l <= 10; l++) {
      r.level(l); const ops = TKS.scene(st, 640, 400, null, {}); assert(ops.length > 20, "a picture");
      if (l < 10) r.choose(/^Go on to level/);
      // Save and load: the same world comes back.
      if (l === 3) { const s2 = TK.fixState(JSON.parse(JSON.stringify(st))), a = TK.land(st.worlds[3]).cells, b = TK.land(s2.worlds[3]).cells; assert(a.every((v, j) => v === b[j]), "the saved world is the same"); }
    }
    assert(st.done && st.badges.includes("keeper") && st.badges.includes("bell") && st.badges.includes("nessa"), "keeper"); assert(/cheer/.test(TK.view(st).sound));
  } catch (e) { console.log("game " + i + " (" + st.mode + "): " + e.message); process.exitCode = 1; continue; }
  total += r.count(); console.log("game " + i + ", " + st.mode + ": won with " + r.count() + " keys, " + st.badges.length + " badges, " + st.xp + " experience, fainted " + (st.n.faint || 0) + " times, save file " + JSON.stringify(st).length + " bytes");
}
// ---- A wrong answer costs nothing, a gate can be failed and tried again
{ const st = begin(9, 1, 0), r = makeRobot(TK, TKW, TK_TRIVIA, st, {}); r.choose(/No, go/); r.choose(/Begin/); r.key("forward"); r.goTo("qstone"); r.key("use"); r.answer(false); assert(/Not quite/.test(st.note)); r.choose(/Try a new/); r.answer(true); assert(st.n.stone === 1);
  TK.world(st).n = { "get:log": 9, "make:bench": 1, "make:pick1": 1, stone: 3 }; r.goTo("gate"); r.key("use"); r.choose(/ready/); for (let i = 0; i < 5; i++) { r.answer(i < 2); r.choose(/Next|Hear/); } assert(st.page === "gatefail"); r.choose(/not now|Back to/); assert(st.page === "world"); }
// ---- Free Build: every plan, flying, and every page
{ const st = begin(5, 1, 1), r = makeRobot(TK, TKW, TK_TRIVIA, st, {}); r.choose(/No, go/); r.choose(/main menu/); r.choose(/Free Build/); r.key("fly"); for (let i = 0; i < 4; i++) r.key("jump"); r.key("place"); r.key("fly"); r.key("builder");
  for (let i = 0; i < TKW.PLANS.length; i++) { TK.view(st).choices[i].go(); st.page = "world"; r.key("right"); TKS.scene(st, 640, 400, null, { edges: true }); r.key("builder"); }
  for (const p of ["hub", "levels", "records", "guide", "options", "menu", "goals", "pack", "craft", "find", "quizhall", "piper"]) { st.page = p; const v = TK.view(st); assert(v.text && v.choices.length && !/undefined|NaN/.test(v.text + v.choices.map(c => c.label)), p); }
  st.page = "quizhall"; r.choose(/A mix/); for (let i = 0; i < 10; i++) { r.answer(true); r.choose(/Next|Hear/); } assert(st.page === "quizend"); }
// ---- Placing under your feet, bogles and light
{ const st = begin(6, 2, 0), r = makeRobot(TK, TKW, TK_TRIVIA, st, {}); r.choose(/No, go/); r.choose(/Begin/); const w = TK.world(st); st.inv = { dirt: 3, torch: 2 }; st.hand = "dirt"; const y = w.y; r.key("lookdown"); r.key("lookdown"); r.key("place"); assert(w.y === y + 1); r.key("dig"); assert(w.y === y); r.key("looklevel"); st.hand = "torch"; r.key("place"); assert(TK.litNear(w, w.x, w.z, 3)); w.t = TK.DUSK; for (let i = 0; i < 90; i++) r.key(i % 2 ? "left" : "back"); }
// ---- Voice cues
{ const st = begin(1000, 1, 0), r = makeRobot(TK, TKW, TK_TRIVIA, st, {}), say = o => o.msgs.map(m => m.text).filter(Boolean).join(" "); r.choose(/No, go/); r.choose(/Begin/); const w = TK.world(st);
  const front = (b, y) => { const d = TK.DIRS[w.f]; for (let h = 0; h < 3; h++) TK.put(w, w.x + d[0], w.y + h, w.z + d[1], B.air); TK.put(w, w.x + d[0], w.y + (y || 0), w.z + d[1], b); }, clear = () => { w.cue = undefined; };
  const turnTo = () => { r.key("left"); clear(); return say(r.key("right")); };
  w.ents = []; for (const [b, t] of [["qstone", /Press Enter to hear its question/], ["chest", /Press Enter to open it/], ["log", /Press X to dig it/], ["iron", /You need a stone pick/], ["bed", /Press Enter to sleep/], ["gate", /Finish your goals first/], ["ladder", /press Space to climb/]]) { front(B[b]); const s = turnTo(); assert(t.test(s), b + ": " + s); assert(t.test(say(r.key("cue"))), "key O, " + b); }
  // Some: not again right away. All: again. Off: nothing, but the key O still helps.
  front(B.log); assert(/Press X/.test(turnTo())); r.key("left"); assert(!/Press X/.test(say(r.key("right"))), "not again right away"); st.cues = 2; r.key("left"); assert(/Press X/.test(say(r.key("right"))), "all cues"); st.cues = 0; r.key("left"); clear(); assert(!r.key("right").msgs.some(m => m.sound === "cue"), "off"); assert(/Press X/.test(say(r.key("cue")))); st.cues = 1;
  // Goals, and what comes next
  clear(); r.key("dig"); front(B.log); assert(/Gather 4 pine logs: 2 of 4 so far/.test(say(r.key("dig"))), "progress"); front(B.log); r.key("dig"); front(B.log); assert(/Next goal: Make a workbench/.test(say(r.key("dig"))), "next goal");
  st.inv.planks = 4; assert(/You have everything for a workbench\. Press C/.test(say(r.key("left"))), "ready to craft"); assert(!/everything/.test(say(r.key("right"))), "only once");
  // Danger: a bogle at each side, low health, the evening
  for (const [i, t] of [[1, /on your right. Turn right/], [2, /behind you. Turn around/], [3, /on your left. Turn left/]]) { clear(); const d = TK.DIRS[(w.f + i) % 4]; for (let h = 0; h < 2; h++) TK.put(w, w.x + d[0], w.y + h, w.z + d[1], B.air); w.ents = [{ k: "bogle", x: w.x + d[0], y: w.y, z: w.z + d[1] }]; const s = say(r.key("looklevel")); assert(t.test(s), i + ": " + s); }
  w.ents = []; clear(); st.health = 3; st.inv.berries = 2; assert(/health is low, 3 of 10. Press F to eat/.test(say(r.key("looklevel")))); st.health = 10; clear(); w.t = TK.DUSK - 5; assert(/The sun is low/.test(say(r.key("looklevel")))); st.mode = "peaceful"; clear(); assert(!/The sun is low/.test(say(r.key("looklevel"))), "nothing to fear in Peaceful"); st.mode = "adventure";
  // The way to the target
  const g = TK.finder(st, w).gate; w.t = 5; w.target = { k: "gate", x: g.x, y: g.y, z: g.z }; clear(); let heard = ""; for (let i = 0; i < 12; i++) heard += " " + say(r.key(i % 6 === 5 ? "sideleft" : "forward")); assert(/(Closer|Farther away)\. Castle gate: .*(ahead|left|right|behind)/.test(heard), heard);
  const old = JSON.parse(JSON.stringify(st)); delete old.cues; assert(TK.fixState(old).cues === 1, "old games get the cues"); st.page = "options"; TK.view(st).choices.find(c => /^Voice cues/.test(c.label)).go(); assert(st.cues === 2 && /all/.test(TK.view(st).choices.find(c => /^Voice cues/.test(c.label)).label)); }
if (!process.exitCode) { console.log("voice cues: " + cued + " in " + pressed + " keys, " + cueKinds.size + " kinds"); if (process.env.SHOW_CUES) console.log(Object.entries(cueSaid).sort((a, b) => b[1] - a[1]).map(e => e[1] + "  " + e[0]).join("\n")); }
if (!process.exitCode) console.log("OK: " + n + " questions, " + GAMES + " whole games won, " + total + " keys pressed, " + played.size + " sounds heard");
