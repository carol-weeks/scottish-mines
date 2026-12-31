// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines for Linux: GTK 3, run with GJS.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The game and sounds are shared with the phone, Windows and web app (in ../www).
imports.gi.versions.Gtk = "3.0";
imports.gi.versions.Gdk = "3.0";
imports.gi.versions.Atk = "1.0";
const { Gtk, Gdk, GLib, Gio, Atk } = imports.gi;
const System = imports.system;
let Gst = null;
try { imports.gi.versions.Gst = "1.0"; Gst = imports.gi.Gst; Gst.init(null); } catch (e) { Gst = null; }

const APP_ID = "org.sona.ScottishMines";
const HERE = GLib.path_get_dirname(System.programPath || System.programInvocationName);
const WWW = GLib.getenv("SCOTTISH_MINES_WWW") || GLib.build_filenamev([HERE, "..", "www"]);
const FAKE_SINK = !!GLib.getenv("SCOTTISH_MINES_FAKE_SINK");   // tests: sounds are played, but not to the speakers
const SILENT = !!GLib.getenv("SCOTTISH_MINES_SILENT");   // tests: no speech, no sound
function readText(path) { const [, bytes] = GLib.file_get_contents(path); return new TextDecoder().decode(bytes); }
const FILES = ["sounds.js", "voice.js", "trivia.js", "world.js", "keep.js", "scene.js"];
const NS = (0, eval)(FILES.map(f => readText(GLib.build_filenamev([WWW, f]))).join("\n;\n") +
  "\n;({ TK, TKW, TKS, TKSpeech, TK_TRIVIA, SK, VERSION: TK.VERSION })");
const TK = NS.TK, TKS = NS.TKS;
const NAME = TK.APP_NAME;

// ---- Settings and profiles ---------------------------------------------------------------
const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), "scottish-mines"]);
const PROFILES = GLib.build_filenamev([CONFIG_DIR, "profiles.json"]);
const DEFAULTS = { speech: true, speakMenus: null, rate: 175, sounds: true, effectsVolume: 80, large: false, contrast: false, smooth: true, edges: false };
function loadStore() { try { const st = JSON.parse(readText(PROFILES)); st.users = st.users || {}; return st; } catch (e) { return { last: null, users: {} }; } }
function saveStore(st) { try { GLib.mkdir_with_parents(CONFIG_DIR, 0o700); GLib.file_set_contents(PROFILES, JSON.stringify(st, null, 1)); GLib.chmod(PROFILES, 0o600); return true; } catch (e) { return false; } }
function hashPin(pin, salt) { return GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, salt + ":" + pin, -1); }
let readerCache = null;
function screenReaderRunning() {
  if (readerCache !== null) return readerCache;
  try { const [, out] = GLib.spawn_command_line_sync("pgrep -f -i -c /linda-|orca"); readerCache = parseInt(new TextDecoder().decode(out), 10) > 0; } catch (e) { readerCache = false; }
  return readerCache;
}
function fillSettings(s) {
  s = s || {};
  for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k];
  for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k];
  // With a screen reader, it reads the buttons itself; the host still reads every screen.
  if (s.speakMenus === null) s.speakMenus = !screenReaderRunning();
  return s;
}

// ---- Speech and sound ---------------------------------------------------------------------
// The voices: voice_helper.py makes each sentence with Piper, and one player plays them in order.
class Speaker {
  constructor() {
    this.id = 0; this.queue = []; this.now = null; this.said = []; this.failed = 0; this.kind = "";
    if ((SILENT && !FAKE_SINK) || !Gst) return;
    try {
      this.dir = GLib.dir_make_tmp("scottish-mines-XXXXXX");
      let argv = ["python3", GLib.build_filenamev([HERE, "voice_helper.py"]), this.dir];
      try { const c = {}; readText(GLib.build_filenamev([HERE, "natural_voices.cfg"])).split("\n").forEach(l => { const i = l.indexOf("="); if (i > 0) c[l.slice(0, i)] = l.slice(i + 1); }); if (c.helper) argv = [c.helper, this.dir, c.narrator, c.man]; } catch (e) { /* no Piper here: eSpeak talks */ }
      this.proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_PIPE);
      this.pipe = this.proc.get_stdin_pipe(); this.lines = new Gio.DataInputStream({ base_stream: this.proc.get_stdout_pipe() }); this.listen();
      this.pb = Gst.ElementFactory.make("playbin", null); if (FAKE_SINK) this.pb.set_property("audio-sink", Gst.ElementFactory.make("fakesink", null));
      this.bus = this.pb.get_bus(); this.bus.add_signal_watch();
      this.bus.connect("message", (_b, m) => { if (m.type === Gst.MessageType.EOS || m.type === Gst.MessageType.ERROR) { if (m.type === Gst.MessageType.ERROR) this.failed++; this.pb.set_state(Gst.State.NULL); if (this.now) this.said.push(this.now.text); if (this.said.length > 200) this.said.shift(); this.now = null; this.next(); } });
    } catch (e) { logError(e); this.pipe = null; }
  }
  listen() {
    this.lines.read_line_async(0, null, (src, res) => {
      let line = null; try { [line] = src.read_line_finish_utf8(res); } catch (e) { return; }
      if (line === null || this.closed) return;
      try { const m = JSON.parse(line); if (m.voices) this.kind = m.voices; else { const q = this.queue.find(q => q.id === m.id); if (q) { q.path = m.path; q.ready = true; this.next(); } } } catch (e) { logError(e); }
      this.listen();
    });
  }
  next() {
    if (this.now || !this.queue.length || !this.queue[0].ready) return;
    const q = this.queue.shift(); if (!q.path) { this.failed++; this.next(); return; }
    this.now = q; this.pb.set_property("uri", GLib.filename_to_uri(q.path, null)); this.pb.set_state(Gst.State.PLAYING);
  }
  send(o) { if (!this.pipe) return; try { this.pipe.write_all(new TextEncoder().encode(JSON.stringify(o) + "\n"), null); } catch (e) { this.pipe = null; } }
  // parts: text, or a list of [who, words]. rate: 175 is normal.
  say(parts, urgent, rate) { if (!this.pipe) return; if (urgent) this.stop(); for (const s of NS.TKSpeech.split(parts)) { const q = { id: ++this.id, text: s.text }; this.queue.push(q); this.send({ id: q.id, who: s.who, speed: Math.round((rate || 175) / 1.75), text: s.text }); } }
  stop() { if (!this.pipe) return; this.queue = []; this.now = null; this.pb.set_state(Gst.State.NULL); this.send({ drop: this.id }); }
  close() { this.closed = true; this.stop(); if (this.bus) this.bus.remove_signal_watch(); if (this.pipe) try { this.pipe.close(null); } catch (e) { /* gone */ } }
}
class Audio {
  constructor(settings) {
    this.settings = settings; this.players = []; this.count = this.ended = this.failed = 0;
    this.dir = GLib.build_filenamev([GLib.get_user_cache_dir(), "scottish-mines", "sounds-" + NS.VERSION]);
    this.ok = Gst !== null && Gst.ElementFactory.find("playbin") !== null && (!SILENT || FAKE_SINK);
    if (this.ok) { try { this.maker = Gio.Subprocess.new(["gjs", GLib.build_filenamev([HERE, "makesounds.js"]), this.dir, WWW], Gio.SubprocessFlags.NONE); } catch (e) { this.maker = null; } }
  }
  path(name) { return GLib.build_filenamev([this.dir, name + ".wav"]); }
  // A few players, used again and again. (A new one for every sound leaks open files, and after a while the app goes silent.)
  player() {
    let p = this.players.find(q => !q.busy);
    if (!p && this.players.length < 8) {
      const pb = Gst.ElementFactory.make("playbin", null); if (!pb) return null;
      p = { pb: pb, busy: false, at: 0, pan: Gst.ElementFactory.make("audiopanorama", null) };
      if (p.pan) pb.set_property("audio-filter", p.pan);
      if (FAKE_SINK) pb.set_property("audio-sink", Gst.ElementFactory.make("fakesink", null));
      const bus = pb.get_bus(), me = p; bus.add_signal_watch();
      bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS || msg.type === Gst.MessageType.ERROR) { this.ended += msg.type === Gst.MessageType.EOS ? 1 : 0; this.failed += msg.type === Gst.MessageType.ERROR ? 1 : 0; me.pb.set_state(Gst.State.NULL); me.busy = false; } });
      p.bus = bus; this.players.push(p);
    }
    if (!p) p = this.players.reduce((a, b) => (a.at < b.at ? a : b)); // all are playing: take the oldest
    return p;
  }
  play(name, vol, pan) {
    if (!this.ok || !this.settings.sounds || !GLib.file_test(this.path(name), GLib.FileTest.EXISTS)) return;
    const p = this.player(); if (!p) return;
    p.pb.set_state(Gst.State.NULL); p.busy = true; p.at = ++this.count;
    p.pb.set_property("uri", GLib.filename_to_uri(this.path(name), null)); p.pb.set_property("volume", Math.max(0, Math.min(1.5, (vol === undefined ? 1 : vol) * this.settings.effectsVolume / 100)));
    if (p.pan) p.pan.set_property("panorama", pan || 0);
    p.pb.set_state(Gst.State.PLAYING);
  }
  stopAll() { for (const p of this.players) { p.pb.set_state(Gst.State.NULL); p.bus.remove_signal_watch(); } this.players = []; this.ok = false; if (this.maker) this.maker.force_exit(); }
}

// ---- The window --------------------------------------------------------------------------------
const TABS = [["story", "_Play"], ["journal", "_Records"], ["account", "Sign _In and Save Progress"], ["settings", "Setti_ngs"], ["about", "_About"]];
const WORLD_KEYS = [["forward", "Walk forward", "Up arrow or W"], ["back", "Walk back", "Down arrow or S"], ["left", "Turn left", "Left arrow"], ["right", "Turn right", "Right arrow"], ["dig", "Dig, or shoo", "X"], ["place", "Put down", "P"], ["use", "Use, open or talk", "Enter"], ["jump", "Climb or jump", "Space"],
  ["find", "Finder", "N"], ["journey", "Walk to target", "J"], ["beacon", "Where is my target", "B"], ["look", "Look around", "L"], ["scan", "What is near", "R"], ["where", "Where am I", "I"], ["pack", "My pack", "E"], ["craft", "Craft", "C"], ["prev", "Hold previous", "Comma"], ["next", "Hold next", "Period"],
  ["goals", "Goals", "G"], ["hint", "Hint", "T"], ["cue", "What can I do here", "O"], ["health", "Health and food", "H"], ["eat", "Eat", "F"], ["question", "Hamish's question", "Q"], ["sideleft", "Step left", "A"], ["sideright", "Step right", "D"], ["lookup", "Look up", "Page Up"], ["lookdown", "Look down", "Page Down"], ["looklevel", "Look ahead", "Home"], ["down", "Climb down", "Z"], ["menu", "Game menu", "Escape"]];
const FREE_KEYS = [["builder", "Builder's book", "K"], ["fly", "Fly", "V"]];
const KEYMAP = { Up: "forward", w: "forward", Down: "back", s: "back", Left: "left", Right: "right", a: "sideleft", d: "sideright", x: "dig", p: "place", Return: "use", Enter: "use", space: "jump", z: "down", v: "fly", n: "find", j: "journey", b: "beacon", l: "look", r: "scan", i: "where",
  Page_Up: "lookup", Prior: "lookup", Page_Down: "lookdown", Next: "lookdown", Home: "looklevel", e: "pack", c: "craft", comma: "prev", period: "next", g: "goals", t: "hint", h: "health", f: "eat", q: "question", k: "builder", o: "cue" };
class Win {
  constructor(app) {
    this.store = loadStore(); this.user = null; this.signedIn = false; this.timers = [];
    this.settings = fillSettings({}); this.guestGame = null;
    this.speaker = new Speaker(); this.audio = new Audio(this.settings);
    this.win = new Gtk.ApplicationWindow({ application: app, title: NAME, default_width: 960, default_height: 760 });
    this.css = new Gtk.CssProvider();
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), this.css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    const outer = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL });
    this.stack = new Gtk.Stack({ vexpand: true });
    this.status = new Gtk.Label({ label: "", wrap: true, xalign: 0, margin: 8, selectable: true });
    this.status.get_style_context().add_class("status");
    outer.pack_start(this.stack, true, true, 0); outer.pack_start(this.status, false, false, 0);
    this.win.add(outer);
    this.win.connect("key-press-event", (_w, ev) => this.onKey(ev));
    this.win.connect("set-focus", (_w, widget) => this.onFocus(widget));
    this.win.connect("delete-event", () => { this.quit(); return false; });
    this.applyStyle();
    this.signInPage(true);
    this.win.show_all();
  }
  // ---- helpers
  // parts: who says what, when more than the storyteller talks.
  say(text, urgent, parts) { if (!text) return; this.lastText = text; this.lastSaid = parts || text; this.status.set_text(text); if (this.settings.speech) this.speaker.say(this.lastSaid, urgent, this.settings.rate); }
  name(widget, name, desc) {
    const acc = widget.get_accessible();
    if (acc) { if (name) Atk.Object.prototype.set_name.call(acc, name); if (desc) Atk.Object.prototype.set_description.call(acc, desc); }
    if (desc) widget.set_tooltip_text(desc);
    return widget;
  }
  button(label, fn, desc, spoken) {
    const b = Gtk.Button.new_with_mnemonic(label);
    b.connect("clicked", () => { this.audio.play("click", 0.5); fn(); });
    this.name(b, spoken || label.replace(/_/g, ""), desc);
    const l = b.get_child(); if (l instanceof Gtk.Label) { l.set_line_wrap(true); l.set_xalign(0); }
    return b;
  }
  // A plain button whose label has no mnemonic (for text that may hold underscores).
  plain(label, fn, desc) { const b = new Gtk.Button({ label: label }); b.connect("clicked", () => { this.audio.play("click", 0.5); fn(); }); this.name(b, label, desc); const l = b.get_child(); if (l instanceof Gtk.Label) { l.set_line_wrap(true); l.set_xalign(0); } return b; }
  label(text, cls) { const l = new Gtk.Label({ label: text, wrap: true, xalign: 0, selectable: false }); if (cls) l.get_style_context().add_class(cls); return l; }
  reading(text, name) { const l = new Gtk.Label({ label: text, wrap: true, xalign: 0, selectable: true, can_focus: true }); l.get_style_context().add_class("reading"); if (name) this.name(l, name); return l; }
  entry(labelText, secret) {
    const box = new Gtk.Box({ spacing: 8 }), e = new Gtk.Entry({ visibility: !secret }), l = Gtk.Label.new_with_mnemonic(labelText);
    l.set_mnemonic_widget(e); this.name(e, labelText.replace(/_/g, "").replace(/:$/, ""));
    box.pack_start(l, false, false, 0); box.pack_start(e, true, true, 0); return [box, e];
  }
  navBar(current) {
    const bar = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 6, min_children_per_line: 2 });
    TABS.forEach(([id, label], i) => {
      const b = this.button(label + (id === current ? " (open)" : ""), () => this.openTab(id), "Control+" + (i + 1), label.replace(/_/g, "") + " tab" + (id === current ? ", open" : ""));
      if (id === current) b.get_style_context().add_class("current");
      bar.add(b);
    });
    return bar;
  }
  clearTimers() { for (const t of this.timers) GLib.source_remove(t); this.timers = []; }
  later(ms, fn) { const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => { this.timers = this.timers.filter(t => t !== id); fn(); return false; }); this.timers.push(id); }
  page(id, title, widgets, focus, back, tab) {
    this.clearTimers(); this.leaveWorld(); this.keyFn = null;
    const old = this.stack.get_child_by_name(id); if (old) this.stack.remove(old);
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin: 18 });
    if (tab !== null && this.signedIn) box.pack_start(this.navBar(tab || ""), false, false, 0);
    const h = this.label(title, "title"); box.pack_start(h, false, false, 0);
    for (const w of widgets) if (w) box.pack_start(w, false, false, 0);
    const scroll = new Gtk.ScrolledWindow({ hscrollbar_policy: Gtk.PolicyType.NEVER }); scroll.add(box);
    this.stack.add_named(scroll, id); scroll.show_all(); this.stack.set_visible_child_name(id);
    this.pageId = id; this.backFn = back || null; this.win.set_title(title + " - " + NAME);
    if (focus) { this.quiet = true; focus.grab_focus(); this.quiet = false; }
  }
  onFocus(widget) {
    if (!widget || this.quiet || !this.settings.speech || !this.settings.speakMenus) return;
    const acc = widget.get_accessible(); let text = acc ? Atk.Object.prototype.get_name.call(acc) || "" : "";
    if (widget instanceof Gtk.CheckButton) text += widget.get_active() ? ", on" : ", off";
    if (widget instanceof Gtk.Scale) text += ", " + Math.round(widget.get_value());
    if (widget instanceof Gtk.Label && widget.get_selectable()) text = widget.get_text().slice(0, 300);
    const desc = acc ? Atk.Object.prototype.get_description.call(acc) : ""; if (desc && !(widget instanceof Gtk.Label)) text += ". " + desc;
    if (text) { this.audio.play("click", 0.3); this.speaker.say(text, true, this.settings.rate); }
  }
  applyStyle() {
    const size = this.settings.large ? 24 : 17;
    const colors = this.settings.contrast
      ? "window, scrolledwindow, viewport, box, label, flowbox, flowboxchild { background: #000; color: #fff; } button { background: #000; color: #ff0; border: 3px solid #ff0; } button:focus { background: #ff0; color: #000; } button label { background: transparent; color: inherit; } .current { border-width: 6px; }"
      : "window, viewport { background: #f1eef6; color: #13233a; } button { background: #ffffff; color: #13233a; border: 2px solid #4a3a6b; border-radius: 12px; } .world:focus { border: 5px solid #f2c14e; } button:focus { background: #e4daf7; outline: 4px solid #1c71d8; } .current { background: #f2c14e; font-weight: bold; } .status { background: #e2dcee; } .reading { background: #ffffff; padding: 12px; } .title { color: #4a3a6b; }";
    this.css.load_from_data(`* { font-size: ${size}px; } .title { font-size: ${size + 10}px; font-weight: bold; } .big { font-size: ${size + 4}px; font-weight: bold; } button { padding: 8px; } ${colors}`);
  }
  persist() { return saveStore(this.store); }
  storyOf() { const u = this.user ? this.store.users[this.user] : null; if (!u) return this.guestGame; u.game = TK.fixState(u.game); return u.game; }
  setStory(s) { const u = this.user ? this.store.users[this.user] : null; if (u) { u.game = s; this.persist(); } else this.guestGame = s; }
  openTab(id) {
    if (!this.signedIn) return;
    ({ story: () => this.storyPage(), journal: () => this.journalPage(), account: () => this.accountPage(), settings: () => this.settingsPage(), about: () => this.helpPage(() => this.storyPage()) })[id]();
  }
  // ---- sign in
  signInPage(first) {
    this.signedIn = false; this.user = null;
    const names = Object.keys(this.store.users).sort((a, b) => (b === this.store.last) - (a === this.store.last) || a.localeCompare(b));
    const people = names.map(n => this.plain(n, () => this.signIn(n), (this.store.users[n].salt ? "Has a password. " : "") + (this.store.users[n].game && this.store.users[n].game.name ? "Builder: " + this.store.users[n].game.name : "No game yet")));
    const fresh = this.button("_New profile", () => this.newProfilePage(), "Make a profile so your game is saved");
    this.page("signin", "Welcome to " + NAME, [this.label(names.length ? "Who is playing today? Choose your name. Your game and settings are saved for you." : "Make a profile to save your game, or play as a guest."),
      ...people, fresh, this.button("Play as a _guest", () => this.useProfile(null), "Nothing is saved"), this.button("_Help", () => this.helpPage(() => this.signInPage())), this.button("_Quit", () => this.quit())], people[0] || fresh, null, null);
    this.audio.play("hello");
    this.say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new profile, or play as a guest. Press F1 for help.", false);
  }
  whichGame(name, g) {
    const old = this.store.users[name].game, a = this.plain("Open the saved game: " + old.name + ", level " + old.best, () => this.storyPage()), b = this.plain("Keep the game I just played: " + g.name + ", level " + g.best, () => { this.setStory(g); this.storyPage("Saved for " + name + "."); });
    this.page("which", "Which game?", [this.label(name + " already has a saved game. Which one do you want? If you keep the new one, it replaces the saved one."), a, b], a, () => this.storyPage(), "account");
    this.say(name + " already has a saved game. Open the saved game, or keep the game you just played? If you keep the new one, it replaces the saved one.", true);
  }
  signIn(name) {
    const u = this.store.users[name]; if (!u.salt) { this.useProfile(name); return; }
    const [box, e] = this.entry("_Password:", true);
    const ok = this.button("_Sign in", () => { if (hashPin(e.get_text(), u.salt) === u.hash) this.useProfile(name); else { this.audio.play("wrong"); this.say("That password is not right. Try again.", true); e.set_text(""); e.grab_focus(); } });
    e.connect("activate", () => ok.clicked());
    this.page("password", "Password for " + name, [box, ok, this.button("_Back", () => this.signInPage())], e, () => this.signInPage(), null);
    this.say("Type the password for " + name + ", then press Enter.", true);
  }
  newProfilePage(keepGuest, made) {
    const [nb, name] = this.entry("_Name:", false), [pb, pin] = this.entry("_Password (you can leave it empty):", true), [pb2, pin2] = this.entry("_Type the password again:", true);
    const back = () => (made ? this.storyPage() : this.signedIn ? this.accountPage() : this.signInPage());
    const make = this.button("_Make my profile", () => {
      const n = name.get_text().trim(); let err = "";
      if (!n) err = "Type your name first."; else if (n.length > 30) err = "Use a shorter name, 30 letters or fewer.";
      else if (Object.keys(this.store.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + ".";
      else if (pin.get_text() !== pin2.get_text()) err = "The two passwords are not the same.";
      if (err) { this.audio.play("wrong"); this.say(err, true); return; }
      const salt = pin.get_text() ? GLib.uuid_string_random() : "";
      this.store.users[n] = { salt: salt, hash: salt ? hashPin(pin.get_text(), salt) : "", settings: fillSettings({}), game: keepGuest && !this.user ? this.guestGame : null };
      if (!saveStore(this.store)) this.say("Your profile could not be saved to disk.", true);
      if (made) { this.audio.play("hello"); made(n); return; }
      this.useProfile(n, true);
    });
    name.connect("activate", () => pin.grab_focus());
    this.page("newprofile", "New profile", [nb, pb, pb2, make, this.button("_Back", back)], name, back, null);
    this.say("Make a new profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
  }
  useProfile(name, fresh) {
    this.user = name; this.signedIn = true;
    if (name) { const u = this.store.users[name]; u.settings = fillSettings(u.settings); u.game = TK.fixState(u.game); this.settings = u.settings; this.store.last = name; saveStore(this.store); }
    else { this.settings = fillSettings({}); this.guestGame = null; }
    this.audio.settings = this.settings; this.applyStyle();
    // A guest who signs in brings the game along.
    if (this.carry) { const g = this.carry; this.carry = null; if (name && !fresh) { const old = this.store.users[name].game; if (!old || !old.name) this.setStory(g); else { this.whichGame(name, g); return; } } }
    this.storyPage(name ? (fresh ? "Welcome, " + name + "!" : "Welcome back, " + name + "!") : "Hi, guest! Your game is not saved yet. Choose Sign In and Save Progress to keep it.");
  }
  // ---- the game: every page comes from TK.view(st); the block world has its own page
  storyPage(greet) { const g = this.storyOf(); if (g && g.name) this.play(g, greet); else this.beginNew(greet); }
  beginNew(greet) { const g = TK.newState((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0); this.setStory(g); this.play(g, greet); }
  confirmNew() {
    const g = this.storyOf(), no = this.plain("No, keep " + g.name, () => this.accountPage());
    this.page("new", "Start over?", [this.label("This replaces " + g.name + "'s game, with everything you built, all levels and all badges. It cannot be undone."), no, this.button("_Yes, start over", () => this.beginNew())], no, () => this.accountPage(), "account");
    this.say("Start over? This replaces " + g.name + "'s game. Choose No or Yes.", true);
  }
  play(g, greet) { this.st = g; this.showScreen(TK.view(g), greet); }
  // Every choice changes the game, and the game is saved right away.
  act(fn) {
    let next;
    try { next = fn(); } catch (e) { logError(e); this.say("Something went wrong: " + e.message, true); return; }
    this.setStory(this.st); this.showScreen(next);
  }
  // Some choices belong to the app: signing in, and saving.
  pick(c) { if (c.app === "account") this.accountPage(); else if (c.app === "save") this.saveNow(); else this.act(() => c.go()); }
  saveNow() {
    if (!this.signedIn) return;
    if (this.st) this.setStory(this.st); this.unsaved = 0;
    if (!this.user) { this.accountPage(); return; }
    const ok = this.persist(); this.audio.play(ok ? "badge" : "wrong"); this.say(ok ? "Your progress is saved, " + this.user + "." : "Your progress could not be saved. Is the disk full?", true);
  }
  showScreen(scr, greet) {
    this.shown = scr;
    if (scr.world) { this.worldPage(scr, greet); return; }
    const kids = [this.reading(scr.text, "Text")];
    let focus = null;
    if (scr.input) {
      const [box, e] = this.entry(scr.input.label + ":", false);
      e.set_max_length(30);
      const send = () => { if (!e.get_text().trim()) { this.audio.play("wrong"); this.say("Type something first.", true); e.grab_focus(); return; } const v = e.get_text(); this.act(() => scr.input.go(v)); };
      e.connect("activate", send);
      kids.push(box, this.button("_Enter", send));
      focus = e;
    }
    const bs = scr.choices.map((c, i) => this.plain((i < 9 ? (i + 1) + ". " : (i === 9 ? "0. " : "")) + c.label, () => this.pick(c)));
    kids.push(...bs);
    kids.push(this.button("_Hear it again", () => this.say(scr.text, true, scr.said), "Key R"));
    this.page("game", scr.title, kids, focus || bs[0], scr.back ? () => this.act(scr.back) : () => this.say(this.st.page === "hub" ? "This is the main menu. Your game is saved." : "Choose one of the answers.", true), "story");
    this.keyFn = k => {
      const n = k === "0" ? 10 : parseInt(k, 10);
      if (n >= 1 && n <= Math.min(10, scr.choices.length)) { this.audio.play("click", 0.5); this.pick(scr.choices[n - 1]); return true; }
      if (k === "r" || k === "R") { this.say(scr.text, true, scr.said); return true; }
      return false;
    };
    if (scr.sound) this.audio.play(scr.sound);
    if (/You earned the badge/.test(scr.text)) this.later(900, () => this.audio.play("badge"));
    this.say((greet ? greet + " " : "") + scr.text, true, (greet ? [["narrator", greet]] : []).concat(scr.said || [["narrator", scr.text]]));
  }
  // ---- the block world: a picture to look at, and one key or button for each move
  leaveWorld() { if (this.glideTimer) { GLib.source_remove(this.glideTimer); this.glideTimer = 0; } this.area = null; if (this.unsaved) { this.unsaved = 0; this.setStory(this.st); } }
  paint(area, cr) {
    if (!this.st || this.st.cur === null || !TK.world(this.st)) return;
    const vw = area.get_allocated_width(), vh = area.get_allocated_height();
    cr.setAntialias(1); // no soft edges: faster, and it suits blocks
    for (const o of TKS.scene(this.st, vw, vh, this.camShow || null, { edges: this.settings.edges || this.settings.contrast })) {
      if (o.t !== undefined) { cr.setFontSize(o.s); cr.setSourceRGBA(0, 0, 0, 1); for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) { cr.moveTo(o.x + a, o.y + b); cr.showText(o.t); } cr.setSourceRGBA(1, 1, 1, 1); cr.moveTo(o.x, o.y); cr.showText(o.t); continue; }
      const p = o.p; cr.setSourceRGBA(o.c[0] / 255, o.c[1] / 255, o.c[2] / 255, 1); cr.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) cr.lineTo(p[i], p[i + 1]); cr.closePath();
      if (o.line) { cr.setLineWidth(o.line); cr.stroke(); } else cr.fill();
    }
  }
  glide() {
    const to = TKS.camera(TK.world(this.st)), from = this.camNow || to; this.camNow = to;
    if (this.glideTimer) { GLib.source_remove(this.glideTimer); this.glideTimer = 0; }
    const still = from.x === to.x && from.y === to.y && from.z === to.z && from.a === to.a && from.p === to.p;
    if (!this.settings.smooth || still || Math.hypot(to.x - from.x, to.z - from.z) > 2) { this.camShow = to; this.area.queue_draw(); return; }
    const t0 = GLib.get_monotonic_time();
    this.glideTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 33, () => { const t = Math.min(1, (GLib.get_monotonic_time() - t0) / 150000); this.camShow = TKS.between(from, to, t); if (this.area) this.area.queue_draw(); if (t < 1 && this.area) return true; this.glideTimer = 0; return false; });
  }
  worldDo(k) {
    if (!this.area) return;
    let out; try { out = TK.worldKey(this.st, k); } catch (e) { logError(e); this.say("Something went wrong: " + e.message, true); return; }
    for (let i = 1; i < (out.steps || 0); i++) this.sound("step_grass", 0.6, 0, i * 95);
    let wait = 0; for (const m of out.msgs) if (m.sound) { this.sound(m.sound, m.vol, m.pan, wait); if (!/^step_|ping|wind|bird/.test(m.sound)) wait += 180; }
    const text = out.msgs.map(m => m.text).filter(Boolean).join(" ");
    if (out.page) { this.unsaved = 0; this.setStory(this.st); this.camNow = null; this.showScreen(TK.view(this.st), text); return out; }
    this.unsaved = (this.unsaved || 0) + 1; if (this.unsaved >= 8) { this.unsaved = 0; this.setStory(this.st); }
    this.glide(); this.hud.set_text(TK.hud(this.st));
    if (text) this.say(text, true);
    return out;
  }
  sound(name, vol, pan, wait) { if (!wait) this.audio.play(name, vol, pan); else GLib.timeout_add(GLib.PRIORITY_DEFAULT, wait, () => { if (!this.gone) this.audio.play(name, vol, pan); return false; }); }
  worldPage(scr, greet) {
    const area = new Gtk.DrawingArea({ can_focus: true, height_request: 430 }); area.get_style_context().add_class("world");
    this.name(area, "The castle world. Arrow keys walk and turn. T is a hint, F1 is help, and Escape is the game menu.");
    area.connect("draw", (a, cr) => { try { this.paint(a, cr); } catch (e) { logError(e); } cr.$dispose(); return false; });
    area.add_events(Gdk.EventMask.BUTTON_PRESS_MASK); area.connect("button-press-event", () => { area.grab_focus(); return true; });
    this.hud = this.reading(TK.hud(this.st), "Health, pack and place");
    const grid = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 6, min_children_per_line: 3 });
    (this.st.cur === 99 ? FREE_KEYS.concat(WORLD_KEYS) : WORLD_KEYS).forEach(([k, label, key]) => { const b = new Gtk.Button({ label: label + " (" + key + ")" }); b.connect("clicked", () => this.worldDo(k)); this.name(b, label, "Key " + key); grid.add(b); });
    this.page("game", scr.title, [area, this.hud, grid], area, () => this.worldDo("menu"), "story");
    this.area = area; this.camNow = this.camShow = TKS.camera(TK.world(this.st));
    this.keyFn = k => {
      if ((k === "Return" || k === "Enter" || k === "space") && this.win.get_focus() instanceof Gtk.Button) return false;
      const a = /^[1-9]$/.test(k) ? "hold" + k : KEYMAP[k.length === 1 ? k.toLowerCase() : k]; if (!a) return false; this.worldDo(a); return true;
    };
    const g2 = TK.greeting(this.st); this.setStory(this.st);
    this.say([greet, g2 || scr.text].filter(Boolean).join(" "), true);
  }
  journalPage() {
    const g = this.storyOf(), text = g && g.name ? TK.journal(g) : "No builder yet. Start the game to make one.";
    const body = this.reading(text, "Records");
    this.page("journal", "Records", [body, this.button("_Back to the game", () => this.storyPage())], body, () => this.storyPage(), "journal");
    this.say("Records. " + (g && g.name ? g.name + ", " + TK.rankOf(g.xp) + ". " : "") + "The records have focus.", true);
  }
  // ---- account, settings, help
  accountPage() {
    const items = [];
    let text;
    if (this.user) {
      const g = this.storyOf();
      this.persist(); text = "You are signed in as " + this.user + ", and your progress is saved. Your game also saves by itself while you play. Control and S saves at any time." + (g && g.name ? " Your builder is " + g.name + "." : "");
      items.push(this.label(text), this.button("_Save my progress now", () => this.saveNow()),
        this.button("_Change my password", () => this.passwordPage()), this.button("S_witch profile", () => this.signInPage()), this.button("Make a _new profile", () => this.newProfilePage()));
      if (g && g.name) items.push(this.button("Start _over with a new builder", () => this.confirmNew()));
    } else {
      text = "You are a guest, so your game is not saved yet. Sign in, or make a profile, and you keep this game.";
      items.push(this.label(text), this.button("_Make a profile and keep my game", () => this.newProfilePage(true)), this.button("Sign in to a profile I already _have", () => { this.carry = this.guestGame && this.guestGame.name ? this.guestGame : null; this.signInPage(); }));
    }
    items.push(this.label("Your game is kept on this computer, in your own folder: " + PROFILES + ". Nothing is sent anywhere."));
    this.page("account", "Sign In and Save Progress", items, items[1], () => this.storyPage(), "account");
    this.say("Sign In and Save Progress. " + text, true);
  }
  passwordPage() {
    const u = this.store.users[this.user];
    const [ob, old] = this.entry("_Old password:", true), [pb, pin] = this.entry("_New password (empty for none):", true), [pb2, pin2] = this.entry("_Type the new password again:", true);
    const ok = this.button("_Change password", () => {
      if (u.salt && hashPin(old.get_text(), u.salt) !== u.hash) { this.audio.play("wrong"); this.say("The old password is not right.", true); return; }
      if (pin.get_text() !== pin2.get_text()) { this.audio.play("wrong"); this.say("The two new passwords are not the same.", true); return; }
      u.salt = pin.get_text() ? GLib.uuid_string_random() : ""; u.hash = u.salt ? hashPin(pin.get_text(), u.salt) : "";
      saveStore(this.store); this.accountPage(); this.say(u.salt ? "Your new password is saved." : "Your password is removed.", true);
    });
    this.page("password2", "Change my password", (u.salt ? [ob] : []).concat([pb, pb2, ok, this.button("_Back", () => this.accountPage())]), u.salt ? old : pin, () => this.accountPage(), "account");
    this.say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true);
  }
  settingsPage(onCues) {
    const st = this.settings;
    const check = (label, key, after) => { const c = Gtk.CheckButton.new_with_mnemonic(label); c.set_active(!!st[key]); this.name(c, label.replace(/_/g, "")); c.connect("toggled", () => { st[key] = c.get_active(); this.persist(); if (after) after(); this.audio.play("click"); }); return c; };
    const scale = (label, key, lo, hi, step) => { const box = new Gtk.Box({ spacing: 8 }), sc = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, lo, hi, step); sc.set_value(st[key]); sc.set_hexpand(true);
      const l = Gtk.Label.new_with_mnemonic(label); l.set_mnemonic_widget(sc); this.name(sc, label.replace(/_/g, "").replace(/:$/, ""));
      sc.connect("value-changed", () => { st[key] = Math.round(sc.get_value()); this.persist(); }); box.pack_start(l, false, false, 0); box.pack_start(sc, true, true, 0); return box; };
    const first = check("_Voice (reads every page and every move)", "speech");
    this.page("settings", "Settings", [first, check("Read _buttons aloud as I move", "speakMenus"), this.cueButton(), scale("Voice _speed:", "rate", 90, 320, 5),
      check("Sound e_ffects", "sounds"), scale("Effects vo_lume:", "effectsVolume", 0, 100, 5),
      check("_Large text", "large", () => this.applyStyle()), check("High c_ontrast", "contrast", () => this.applyStyle()), check("_Black lines around the blocks", "edges"), check("Smooth _movement in the picture", "smooth"),
      this.label(this.user ? "Settings are saved for " + this.user + "." : "You are a guest: settings are not saved."), this.button("He_lp", () => this.helpPage(() => this.settingsPage()))], onCues && this.cueBox || first, () => this.storyPage(), "settings");
    this.say(onCues ? "Voice cues: " + TK.CUEWORD[this.storyOf().cues] + "." : "Settings. Voice, sounds and looks.", true);
  }
  // Voice cues belong to the game that is saved, so they need a builder.
  cueButton() {
    const g = this.storyOf(); if (!g || !g.name) return null;
    const words = () => "Voice cues, help that comes by itself: " + TK.CUEWORD[g.cues], b = this.plain(words() + ". Change it", () => { TK.nextCues(g); this.setStory(g); this.settingsPage(true); });
    this.cueBox = b; return b;
  }
  helpPage(back) {
    const text = TK.HELP_TEXT + "\n\nSound effects:\n" + Object.keys(NS.SK.SOUND_GUIDE).map(k => NS.SK.SOUND_GUIDE[k]).join(".\n") + ".";
    const l = this.reading(text, "Help"), b = this.button("_Back", back);
    this.page("help", "About and Help", [l, b], l, back, this.signedIn ? "about" : null);
    this.say("About and Help. The help text has focus. Press Escape to go back.", true);
  }
  onKeyName(name) { if (name === "Escape") { this.speaker.stop(); if (this.backFn) this.backFn(); return true; } return this.keyFn ? this.keyFn(name) : false; }
  onKey(ev) {
    const name = Gdk.keyval_name(ev.get_keyval()[1]) || "", st = this.settings, mods = ev.get_state()[1], ctrl = mods & Gdk.ModifierType.CONTROL_MASK;
    if (name === "F1") { if (this.pageId !== "help") this.helpPage(this.signedIn ? () => this.storyPage() : () => this.signInPage()); return true; }
    if (name === "F2") { st.speech = !st.speech; this.persist(); if (!st.speech) this.speaker.stop(); this.speaker.say(st.speech ? "Voice on." : "Voice off.", true, st.rate); return true; }
    if (name === "F3") { st.sounds = !st.sounds; this.persist(); this.say(st.sounds ? "Sound effects on." : "Sound effects off.", true); return true; }
    if (name === "F5") { if (this.lastText) this.say(this.lastText, true, this.lastSaid); return true; }
    if (ctrl && (name === "s" || name === "S")) { this.saveNow(); return true; }
    if (ctrl && /^[1-5]$/.test(name) && this.signedIn) { this.openTab(TABS[parseInt(name, 10) - 1][0]); return true; }
    if (name === "Escape") { this.speaker.stop(); if (this.backFn) this.backFn(); return true; }
    const focus = this.win.get_focus(), typing = focus instanceof Gtk.Entry || focus instanceof Gtk.TextView;
    if (this.keyFn && !typing && !(mods & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.MOD1_MASK))) {
      if (this.keyFn(name.replace(/^KP_/, ""))) return true;
    }
    return false;
  }
  quit() { this.gone = true; this.clearTimers(); this.leaveWorld(); this.audio.stopAll(); this.speaker.close(); this.persist(); this.win.destroy(); }
}
function logError(e) { try { printerr("Scottish Mines: " + e.message + "\n" + e.stack); } catch (x) { /* nothing */ } }
// A check for tests: play the game with the keys on a hidden screen, then quit.
function selfTest(w) {
  const check = (c, m) => { if (!c) throw new Error("self test: " + m); };
  const makeRobot = (0, eval)(readText(GLib.build_filenamev([GLib.getenv("SCOTTISH_MINES_TESTS"), "robot.js"])) + "\n;makeRobot");
  w.store.users.Sam = { salt: "s1", hash: hashPin("pw", "s1"), settings: fillSettings({}), game: null };
  w.useProfile("Sam");
  for (const t of TABS) w.openTab(t[0]);
  w.openTab("story");
  check(w.pageId === "game" && w.shown.input, "a new game starts with the name box");
  const e = w.win.get_focus(); check(e instanceof Gtk.Entry, "the name box has focus"); e.set_text("Robin"); e.activate();
  check(w.keyFn("2") && w.keyFn("1") && w.st.page === "tutask", "mode and questions by number key");
  const keyFor = {}; for (const k in KEYMAP) if (!keyFor[KEYMAP[k]]) keyFor[KEYMAP[k]] = k;
  // The robot uses the real window: keys go through the key handler, choices through the buttons.
  let last = null, t = 0, frames = 0; const doIt = w.worldDo.bind(w); w.worldDo = k => (last = doIt(k));
  const r = makeRobot(TK, NS.TKW, NS.TK_TRIVIA, w.st, {
    key: k => { last = null; check(k === "menu" ? w.onKeyName("Escape") : w.keyFn(keyFor[k]), "key " + k + " works"); if (w.area && frames < 40) { const t0 = GLib.get_monotonic_time(), Cairo = imports.cairo, sf = new Cairo.ImageSurface(Cairo.Format.ARGB32, 900, 430), cr = new Cairo.Context(sf); const a = { get_allocated_width: () => 900, get_allocated_height: () => 430 }; w.camShow = null; w.paint(a, cr); if (frames === 30 && GLib.getenv("SCOTTISH_MINES_SHOT")) sf.writeToPNG(GLib.getenv("SCOTTISH_MINES_SHOT")); cr.$dispose(); t += GLib.get_monotonic_time() - t0; frames++; } return last; },
    choose: i => { if (i < 10) check(w.keyFn(i === 9 ? "0" : String(i + 1)), "choice by number key"); else w.act(() => w.shown.choices[i].go()); }, back: () => check(w.onKeyName("Escape"), "Escape goes back") });
  r.choose(/Yes, start/); check(w.win.get_focus() === w.area, "the world has focus"); r.tutorial(); r.choose(/Go to level 1/); r.level(1);
  check(w.st.dog && w.st.best === 2, "level 1 is won"); r.choose(/^Go on to level/); r.choose(/Begin/); w.keyFn("Up");
  w.openTab("account"); check(JSON.parse(readText(PROFILES)).users.Sam.game.best === 2, "the game is saved to disk"); w.openTab("story"); check(w.area, "Play goes back into the world");
  // A guest plays, signs in to a name that has a game, and keeps the new one; Control and S saves.
  w.useProfile(null); w.win.get_focus().set_text("Guesty"); w.win.get_focus().activate(); w.keyFn("1"); w.keyFn("1"); w.keyFn("2"); check(w.st.page === "intro" && w.guestGame, "a guest plays");
  w.saveNow(); check(w.pageId === "account", "a guest who saves is asked to sign in");
  w.carry = w.guestGame; w.useProfile("Sam"); check(w.pageId === "which", "which game?"); w.setStory(w.guestGame); w.storyPage(); w.saveNow();
  check(JSON.parse(readText(PROFILES)).users.Sam.game.name === "Guesty", "the guest's game is saved under the name");
  // Voice cues: the button in Settings, and the key O in the world.
  w.settingsPage(); const cue0 = w.storyOf().cues; check(w.cueBox, "the cue button"); w.cueBox.clicked(); check(w.storyOf().cues === (cue0 + 1) % 3 && w.win.get_focus() === w.cueBox && /Voice cues: all/.test(w.lastText), "voice cues change, and keep the focus: " + w.lastText);
  w.storyPage(); w.keyFn("1"); check(w.area && w.keyFn("o") && /Next goal/.test(w.lastText), "key O: " + w.lastText); print("KEY O SAYS " + w.lastText);
  w.journalPage(); w.settingsPage(); w.helpPage(() => {}); w.signInPage(); w.newProfilePage();
  print("SELFTEST OK tutorial and level 1 won with the keys of the real window, " + r.count() + " moves, a picture takes " + Math.round(t / frames / 1000) + " ms, " + TK.rankOf(w.st.xp));
  w.quit();
}
// A second check: play hundreds of sounds into nowhere, and count the open files.
function voiceTest(w) {
  const sp = w.speaker, parts = [["narrator", "The Gatekeeper opens a little door."], ["keeper", "I am the Gatekeeper."], ["hamish", "Aye, would you like a question?"]];
  let step = 0, t = 0, first = 0; const t0 = () => GLib.get_monotonic_time() / 1000; let began = t0();
  GLib.timeout_add(GLib.PRIORITY_DEFAULT, 20, () => {
    const fail = m => { print("VOICE FAILED " + m + " said " + JSON.stringify(sp.said)); w.quit(); return false; };
    if (t0() - began > 40000) return fail("too slow, step " + step);
    if (step === 0 && sp.kind) { if (sp.kind !== "natural") return fail("not Piper"); sp.stop(); sp.said = []; sp.say(parts, true, 175); step = 1; }
    else if (step === 1 && sp.said.length === 3) { sp.said = []; for (let i = 0; i < 60; i++) sp.say("Line number " + i + " that nobody waits for.", true, 175); t = t0(); sp.say("Pine log ahead.", true, 175); step = 2; }
    else if (step === 2 && sp.said.indexOf("Pine log ahead.") >= 0) { first = t0() - t; sp.said = []; t = t0(); sp.say("Pine log ahead.", true, 175); step = 3; }
    else if (step === 3 && sp.said.length) { print("VOICE OK Piper, three speakers in order, a new line after 60 quick ones in " + Math.round(first) + " ms, a known line in " + Math.round(t0() - t) + " ms, lines dropped " + (sp.said.length + sp.queue.length < 5) + ", failed " + sp.failed); w.quit(); return false; }
    return true;
  });
}
function soakTest(w) {
  const files = () => { let n = 0; const e = Gio.File.new_for_path("/proc/self/fd").enumerate_children("standard::name", 0, null); while (e.next_file(null)) n++; e.close(null); return n; };
  const names = NS.SK.SOUND_NAMES.filter(n => n !== "tune"); let i = 0, early = 0, wait = 0;
  GLib.timeout_add(GLib.PRIORITY_DEFAULT, 40, () => {
    if (!names.every(n => GLib.file_test(w.audio.path(n), GLib.FileTest.EXISTS))) { if (wait++ > 500) { print("SOAK FAILED: the sounds were not made"); w.quit(); return false; } return true; }
    if (i < 700) { w.audio.play(names[i % names.length], 1, (i % 5) / 2 - 1); if (++i === 100) early = files(); return true; }
    const late = files(); print((late <= early + 8 && !w.audio.failed && w.audio.ended > 50 ? "SOAK OK " : "SOAK FAILED ") + i + " sounds, open files " + early + " then " + late + ", finished " + w.audio.ended + ", errors " + w.audio.failed); w.quit(); return false;
  });
}
const app = new Gtk.Application({ application_id: APP_ID, flags: Gio.ApplicationFlags.FLAGS_NONE });
let main = null;
app.connect("activate", () => {
  if (main) { main.win.present(); return; }
  main = new Win(app);
  if (GLib.getenv("SCOTTISH_MINES_VOICE")) voiceTest(main);
  if (GLib.getenv("SCOTTISH_MINES_SOAK")) soakTest(main);
  if (GLib.getenv("SCOTTISH_MINES_SELFTEST")) GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { try { selfTest(main); } catch (e) { print("SELFTEST FAILED " + e.message + "\n" + e.stack); main.quit(); } return false; });
});
app.run([System.programInvocationName].concat(ARGV));
