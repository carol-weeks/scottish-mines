// SPDX-License-Identifier: AGPL-3.0-or-later
// A robot that plays Scottish Mines with the same keys and choices a person has.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
function makeRobot(TK, TKW, TK_TRIVIA, st, opts) {
  opts = opts || {}; var B = TKW.B, keys = 0, log = [], self = {};
  var ok = function (c, m) { if (!c) throw new Error(m + " (level " + st.cur + ", page " + st.page + ", last: " + log.slice(-4).join(" // ") + ")"); };
  var page = function () { return TK.view(st); };
  var key = self.key = function (k) { keys++; ok(keys < 60000, "too many keys"); var o = opts.key ? opts.key(k) : TK.worldKey(st, k); (o && o.msgs || []).forEach(function (m) { if (m.text) log.push(k + ": " + m.text); }); return o; };
  var choose = self.choose = function (re) { var p = page(), i = p.choices.findIndex(function (c) { return re.test(c.label); }); ok(i >= 0, "no choice " + re + " in: " + p.choices.map(function (c) { return c.label; }).join(" | ")); if (opts.choose) opts.choose(i, p); else p.choices[i].go(); log.push("chose " + p.choices[i].label); };
  var back = function () { if (st.page !== "world") { var p = page(); if (opts.back) opts.back(p); else p.back(); } };
  self.answer = function (right) { var q = st.q, i = q.o.indexOf(right === false ? 3 : 2); if (opts.choose) opts.choose(i, page()); else page().choices[i].go(); };
  var w = function () { return TK.world(st); };
  var find = self.find = function (k) { key("find"); var name = k.charAt(0) === "*" ? TKW.MOBS[k.slice(1)].name : TKW.BLOCKS[B[k]].name, p = page(), c = p.choices.find(function (c) { return c.label.toLowerCase().indexOf(name.toLowerCase() + ",") === 0; }); if (!c) { back(); return false; } var far = /no way there yet/.test(c.label); choose(new RegExp("^" + name + ",", "i")); return !far; };
  var goTo = self.goTo = function (k) { if (walkTo(k)) return true; if (!st.cur || (st.cur === 2 && (k === "gate" || k === "qstone"))) return false; self.unstick(); return walkTo(k); };
  var walkTo = function (k) { for (var t = 0; t < 25; t++) { if (!find(k)) return false; for (var j = 0; j < 12; j++) { var o = key("journey"), last = o.msgs.map(function (m) { return m.text; }).join(" "); if (/in front of you|under your feet/.test(last)) return true; if (/cannot walk|Choose something/.test(last)) break; fight(); } } return false; };
  self.unstick = function () { key("menu"); choose(/I am stuck/); };
  var fight = function () { for (var i = 0; i < 12; i++) { var f = TK.facing(w()); if (f.mob && f.mob.k === "bogle") key("dig"); else { var e = w().ents.find(function (e) { return e.k === "bogle" && Math.abs(e.x - w().x) + Math.abs(e.z - w().z) === 1 && Math.abs(e.y - w().y) <= 1; }); if (!e) return; var d = [0, 1, 2, 3].find(function (d) { return w().x + TK.DIRS[d][0] === e.x && w().z + TK.DIRS[d][1] === e.z; }), g = 0; while (w().f !== d && g++ < 4) key("right"); } } };
  var make = self.make = function (id) {
    var r = TKW.RECIPES.find(function (r) { return r.id === id; }), g = 0;
    for (var pass = 0; pass < 6; pass++) Object.keys(r.need).forEach(function (k) { get(k, r.need[k]); });
    if (r.at) near(r.at);
    for (var p2 = 0; p2 < 3; p2++) Object.keys(r.need).forEach(function (k) { get(k, r.need[k]); });
    if (r.at) near(r.at);
    key("craft"); var before = TK.has(st, id); choose(new RegExp("^" + (r.n > 1 ? r.n + " " : "") + TKW.ITEMS[id].replace("planks", "planks") + "|^" + r.n + " " + (TKW.PLURAL[id] || TKW.ITEMS[id] + "s") + ",", "i")); ok(TK.has(st, id) > before, "made " + id); back();
  };
  var near = function (b) {
    for (var t = 0; t < 4; t++) {
      var f = TK.finder(st, w())[b]; if (f && !f.far && goTo(b)) return;
      if (!TK.has(st, b)) make(b);
      hold(b); for (var i = 0; i < 40; i++) { key("looklevel"); if (TK.has(st, b)) { var o = key("place"); if (/You put down/.test(o.msgs.map(function (m) { return m.text; }).join())) return; } key(i % 5 === 4 ? "back" : "right"); }
    }
    ok(false, "could not get near " + b);
  };
  var hold = self.hold = function (id) { if (st.hand === id) return; key("pack"); choose(new RegExp("^Hold .*(" + TKW.ITEMS[id] + "|" + (TKW.PLURAL[id] || "-") + ")", "i")); ok(st.hand === id, "holding " + id + ", not " + st.hand); };
  var SRC = { log: "log", stone: "stone", coal: "coal", iron: "iron", gold: "gold", crystal: "crystal", slate: "slate", sand: "sand", berries: "bush", oats: "oats", heather: "heather", thistle: "thistle", wool: "*sheep", milk: "*cow", egg: "*hen" }, TIER = { stone: 1, coal: 1, slate: 1, iron: 2, gold: 3, crystal: 3 };
  var get = self.get = function (id, n) {
    var g = 0;
    while (TK.has(st, id) < n) {
      ok(g++ < 80, "getting " + n + " " + id);
      if (SRC[id]) {
        if (TIER[id] > TK.tier(st)) make("pick" + TIER[id]);
        if (!goTo(SRC[id])) {
          // Nothing you can walk to: dig down and look for more under the ground, as a person would.
          ok(TK.tier(st) >= 1, "no " + id + " to be found"); key("lookdown"); key("lookdown"); key("dig"); key("dig"); key("looklevel"); for (var i = 0; i < 6; i++) { key("dig"); key("dig"); key("forward"); } ok(g < 30, "no way to " + id); continue;
        }
        if (SRC[id].charAt(0) === "*") { if (w().ents.some(function (e) { return e.shorn > w().t; })) for (var q = 0; q < 30; q++) key(q % 2 ? "back" : "forward"), 0; goTo(SRC[id]); key("use"); } else { key("dig"); fight(); }
      } else make(id);
    }
  };
  var bridgeTo = self.bridgeTo = function (k) { // walk straight north over water, building
    for (var t = 0; t < 60; t++) { var f = TK.finder(st, w())[k]; if (f && !f.far) return; ok(goTo("water"), "water"); while (w().f !== 0) key("right"); key("looklevel"); var guard = 0;
      if (st.cur === 2) for (var sx = 0; sx < 40 && w().x !== 15; sx++) { var ox = w().x; key(ox < 15 ? "sideright" : "sideleft"); if (w().x === ox) { key("back"); key("back"); } } // in line with the gate
      while (guard++ < 12) { var fz = TK.get(w(), w().x, w().y - 1, w().z - 1); if (fz !== B.water) break; if (!["planks", "dirt", "stone", "castle"].some(function (i) { return TK.has(st, i); })) get("log", 1), make("planks"); hold(["dirt", "stone", "planks", "castle"].find(function (i) { return TK.has(st, i); })); while (w().look > -1) key("lookdown"); key("place"); key("looklevel"); key("forward"); }
      if (guard < 2) { key("sideright"); } }
    ok(false, "no bridge");
  };
  self.stoneOnce = function () { if (st.cur === 2 && !goTo("qstone")) bridgeTo("qstone"); ok(goTo("qstone"), "a question stone"); key("use"); ok(st.page === "question", "the stone asks"); self.answer(true); ok(/right|yes|well|spot/i.test(st.note), "right answer"); choose(/Back to the world/); };
  self.doGoal = function (g) {
    var k = g.k, id = k.split(":")[1], guard = 0;
    while (!TK.goalDone(st, g)) {
      ok(guard++ < 40, "goal " + g.text); if (st.food < 5 && ["berries", "bannock", "nut", "milk", "egg"].some(function (f) { return TK.has(st, f); })) key("eat");
      if (/^get:/.test(k)) get(id, TK.has(st, id) + 1);
      else if (/^make:/.test(k)) make(id);
      else if (/^place:/.test(k) || k === "bridge") {
        if (k === "bridge") { bridgeTo("gate"); continue; }
        get(id, 1); hold(id); key("looklevel"); for (var i = 0; i < 12; i++) { var o = key("place"); if (/You put down/.test(o.msgs.map(function (m) { return m.text; }).join())) break; key(i % 5 === 4 ? "back" : "right"); }
      } else if (k === "stone") self.stoneOnce();
      else if (k === "shoo") { ok(goTo("*bogle"), "a bogle"); fight(); }
      else if (k === "feed") { get("berries", 1); ok(goTo("*nessa"), "Nessa"); key("use"); }
      else if (k === "ring") { if (!TK.has(st, "bell") && !(TK.finder(st, w()).bell)) make("bell"); if (TK.has(st, "bell")) near("bell"); ok(goTo("bell"), "the bell"); key("use"); }
      else if (k === "high") { ok(goTo("ladder"), "a ladder"); key("looklevel"); key("forward"); for (var h = 0; h < 8; h++) key("jump"); }
      else ok(false, "goal kind " + k);
    }
  };
  self.gate = function () { if (!goTo("gate")) { bridgeTo("gate"); ok(goTo("gate"), "the gate"); } key("use"); ok(st.page === "gate", "the Gatekeeper"); choose(/ready|Yes, ask/); var g = 0; while (st.page === "question" || st.page === "answer") { ok(g++ < 40, "quiz"); if (st.page === "question") self.answer(true); else choose(/Next question|Hear how/); } };
  self.level = function (id) { ok(st.page === "intro", "intro of level " + id); choose(/^(Begin|Go on)$/); TKW.levelOf(id).goals.forEach(self.doGoal); self.gate(); ok(st.page === "levelend", "level " + id + " is finished"); };
  self.tutorial = function () {
    key("forward"); key("forward"); key("back"); key("left"); key("right"); key("look"); key("scan"); ok(find("log"), "a tree"); key("journey"); get("log", 2); make("planks"); key("next"); hold("planks");
    for (var i = 0; i < 8 && (w().n.placed || 0) < 2; i++) { key("place"); key("right"); } key("lookdown"); self.stoneOnce(); ok(st.tut.i === TK.TUT.length - 1, "last lesson, not " + st.tut.i); self.gate(); ok(st.page === "tutend" && !st.tut, "tutorial done");
  };
  self.count = function () { return keys; }; self.log = log; return self;
}
if (typeof module !== "undefined") module.exports = makeRobot;
