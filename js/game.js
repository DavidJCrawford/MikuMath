// Gamification: XP, ranks, daily goal, streak, quests, collectibles.
import * as store from './store.js';
import { SKILLS, UNITS } from './skills.js';
import { pick } from './util.js';

export const RANK_XP = (r) => 60 + r * 40; // XP needed to go from rank r to r+1

export function rankInfo(xp) {
  let rank = 1, need = RANK_XP(1), rest = xp;
  while (rest >= need) { rest -= need; rank++; need = RANK_XP(rank); }
  return { rank, into: rest, need };
}

// ---------- Collectibles ----------
// Original stickers on a music/stage theme. Rarity sets drop odds and shop price.
export const STICKERS = [
  { id: 'note', e: '🎵', name: 'Music Note', rarity: 'common' },
  { id: 'notes', e: '🎶', name: 'Melody', rarity: 'common' },
  { id: 'mic', e: '🎤', name: 'Microphone', rarity: 'common' },
  { id: 'headphones', e: '🎧', name: 'Headphones', rarity: 'common' },
  { id: 'leek', e: '🥬', name: 'Spring Onion', rarity: 'common' },
  { id: 'heart', e: '🩵', name: 'Teal Heart', rarity: 'common' },
  { id: 'star', e: '⭐', name: 'Star', rarity: 'common' },
  { id: 'sparkle', e: '✨', name: 'Sparkles', rarity: 'common' },
  { id: 'ribbon', e: '🎀', name: 'Hair Ribbon', rarity: 'common' },
  { id: 'cherry', e: '🌸', name: 'Cherry Blossom', rarity: 'common' },
  { id: 'piano', e: '🎹', name: 'Keyboard', rarity: 'rare' },
  { id: 'guitar', e: '🎸', name: 'Guitar', rarity: 'rare' },
  { id: 'drum', e: '🥁', name: 'Drum', rarity: 'rare' },
  { id: 'violin', e: '🎻', name: 'Violin', rarity: 'rare' },
  { id: 'disc', e: '💿', name: 'Debut Disc', rarity: 'rare' },
  { id: 'ticket', e: '🎟️', name: 'Concert Ticket', rarity: 'rare' },
  { id: 'glowstick', e: '🪄', name: 'Glow Stick', rarity: 'rare' },
  { id: 'moon', e: '🌙', name: 'Night Show', rarity: 'rare' },
  { id: 'robot', e: '🤖', name: 'Synth Bot', rarity: 'rare' },
  { id: 'crystal', e: '🔮', name: 'Crystal Voice', rarity: 'epic' },
  { id: 'rainbow', e: '🌈', name: 'Rainbow Stage', rarity: 'epic' },
  { id: 'comet', e: '☄️', name: 'Comet', rarity: 'epic' },
  { id: 'galaxy', e: '🌌', name: 'Galaxy Tour', rarity: 'epic' },
  { id: 'trophy', e: '🏆', name: 'Top of the Charts', rarity: 'epic' },
  { id: 'crown', e: '👑', name: 'Diva Crown', rarity: 'legendary' },
  { id: 'gem', e: '💎', name: 'Diamond Record', rarity: 'legendary' },
  { id: 'fireworks', e: '🎆', name: 'Grand Finale', rarity: 'legendary' },
  { id: 'kiwi', e: '🥝', name: 'Kiwifruit', rarity: 'common' },
  { id: 'fern', e: '🌿', name: 'Silver Fern', rarity: 'common' },
  { id: 'rainbowheart', e: '💖', name: 'Sparkle Heart', rarity: 'common' },
  { id: 'bubble', e: '🫧', name: 'Bubbles', rarity: 'common' },
  { id: 'butterfly', e: '🦋', name: 'Butterfly', rarity: 'common' },
  { id: 'clover', e: '🍀', name: 'Lucky Clover', rarity: 'common' },
  { id: 'cat', e: '🐱', name: 'Studio Cat', rarity: 'common' },
  { id: 'dice', e: '🎲', name: 'Probability Dice', rarity: 'common' },
  { id: 'ruler', e: '📐', name: 'Set Square', rarity: 'common' },
  { id: 'abacus', e: '🧮', name: 'Abacus', rarity: 'rare' },
  { id: 'trumpet', e: '🎺', name: 'Trumpet', rarity: 'rare' },
  { id: 'sax', e: '🎷', name: 'Saxophone', rarity: 'rare' },
  { id: 'radio', e: '📻', name: 'Retro Radio', rarity: 'rare' },
  { id: 'gamepad', e: '🎮', name: 'Chiptune Controller', rarity: 'rare' },
  { id: 'telescope', e: '🔭', name: 'Telescope', rarity: 'rare' },
  { id: 'penguin', e: '🐧', name: 'Little Blue Penguin', rarity: 'rare' },
  { id: 'unicorn', e: '🦄', name: 'Unicorn', rarity: 'epic' },
  { id: 'planet', e: '🪐', name: 'Ringed Planet', rarity: 'epic' },
  { id: 'dolphin', e: '🐬', name: 'Dolphin Leap', rarity: 'epic' },
  { id: 'aurora', e: '🌠', name: 'Shooting Star', rarity: 'epic' },
  { id: 'phoenix', e: '🐦‍🔥', name: 'Phoenix', rarity: 'legendary' },
];
export const PRICE = { common: 40, rare: 90, epic: 180, legendary: 400 };
export const RARITY_COLOUR = { common: '#86cecb', rare: '#6aa6ff', epic: '#c77dff', legendary: '#ffbf3c' };

export const THEMES = [
  { id: 'teal', name: 'Classic Teal', price: 0, accent: '#39c5bb', accent2: '#e12885' },
  { id: 'sakura', name: 'Sakura', price: 150, accent: '#ff7eb6', accent2: '#39c5bb' },
  { id: 'midnight', name: 'Midnight Live', price: 250, accent: '#7b8cff', accent2: '#39c5bb' },
  { id: 'citrus', name: 'Citrus Pop', price: 250, accent: '#ffb627', accent2: '#e12885' },
  { id: 'snow', name: 'Snow Miku', price: 400, accent: '#8fd3ff', accent2: '#b38bff' },
  { id: 'ocean', name: 'Ocean Breeze', price: 200, accent: '#2fa4d9', accent2: '#ff8f6b' },
  { id: 'lavender', name: 'Lavender Dream', price: 200, accent: '#a78bfa', accent2: '#f472b6' },
  { id: 'mint', name: 'Mint Choc Chip', price: 300, accent: '#3ccf9f', accent2: '#8d5b3c' },
  { id: 'sunset', name: 'Sunset Stage', price: 350, accent: '#ff7a59', accent2: '#8b5cf6' },
  { id: 'cherry', name: 'Cherry Pop', price: 450, accent: '#f43f5e', accent2: '#14b8a6' },
];

export function rollSticker(bonus = 0) {
  const p = store.get();
  const roll = Math.random() - bonus;
  const rarity = roll < 0.03 ? 'legendary' : roll < 0.12 ? 'epic' : roll < 0.4 ? 'rare' : 'common';
  const pool = STICKERS.filter((s) => s.rarity === rarity && !p.collection.includes(s.id));
  const any = STICKERS.filter((s) => !p.collection.includes(s.id));
  const s = pool.length ? pick(pool) : any.length ? pick(any) : null;
  if (s) p.collection.push(s.id);
  return s; // null when she has everything
}

// ---------- Streak + daily goal ----------
function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 86400000);
}

// Call on app open: applies a streak freeze or breaks the streak if days were missed.
export function checkStreak() {
  const p = store.get();
  const s = p.streak;
  if (!s.last) return;
  const gap = daysBetween(s.last, store.today());
  if (gap <= 1) return;
  if (gap === 2 && s.freezes > 0) {
    const y = new Date();
    y.setDate(y.getDate() - 1); // calendar arithmetic, so a daylight-saving change can't skip a day
    s.freezes--; s.last = store.today(y);
  }
  else s.count = 0;
  store.save();
}

// Pay the daily-goal reward and extend the streak, once per day, as soon as today's XP reaches the goal.
// Returns true the moment it happens. Runs after XP is added and after the goal setting changes, so
// lowering the goal mid-day still counts and raising it again can't pay the reward twice.
export function settleGoal() {
  const p = store.get();
  const d = store.dayRecord();
  if (d.goalPaid || d.xp < p.dailyGoal) return false;
  d.goalPaid = true;
  p.notes += 20;
  const t = store.today();
  if (p.streak.last !== t) {
    const gap = p.streak.last ? daysBetween(p.streak.last, t) : 99;
    p.streak.count = gap === 1 ? p.streak.count + 1 : 1;
    p.streak.last = t;
    p.streak.best = Math.max(p.streak.best, p.streak.count);
    if (p.streak.count % 7 === 0) p.streak.freezes = Math.min(p.streak.freezes + 1, 3);
  }
  store.save();
  return true;
}

export function setGoal(xp) {
  store.get().dailyGoal = xp;
  store.save();
  return settleGoal();
}

export function addXP(amount) {
  checkStreak(); // the app may have stayed open since a missed day
  const p = store.get();
  const before = rankInfo(p.xp).rank;
  p.xp += amount;
  store.dayRecord().xp += amount;
  store.save();
  const goalJustMet = settleGoal();
  return { rankUp: rankInfo(p.xp).rank > before, goalJustMet };
}

// ---------- Daily quests ----------
// The same three every day, in this order. They can be done in any order.
const DAILY = [
  { kind: 'warmup', text: 'Do a Fact warm-up', target: 1 },
  { kind: 'lessons', text: 'Finish 2 lessons', target: 2 },
  { kind: 'review', text: 'Finish a Review lesson', target: 1 },
];
const QUESTS_V = 2;

export function quests() {
  const p = store.get();
  const t = store.today();
  if (p.quests.date !== t || p.quests.v !== QUESTS_V) {
    // Keep today's progress when an older random list is swapped for the fixed one.
    const old = p.quests.date === t ? p.quests.list : [];
    const list = DAILY.map((q) => {
      const was = old.find((o) => o.kind === q.kind);
      const progress = Math.min(q.target, was?.progress || 0);
      return { ...q, progress, done: !!was?.done && progress >= q.target, reward: 15 };
    });
    p.quests = { date: t, v: QUESTS_V, list, chestClaimed: false };
    store.save();
  }
  return p.quests;
}

// Returns quests completed by this event.
export function questEvent(kind, amount = 1) {
  const q = quests();
  const p = store.get();
  const done = [];
  for (const item of q.list) {
    if (item.kind !== kind || item.done) continue;
    item.progress = Math.min(item.target, item.progress + amount);
    if (item.progress >= item.target) { item.done = true; p.notes += item.reward; done.push(item); }
  }
  store.save();
  return done;
}

// ---------- Unlock rules shared by characters and songs ----------
// { free } | { price } | { stars } | { streak } | { rank } | { lessons } | { mastered }
export function stats() {
  const p = store.get();
  const stars = Object.values(p.skills).reduce((a, sk) => a + (sk.level || 0), 0);
  const mastered = UNITS.some((u) => SKILLS.filter((s) => s.unit === u.id).every((s) => (p.skills[s.id]?.level || 0) >= 2)); // ★★ on every skill in a level (placement alone can't do it)
  return { stars, streak: p.streak.best, rank: rankInfo(p.xp).rank, lessons: p.lessons, mastered };
}

export function owned(kind, id) {
  return store.get().collection.includes(`${kind}:${id}`);
}

// Returns { ok, label, progress 0..1, buy } describing whether an item can be taken.
export function unlockState(item, st = stats()) {
  const u = item.unlock || {};
  if (u.free) return { ok: true, label: 'Free', progress: 1 };
  if (u.price) return { ok: false, buy: u.price, label: `🎵 ${u.price}`, progress: Math.min(1, store.get().notes / u.price) };
  const [key, need, text] = u.stars ? ['stars', u.stars, `Earn ${u.stars} ⭐`] : u.streak ? ['streak', u.streak, `${u.streak}-day streak`] : u.rank ? ['rank', u.rank, `Reach rank ${u.rank}`] : u.lessons ? ['lessons', u.lessons, `Finish ${u.lessons} lessons`] : ['mastered', 1, '★★ on every skill in a level'];
  const have = key === 'mastered' ? (st.mastered ? 1 : 0) : st[key];
  return { ok: have >= need, label: text, progress: Math.min(1, have / need), have, need };
}

// Grant any milestone rewards that have just been earned. Returns the new items.
export function claimMilestones(lists) {
  const p = store.get();
  const st = stats();
  const fresh = [];
  for (const [kind, items] of lists) {
    for (const it of items) {
      if (it.unlock.free || it.unlock.price || owned(kind, it.id)) continue;
      if (unlockState(it, st).ok) { p.collection.push(`${kind}:${it.id}`); fresh.push({ kind, item: it }); }
    }
  }
  if (fresh.length) store.save();
  return fresh;
}
