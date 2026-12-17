// Snow Day item catalog: every unlockable, its rarity, and the odds of rolling it.
// Loaded by the main process (require) and by the overlay/menu pages (<script>).
(function (root) {
  'use strict';

  // Each rarity is 3x rarer than the one before it (exponential odds).
  // weights are the chance per normal present, in percent (3.0: common down to 50%, most of that to uncommon, some to rare)
  const RARITIES = [
    { id: 'common', name: 'Common', color: '#b0bec5', weight: 50 },
    { id: 'uncommon', name: 'Uncommon', color: '#5cc56b', weight: 26.6253 },
    { id: 'rare', name: 'Rare', color: '#4a90ff', weight: 17.2758 },
    { id: 'epic', name: 'Epic', color: '#b05cff', weight: 5 },
    { id: 'legendary', name: 'Legendary', color: '#ffb300', weight: 0.8242 },
    { id: 'spirit', name: 'Christmas Spirit', color: '#ff3d5a', weight: 0.2747 },
  ];
  const TOTAL_WEIGHT = RARITIES.reduce((s, r) => s + r.weight, 0);
  RARITIES.forEach((r) => { r.chance = r.weight / TOTAL_WEIGHT; });

  const CATEGORIES = [
    { id: 'plow', name: 'Snow plow', group: 'Vehicles' },
    { id: 'salt', name: 'Salt truck', group: 'Vehicles' },
    { id: 'blower', name: 'Snowblower', group: 'Vehicles' },
    { id: 'mini', name: 'Mini plow (window tops)', group: 'Vehicles' },
    { id: 'kid', name: 'Shovel kid (window tops)', group: 'Vehicles' },
    { id: 'wallpaper', name: 'Wallpaper', group: 'Wallpapers' },
    { id: 'sky', name: 'Sky tint', group: 'Sky tints' },
    { id: 'lights', name: 'Christmas lights', group: 'Lights' },
    { id: 'flakes', name: 'Snowflakes', group: 'Snowflakes' },
    { id: 'hat', name: 'Snowman hat', group: 'Snowman' },
    { id: 'radio', name: 'Radio', group: 'Radio' },
    { id: 'train', name: 'Holiday train', group: 'Train' },
    { id: 'sign', name: 'Sign', group: 'Sign' },
    { id: 'avatar', name: 'Avatar', group: 'Friends' },
    { id: 'mail', name: 'Mail company', group: 'Friends' },
  ];

  // paint: body / trim (blade, chute, bumper) / accent / pattern / decor
  const P = (body, trim, extra) => Object.assign({ body, trim }, extra || {});
  const K = (coat, hat, scarf, pattern) => ({ coat, hat, scarf, pattern: pattern || null });
  const XMAS = ['lights', 'wreath', 'bow'];
  const T = (body, trim, cab, extra) => Object.assign({ body, trim, cab, caboose: cab }, extra || {});
  const SG = (style, b1, b2, border, text1, text2, extra) => Object.assign({ style, b1, b2, border, text1, text2, gear: text1, hole: b2 }, extra || {});
  const R = (cab, cab2, face, trim, extra) => Object.assign({ cab, cab2, face, trim }, extra || {});

  const ITEMS = [
    // ================= Friends: avatars and mail companies (3.0) =================
    { id: 'avatar-snowman', cat: 'avatar', name: "Snowman", rarity: 'common', default: true, data: { avatar: 'snowman' } },
    { id: 'avatar-penguin', cat: 'avatar', name: "Penguin", rarity: 'common', data: { avatar: 'penguin' } },
    { id: 'avatar-reindeer', cat: 'avatar', name: "Reindeer", rarity: 'uncommon', data: { avatar: 'reindeer' } },
    { id: 'avatar-polar-bear', cat: 'avatar', name: "Polar Bear", rarity: 'uncommon', data: { avatar: 'polar-bear' } },
    { id: 'avatar-gingerbread', cat: 'avatar', name: "Gingerbread", rarity: 'uncommon', data: { avatar: 'gingerbread' } },
    { id: 'avatar-fox', cat: 'avatar', name: "Arctic Fox", rarity: 'rare', data: { avatar: 'fox' } },
    { id: 'avatar-owl', cat: 'avatar', name: "Snowy Owl", rarity: 'rare', data: { avatar: 'owl' } },
    { id: 'avatar-husky', cat: 'avatar', name: "Husky", rarity: 'rare', data: { avatar: 'husky' } },
    { id: 'avatar-cardinal', cat: 'avatar', name: "Cardinal", rarity: 'epic', data: { avatar: 'cardinal' } },
    { id: 'avatar-bunny', cat: 'avatar', name: "Snow Bunny", rarity: 'epic', data: { avatar: 'bunny' } },
    { id: 'avatar-seal', cat: 'avatar', name: "Seal Pup", rarity: 'epic', data: { avatar: 'seal' } },
    { id: 'avatar-yeti', cat: 'avatar', name: "Yeti", rarity: 'legendary', data: { avatar: 'yeti' } },
    { id: 'avatar-tree', cat: 'avatar', name: "Christmas Tree", rarity: 'common', data: { avatar: 'tree' } },
    { id: 'avatar-present', cat: 'avatar', name: "Present", rarity: 'common', data: { avatar: 'present' } },
    { id: 'avatar-ornament', cat: 'avatar', name: "Ornament", rarity: 'uncommon', data: { avatar: 'ornament' } },
    { id: 'avatar-cocoa', cat: 'avatar', name: "Hot Cocoa", rarity: 'uncommon', data: { avatar: 'cocoa' } },
    { id: 'avatar-wreath', cat: 'avatar', name: "Wreath", rarity: 'uncommon', data: { avatar: 'wreath' } },
    { id: 'avatar-elf', cat: 'avatar', name: "Elf", rarity: 'rare', data: { avatar: 'elf' } },
    { id: 'avatar-snow-globe', cat: 'avatar', name: "Snow Globe", rarity: 'rare', data: { avatar: 'snow-globe' } },
    { id: 'avatar-nutcracker', cat: 'avatar', name: "Nutcracker", rarity: 'epic', data: { avatar: 'nutcracker' } },
    { id: 'avatar-angel', cat: 'avatar', name: "Angel", rarity: 'epic', data: { avatar: 'angel' } },
    { id: 'avatar-santa', cat: 'avatar', name: "Santa", rarity: 'legendary', data: { avatar: 'santa' } },
    { id: 'avatar-kid', cat: 'avatar', name: "Snow Day Kid", rarity: 'common', data: { avatar: 'kid' } },
    { id: 'avatar-candy-cane', cat: 'avatar', name: "Candy Cane", rarity: 'common', data: { avatar: 'candy-cane' } },
    { id: 'avatar-snowflake', cat: 'avatar', name: "Snowflake", rarity: 'uncommon', data: { avatar: 'snowflake' } },
    { id: 'avatar-stocking', cat: 'avatar', name: "Stocking", rarity: 'uncommon', data: { avatar: 'stocking' } },
    { id: 'avatar-jingle-bell', cat: 'avatar', name: "Jingle Bell", rarity: 'rare', data: { avatar: 'jingle-bell' } },
    { id: 'avatar-cookies', cat: 'avatar', name: "Cookies & Milk", rarity: 'rare', data: { avatar: 'cookies' } },
    { id: 'avatar-star', cat: 'avatar', name: "Christmas Star", rarity: 'epic', data: { avatar: 'star' } },
    { id: 'avatar-mrs-claus', cat: 'avatar', name: "Mrs. Claus", rarity: 'legendary', data: { avatar: 'mrs-claus' } },
    { id: 'avatar-spirit', cat: 'avatar', name: "Christmas Spirit", rarity: 'spirit', data: { avatar: 'spirit' } },
    { id: 'mail-polar-post', cat: 'mail', name: "Polar Post", rarity: 'common', default: true, data: { company: 'polar-post' } },
    { id: 'mail-snowflake-express', cat: 'mail', name: "Snowflake Express", rarity: 'uncommon', data: { company: 'snowflake-express' } },
    { id: 'mail-evergreen-air', cat: 'mail', name: "Evergreen Air Mail", rarity: 'uncommon', data: { company: 'evergreen-air' } },
    { id: 'mail-holly-berry-mail', cat: 'mail', name: "Holly Berry Mail", rarity: 'uncommon', data: { company: 'holly-berry-mail' } },
    { id: 'mail-frostbite-freight', cat: 'mail', name: "Frostbite Freight", rarity: 'rare', data: { company: 'frostbite-freight' } },
    { id: 'mail-aurora-courier', cat: 'mail', name: "Aurora Courier", rarity: 'rare', data: { company: 'aurora-courier' } },
    { id: 'mail-gingerbread-parcel', cat: 'mail', name: "Gingerbread Parcel Co.", rarity: 'rare', data: { company: 'gingerbread-parcel' } },
    { id: 'mail-candy-cane-couriers', cat: 'mail', name: "Candy Cane Couriers", rarity: 'epic', data: { company: 'candy-cane-couriers' } },
    { id: 'mail-sugarplum-skyways', cat: 'mail', name: "Sugarplum Skyways", rarity: 'epic', data: { company: 'sugarplum-skyways' } },
    { id: 'mail-midnight-sleigh', cat: 'mail', name: "Midnight Sleigh Freight", rarity: 'epic', data: { company: 'midnight-sleigh' } },
    { id: 'mail-cocoa-express', cat: 'mail', name: "Cocoa Express", rarity: 'uncommon', data: { company: 'cocoa-express' } },
    { id: 'mail-northern-star', cat: 'mail', name: "Northern Star Air", rarity: 'rare', data: { company: 'northern-star' } },
    { id: 'mail-peppermint-post', cat: 'mail', name: "Peppermint Post", rarity: 'epic', data: { company: 'peppermint-post' } },
    { id: 'mail-golden-bell', cat: 'mail', name: "Golden Bell Delivery", rarity: 'legendary', data: { company: 'golden-bell' } },
    { id: 'mail-north-pole-post', cat: 'mail', name: "North Pole Post", rarity: 'spirit', data: { company: 'north-pole-post' } },
    // ================= Radio (under the sign) =================
    { id: 'radio-walnut', cat: 'radio', name: 'Walnut', rarity: 'common', default: true, data: R('#8a4a22', '#5a2c12', '#6b3818', '#e0b56a', { pattern: 'wood' }) },
    { id: 'radio-cream', cat: 'radio', name: 'Cream Bakelite', rarity: 'common', data: R('#efe3c8', '#cdbd98', '#8a5a34', '#c9a25a', { grille: 'bars', grilleCol: '#e8dcc0', handle: '#7a5232' }) },
    { id: 'radio-mint', cat: 'radio', name: 'Diner Mint', rarity: 'common', data: R('#8fd8c0', '#5fae96', '#f4efe2', '#cfd6dc', { grille: 'dots', grilleCol: '#e9f3ee', key: '#ffffff', knob: '#e8323c', handle: '#3b4a52' }) },
    { id: 'radio-cherry', cat: 'radio', name: 'Cherry Red', rarity: 'common', data: R('#c8202c', '#8c1219', '#2b1b1b', '#e9edf2', { grille: 'dots', grilleCol: '#f3ece0', handle: '#2b1b1b' }) },
    { id: 'radio-navy', cat: 'radio', name: 'Navy Blue', rarity: 'common', data: R('#26407a', '#162650', '#e9e2d2', '#d9b25e', { grille: 'mesh', grilleCol: '#cdd5e3', handle: '#162650' }) },
    { id: 'radio-oak', cat: 'radio', name: 'Light Oak', rarity: 'common', data: R('#c99a5e', '#9c703c', '#7a5230', '#f2dfb0', { pattern: 'wood' }) },
    { id: 'radio-charcoal', cat: 'radio', name: 'Charcoal', rarity: 'common', data: R('#3b3f47', '#24272d', '#1b1d22', '#ffb300', { grille: 'bars', grilleCol: '#5a5f69', glow: [120, 200, 255] }) },
    { id: 'radio-teal', cat: 'radio', name: 'Two-Tone Teal', rarity: 'uncommon', data: R('#1f9e9a', '#167a77', '#f4efe2', '#f4efe2', { pattern: 'twotone', accent: '#f4efe2', grille: 'dots', grilleCol: '#e5f1ef', handle: '#145c59' }) },
    { id: 'radio-butter', cat: 'radio', name: 'Butterscotch', rarity: 'uncommon', data: R('#f2b544', '#c8862a', '#5a3418', '#fff1c8', { grille: 'mesh', grilleCol: '#f6e3b8' }) },
    { id: 'radio-plum', cat: 'radio', name: 'Sugar Plum', rarity: 'uncommon', data: R('#8d4a9e', '#5e2c6c', '#f6e7f8', '#f2c4ff', { grille: 'dots', grilleCol: '#f1def5', handle: '#3d1c47', glow: [255, 140, 220] }) },
    { id: 'radio-plaid', cat: 'radio', name: 'Holiday Plaid', rarity: 'uncommon', data: R('#b3202b', '#7c141c', '#1f4d2a', '#f5d36a', { pattern: 'plaid', accent: '#1f6b3a', accent2: '#f5d36a', grille: 'mesh', grilleCol: '#efe6d2' }) },
    { id: 'radio-candy', cat: 'radio', name: 'Candy Cane', rarity: 'rare', data: R('#ffffff', '#e8e2e2', '#c8202c', '#c8202c', { pattern: 'stripes', accent: '#e8323c', grille: 'dots', grilleCol: '#ffecec', knob: '#ffffff', handle: '#c8202c', decor: 'bow' }) },
    { id: 'radio-ginger', cat: 'radio', name: 'Gingerbread', rarity: 'rare', data: R('#a8642e', '#7c4520', '#6a3a18', '#fff6e8', { pattern: 'icing', accent: '#e8323c', grille: 'bars', grilleCol: '#e9c99a' }) },
    { id: 'radio-sweater', cat: 'radio', name: 'Ugly Sweater', rarity: 'rare', data: R('#2e7d4f', '#1d5634', '#b3202b', '#ffffff', { pattern: 'knit', accent: '#c8202c', accent2: '#ffffff', grille: 'mesh', grilleCol: '#f2e9d8' }) },
    { id: 'radio-frost', cat: 'radio', name: 'Frostbite', rarity: 'epic', data: R('#9fd8ff', '#5fa8e0', '#e9f6ff', '#ffffff', { pattern: 'ice', grille: 'dots', grilleCol: '#dff2ff', key: '#ffffff', knob: '#cfeaff', handle: '#5fa8e0', glow: [140, 220, 255], decor: 'icicles' }) },
    { id: 'radio-chrome', cat: 'radio', name: 'Chrome Deluxe', rarity: 'epic', data: R('#c3ccd8', '#7d8794', '#2a2f38', '#ffffff', { pattern: 'chrome', grille: 'bars', grilleCol: '#9aa4b2', knob: '#e8323c', handle: '#555c66', glow: [255, 90, 90] }) },
    { id: 'radio-gold', cat: 'radio', name: 'Solid Gold Radio', rarity: 'legendary', data: R('#e0a92a', '#a8741a', '#3a2a10', '#fff2c4', { pattern: 'gold', grille: 'mesh', grilleCol: '#f6df9a', knob: '#fff2c4', handle: '#a8741a', glow: [255, 214, 90] }) },
    { id: 'radio-northpole', cat: 'radio', name: 'North Pole Broadcast', rarity: 'spirit', data: R('#16205a', '#0b1236', '#d4202f', '#ffd23f', { pattern: 'starry', accent: '#ffe9a8', grille: 'dots', grilleCol: '#f3ead2', knob: '#ffd23f', handle: '#d4202f', glow: [255, 120, 120], decor: 'lights' }) },

    // ================= Holiday train (#125) =================
    { id: 'train-classic', cat: 'train', name: 'Midnight Express', rarity: 'common', default: true, data: T('#1d2026', '#c8202c', '#c8202c', { name: 'SNOW DAY' }) },
    { id: 'train-forest', cat: 'train', name: 'Evergreen Local', rarity: 'common', data: T('#1f5a3a', '#d4202f', '#1f5a3a', { name: 'EVERGREEN' }) },
    { id: 'train-royal', cat: 'train', name: 'Royal Blue', rarity: 'common', data: T('#24427e', '#c8202c', '#c8202c', { name: 'ROYAL LINE' }) },
    { id: 'train-cocoa', cat: 'train', name: 'Cocoa Bean', rarity: 'common', data: T('#4a3020', '#e0b04a', '#8a5a34', { wheel: '#e0b04a', name: 'COCOA CO.' }) },
    { id: 'train-silver', cat: 'train', name: 'Silver Streak', rarity: 'uncommon', data: T('#8d96a3', '#2c4a9a', '#c3ccd8', { wheel: '#2c4a9a', caboose: '#2c4a9a', name: 'SILVER' }) },
    { id: 'train-plum', cat: 'train', name: 'Sugar Plum', rarity: 'uncommon', data: T('#5e2c6c', '#ffd23f', '#8d4a9e', { wheel: '#ffd23f', name: 'SUGAR PLUM' }) },
    { id: 'train-candy', cat: 'train', name: 'Candy Cane Express', rarity: 'rare', data: T('#f6f2ee', '#d4202f', '#d4202f', { pattern: 'candy', name: 'CANDY CANE' }) },
    { id: 'train-frost', cat: 'train', name: 'Polar Frost', rarity: 'epic', data: T('#e9f4ff', '#6fb7ff', '#9fd8ff', { pattern: 'frost', wheel: '#6fb7ff', caboose: '#6fb7ff', brass: '#cfeaff', name: 'POLAR FROST' }) },
    { id: 'train-gold', cat: 'train', name: 'Golden Limited', rarity: 'legendary', data: T('#c8962a', '#7a1018', '#7a1018', { pattern: 'gold', brass: '#fff2c4', wheel: '#7a1018', name: 'GOLDEN LTD' }) },
    { id: 'train-northpole', cat: 'train', name: 'North Pole Night Train', rarity: 'spirit', data: T('#16205a', '#d4202f', '#d4202f', { pattern: 'stars', brass: '#ffd23f', decor: 'lights', name: 'NORTH POLE' }) },

    // ================= Sign (#126) =================
    { id: 'sign-wood', cat: 'sign', name: 'Old Wood', rarity: 'common', default: true, data: { style: 'wood' } },
    { id: 'sign-birch', cat: 'sign', name: 'Birch Bark', rarity: 'common', data: SG('birch', '#f4f1ea', '#d9d3c7', '#8a8278', '#3a2a1a', '#5a4630', { post: '#efeae0', post2: '#cfc8bb', hole: '#efeae0' }) },
    { id: 'sign-chalk', cat: 'sign', name: 'Chalkboard', rarity: 'common', data: SG('chalk', '#33433a', '#26332c', '#5a371a', '#f4f4ee', '#e3eadf', { hole: '#33433a' }) },
    { id: 'sign-barn', cat: 'sign', name: 'Barn Red', rarity: 'common', data: SG('paint', '#b3302a', '#8c2018', '#f4efe2', '#fffaf0', '#ffe3d6', { line: 'rgba(60,10,5,0.35)' }) },
    { id: 'sign-pine', cat: 'sign', name: 'Pine Green', rarity: 'common', data: SG('paint', '#2e7d4f', '#1d5634', '#f4efe2', '#fffaf0', '#e3f4e8', { line: 'rgba(5,40,20,0.35)' }) },
    { id: 'sign-cabin', cat: 'sign', name: 'Log Cabin', rarity: 'uncommon', data: SG('log', '#6b4224', '#4a2c16', '#3a2010', '#fff4dc', '#ffe9b8', { post: '#5a371a', post2: '#4a2c16', hole: '#6b4224' }) },
    { id: 'sign-frosted', cat: 'sign', name: 'Frosted Blue', rarity: 'uncommon', data: SG('paint', '#5b8fd1', '#3c6aa8', '#f4f8ff', '#ffffff', '#e3eeff', { line: 'rgba(10,30,70,0.3)' }) },
    { id: 'sign-candy', cat: 'sign', name: 'Candy Cane', rarity: 'rare', data: SG('candy', '#ffffff', '#f1ecec', '#d4202f', '#c8202c', '#8c1219', { hole: '#ffffff' }) },
    { id: 'sign-ginger', cat: 'sign', name: 'Gingerbread', rarity: 'rare', data: SG('ginger', '#b06a30', '#8a4f22', '#6a3a18', '#fffaf0', '#ffe9c8', { post: '#8a4f22', post2: '#6a3a18' }) },
    { id: 'sign-ice', cat: 'sign', name: 'Ice Block', rarity: 'epic', data: SG('ice', 'rgba(215,240,255,0.92)', 'rgba(150,205,240,0.88)', '#8ec8ee', '#0d3a66', '#235a8a', { hole: '#cfeaff' }) },
    { id: 'sign-neon', cat: 'sign', name: 'Neon Diner', rarity: 'epic', data: SG('neon', '#1a1420', '#0e0a12', '#ff4fd8', '#7ff3ff', '#ffb3f0', { post: '#2a2a30', post2: '#18181c', hole: '#1a1420' }) },
    { id: 'sign-gold', cat: 'sign', name: 'Golden Plaque', rarity: 'legendary', data: SG('gold', '#f2c75a', '#b8861f', '#7a5410', '#4a3208', '#5a400e', { post: '#8a6418', post2: '#6a4a10', hole: '#f2c75a' }) },
    { id: 'sign-northpole', cat: 'sign', name: 'North Pole', rarity: 'spirit', data: SG('northpole', '#d4202f', '#9c1420', '#7a0f18', '#fff8e6', '#ffe9a8', { gear: '#ffd23f' }) },

    // ================= Winter Pass rewards (never in presents) =================
    { id: 'sky-pass', cat: 'sky', name: 'Pass Twilight', rarity: 'epic', limited: 'pass', data: { kind: 'grad', top: [120, 90, 210, 0.13], bottom: [255, 170, 220, 0.04] } },
    { id: 'radio-pass', cat: 'radio', name: 'Snow Day FM Special', rarity: 'legendary', limited: 'pass', data: R('#1b2b4a', '#0d1630', '#e9f4ff', '#9fd8ff', { pattern: 'starry', accent: '#cfe8ff', grille: 'mesh', grilleCol: '#cfdcef', knob: '#9fd8ff', handle: '#0d1630', glow: [140, 220, 255], decor: 'icicles' }) },
    { id: 'lights-pass', cat: 'lights', name: 'Pass Frost Lights', rarity: 'epic', limited: 'pass', data: { colors: ['#9fd8ff', '#ffffff', '#c9a6ff'], mode: 'twinkle', bulb: 'big' } },
    { id: 'plow-pass', cat: 'plow', name: 'Frostline Express', rarity: 'legendary', limited: 'pass', data: P('#0f1d3d', '#9fd8ff', { pattern: 'aurora', decor: XMAS }) },
    { id: 'mini-pass', cat: 'mini', name: 'Pass Racer', rarity: 'epic', limited: 'pass', data: P('#ffffff', '#2c62c9', { pattern: 'racing', accent: '#2c62c9' }) },
    { id: 'radio-passgold', cat: 'radio', name: 'Gold Pass Radio', rarity: 'spirit', limited: 'pass', data: R('#e0a92a', '#a8741a', '#16205a', '#fff2c4', { pattern: 'gold', grille: 'dots', grilleCol: '#f6df9a', knob: '#fff2c4', handle: '#16205a', glow: [255, 214, 90], decor: 'lights' }) },

    // ================= Snow plow =================
    { id: 'plow-classic', cat: 'plow', name: 'Classic Red', rarity: 'common', default: true, data: P('#d94333', '#f5b700') },
    { id: 'plow-forest', cat: 'plow', name: 'Forest Green', rarity: 'common', data: P('#2e8b57', '#f5b700') },
    { id: 'plow-midnight', cat: 'plow', name: 'Midnight Blue', rarity: 'common', data: P('#2c4a9a', '#d8dee8') },
    { id: 'plow-arctic', cat: 'plow', name: 'Arctic White', rarity: 'common', data: P('#eef2f6', '#e8323c') },
    { id: 'plow-charcoal', cat: 'plow', name: 'Charcoal', rarity: 'common', data: P('#3b3f47', '#ffb300') },
    { id: 'plow-tangerine', cat: 'plow', name: 'Tangerine', rarity: 'common', data: P('#f07f1d', '#2f3136') },
    { id: 'plow-plum', cat: 'plow', name: 'Plum', rarity: 'common', data: P('#7b3f8c', '#f5b700') },
    { id: 'plow-mint', cat: 'plow', name: 'Peppermint Green', rarity: 'common', data: P('#4fbf98', '#ffffff') },
    { id: 'plow-sunny', cat: 'plow', name: 'Sunny Yellow', rarity: 'uncommon', data: P('#f2c230', '#2f3136') },
    { id: 'plow-racing', cat: 'plow', name: 'Racing Stripes', rarity: 'uncommon', data: P('#c62828', '#ffffff', { pattern: 'racing', accent: '#ffffff' }) },
    { id: 'plow-twotone', cat: 'plow', name: 'Two-Tone Teal', rarity: 'uncommon', data: P('#1f9e9a', '#f4efe2', { pattern: 'twotone', accent: '#f4efe2' }) },
    { id: 'plow-checker', cat: 'plow', name: 'Checker Cab', rarity: 'uncommon', data: P('#f2c230', '#1b1b1f', { pattern: 'checker', accent: '#1b1b1f' }) },
    { id: 'plow-candy', cat: 'plow', name: 'Candy Cane', rarity: 'rare', data: P('#e8323c', '#ffffff', { pattern: 'stripes', accent: '#ffffff', decor: XMAS }) },
    { id: 'plow-ginger', cat: 'plow', name: 'Gingerbread', rarity: 'rare', data: P('#a8642e', '#fff6e8', { pattern: 'dots', accent: '#fff6e8' }) },
    { id: 'plow-flames', cat: 'plow', name: 'Hot Rod Flames', rarity: 'rare', data: P('#1d1d24', '#c9d0da', { pattern: 'flames' }) },
    { id: 'plow-frost', cat: 'plow', name: 'Frostbite', rarity: 'epic', data: P('#9fd8ff', '#ffffff', { pattern: 'ice', decor: ['lights', 'wreath', 'icicles'] }) },
    { id: 'plow-chrome', cat: 'plow', name: 'Mirror Chrome', rarity: 'epic', data: P('#b9c2ce', '#e8323c', { pattern: 'chrome' }) },
    { id: 'plow-gold', cat: 'plow', name: 'Solid Gold Plow', rarity: 'legendary', data: P('#e0a92a', '#fff2c4', { pattern: 'gold', decor: XMAS }) },
    { id: 'plow-spirit', cat: 'plow', name: 'North Pole Express', rarity: 'spirit', data: P('#d4202f', '#ffd700', { pattern: 'spirit', decor: XMAS }) },
    { id: 'plow-sleigh', cat: 'plow', name: 'Midnight Sleigh', rarity: 'spirit', limited: 'xmas', data: P('#16205a', '#ffd23f', { pattern: 'starry', decor: XMAS }) },

    // ================= Salt truck =================
    { id: 'salt-classic', cat: 'salt', name: 'Highway Orange', rarity: 'common', default: true, data: P('#ef7d1f', '#d9d9d9') },
    { id: 'salt-sage', cat: 'salt', name: 'Sage', rarity: 'common', data: P('#7d9c78', '#e8e4d8') },
    { id: 'salt-slate', cat: 'salt', name: 'Slate', rarity: 'common', data: P('#5b6b7e', '#f5b700') },
    { id: 'salt-brick', cat: 'salt', name: 'Brick Red', rarity: 'common', data: P('#a8432f', '#e8e4d8') },
    { id: 'salt-ocean', cat: 'salt', name: 'Ocean Blue', rarity: 'common', data: P('#1f6fb2', '#f5b700') },
    { id: 'salt-lemon', cat: 'salt', name: 'Lemon Drop', rarity: 'common', data: P('#f2d43a', '#2f3136') },
    { id: 'salt-cocoa', cat: 'salt', name: 'Hot Cocoa', rarity: 'uncommon', data: P('#7b4a2e', '#fff3e0', { pattern: 'polka', accent: '#fff3e0' }) },
    { id: 'salt-camo', cat: 'salt', name: 'Snow Camo', rarity: 'uncommon', data: P('#e9edf2', '#5b6b7e', { pattern: 'camo', accent: '#b9c3cf', accent2: '#8a96a6' }) },
    { id: 'salt-polka', cat: 'salt', name: 'Polka Dot', rarity: 'uncommon', data: P('#2c4a9a', '#ffffff', { pattern: 'polka', accent: '#ffffff' }) },
    { id: 'salt-pepper', cat: 'salt', name: 'Peppermint', rarity: 'rare', data: P('#e8323c', '#ffffff', { pattern: 'stripes', accent: '#ffffff', decor: XMAS }) },
    { id: 'salt-plaid', cat: 'salt', name: 'Lumberjack Plaid', rarity: 'rare', data: P('#b3261e', '#1b1b1f', { pattern: 'plaid', accent: '#1b1b1f' }) },
    { id: 'salt-ice', cat: 'salt', name: 'Glacier', rarity: 'epic', data: P('#9fd8ff', '#ffffff', { pattern: 'ice', decor: ['lights', 'wreath', 'icicles'] }) },
    { id: 'salt-gold', cat: 'salt', name: 'Gilded Spreader', rarity: 'legendary', data: P('#e0a92a', '#fff2c4', { pattern: 'gold', decor: XMAS }) },
    { id: 'salt-spirit', cat: 'salt', name: 'North Pole Spreader', rarity: 'spirit', data: P('#d4202f', '#ffd700', { pattern: 'spirit', decor: XMAS }) },

    // ================= Snowblower =================
    { id: 'blower-classic', cat: 'blower', name: 'Barn Red', rarity: 'common', default: true, data: P('#c8372d', '#f5b700') },
    { id: 'blower-teal', cat: 'blower', name: 'Teal', rarity: 'common', data: P('#1f9e9a', '#f4efe2') },
    { id: 'blower-royal', cat: 'blower', name: 'Royal Blue', rarity: 'common', data: P('#2f5fd1', '#f5b700') },
    { id: 'blower-forest', cat: 'blower', name: 'Pine', rarity: 'common', data: P('#2e7d4f', '#f4efe2') },
    { id: 'blower-pumpkin', cat: 'blower', name: 'Pumpkin', rarity: 'common', data: P('#e8742a', '#2f3136') },
    { id: 'blower-silver', cat: 'blower', name: 'Silver Bell', rarity: 'common', data: P('#aab3bf', '#d4202f') },
    { id: 'blower-plum', cat: 'blower', name: 'Sugar Plum', rarity: 'uncommon', data: P('#8e3fa0', '#ffd23f') },
    { id: 'blower-checker', cat: 'blower', name: 'Race Day', rarity: 'uncommon', data: P('#ffffff', '#d4202f', { pattern: 'checker', accent: '#1b1b1f' }) },
    { id: 'blower-candy', cat: 'blower', name: 'Candy Stripe', rarity: 'rare', data: P('#e8323c', '#ffffff', { pattern: 'stripes', accent: '#ffffff', decor: XMAS }) },
    { id: 'blower-flakes', cat: 'blower', name: 'Snowflake Decals', rarity: 'rare', data: P('#2c62c9', '#ffffff', { pattern: 'snowflakes', accent: '#ffffff' }) },
    { id: 'blower-starry', cat: 'blower', name: 'Starry Night', rarity: 'epic', data: P('#16205a', '#ffd23f', { pattern: 'starry' }) },
    { id: 'blower-aurora', cat: 'blower', name: 'Aurora Blower', rarity: 'legendary', data: P('#3fd0a0', '#ffffff', { pattern: 'aurora' }) },
    { id: 'blower-spirit', cat: 'blower', name: 'Jingle Blower', rarity: 'spirit', data: P('#d4202f', '#ffd700', { pattern: 'spirit' }) },

    // ================= Mini plow (ATV, window tops) =================
    { id: 'mini-classic', cat: 'mini', name: 'Little Red', rarity: 'common', default: true, data: P('#d94333', '#f5b700') },
    { id: 'mini-sky', cat: 'mini', name: 'Sky Blue', rarity: 'common', data: P('#4aa3df', '#f5b700', { accent2: '#d4202f' }) },
    { id: 'mini-sunset', cat: 'mini', name: 'Sunset Orange', rarity: 'common', data: P('#f26b38', '#2f3136', { accent2: '#2c4a9a' }) },
    { id: 'mini-bubblegum', cat: 'mini', name: 'Bubblegum', rarity: 'common', data: P('#ff7eb6', '#ffffff', { accent2: '#7b3f8c' }) },
    { id: 'mini-graphite', cat: 'mini', name: 'Graphite', rarity: 'common', data: P('#44484f', '#ffb300', { accent2: '#e8742a' }) },
    { id: 'mini-lime', cat: 'mini', name: 'Lime', rarity: 'uncommon', data: P('#8cc63f', '#2f3136', { accent2: '#2f3136' }) },
    { id: 'mini-racing', cat: 'mini', name: 'Racing Green', rarity: 'uncommon', data: P('#1e8a45', '#ffffff', { pattern: 'racing', accent: '#ffffff', accent2: '#f5b700' }) },
    { id: 'mini-ginger', cat: 'mini', name: 'Gingersnap', rarity: 'rare', data: P('#a8642e', '#fff6e8', { pattern: 'dots', accent: '#fff6e8', accent2: '#2e9e4a' }) },
    { id: 'mini-flames', cat: 'mini', name: 'Flame Quad', rarity: 'rare', data: P('#1d1d24', '#c9d0da', { pattern: 'flames', accent2: '#e8321f' }) },
    { id: 'mini-frost', cat: 'mini', name: 'Ice Cube', rarity: 'epic', data: P('#9fd8ff', '#ffffff', { pattern: 'ice', decor: ['icicles'], accent2: '#5aa9dd' }) },
    { id: 'mini-gold', cat: 'mini', name: 'Golden Quad', rarity: 'legendary', data: P('#e0a92a', '#fff2c4', { pattern: 'gold', decor: ['bells'], accent2: '#d4202f' }) },
    { id: 'mini-spirit', cat: 'mini', name: 'Jingle Quad', rarity: 'spirit', data: P('#d4202f', '#ffd700', { pattern: 'spirit', decor: ['bells', 'antlers'], accent2: '#1e9a48' }) },

    // ================= Shovel kid (window tops) =================
    { id: 'kid-red', cat: 'kid', name: 'Red Parka', rarity: 'common', default: true, data: K('#d94333', '#2c4a9a', '#f5b700') },
    { id: 'kid-green', cat: 'kid', name: 'Green Parka', rarity: 'common', data: K('#2e8b57', '#d94333', '#ffffff') },
    { id: 'kid-blue', cat: 'kid', name: 'Blue Puffer', rarity: 'common', data: K('#2f6fd1', '#f5b700', '#ffffff') },
    { id: 'kid-purple', cat: 'kid', name: 'Purple Coat', rarity: 'common', data: K('#7b3f8c', '#ff9cc8', '#5fc9a6') },
    { id: 'kid-orange', cat: 'kid', name: 'Orange Snowsuit', rarity: 'common', data: K('#f07f1d', '#2c4a9a', '#2ee66b') },
    { id: 'kid-pink', cat: 'kid', name: 'Pink Parka', rarity: 'common', data: K('#ff7eb6', '#ffffff', '#8e3fa0') },
    { id: 'kid-yellow', cat: 'kid', name: 'Yellow Raincoat', rarity: 'uncommon', data: K('#f2c230', '#2c4a9a', '#d94333') },
    { id: 'kid-plaid', cat: 'kid', name: 'Plaid Jacket', rarity: 'uncommon', data: K('#b3261e', '#b3261e', '#1b1b1f', 'plaid') },
    { id: 'kid-elf', cat: 'kid', name: 'Elf Costume', rarity: 'rare', data: K('#2e9e4a', '#2e9e4a', '#d94333', 'elf') },
    { id: 'kid-ginger', cat: 'kid', name: 'Gingerbread Suit', rarity: 'rare', data: K('#a8642e', '#a8642e', '#ff4b6b', 'ginger') },
    { id: 'kid-reindeer', cat: 'kid', name: 'Reindeer Onesie', rarity: 'epic', data: K('#8b5a2b', '#8b5a2b', '#d94333', 'reindeer') },
    { id: 'kid-snowman', cat: 'kid', name: 'Snowman Costume', rarity: 'epic', data: K('#f4f6fa', '#1b1b1f', '#d4202f', 'snowman') },
    { id: 'kid-santa', cat: 'kid', name: 'Little Santa', rarity: 'legendary', data: K('#d4202f', '#d4202f', '#ffffff', 'santa') },
    { id: 'kid-spirit', cat: 'kid', name: 'Christmas Spirit Sweater', rarity: 'spirit', data: K('#c41a28', '#1e9a48', '#ffd23f', 'spirit') },

    // ================= Wallpapers (change your real desktop wallpaper) =================
    { id: 'wp-own', cat: 'wallpaper', name: 'Your own wallpaper', rarity: 'common', default: true, data: { scene: null } },
    { id: 'wp-pines', cat: 'wallpaper', name: 'Snowy Pines', rarity: 'common', data: { scene: 'pines' } },
    { id: 'wp-hills', cat: 'wallpaper', name: 'Winter Morning', rarity: 'common', data: { scene: 'hills' } },
    { id: 'wp-road', cat: 'wallpaper', name: 'Country Road', rarity: 'common', data: { scene: 'road' } },
    { id: 'wp-meadow', cat: 'wallpaper', name: 'Quiet Meadow', rarity: 'common', data: { scene: 'meadow' } },
    { id: 'wp-mountain', cat: 'wallpaper', name: 'Mountain Dawn', rarity: 'common', data: { scene: 'mountain' } },
    { id: 'wp-starfield', cat: 'wallpaper', name: 'Starry Field', rarity: 'common', data: { scene: 'starfield' } },
    { id: 'wp-lake', cat: 'wallpaper', name: 'Frozen Lake', rarity: 'uncommon', data: { scene: 'lake' } },
    { id: 'wp-village', cat: 'wallpaper', name: 'Midnight Village', rarity: 'uncommon', data: { scene: 'village' } },
    { id: 'wp-bridge', cat: 'wallpaper', name: 'Covered Bridge', rarity: 'uncommon', data: { scene: 'bridge' } },
    { id: 'wp-cabin', cat: 'wallpaper', name: 'Cozy Cabin', rarity: 'rare', data: { scene: 'cabin' } },
    { id: 'wp-candy', cat: 'wallpaper', name: 'Candy Cane Forest', rarity: 'rare', data: { scene: 'candy' } },
    { id: 'wp-skating', cat: 'wallpaper', name: 'Skating Pond', rarity: 'rare', data: { scene: 'skating' } },
    { id: 'wp-aurora', cat: 'wallpaper', name: 'Northern Lights', rarity: 'epic', data: { scene: 'aurora' } },
    { id: 'wp-ginger', cat: 'wallpaper', name: 'Gingerbread Town', rarity: 'epic', data: { scene: 'ginger' } },
    { id: 'wp-workshop', cat: 'wallpaper', name: "Santa's Workshop", rarity: 'legendary', data: { scene: 'workshop' } },
    { id: 'wp-morning', cat: 'wallpaper', name: 'Christmas Morning', rarity: 'legendary', limited: 'xmas', data: { scene: 'morning' } },
    { id: 'wp-spirit', cat: 'wallpaper', name: 'The Christmas Spirit', rarity: 'spirit', data: { scene: 'spirit' } },

    // ================= Sky tints =================
    { id: 'sky-none', cat: 'sky', name: 'No tint', rarity: 'common', default: true, data: { kind: 'none' } },
    // corner frames: the top two corners decorated
    { id: 'sky-frostcorner', cat: 'sky', name: 'Frosted Window', rarity: 'uncommon', data: { kind: 'grad', top: [190, 225, 255, 0.07], bottom: [235, 245, 255, 0.02], corners: 'frost' } },
    { id: 'sky-snowedin', cat: 'sky', name: 'Snowed-In', rarity: 'uncommon', data: { kind: 'grad', top: [220, 232, 245, 0.06], bottom: [240, 246, 252, 0.02], corners: 'drift' } },
    { id: 'sky-holly', cat: 'sky', name: 'Holly Corners', rarity: 'rare', data: { kind: 'grad', top: [255, 220, 200, 0.05], bottom: [255, 240, 230, 0.02], corners: 'holly' } },
    { id: 'sky-icicles', cat: 'sky', name: 'Icicle Eaves', rarity: 'rare', data: { kind: 'grad', top: [160, 205, 250, 0.08], bottom: [225, 240, 255, 0.02], corners: 'icicles' } },
    { id: 'sky-pine', cat: 'sky', name: 'Pine & Lights', rarity: 'epic', data: { kind: 'grad', top: [40, 70, 60, 0.07], bottom: [200, 230, 210, 0.02], corners: 'pine' } },
    { id: 'sky-frost', cat: 'sky', name: 'Frosty Blue', rarity: 'common', data: { kind: 'grad', top: [140, 195, 255, 0.10], bottom: [220, 240, 255, 0.03] } },
    { id: 'sky-silver', cat: 'sky', name: 'Silver Mist', rarity: 'common', data: { kind: 'grad', top: [200, 210, 225, 0.11], bottom: [240, 244, 250, 0.03] } },
    { id: 'sky-peach', cat: 'sky', name: 'Peach Glow', rarity: 'common', data: { kind: 'grad', top: [255, 200, 160, 0.08], bottom: [255, 230, 210, 0.03] } },
    { id: 'sky-lavender', cat: 'sky', name: 'Lavender Haze', rarity: 'common', data: { kind: 'grad', top: [190, 160, 255, 0.09], bottom: [230, 215, 255, 0.03] } },
    { id: 'sky-dawn', cat: 'sky', name: 'Rosy Dawn', rarity: 'uncommon', data: { kind: 'grad', top: [255, 170, 190, 0.09], bottom: [255, 225, 200, 0.03] } },
    { id: 'sky-evergreen', cat: 'sky', name: 'Evergreen', rarity: 'uncommon', data: { kind: 'grad', top: [60, 170, 110, 0.08], bottom: [200, 255, 220, 0.02] } },
    { id: 'sky-mint', cat: 'sky', name: 'Mint Frost', rarity: 'uncommon', data: { kind: 'grad', top: [120, 230, 200, 0.08], bottom: [220, 255, 245, 0.03] } },
    { id: 'sky-golden', cat: 'sky', name: 'Golden Hour', rarity: 'rare', data: { kind: 'grad', top: [255, 200, 90, 0.09], bottom: [255, 140, 60, 0.05] } },
    { id: 'sky-midnight', cat: 'sky', name: 'Midnight', rarity: 'rare', data: { kind: 'stars', top: [20, 30, 80, 0.14], bottom: [40, 40, 110, 0.04] } },
    { id: 'sky-aurora', cat: 'sky', name: 'Aurora Veil', rarity: 'epic', data: { kind: 'aurora', top: [20, 40, 70, 0.08], bottom: [20, 40, 70, 0.0] } },
    { id: 'sky-starlight', cat: 'sky', name: 'Starlight', rarity: 'legendary', data: { kind: 'starlight', top: [30, 20, 90, 0.12], bottom: [120, 80, 200, 0.03] } },
    { id: 'sky-spirit', cat: 'sky', name: 'Spirit Shimmer', rarity: 'spirit', data: { kind: 'shimmer', top: [255, 215, 0, 0.05], bottom: [212, 32, 47, 0.04] } },

    // ================= Christmas lights =================
    { id: 'lights-classic', cat: 'lights', name: 'Classic Multicolor', rarity: 'common', default: true, data: { colors: ['#ff3b3b', '#2ee66b', '#ffd23f', '#3fa9ff', '#ff7be0'], mode: 'twinkle', bulb: 'round' } },
    { id: 'lights-warm', cat: 'lights', name: 'Warm White', rarity: 'common', data: { colors: ['#ffe7b0'], mode: 'twinkle', bulb: 'round' } },
    { id: 'lights-cool', cat: 'lights', name: 'Cool White', rarity: 'common', data: { colors: ['#e8f4ff'], mode: 'steady', bulb: 'round' } },
    { id: 'lights-redgreen', cat: 'lights', name: 'Red & Green', rarity: 'common', data: { colors: ['#ff3040', '#2ee66b'], mode: 'twinkle', bulb: 'round' } },
    { id: 'lights-pastel', cat: 'lights', name: 'Pastel', rarity: 'common', data: { colors: ['#ffb3d1', '#b3e5ff', '#fff0a8', '#c8f5cf'], mode: 'twinkle', bulb: 'round' } },
    { id: 'lights-icicle', cat: 'lights', name: 'Icicle Lights', rarity: 'uncommon', data: { colors: ['#dff4ff', '#bfe6ff'], mode: 'wave', bulb: 'icicle' } },
    { id: 'lights-candy', cat: 'lights', name: 'Candy Cane', rarity: 'uncommon', data: { colors: ['#ff3040', '#ffffff'], mode: 'chase', bulb: 'round' } },
    { id: 'lights-purple', cat: 'lights', name: 'Purple Haze', rarity: 'uncommon', data: { colors: ['#b05cff', '#7b3fff', '#e2c3ff'], mode: 'wave', bulb: 'round' } },
    { id: 'lights-ocean', cat: 'lights', name: 'Deep Blue', rarity: 'rare', data: { colors: ['#2f7bff', '#62d0ff', '#ffffff'], mode: 'wave', bulb: 'round' } },
    { id: 'lights-big', cat: 'lights', name: 'Big Retro Bulbs', rarity: 'rare', data: { colors: ['#ff3b3b', '#2ee66b', '#ffb300', '#3fa9ff'], mode: 'steady', bulb: 'big' } },
    { id: 'lights-rainbow', cat: 'lights', name: 'Rainbow Chase', rarity: 'epic', data: { colors: ['#ff3b3b', '#ff9b2f', '#ffe03f', '#3fe36b', '#3fa9ff', '#9b5cff'], mode: 'chase', bulb: 'round' } },
    { id: 'lights-gold', cat: 'lights', name: 'Gold Bulbs', rarity: 'legendary', data: { colors: ['#ffd23f', '#ffb300', '#fff1a8'], mode: 'wave', bulb: 'round', glow: 1.6 } },
    { id: 'lights-spirit', cat: 'lights', name: 'Spirit Lights', rarity: 'spirit', data: { colors: ['#ff2d3a', '#26d96a', '#ffd700', '#ffffff'], mode: 'sparkle', bulb: 'round', glow: 1.8 } },

    // ================= Snowflakes =================
    { id: 'flakes-classic', cat: 'flakes', name: 'Classic Snow', rarity: 'common', default: true, data: { style: 'classic' } },
    { id: 'flakes-fluffy', cat: 'flakes', name: 'Big & Fluffy', rarity: 'common', data: { style: 'fluffy' } },
    { id: 'flakes-tiny', cat: 'flakes', name: 'Tiny Flurries', rarity: 'common', data: { style: 'tiny' } },
    { id: 'flakes-powder', cat: 'flakes', name: 'Soft Powder', rarity: 'common', data: { style: 'powder' } },
    { id: 'flakes-blue', cat: 'flakes', name: 'Ice Blue', rarity: 'common', data: { style: 'blue' } },
    { id: 'flakes-crystal', cat: 'flakes', name: 'Crystal Storm', rarity: 'uncommon', data: { style: 'crystal' } },
    { id: 'flakes-pink', cat: 'flakes', name: 'Pink Snow', rarity: 'uncommon', data: { style: 'pink' } },
    { id: 'flakes-glitter', cat: 'flakes', name: 'Glitter Snow', rarity: 'rare', data: { style: 'glitter' } },
    { id: 'flakes-stars', cat: 'flakes', name: 'Falling Stars', rarity: 'epic', data: { style: 'stars' } },
    { id: 'flakes-gold', cat: 'flakes', name: 'Golden Flakes', rarity: 'legendary', data: { style: 'gold' } },
    { id: 'flakes-spirit', cat: 'flakes', name: 'Spirit Flakes', rarity: 'spirit', data: { style: 'spirit' } },

    // ================= Snowman hats =================
    { id: 'hat-tophat', cat: 'hat', name: 'Coal Top Hat', rarity: 'common', default: true, data: { hat: 'tophat' } },
    { id: 'hat-beanie', cat: 'hat', name: 'Knit Beanie', rarity: 'common', data: { hat: 'beanie' } },
    { id: 'hat-bobble', cat: 'hat', name: 'Striped Bobble Hat', rarity: 'common', data: { hat: 'bobble' } },
    { id: 'hat-trapper', cat: 'hat', name: 'Trapper Hat', rarity: 'common', data: { hat: 'trapper' } },
    { id: 'hat-flatcap', cat: 'hat', name: 'Flat Cap', rarity: 'common', data: { hat: 'flatcap' } },
    { id: 'hat-headband', cat: 'hat', name: 'Holly Headband', rarity: 'common', data: { hat: 'headband' } },
    { id: 'hat-earmuffs', cat: 'hat', name: 'Earmuffs', rarity: 'uncommon', data: { hat: 'earmuffs' } },
    { id: 'hat-bow', cat: 'hat', name: 'Gift Bow', rarity: 'uncommon', data: { hat: 'bow' } },
    { id: 'hat-santa', cat: 'hat', name: 'Santa Hat', rarity: 'rare', data: { hat: 'santa' } },
    { id: 'hat-elf', cat: 'hat', name: 'Elf Hat', rarity: 'rare', data: { hat: 'elf' } },
    { id: 'hat-party', cat: 'hat', name: 'Party Hat', rarity: 'rare', data: { hat: 'party' } },
    { id: 'hat-antlers', cat: 'hat', name: 'Reindeer Antlers', rarity: 'epic', data: { hat: 'antlers' } },
    { id: 'hat-crown', cat: 'hat', name: 'Frost Crown', rarity: 'epic', data: { hat: 'crown' } },
    { id: 'hat-halo', cat: 'hat', name: 'Golden Halo', rarity: 'legendary', data: { hat: 'halo' } },
    { id: 'hat-santagold', cat: 'hat', name: "Santa's Own Hat", rarity: 'legendary', limited: 'xmas', data: { hat: 'santagold' } },
    { id: 'hat-topper', cat: 'hat', name: 'Tree-Topper Star', rarity: 'spirit', data: { hat: 'topper' } },
  ];

  const BY_ID = {};
  ITEMS.forEach((i) => { BY_ID[i.id] = i; });
  const RARITY_BY_ID = {};
  RARITIES.forEach((r, idx) => { r.rank = idx; RARITY_BY_ID[r.id] = r; });

  function defaults() {
    const eq = {};
    ITEMS.forEach((i) => { if (i.default) eq[i.cat] = i.id; });
    return eq;
  }

  // Golden presents boost Epic and up.
  const GOLDEN_BOOST = { epic: 2, legendary: 4, spirit: 5 };
  function weights(golden) { return RARITIES.map((r) => r.weight * (golden ? GOLDEN_BOOST[r.id] || 1 : 1)); }
  function chances(golden) { const w = weights(golden), tot = w.reduce((a, b) => a + b, 0); return RARITIES.map((r, i) => ({ id: r.id, chance: w[i] / tot })); }
  function rollRarity(rng, golden) {
    const w = weights(golden), tot = w.reduce((a, b) => a + b, 0);
    let r = (rng || Math.random)() * tot;
    for (let i = 0; i < RARITIES.length; i++) { if ((r -= w[i]) <= 0) return RARITIES[i].id; }
    return 'common';
  }
  function isChristmasWindow(d) { d = d || new Date(); return d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25); }
  function pool(rarity, opts) {
    const xmas = opts && opts.xmas != null ? opts.xmas : isChristmasWindow();
    return ITEMS.filter((i) => i.rarity === rarity && !i.default && (!i.limited || (i.limited === 'xmas' && xmas)));
  }
  // Rolls one item. Prefers items you don't own yet within the rolled rarity.
  function roll(owned, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const ownedSet = owned instanceof Set ? owned : new Set(owned || []);
    const rarity = rollRarity(rng, opts.golden);
    const p = pool(rarity, opts);
    const fresh = p.filter((i) => !ownedSet.has(i.id));
    const from = fresh.length ? fresh : p;
    const item = from[Math.floor(rng() * from.length)];
    return { item, duplicate: !fresh.length };
  }

  const api = { RARITIES, RARITY_BY_ID, CATEGORIES, ITEMS, BY_ID, defaults, roll, rollRarity, chances, pool, isChristmasWindow, GOLDEN_BOOST };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SnowItems = api;
})(typeof window !== 'undefined' ? window : this);
