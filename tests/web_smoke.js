// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests the phone, Windows and web app on a hidden display: electron tests/web_smoke.js
// (TK_URL: test the page from a web address. TK_SHOT: save pictures there.) Speech is a list; sound is muted.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
app.commandLine.appendSwitch("mute-audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "tk-")));
const ROBOT = fs.readFileSync(path.join(__dirname, "robot.js"), "utf8");
const HELPERS = ROBOT + `
  const tick = ms => new Promise(r => setTimeout(r, ms));
  const btns = () => [...document.querySelectorAll("#main button")];
  const go = t => { const b = btns().find(b => b.textContent === t) || btns().find(b => b.textContent.startsWith(t)); if (!b) throw new Error("no button " + t + " on " + document.title + ": " + btns().map(b => b.textContent).join(" | ")); b.click(); };
  const key = k => (document.activeElement && document.activeElement !== document.body ? document.activeElement : document).dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  const ok = (c, m) => { if (!c) throw new Error(m); };
  const said = []; window.speechSynthesis.speak = u => said.push(u.text); window.speechSynthesis.cancel = () => {};
  const saved = () => JSON.parse(localStorage.getItem("scottishmines"));
  const keyFor = {}; for (const k in KEYMAP) if (!keyFor[KEYMAP[k]]) keyFor[KEYMAP[k]] = k;
  let last = null; if (!window.realKey) { window.realKey = TK.worldKey; TK.worldKey = (s, k) => (window.lastOut = window.realKey(s, k)); }
  const robot = () => makeRobot(TK, TKW, TK_TRIVIA, st, { key: k => { window.lastOut = null; key(k === "menu" ? "Escape" : keyFor[k]); ok(window.lastOut, "key " + k + " works"); return window.lastOut; },
    choose: i => { if (i < 10) key(i === 9 ? "0" : String(i + 1)); else go((i + 1 > 10 ? "" : "") + shown.choices[i].label); }, back: () => key("Escape") });
`;
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 900, height: 900, show: false, webPreferences: { offscreen: true } });
  const errors = [];
  win.webContents.on("console-message", (e, level, message) => { const m = e.message || message, l = e.level !== undefined ? e.level : level; if (l === "error" || l === 3 || l === "warning" || l === 2) errors.push(m); });
  const shot = async name => { if (!process.env.TK_SHOT) return; const d = await win.webContents.executeJavaScript(`paint(null), canvas.toDataURL("image/png")`); fs.writeFileSync(path.join(process.env.TK_SHOT, name + ".png"), Buffer.from(d.split(",")[1], "base64")); };
  let out;
  try {
    if (process.env.TK_URL) await win.loadURL(process.env.TK_URL); else await win.loadFile(path.join(__dirname, "..", "www", "index.html"));
    out = await win.webContents.executeJavaScript(`(async () => { ${HELPERS}
      go("New profile"); const ins = document.querySelectorAll("#main input"); ins[0].value = "Sam"; ins[1].value = ins[2].value = "pw1"; go("Make my profile"); await tick(300);
      ok(document.activeElement && document.activeElement.id === "answer", "the name box has focus");
      const nm = document.getElementById("answer"); nm.value = "Robin"; key("Enter"); ok(st.name === "Robin" && st.page === "mode", "the mode comes after the name");
      key("2"); key("1"); ok(st.page === "tutask", "tutorial question");
      const r = robot(); r.choose(/Yes, start/); ok(document.activeElement.id === "world", "the world has focus"); ok(document.querySelector("[role=application] canvas"), "the picture");
      r.tutorial(); r.choose(/Go to level 1/); r.level(1); r.choose(/^Go on to level/); r.choose(/Begin/); key("ArrowUp"); await tick(400);
      return "HALF " + r.count();
    })()`);
    await shot("moat");
    await win.webContents.executeJavaScript(`location.reload()`); await new Promise(r => setTimeout(r, 1200));
    out += " " + await win.webContents.executeJavaScript(`(async () => { ${HELPERS}
        go("Sam"); document.getElementById("pw").value = "pw1"; go("Sign in"); await tick(300);
        ok(st.cur === 2 && st.page === "world" && canvas, "the game comes back in the moat level"); ok(TK.world(st).z === 26, "in the same place");
        const free = [...document.querySelectorAll(".pads button")].find(b => /^Dig/.test(b.textContent)); free.focus(); free.click(); ok(document.activeElement === free, "buttons keep the focus");
        key("ArrowLeft"); key("Escape"); ok(st.page === "menu", "Escape opens the menu"); key("Escape"); ok(st.page === "world", "and closes it");
        key("Escape"); btns().find(b => /Save my progress/.test(b.textContent)).click(); ok(/progress is saved, Sam/.test(document.getElementById("status").textContent), "saved from the game menu"); play(st); key("Escape");
        for (const t of ["Records", "Sign In", "Settings", "About", "Play"]) go(t); openTab("settings"); go("Voice cues"); ok(st.cues === 2 && /Voice cues.*all/.test(document.activeElement.textContent), "voice cues change, and keep the focus"); go("Play"); key("o"); ok(/Next goal/.test(document.getElementById("status").textContent), "key O");
        key("Escape"); go(shown.choices.length + ". Main menu"); const r = robot(); r.choose(/^Play level 2/); r.level(2); return "OK " + r.count() + " " + said.length;
      })()`);
    for (const [n, js] of [["level3", ""], ["hall", "4"], ["loch", "7"], ["dungeon", "6"], ["crown", "10"], ["free", "99"]]) {
      await win.webContents.executeJavaScript(`(() => { if ("${n}" === "level3") { TK.openWorld(st, 3); } else TK.openWorld(st, ${js || 3}); st.page = "world"; if (${js || 0} === 7) { TK.world(st).z = 24; } if (${js || 0} === 99) { st.page = "builder"; const v = TK.view(st); v.choices[5].go(); st.page = "world"; } play(st); return 1; })()`);
      await shot(n);
    }
    out = /HALF.*OK/.test(out) ? "OK web: tutorial, level 1 and level 2 won with the keyboard, saved, reloaded, signed in with a password. " + out : "FAILED " + out;
  } catch (e) { out = "FAILED " + e.message; }
  console.log(out);
  if (errors.length) console.log("CONSOLE: " + errors.join(" | "));
  app.exit(/^OK/.test(out) && !errors.length ? 0 : 1);
});
