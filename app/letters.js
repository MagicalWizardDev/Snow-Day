// Snow Day: letters your own mail truck drops in your mailbox (update notes and other news).
// No plane and no friends server needed: these ship with the app. Each letter is delivered once.
//   id      stays the same forever (it's how we remember a letter was delivered)
//   when    'update' (delivered once you're on `version` or newer), 'welcome' (new players), or from_date..to_date
(function (root) {
  const LETTERS = [
    {
      id: 'welcome',
      when: 'welcome',
      title: 'Welcome to Snow Day!',
      from: 'The Snow Day post office',
      body: [
        'Hi there! This is your mailbox. Your mail truck drops letters here when there\u2019s news: update notes, holiday surprises and tips.',
        'Type to earn Candy Cane Crowbars, catch the presents that land on your sign, and open them for new plows, skies, wallpapers and more.',
        'Click the sign any time to open Snow Day. Have a cozy, snowy day!',
      ],
    },
    {
      id: 'notes-3.0',
      when: 'update', version: '3.0.0',
      title: 'What\u2019s new in Snow Day 3.0',
      from: 'The Snow Day team',
      body: [
        '\u2022 Friends: add friends with a code, see who\u2019s online, chat in lobbies, wave and throw snowballs.',
        '\u2022 Mail: send presents and notes by plane, and your mail truck brings them to the mailbox.',
        '\u2022 Trades, a team goal and a leaderboard.',
        '\u2022 The Winter Pass now has 99 levels, with daily quests for bonus presents.',
        '\u2022 Focus mode: very light snow and nothing that pops up.',
        '\u2022 Christmas Spirit items: the rarest of all, one in every category.',
      ],
    },
    {
      id: 'notes-3.0.1',
      when: 'update', version: '3.0.1',
      title: 'Snow Day 3.0.1: little fixes',
      from: 'The Snow Day team',
      body: [
        '\u2022 Your new item stays a surprise until you equip it or close the reveal.',
        '\u2022 Presents only count once you can see them falling or on your sign.',
        '\u2022 Mail from friends shows up once your truck drops it in the mailbox.',
        '\u2022 Your mail truck now brings letters like this one.',
        '\u2022 Found a bug? Settings \u203a Help \u203a Report a bug.',
      ],
    },
    {
      id: 'notes-3.1',
      when: 'update', version: '3.1.0',
      title: 'Snow Day 3.1: Snow Days and ice storms',
      from: 'The Snow Day team',
      body: [
        '\u2022 Snow Day announcements: Snow Day FM sometimes announces that school\u2019s out. Fat fluffy flakes fall and your typing counts double toward crowbars and the Winter Pass for 10 minutes.',
        '\u2022 Ice storms: freezing rain glazes the snow and icicles grow fast. Click an icicle to crack it off for a little crowbar progress, then watch the salt trucks clear the ice.',
        '\u2022 While you\u2019re away, the frost keeps creeping in until it frames the snow globe.',
        '\u2022 Three new achievements to find.',
      ],
    },
    {
      id: 'xmas-eve-2026',
      from_date: '2026-12-24', to_date: '2026-12-25',
      title: 'Merry Christmas Eve!',
      from: 'The Snow Day post office',
      body: [
        'The Christmas limited items are in presents today and tomorrow only, and presents arrive faster.',
        'Keep an eye out for the plow parade this evening. Merry Christmas!',
      ],
    },
    {
      id: 'new-year-2027',
      from_date: '2027-01-01', to_date: '2027-01-03',
      title: 'Happy New Year!',
      from: 'The Snow Day post office',
      body: [
        'Thanks for spending the winter with Snow Day. The snow keeps falling and the Winter Pass keeps going.',
        'Here\u2019s to a cozy (and productive) new year!',
      ],
    },
  ];

  const BY_ID = Object.fromEntries(LETTERS.map((l) => [l.id, l]));
  const ver = (v) => String(v || '0').split('.').map((n) => parseInt(n, 10) || 0);
  function cmp(a, b) { const x = ver(a), y = ver(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }
  const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  /**
   * Letters that should be delivered now, oldest first.
   * got: ids already delivered (main marks old update notes as got for new players, and the welcome for old ones)
   */
  function due(got, appVersion, now) {
    const today = day(now || new Date()), have = new Set(got || []);
    const out = [];
    for (const l of LETTERS) {
      if (have.has(l.id)) continue;
      if (l.when === 'welcome') { out.push(l); continue; }
      if (l.when === 'update') { if (cmp(appVersion, l.version) >= 0) out.push(l); continue; }
      if (l.from_date && today >= l.from_date && today <= (l.to_date || l.from_date)) out.push(l);
    }
    return out;
  }
  /** update notes a new player never needs: already out of date by the time they start */
  function skippedForNew(appVersion) { return LETTERS.filter((l) => l.when === 'update' && cmp(appVersion, l.version) >= 0).map((l) => l.id); }

  const api = { LETTERS, BY_ID, due, skippedForNew, cmp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SnowLetters = api;
})(typeof window !== 'undefined' ? window : globalThis);
