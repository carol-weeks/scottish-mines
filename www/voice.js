// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines: the voices on Windows and Android. The app around this page makes each sentence with
// Piper voices (AppNative.make), and they are played here one after another. In a plain web browser,
// the voice of the device talks instead. TKSpeech.split is also used by the Linux app.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var TKSpeech = (function () {
// Short pieces, so that the first words come quickly. parts: text, or a list of [who, words].
function split(parts) {
  var out = []; (typeof parts === "string" ? [["narrator", parts]] : parts).forEach(function (p) {
    String(p[1]).replace(/([.!?])\s+/g, "$1\n").split(/\n+/).forEach(function (s) {
      s = s.trim(); if (!/[A-Za-z0-9]/.test(s)) return;
      var last = out[out.length - 1]; if (last && last.who === p[0] && (last.text.length < 12 || /^\d+:$/.test(last.text)) && last.text.length + s.length < 90) { last.text += " " + s; return; }
      while (s.length > 180) { var c = s.lastIndexOf(", ", 170); if (c < 30) c = s.lastIndexOf(" ", 170); if (c < 30) break; out.push({ who: p[0], text: s.slice(0, c + 1).trim() }); s = s.slice(c + 1).trim(); }
      out.push({ who: p[0], text: s });
    });
  });
  // Said the way people say it.
  out.forEach(function (o) { o.text = o.text.replace(/^(\d+): /, "$1. ").replace(/(\s)(\d+): /g, "$1$2. "); if (/[A-Za-z0-9]$/.test(o.text)) o.text += "."; });
  return out;
}
var id = 0, queue = [], player = null, playing = null, native = null;
function setup(n) { native = n; if (n.onVoice) n.onVoice(function (i, wav, ms) { got(i, wav ? URL.createObjectURL(new Blob([wav], { type: "audio/wav" })) : "", ms); }); else window.appVoice = got; player = new Audio(); player.addEventListener("ended", done); player.addEventListener("error", function () { if (playing) done(); }); }
function got(i, url) { var q = queue.filter(function (q) { return q.id === i; })[0]; if (!q) { free(url); return; } q.url = url; q.ready = true; next(); }
function free(url) { if (!url) return; if (/^blob:/.test(url)) URL.revokeObjectURL(url); else if (native.free) native.free(url); }
function done() { var p = playing; playing = null; if (p) { free(p.url); said.push(p.text); if (said.length > 200) said.shift(); } next(); }
var said = [];
function next() { if (playing || !queue.length || !queue[0].ready) return; playing = queue.shift(); if (!playing.url) { failed++; playing = null; next(); return; } player.src = playing.url; player.preservesPitch = false; player.playbackRate = playing.pitch; var p = player.play(); if (p && p.catch) p.catch(function () { if (playing) done(); }); }
var failed = 0;
function stop() { if (!native) return; native.drop(id); queue.forEach(function (q) { free(q.url); }); queue = []; if (playing) { var p = playing; playing = null; player.pause(); free(p.url); } }
function say(parts, urgent, rate) { if (urgent) stop(); split(parts).forEach(function (s) { var deep = s.who === "keeper" ? 0.88 : 1, q = { id: ++id, text: s.text, pitch: deep, ready: false, url: "" }; queue.push(q); native.make(q.id, s.who === "narrator" ? "narrator" : "man", rate / deep, s.text); }); }
return { split: split, setup: setup, say: say, stop: stop, said: said, state: function () { return { waiting: queue.length, playing: !!playing, failed: failed }; } };
})();
