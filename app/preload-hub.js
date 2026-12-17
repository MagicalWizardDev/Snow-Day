'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const INVOKE = ['hub:net', 'hub:pass-claim', 'hub:quit', 'hub:refresh-snow', 'hub:get', 'hub:open-present', 'hub:celebrate', 'hub:equip', 'hub:display-sizes', 'hub:set-wallpaper',
  'hub:settings', 'hub:login', 'hub:command', 'hub:request-keys', 'hub:open-privacy', 'hub:relaunch', 'hub:welcomed', 'hub:radio', 'hub:parade', 'hub:train', 'hub:seen', 'hub:events-read', 'hub:diag', 'hub:copy-report', 'hub:fix', 'hub:revealed', 'hub:letter-read', 'hub:report-bug', 'hub:copy-bug'];
const IN = ['hub:update', 'hub:navigate'];

contextBridge.exposeInMainWorld('snowHub', {
  invoke: (channel, ...args) => (INVOKE.includes(channel) ? ipcRenderer.invoke(channel, ...args) : Promise.reject(new Error('blocked'))),
  on: (channel, cb) => { if (IN.includes(channel)) ipcRenderer.on(channel, (_e, data) => cb(data)); },
});
