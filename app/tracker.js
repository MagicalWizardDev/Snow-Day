// Finds where the other apps' windows are on screen, front-most first.
// macOS: CoreGraphics window list.  Windows: EnumWindows + DWM frame bounds.
// Both are called directly through koffi (no helper processes).
'use strict';

let koffi = null;
try { koffi = require('koffi'); } catch (e) { console.error('[snow] koffi unavailable:', e.message); }

function macTracker(myPid) {
  const CF = koffi.load('/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation');
  const CG = koffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics');
  const CGRect = koffi.struct('SnowCGRect', { x: 'double', y: 'double', w: 'double', h: 'double' });

  const CGWindowListCopyWindowInfo = CG.func('void *CGWindowListCopyWindowInfo(uint32_t option, uint32_t relativeToWindow)');
  const CGRectMakeWithDictionaryRepresentation = CG.func('bool CGRectMakeWithDictionaryRepresentation(void *dict, _Out_ SnowCGRect *rect)');
  const CFArrayGetCount = CF.func('long CFArrayGetCount(void *arr)');
  const CFArrayGetValueAtIndex = CF.func('void *CFArrayGetValueAtIndex(void *arr, long idx)');
  const CFDictionaryGetValue = CF.func('void *CFDictionaryGetValue(void *dict, void *key)');
  const CFNumberGetValue = CF.func('bool CFNumberGetValue(void *num, int type, _Out_ double *value)');
  const CFStringCreateWithCString = CF.func('void *CFStringCreateWithCString(void *alloc, const char *str, uint32_t encoding)');
  const CFRelease = CF.func('void CFRelease(void *obj)');

  const UTF8 = 0x08000100;
  const key = (s) => CFStringCreateWithCString(null, s, UTF8); // created once, kept for app lifetime
  const K = {
    layer: key('kCGWindowLayer'),
    pid: key('kCGWindowOwnerPID'),
    num: key('kCGWindowNumber'),
    bounds: key('kCGWindowBounds'),
    alpha: key('kCGWindowAlpha'),
  };
  const kCFNumberDoubleType = 13;
  const OPTIONS = 1 /* OnScreenOnly */ | 16 /* ExcludeDesktopElements */;

  function num(dict, k, fallback) {
    const v = CFDictionaryGetValue(dict, k);
    if (!v) return fallback;
    const out = [0];
    return CFNumberGetValue(v, kCFNumberDoubleType, out) ? out[0] : fallback;
  }

  return function snapshot() {
    const arr = CGWindowListCopyWindowInfo(OPTIONS, 0);
    if (!arr) return [];
    const result = [];
    try {
      const n = CFArrayGetCount(arr);
      for (let i = 0; i < n; i++) {
        const d = CFArrayGetValueAtIndex(arr, i);
        if (!d) continue;
        if (num(d, K.layer, -1) !== 0) continue;          // normal app windows only
        if (num(d, K.pid, -1) === myPid) continue;        // not our own snow overlays
        if (num(d, K.alpha, 1) < 0.1) continue;           // invisible helper windows
        const bd = CFDictionaryGetValue(d, K.bounds);
        if (!bd) continue;
        const r = {};
        if (!CGRectMakeWithDictionaryRepresentation(bd, r)) continue;
        if (r.w < 120 || r.h < 60) continue;
        result.push({ id: 'm' + num(d, K.num, i), x: r.x, y: r.y, w: r.w, h: r.h });
      }
    } finally {
      CFRelease(arr);
    }
    return { list: result, active: result.length ? result[0].id : null };
  };
}

function winTracker(myPid) {
  const user32 = koffi.load('user32.dll');
  const dwmapi = koffi.load('dwmapi.dll');

  const EnumProc = koffi.proto('bool SnowEnumWindowsProc(void *hwnd, intptr_t lParam)');
  const EnumWindows = user32.func('bool EnumWindows(SnowEnumWindowsProc *cb, intptr_t lParam)');
  const IsWindowVisible = user32.func('bool IsWindowVisible(void *hwnd)');
  const IsIconic = user32.func('bool IsIconic(void *hwnd)');
  const GetWindowTextLengthW = user32.func('int GetWindowTextLengthW(void *hwnd)');
  const GetClassNameW = user32.func('int GetClassNameW(void *hwnd, void *buf, int maxCount)');
  const GetWindowLongW = user32.func('int32_t GetWindowLongW(void *hwnd, int index)');
  const GetWindowThreadProcessId = user32.func('uint32_t GetWindowThreadProcessId(void *hwnd, void *pidOut)');
  const GetWindowRect = user32.func('bool GetWindowRect(void *hwnd, void *rectOut)');
  const DwmGetWindowAttribute = dwmapi.func('int32_t DwmGetWindowAttribute(void *hwnd, uint32_t attr, void *out, uint32_t size)');

  const GWL_EXSTYLE = -20;
  const WS_EX_TOOLWINDOW = 0x00000080;
  const WS_EX_NOACTIVATE = 0x08000000;
  const DWMWA_EXTENDED_FRAME_BOUNDS = 9;
  const DWMWA_CLOAKED = 14;
  const SKIP_CLASSES = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd',
    'NotifyIconOverflowWindow', 'Windows.UI.Core.CoreWindow', 'TopLevelWindowForOverflowXamlIsland']);

  const classBuf = Buffer.alloc(512);
  const pidBuf = Buffer.alloc(4);
  const rectBuf = Buffer.alloc(16);
  const intBuf = Buffer.alloc(4);

  const GetForegroundWindow = user32.func('void *GetForegroundWindow()');

  // Event-driven updates: Windows tells us whenever a window moves, opens, closes,
  // minimizes or comes to the front, so the snow reacts immediately.
  let onEvent = null;
  try {
    const WinEventProc = koffi.proto('void SnowWinEventProc(void *hook, uint32_t event, void *hwnd, int32_t idObject, int32_t idChild, uint32_t thread, uint32_t time)');
    const SetWinEventHook = user32.func('void *SetWinEventHook(uint32_t eventMin, uint32_t eventMax, void *hmod, SnowWinEventProc *proc, uint32_t pid, uint32_t tid, uint32_t flags)');
    const cb = koffi.register((hook, ev, hwnd, idObject) => {
      if (idObject === 0 && onEvent) onEvent();
    }, koffi.pointer(WinEventProc));
    const SKIPOWN = 0x0002; // WINEVENT_OUTOFCONTEXT (0) | WINEVENT_SKIPOWNPROCESS
    const h1 = SetWinEventHook(0x0003, 0x0017, null, cb, 0, 0, SKIPOWN);   // foreground, move/size, minimize
    const h2 = SetWinEventHook(0x8001, 0x800b, null, cb, 0, 0, SKIPOWN);   // destroy, show, hide, location change
    snapshotEvents.ok = !!(h1 && h2);
    snapshotEvents.keep = cb;
  } catch (e) { snapshotEvents.ok = false; }
  snapshotEvents.set = (fn) => { onEvent = fn; };

  function snapshot() {
    const result = [];
    EnumWindows((hwnd) => {
      try {
        if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) return true;
        if (GetWindowTextLengthW(hwnd) === 0) return true;
        const ex = GetWindowLongW(hwnd, GWL_EXSTYLE);
        if ((ex & WS_EX_TOOLWINDOW) || (ex & WS_EX_NOACTIVATE)) return true;
        intBuf.writeInt32LE(0, 0);
        if (DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, intBuf, 4) === 0 && intBuf.readInt32LE(0) !== 0) return true;
        GetWindowThreadProcessId(hwnd, pidBuf);
        if (pidBuf.readUInt32LE(0) === myPid) return true;
        const len = GetClassNameW(hwnd, classBuf, 255);
        if (len > 0 && SKIP_CLASSES.has(classBuf.toString('utf16le', 0, len * 2))) return true;
        if (DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, rectBuf, 16) !== 0) {
          if (!GetWindowRect(hwnd, rectBuf)) return true;
        }
        const l = rectBuf.readInt32LE(0), t = rectBuf.readInt32LE(4);
        const r = rectBuf.readInt32LE(8), b = rectBuf.readInt32LE(12);
        if (r - l < 120 || b - t < 60) return true;
        result.push({ id: 'w' + String(koffi.address(hwnd)), x: l, y: t, w: r - l, h: b - t, physical: true });
      } catch (e) { /* skip odd windows */ }
      return true;
    }, 0);
    let active = null;
    try { const fg = GetForegroundWindow(); if (fg) active = 'w' + String(koffi.address(fg)); } catch (e) {}
    return { list: result, active };
  }
  snapshot.events = snapshotEvents;
  return snapshot;
}
const snapshotEvents = { ok: false, set() {} };

/**
 * Calls onUpdate({list, active}) whenever windows change.
 * list entries: {id, x, y, w, h} in screen coordinates, front-most first; `active` is the
 * id of the window you're working in. On Windows coordinates are physical pixels
 * (main.js converts them).
 * Windows: event-driven (with a slow safety poll). macOS: adaptive polling that
 * speeds up while windows are moving.
 */
function startTracker(onUpdate) {
  if (!koffi) return () => {};
  let snapshot;
  try {
    if (process.platform === 'darwin') snapshot = macTracker(process.pid);
    else if (process.platform === 'win32') snapshot = winTracker(process.pid);
    else return () => {};
  } catch (e) {
    console.error('[snow] window tracking unavailable:', e.message);
    return () => {};
  }
  const eventDriven = !!(snapshot.events && snapshot.events.ok);
  // fast while windows are moving (so lights and snow stay glued to tab tops), calmer when still
  const IDLE_MS = eventDriven ? 1000 : 100;
  const BUSY_MS = 16;
  let last = '';
  let failures = 0;
  let busyUntil = 0;
  let timer = null;
  let stopped = false;
  let pendingEvent = null;

  function poll() {
    try {
      const snap = snapshot();
      const s = JSON.stringify(snap);
      if (s !== last) { last = s; busyUntil = Date.now() + 1500; onUpdate(snap); }
      failures = 0;
    } catch (e) {
      if (++failures === 20) console.error('[snow] window tracking keeps failing:', e.message);
    }
  }
  function loop() {
    if (stopped) return;
    poll();
    timer = setTimeout(loop, Date.now() < busyUntil ? BUSY_MS : IDLE_MS);
  }
  if (eventDriven) {
    snapshot.events.set(() => {
      if (pendingEvent) return;
      pendingEvent = setTimeout(() => { pendingEvent = null; poll(); }, 4);
    });
  }
  loop();
  return () => { stopped = true; clearTimeout(timer); if (pendingEvent) clearTimeout(pendingEvent); };
}

module.exports = { startTracker };
