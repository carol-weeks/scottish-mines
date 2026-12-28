// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines: the picture. Turns the block world into a list of flat shapes, back to front,
// that both the Linux app (cairo) and the web page (canvas) can paint.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var TKS = (function () {
var K = TKW, B = K.B, BL = K.BLOCKS, W = K.W, H = K.H, R = 17;
function hash(a, b, c) { var h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function mul(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }
// ---- Block pictures: 8 by 8 little squares for each side. side: 0 top, 1 bottom, 2 to 5 the walls.
var TEX = {};
function tex(b, side) {
  var s = side === 0 ? 0 : side === 1 ? 1 : 2, key = b * 4 + s; if (TEX[key]) return TEX[key];
  var c = BL[b].c, k = BL[b].key, out = [], dirt = BL[B.dirt].c, stone = BL[B.stone].c;
  for (var v = 0; v < 8; v++) for (var u = 0; u < 8; u++) {
    var n = hash(u, v, b), p = mul(c, 0.9 + n * 0.2), brick = v % 4 === 3 || (u + (v > 3 ? 4 : 0)) % 8 === 7;
    if (k === "grass") p = s === 0 ? mul(c, 0.85 + n * 0.3) : s === 1 || v > 1 + (n > 0.5 ? 1 : 0) ? mul(dirt, 0.85 + n * 0.3) : mul(c, 0.8 + n * 0.25);
    else if (k === "stone" || k === "oldrock" || k === "dirt" || k === "slate") p = mul(c, n > 0.8 ? 0.8 : 0.92 + n * 0.14);
    else if (k === "castle" || k === "mossy" || k === "wall") { p = mul(c, brick ? 0.66 : 0.93 + hash(u >> 2, v >> 2, b) * 0.14); if (k === "mossy" && n > 0.62) p = [84, 128, 66]; if (k === "wall" && n > 0.93) p = [180, 160, 235]; }
    else if (k === "log") p = s < 2 ? mul([188, 150, 98], (Math.max(Math.abs(u - 3.5), Math.abs(v - 3.5)) | 0) % 2 ? 0.8 : 1) : mul(c, u % 3 === 0 ? 0.72 : 0.95 + n * 0.15);
    else if (k === "leaves") p = mul(c, 0.7 + n * 0.6);
    else if (k === "planks" || k === "emptychest" || k === "chest") { p = mul(c, v % 4 === 3 ? 0.7 : 0.95 + n * 0.1); if (k !== "planks") { if (u === 0 || u === 7 || v === 0 || v === 7) p = mul(c, 0.6); if (s === 2 && (u === 3 || u === 4) && (v === 3 || v === 4)) p = k === "chest" ? [250, 214, 80] : [90, 80, 70]; } }
    else if (k === "coal" || k === "iron" || k === "gold" || k === "crystal") { p = mul(k === "crystal" ? [120, 104, 140] : stone, 0.9 + n * 0.15); if (hash(u >> 1, v >> 1, b + 7) > 0.55) p = mul(k === "coal" ? [36, 36, 42] : k === "iron" ? [214, 160, 122] : k === "gold" ? [250, 210, 64] : [206, 120, 255], 0.85 + n * 0.3); }
    else if (k === "qstone" || k === "donestone") { p = mul(c, 0.9 + n * 0.2); if (["00000000", "00111100", "01000010", "00000110", "00011000", "00000000", "00011000", "00000000"][v].charAt(u) === "1" && s === 2) p = k === "qstone" ? [255, 232, 110] : [140, 142, 160]; }
    else if (k === "gate") p = u % 3 === 0 || v % 4 === 0 ? [54, 50, 52] : mul(c, 0.9 + n * 0.2);
    else if (k === "tartan" || k === "banner") p = u % 4 === 1 && v % 4 === 1 ? [250, 220, 120] : u % 4 === 1 || v % 4 === 1 ? [34, 84, 60] : u % 4 === 3 || v % 4 === 3 ? [30, 44, 96] : c;
    else if (k === "thatch") p = mul(c, (u + v) % 3 ? 1 : 0.78);
    else if (k === "bench") p = s === 0 ? (u === 0 || v === 0 || u === 7 || v === 7 ? mul(c, 0.6) : mul([206, 160, 100], (u + v) % 4 ? 1 : 0.85)) : v < 2 ? mul(c, 0.6) : (u + v) % 5 === 0 ? [150, 156, 160] : mul(c, 0.95);
    else if (k === "hearth") p = s === 2 && u > 1 && u < 6 && v > 2 && v < 7 ? (v > 4 ? (n > 0.5 ? [255, 176, 40] : [255, 110, 30]) : [44, 30, 28]) : mul(c, brick ? 0.66 : 1);
    else if (k === "shelf") p = s < 2 || v % 4 === 3 ? mul([170, 120, 72], 0.9) : [[170, 50, 50], [50, 90, 160], [60, 130, 70], [220, 180, 80]][Math.floor(hash(u, v >> 2, 3) * 4)];
    else if (k === "bed") p = s === 0 ? (v < 3 ? [240, 240, 236] : (u + v) % 4 ? c : [30, 70, 60]) : v > 4 ? [150, 104, 60] : c;
    else if (k === "door") p = u === 0 || u === 7 ? mul(c, 0.6) : u === 6 && v === 4 ? [240, 210, 90] : mul(c, u % 3 === 0 ? 0.75 : 1);
    else if (k === "bell") p = mul(c, 0.75 + (u / 7) * 0.5);
    out.push([Math.min(255, p[0]), Math.min(255, p[1]), Math.min(255, p[2])]);
  }
  var av = [0, 0, 0]; out.forEach(function (p) { for (var i = 0; i < 3; i++) av[i] += p[i] / 64; });
  // Two sizes: 8 by 8 for near sides, 4 by 4 for those a little farther.
  var half = []; for (v = 0; v < 4; v++) for (u = 0; u < 4; u++) { var q = [out[v * 16 + u * 2], out[v * 16 + u * 2 + 1], out[v * 16 + 8 + u * 2], out[v * 16 + 9 + u * 2]]; half.push([0, 1, 2].map(function (i) { return (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4; })); }
  return (TEX[key] = { full: out, half: half, avg: av });
}
// ---- Small things: boxes inside a block, [x0, y0, z0, x1, y1, z1, color] in eighths.
var SMALL = {
  torch: [[3.4, 0, 3.4, 4.6, 5, 4.6, [140, 98, 58]], [3.1, 5, 3.1, 4.9, 6.6, 4.9, [255, 200, 60], 1]], lantern: [[2.6, 0, 2.6, 5.4, 1, 5.4, [80, 80, 90]], [2.9, 1, 2.9, 5.1, 4, 5.1, [255, 226, 130], 1], [2.6, 4, 2.6, 5.4, 4.8, 5.4, [80, 80, 90]]],
  heather: [[2, 0, 2, 3, 3, 3, [82, 120, 62]], [5, 0, 4, 6, 3, 5, [82, 120, 62]], [1.4, 3, 1.4, 3.6, 5.4, 3.6, [176, 98, 190]], [4.4, 3, 3.4, 6.6, 6, 5.6, [160, 84, 176]]], thistle: [[3.6, 0, 3.6, 4.4, 4, 4.4, [84, 136, 72]], [2.2, 1.6, 3.6, 5.8, 2.2, 4.4, [96, 150, 82]], [2.9, 4, 2.9, 5.1, 5.4, 5.1, [96, 146, 84]], [2.7, 5.4, 2.7, 5.3, 7.2, 5.3, [158, 78, 208]]],
  bush: [[1, 0, 1, 7, 5, 7, [66, 128, 58]], [1.6, 3, 0.8, 2.6, 4, 7.2, [206, 44, 70]], [5, 2, 0.8, 6, 3, 7.2, [206, 44, 70]], [0.8, 2, 3.6, 7.2, 3, 4.6, [206, 44, 70]]], oats: [1, 3, 5, 7].map(function (i) { return [i - 0.4, 0, (i * 3) % 7 + 0.2, i + 0.4, 6.6, (i * 3) % 7 + 1, [216, 192, 100]]; }), sprout: [1, 3, 5, 7].map(function (i) { return [i - 0.4, 0, (i * 3) % 7 + 0.2, i + 0.4, 3, (i * 3) % 7 + 1, [120, 180, 80]]; }),
  sapling: [[3.6, 0, 3.6, 4.4, 3, 4.4, [116, 82, 50]], [2, 2.4, 2, 6, 5, 6, [52, 118, 58]], [3, 5, 3, 5, 7, 5, [60, 130, 66]]], ladder: [[1, 0, 0.2, 1.8, 8, 1, [176, 134, 80]], [6.2, 0, 0.2, 7, 8, 1, [176, 134, 80]]].concat([1, 3, 5, 7].map(function (y) { return [1, y - 0.4, 0.3, 7, y + 0.4, 0.9, [196, 154, 98]]; })),
  dooropen: [[0, 0, 0, 1, 8, 8, [150, 104, 60]]], banner: [[3.6, 0, 3.6, 4.4, 8, 4.4, [120, 88, 54]], [1, 2, 3.4, 7, 7.6, 3.6, [176, 42, 54]], [1, 4.6, 3.3, 7, 5.2, 3.7, [34, 84, 60]], [3, 2, 3.3, 3.6, 7.6, 3.7, [250, 220, 120]]]
};
var FUR = { sheep: [[1, 2.4, 0.4, 7, 7, 7, [240, 236, 226]], [2.4, 4.6, -1.6, 5.6, 7.6, 0.6, [60, 54, 54]]].concat(legs([66, 60, 58], 2.4)), cow: [[0.8, 3, 0, 7.2, 8, 8, [178, 96, 44]], [2.2, 5.4, -2.2, 5.8, 9, 0.4, [196, 112, 54]], [2.4, 7, -2.5, 5.6, 8.8, -2.2, [222, 150, 84]], [0.2, 8.4, -1.2, 2.2, 9, -0.6, [236, 226, 200]], [5.8, 8.4, -1.2, 7.8, 9, -0.6, [236, 226, 200]]].concat(legs([146, 76, 36], 3)),
  hen: [[2.4, 1.4, 2, 5.6, 4.4, 6, [244, 240, 232]], [3.2, 3.6, 0.8, 4.8, 6, 2.4, [250, 246, 240]], [3.6, 4.6, 0.2, 4.4, 5, 0.8, [236, 170, 50]], [3.7, 6, 1.2, 4.3, 6.6, 2.2, [214, 44, 44]], [3, 0, 3.6, 3.4, 1.4, 4, [236, 170, 50]], [4.6, 0, 3.6, 5, 1.4, 4, [236, 170, 50]]], squirrel: [[3, 0.4, 2.6, 5, 2.8, 5.4, [190, 84, 40]], [3.2, 2.4, 1.6, 4.8, 4, 3, [204, 94, 46]], [3.2, 1.4, 5.4, 4.8, 5.4, 6.6, [214, 108, 56]]],
  puffin: [[2.8, 0.8, 2.8, 5.2, 4, 5.4, [30, 32, 38]], [3, 1, 2.5, 5, 3.6, 2.8, [246, 246, 246]], [3, 4, 2.6, 5, 5.8, 4.6, [240, 240, 240]], [3.5, 4.3, 1.4, 4.5, 5.4, 2.6, [240, 110, 40]], [3, 5.8, 2.6, 5, 6.2, 4.6, [30, 32, 38]]], bogle: [[2.2, 0.6, 2.4, 5.8, 4.4, 5.6, [96, 156, 92]], [2, 4.4, 2.2, 6, 7.4, 5.8, [116, 184, 104]], [0.8, 5.6, 3.6, 2, 7.8, 4.4, [116, 184, 104]], [6, 5.6, 3.6, 7.2, 7.8, 4.4, [116, 184, 104]], [2.7, 5.6, 1.9, 3.6, 6.6, 2.2, [255, 240, 90], 1], [4.4, 5.6, 1.9, 5.3, 6.6, 2.2, [255, 240, 90], 1]],
  piper: [[2, 0, 2.6, 6, 5, 5.4, [168, 60, 78]], [1.8, 5, 2.6, 6.2, 10, 5.4, [170, 200, 226]], [2.6, 10, 2.6, 5.4, 13, 5.4, [206, 226, 240]], [2.4, 13, 2.4, 5.6, 13.8, 5.6, [50, 70, 110]], [0.4, 6, 1.4, 3, 9, 3.6, [120, 40, 60]], [0.8, 9, 2, 1.4, 14, 2.6, [70, 50, 40]]], nessa: [[-2, 5, 2, 10, 9.4, 7, [62, 128, 116]], [-1, 9, 3, 1.4, 17, 6, [70, 140, 126]], [-3.4, 15, 2.6, 1.6, 18.6, 6.4, [78, 152, 136]], [-3, 17, 2.4, -2, 18, 2.6, [255, 255, 240], 1], [11, 6, 3.6, 14, 8, 5.4, [58, 120, 110]]] };
function legs(c, h) { return [[1.6, 0, 1.2, 2.8, h, 2.4, c], [5.2, 0, 1.2, 6.4, h, 2.4, c], [1.6, 0, 5.4, 2.8, h, 6.6, c], [5.2, 0, 5.4, 6.4, h, 6.6, c]]; }
// The camera where the player stands.
function camera(w) { return { x: w.x + 0.5, y: w.y + 1.62, z: w.z + 0.5, a: w.f * Math.PI / 2, p: [-1.25, -0.62, -0.12, 0.6, 1.25][w.look + 2] }; }
// Part of the way from one camera to the next, for smooth walking.
function between(a, b, t) { var d = b.a - a.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, a: a.a + d * t, p: a.p + (b.p - a.p) * t }; }

// scene(state, width, height, camera or null, { edges, plain }): a list of { c: [r, g, b], p: [x, y, x, y...], line, t }
function scene(st, vw, vh, cam, opt) {
  var w = TK.world(st), ops = [], L = K.levelOf(w.id), cells = TK.land(w).cells; cam = cam || camera(w); opt = opt || {};
  var t = w.t % TK.DAY, day = L.dark ? 0.3 : w.id === 0 || w.id === 99 ? 1 : t < 150 ? 1 : t < TK.DUSK ? 1 - (t - 150) / (TK.DUSK - 150) * 0.6 : t > TK.DAY - 14 ? 0.4 + (t - TK.DAY + 14) / 14 * 0.6 : 0.4;
  var sky = L.dark ? [22, 20, 30] : [120 * day + 6, 178 * day, 222 * day + 14], low = L.dark ? sky : [mix(sky[0], 235, 0.35 * day), mix(sky[1], 228, 0.35 * day), mix(sky[2], 214, 0.2 * day)];
  var F = Math.max(vw * 0.56, vh * 0.8), ca = Math.cos(cam.a), sa = Math.sin(cam.a), cp = Math.cos(cam.p), sp = Math.sin(cam.p), hx = vw / 2, hy = vh / 2, NEAR = 0.08;
  function mix(a, b, f) { return a + (b - a) * f; }
  function shape(c, p, line) { ops.push({ c: [c[0] | 0, c[1] | 0, c[2] | 0], p: p, line: line || 0 }); }
  for (var i = 0; i < 6; i++) { var hor = hy + Math.tan(cam.p) * F, y0 = i ? hor - (6 - i) * vh / 9 : -1e4, y1 = i === 5 ? 1e4 : hor - (5 - i) * vh / 9, f = i / 5; y0 = Math.max(0, y0); y1 = Math.min(vh, y1); if (y1 > y0) shape([mix(sky[0], low[0], f), mix(sky[1], low[1], f), mix(sky[2], low[2], f)], [0, y0, vw, y0, vw, y1, 0, y1]); }
  function view(x, y, z) { var dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, fw = dx * sa - dz * ca; return [dx * ca + dz * sa, dy * cp - fw * sp, fw * cp + dy * sp]; }
  function poly(c, vs, line) { // clip to what is in front of the eye, then flatten
    var out = [], n = vs.length, any = false;
    for (var i = 0; i < n; i++) { var a = vs[i], b = vs[(i + 1) % n], ia = a[2] > NEAR, ib = b[2] > NEAR; if (ia) { out.push(hx + a[0] / a[2] * F, hy - a[1] / a[2] * F); any = true; } if (ia !== ib) { var k = (NEAR - a[2]) / (b[2] - a[2]), X = a[0] + (b[0] - a[0]) * k, Y = a[1] + (b[1] - a[1]) * k; out.push(hx + X / NEAR * F, hy - Y / NEAR * F); any = true; } }
    if (!any || out.length < 6) return false;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (i = 0; i < out.length; i += 2) { if (out[i] < x0) x0 = out[i]; if (out[i] > x1) x1 = out[i]; if (out[i + 1] < y0) y0 = out[i + 1]; if (out[i + 1] > y1) y1 = out[i + 1]; }
    if (x1 < 0 || x0 > vw || y1 < 0 || y0 > vh) return false;
    for (i = 0; i < out.length; i++) out[i] = Math.round(Math.max(-4000, Math.min(4000, out[i])) * 10) / 10;
    shape(c, out, line); return true;
  }
  var cx = Math.floor(cam.x), cy = Math.floor(cam.y), cz = Math.floor(cam.z), lamps = [];
  TK.litNear(w, -99, -99, 0); (TK.land(w).lamps || []).forEach(function (l) { if (Math.abs(l[0] - cx) < R + 6 && Math.abs(l[1] - cz) < R + 6) lamps.push([l[0], l[2], l[1], l[3] ? 9 : 7]); });
  if (st.hand === "torch" || st.hand === "lantern" || L.dark) lamps.push([cam.x - 0.5, cam.y, cam.z - 0.5, 6]);
  var B0 = function (x, y, z) { return x < 0 || z < 0 || x >= W || z >= W || y < 0 ? B.oldrock : y >= H ? B.air : cells[x + z * W + y * W * W]; };
  var light = function (x, y, z) { var l = day; if (!L.dark && l > 0.45) { for (var yy = y + 1; yy < Math.min(H, y + 7); yy++) if (BL[B0(x, yy, z)].opaque) { l *= 0.62; break; } } if (l < 0.95) for (var i = 0; i < lamps.length; i++) { var q = lamps[i], d = Math.abs(q[0] - x) + Math.abs(q[1] - y) + Math.abs(q[2] - z); if (d < q[3]) l = Math.max(l, 1.05 - d / q[3] * 0.7); } return l; };
  var SH = [1, 0.5, 0.86, 0.86, 0.72, 0.72];
  var fogged = function (c, l, d) { var f = Math.min(1, Math.max(0, (d - 6) / (R - 4))); f = f * f * 0.8; return [mix(Math.min(255, c[0] * l), low[0], f), mix(Math.min(255, c[1] * l), low[1], f), mix(Math.min(255, c[2] * l), low[2], f)]; };
  // Four corners of a side: top left, top right, bottom right, bottom left.
  var corners = function (s, x0, y0, z0, x1, y1, z1) { return s === 0 ? [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]] : s === 1 ? [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]] : s === 2 ? [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]] : s === 3 ? [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]] : s === 4 ? [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]] : [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]]; };
  var box = function (x0, y0, z0, x1, y1, z1, c, l, d) { [[0, cam.y > y1], [1, cam.y < y0], [2, cam.z < z0], [3, cam.z > z1], [4, cam.x > x1], [5, cam.x < x0]].forEach(function (q) { if (q[1]) poly(fogged(c, l * SH[q[0]], d), corners(q[0], x0, y0, z0, x1, y1, z1).map(function (p) { return view(p[0], p[1], p[2]); })); }); };
  var small = function (list, x, y, z, l, d, dir) { // boxes, farthest first, turned to one of four ways
    var bs = list.map(function (b) { var a = [b[0] / 8, b[2] / 8, b[3] / 8, b[5] / 8], q = [a[0], a[1], a[2], a[3]]; if (dir === 1) q = [1 - a[3], a[0], 1 - a[1], a[2]]; if (dir === 2) q = [1 - a[2], 1 - a[3], 1 - a[0], 1 - a[1]]; if (dir === 3) q = [a[1], 1 - a[2], a[3], 1 - a[0]]; var r = [x + q[0], y + b[1] / 8, z + q[1], x + q[2], y + b[4] / 8, z + q[3], b[6], b[7] ? 1.1 : l]; r.d = Math.hypot((r[0] + r[3]) / 2 - cam.x, (r[1] + r[4]) / 2 - cam.y, (r[2] + r[5]) / 2 - cam.z); return r; });
    bs.sort(function (a, b) { return b.d - a.d; }).forEach(function (r) { box(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], d); });
  };
  var side = function (b, s, x, y, z, d) {
    var nx = x + (s === 4 ? 1 : s === 5 ? -1 : 0), ny = y + (s === 0 ? 1 : s === 1 ? -1 : 0), nz = z + (s === 3 ? 1 : s === 2 ? -1 : 0), n = B0(nx, ny, nz);
    if (BL[n].opaque || (n === b && !BL[b].opaque)) return; if (b === B.water && s !== 0) return;
    var h = b === B.water ? 0.86 : 1, l = light(nx, ny, nz) * SH[s], vs = corners(s, x, y, z, x + 1, y + h, z + 1).map(function (p) { return view(p[0], p[1], p[2]); });
    if (b === B.hearth || b === B.crystal || b === B.qstone) l = Math.max(l, 0.75);
    if (b === B.glass) { // only the frame, so you can see through
      var e = 0.07, inner = function (u, v) { return lerp(vs, u, v); }; [[0, 0, 1, e], [0, 1 - e, 1, 1], [0, 0, e, 1], [1 - e, 0, 1, 1], [0.2, 0.15, 0.27, 0.5]].forEach(function (q) { poly(fogged(BL[b].c, l, d), [inner(q[0], q[1]), inner(q[2], q[1]), inner(q[2], q[3]), inner(q[0], q[3])]); }); return;
    }
    if (b === B.water) { poly(fogged(mul(BL[b].c, 0.92 + 0.16 * hash(x, z, w.t >> 1)), l, d), vs); return; }
    var tx = tex(b, s); if (!poly(fogged(tx.avg, l, d), vs)) return;
    if (d < 11 && !opt.plain) {
      var N = d < 4 ? 8 : 4, m = N === 8 ? tx.full : tx.half;
      for (var v = 0; v < N; v++) for (var u = 0; u < N;) { var c = m[v * N + u], e2 = u + 1; while (e2 < N && Math.abs(m[v * N + e2][0] - c[0]) + Math.abs(m[v * N + e2][1] - c[1]) + Math.abs(m[v * N + e2][2] - c[2]) < 14) e2++;
        if (Math.abs(c[0] - tx.avg[0]) + Math.abs(c[1] - tx.avg[1]) + Math.abs(c[2] - tx.avg[2]) > 10) poly(fogged(c, l, d), [lerp(vs, u / N, v / N), lerp(vs, e2 / N, v / N), lerp(vs, e2 / N, (v + 1) / N), lerp(vs, u / N, (v + 1) / N)]); u = e2; }
    }
    if (opt.edges && d < 10) poly([0, 0, 0], vs, 2);
  };
  function lerp(vs, u, v) { var o = [0, 0, 0]; for (var i = 0; i < 3; i++) { var a = vs[0][i] + (vs[1][i] - vs[0][i]) * u, b = vs[3][i] + (vs[2][i] - vs[3][i]) * u; o[i] = a + (b - a) * v; } return o; }
  // Farthest blocks first. Counting steps along the grid gives the right order for cubes.
  var order = [], add = function (k, o) { (order[k] = order[k] || []).push(o); };
  for (var z = Math.max(0, cz - R); z <= Math.min(W - 1, cz + R); z++) for (var x = Math.max(0, cx - R); x <= Math.min(W - 1, cx + R); x++) {
    var dx = x + 0.5 - cam.x, dz = z + 0.5 - cam.z, fw = dx * sa - dz * ca, rt = dx * ca + dz * sa, dd = Math.hypot(dx, dz); if (dd > R || (Math.abs(cam.p) < 0.9 && (fw < -1.2 || Math.abs(rt) > fw * 1.1 + 2.6))) continue;
    for (var y = 0; y < H; y++) { var b = cells[x + z * W + y * W * W]; if (b) add(Math.abs(x - cx) + Math.abs(y - cy) + Math.abs(z - cz), [b, x, y, z]); }
  }
  w.ents.forEach(function (e) { if (Math.hypot(e.x - cx, e.z - cz) < R) add(Math.abs(e.x - cx) + Math.abs(e.y - cy) + Math.abs(e.z - cz), [e]); });
  for (var o = order.length - 1; o >= 0; o--) (order[o] || []).forEach(function (q) {
    if (q.length === 1) { var e = q[0], dist = Math.hypot(e.x - cx, e.z - cz), toMe = Math.abs(e.x - cx) > Math.abs(e.z - cz) ? (cx > e.x ? 1 : 3) : (cz > e.z ? 2 : 0); if (e.k !== "nessa" && e.k !== "piper" && e.k !== "bogle" && dist > 2) toMe = (e.x + e.z * 3) % 4; small(FUR[e.k], e.x, e.y, e.z, Math.max(light(e.x, e.y, e.z), e.k === "piper" ? 0.8 : 0), dist, toMe); return; }
    var b = q[0], x = q[1], y = q[2], z = q[3], k = BL[b].key, d = Math.hypot(x + 0.5 - cam.x, y + 0.5 - cam.y, z + 0.5 - cam.z);
    if (SMALL[k]) { small(SMALL[k], x, y, z, light(x, y, z), d, k === "banner" || k === "ladder" ? 0 : (x + z) % 4); return; }
    if (cam.y > y + 1) side(b, 0, x, y, z, d); if (cam.y < y) side(b, 1, x, y, z, d); if (cam.z < z) side(b, 2, x, y, z, d); if (cam.z > z + 1) side(b, 3, x, y, z, d); if (cam.x > x + 1) side(b, 4, x, y, z, d); if (cam.x < x) side(b, 5, x, y, z, d);
  });
  // ---- On top: cross, hearts, food, what you hold, compass
  var rect = function (c, x, y, a, b) { shape(c, [x, y, x + a, y, x + a, y + b, x, y + b]); }, words = function (t, x, y, s, c) { ops.push({ t: t, x: x, y: y, s: s, c: c || [255, 255, 255] }); };
  rect([255, 255, 255], hx - 9, hy - 1.5, 18, 3); rect([255, 255, 255], hx - 1.5, hy - 9, 3, 18);
  var u = Math.max(16, Math.min(30, vw / 32));
  rect([24, 24, 34], 8, 8, u * 7.2, u * 1.4); words(TK.COMPASS[w.f].charAt(0).toUpperCase() + TK.COMPASS[w.f].slice(1), 16, 8 + u, u * 0.9);
  if (w.id && w.id !== 99 && st.mode !== "peaceful") for (i = 0; i < 10; i++) { rect([24, 24, 34], 8 + i * u, vh - u * 3.9, u - 2, u - 2); if (i < st.health) rect([222, 46, 66], 11 + i * u, vh - u * 3.9 + 3, u - 8, u - 8); rect([24, 24, 34], vw - 8 - (i + 1) * u, vh - u * 3.9, u - 2, u - 2); if (i < st.food) rect([226, 160, 70], vw - 5 - (i + 1) * u, vh - u * 3.9 + 3, u - 8, u - 8); }
  var bag = TK.holdables(st), at = Math.max(0, bag.indexOf(st.hand)), from = Math.max(0, Math.min(bag.length - 9, at - 4)), s = u * 2.3, x00 = hx - s * 4.5;
  for (i = 0; i < 9; i++) { var id = bag[from + i], xx = x00 + i * s, yy = vh - s - 6; rect(id && id === st.hand ? [255, 240, 120] : [24, 24, 34], xx, yy, s - 3, s - 3); rect([92, 92, 104], xx + 4, yy + 4, s - 11, s - 11); if (!id) continue;
    var ic = K.PLACE[id] ? tex(K.PLACE[id], 2) : null; if (SMALL[id] || !ic) rect(SMALL[id] ? SMALL[id][SMALL[id].length - 1][6] : { berries: [206, 44, 70], nut: [160, 104, 54], egg: [246, 238, 220], milk: [250, 250, 255], bannock: [214, 170, 104], porridge: [230, 214, 180], cake: [214, 120, 160] }[id] || [200, 200, 200], xx + s * 0.3, yy + s * 0.22, s * 0.36, s * 0.5); else for (var v = 0; v < 4; v++) for (var uu = 0; uu < 4; uu++) rect(ic.half[v * 4 + uu], xx + s * 0.2 + uu * s * 0.14, yy + s * 0.18 + v * s * 0.14, s * 0.15, s * 0.15);
    if (w.id !== 99) words(String(st.inv[id]), xx + 6, yy + s - 9, u * 0.8); }
  if (st.hand) words(K.ITEMS[st.hand].charAt(0).toUpperCase() + K.ITEMS[st.hand].slice(1), x00 + 4, vh - u * 4.3, u * 0.9);
  return ops;
}
return { scene: scene, camera: camera, between: between };
})();
