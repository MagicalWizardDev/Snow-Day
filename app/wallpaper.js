// Reads and sets the real desktop wallpaper, then checks that it actually changed.
'use strict';
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

let koffi = null;
try { koffi = require('koffi'); } catch (e) { /* */ }

// ---------------- macOS ----------------
// Method 1: NSWorkspace (no permission needed). argv: "width,height,path" per rendered size;
// each screen gets the closest size.
const MAC_SET = `
ObjC.import('Foundation');
ObjC.import('AppKit');
function run(argv) {
  var opts = [];
  for (var a = 0; a < argv.length; a++) { var p = String(argv[a]).split(','); opts.push({ w: Number(p[0]), h: Number(p[1]), path: p.slice(2).join(',') }); }
  var ws = $.NSWorkspace.sharedWorkspace;
  var screens = $.NSScreen.screens;
  var n = screens.count;
  var errors = [];
  for (var i = 0; i < n; i++) {
    var sc = screens.objectAtIndex(i);
    var k = sc.backingScaleFactor || 1;
    var fr = sc.frame;
    var fw = fr.size.width * k, fh = fr.size.height * k;
    var best = opts[0], bestD = 1e18;
    for (var j = 0; j < opts.length; j++) { var d = Math.abs(opts[j].w - fw) + Math.abs(opts[j].h - fh); if (d < bestD) { bestD = d; best = opts[j]; } }
    var err = Ref();
    var ok = ws.setDesktopImageURLForScreenOptionsError($.NSURL.fileURLWithPath(best.path), sc, $.NSDictionary.dictionary, err);
    if (!ok) errors.push('screen ' + i + ': ' + (err[0] ? ObjC.unwrap(err[0].localizedDescription) : 'refused'));
  }
  return errors.length ? 'ERR ' + errors.join('; ') : 'ok';
}`;
const MAC_GET = `
ObjC.import('AppKit');
function run() {
  var u = $.NSWorkspace.sharedWorkspace.desktopImageURLForScreen($.NSScreen.mainScreen);
  return u ? ObjC.unwrap(u.path) : '';
}`;
// Method 2: System Events (macOS asks once whether Snow Day may control System Events).
const MAC_SET_SE = [
  'on run argv',
  '  set p to item 1 of argv',
  '  tell application "System Events"',
  '    repeat with d in desktops',
  '      set picture of d to p',
  '    end repeat',
  '  end tell',
  '  return "ok"',
  'end run',
];

function run(cmd, args, timeout) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: timeout || 20000 }, (err, out, errOut) => {
      if (err) reject(new Error((String(errOut || '').trim() || err.message).slice(0, 300)));
      else resolve(String(out).trim());
    });
  });
}
const OSA = '/usr/bin/osascript';
const jxa = (script, args) => run(OSA, ['-l', 'JavaScript', '-e', script, ...(args || [])]);
const applescript = (lines, args) => run(OSA, [...lines.flatMap((l) => ['-e', l]), ...(args || [])]);

function sameFile(a, b) {
  if (!a || !b) return false;
  try { return fs.realpathSync(a) === fs.realpathSync(b); } catch (e) { return path.basename(a) === path.basename(b); }
}

async function setMac(files) {
  const problems = [];
  try {
    const r = await jxa(MAC_SET, files.map((f) => `${f.w},${f.h},${f.file}`));
    if (r.startsWith('ERR')) problems.push(r.slice(4));
  } catch (e) { problems.push(e.message); }
  await new Promise((r) => setTimeout(r, 400));
  let now = '';
  try { now = await jxa(MAC_GET); } catch (e) { /* */ }
  if (files.some((f) => sameFile(now, f.file))) return { ok: true, method: 'NSWorkspace' };

  // fallback
  try {
    await applescript(MAC_SET_SE, [files[0].file]);
    await new Promise((r) => setTimeout(r, 400));
    try { now = await jxa(MAC_GET); } catch (e) { /* */ }
    if (files.some((f) => sameFile(now, f.file))) return { ok: true, method: 'System Events' };
    problems.push('System Events did not change it');
  } catch (e) {
    if (/not allowed|-1743|not authorized/i.test(e.message)) problems.push('Snow Day needs permission to control System Events (System Settings > Privacy & Security > Automation)');
    else problems.push(e.message);
  }
  throw new Error(problems.join(' | ') || 'macOS did not change the wallpaper');
}

// ---------------- Windows ----------------
let spi = null;
function winSPI() {
  if (!spi) {
    const user32 = koffi.load('user32.dll');
    spi = user32.func('bool SystemParametersInfoW(uint32_t action, uint32_t param, void *pv, uint32_t winIni)');
  }
  return spi;
}
function winGet() {
  const buf = Buffer.alloc(1040);
  if (!winSPI()(0x0073 /* SPI_GETDESKWALLPAPER */, 520, buf, 0)) return '';
  const s = buf.toString('utf16le');
  return s.slice(0, s.indexOf('\0') < 0 ? s.length : s.indexOf('\0'));
}
async function setWin(files) {
  // "Fill" style, not tiled, so the picture covers every screen without bars
  try {
    await run('reg', ['add', 'HKCU\\Control Panel\\Desktop', '/v', 'WallpaperStyle', '/t', 'REG_SZ', '/d', '10', '/f']);
    await run('reg', ['add', 'HKCU\\Control Panel\\Desktop', '/v', 'TileWallpaper', '/t', 'REG_SZ', '/d', '0', '/f']);
  } catch (e) { /* style is optional */ }
  const file = files[0].file;
  const buf = Buffer.from(file + '\0', 'utf16le');
  const ok = winSPI()(0x0014 /* SPI_SETDESKWALLPAPER */, 0, buf, 0x01 | 0x02);
  if (!ok) throw new Error('Windows refused the wallpaper change');
  const now = winGet();
  if (now && !sameFile(now, file) && !/TranscodedWallpaper/i.test(now)) throw new Error('Windows kept the old wallpaper');
  return { ok: true, method: 'SystemParametersInfo' };
}

async function getWallpaper() {
  if (process.platform === 'darwin') return jxa(MAC_GET);
  if (process.platform === 'win32') return winGet();
  return '';
}

/** files: [{ w, h, file }] (first = main display), or a single path string */
async function setWallpaper(files) {
  if (typeof files === 'string') files = [{ w: 0, h: 0, file: files }];
  for (const f of files) if (!fs.existsSync(f.file)) throw new Error('The wallpaper image file is missing');
  if (process.platform === 'darwin') return setMac(files);
  if (process.platform === 'win32') return setWin(files);
  throw new Error('Changing the wallpaper isn’t supported on this system');
}

module.exports = { getWallpaper, setWallpaper };
