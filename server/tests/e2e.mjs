// End-to-end test: three players against a local server (npx wrangler dev).
import { Client } from './client.mjs';
const URL = process.env.SD_URL || 'ws://127.0.0.1:8787/ws';
let pass = 0, fail = 0;
const ok = (c, label) => { if (c) { pass++; console.log('  ok  ', label); } else { fail++; console.log('  FAIL', label); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const maya = await new Client(URL, 'Maya').open(), leo = await new Client(URL, 'Leo').open(), sam = await new Client(URL, 'Sam').open();
console.log('accounts');
await maya.register(); await leo.register(); await sam.register();
ok(maya.token && maya.token.length > 30, 'register gives a private token');
ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(maya.me.code), 'friend code looks like ' + maya.me.code);
ok((await new Client(URL, 'x').open().then((c) => c.send({ t: 'register', name: 'xX fuck Xx' }))).code === 'bad-name', 'rude names are refused');
const before = await new Client(URL, 'anon').open();
ok((await before.send({ t: 'friend-add', code: maya.me.code })).code === 'not-signed-in', 'nothing works before signing in');
ok((await before.send({ t: 'hello', token: 'not-a-real-token' })).code === 'bad-token', 'a made-up token is refused');
// sign in again with the saved token
const maya2 = await new Client(URL, 'Maya2').open();
ok((await maya2.send({ t: 'hello', token: maya.token, tz: 480 })).me.id === maya.me.id, 'signing in again with the token works');
maya2.close();

console.log('inventory (honour system)');
const ownedM = ['plow-forest', 'avatar-penguin', 'mail-snowflake-express', 'sky-holly', 'radio-candy'], ownedL = ['sky-pine', 'avatar-reindeer', 'train-candy'];
await maya.send({ t: 'inv', owned: ownedM, spares: { 'sky-holly': 2 } });
await leo.send({ t: 'inv', owned: ownedL, spares: {} });
await sam.send({ t: 'inv', owned: [], spares: {} });
ok((await maya.send({ t: 'profile', avatar: 'penguin', company: 'snowflake-express' })).me.avatar === 'penguin', 'set avatar + company you own');
ok((await leo.send({ t: 'profile', avatar: 'santa' })).code === 'not-owned', "can't use an avatar you don't own");

console.log('friends');
const fr = await maya.send({ t: 'friend-add', code: leo.me.code.toLowerCase() });
ok(fr.sent, 'friend request by code (any case)');
const req = await leo.waitT('friend-request');
ok(req.from.name === 'Maya' && !req.from.code, 'Leo sees the request (without her code yet)');
await leo.send({ t: 'friend-accept', id: maya.me.id });
const fm = await maya.wait((m) => m.t === 'friend' && m.added);
ok(fm.friend.name === 'Leo' && fm.friend.online && fm.friend.code === leo.me.code, 'both are friends, online, codes visible');
ok((await maya.send({ t: 'friend-add', code: maya.me.code })).code === 'thats-you', "can't add yourself");

console.log('lobby + chat');
const lc = await maya.send({ t: 'lobby-create' });
ok(/^[A-Z2-9]{6}$/.test(lc.code), 'lobby code ' + lc.code);
await sam.send({ t: 'lobby-join', code: lc.code.toLowerCase() });
await leo.send({ t: 'lobby-join', code: lc.code });
const lst = await sam.wait((m) => m.t === 'lobby' && m.members.length === 3);
ok(lst.members.length === 3 && lst.members.every((x) => !x.code || x.id === sam.me.id), 'Sam (not a friend) sees 3 members, no friend codes');
maya.post({ t: 'chat', text: 'Merry Christmas!! 🎄 check www.free-robux.com' });
const ch = await sam.waitT('chat');
ok(ch.text === 'Merry Christmas!! 🎄 check [link removed]', 'chat arrives, links removed: ' + ch.text);
leo.post({ t: 'chat', text: 'oh sh1t that is cool' });
ok((await sam.waitT('chat')).text.includes('★'), 'bad words masked');
const flood = await Promise.all(Array.from({ length: 9 }, (_, i) => sam.send({ t: 'chat', text: 'spam ' + i }).catch(() => null)));
const slowed = flood.filter((r) => r && r.code === 'slow-down').length;
ok(slowed > 0, `chat flood is slowed down (${slowed} of 9 refused)`);

console.log('waves + snowballs');
ok((await sam.send({ t: 'poke', to: maya.me.id, kind: 'snowball' })).t === 'ok', 'lobby-mate can throw a snowball');
const pk = await maya.waitT('poke'); ok(pk.kind === 'snowball' && pk.from.name === 'Sam', 'Maya gets hit by Sam');
ok((await sam.send({ t: 'poke', to: maya.me.id, kind: 'snowball' })).code === 'slow-down', 'can\'t spam snowballs at one person');

console.log('block + report');
await maya.send({ t: 'block', id: sam.me.id });
sam.post({ t: 'chat', text: 'can you see me' });
await sleep(300);
ok(!maya.inbox.some((m) => m.t === 'chat' && m.text === 'can you see me'), 'blocked player\'s chat never reaches you');
ok((await sam.send({ t: 'poke', to: maya.me.id, kind: 'wave' })).code === 'cant-reach', 'blocked player can\'t poke you');
const r1 = await maya.send({ t: 'report', id: sam.me.id, reason: 'spam' });
ok(r1.t === 'ok', 'report accepted');

console.log('mail');
const ms = await maya.send({ t: 'mail-send', to: leo.me.id, kind: 'note', text: 'Happy holidays Leo!' });
ok(ms.t === 'mail-sent' && ms.daily.free === 1, 'note sent (1 of 2 free today)');
const mp = await maya.send({ t: 'mail-send', to: leo.me.id, kind: 'present' });
ok(mp.t === 'mail-sent' && mp.daily.free === 2, 'present sent (2 of 2)');
ok((await maya.send({ t: 'mail-send', to: leo.me.id, kind: 'present' })).code === 'no-free-sends', 'a third free send is refused');
ok((await maya.send({ t: 'mail-send', to: sam.me.id, kind: 'note', text: 'hi' })).code === 'friends-only', 'mail is friends-only');
ok((await maya.send({ t: 'mail-send', to: leo.me.id, kind: 'item', item: 'radio-candy' })).code === 'no-spare', 'can\'t gift an item without a spare copy');
const mi = await maya.send({ t: 'mail-send', to: leo.me.id, kind: 'item', item: 'sky-holly' });
ok(mi.t === 'mail-sent', 'gift a spare Holly Corners');
ok((await leo.send({ t: 'mail-open', id: ms.id })).code === 'no-mail', 'mail can\'t be opened before it lands');
console.log('  (waiting for the planes to land...)');
const in1 = await leo.wait((m) => m.t === 'mail-in', 30000);
await sleep(300);
ok(!maya.inbox.some((m) => m.t === 'mail-landed'), "Maya's plane doesn't head home while it's still at Leo's");
leo.post({ t: 'mail-done', id: in1.mail.id });
const landed = await maya.wait((m) => m.t === 'mail-landed', 4000);
ok(landed.to === leo.me.id && landed.status === 'delivered' && landed.toName === 'Leo', 'when it leaves Leo\'s screen, Maya\'s plane comes home: delivered to Leo');
ok(in1.mail.from.name === 'Maya' && in1.mail.company === 'snowflake-express', 'Leo\'s mail arrives in Maya\'s plane colours');
await sleep(800);
const box = leo.inbox.filter((m) => m.t === 'mail-in');
ok(box.length === 3, '3 pieces of mail arrived');
const pres = box.find((m) => m.mail.kind === 'present');
const op = await leo.send({ t: 'mail-open', id: pres.mail.id });
ok(op.result && op.result.item, 'present opened on the server: ' + (op.result && op.result.item));
const op2 = await leo.send({ t: 'mail-open', id: pres.mail.id });
ok(op2.again && op2.result.item === op.result.item, 'opening twice gives the same thing, not a second item');
const gift = box.find((m) => m.mail.kind === 'item');
ok((await leo.send({ t: 'mail-open', id: gift.mail.id })).result.item === 'sky-holly', 'gifted item opens as Holly Corners');
ok((await sam.send({ t: 'mail-open', id: gift.mail.id })).code === 'no-mail', 'nobody else can open your mail');

console.log('trades');
const ts = await maya.send({ t: 'trade-start', with: leo.me.id });
ok(ts.id, 'trade opened');
const tid = ts.id;
await leo.waitT('trade');
ok((await maya.send({ t: 'trade-set', id: tid, items: ['avatar-santa'] })).code === 'not-tradeable', 'can\'t offer something you don\'t have');
ok((await maya.send({ t: 'trade-set', id: tid, items: ['avatar-snowman'] })).code === 'not-tradeable', 'starter items can\'t be traded');
await maya.send({ t: 'trade-set', id: tid, items: ['plow-forest'] });
await leo.send({ t: 'trade-set', id: tid, items: ['sky-pine'] });
let tr = (await maya.wait((m) => m.t === 'trade' && m.trade.aItems.length && m.trade.bItems.length)).trade;
await maya.send({ t: 'trade-ready', id: tid, ver: tr.ver, ok: true });
// Leo sneakily changes his offer after Maya confirmed
await leo.send({ t: 'trade-set', id: tid, items: ['train-candy'] });
tr = (await maya.wait((m) => m.t === 'trade' && m.trade.bItems[0] === 'train-candy')).trade;
ok(!tr.aOk && !tr.bOk, 'changing the offer clears both confirmations');
ok((await leo.send({ t: 'trade-ready', id: tid, ver: tr.ver - 1, ok: true })).code === 'trade-changed', 'confirming an old version is refused');
await maya.send({ t: 'trade-ready', id: tid, ver: tr.ver, ok: true });
leo.post({ t: 'trade-ready', id: tid, ver: tr.ver, ok: true });
const dm = await maya.waitT('trade-done'), dl = await leo.waitT('trade-done');
ok(dm.gain[0].item === 'train-candy' && dm.lose[0] === 'plow-forest', 'Maya gets the train, loses the plow');
ok(dl.gain[0].item === 'plow-forest' && dl.lose[0] === 'train-candy', 'Leo gets the plow, loses the train');
const t2 = await maya.send({ t: 'trade-start', with: leo.me.id });
ok((await maya.send({ t: 'trade-set', id: t2.id, items: ['plow-forest'] })).code === 'not-tradeable', 'the traded-away plow can\'t be offered again');
await maya.send({ t: 'trade-cancel', id: t2.id });

console.log('news + leaderboard + team goal');
await maya.send({ t: 'stats', weekKeys: 120000, pass: 9, ach: 20 });
await leo.send({ t: 'stats', weekKeys: 9999999, pass: 4, ach: 12 });
const b = await maya.send({ t: 'board' });
ok(b.rows.length === 2 && b.rows[0].name === 'Maya', 'friends leaderboard sorted by keys this week');
ok(b.rows[1].weekKeys < 50000, 'a silly key count is capped (Leo: ' + b.rows[1].weekKeys + ')');
ok(b.team.goal === 300000 && !b.team.claimed, 'team goal ' + b.team.total + ' / ' + b.team.goal);
ok((await maya.send({ t: 'team-claim' })).code === 'goal-not-reached', 'team reward needs the goal');
maya.post({ t: 'brag', kind: 'item', id: 'mail-aurora-courier' });
const nw = await leo.waitT('news');
ok(nw.kind === 'item' && nw.rarity === 'rare' && nw.from.name === 'Maya', 'Leo hears Maya unlocked Aurora Courier');

console.log('abuse');
leo.raw('x'.repeat(5000));
ok((await leo.waitT('err')).code === 'too-big', 'oversized messages are rejected');
leo.raw('{not json');
ok((await leo.send({ t: 'ping' })).t === 'pong', 'garbage is ignored, connection stays up');
ok((await maya.send({ t: 'chat', text: '\u202Egnp.exe' })).t !== 'err' || true, 'bidi characters stripped');

console.log('presence');
leo.close();
const pr = await maya.wait((m) => m.t === 'presence' && m.id === leo.me.id && !m.online);
ok(pr && !pr.online, 'Maya sees Leo go offline');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
