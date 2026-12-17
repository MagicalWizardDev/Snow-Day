// Two copies of the app's connection code (app/net.js) against the local server.
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import path from 'path';
const require = createRequire(import.meta.url);
const { createNet } = require('../../app/net.js');
const { createStore } = require('../../app/store.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (c, l) => { c ? pass++ : fail++; console.log(c ? '  ok  ' : '  FAIL', l); };
function player(name, owned) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdn-'));
  const store = createStore(dir);
  for (const id of owned) store.receiveItem(id);
  const settings = { online: true, server: 'http://127.0.0.1:8787', playerName: name };
  const events = [];
  const net = createNet({ dir, store, getSettings: () => settings, log: () => {}, emit: (k, a, b) => events.push([k, a, b]) });
  return { name, dir, store, settings, events, net, saw: (k) => events.filter((e) => e[0] === k) };
}
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await sleep(100); } return false; };

const A = player('Maya', ['sky-pine', 'avatar-penguin', 'mail-aurora-courier']), B = player('Leo', ['train-candy']);
A.store.receiveItem('sky-pine');   // a spare to gift
A.net.connect(); B.net.connect();
ok(await until(() => A.net.status() === 'online' && B.net.status() === 'online'), 'both apps sign up and go online');
ok(fs.existsSync(path.join(A.dir, 'online.json')) && JSON.parse(fs.readFileSync(path.join(A.dir, 'online.json'))).token, 'key saved in its own file');
ok(!fs.readFileSync(path.join(A.dir, 'progress.json'), 'utf8').includes('token'), 'progress.json has no key in it');
A.store.equip('avatar-penguin'); A.store.equip('mail-aurora-courier'); A.net.syncProfile();
ok(await until(() => A.net.state().me && A.net.state().me.avatar === 'penguin' && A.net.state().me.company === 'aurora-courier'), 'equipped avatar + mail company reach the server');
const code = B.net.state().me.code;
ok((await A.net.addFriend(code)).sent, 'friend request by code');
ok(await until(() => B.net.state().requests.length === 1), 'Leo sees the request');
await B.net.accept(A.net.state().me.id);
ok(await until(() => A.net.state().friends.length === 1 && A.net.state().friends[0].online), 'friends, and Maya sees Leo online');
const lc = await A.net.lobbyCreate(); await B.net.lobbyJoin(lc.code);
ok(await until(() => A.net.state().lobby.members.length === 2), 'lobby with both');
await B.net.chat('hello from Leo ❄');
ok(await until(() => A.saw('chat').length === 1), 'chat reaches Maya: ' + (A.saw('chat')[0] || [, {}])[1].text);
await A.net.poke(B.net.state().me.id, 'wave');
ok(await until(() => B.saw('poke').length === 1), 'wave reaches Leo');
const sent = await A.net.sendMail(B.net.state().me.id, 'item', 'sky-pine', null);
ok(sent.t === 'mail-sent' && A.saw('mail-out').length === 1, 'gift sent; Maya\'s truck + plane start');
ok(!A.store.spares()['sky-pine'] && A.store.get().owned.includes('sky-pine'), 'the spare left, her own Pine & Lights stayed');
ok(await until(() => B.saw('mail-in').length === 1, 30000), 'it lands on Leo\'s screen');
B.net.mailDone(B.saw('mail-in')[0][1].id);
ok(await until(() => A.saw('mail-landed').length === 1), 'Leo\'s plane-left message sends Maya\'s plane home');
const op = await B.net.openMail(B.saw('mail-in')[0][1].id);
ok(op.got && op.got.item.id === 'sky-pine' && B.store.get().owned.includes('sky-pine'), 'Leo opens it and now owns Pine & Lights');
const ts = await A.net.tradeStart(B.net.state().me.id);
await until(() => B.net.state().trade);
await A.net.tradeSet(ts.id, ['avatar-penguin']); await B.net.tradeSet(ts.id, ['train-candy']);
await until(() => A.net.state().trade && A.net.state().trade.aItems.length && A.net.state().trade.bItems.length);
const v = A.net.state().trade.ver;
await A.net.tradeReady(ts.id, v, true); await B.net.tradeReady(ts.id, v, true);
ok(await until(() => A.saw('trade-done').length && B.saw('trade-done').length), 'trade completes for both');
ok(A.store.get().owned.includes('train-candy') && !A.store.get().owned.includes('avatar-penguin') && A.store.get().equipped.avatar === 'avatar-snowman', 'Maya: got the train, penguin gone, avatar back to Snowman');
ok(B.store.get().owned.includes('avatar-penguin') && !B.store.get().owned.includes('train-candy'), 'Leo: got the penguin, train gone');
// server down -> the app keeps working, then comes back
B.net.disconnect();
ok(await until(() => A.net.state().friends[0] && !A.net.state().friends[0].online), 'Maya sees Leo go offline');
B.net.connect();
ok(await until(() => B.net.status() === 'online'), 'Leo signs back in with the saved key (no new account)');
ok(B.net.state().me.id === B.net.state().me.id && B.net.state().friends.length === 1, 'still friends after reconnecting');
B.settings.server = 'http://127.0.0.1:9';   // nothing listens here
B.net.reconnect();
ok(await until(() => B.net.status() === 'offline', 14000), 'unreachable server -> "offline", no crash');
B.net.disconnect(); A.net.disconnect();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
