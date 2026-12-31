// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines for phones (Android), Windows and web browsers (iPhone too).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The game and sounds are the same files the Linux app uses.
"use strict";
const NAME = TK.APP_NAME;
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const KEY = "scottishmines";
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.users) return v; } catch (e) { /* none yet */ } return { last: null, users: {} }; }
const P = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch (e) { say("Could not save. The storage for this app may be full.", true); return false; } }
const READER = !!(native && native.isScreenReaderOn && native.isScreenReaderOn());
const DEFAULTS = { speech: true, rate: 1, sounds: true, effectsVolume: 80, big: false, contrast: false, smooth: true, edges: false };
function fillSettings(s) { s = s || {}; for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k]; for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k]; return s; }
let carry = null; // a guest's game, on its way into a profile
let user = null, signedIn = false, S = fillSettings({}), guestGame = null;
function storyOf() { const u = user ? P.users[user] : null; if (!u) return guestGame; u.game = TK.fixState(u.game); return u.game; }
function setStory(st) { const u = user ? P.users[user] : null; if (u) { u.game = st; persist(); } else guestGame = st; }
async function hashPin(pin, salt) {
  const text = salt + ":" + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "f" + h.toString(16);
}

// ---- Speech: the host's voice (the device's voice) reads every screen, unless turned off.
let lastText = "", lastSaid = "", alt = false;
const PIPER = !!(native && native.make); if (PIPER) TKSpeech.setup(native);
function speak(parts, urgent) {
  if (!S.speech || !parts) return;
  if (PIPER) TKSpeech.say(parts, urgent, S.rate);
  else if (window.speechSynthesis) { if (urgent) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(TKSpeech.split(parts).map(x => x.text).join(" ")); u.rate = S.rate; u.lang = "en-GB"; speechSynthesis.speak(u); }
}
// parts: who says what, when more than the storyteller talks. While our voice is on, a screen reader
// does not read the message line as well, so nobody hears everything twice.
function say(text, urgent, parts) {
  if (!text) return;
  lastText = text; lastSaid = parts || text; alt = !alt;
  $("status").setAttribute("aria-live", S.speech ? "off" : "polite"); $("status").setAttribute("role", S.speech ? "presentation" : "status");
  $("status").textContent = text + (alt ? "" : " ");
  speak(lastSaid, urgent);
}
function saidOf(scr, greet) { return (greet ? [["narrator", greet]] : []).concat(scr.said || [["narrator", scr.text]]); }
function hush() { if (PIPER) TKSpeech.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }

// ---- Sound: every effect is made by the app (48,000 Hz stereo).
let ac = null; const buffers = {};
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SK.SOUND_RATE }); } catch (e) { try { ac = new AudioContext(); } catch (e2) { ac = null; } } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
function playSound(name, vol, pan) {
  if (!S.sounds || !audio()) return;
  if (!buffers[name]) { const b = SK.makeSound(name), buf = ac.createBuffer(2, b.l.length, SK.SOUND_RATE); buf.copyToChannel(b.l, 0); buf.copyToChannel(b.r, 1); buffers[name] = buf; }
  const src = ac.createBufferSource(); src.buffer = buffers[name]; const g = ac.createGain(); g.gain.value = (vol === undefined ? 1 : vol) * S.effectsVolume / 100; src.connect(g); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(ac.destination); } else g.connect(ac.destination); src.start();
}
function applyLooks() { document.body.classList.toggle("contrast", !!S.contrast); document.body.classList.toggle("big", !!S.big); }

// ---- Building pages -----------------------------------------------------------------------
const TABS = [["story", "Play"], ["journal", "Records"], ["account", "Sign In and Save Progress"], ["settings", "Settings"], ["about", "About"]];
let backFn = null, pageId = "", keyFn = null, timers = [];
function clearTimers() { timers.forEach(t => clearTimeout(t)); timers = []; }
function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
function el(tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); }
  for (const kid of kids || []) if (kid) e.appendChild(kid);
  return e;
}
function btn(label, fn, desc, aria) {
  const b = el("button", { type: "button", text: label });
  if (aria || desc) b.setAttribute("aria-label", (aria || label) + (desc ? ". " + desc : ""));
  b.addEventListener("click", () => { audio(); playSound("click", 0.5); fn(); });
  return b;
}
const p_ = (text, cls) => el("p", { text: text, cls: cls || "" });
const reading = (text, label) => el("div", { cls: "reading", tabindex: "-1", role: "region", "aria-label": label || "Text", text: text });
function nav(current) {
  const n = el("nav", { "aria-label": "Tabs" });
  TABS.forEach(([id, label]) => { const b = btn(label, () => openTab(id)); if (id === current) { b.setAttribute("aria-current", "page"); b.className = "current"; } n.appendChild(b); });
  return n;
}
function page(id, title, kids, focus, back, tab) {
  clearTimers(); leaveWorld(); keyFn = null;
  pageId = id; backFn = back || null;
  const m = $("main"); m.innerHTML = "";
  if (tab !== null && signedIn) m.appendChild(nav(tab || ""));
  const h = el("h1", { text: title, tabindex: "-1" }); m.appendChild(h);
  for (const k of kids) if (k) m.appendChild(k);
  document.title = title + " - " + NAME; (focus || h).focus(); window.scrollTo(0, 0);
}
function openTab(id) { if (!signedIn) return; ({ story: () => storyPage(), journal: () => journalPage(), account: () => accountPage(), settings: () => settingsPage(), about: () => helpPage(() => storyPage()) })[id](); }

// ---- Sign in ------------------------------------------------------------------------------------
function signInPage(first) {
  user = null; signedIn = false;
  const names = Object.keys(P.users).sort((a, b) => (b === P.last) - (a === P.last) || a.localeCompare(b));
  const people = names.map(n => btn(n, () => signIn(n), (P.users[n].salt ? "Has a password. " : "") + (P.users[n].game && P.users[n].game.name ? "Builder: " + P.users[n].game.name : "No game yet"), "Sign in as " + n));
  const fresh = btn("New profile", () => newProfilePage(), "Make a profile so your game is saved");
  page("signin", "Welcome to " + NAME, [p_(names.length ? "Who is playing today? Choose your name. Your game and settings are saved for you." : "Make a profile to save your game, or play as a guest."),
    ...people, fresh, btn("Play as a guest", () => useProfile(null), "Nothing is saved"), btn("Help", () => helpPage(() => signInPage()))], people[0] || fresh, null, null);
  playSound("hello");
  say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new profile, or play as a guest.", true);
}
function whichGame(n, g) {
  const old = P.users[n].game, a = btn("Open the saved game: " + old.name + ", level " + old.best, () => storyPage()), b = btn("Keep the game I just played: " + g.name + ", level " + g.best, () => { setStory(g); storyPage("Saved for " + n + "."); });
  page("which", "Which game?", [p_(n + " already has a saved game. Which one do you want? The other one will be gone if you keep the new one."), a, b], a, () => storyPage(), "account");
  say(n + " already has a saved game. Open the saved game, or keep the game you just played? If you keep the new one, it replaces the saved one.", true);
}
function signIn(n) {
  const u = P.users[n]; if (!u.salt) { useProfile(n); return; }
  const inp = el("input", { type: "password", id: "pw", autocomplete: "current-password" });
  const go = async () => { if (await hashPin(inp.value, u.salt) === u.hash) useProfile(n); else { playSound("wrong"); say("That password is not right. Try again.", true); inp.value = ""; inp.focus(); } };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("password", "Password for " + n, [el("label", { for: "pw", text: "Password" }), inp, btn("Sign in", go), btn("Back", () => signInPage())], inp, () => signInPage(), null);
  say("Type the password for " + n + ", then press Sign in.", true);
}
function newProfilePage(keepGuest, made) {
  const name = el("input", { type: "text", id: "nm", maxlength: "30", autocomplete: "off" }), pw = el("input", { type: "password", id: "p1" }), pw2 = el("input", { type: "password", id: "p2" });
  const back = () => (made ? storyPage() : signedIn ? accountPage() : signInPage());
  const make = btn("Make my profile", async () => {
    const n = name.value.trim(); let err = "";
    if (!n) err = "Type your name first."; else if (Object.keys(P.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + "."; else if (pw.value !== pw2.value) err = "The two passwords are not the same.";
    if (err) { playSound("wrong"); say(err, true); return; }
    const salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : "";
    P.users[n] = { salt: salt, hash: salt ? await hashPin(pw.value, salt) : "", settings: fillSettings({}), game: keepGuest && !user ? guestGame : null };
    if (made) { persist(); playSound("hello"); made(n); return; }
    user = n; persist(); useProfile(n, true);
  });
  page("newprofile", "New profile", [el("label", { for: "nm", text: "Your name" }), name, el("label", { for: "p1", text: "Password (you can leave it empty)" }), pw, el("label", { for: "p2", text: "Type the password again" }), pw2, make, btn("Back", back)], name, back, null);
  say("Make a new profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
}
function useProfile(n, fresh) {
  user = n; signedIn = true;
  if (n) { const u = P.users[n]; u.settings = fillSettings(u.settings); u.game = TK.fixState(u.game); S = u.settings; P.last = n; persist(); }
  else { S = fillSettings({}); guestGame = null; }
  applyLooks(); playSound("hello");
  if (carry) { const g = carry; carry = null; if (n && !fresh) { if (!P.users[n].game || !P.users[n].game.name) setStory(g); else { whichGame(n, g); return; } } }
  storyPage(n ? (fresh ? "Welcome, " + n + "!" : "Welcome back, " + n + "!") : "Hi, guest! Your game is not saved yet. Choose Sign In and Save Progress to keep it.");
}

// ---- Game: every page comes from TK.view(st); the block world has its own page -------------------------
let st = null, shown = null;
function storyPage(greet) {
  const g = storyOf();
  if (g && g.name) { play(g, greet); return; }
  beginNew(greet);
}
function beginNew(greet) { const g = TK.newState((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0); setStory(g); play(g, greet); }
function confirmNew() {
  const g = storyOf(), no = btn("No, keep " + g.name, () => accountPage());
  page("new", "Start over?", [p_("This replaces " + g.name + "'s game, with everything you built, all levels and all badges. It cannot be undone."), no, btn("Yes, start over", () => beginNew())], no, () => accountPage(), "account");
  say("Start over? This replaces " + g.name + "'s game. Choose No or Yes.", true);
}
function play(g, greet) { st = g; showScreen(TK.view(st), greet); }
// Every choice changes the game, and the game is saved right away.
function act(fn) {
  let next;
  try { next = fn(); } catch (e) { say("Something went wrong: " + e.message, true); return; }
  setStory(st); showScreen(next);
}
// Some choices belong to the app: signing in, and saving.
function pick(c) { if (c.app === "account") accountPage(); else if (c.app === "save") saveNow(); else act(() => c.go()); }
function saveNow() {
  if (!signedIn) return;
  if (!user) { if (st) setStory(st); accountPage(); return; }
  if (st) setStory(st); unsaved = 0; const okSaved = persist(); playSound(okSaved ? "badge" : "wrong"); if (okSaved) say("Your progress is saved, " + user + ".", true);
}
function showScreen(scr, greet) {
  shown = scr;
  if (scr.world) return worldPage(scr, greet);
  const kids = [reading(scr.text, "Text")];
  let focus = null;
  if (scr.input) {
    const inp = el("input", { type: "text", id: "answer", maxlength: "30", autocomplete: "off" });
    const send = () => { if (!inp.value.trim()) { say("Type something first.", true); inp.focus(); return; } const v = inp.value; act(() => scr.input.go(v)); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); send(); } });
    kids.push(el("label", { for: "answer", text: scr.input.label }), inp, btn("Enter", send));
    focus = inp;
  }
  const bs = scr.choices.map((c, i) => btn((i < 9 ? (i + 1) + ". " : (i === 9 ? "0. " : "")) + c.label, () => pick(c)));
  kids.push(...bs);
  kids.push(btn("Hear it again", () => say(scr.text, true, scr.said), "Key R"));
  page("game", scr.title, kids, focus || bs[0], scr.back ? () => act(scr.back) : () => say(st.page === "hub" ? "This is the main menu. Your game is saved." : "Choose one of the answers.", true), "story");
  keyFn = e => {
    const n = e.key === "0" ? 10 : parseInt(e.key, 10);
    if (n >= 1 && n <= Math.min(10, scr.choices.length)) { playSound("click", 0.5); pick(scr.choices[n - 1]); return true; }
    if (e.key === "r" || e.key === "R") { say(scr.text, true, scr.said); return true; }
    return false;
  };
  if (scr.sound) playSound(scr.sound);
  if (/You earned the badge/.test(scr.text)) later(900, () => playSound("badge"));
  say((greet ? greet + " " : "") + scr.text, true, saidOf(scr, greet));
}
// ---- The block world: a picture to look at, and one key or button for each move.
const WORLD_KEYS = [["forward", "Walk forward", "Up arrow or W"], ["back", "Walk back", "Down arrow or S"], ["left", "Turn left", "Left arrow"], ["right", "Turn right", "Right arrow"], ["dig", "Dig, or shoo", "X"], ["place", "Put down", "P"], ["use", "Use, open or talk", "Enter"], ["jump", "Climb or jump", "Space"],
  ["find", "Finder", "N"], ["journey", "Walk to target", "J"], ["beacon", "Where is my target", "B"], ["look", "Look around", "L"], ["scan", "What is near", "R"], ["where", "Where am I", "I"], ["pack", "My pack", "E"], ["craft", "Craft", "C"], ["prev", "Hold previous", "Comma"], ["next", "Hold next", "Period"],
  ["goals", "Goals", "G"], ["hint", "Hint", "T"], ["cue", "What can I do here", "O"], ["health", "Health and food", "H"], ["eat", "Eat", "F"], ["question", "Hamish's question", "Q"], ["sideleft", "Step left", "A"], ["sideright", "Step right", "D"], ["lookup", "Look up", "Page Up"], ["lookdown", "Look down", "Page Down"], ["looklevel", "Look ahead", "Home"], ["down", "Climb down", "Z"], ["menu", "Game menu", "Escape"]];
const FREE_KEYS = [["builder", "Builder's book", "K"], ["fly", "Fly", "V"]];
const KEYMAP = { ArrowUp: "forward", w: "forward", ArrowDown: "back", s: "back", ArrowLeft: "left", ArrowRight: "right", a: "sideleft", d: "sideright", x: "dig", p: "place", Enter: "use", " ": "jump", z: "down", v: "fly", n: "find", j: "journey", b: "beacon", l: "look", r: "scan", i: "where",
  PageUp: "lookup", PageDown: "lookdown", Home: "looklevel", e: "pack", c: "craft", ",": "prev", ".": "next", g: "goals", t: "hint", h: "health", f: "eat", q: "question", k: "builder", o: "cue" };
let canvas = null, hudLine = null, camNow = null, frame = 0, unsaved = 0;
function leaveWorld() { if (frame) cancelAnimationFrame(frame); frame = 0; if (unsaved) { unsaved = 0; setStory(st); } canvas = null; }
function paint(cam) {
  if (!canvas) return;
  const g = canvas.getContext("2d"), vw = canvas.width, vh = canvas.height;
  for (const o of TKS.scene(st, vw, vh, cam, { edges: S.edges || S.contrast })) {
    if (o.t !== undefined) { g.font = "bold " + Math.round(o.s) + "px sans-serif"; g.lineWidth = 4; g.strokeStyle = "#000"; g.strokeText(o.t, o.x, o.y); g.fillStyle = "#fff"; g.fillText(o.t, o.x, o.y); continue; }
    const p = o.p; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath();
    const c = "rgb(" + o.c.join(",") + ")"; if (o.line) { g.strokeStyle = c; g.lineWidth = o.line; g.stroke(); } else { g.fillStyle = c; g.fill(); }
  }
}
// Glide from the last place to the new one.
function glide() {
  const to = TKS.camera(TK.world(st)), from = camNow || to; camNow = to; if (frame) cancelAnimationFrame(frame); frame = 0;
  const far = Math.hypot(to.x - from.x, to.z - from.z), t0 = performance.now(), ms = far > 2 ? 0 : 150;
  if (!S.smooth || !ms || (from.x === to.x && from.y === to.y && from.z === to.z && from.a === to.a && from.p === to.p)) { paint(to); return; }
  const step = now => { const t = Math.min(1, (now - t0) / ms); paint(TKS.between(from, to, Math.max(0, t))); frame = t < 1 && canvas ? requestAnimationFrame(step) : 0; }; frame = requestAnimationFrame(step);
}
function worldDo(k) {
  audio(); if (!canvas) return;
  let out; try { out = TK.worldKey(st, k); } catch (e) { say("Something went wrong: " + e.message, true); return; }
  if (out.steps) for (let i = 1; i < out.steps; i++) setTimeout(() => playSound("step_grass", 0.6), i * 95);
  let wait = 0; for (const m of out.msgs) if (m.sound) { const v = m.vol, s = m.sound, p = m.pan; if (wait) setTimeout(() => playSound(s, v, p), wait); else playSound(s, v, p); if (!/^step_|ping|wind|bird/.test(s)) wait += 180; }
  const text = out.msgs.map(m => m.text).filter(Boolean).join(" ");
  if (out.page) { setStory(st); unsaved = 0; camNow = null; showScreen(TK.view(st), text); return; }
  if (++unsaved >= 8) { unsaved = 0; setStory(st); }
  glide(); hudLine.textContent = TK.hud(st);
  if (text) say(text, true);
}
function worldPage(scr, greet) {
  const free = st.cur === 99, c = el("canvas", { "aria-hidden": "true" });
  const area = el("div", { id: "world", role: "application", tabindex: "0", "aria-label": "The castle world. Arrow keys walk and turn. T is a hint, F1 is help, and Escape is the game menu." }, [c]);
  const hud = el("p", { cls: "reading", id: "hud", text: TK.hud(st) });
  const pads = el("div", { cls: "pads", role: "group", "aria-label": "Moves" }, (free ? FREE_KEYS.concat(WORLD_KEYS) : WORLD_KEYS).map(([k, label, key]) => { const b = el("button", { type: "button", text: label }); b.appendChild(el("small", { text: " (" + key + ")" })); b.addEventListener("click", () => worldDo(k)); return b; }));
  page("game", scr.title, [area, hud, pads], area, () => worldDo("menu"), "story");
  canvas = c; hudLine = hud; sizeCanvas();
  area.addEventListener("click", () => area.focus());
  keyFn = e => {
    const onButton = document.activeElement && document.activeElement.tagName === "BUTTON"; if (onButton && (e.key === "Enter" || e.key === " ")) return false;
    const k = /^[1-9]$/.test(e.key) ? "hold" + e.key : KEYMAP[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return false; worldDo(k); return true;
  };
  const g2 = TK.greeting(st); setStory(st);
  say([greet, g2 || scr.text].filter(Boolean).join(" "), true);
}
function sizeCanvas() { if (!canvas) return; const w = canvas.parentElement.clientWidth || 640; canvas.width = Math.min(1100, Math.max(300, w)); canvas.height = Math.round(Math.min(canvas.width * 0.62, Math.max(240, window.innerHeight * 0.6))); camNow = TKS.camera(TK.world(st)); paint(camNow); }
window.addEventListener("resize", sizeCanvas);
window.addEventListener("pagehide", () => { if (st) setStory(st); });
// ---- Records ----------------------------------------------------------------------------------------
function journalPage() {
  const g = storyOf();
  const text = g && g.name ? TK.journal(g) : "No builder yet. Start the game to make one.";
  const body = reading(text, "Records");
  page("journal", "Records", [body, btn("Back to the game", () => storyPage())], body, () => storyPage(), "journal");
  say("Records. " + (g && g.name ? g.name + ", " + TK.rankOf(g.xp) + ". " : "") + "The records have focus.", true);
}
// ---- Sign in tab, settings, help ----------------------------------------------------------------------
function accountPage() {
  const items = [];
  let text;
  if (user) {
    const g = storyOf();
    persist(); text = "You are signed in as " + user + ", and your progress is saved. Your game also saves by itself while you play. Control and S saves at any time." + (g && g.name ? " Your builder is " + g.name + "." : "");
    items.push(p_(text), btn("Save my progress now", () => saveNow()), btn("Change my password", () => passwordPage()), btn("Switch profile", () => signInPage()), btn("Make a new profile", () => newProfilePage()));
    if (g && g.name) items.push(btn("Start over with a new builder", () => confirmNew()));
  } else {
    text = "You are a guest, so your game is not saved yet. Sign in, or make a profile, and you keep this game.";
    items.push(p_(text), btn("Make a profile and keep my game", () => newProfilePage(true)), btn("Sign in to a profile I already have", () => { carry = guestGame && guestGame.name ? guestGame : null; signInPage(); }));
  }
  items.push(p_("Your game is kept on this device only, in this app's own storage. Nothing is sent anywhere."));
  page("account", "Sign In and Save Progress", items, items[1], () => storyPage(), "account");
  say("Sign In and Save Progress. " + text, true);
}
function passwordPage() {
  const u = P.users[user], old = el("input", { type: "password", id: "op" }), pw = el("input", { type: "password", id: "np" }), pw2 = el("input", { type: "password", id: "np2" });
  const ok = btn("Change password", async () => {
    if (u.salt && await hashPin(old.value, u.salt) !== u.hash) { playSound("wrong"); say("The old password is not right.", true); return; }
    if (pw.value !== pw2.value) { playSound("wrong"); say("The two new passwords are not the same.", true); return; }
    u.salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : ""; u.hash = u.salt ? await hashPin(pw.value, u.salt) : "";
    persist(); accountPage(); say(u.salt ? "Your new password is saved." : "Your password is removed.", true);
  });
  page("password2", "Change my password", (u.salt ? [el("label", { for: "op", text: "Old password" }), old] : []).concat([el("label", { for: "np", text: "New password (empty for none)" }), pw, el("label", { for: "np2", text: "Type the new password again" }), pw2, ok, btn("Back", () => accountPage())]), u.salt ? old : pw, () => accountPage(), "account");
  say("Change your password.", true);
}
// Voice cues belong to the game that is saved, so they need a builder.
function cueButton() { const g = storyOf(); return g && g.name ? btn("Voice cues, help that comes by itself: " + TK.CUEWORD[g.cues] + ". Change it", () => { TK.nextCues(g); setStory(g); settingsPage(true); }) : null; }
function settingsPage(onCues) {
  const cue = cueButton();
  const check = (key, label, after) => { const c = el("input", { type: "checkbox", id: "s_" + key }); c.checked = !!S[key]; c.addEventListener("change", () => { S[key] = c.checked; persist(); if (after) after(); playSound("click"); }); return el("label", {}, [c, document.createTextNode(" " + label)]); };
  const range = (key, label, lo, hi, step) => { const r = el("input", { type: "range", id: "s_" + key, min: lo, max: hi, step: step }); r.value = S[key]; r.addEventListener("change", () => { S[key] = parseFloat(r.value); persist(); }); return el("label", {}, [document.createTextNode(label + " "), r]); };
  const first = check("speech", "Voice (reads every page and every move)");
  page("settings", "Settings", [first, range("rate", "Voice speed", 0.5, 2.5, 0.1), cue, check("sounds", "Sound effects"), range("effectsVolume", "Effects volume", 0, 100, 5),
    check("big", "Large text", applyLooks), check("contrast", "High contrast", applyLooks), check("edges", "Black lines around the blocks"), check("smooth", "Smooth movement in the picture"), p_(user ? "Settings are saved for " + user + "." : "You are a guest: settings are not saved."), btn("Help", () => helpPage(() => settingsPage()))], onCues && cue || first.querySelector("input"), () => storyPage(), "settings");
  say(onCues ? "Voice cues: " + TK.CUEWORD[storyOf().cues] + "." : "Settings. Voice, sounds and looks.", true);
}
function helpPage(back) {
  const body = reading(TK.HELP_TEXT + "\n\nSound effects:\n" + Object.keys(SK.SOUND_GUIDE).map(k => SK.SOUND_GUIDE[k]).join(".\n") + ".", "Help");
  page("help", "About and Help", [body, btn("Back", back)], body, back, signedIn ? "about" : null);
  say("About and Help. The help text has focus.", true);
}
// ---- Keys, Back button ------------------------------------------------------------------------------
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { hush(); e.preventDefault(); if (backFn) backFn(); return; }
  if (e.key === "F1") { e.preventDefault(); if (pageId !== "help") helpPage(signedIn ? () => storyPage() : () => signInPage()); return; }
  if (e.key === "F2") { e.preventDefault(); S.speech = !S.speech; persist(); if (!S.speech) hush(); else say("Voice on.", true); return; }
  if (e.key === "F3") { e.preventDefault(); S.sounds = !S.sounds; persist(); say(S.sounds ? "Sound effects on." : "Sound effects off.", true); return; }
  if (e.key === "F5" && lastText) { e.preventDefault(); say(lastText, true, lastSaid); return; }
  if (e.ctrlKey && (e.key === "s" || e.key === "S")) { e.preventDefault(); saveNow(); return; }
  const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (keyFn && !typing && !e.ctrlKey && !e.altKey && !e.metaKey && keyFn(e)) { e.preventDefault(); return; }
  if (native && e.ctrlKey && /^[1-5]$/.test(e.key) && signedIn) { e.preventDefault(); openTab(TABS[parseInt(e.key, 10) - 1][0]); }
});
window.appBack = () => { if (backFn) { backFn(); return true; } return false; };
window.appPause = () => { hush(); if (st) setStory(st); };
signInPage(true);
