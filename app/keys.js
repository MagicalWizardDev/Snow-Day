// Counts key presses anywhere on the computer. It only counts: it never looks at or
// stores which keys were pressed.
//  macOS:   reads the system's running key-down counter once a second
//           (needs Input Monitoring permission).
//  Windows: Raw Input on a hidden window (no permission needed).
'use strict';

let koffi = null;
try { koffi = require('koffi'); } catch (e) { /* no counting */ }

function macCounter(onKeys) {
  const CG = koffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics');
  const counter = CG.func('uint32_t CGEventSourceCounterForEventType(int32_t stateID, uint32_t eventType)');
  let preflight = () => true, request = () => true;
  try {
    const pf = CG.func('bool CGPreflightListenEventAccess()');
    const rq = CG.func('bool CGRequestListenEventAccess()');
    preflight = () => pf(); request = () => rq();
  } catch (e) { /* older macOS: no permission API */ }

  const HID = 1, KEY_DOWN = 10;
  let last = counter(HID, KEY_DOWN);
  let lastChange = Date.now();
  const timer = setInterval(() => {
    let now;
    try { now = counter(HID, KEY_DOWN); } catch (e) { return; }
    let delta = (now - last) >>> 0; // handles wrap-around
    last = now;
    if (delta > 0 && delta < 5000) { lastChange = Date.now(); onKeys(delta); }
  }, 1000);
  return {
    stop: () => clearInterval(timer),
    status: () => {
      let ok = true;
      try { ok = preflight(); } catch (e) { ok = true; }
      return { ok, needsPermission: !ok, platform: 'darwin', lastCount: lastChange };
    },
    requestPermission: () => { try { return request(); } catch (e) { return false; } },
  };
}

function winCounter(onKeys, helperWindow) {
  const user32 = koffi.load('user32.dll');
  const RegisterRawInputDevices = user32.func('bool RegisterRawInputDevices(void *devices, uint32_t num, uint32_t size)');
  const GetRawInputData = user32.func('uint32_t GetRawInputData(uintptr_t hRawInput, uint32_t command, void *data, void *size, uint32_t headerSize)');

  const RID_INPUT = 0x10000003, RIM_TYPEKEYBOARD = 1, RIDEV_INPUTSINK = 0x00000100;
  const HEADER = 24; // RAWINPUTHEADER on 64-bit Windows
  const hwnd = helperWindow.getNativeWindowHandle();
  const dev = Buffer.alloc(16);
  dev.writeUInt16LE(0x01, 0);         // usUsagePage: generic desktop
  dev.writeUInt16LE(0x06, 2);         // usUsage: keyboard
  dev.writeUInt32LE(RIDEV_INPUTSINK, 4);
  hwnd.copy(dev, 8, 0, Math.min(8, hwnd.length));
  if (!RegisterRawInputDevices(dev, 1, 16)) throw new Error('RegisterRawInputDevices failed');

  const data = Buffer.alloc(64);
  const size = Buffer.alloc(4);
  const down = new Set();
  let pending = 0;
  helperWindow.hookWindowMessage(0x00ff /* WM_INPUT */, (_wParam, lParam) => {
    try {
      const h = lParam.length >= 8 ? lParam.readBigUInt64LE(0) : BigInt(lParam.readUInt32LE(0));
      size.writeUInt32LE(data.length, 0);
      const n = GetRawInputData(h, RID_INPUT, data, size, HEADER);
      if (n === 0xffffffff || n < HEADER + 16) return;
      if (data.readUInt32LE(0) !== RIM_TYPEKEYBOARD) return;
      const flags = data.readUInt16LE(HEADER + 2);
      const vkey = data.readUInt16LE(HEADER + 6);
      if (flags & 1) down.delete(vkey);              // key released
      else if (!down.has(vkey)) { down.add(vkey); pending++; } // new press (ignore auto-repeat)
    } catch (e) { /* ignore */ }
  });
  const timer = setInterval(() => { if (pending) { const n = pending; pending = 0; onKeys(n); } }, 1000);
  return {
    stop: () => { clearInterval(timer); try { helperWindow.unhookWindowMessage(0x00ff); } catch (e) {} },
    status: () => ({ ok: true, needsPermission: false, platform: 'win32' }),
    requestPermission: () => true,
  };
}

function startKeyCounter(onKeys, opts) {
  const none = { stop() {}, status: () => ({ ok: false, needsPermission: false, platform: process.platform, unavailable: true }), requestPermission: () => false };
  if (!koffi) return none;
  try {
    if (process.platform === 'darwin') return macCounter(onKeys);
    if (process.platform === 'win32' && opts && opts.helperWindow) return winCounter(onKeys, opts.helperWindow);
  } catch (e) {
    console.error('[snow] key counting unavailable:', e.message);
  }
  return none;
}

module.exports = { startKeyCounter };
