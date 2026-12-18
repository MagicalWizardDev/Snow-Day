// Snow Day achievements: shared by the app and the Snow Day window.
(function (root) {
  'use strict';
  // test(s) gets { p: saved progress, st: stats, owned: Set, items }.
  const LIST = [
    { id: 'first-present', icon: '🎁', name: 'Unwrapped', desc: 'Open your first present', test: (s) => s.st.presentsOpened >= 1 },
    { id: 'presents-10', icon: '🎄', name: 'Ten Under the Tree', desc: 'Open 10 presents', test: (s) => s.st.presentsOpened >= 10 },
    { id: 'presents-50', icon: '🎅', name: 'Present Pro', desc: 'Open 50 presents', test: (s) => s.st.presentsOpened >= 50 },
    { id: 'golden', icon: '✨', name: 'Solid Gold', desc: 'Open a golden present', test: (s) => (s.st.goldenOpened || 0) >= 1 },
    { id: 'keys-10k', icon: '⌨️', name: 'Warming Up', desc: 'Type 10,000 key presses', test: (s) => s.p.keysTotal >= 10000 },
    { id: 'keys-100k', icon: '🔥', name: 'Busy Elf', desc: 'Type 100,000 key presses', test: (s) => s.p.keysTotal >= 100000 },
    { id: 'keys-1m', icon: '🏆', name: 'Workshop Legend', desc: 'Type 1,000,000 key presses', test: (s) => s.p.keysTotal >= 1000000 },
    { id: 'crowbars-10', icon: '🍬', name: 'Sweet Tooth', desc: 'Earn 10 Candy Cane Crowbars', test: (s) => s.p.crowbarsEarned >= 10 },
    { id: 'snowman-1', icon: '⛄', name: 'Snow Buddy', desc: 'Meet your first snowman', test: (s) => s.st.snowmenBuilt >= 1 },
    { id: 'snowman-10', icon: '👨‍👩‍👧', name: 'Snow Family', desc: 'Meet 10 snowmen', test: (s) => s.st.snowmenBuilt >= 10 },
    { id: 'knockover', icon: '💥', name: 'Oops!', desc: 'A truck knocks over a snowman', test: (s) => (s.st.snowmenKnocked || 0) >= 1 },
    { id: 'plows-25', icon: '🚜', name: 'Road Crew', desc: 'Send 25 plows', test: (s) => s.st.plowsTotal >= 25 },
    { id: 'plows-100', icon: '🚧', name: 'Snow Commissioner', desc: 'Send 100 plows', test: (s) => s.st.plowsTotal >= 100 },
    { id: 'flakes-100k', icon: '❄️', name: 'Flurry', desc: '100,000 snowflakes land', test: (s) => s.st.flakesTotal >= 100000 },
    { id: 'flakes-1m', icon: '🌨️', name: 'Blizzard of Records', desc: '1,000,000 snowflakes land', test: (s) => s.st.flakesTotal >= 1000000 },
    { id: 'storm', icon: '🌪️', name: 'Weathered the Storm', desc: 'Live through a surprise snowstorm', test: (s) => s.st.storms >= 1 },
    { id: 'rare', icon: '💙', name: 'Rare Find', desc: 'Unlock a Rare item', test: (s) => has(s, 'rare') },
    { id: 'epic', icon: '💜', name: 'Epic Haul', desc: 'Unlock an Epic item', test: (s) => has(s, 'epic') },
    { id: 'legendary', icon: '💛', name: 'The Stuff of Legends', desc: 'Unlock a Legendary item', test: (s) => has(s, 'legendary') },
    { id: 'spirit', icon: '❤️', name: 'Christmas Spirit', desc: 'Unlock a Christmas Spirit item', test: (s) => has(s, 'spirit') },
    { id: 'collector-25', icon: '📦', name: 'Collector', desc: 'Collect 25 items', test: (s) => s.owned.size >= 25 },
    { id: 'collector-75', icon: '🏪', name: 'Toy Shop', desc: 'Collect 75 items', test: (s) => s.owned.size >= 75 },
    { id: 'garage', icon: '🚚', name: 'Full Garage', desc: 'Own every snow plow paint job', test: (s) => s.items.filter((i) => i.cat === 'plow' && !i.limited).every((i) => s.owned.has(i.id)) },
    { id: 'streak-7', icon: '📅', name: 'Seven Snowy Days', desc: 'Use Snow Day 7 days in a row', test: (s) => (s.p.bestStreak || 0) >= 7 },
    { id: 'xmas', icon: '🦌', name: 'Here Comes the Sleigh', desc: 'Run Snow Day on Christmas Eve or Day', test: (s) => !!s.p.sawSleigh },
    // 2.6
    { id: 'pass-10', icon: '🎿', name: 'Pass Climber', desc: 'Reach level 10 of the Winter Pass', test: (s) => !!s.p.pass && s.p.pass.level >= 10 },
    { id: 'pass-30', icon: '🌲', name: 'Above the Treeline', desc: 'Reach level 30 of the Winter Pass', test: (s) => !!s.p.pass && s.p.pass.level >= 30 },
    { id: 'pass-60', icon: '🧗', name: 'High Camp', desc: 'Reach level 60 of the Winter Pass', test: (s) => !!s.p.pass && s.p.pass.level >= 60 },
    { id: 'pass-99', icon: '🏔️', name: 'Summit', desc: 'Finish all 99 levels of the Winter Pass', test: (s) => !!s.p.pass && s.p.pass.level >= 99 },
    { id: 'parade', icon: '🎺', name: 'Front Row Seat', desc: 'Watch the plow parade', test: (s) => flag(s, 'parade') },
    { id: 'train', icon: '🚂', name: 'All Aboard!', desc: 'See the holiday train roll by', test: (s) => flag(s, 'train') },
    { id: 'train-gift', icon: '📦', name: 'Special Delivery', desc: 'Get a present from the holiday train', test: (s) => flag(s, 'trainGift') },
    { id: 'snow-day', icon: '\uD83C\uDFEB', name: 'School\u2019s Out!', desc: 'Hear Snow Day FM announce a Snow Day', test: (s) => flag(s, 'snowDay') },
    { id: 'ice-storm', icon: '\uD83E\uDDCA', name: 'Glazed Over', desc: 'Make it through an ice storm', test: (s) => flag(s, 'iceStorm') },
    { id: 'ice-breaker', secret: true, icon: '\uD83D\uDD28', name: 'Ice Breaker', desc: 'Crack 5 icicles off during one ice storm', test: (s) => flag(s, 'iceBreaker') },
    { id: 'bulletin', icon: '📻', name: 'Breaking News', desc: 'Catch a Snow Day FM bulletin', test: (s) => flag(s, 'bulletin') },
    { id: 'on-air', icon: '🎶', name: 'On the Air', desc: 'Connect the radio to Spotify', test: (s) => flag(s, 'spotify') },
    { id: 'radio-move', icon: '🛋️', name: 'Interior Decorator', desc: 'Move the radio somewhere new', test: (s) => flag(s, 'radioMoved') },
    { id: 'sign-skin', icon: '🪧', name: 'Fresh Coat of Paint', desc: 'Put a new look on the sign', test: (s) => !!s.p.equipped && !!s.p.equipped.sign && s.p.equipped.sign !== 'sign-wood' },
    // 2.8
    { id: 'quests-all', icon: '\uD83D\uDDFA\uFE0F', name: 'Quest Complete', desc: 'Finish all three daily quests', test: (s) => flag(s, 'questsAll') },
    { id: 'flake-1', icon: '\u2744\uFE0F', name: 'One of a Kind', desc: 'Catch a rare snowflake', test: (s) => (s.st.flakesCaught || 0) >= 1 },
    // secret: shown as ??? until found (#167)
    { id: 'night-owl', secret: true, icon: '\uD83E\uDD89', name: 'Night Owl', desc: 'Type between 3 and 4 in the morning', test: (s) => flag(s, 'nightOwl') },
    { id: 'silent-night', secret: true, icon: '\uD83C\uDF1F', name: 'Silent Night', desc: 'Have Snow Day running at midnight on Christmas', test: (s) => flag(s, 'silentNight') },
    { id: 'eye-storm', secret: true, icon: '\uD83C\uDF00', name: 'Eye of the Storm', desc: 'Shake a flurry in the middle of a snowstorm', test: (s) => flag(s, 'flurryStorm') },
    { id: 'dance-party', secret: true, icon: '\uD83D\uDD7A', name: 'Dance Party', desc: 'Shake a flurry while the radio plays music', test: (s) => flag(s, 'flurryMusic') },
    { id: 'saving-up', secret: true, icon: '\uD83D\uDC37', name: 'Saving Up', desc: 'Claim 5 Winter Pass rewards at once', test: (s) => flag(s, 'claimFive') },
    { id: 'flake-10', secret: true, icon: '\uD83E\uDDE4', name: 'Flake Catcher', desc: 'Catch 10 rare snowflakes', test: (s) => (s.st.flakesCaught || 0) >= 10 },
  ];
  function flag(s, k) { return !!(s.p.flags && s.p.flags[k]); }
  function has(s, rarity) { return s.items.some((i) => i.rarity === rarity && s.owned.has(i.id)); }
  const api = { LIST };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SnowAchievements = api;
})(typeof window !== 'undefined' ? window : this);
