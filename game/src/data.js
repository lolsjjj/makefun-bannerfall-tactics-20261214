// Bannerfall data: 8 campaign maps, 12 unit kinds, 20 skills, 10 terrains.
// Everything the title promises is implemented from these tables.

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, atk: 0, col: '#7fa653', col2: '#74984a', glyph: '' },
  'r': { name: 'Old Road', cost: 1, def: 0, atk: 0, col: '#c2a878', col2: '#b59c6c', glyph: '', road: true },
  'f': { name: 'Pine Forest', cost: 2, def: 2, atk: 0, col: '#4c7a45', col2: '#436e3d', glyph: '♣' },
  'h': { name: 'High Hill', cost: 2, def: 1, atk: 2, col: '#a98f5f', col2: '#9c8155', glyph: '▲' },
  'w': { name: 'Deep River', cost: 99, def: 0, atk: 0, col: '#3f7fae', col2: '#38739e', glyph: '≈' },
  'b': { name: 'Stone Bridge', cost: 1, def: 1, atk: 0, col: '#9a9186', col2: '#8d8478', glyph: '═' },
  'm': { name: 'Crag', cost: 99, def: 0, atk: 0, col: '#6e6a72', col2: '#605c66', glyph: '⛰' },
  'F': { name: 'Banner Fort', cost: 1, def: 3, atk: 0, col: '#b8a888', col2: '#ab9c7c', glyph: '⚑', heal: 4 },
  's': { name: 'Mire', cost: 3, def: -1, atk: 0, col: '#6d7a4e', col2: '#626e45', glyph: '∴', poison: 2 },
  'l': { name: 'Ember Crack', cost: 2, def: 0, atk: 1, col: '#8a4a34', col2: '#7c4230', glyph: '♨', burn: 3 },
};
export const TERRAIN_COUNT = Object.keys(TERRAIN).length; // 10

// 20 skills. kind: dmg | aoe | heal | buff | debuff | drain | shield
export const SKILLS = {
  cleave:   { name: 'Banner Cleave', icon: '⚔', kind: 'aoe',   range: 1, power: 7,  cd: 3, desc: 'Strike every adjacent foe.' },
  volley:   { name: 'Arrow Volley',  icon: '➶', kind: 'aoe',   range: 3, power: 6,  cd: 3, desc: 'Rain arrows on a 3×3 patch.' },
  fireball: { name: 'Ember Orb',     icon: '✹', kind: 'aoe',   range: 3, power: 9,  cd: 3, desc: 'Explosive 3×3 fire.' },
  mend:     { name: 'Mend Wounds',   icon: '✚', kind: 'heal',  range: 2, power: 12, cd: 2, desc: 'Heal an ally for 12.' },
  backstab: { name: 'Shadow Cut',    icon: '†', kind: 'dmg',   range: 1, power: 11, cd: 2, desc: 'One brutal close strike.' },
  aegis:    { name: 'Aegis Oath',    icon: '⛨', kind: 'shield',range: 2, power: 10, cd: 3, desc: 'Grant an ally a 10-HP shield.' },
  hex:      { name: 'Wither Hex',    icon: '☠', kind: 'debuff',range: 3, power: 3,  cd: 3, desc: 'Poison + weaken a foe.' },
  roots:    { name: 'Root Snare',    icon: '❦', kind: 'debuff',range: 3, power: 4,  cd: 3, desc: 'Roots: damage and stun.' },
  charge:   { name: 'Lance Charge',  icon: '♞', kind: 'dmg',   range: 2, power: 10, cd: 2, desc: 'A charging lance thrust.' },
  bomb:     { name: 'Flask Bomb',    icon: '⚗', kind: 'aoe',   range: 2, power: 7,  cd: 3, desc: 'Alchemist fire, 3×3.' },
  anthem:   { name: 'War Anthem',    icon: '♪', kind: 'buff',  range: 2, power: 3,  cd: 3, desc: '+3 ATK to allies nearby.' },
  bulwark:  { name: 'Bulwark',       icon: '♜', kind: 'shield',range: 0, power: 12, cd: 3, desc: 'Self shield of 12.' },
  snipe:    { name: 'Long Snipe',    icon: '◎', kind: 'dmg',   range: 4, power: 9,  cd: 3, desc: 'A shot from four tiles.' },
  frost:    { name: 'Frost Nova',    icon: '❄', kind: 'aoe',   range: 2, power: 6,  cd: 3, desc: 'Freezing burst, may stun.' },
  smite:    { name: 'Dawn Smite',    icon: '☀', kind: 'dmg',   range: 2, power: 10, cd: 2, desc: 'Holy light, range 2.' },
  drain:    { name: 'Soul Drain',    icon: '☾', kind: 'drain', range: 2, power: 8,  cd: 2, desc: 'Damage that heals you.' },
  regrow:   { name: 'Regrowth',      icon: '✿', kind: 'heal',  range: 2, power: 9,  cd: 2, desc: 'Heal an ally for 9.' },
  tonic:    { name: 'Field Tonic',   icon: '⚕', kind: 'heal',  range: 1, power: 10, cd: 2, desc: 'Heal an adjacent ally.' },
  dirge:    { name: 'Dread Dirge',   icon: '♩', kind: 'debuff',range: 3, power: 2,  cd: 3, desc: 'Fear: -2 ATK, poison.' },
  quake:    { name: 'Stone Quake',   icon: '⬢', kind: 'aoe',   range: 1, power: 8,  cd: 4, desc: 'Slam the ground around you.' },
};
export const SKILL_COUNT = Object.keys(SKILLS).length; // 20

// 12 unit kinds. shape drives the code-drawn sprite; col is the cloak colour.
export const CLASSES = {
  knight:    { name: 'Knight',    icon: '♞', hp: 34, atk: 10, def: 4, move: 4, range: 1, spd: 5, col: '#3b6ea5', shape: 'helm',  skills: ['cleave', 'bulwark'] },
  archer:    { name: 'Archer',    icon: '➶', hp: 22, atk: 9,  def: 1, move: 4, range: 3, spd: 7, col: '#4e8a4a', shape: 'hood',  skills: ['volley', 'snipe'] },
  mage:      { name: 'Ember Mage',icon: '✹', hp: 20, atk: 11, def: 0, move: 3, range: 3, spd: 6, col: '#b5502e', shape: 'hat',   skills: ['fireball', 'frost'] },
  cleric:    { name: 'Cleric',    icon: '✚', hp: 24, atk: 6,  def: 2, move: 4, range: 2, spd: 6, col: '#d8cfae', shape: 'hood',  skills: ['mend', 'smite'] },
  rogue:     { name: 'Rogue',     icon: '†', hp: 23, atk: 10, def: 1, move: 6, range: 1, spd: 10,col: '#4a3f5e', shape: 'hood',  skills: ['backstab', 'dirge'] },
  paladin:   { name: 'Paladin',   icon: '☀', hp: 32, atk: 9,  def: 4, move: 4, range: 1, spd: 5, col: '#c9a227', shape: 'helm',  skills: ['aegis', 'smite'] },
  warlock:   { name: 'Warlock',   icon: '☠', hp: 21, atk: 11, def: 1, move: 3, range: 3, spd: 6, col: '#6e2e5e', shape: 'hat',   skills: ['hex', 'drain'] },
  druid:     { name: 'Druid',     icon: '❦', hp: 25, atk: 8,  def: 2, move: 4, range: 2, spd: 6, col: '#5e7a35', shape: 'antler',skills: ['roots', 'regrow'] },
  lancer:    { name: 'Lancer',    icon: '♜', hp: 28, atk: 10, def: 3, move: 6, range: 1, spd: 8, col: '#7a4a8a', shape: 'helm',  skills: ['charge', 'cleave'] },
  alchemist: { name: 'Alchemist', icon: '⚗', hp: 22, atk: 8,  def: 1, move: 4, range: 2, spd: 7, col: '#2e7a7a', shape: 'hat',   skills: ['bomb', 'tonic'] },
  bard:      { name: 'Bard',      icon: '♪', hp: 23, atk: 7,  def: 1, move: 5, range: 2, spd: 9, col: '#a53b6e', shape: 'hood',  skills: ['anthem', 'dirge'] },
  warden:    { name: 'Warden',    icon: '⬢', hp: 38, atk: 8,  def: 5, move: 3, range: 1, spd: 4, col: '#5e5348', shape: 'helm',  skills: ['quake', 'bulwark'] },
};
export const CLASS_COUNT = Object.keys(CLASSES).length; // 12

const NAMES_P = ['Aldric', 'Bryn', 'Cato', 'Dessa', 'Elowen', 'Fenwick', 'Garrick', 'Hazel'];
const NAMES_E = ['Morvain', 'Skarr', 'Vex', 'Ulgor', 'Nyssa', 'Thrag', 'Ilsa', 'Korvath', 'Runa', 'Zev'];

// 8 campaign maps, 14×10. P = player spawn order, E = enemy spawn order.
export const MAPS = [
  { name: '1 · The Broken Ford', goal: 'Defeat the raiders at the ford.',
    grid: ['....ff....hh..','..f.....w...h.','....r...w..f..','.f..r...w.....','....rrbbw..f..','..f...r.w.....','....r...w..h..','.h..r.f.w.....','....r...w..f..','..f.....w...h.'],
    player: ['knight','archer','cleric','rogue'], enemy: ['lancer','archer','rogue','warden'] },
  { name: '2 · Pinewood Ambush', goal: 'Forests give +2 DEF — use them.',
    grid: ['ff..f....f..ff','f....ff.....f.','..f......ff...','....r.r.......','f..f.r.r..f..f','....r.r.......','..f......ff...','f....ff.....f.','ff..f....f..ff','...f......f...'],
    player: ['knight','archer','mage','druid','rogue'], enemy: ['rogue','archer','rogue','mage','lancer'] },
  { name: '3 · Bannerfall Keep', goal: 'Take the fort. It heals who holds it.',
    grid: ['....hh....hh..','..h......h....','....f..f......','..f..FFF...f..','.h...FFF....h.','.....FFF..f...','..f.......f...','.h...r.r....h.','....f.r.r.f...','......r.r.....'],
    player: ['paladin','knight','archer','mage','cleric'], enemy: ['warden','knight','archer','warlock','lancer','cleric'] },
  { name: '4 · The Mire Road', goal: 'Mire poisons. Cross fast or go around.',
    grid: ['....ssss......','..f.ssss..f...','....ss..ss....','..r....ss..r..','..r.ff.....r..','..r.ff..hh.r..','..r.....hh.r..','....ss..ss....','..f.ssss..f...','....ssss......'],
    player: ['lancer','archer','alchemist','cleric','bard'], enemy: ['warlock','druid','archer','rogue','warden'] },
  { name: '5 · Ember Crack', goal: 'Lava bites for 3. Hills give +2 ATK.',
    grid: ['..h....ll...h.','....f..ll..f..','.h.....ll.....','....f..l...f..','..hh...ll..hh.','.......l......','..f....ll..f..','....h..ll.....','.f.....ll..f..','..h....ll...h.'],
    player: ['mage','knight','archer','paladin','rogue','cleric'], enemy: ['mage','warlock','lancer','archer','warden','rogue'] },
  { name: '6 · Two Bridges', goal: 'Hold both bridges or be flanked.',
    grid: ['....f.ww.f....','..f...ww...f..','..h...ww...h..','......bb......','..f...ww...f..','......ww......','..f...bb...f..','..h...ww...h..','..f...ww...f..','....f.ww.f....'],
    player: ['knight','warden','archer','mage','cleric','lancer'], enemy: ['lancer','rogue','archer','mage','knight','warlock'] },
  { name: '7 · The Hollow Court', goal: 'A ruined court. Every tile is contested.',
    grid: ['F...f....f...F','...mm....mm...','..m......m..f.','f....hh......f','....hFFh......','....hFFh...f..','f....hh.......','..m......m..f.','...mm....mm...','F...f....f...F'],
    player: ['paladin','bard','mage','archer','druid','rogue'], enemy: ['warlock','paladin','mage','archer','rogue','cleric','warden'] },
  { name: '8 · Bannerfall', goal: 'The last banner. Win the war.',
    grid: ['..f..hhhh..f..','.h...hFFh...h.','....fFFFFf....','..f...FF...f..','.l....rr....l.','.l..f.rr.f..l.','....f.rr.f....','..s...rr...s..','.s..f.rr.f..s.','....f.rr.f....'],
    player: ['knight','paladin','archer','mage','cleric','rogue','lancer','bard'],
    enemy: ['warden','warlock','mage','archer','lancer','rogue','paladin','alchemist'] },
];
export const MAP_COUNT = MAPS.length; // 8
export { NAMES_P, NAMES_E };
