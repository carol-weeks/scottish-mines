// SPDX-License-Identifier: AGPL-3.0-or-later
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("AppNative", {
  isScreenReaderOn: () => ipcRenderer.sendSync("reader"),
  make: (id, who, speed, text) => ipcRenderer.send("make", { id: +id, who: String(who), speed: +speed, text: String(text) }),
  drop: id => ipcRenderer.send("drop", +id),
  onVoice: fn => ipcRenderer.on("voice", (_e, id, wav, ms) => fn(id, wav, ms)),
  quit: () => ipcRenderer.send("quit")
});
