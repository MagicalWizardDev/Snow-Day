'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const IN = ['init', 'bounds', 'windows', 'settings', 'command', 'loadout', 'cursor', 'storm', 'celebrate', 'sign', 'presents', 'present-drop', 'toast', 'progress', 'sleigh', 'globe', 'cocoa', 'radio', 'bulletin', 'parade', 'train', 'wake', 'rareflake', 'idle', 'mp', 'snowday', 'icestorm'];
const OUT = ['set-clickable', 'open-hub', 'stats', 'cocoa-drink', 'radio-cmd', 'radio-pos', 'diag', 'tip-seen', 'alive', 'gl-lost', 'flake-caught', 'snow-event', 'mp-click', 'mp-done', 'mp-dropped', 'present-released', 'letter-dropped', 'icicle-crack'];

contextBridge.exposeInMainWorld('snowBridge', {
  on: (channel, cb) => { if (IN.includes(channel)) ipcRenderer.on(channel, (_e, data) => cb(data)); },
  send: (channel, data) => { if (OUT.includes(channel)) ipcRenderer.send(channel, data); },
});
