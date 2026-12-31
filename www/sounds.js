// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines: every sound is made here, by a small
// synthesizer, at 48,000 samples a second in stereo. The Linux app saves them
// as 24-bit WAV files; the phone, Windows and web app plays them with Web Audio.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
function SonaSoundKit() {
var SOUND_RATE = 48000;
function sbuf(sec) { var n = Math.max(1, Math.ceil(sec * SOUND_RATE)); return { l: new Float32Array(n), r: new Float32Array(n) }; }
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
var WAVES = {
  square: function (x) { return x < 0.5 ? 0.55 : -0.55; },
  pulse: function (x) { return x < 0.25 ? 0.55 : -0.55; },
  tri: function (x) { return 4 * Math.abs(x - 0.5) - 1; },
  saw: function (x) { return 2 * x - 1; },
  sine: function (x) { return Math.sin(6.2832 * x); }
};
function tone(b, t0, dur, f0, f1, kind, vol, pan, env, vib) {
  var R = SOUND_RATE, s0 = Math.floor(t0 * R), n = Math.min(Math.floor(dur * R), b.l.length - s0);
  if (n <= 0) return;
  var w = WAVES[kind] || WAVES.sine, L = b.l, Rr = b.r;
  var gl = vol * Math.min(1, 1 - (pan || 0)), gr = vol * Math.min(1, 1 + (pan || 0));
  var full = Math.floor(dur * R);
  var att = env === "pad" ? Math.min(0.25, dur / 3) * R : 0.004 * R, rel = Math.min(0.06, dur / 4) * R;
  var decay = env === "pluck" ? Math.exp(-5 / full) : 1, df = (f1 - f0) / full / R;
  var ph = 0, e2 = 1, f = f0 / R, vm = 1;
  for (var i = 0; i < n; i++) {
    if (vib && (i & 31) === 0) vm = 1 + vib * Math.sin(2 * Math.PI * 5.5 * i / R);
    ph += f * vm; if (ph >= 1) ph -= 1;
    f += df;
    var e = e2; e2 *= decay;
    if (i < att) e *= i / att;
    if (i > full - rel) e *= (full - i) / rel;
    var v = w(ph) * e, k = s0 + i;
    L[k] += v * gl; Rr[k] += v * gr;
  }
}
function noise(b, t0, dur, vol, pan, bright, decay) {
  var R = SOUND_RATE, s0 = Math.floor(t0 * R), n = Math.floor(dur * R);
  var last = 0, seed = 12345 + s0;
  var gl = vol * Math.min(1, 1 - (pan || 0)), gr = vol * Math.min(1, 1 + (pan || 0));
  for (var i = 0; i < n; i++) {
    var k = s0 + i; if (k >= b.l.length) break;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    var w = seed / 0x3fffffff - 1;
    var v = bright ? w - last * 0.9 : last * 0.9 + w * 0.1 * 3;
    last = w;
    var e = Math.exp(-(decay || 8) * i / R) * (i < 48 ? i / 48 : 1) * (i > n - 200 ? (n - i) / 200 : 1);
    b.l[k] += v * e * gl; b.r[k] += v * e * gr;
  }
}
function arp(b, t0, notes, step, kind, vol, pan, len) { notes.forEach(function (m, i) { tone(b, t0 + i * step, len || step * 1.6, mtof(m), mtof(m), kind, vol, pan, "pluck"); }); }

// ---- Sound effects (all made here) -----------------------------------------------------------------------
var SOUND_GUIDE = {
  cue: "a soft double note before a voice cue", click: "a soft tick when you choose something", hello: "a little harp when you sign in", chime: "chimes for the main menu", right: "a bright chime for a right answer or a finished goal", wrong: "two low notes for a wrong answer",
  badge: "a pop and chimes for a new badge", cheer: "a crowd cheering", fanfare: "a fanfare when all goals are done", page: "a page turning when a list opens", turn: "a short swish when you turn",
  step_grass: "a step on grass", step_stone: "a step on stone", step_wood: "a step on wood, or on a ladder", step_sand: "a step on sand", bump: "a thump when something is in the way", jump: "a hop", thud: "a thud when you land",
  dig_dirt: "digging earth", dig_stone: "a pick on stone", dig_wood: "chopping wood", dig_glass: "breaking glass or crystal", clang: "a clang when something is too hard to dig", place_stone: "setting a stone", place_wood: "setting wood", place_soft: "putting down something soft",
  craft: "hammer taps when you make something", ping: "a ping from the side where your target is, louder when you are close", scan: "a rising sweep when you listen for what is near", splash: "water", door: "a creaking door", knock: "three knocks on the castle gate", gate: "the castle gate rolling up",
  harp: "a harp before a question", pipes: "Hamish playing his pipes far away", piper: "a short greeting from Hamish's pipes", tune: "Hamish's tune", eat: "munching", hurt: "a low hit when you lose health", faint: "falling notes when you faint", tummy: "a rumbling tummy", sleep: "a sleepy lullaby",
  rooster: "a rooster in the morning", owl: "an owl at night", bird: "birds by day", wind: "wind", drip: "dripping water under the ground", sheep: "a sheep", cow: "a Highland cow", hen: "a hen", squirrel: "a squirrel", puffin: "a puffin", dog: "Biscuit barking at a bogle",
  bogle: "a bogle giggling", bop: "tapping a bogle", poof: "a bogle vanishing", nessa: "Nessa humming", shear: "shears cutting wool", bell: "the castle bell", ding: "a soft ding when something has grown"
};
// The drone and the reedy chanter of the pipes; the tune is our own.
function pipeNotes(b, t0, notes, step, vol) { var t = t0; notes.forEach(function (n) { var d = n[1] * step; tone(b, t, d, mtof(n[0]), mtof(n[0]), "saw", vol, 0.1, "", 0.004); tone(b, t, d, mtof(n[0]) * 2, mtof(n[0]) * 2, "square", vol * 0.35, -0.1, ""); t += d; }); return t; }
function drone(b, t0, dur, vol) { tone(b, t0, dur, mtof(45), mtof(45), "saw", vol, -0.3, "pad", 0.002); tone(b, t0, dur, mtof(57), mtof(57) * 1.002, "saw", vol * 0.7, 0.3, "pad"); }
function knocks(b, n, gap, f, vol) { for (var i = 0; i < n; i++) { tone(b, i * gap, 0.12, f, f * 0.6, "sine", vol, 0, "pluck"); noise(b, i * gap, 0.05, vol * 0.6, 0, false, 40); } }
var SOUNDS = {
  cue: function (b) { tone(b, 0, 0.16, 784, 784, "sine", 0.3, -0.15, "pluck"); tone(b, 0.09, 0.22, 988, 988, "sine", 0.3, 0.15, "pluck"); },
  click: function (b) { tone(b, 0, 0.04, 1400, 1200, "sine", 0.25, 0, "pluck"); },
  hello: function (b) { arp(b, 0, [62, 66, 69, 74, 78], 0.12, "tri", 0.28, 0, 0.9); },
  chime: function (b) { arp(b, 0, [74, 78, 81], 0.2, "sine", 0.26, 0, 0.8); },
  right: function (b) { arp(b, 0, [72, 76, 79, 84], 0.07, "tri", 0.35, 0.2); tone(b, 0.28, 0.35, mtof(88), mtof(88), "sine", 0.18, -0.2, "pluck"); },
  wrong: function (b) { tone(b, 0, 0.35, 262, 247, "tri", 0.3, 0, "pluck"); tone(b, 0.18, 0.4, 220, 220, "tri", 0.25, 0, "pluck"); },
  badge: function (b) { tone(b, 0, 0.08, 300, 900, "sine", 0.4, 0, "pluck"); arp(b, 0.08, [84, 88, 91, 96], 0.06, "tri", 0.22, 0.3); },
  cheer: function (b) { for (var i = 0; i < 90; i++) { var t = (i * 0.019) % 1.5; noise(b, t, 0.09, 0.07, ((i * 53) % 20) / 10 - 1, true, 25); } for (var k = 0; k < 6; k++) tone(b, 0.1 + k * 0.17, 0.3, 500 + k * 60, 800 + k * 40, "sine", 0.05, k % 2 ? 0.6 : -0.6, "pluck"); },
  fanfare: function (b) { arp(b, 0, [62, 66, 69], 0.13, "saw", 0.16, 0, 0.2); [74, 78, 81].forEach(function (m, i) { tone(b, 0.4, 0.8, mtof(m), mtof(m), "saw", 0.09, (i - 1) * 0.5, "pad", 0.004); }); },
  page: function (b) { noise(b, 0, 0.25, 0.12, -0.6, false, 10); noise(b, 0.1, 0.2, 0.08, 0.6, true, 18); },
  turn: function (b) { noise(b, 0, 0.12, 0.1, 0, false, 16); tone(b, 0, 0.08, 500, 640, "sine", 0.08, 0, "pluck"); },
  step_grass: function (b) { noise(b, 0, 0.1, 0.22, -0.1, true, 38); noise(b, 0.04, 0.09, 0.14, 0.1, true, 45); },
  step_stone: function (b) { tone(b, 0, 0.05, 420, 260, "tri", 0.22, 0, "pluck"); noise(b, 0, 0.05, 0.25, 0, true, 70); noise(b, 0.05, 0.05, 0.1, 0, true, 60); },
  step_wood: function (b) { tone(b, 0, 0.12, 190, 130, "tri", 0.4, 0, "pluck"); noise(b, 0, 0.04, 0.12, 0, false, 60); },
  step_sand: function (b) { noise(b, 0, 0.2, 0.18, 0, true, 14); },
  bump: function (b) { tone(b, 0, 0.14, 120, 70, "sine", 0.5, 0, "pluck"); noise(b, 0, 0.05, 0.2, 0, false, 40); },
  jump: function (b) { tone(b, 0, 0.14, 240, 480, "sine", 0.25, 0, "pluck"); },
  thud: function (b) { tone(b, 0, 0.25, 90, 45, "sine", 0.6, 0, "pluck"); noise(b, 0, 0.12, 0.3, 0, false, 25); },
  dig_dirt: function (b) { noise(b, 0, 0.16, 0.45, -0.1, false, 18); noise(b, 0.13, 0.18, 0.35, 0.1, true, 22); },
  dig_stone: function (b) { for (var i = 0; i < 2; i++) { tone(b, i * 0.13, 0.14, 1900 - i * 300, 1500, "square", 0.08, 0, "pluck"); noise(b, i * 0.13, 0.08, 0.4, 0, true, 45); } noise(b, 0.27, 0.25, 0.3, 0, false, 12); },
  dig_wood: function (b) { for (var i = 0; i < 2; i++) { tone(b, i * 0.15, 0.13, 260, 160, "tri", 0.45, 0, "pluck"); noise(b, i * 0.15, 0.06, 0.3, 0, true, 50); } noise(b, 0.3, 0.12, 0.2, 0, true, 25); },
  dig_glass: function (b) { for (var i = 0; i < 9; i++) tone(b, i * 0.03, 0.3, 1800 + (i * 731) % 2200, 1700 + (i * 731) % 2200, "sine", 0.08, ((i * 7) % 10) / 5 - 1, "pluck"); noise(b, 0, 0.1, 0.25, 0, true, 40); },
  clang: function (b) { [523, 1370, 2210].forEach(function (f, i) { tone(b, 0, 0.5 - i * 0.1, f, f, "sine", 0.16 - i * 0.04, 0, "pluck"); }); noise(b, 0, 0.04, 0.3, 0, true, 80); },
  place_stone: function (b) { tone(b, 0, 0.12, 170, 100, "tri", 0.5, 0, "pluck"); noise(b, 0, 0.1, 0.35, 0, false, 30); noise(b, 0.05, 0.05, 0.12, 0, true, 60); },
  place_wood: function (b) { tone(b, 0, 0.14, 240, 170, "tri", 0.5, 0, "pluck"); tone(b, 0.02, 0.1, 480, 340, "sine", 0.15, 0, "pluck"); },
  place_soft: function (b) { noise(b, 0, 0.14, 0.4, 0, false, 22); },
  craft: function (b) { for (var i = 0; i < 3; i++) { tone(b, i * 0.16, 0.1, 900, 700, "tri", 0.25, i % 2 ? 0.2 : -0.2, "pluck"); noise(b, i * 0.16, 0.04, 0.3, 0, true, 60); } arp(b, 0.5, [79, 84], 0.08, "sine", 0.22, 0, 0.3); },
  ping: function (b) { tone(b, 0, 0.35, 1175, 1175, "sine", 0.32, 0, "pluck"); tone(b, 0, 0.2, 2350, 2350, "sine", 0.08, 0, "pluck"); },
  scan: function (b) { tone(b, 0, 0.5, 300, 1200, "sine", 0.2, 0, "pad"); tone(b, 0.45, 0.2, 1200, 1200, "sine", 0.12, 0, "pluck"); },
  splash: function (b) { noise(b, 0, 0.45, 0.3, -0.2, true, 7); for (var i = 0; i < 4; i++) tone(b, 0.12 + i * 0.09, 0.08, 500 + i * 130, 900 + i * 150, "sine", 0.12, i % 2 ? 0.4 : -0.4, "pluck"); },
  door: function (b) { for (var i = 0; i < 9; i++) tone(b, i * 0.045, 0.05, 210 + i * 14, 230 + i * 14, "saw", 0.08, 0, "pluck"); tone(b, 0.45, 0.15, 130, 90, "tri", 0.45, 0, "pluck"); },
  knock: function (b) { knocks(b, 3, 0.24, 150, 0.6); },
  gate: function (b) { for (var i = 0; i < 18; i++) { noise(b, i * 0.1, 0.06, 0.25, i % 2 ? 0.3 : -0.3, true, 45); tone(b, i * 0.1, 0.09, 330 + (i % 3) * 60, 300, "square", 0.05, 0, "pluck"); } noise(b, 0, 1.8, 0.2, 0, false, 0.8); tone(b, 1.85, 0.3, 70, 45, "sine", 0.6, 0, "pluck"); },
  harp: function (b) { arp(b, 0, [62, 64, 66, 69, 71, 74], 0.06, "tri", 0.26, 0.1, 0.8); },
  pipes: function (b) { drone(b, 0, 2.6, 0.05); pipeNotes(b, 0.35, [[69, 2], [71, 1], [73, 2], [76, 1], [74, 1], [73, 1], [71, 2], [69, 3]], 0.16, 0.08); },
  piper: function (b) { drone(b, 0, 1, 0.05); pipeNotes(b, 0.15, [[69, 1], [73, 1], [76, 3]], 0.15, 0.08); },
  tune: function (b) { drone(b, 0, 12, 0.05); var a = [[69, 2], [69, 1], [73, 2], [71, 1], [69, 2], [73, 1], [76, 3], [78, 2], [76, 1], [73, 2], [69, 1], [71, 3], [71, 3]], c = [[69, 2], [69, 1], [73, 2], [71, 1], [69, 2], [73, 1], [76, 3], [78, 1], [76, 1], [74, 1], [73, 2], [71, 1], [69, 3], [69, 3]]; pipeNotes(b, pipeNotes(b, 0.4, a, 0.21, 0.08), c, 0.21, 0.08); },
  eat: function (b) { for (var i = 0; i < 4; i++) { noise(b, i * 0.15, 0.09, 0.35, i % 2 ? 0.15 : -0.15, true, 35); noise(b, i * 0.15, 0.08, 0.25, 0, false, 30); } },
  hurt: function (b) { tone(b, 0, 0.2, 300, 140, "saw", 0.22, 0, "pluck"); noise(b, 0, 0.1, 0.3, 0, false, 25); },
  faint: function (b) { arp(b, 0, [72, 69, 65, 62, 57], 0.18, "tri", 0.28, 0, 0.5); },
  tummy: function (b) { for (var i = 0; i < 7; i++) tone(b, i * 0.09, 0.11, 75 + (i % 3) * 18, 60 + (i % 2) * 25, "tri", 0.4, 0, "pluck"); },
  sleep: function (b) { [[76, 0], [72, 0.4], [74, 0.8], [69, 1.2]].forEach(function (n) { tone(b, n[1], 0.8, mtof(n[0]), mtof(n[0]), "sine", 0.22, 0, "pluck"); }); },
  rooster: function (b) { tone(b, 0, 0.14, 620, 760, "saw", 0.13, 0.2, ""); tone(b, 0.18, 0.12, 760, 820, "saw", 0.13, 0.2, ""); tone(b, 0.34, 0.2, 860, 1080, "saw", 0.14, 0.2, ""); tone(b, 0.54, 0.6, 1080, 640, "saw", 0.13, 0.2, "", 0.02); },
  owl: function (b) { tone(b, 0, 0.3, 400, 380, "sine", 0.22, -0.5, "pad"); tone(b, 0.45, 0.12, 390, 390, "sine", 0.18, -0.5, "pad"); tone(b, 0.62, 0.5, 400, 340, "sine", 0.22, -0.5, "pad", 0.02); },
  bird: function (b) { for (var i = 0; i < 6; i++) tone(b, i * 0.13 + (i > 2 ? 0.2 : 0), 0.09, 2600 + (i * 370) % 900, 3300 + (i * 510) % 700, "sine", 0.09, i > 2 ? 0.6 : -0.5, "pluck"); },
  wind: function (b) { noise(b, 0, 1.6, 0.18, -0.4, false, 1); noise(b, 0.3, 1.3, 0.14, 0.5, false, 1.2); },
  drip: function (b) { tone(b, 0, 0.09, 1300, 1800, "sine", 0.22, -0.4, "pluck"); tone(b, 0.35, 0.09, 1000, 1500, "sine", 0.14, 0.5, "pluck"); tone(b, 0.5, 0.07, 1300, 1800, "sine", 0.05, 0.2, "pluck"); },
  sheep: function (b) { for (var i = 0; i < 9; i++) tone(b, i * 0.07, 0.07, 430 - i * 6, 400 - i * 6, "saw", i % 2 ? 0.2 : 0.11, 0, ""); },
  cow: function (b) { tone(b, 0, 1.1, 130, 105, "saw", 0.2, 0, "pad", 0.01); tone(b, 0.05, 1, 262, 210, "tri", 0.14, 0, "pad", 0.01); },
  hen: function (b) { [0, 0.16, 0.32, 0.46].forEach(function (t, i) { tone(b, t, i === 3 ? 0.25 : 0.07, i === 3 ? 700 : 520, i === 3 ? 900 : 440, "saw", 0.15, 0, "pluck"); }); },
  squirrel: function (b) { for (var i = 0; i < 7; i++) { tone(b, i * 0.06, 0.04, 2400, 1700, "square", 0.07, 0, "pluck"); noise(b, i * 0.06, 0.03, 0.1, 0, true, 70); } },
  puffin: function (b) { tone(b, 0, 0.35, 170, 130, "saw", 0.2, 0, "", 0.06); tone(b, 0.4, 0.5, 150, 110, "saw", 0.2, 0, "", 0.06); },
  dog: function (b) { [0, 0.24].forEach(function (t) { tone(b, t, 0.13, 620, 340, "saw", 0.26, 0, "pluck"); noise(b, t, 0.09, 0.25, 0, false, 30); }); },
  bogle: function (b) { for (var i = 0; i < 6; i++) tone(b, i * 0.1, 0.08, 900 + (i % 2) * 260 - i * 30, 1100 + (i % 2) * 200 - i * 40, "pulse", 0.13, 0, "pluck", 0.03); },
  bop: function (b) { tone(b, 0, 0.12, 500, 240, "tri", 0.4, 0, "pluck"); tone(b, 0.14, 0.1, 1100, 1300, "pulse", 0.1, 0, "pluck"); },
  poof: function (b) { noise(b, 0, 0.5, 0.35, 0, true, 9); arp(b, 0.05, [96, 91, 88, 84], 0.05, "sine", 0.14, 0, 0.3); },
  nessa: function (b) { tone(b, 0, 1.8, 82, 110, "tri", 0.4, 0, "pad", 0.01); tone(b, 0.2, 1.6, 165, 220, "sine", 0.2, 0.3, "pad", 0.015); noise(b, 0.2, 1, 0.08, -0.3, true, 3); },
  shear: function (b) { for (var i = 0; i < 4; i++) { noise(b, i * 0.14, 0.06, 0.28, i % 2 ? 0.2 : -0.2, true, 45); tone(b, i * 0.14, 0.05, 3000, 2600, "sine", 0.08, 0, "pluck"); } },
  bell: function (b) { [0, 1.1].forEach(function (t) { [196, 392, 470, 588, 784].forEach(function (f, i) { tone(b, t, 2 - i * 0.25, f, f * 0.999, "sine", 0.22 / (1 + i * 0.6), (i % 3 - 1) * 0.3, "pluck"); }); }); },
  ding: function (b) { tone(b, 0, 0.6, mtof(84), mtof(84), "sine", 0.22, 0, "pluck"); }
};
var SOUND_LEN = { cue: 0.35, hello: 1.5, chime: 1.3, right: 0.7, wrong: 0.7, cheer: 1.7, fanfare: 1.3, page: 0.4, turn: 0.2, step_grass: 0.2, step_stone: 0.2, step_wood: 0.2, step_sand: 0.3, bump: 0.2, jump: 0.2, click: 0.1, craft: 1, gate: 2.3, harp: 1.3, pipes: 2.8, piper: 1.1, tune: 12.2, eat: 0.8, faint: 1.4, tummy: 0.8, sleep: 2.1, rooster: 1.3, owl: 1.2, bird: 1.2, wind: 1.7,
  sheep: 0.7, cow: 1.2, hen: 0.8, squirrel: 0.5, puffin: 1, nessa: 2, bell: 3.2, ding: 0.7, bogle: 0.7, knock: 0.7, clang: 0.6 };
var SOUND_NAMES = Object.keys(SOUNDS);
function finish(b) { for (var c = 0; c < 2; c++) { var ch = c ? b.r : b.l; for (var i = 0; i < ch.length; i++) ch[i] = Math.tanh(ch[i] * 1.1) * 0.92; } return b; }
function makeSound(name) { var b = sbuf(SOUND_LEN[name] || 0.6); if (SOUNDS[name]) SOUNDS[name](b); return finish(b); }

function kick(b, t, v) { tone(b, t, 0.18, 120, 40, "sine", v || 0.7, 0, "pluck"); }
function snare(b, t, v, p) { noise(b, t, 0.14, v || 0.25, p || 0, true, 22); tone(b, t, 0.08, 220, 180, "tri", (v || 0.25) * 0.6, 0, "pluck"); }

// 24-bit PCM WAV, 48,000 Hz, two channels.
function wavBytes(b) {
  var n = b.l.length, data = n * 6, out = new Uint8Array(44 + data), v = new DataView(out.buffer);
  var str = function (o, s) { for (var i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  str(0, "RIFF"); v.setUint32(4, 36 + data, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, SOUND_RATE, true); v.setUint32(28, SOUND_RATE * 6, true); v.setUint16(32, 6, true); v.setUint16(34, 24, true);
  str(36, "data"); v.setUint32(40, data, true);
  var o = 44;
  for (var i = 0; i < n; i++) for (var c = 0; c < 2; c++) {
    var ch = c ? b.r : b.l;
    var s = Math.round(Math.max(-1, Math.min(1, ch[i])) * 8388607); if (s < 0) s += 16777216;
    out[o++] = s & 255; out[o++] = (s >> 8) & 255; out[o++] = (s >> 16) & 255;
  }
  return out;
}
return { SOUND_RATE: SOUND_RATE, SOUND_GUIDE: SOUND_GUIDE, SOUND_NAMES: SOUND_NAMES, makeSound: makeSound, wavBytes: wavBytes };
}
var SK = SonaSoundKit();
