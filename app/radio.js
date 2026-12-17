// The radio under the sign: shows what Spotify is playing and works as its remote.
// macOS: talks to the Spotify app with AppleScript (asks once for Automation permission).
// Windows: reads the Spotify window title (it shows "Artist - Song" while playing)
//          and sends the standard media keys (play/pause, next, previous, volume).
'use strict';

const { execFile } = require('child_process');

let koffi = null;
try { koffi = require('koffi'); } catch (e) {}

// ---------------- macOS ----------------
const MAC_STATUS = `
if application "Spotify" is running then
  tell application "Spotify"
    set st to player state as string
    set n to ""
    set a to ""
    try
      set n to name of current track
      set a to artist of current track
    end try
    set v to sound volume
    return "1" & tab & st & tab & n & tab & a & tab & (v as string)
  end tell
else
  return "0"
end if`;

function osa(script, timeout) {
  return new Promise((resolve, reject) => {
    execFile('/usr/bin/osascript', ['-e', script], { timeout: timeout || 8000 }, (err, stdout, stderr) => {
      if (err) { err.message = (stderr || err.message || '').trim(); reject(err); }
      else resolve(String(stdout).replace(/\n$/, ''));
    });
  });
}

// Automation permission, asked of macOS directly (AEDeterminePermissionToAutomateTarget):
// checks without a prompt, and only shows the prompt when the person asks to connect.
const SPOTIFY_ID = 'com.spotify.client';
const PERM = { GRANTED: 0, DENIED: -1743, NOT_ASKED: -1744, NOT_RUNNING: -600 };
let aeApi = null;
function macAE() {
  if (aeApi !== null) return aeApi;
  aeApi = false;
  try {
    const cs = koffi.load('/System/Library/Frameworks/CoreServices.framework/CoreServices');
    aeApi = {
      create: cs.func('int16_t AECreateDesc(uint32_t typeCode, const char *dataPtr, int64_t dataSize, void *result)'),
      dispose: cs.func('int16_t AEDisposeDesc(void *desc)'),
      determine: cs.func('int32_t AEDeterminePermissionToAutomateTarget(void *target, uint32_t evClass, uint32_t evId, uint8_t ask)'),
    };
  } catch (e) { aeApi = false; }
  return aeApi;
}
// resolves to the OSStatus (0 = allowed), or null if the check isn't available
function macPermission(ask) {
  const ae = koffi && macAE();
  if (!ae) return Promise.resolve(null);
  return new Promise((resolve) => {
    const desc = Buffer.alloc(32);   // AEDesc is 12 bytes; extra room is harmless
    const bundle = Buffer.from(SPOTIFY_ID, 'utf8');
    let err;
    try { err = ae.create(0x62756e64 /* 'bund' */, bundle, bundle.length, desc); } catch (e) { return resolve(null); }
    if (err !== 0) return resolve(null);
    // with ask = true macOS shows its prompt and waits for the answer, so run it off the main thread
    ae.determine.async(desc, 0x2a2a2a2a, 0x2a2a2a2a /* '****' any event */, ask ? 1 : 0, (e2, res) => {
      try { ae.dispose(desc); } catch (e3) {}
      resolve(e2 ? null : res);
    });
  });
}

function run(cmd, args, timeout) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeout || 4000 }, (err, out) => resolve(err ? null : String(out)));
  });
}

function macRadio() {
  let installed = null, checkedAt = 0, granted = false;
  const os = require('os');
  async function isInstalled() {
    if (installed && Date.now() - checkedAt < 600000) return true;
    if (installed === false && Date.now() - checkedAt < 20000) return false;
    checkedAt = Date.now();
    const fs = require('fs');
    installed = ['/Applications/Spotify.app', os.homedir() + '/Applications/Spotify.app'].some((p) => fs.existsSync(p));
    if (!installed) { const out = await run('/usr/bin/mdfind', ['kMDItemCFBundleIdentifier == "' + SPOTIFY_ID + '"']); installed = !!(out && out.trim()); }
    return installed;
  }
  async function isRunning() { return (await run('/usr/bin/pgrep', ['-x', 'Spotify'])) !== null; }
  function permState(code) {
    if (code === PERM.DENIED) return 'denied';
    if (code === PERM.NOT_ASKED) return 'needs-permission';
    if (code === PERM.NOT_RUNNING) return 'closed';
    return null;
  }
  async function waitRunning(ms) { const end = Date.now() + ms; while (Date.now() < end) { if (await isRunning()) return true; await new Promise((r) => setTimeout(r, 500)); } return false; }

  const api = {
    lastError: '',
    async status() {
      if (!(await isInstalled())) return { state: 'missing' };
      if (!(await isRunning())) return { state: 'closed' };
      if (!granted) {
        const code = await macPermission(false);
        if (code === PERM.GRANTED) granted = true;
        else if (permState(code)) return { state: permState(code) };
        // null / unknown code: the check isn't available, so just try AppleScript below
      }
      try {
        const out = await osa(MAC_STATUS, granted ? 8000 : 120000);   // a permission prompt may be up: never cut it off
        if (out === '0') return { state: 'closed' };
        const [, st, track, artist, vol] = out.split('\t');
        granted = true;
        return { state: st === 'playing' ? 'playing' : 'paused', track: track || '', artist: artist || '', volume: Number(vol) || 0 };
      } catch (e) {
        if (/-1743|not allowed|Not authorized/i.test(e.message)) { granted = false; return { state: 'denied' }; }
        if (/-1744/.test(e.message)) { granted = false; return { state: 'needs-permission' }; }
        if (/-1728|-600|isn.t running/i.test(e.message)) return { state: 'closed' };
        api.lastError = e.message;
        return { state: 'error', error: e.message.slice(0, 200) };
      }
    },
    // the "Connect Spotify" button: open Spotify if needed, then show macOS's permission prompt
    async connect() {
      if (!(await isInstalled())) { require('electron').shell.openExternal('https://www.spotify.com/download/'); return 'missing'; }
      if (!(await isRunning())) {
        await run('/usr/bin/open', ['-b', SPOTIFY_ID], 8000);
        if (!(await waitRunning(15000))) return 'closed';
        await new Promise((r) => setTimeout(r, 1500));
      }
      let code = await macPermission(true);
      if (code === null) {
        // no direct check available: a harmless AppleScript makes macOS ask instead (no time limit while the prompt is up)
        try { await osa('tell application id "' + SPOTIFY_ID + '" to get player state', 120000); code = 0; }
        catch (e) { code = /-1743|not allowed/i.test(e.message) ? PERM.DENIED : (api.lastError = e.message, -1); }
      }
      if (code === PERM.GRANTED) { granted = true; return 'granted'; }
      if (code === PERM.DENIED) { granted = false; await api.command('privacy'); return 'denied'; }
      return 'error';
    },
    async command(cmd, arg) {
      if (cmd === 'open') return run('/usr/bin/open', ['-b', SPOTIFY_ID], 8000);
      if (cmd === 'privacy') return run('/usr/bin/open', ['x-apple.systempreferences:com.apple.preference.security?Privacy_Automation'], 8000);
      if (cmd === 'connect') return api.connect();
      const map = { playpause: 'playpause', next: 'next track', prev: 'previous track' };
      if (map[cmd]) return osa(`if application "Spotify" is running then tell application "Spotify" to ${map[cmd]}`, 15000);
      if (cmd === 'volume') {
        const v = Math.max(0, Math.min(100, Math.round(Number(arg) || 0)));
        return osa(`if application "Spotify" is running then tell application "Spotify" to set sound volume to ${v}`, 15000);
      }
    },
    volumeKind: 'spotify',
  };
  return api;
}

// ---------------- Windows ----------------
function winRadio() {
  const user32 = koffi.load('user32.dll');
  const kernel32 = koffi.load('kernel32.dll');
  const EnumProc = koffi.proto('bool SnowRadioEnumProc(void *hwnd, intptr_t lParam)');
  const EnumWindows = user32.func('bool EnumWindows(SnowRadioEnumProc *cb, intptr_t lParam)');
  const GetWindowTextW = user32.func('int GetWindowTextW(void *hwnd, void *buf, int maxCount)');
  const GetClassNameW = user32.func('int GetClassNameW(void *hwnd, void *buf, int maxCount)');
  const GetWindowThreadProcessId = user32.func('uint32_t GetWindowThreadProcessId(void *hwnd, void *pidOut)');
  const keybd_event = user32.func('void keybd_event(uint8_t vk, uint8_t scan, uint32_t flags, uintptr_t extra)');
  const OpenProcess = kernel32.func('void *OpenProcess(uint32_t access, bool inherit, uint32_t pid)');
  const QueryFullProcessImageNameW = kernel32.func('bool QueryFullProcessImageNameW(void *h, uint32_t flags, void *buf, _Inout_ uint32_t *size)');
  const CloseHandle = kernel32.func('bool CloseHandle(void *h)');

  const titleBuf = Buffer.alloc(1024), classBuf = Buffer.alloc(256), pidBuf = Buffer.alloc(4), nameBuf = Buffer.alloc(1040);
  const pidIsSpotify = new Map();   // pid -> bool, cached
  function isSpotify(pid) {
    if (pidIsSpotify.has(pid)) return pidIsSpotify.get(pid);
    let yes = false;
    const h = OpenProcess(0x1000, false, pid);   // PROCESS_QUERY_LIMITED_INFORMATION
    if (h) {
      const size = [520];
      if (QueryFullProcessImageNameW(h, 0, nameBuf, size)) yes = /\\spotify\.exe$/i.test(nameBuf.toString('utf16le', 0, size[0] * 2));
      CloseHandle(h);
    }
    pidIsSpotify.set(pid, yes);
    return yes;
  }
  let lastTrack = { track: '', artist: '' };
  let cacheAge = 0;
  function findTitle() {
    if (++cacheAge > 30) { pidIsSpotify.clear(); cacheAge = 0; }
    let found = null;
    EnumWindows((hwnd) => {
      const cl = GetClassNameW(hwnd, classBuf, 127);
      if (cl <= 0 || !classBuf.toString('utf16le', 0, cl * 2).startsWith('Chrome_WidgetWin')) return true;
      const n = GetWindowTextW(hwnd, titleBuf, 511);
      if (n <= 0) return true;
      GetWindowThreadProcessId(hwnd, pidBuf);
      if (!isSpotify(pidBuf.readUInt32LE(0))) return true;
      found = titleBuf.toString('utf16le', 0, n * 2);
      return false;
    }, 0);
    return found;
  }
  function tap(vk) {
    keybd_event(vk, 0, 1, 0);       // KEYEVENTF_EXTENDEDKEY
    keybd_event(vk, 0, 1 | 2, 0);   // + KEYEVENTF_KEYUP
  }
  return {
    async status() {
      const title = findTitle();
      if (title == null) return { state: 'closed' };
      const i = title.indexOf(' - ');
      if (i > 0 && !/^Spotify( Free| Premium)?$/i.test(title)) {
        lastTrack = { artist: title.slice(0, i), track: title.slice(i + 3) };
        return { state: 'playing', ...lastTrack };
      }
      if (/advertisement/i.test(title)) return { state: 'playing', track: 'Advertisement', artist: 'Spotify' };
      return { state: 'paused', ...lastTrack };
    },
    async connect() {
      if (findTitle() == null) { await require('electron').shell.openExternal('spotify:'); return 'opening'; }
      return 'granted';
    },
    async command(cmd) {
      if (cmd === 'open' || cmd === 'connect') return cmd === 'connect' ? this.connect() : require('electron').shell.openExternal('spotify:');
      const VK = { playpause: 0xB3, next: 0xB0, prev: 0xB1, volup: 0xAF, voldown: 0xAE };
      if (VK[cmd]) { tap(VK[cmd]); if (cmd === 'volup' || cmd === 'voldown') tap(VK[cmd]); }
    },
    volumeKind: 'system',
  };
}

function createRadio() {
  try {
    if (process.platform === 'darwin') return macRadio();
    if (process.platform === 'win32' && koffi) return winRadio();
  } catch (e) { console.error('[snow] radio unavailable:', e.message); }
  return { async status() { return { state: 'unsupported' }; }, async command() {}, async connect() { return 'unsupported'; }, volumeKind: 'none' };
}

module.exports = { createRadio };
