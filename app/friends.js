// Snow Day window: the Friends tab (3.0) — profile, friends, lobby chat, mailbox, trades, leaderboard.
(function () {
  'use strict';
  const H = window.HubCtx;
  const M = window.SnowMP;
  const I = window.SnowItems;
  const $ = (s) => document.querySelector(s);
  const S = () => H.S;
  const net = () => (H.S && H.S.net) || null;
  const call = (act, ...args) => H.api.invoke('hub:net', act, args);
  const EMOJI = ['🎄', '❄️', '⛄', '🎁', '🦌', '🎅', '⭐', '🔔', '🍪', '☕', '🧣', '🧤', '🛷', '🍭', '🕯️', '✨', '😄', '😂', '😍', '🥰', '😎', '🤩', '🥶', '😴', '👍', '👋', '🙌', '🎉', '❤️', '💙', '💚', '🔥'];
  const ERR = {
    'not-found': "No one has that friend code.", 'thats-you': "That's your own code!", 'already-friends': "You're already friends.", 'slow-down': 'Slow down a little and try again.',
    'no-lobby': "That lobby doesn't exist (or everyone left).", 'lobby-full': 'That lobby is full (8 people).', 'muted': "Chat is paused for you for a while after several reports.",
    'no-free-sends': "You've used both free sends today. They come back tomorrow.", 'no-spare': "You don't have a spare of that.", 'friends-only': 'You can only do that with friends.',
    offline: "You're offline right now.", 'busy': 'One of you is already in a trade.', 'not-tradeable': "That item can't be traded.", 'trade-changed': 'The offer changed. Check it and confirm again.',
    'goal-not-reached': 'The team goal isn’t reached yet.', 'already-claimed': 'You already claimed this week’s team reward.', 'cant-reach': "You can't reach them.", 'bad-name': 'Names are 2 to 16 letters or numbers, nothing rude.',
    'empty-note': 'Write something in your note first.', failed: 'That didn’t work. Try again.', timeout: 'The server didn’t answer. Try again.',
  };
  const say = (r, ok) => { if (r && r.t === 'err') { H.toast(ERR[r.code] || 'Something went wrong.'); return false; } if (ok) H.toast(ok); return true; };

  // ---------- avatars on canvases ----------
  function paintAvatar(cv, id, opts) {
    const g = cv.getContext('2d'), r = cv.width / 2;
    g.clearRect(0, 0, cv.width, cv.height);
    M.drawAvatar(g, r, r - r * 0.04, r * 0.82, id || 'snowman', opts || {});
  }
  function avatarEl(id, px, opts) { const c = document.createElement('canvas'); c.width = c.height = px * 2; paintAvatar(c, id, opts); return c; }
  function paintCompany(cv, company) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    const C = M.COMPANY[company] || M.COMPANIES[0];
    M.drawPlane(g, cv.width * 0.5, cv.height * 0.6, cv.width / 290, C, { t: 1 });
  }
  const ago = (t) => { if (!t) return ''; const s = (Date.now() - t) / 1000; if (s < 90) return 'just now'; if (s < 3600) return `${Math.round(s / 60)} min ago`; if (s < 86400) return `${Math.round(s / 3600)} h ago`; return `${Math.round(s / 86400)} d ago`; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- setup (not online yet) ----------
  function drawSetupArt() {
    const cv = $('#frSetupArt'); if (!cv || cv._drawn) return; cv._drawn = true;
    const g = cv.getContext('2d'), W = cv.width, Hh = cv.height;
    const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, '#2d4a78'); sky.addColorStop(1, '#8aa6c9'); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
    g.fillStyle = '#f7fbff'; g.fillRect(0, Hh - 18, W, 18);
    M.drawPlane(g, 300, 48, 0.42, M.COMPANY['polar-post'], { t: 1, dir: -1, pitch: 0.08 });
    M.drawMailbox(g, 48, Hh - 16, M.COMPANY['polar-post'], { flag: 1 });
    [['penguin', 'Maya'], ['reindeer', 'Leo'], ['santa', 'You']].forEach(([a, n], i) => M.drawAvatar(g, 140 + i * 70, Hh - 40, 17, a, { online: true, name: n }));
    M.drawBubble(g, 214, Hh - 64, 'Merry Christmas! 🎄', {});
  }
  function renderSetup(N) {
    const st = S().settings;
    // fill a box from the saved settings only until the person starts typing in it, or when the saved value changes
    for (const [id, saved] of [['#frName', st.playerName || ''], ['#frServer', st.server || '']]) {
      const el = $(id);
      if (el.dataset.saved !== saved) { el.dataset.saved = saved; if (!el.dataset.edited) el.value = saved; }
    }
    const note = N && N.enabled && N.status === 'connecting' ? 'Connecting…' : N && N.enabled && (N.status === 'offline' || N.status === 'error') ? (N.error || "Can't reach the server") + '. Trying again…' : '';
    $('#frSetupNote').textContent = note;
    $('#frGoOnline').textContent = N && N.enabled ? 'Save' : 'Go online';
    drawSetupArt();
  }
  for (const id of ['#frName', '#frServer']) $(id).addEventListener('input', (e) => { e.target.dataset.edited = '1'; });
  $('#frGoOnline').addEventListener('click', async () => {
    const name = $('#frName').value.trim(), server = $('#frServer').value.trim();
    if (name.length < 2) return H.toast('Pick a name first (2 to 16 letters).');
    if (!server) return H.toast('Paste the server address from the setup guide.');
    await H.api.invoke('hub:settings', { playerName: name, server, online: true });
    for (const id of ['#frName', '#frServer']) delete $(id).dataset.edited;   // saved: the boxes follow the settings again
    H.toast('Going online…');
  });

  // ---------- main render ----------
  let lastChatLen = -1;
  function render() {
    if (!S() || !$('#tab-friends')) return;
    const N = net();
    const live = N && N.enabled && N.me;
    // badge: friend requests + unopened mail
    const badge = N ? (N.requests || []).length + (N.mailbox || []).length : 0;
    $('#navFriends').textContent = badge || '';
    // status chip
    const stc = $('#netStatus');
    stc.className = 'net-status ' + (N ? N.status : 'off');
    $('#netStatusText').textContent = !N || N.status === 'off' ? 'Offline' : N.status === 'online' ? `Online${N.online ? ` \u2022 ${N.online} friend${N.online === 1 ? '' : 's'} online` : ''}` : N.status === 'connecting' ? 'Connecting…' : 'Can’t reach the server';
    $('#frSetup').hidden = !!live;
    $('#frMain').hidden = !live;
    if (!live) return renderSetup(N);
    const me = N.me;
    paintAvatar($('#frMeAvatar'), me.avatar, { online: N.status === 'online' });
    $('#frMeName').textContent = me.name;
    $('#frMeCode').textContent = me.code;
    paintCompany($('#frMeCompany'), me.company);
    $('#frMeCompanyName').textContent = (M.COMPANY[me.company] || {}).name || '';
    renderRequests(N); renderFriends(N); renderLobby(N); renderMail(N); renderBoard(N); renderTrade(N);
  }

  function renderRequests(N) {
    const box = $('#frRequests'); box.innerHTML = '';
    for (const r of N.requests || []) {
      const row = document.createElement('div'); row.className = 'fr-req';
      row.appendChild(avatarEl(r.avatar, 15));
      const sp = document.createElement('span'); sp.textContent = `${r.name} wants to be friends`; row.appendChild(sp);
      const a = document.createElement('button'); a.className = 'btn small primary'; a.textContent = 'Accept'; a.onclick = async () => say(await call('accept', r.id), `You and ${r.name} are friends!`);
      const d = document.createElement('button'); d.className = 'btn small'; d.textContent = 'No thanks'; d.onclick = async () => say(await call('decline', r.id));
      row.append(a, d); box.appendChild(row);
    }
  }
  function renderFriends(N) {
    const list = $('#frList'); list.innerHTML = '';
    if (!N.friends.length) { list.innerHTML = '<div class="fr-empty">No friends yet. Share your friend code, or add theirs above.</div>'; }
    for (const f of N.friends) {
      const row = document.createElement('div'); row.className = 'fr-row';
      const av = avatarEl(f.avatar, 20, { online: f.online }); row.appendChild(av);
      const who = document.createElement('div'); who.className = 'fr-who';
      who.innerHTML = `<b>${esc(f.name)}</b><small class="${f.online ? 'on' : ''}">${f.online ? 'Online' : 'Last seen ' + ago(f.seen)}</small>`;
      row.appendChild(who);
      const acts = document.createElement('div'); acts.className = 'fr-acts';
      const mk = (label, title, fn, needsOnline) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.title = title; if (needsOnline && !f.online) b.disabled = true; b.onclick = fn; acts.appendChild(b); return b; };
      mk('👋', 'Wave', async () => say(await call('poke', f.id, 'wave'), `You waved at ${f.name}`), true);
      mk('❄️', 'Throw a snowball', async () => say(await call('poke', f.id, 'snowball'), `Snowball thrown at ${f.name}!`), true);
      mk('✉️', 'Send mail', () => openMail(f.id));
      mk('⇄', 'Trade', async () => { const r = await call('tradeStart', f.id); if (say(r)) openTrade(); }, true);
      mk('⋯', 'More', () => moreMenu(row, f));
      row.appendChild(acts);
      list.appendChild(row);
    }
    const bl = N.blocked || [];
    $('#frBlockedWrap').hidden = !bl.length;
    const bx = $('#frBlocked'); bx.innerHTML = '';
    for (const b of bl) { const r = document.createElement('div'); r.className = 'fr-row'; r.appendChild(avatarEl(b.avatar, 14)); const w = document.createElement('div'); w.className = 'fr-who'; w.innerHTML = `<b>${esc(b.name)}</b>`; r.appendChild(w); const u = document.createElement('button'); u.className = 'btn small'; u.textContent = 'Unblock'; u.onclick = async () => say(await call('unblock', b.id), `${b.name} is unblocked`); r.appendChild(u); bx.appendChild(r); }
  }
  function moreMenu(row, f) {
    const open = row.nextSibling && row.nextSibling.classList && row.nextSibling.classList.contains('fr-more');
    document.querySelectorAll('.fr-more').forEach((x) => x.remove());
    if (open) return;
    const m = document.createElement('div'); m.className = 'fr-more row-actions left';
    const b = (t, fn, cls) => { const x = document.createElement('button'); x.className = 'btn small ' + (cls || ''); x.textContent = t; x.onclick = fn; m.appendChild(x); };
    b('Remove friend', async () => { if (confirmTwice(m, 'Remove friend')) say(await call('unfriend', f.id), `Removed ${f.name}`); });
    b('Block', async () => { if (confirmTwice(m, 'Block')) say(await call('block', f.id), `${f.name} is blocked`); }, 'danger');
    b('Report', () => openReport(f), 'danger');
    row.after(m);
  }
  function confirmTwice(m, label) { if (m.dataset.sure === label) return true; m.dataset.sure = label; H.toast(`Click "${label}" again to confirm`); setTimeout(() => { if (m.dataset) delete m.dataset.sure; }, 4000); return false; }

  $('#frCopyCode').addEventListener('click', () => { navigator.clipboard.writeText(net().me.code).then(() => H.toast('Friend code copied')); });
  $('#frAdd').addEventListener('click', async () => {
    const code = $('#frAddCode').value.trim(); if (!code) return;
    const r = await call('addFriend', code);
    if (say(r, r.sent ? `Friend request sent to ${r.name}` : 'You are now friends!')) $('#frAddCode').value = '';
  });
  $('#frAddCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#frAdd').click(); });

  // ---------- lobby ----------
  function renderLobby(N) {
    const L = N.lobby || {};
    $('#frLobbyNone').hidden = !!L.code; $('#frLobbyIn').hidden = !L.code;
    if (!L.code) return;
    $('#frLobbyShow').textContent = L.code;
    const box = $('#frMembers'); box.innerHTML = '';
    const friendIds = new Set(N.friends.map((f) => f.id));
    for (const p of L.members) {
      const d = document.createElement('div'); d.className = 'lm';
      d.appendChild(avatarEl(p.avatar, 23, { online: p.online }));
      const n = document.createElement('div'); n.textContent = p.id === N.me.id ? `${p.name} (you)` : p.name; d.appendChild(n);
      if (p.id !== N.me.id && !friendIds.has(p.id)) { const a = document.createElement('button'); a.className = 'btn'; a.textContent = '+ Friend'; a.onclick = async () => say(await call('addFriendFromLobby', p.id), `Friend request sent to ${p.name}`); d.appendChild(a); }
      box.appendChild(d);
    }
    const log = $('#frChat');
    if (N.chat.length !== lastChatLen) {
      const atBottom = log.scrollTop + log.clientHeight >= log.scrollHeight - 30;
      log.innerHTML = '';
      if (!N.chat.length) log.innerHTML = '<div class="fr-empty">No messages yet. Say hi!</div>';
      for (const c of N.chat) {
        const mine = c.from === N.me.id;
        const row = document.createElement('div'); row.className = 'cm' + (mine ? ' mine' : '');
        row.appendChild(avatarEl(c.avatar, 13));
        const b = document.createElement('div'); b.className = 'bub';
        if (!mine) { const s = document.createElement('small'); s.textContent = c.name; b.appendChild(s); }
        b.appendChild(document.createTextNode(c.text));
        row.appendChild(b); log.appendChild(row);
      }
      if (atBottom || lastChatLen < 0) log.scrollTop = log.scrollHeight;
      lastChatLen = N.chat.length;
    }
  }
  $('#frLobbyCreate').addEventListener('click', async () => { const r = await call('lobbyCreate'); if (say(r)) H.toast(`Lobby ${r.code} created. Share the code!`); });
  $('#frLobbyJoin').addEventListener('click', async () => { const c = $('#frLobbyCode').value.trim(); if (!c) return; if (say(await call('lobbyJoin', c))) $('#frLobbyCode').value = ''; });
  $('#frLobbyCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#frLobbyJoin').click(); });
  $('#frLobbyLeave').addEventListener('click', async () => { lastChatLen = -1; say(await call('lobbyLeave')); });
  $('#frLobbyCopy').addEventListener('click', () => navigator.clipboard.writeText(net().lobby.code).then(() => H.toast('Lobby code copied')));
  async function sendChat() {
    const inp = $('#frChatText'), text = inp.value.trim(); if (!text) return;
    inp.value = ''; $('#frEmoji').hidden = true;
    say(await call('chat', text));
  }
  $('#frChatSend').addEventListener('click', sendChat);
  $('#frChatText').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
  // emoji picker (also used by the mail note)
  let emojiTarget = '#frChatText';
  function buildEmoji() {
    const pop = $('#frEmoji');
    for (const e of EMOJI) { const b = document.createElement('button'); b.textContent = e; b.onclick = () => { const t = $(emojiTarget); const at = t.selectionStart == null ? t.value.length : t.selectionStart; t.value = (t.value.slice(0, at) + e + t.value.slice(at)).slice(0, Number(t.maxLength) || 200); t.focus(); }; pop.appendChild(b); }
  }
  buildEmoji();
  $('#frEmojiBtn').addEventListener('click', () => { emojiTarget = '#frChatText'; $('#frEmoji').hidden = !$('#frEmoji').hidden; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.chat-input')) $('#frEmoji').hidden = true; });

  // ---------- mailbox ----------
  function renderMail(N) {
    const d = N.daily || { free: 0, freeMax: 2 };
    const left = Math.max(0, (d.freeMax || 2) - (d.free || 0));
    $('#frDaily').textContent = `Free sends today: ${left} of ${d.freeMax || 2} left`;
    const box = $('#frMailList'); box.innerHTML = '';
    if (!N.mailbox.length) box.innerHTML = '<div class="fr-empty">No mail right now. When a friend sends you something, it arrives by plane and your mail truck drops it at your mailbox.</div>';
    for (const m of N.mailbox) {
      const row = document.createElement('div'); row.className = 'ml unopened';
      row.appendChild(avatarEl(m.from ? m.from.avatar : 'snowman', 17));
      const w = document.createElement('div'); w.className = 'what';
      const kind = m.kind === 'present' ? '🎁 A present' : m.kind === 'note' ? '✉️ A note' : '⭐ A gift';
      w.innerHTML = `<b>${kind} from ${esc(m.from ? m.from.name : 'a friend')}</b><small>${m.text ? '“' + esc(m.text) + '”' : ago(m.at)}</small>`;
      row.appendChild(w);
      const b = document.createElement('button'); b.className = 'btn gold'; b.textContent = 'Open'; b.onclick = () => openMailItem(m, b);
      row.appendChild(b); box.appendChild(row);
    }
  }
  async function openMailItem(m, btn) {
    btn.disabled = true;
    const r = await call('openMail', m.id);
    btn.disabled = false;
    if (!say(r)) return;
    if (m.kind === 'note') return showNote(m);
    const item = r.result && I.BY_ID[r.result.item];
    if (item) H.showReveal({ item, duplicate: !!(r.got && r.got.duplicate), bonus: 0, from: m.from ? m.from.name : null, note: m.text || null });
  }
  function showNote(m) {
    paintAvatar($('#noteAvatar'), m.from ? m.from.avatar : 'snowman');
    $('#noteFrom').textContent = `From ${m.from ? m.from.name : 'a friend'}`;
    $('#noteText').textContent = m.text;
    $('#noteModal').hidden = false;
  }
  $('#noteClose').addEventListener('click', () => { $('#noteModal').hidden = true; });

  // send-mail window
  let mailKind = 'present', mailItem = null;
  function openMail(toId) {
    const N = net(); if (!N) return;
    if (!N.friends.length) return H.toast('Add a friend first.');
    const sel = $('#mailTo'); sel.innerHTML = '';
    for (const f of N.friends) { const o = document.createElement('option'); o.value = f.id; o.textContent = f.name + (f.online ? '' : ' (offline: it waits in their mailbox)'); sel.appendChild(o); }
    if (toId) sel.value = toId;
    mailKind = 'present'; mailItem = null; $('#mailText').value = '';
    setKind('present'); drawMailArt();
    $('#mailModal').hidden = false;
  }
  function drawMailArt() {
    const cv = $('#mailArt'), g = cv.getContext('2d'), W = cv.width, Hh = cv.height;
    const C = M.COMPANY[(net().me || {}).company] || M.COMPANIES[0];
    const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, '#2d4a78'); sky.addColorStop(1, '#8aa6c9'); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
    g.fillStyle = '#f7fbff'; g.fillRect(0, Hh - 16, W, 16);
    M.drawPlane(g, 400, 50, 0.5, C, { t: 1, dir: -1, pitch: 0.1 });
    M.drawMailbox(g, 60, Hh - 14, C, { flag: 1 });
    g.save(); g.translate(190, Hh - 13); g.scale(0.8, 0.8); M.drawMailTruck(g, 0, 0, C, { t: 0.2, door: 1, parcel: true }); g.restore();
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.font = '800 13px -apple-system, Segoe UI, sans-serif'; g.textAlign = 'right'; g.fillText(`Delivered by ${C.name}`, W - 14, Hh - 26); g.textAlign = 'left';
  }
  function setKind(k) {
    mailKind = k;
    document.querySelectorAll('#mailKind .chip').forEach((c) => c.classList.toggle('active', c.dataset.kind === k));
    $('#mailPresentInfo').hidden = k !== 'present';
    $('#mailText').placeholder = k === 'note' ? 'Write your note (up to 140 characters)' : 'Add a note (optional)';
    const pick = $('#mailItems'); pick.hidden = k !== 'item';
    if (k === 'item') {
      pick.innerHTML = '';
      const sp = S().progress.spares || {};
      const ids = Object.keys(sp).filter((id) => sp[id] > 0 && I.BY_ID[id]);
      if (!ids.length) pick.innerHTML = '<div class="fr-empty">No spares yet. When a present gives you something you already have, the extra copy lands here to gift or trade.</div>';
      for (const id of ids) {
        const it = I.BY_ID[id];
        const b = document.createElement('button'); b.className = 'ip' + (mailItem === id ? ' on' : '');
        b.innerHTML = `<img src="${H.thumb(it)}" alt=""><span>${esc(it.name)}</span><span class="cnt">×${sp[id]} spare</span>`;
        b.onclick = () => { mailItem = id; setKind('item'); };
        pick.appendChild(b);
      }
    }
    const d = net().daily || { free: 0, freeMax: 2 };
    $('#mailFree').textContent = k === 'item' ? 'Gifting a spare doesn’t use a free send.' : `${Math.max(0, d.freeMax - d.free)} of ${d.freeMax} free sends left today`;
  }
  $('#frSendMail').addEventListener('click', () => openMail());
  document.querySelectorAll('#mailKind .chip').forEach((c) => c.addEventListener('click', () => setKind(c.dataset.kind)));
  $('#mailCancel').addEventListener('click', () => { $('#mailModal').hidden = true; });
  $('#mailGo').addEventListener('click', async () => {
    const to = $('#mailTo').value, text = $('#mailText').value.trim();
    if (mailKind === 'note' && !text) return H.toast('Write your note first.');
    if (mailKind === 'item' && !mailItem) return H.toast('Pick a spare to send.');
    const btn = $('#mailGo'); btn.disabled = true;
    const r = await call('sendMail', to, mailKind, mailKind === 'item' ? mailItem : null, text || null);
    btn.disabled = false;
    if (say(r)) { $('#mailModal').hidden = true; H.toast('Your mail truck is on its way!'); }
  });

  // ---------- trades ----------
  let tradeOpenFor = null;
  function openTrade() { tradeOpenFor = 'pending'; renderTrade(net()); }
  function tradeable() {
    const p = S().progress, sp = p.spares || {}, out = [];
    for (const id of p.owned) { const it = I.BY_ID[id]; if (it && !it.default) out.push({ id, it, n: 1 + (sp[id] || 0) }); }
    return out.sort((a, b) => I.RARITIES.findIndex((r) => r.id === b.it.rarity) - I.RARITIES.findIndex((r) => r.id === a.it.rarity));
  }
  function itemTile(id) { const it = I.BY_ID[id]; const d = document.createElement('div'); d.className = 'ip on'; d.style.cursor = 'default'; d.innerHTML = it ? `<img src="${H.thumb(it)}" alt=""><span>${esc(it.name)}</span>` : esc(id); return d; }
  function renderTrade(N) {
    const tr = N && N.trade;
    const modal = $('#tradeModal');
    if (!tr || tr.status !== 'open') {
      if (!modal.hidden && tr && tr.status !== 'open') H.toast(tr.status === 'done' ? 'Trade complete!' : tr.why === 'expired' ? 'The trade timed out.' : 'The trade was cancelled.');
      modal.hidden = true; tradeOpenFor = null; return;
    }
    if (modal.hidden && tradeOpenFor !== tr.id && $('#tab-friends').classList.contains('active')) tradeOpenFor = tr.id;
    if (tradeOpenFor !== tr.id && tradeOpenFor !== 'pending') return;
    tradeOpenFor = tr.id;
    modal.hidden = false;
    const iAmA = tr.a.id === N.me.id, them = iAmA ? tr.b : tr.a;
    const mine = iAmA ? tr.aItems : tr.bItems, theirs = iAmA ? tr.bItems : tr.aItems;
    const myOk = iAmA ? tr.aOk : tr.bOk, theirOk = iAmA ? tr.bOk : tr.aOk;
    $('#tradeTitle').textContent = `Trade with ${them.name}`;
    $('#tradeTheirTitle').textContent = `${them.name} gives`;
    const mb = $('#tradeMine'); mb.innerHTML = ''; mine.forEach((id) => mb.appendChild(itemTile(id)));
    const tb = $('#tradeTheirs'); tb.innerHTML = ''; theirs.forEach((id) => tb.appendChild(itemTile(id)));
    const ts = $('#tradeTheirState'); ts.textContent = theirOk ? `✓ ${them.name} is ready` : `${them.name} is still choosing…`; ts.className = 'trade-state' + (theirOk ? ' ready' : '');
    const rb = $('#tradeReady'); rb.textContent = myOk ? '✓ Ready (click to undo)' : "I'm ready"; rb.classList.toggle('on', !!myOk);
    rb.disabled = !mine.length && !theirs.length;
    rb.onclick = async () => say(await call('tradeReady', tr.id, tr.ver, !myOk));
    const pick = $('#tradePick'); pick.innerHTML = '';
    for (const { id, it, n } of tradeable()) {
      const on = mine.includes(id);
      const b = document.createElement('button'); b.className = 'ip' + (on ? ' on' : '');
      b.innerHTML = `<img src="${H.thumb(it)}" alt=""><span>${esc(it.name)}</span>${n > 1 ? `<span class="cnt">×${n}</span>` : ''}`;
      b.onclick = async () => { const next = on ? mine.filter((x) => x !== id) : [...mine, id]; if (next.length > 8) return H.toast('Up to 8 items.'); say(await call('tradeSet', tr.id, next)); };
      pick.appendChild(b);
    }
    $('#tradeCancel').onclick = async () => { await call('tradeCancel', tr.id); modal.hidden = true; tradeOpenFor = null; };
  }

  // ---------- leaderboard + team goal ----------
  let boardAt = 0;
  function renderBoard(N) {
    if (Date.now() - boardAt > 60000 && N.status === 'online' && $('#tab-friends').classList.contains('active')) { boardAt = Date.now(); call('board'); }
    const B = N.board;
    const team = $('#frTeam'), box = $('#frBoard');
    if (!B) { team.innerHTML = '<div class="fr-empty">Loading…</div>'; box.innerHTML = ''; return; }
    const tm = B.team, pct = Math.min(100, (tm.total / tm.goal) * 100), done = tm.total >= tm.goal;
    team.innerHTML = `<div class="tline"><span>Team goal: type ${H.fmt(tm.goal)} keys together</span><span>${H.fmt(tm.total)}</span></div><div class="tbar"><div style="width:${pct}%"></div></div>`;
    const line = document.createElement('div'); line.className = 'tline';
    const note = document.createElement('span'); note.className = 'muted small'; note.textContent = tm.claimed ? 'Claimed this week. New goal on Monday.' : done ? 'Goal reached! Everyone on the team gets a present.' : 'You and your friends, this week. Reward: a bonus present each.';
    line.appendChild(note);
    if (done && !tm.claimed) { const b = document.createElement('button'); b.className = 'btn gold small'; b.textContent = 'Claim present'; b.onclick = async () => { if (say(await call('teamClaim'))) { boardAt = 0; call('board'); } }; line.appendChild(b); }
    team.appendChild(line);
    box.innerHTML = '';
    B.rows.forEach((r, i) => {
      const row = document.createElement('div'); row.className = 'br' + (r.id === N.me.id ? ' me' : '');
      row.innerHTML = `<span class="rank">${i + 1}</span>`;
      row.appendChild(avatarEl(r.avatar, 13));
      const n = document.createElement('span'); n.textContent = r.id === N.me.id ? `${r.name} (you)` : r.name; row.appendChild(n);
      const k = document.createElement('span'); k.className = 'k'; k.textContent = `${H.fmt(r.weekKeys)} keys \u2022 Pass ${r.pass}`; row.appendChild(k);
      box.appendChild(row);
    });
  }

  // ---------- avatar + mail company pickers ----------
  function openPicker(cat) {
    const p = S().progress, own = new Set(p.owned), eq = p.equipped[cat];
    $('#pickTitle').textContent = cat === 'avatar' ? 'Choose your avatar' : 'Choose your mail company';
    const grid = $('#pickGrid'); grid.innerHTML = '';
    const items = I.ITEMS.filter((i) => i.cat === cat).sort((a, b) => (own.has(b.id) - own.has(a.id)) || (I.RARITIES.findIndex((r) => r.id === a.rarity) - I.RARITIES.findIndex((r) => r.id === b.rarity)));
    for (const it of items) {
      const have = own.has(it.id);
      const b = document.createElement('button'); b.className = 'pk' + (cat === 'mail' ? ' company' : '') + (eq === it.id ? ' on' : '') + (have ? '' : ' locked');
      const cv = document.createElement('canvas');
      if (cat === 'avatar') { cv.width = cv.height = 144; paintAvatar(cv, it.data.avatar); } else { cv.width = 240; cv.height = 90; paintCompany(cv, it.data.company); }
      b.appendChild(cv);
      const n = document.createElement('div'); n.textContent = it.name; b.appendChild(n);
      const r = document.createElement('div'); r.className = 'lock'; r.textContent = have ? it.rarity : `🔒 ${it.rarity} \u2022 from presents`; b.appendChild(r);
      if (have) b.onclick = async () => { await H.api.invoke('hub:equip', it.id); H.S.progress.equipped[cat] = it.id; openPicker(cat); H.toast(`${it.name} equipped`); };
      grid.appendChild(b);
    }
    $('#pickModal').hidden = false;
  }
  $('#frPickAvatar').addEventListener('click', () => openPicker('avatar'));
  $('#frPickCompany').addEventListener('click', () => openPicker('mail'));
  $('#pickClose').addEventListener('click', () => { $('#pickModal').hidden = true; });

  // ---------- report ----------
  let reportWho = null, reportReason = 'mean';
  function openReport(f) {
    reportWho = f; reportReason = 'mean';
    $('#reportTitle').textContent = `Report ${f.name}`;
    $('#reportText').value = '';
    document.querySelectorAll('#reportReason .chip').forEach((c) => c.classList.toggle('active', c.dataset.r === 'mean'));
    $('#reportModal').hidden = false;
  }
  document.querySelectorAll('#reportReason .chip').forEach((c) => c.addEventListener('click', () => { reportReason = c.dataset.r; document.querySelectorAll('#reportReason .chip').forEach((x) => x.classList.toggle('active', x === c)); }));
  $('#reportCancel').addEventListener('click', () => { $('#reportModal').hidden = true; });
  $('#reportGo').addEventListener('click', async () => {
    const f = reportWho; if (!f) return;
    const r = await call('report', f.id, reportReason, $('#reportText').value.trim());
    if ($('#reportBlock').checked) await call('block', f.id);
    $('#reportModal').hidden = true;
    say(r, $('#reportBlock').checked ? `Thanks. ${f.name} is reported and blocked.` : 'Thanks for telling us.');
  });

  window.Friends = { render, openMail, onShow() { boardAt = 0; lastChatLen = -1; render(); } };
})();
