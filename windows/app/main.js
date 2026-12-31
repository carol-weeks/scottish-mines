// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines for Windows: shows the screens in www in a window that NVDA, JAWS
// and Narrator can read. voices.js makes the voices, in a process of its own, so that
// the window never has to wait. It never uses the internet.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
const { app, BrowserWindow, Menu, ipcMain, session, utilityProcess } = require("electron");
const path = require("path");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
if (!app.requestSingleInstanceLock()) app.quit();
let win = null, voices = null, starts = 0;
const waiting = new Map();
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
function answer(m) { waiting.delete(m.id); if (win && !win.isDestroyed()) win.webContents.send("voice", m.id, m.wav || null, m.ms || 0); }
function startVoices() {
  starts++;
  voices = utilityProcess.fork(path.join(__dirname, "voices.js"), [], { cwd: path.join(__dirname, "voices"), serviceName: "Scottish Mines voices", stdio: "ignore" });
  voices.on("message", answer);
  voices.on("exit", () => {
    voices = null; if (!win || win.isDestroyed()) return;
    if (starts < 6) { startVoices(); waiting.forEach(ask => voices.postMessage(ask)); } else waiting.forEach((_a, id) => answer({ id: id }));
  });
}
ipcMain.on("reader", e => { e.returnValue = app.accessibilitySupportEnabled; });
ipcMain.on("make", (_e, ask) => { if (!voices) { answer({ id: ask.id }); return; } waiting.set(ask.id, ask); voices.postMessage(ask); });
ipcMain.on("drop", (_e, id) => { waiting.forEach((_a, k) => { if (k <= id) waiting.delete(k); }); if (voices) voices.postMessage({ drop: id }); });
ipcMain.on("quit", () => { if (win) win.close(); });
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(file|blob|devtools):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((_w, _p, done) => done(false));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "&File", submenu: [{ role: "quit", label: "E&xit" }] },
    { role: "editMenu" },
    { label: "&View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { role: "togglefullscreen" }] }
  ]));
  startVoices();
  win = new BrowserWindow({ width: 1000, height: 780, title: "Scottish Mines", icon: path.join(__dirname, "icon.ico"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.on("close", () => session.defaultSession.flushStorageData());
  win.loadFile(path.join(__dirname, "www", "index.html"));
});
app.on("window-all-closed", () => app.quit());
