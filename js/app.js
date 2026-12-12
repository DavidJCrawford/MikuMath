// MikuMath — app shell, screens and lesson runner.
import * as store from './store.js';
import * as game from './game.js';
import * as learn from './learn.js';
import { sfx, unlock, setEnabled } from './sound.js';
import { SKILLS, UNITS, skillById } from './skills.js';
import { genFact, recordFact, factScore } from './facts.js';
import { parseAnswer, near, pick, fmt } from './util.js';
import * as songs from './songs.js';
import { CHARACTERS, characterImg } from './characters.js';
import { playArcade } from './arcade.js';
import { playCruiser } from './cruiser.js';
import * as device from './device.js';

const $app = document.getElementById('app');
let tab = 'learn';
let lesson = null;   // active lesson state
let parentUnlocked = false;

const PRAISE = ['Amazing!', 'Nailed it!', 'Perfect pitch!', 'Encore!', 'Brilliant!', 'Yes! Spot on!', 'Ka pai!', 'Sweet as!', 'Superstar!'];
const ENCOURAGE = ['Not quite. You’ve got this!', 'Close! Have a look at why.', 'Nearly. Mistakes help us learn.', 'Not this time. Check the working.'];
const CHEER = [
  'Ready to make some maths music?',
  'Let’s hit some high notes today!',
  'Every question makes your brain stronger!',
  'Small steps every day. That’s the secret!',
  'Mistakes are just practice notes!',
];

// ---------- helpers ----------
const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function applyTheme() {
  const p = store.get();
  const t = game.THEMES.find((x) => x.id === p?.equipped?.theme) || game.THEMES[0];
  document.documentElement.style.setProperty('--accent', t.accent);
  document.documentElement.style.setProperty('--accent2', t.accent2);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.accent);
}
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}
function confetti(n = 40) {
  const box = document.createElement('div');
  box.className = 'confetti';
  const bits = ['🎵', '🎶', '✨', '💙', '⭐', '🩵', '🌸'];
  for (let i = 0; i < n; i++) {
    const it = document.createElement('i');
    it.textContent = pick(bits);
    it.style.left = Math.random() * 100 + 'vw';
    it.style.animationDuration = 1.6 + Math.random() * 1.8 + 's';
    it.style.animationDelay = Math.random() * 0.6 + 's';
    box.appendChild(it);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4200);
}
function modal(html, onMount) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal">${html}</div>`;
  document.body.appendChild(back);
  const close = () => back.remove();
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  onMount?.(back, close);
  return close;
}

// ---------- top + tab bar ----------
function topbar() {
  const p = store.get();
  const rk = game.rankInfo(p.xp);
  const streakOn = p.streak.last === store.today();
  return `<div class="topbar">
    <div class="brand"><img class="logo" src="${CHARACTERS[0].face}" alt=""><span><b>Miku</b>Math</span></div>
    <div class="grow"></div>
    <span class="pill streak ${streakOn ? 'on' : ''}" title="Day streak">🔥 ${p.streak.count}</span>
    <span class="pill notes" title="Music notes">🎵 ${p.notes}</span>
    <span class="pill" title="Rank">⭐ Rank ${rk.rank}</span>
  </div>`;
}
function tabbar() {
  const t = (id, ic, label) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}"><span class="ic">${ic}</span>${label}</button>`;
  return `<nav class="tabbar">${t('learn', '🎤', 'Learn')}${t('practice', '🎧', 'Practise')}${t('collection', '🎀', 'Rewards')}${t('profile', '🩵', 'Me')}</nav>`;
}

function render() {
  if (lesson) return renderLesson();
  const p = store.get();
  if (!p) return renderWelcome();
  applyTheme();
  document.body.dataset.day = store.today();
  const body = { learn: renderLearn, practice: renderPractice, collection: renderCollection, profile: renderProfile, parent: renderParent }[tab]();
  $app.innerHTML = `<main class="screen">${topbar()}${body}</main>${tabbar()}`;
  $app.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { sfx.tap(); tab = b.dataset.tab; parentUnlocked = false; render(); window.scrollTo(0, 0); });
  bind();
}

// Generic data-act click binding for the current screen.
const ACTIONS = {};
function bind() {
  $app.querySelectorAll('[data-act]').forEach((el) => {
    el.onclick = (e) => { unlock(); const fn = ACTIONS[el.dataset.act]; if (fn) fn(el.dataset.arg, e, el); };
  });
}

// ---------- Welcome / onboarding ----------
let onboardGoal = 50;
function renderWelcome() {
  applyTheme();
  $app.innerHTML = `<main class="screen full" style="max-width:640px">
    <div class="center stack" style="margin-top:4vh">
      ${characterImg(CHARACTERS[0], 'result-miku')}
      <h1>Kia ora! Welcome to <span style="color:var(--accent)">Miku</span>Math</h1>
      <p class="muted" style="font-size:20px">Practise maths one level at a time, all the way to high school.<br>Earn music notes, keep a streak and collect stickers.</p>
      ${device.isStandalone() && device.isIOS() ? '<div class="card safety moving"><span class="pf-icon">📲</span><div class="grow"><h3>Moving from Safari?</h3><div class="muted small">Bring your progress with you: choose the MikuMath backup you saved.</div></div><button class="btn sm pink" id="restore2">Restore</button></div>' : ''}
      <div class="card stack" style="text-align:left">
        <h3>What should I call you?</h3>
        <input id="nm" class="field" maxlength="20" placeholder="Your name" autocomplete="off">
        <h3>Daily goal</h3>
        <div class="seg" id="goal">
          ${[[30, 'Chill · 30 XP'], [50, 'Regular · 50 XP'], [80, 'Serious · 80 XP'], [120, 'Intense · 120 XP']].map(([v, l]) => `<button data-v="${v}" class="${v === onboardGoal ? 'on' : ''}">${l}</button>`).join('')}
        </div>
        <p class="muted small">About 10 XP per correct answer. 50 XP is about 10 minutes a day.</p>
      </div>
      <button class="btn wide" id="go">Let’s go! 🎵</button>
      <button class="btn ghost wide" id="restore">I have a backup file</button>
      <input type="file" id="file" accept="application/json,.json" class="hidden">
    </div>
    ${credit()}
  </main>`;
  const nm = document.getElementById('nm');
  document.querySelectorAll('#goal button').forEach((b) => b.onclick = () => { onboardGoal = +b.dataset.v; document.querySelectorAll('#goal button').forEach((x) => x.classList.toggle('on', x === b)); });
  document.getElementById('go').onclick = () => {
    unlock();
    const name = nm.value.trim();
    if (!name) { nm.focus(); toast('Type your name first'); return; }
    const p = store.create(name);
    p.dailyGoal = onboardGoal;
    store.save();
    afterLoad(p);
    sfx.complete();
    askPlacement(true);
  };
  document.getElementById('restore').onclick = () => document.getElementById('file').click();
  const r2 = document.getElementById('restore2');
  if (r2) r2.onclick = () => document.getElementById('file').click();
  document.getElementById('file').onchange = (e) => restoreFrom(e.target.files[0]);
}

function restoreFrom(file) {
  if (!file) return;
  store.importBackup(file).then((p) => { afterLoad(p); toast('Backup restored!'); sfx.unlock(); tab = 'learn'; render(); })
    .catch((err) => toast(err.message || 'Could not read that file'));
}

function askPlacement(first) {
  modal(`<div class="center stack">
    <div style="font-size:60px">🎼</div>
    <h2>${first ? 'Quick sound check?' : 'Placement check'}</h2>
    <p class="muted">It starts with Level 0 questions and moves up a level each time you do well, all the way to High School Ready. It stops when the questions get too tricky, so don’t worry about the hard ones. It takes 6 to 30 questions.</p>
    <button class="btn wide" data-m="go">Start the check</button>
    <button class="btn ghost wide" data-m="skip">${first ? 'Skip, start from the beginning' : 'Not now'}</button>
  </div>`, (el, close) => {
    el.querySelector('[data-m=go]').onclick = () => { close(); startLesson('placement'); };
    el.querySelector('[data-m=skip]').onclick = () => { close(); if (first) { store.get().placementDone = true; store.save(); } render(); };
  });
  render();
}

// ---------- Learn (home) ----------
function renderLearn() {
  const p = store.get();
  const q = game.quests();
  const d = store.dayRecord();
  const pct = Math.min(100, Math.round((d.xp / p.dailyGoal) * 100));
  const next = learn.nextSkill();
  const met = d.xp >= p.dailyGoal;
  const msg = met ? `Daily goal done! You’re on a ${p.streak.count}\u2011day streak 🔥` : pick(CHEER);
  const ns = skillById(next);

  const nextUnit = skillById(next).unit;
  if (!openUnits) openUnits = new Set([nextUnit]);
  const units = UNITS.map((u, ui) => {
    const prog = learn.unitProgress(u.id);
    const list = SKILLS.filter((s) => s.unit === u.id);
    const weak = list.filter((s) => learn.isWeak(s.id)).length;
    const open = openUnits.has(u.id);
    const strands = [...new Set(list.map((s) => s.strand))];
    const sub = [`${prog.done} of ${prog.total} skills started`, weak ? `${weak} need practice` : '', u.id === nextUnit ? 'Up next is here' : ''].filter(Boolean).join(' · ');
    return `<section class="unit u${ui + 1} ${open ? 'open' : ''}">
      <button class="unit-head" data-act="unit" data-arg="${u.id}" aria-expanded="${open}">
        <span class="unit-title"><h2>${h(u.title)}</h2><span class="unit-sub">${sub}</span></span>
        <span class="uprog">⭐ ${prog.stars}/${prog.max}</span>
        <span class="unit-chev" aria-hidden="true">⌄</span>
        <span class="unit-bar"><i style="width:${(prog.stars / prog.max) * 100}%"></i></span>
      </button>
      ${open ? `<div class="unit-body">
        ${strands.map((st) => `<div class="strand">${h(st)}</div><div class="nodes">${list.filter((s) => s.strand === st).map((s) => node(s, next)).join('')}</div>`).join('')}
        <button class="btn ghost unit-mix" data-act="mixed" data-arg="${u.id}">🎲 Mixed challenge: ${h(u.title)}</button>
      </div>` : ''}
    </section>`;
  }).join('');

  return `<div class="hero">
    <div class="card greet">
      <div class="greet-top">${companion('greet-face')}
        <div class="greet-text"><h2>Hi ${h(p.name)}!</h2><div class="bubble">${h(msg)}</div></div>
      </div>
      <button class="upnext" data-act="skill" data-arg="${next}">
        <span class="upnext-icon">${ns.icon}</span>
        <span class="upnext-text"><span class="eyebrow">Up next</span><b>${h(ns.title)}</b></span>
        <span class="upnext-go"><span class="go-word">Continue </span>▶</span>
      </button>
    </div>
    <div class="card today">
      <h2>Today</h2>
      <div class="today-body">
        <div class="goal ${met ? 'met' : ''}">
          <div class="ring" style="--p:${pct}"><span><b>${d.xp}</b><small>of ${p.dailyGoal} XP</small></span></div>
          <div class="goal-cap">${met ? '✓ Goal met' : 'Daily goal'}</div>
        </div>
        <div class="quests">${q.list.map((it) => `<div class="quest ${it.done ? 'done' : ''}">
          <span class="quest-icon">${it.done ? '✅' : '🎯'}</span>
          <span class="quest-main"><span class="quest-title">${h(it.text)}</span><span class="quest-line"><span class="bar ${it.done ? '' : 'gold'}"><i style="width:${Math.min(100, (it.progress / it.target) * 100)}%"></i></span><span class="quest-reward">+${it.reward} 🎵</span></span></span>
          <span class="quest-act">${QUEST_GO[it.kind] && !it.done ? `<button class="btn sm quest-go" data-act="${it.kind}" aria-label="${h(it.text)}">Go</button>` : ''}</span>
        </div>`).join('')}</div>
      </div>
    </div>
  </div>
  ${met && p.cruiser.day !== store.today() ? `<button class="cruise-strip" data-act="cruise"><span class="cs-ic">🛸</span><span class="grow"><b>Star Cruiser unlocked!</b><small>You met your daily goal. Fly through the moon caves, one flight a day.</small></span><span class="cs-go">Play ▶</span></button>` : ''}
  ${safetyBanner(p)}
  ${!p.placementDone ? `<div class="card pplace learn-place"><span class="pf-icon place">🎼</span><div class="grow"><h3>Take the placement check</h3><div class="muted small">Find your starting level and skip what you already know.</div></div><button class="btn pink sm" data-act="placement">Start</button></div>` : ''}
  <div class="psection"><h2>Your levels</h2><span class="muted small">Tap a level to open or close it</span></div>
  ${units}`;
}

function node(s, next) {
  const lvl = store.get().skills[s.id]?.level || 0;
  const weak = learn.isWeak(s.id);
  const status = weak ? '<span class="chip bad">Needs practice</span>'
    : lvl ? `<span class="stars">${'<b>★</b>'.repeat(lvl)}${'<i>★</i>'.repeat(3 - lvl)}</span>`
    : s.id === next ? '<span class="chip next">Up next</span>' : '<span class="chip none">New</span>';
  return `<button class="node l${lvl} ${s.id === next ? 'next' : ''}" data-act="skill" data-arg="${s.id}">
    <span class="disc">${s.icon}</span>
    <span class="node-text"><span class="t">${h(s.title)}</span>${status}</span>
  </button>`;
}

let openUnits = null; // levels expanded on the Learn screen; starts with the one holding the next skill
ACTIONS.unit = (id) => { sfx.tap(); openUnits.has(id) ? openUnits.delete(id) : openUnits.add(id); render(); };

ACTIONS.skill = (id) => { sfx.tap(); startLesson('skill', id); };
ACTIONS.mixed = (u) => { sfx.tap(); startLesson('mixed', u); };
ACTIONS.placement = () => askPlacement(false);
ACTIONS.review = () => {
  sfx.tap();
  if (!learn.buildReview()) return toast('Finish a lesson first, then review it here');
  startLesson('review');
};
ACTIONS.warmup = () => { sfx.tap(); startLesson('warmup'); };
const QUEST_GO = { warmup: true, lessons: true, review: true };
// "Finish 2 lessons" Go: open the level holding the Up next skill and scroll to its card.
ACTIONS.lessons = () => {
  sfx.tap();
  const next = learn.nextSkill();
  openUnits ||= new Set();
  openUnits.add(skillById(next).unit);
  render();
  const el = $app.querySelector('.node.next');
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('spot'); void el.offsetWidth; el.classList.add('spot');
};

// Star Cruiser: one flight a day, once the daily goal is met. onDone runs after the game closes.
function launchCruiser(onDone) {
  const p = store.get();
  p.cruiser.day = store.today();
  store.save();
  songs.stop();
  playCruiser({
    best: p.cruiser.best,
    onEnd: (score) => { p.cruiser.plays++; p.cruiser.best = Math.max(p.cruiser.best, score); store.save(); onDone?.(score); },
  });
}
ACTIONS.cruise = () => {
  const p = store.get();
  if (store.dayRecord().xp < p.dailyGoal || p.cruiser.day === store.today()) return render();
  sfx.tap();
  launchCruiser(() => render());
};

// ---------- Practice ----------
function renderPractice() {
  const p = store.get();
  const due = SKILLS.filter((s) => learn.isDue(s.id) || learn.isWeak(s.id));
  const started = SKILLS.some((s) => (p.skills[s.id]?.level || 0) > 0);
  const start = UNITS.find((u) => u.id === p.startUnit);
  const feature = (act, ic, cls, title, desc, meta, cta, quiet = false) => `<div class="card pfeature">
      <div class="pf-head"><span class="pf-icon ${cls}">${ic}</span><div><h3>${title}</h3><div class="pf-meta">${meta}</div></div></div>
      <p class="pf-desc">${desc}</p>
      <button class="btn wide ${quiet ? 'ghost' : ''}" data-act="${act}">${cta}</button>
    </div>`;
  return `<h1 class="page-title">Practise</h1>
  <div class="pfeatures">
    ${feature('warmup', '⚡', 'warm', 'Fact warm-up', 'Times-table and division facts, aimed at the ones you find hard.',
      `<span class="chip mid">10 facts</span><span class="chip blast">🚀 Star Blaster${p.arcade.best ? ` · best ${p.arcade.best}` : ''}</span>`, 'Start warm-up ▶')}
    ${feature('review', '🔁', 'rev', 'Review', due.length ? `Ready now: ${due.slice(0, 3).map((s) => h(s.title)).join(', ')}${due.length > 3 ? '…' : ''}.` : 'Questions from skills you’ve already learned, so they stick.',
      due.length ? `<span class="chip bad">${due.length} skill${due.length > 1 ? 's' : ''} due</span>` : `<span class="chip ${started ? 'good' : 'none'}">${started ? 'All caught up' : 'Nothing to review yet'}</span>`, 'Start review ▶', !due.length)}
  </div>

  <div class="psection"><h2>Mixed challenge</h2><span class="muted small">12 questions from across one level</span></div>
  <div class="plevels">${UNITS.map((u, i) => {
    const pr = learn.unitProgress(u.id);
    return `<button class="plevel u${i + 1}" data-act="mixed" data-arg="${u.id}">
      <span class="pl-dice">🎲</span>
      <span class="pl-title">${h(u.title)}</span>
      <span class="pl-sub">${pr.total} skills · ⭐ ${pr.stars}/${pr.max}</span>
      <span class="bar"><i style="width:${(pr.stars / pr.max) * 100}%"></i></span>
    </button>`;
  }).join('')}</div>

  <div class="card pplace">
    <span class="pf-icon place">🎼</span>
    <div class="grow"><h3>Placement check</h3><div class="muted small">${start ? `You started at ${h(start.title)}. Take it again to check where you’re at.` : 'Find your starting level, from Level 0 up to High School Ready.'}</div></div>
    <button class="btn ghost" data-act="placement">${start ? 'Retake' : 'Start'}</button>
  </div>`;
}

// ---------- Rewards: stickers, characters, songs, themes ----------
let rewardTab = 'stickers';
function renderCollection() {
  const tabs = [['stickers', '🎀', 'Stickers'], ['characters', '🧑‍🎤', 'Characters'], ['songs', '🎶', 'Songs'], ['themes', '🎨', 'Themes']];
  // Pick up anything earned outside a lesson (for example a streak that grew overnight).
  const fresh = game.claimMilestones([['char', CHARACTERS], ['song', songs.SONGS]]);
  if (fresh.length) setTimeout(() => { sfx.unlock(); toast(`New ${fresh[0].kind === 'char' ? 'character' : 'song'} unlocked: ${fresh[0].item.name}${fresh.length > 1 ? ` and ${fresh.length - 1} more` : ''}!`); }, 300);
  const body = { stickers: rewardStickers, characters: rewardCharacters, songs: rewardSongs, themes: rewardThemes }[rewardTab]();
  return `<h1 class="page-title">Rewards</h1>
  <div class="tabs" role="tablist">${tabs.map(([id, ic, label]) => `<button role="tab" aria-selected="${rewardTab === id}" class="${rewardTab === id ? 'on' : ''}" data-act="rtab" data-arg="${id}"><span>${ic}</span>${label}</button>`).join('')}</div>
  ${body}`;
}
ACTIONS.rtab = (id) => { sfx.tap(); songs.stop(); playing = null; rewardTab = id; render(); };

function lockInfo(st) {
  return `<div class="lock"><div class="lock-label">${h(st.label)}${st.need ? `<span>${Math.min(st.have, st.need)}/${st.need}</span>` : ''}</div><div class="bar gold"><i style="width:${st.progress * 100}%"></i></div></div>`;
}

// The progress strip at the top of each Rewards tab.
function collected(have, total, text) {
  return `<div class="card collected"><div class="grow"><div class="collected-n"><b>${have}</b> of ${total} collected</div><div class="muted small">${text}</div></div>
    <div class="collected-bar"><div class="bar"><i style="width:${(have / total) * 100}%"></i></div></div></div>`;
}
function rewardStickers() {
  const owned = new Set(store.get().collection);
  const have = game.STICKERS.filter((s) => owned.has(s.id)).length;
  return `${collected(have, game.STICKERS.length, 'Win stickers in lessons, or tap a locked one to buy a mystery sticker of that rarity.')}
  <div class="stickers">
    ${game.STICKERS.map((s) => {
      const got = owned.has(s.id);
      const col = game.RARITY_COLOUR[s.rarity];
      return got
        ? `<div class="sticker" style="--rc:${col}"><div class="e">${s.e}</div><div class="n">${h(s.name)}</div><div class="r">${s.rarity}</div></div>`
        : `<button class="sticker locked" style="--rc:${col}" data-act="buy" data-arg="${s.id}" aria-label="Buy a ${s.rarity} sticker"><div class="e">${s.e}</div><div class="price">🎵 ${game.PRICE[s.rarity]}</div><div class="r">${s.rarity}</div></button>`;
    }).join('')}
  </div>`;
}
function rewardCharacters() {
  const p = store.get();
  const st = game.stats();
  const have = CHARACTERS.filter((c) => c.unlock.free || game.owned('char', c.id)).length;
  return `${collected(have, CHARACTERS.length, 'Meet the Starlight Crew. Tap a portrait to read their story. Finish lessons to unlock the next one.')}
  <div class="chars">${CHARACTERS.map((c) => {
    const got = c.unlock.free || game.owned('char', c.id);
    const on = p.equipped.char === c.id;
    return `<div class="card char ${got ? '' : 'locked'} ${on ? 'on' : ''}">
      ${got ? `<button class="char-open" data-act="charinfo" data-arg="${c.id}" aria-label="About ${h(c.name)}">${characterImg(c, 'char-art')}</button>` : characterImg(c, 'char-art')}
      <div class="char-name"><h3>${got ? h(c.name) : '???'}</h3><div class="small muted">${got ? h(c.role) : 'Locked'}</div></div>
      <div class="item-foot">${on ? '<span class="chip good">✓ Your partner</span>'
        : got ? `<button class="btn ghost sm wide" data-act="equipchar" data-arg="${c.id}">Choose</button>`
        : lockInfo(game.unlockState(c, st))}</div>
    </div>`;
  }).join('')}</div>`;
}
ACTIONS.charinfo = (id) => {
  const c = CHARACTERS.find((x) => x.id === id);
  const on = store.get().equipped.char === id;
  modal(`<div class="center stack char-modal"><img class="char-full" src="${c.art}" alt="${h(c.name)}">
    <h2>${h(c.name)}</h2><span class="chip">${h(c.role)}</span>
    <p style="text-align:left">${h(c.story)}</p>
    <div class="char-btns"><button class="btn ghost" data-m="ok">Close</button>${on ? '' : '<button class="btn" data-m="pick">Choose</button>'}</div></div>`, (el, close) => {
    el.querySelector('[data-m=ok]').onclick = close;
    const pick = el.querySelector('[data-m=pick]');
    if (pick) pick.onclick = () => { close(); ACTIONS.equipchar(id); };
  });
};
ACTIONS.equipchar = (id) => { store.get().equipped.char = id; store.save(); sfx.unlock(); render(); };

function rewardSongs() {
  const p = store.get();
  const st = game.stats();
  const have = songs.SONGS.filter((sg) => sg.unlock.free || game.owned('song', sg.id)).length;
  return `${collected(have, songs.SONGS.length, 'Original chiptune tracks. Tap ▶ to listen. Your victory song plays when you finish a lesson.')}
  <div class="songs">${songs.SONGS.map((sg) => {
    const got = sg.unlock.free || game.owned('song', sg.id);
    const on = p.equipped.song === sg.id;
    const u = game.unlockState(sg, st);
    return `<div class="card song ${got ? '' : 'locked'} ${on ? 'on' : ''}">
      <button class="play ${playing === sg.id ? 'playing' : ''}" ${got ? `data-act="playsong" data-arg="${sg.id}"` : 'disabled'} aria-label="${playing === sg.id ? 'Stop' : 'Play'} ${h(sg.name)}">${got ? (playing === sg.id ? '■' : '▶') : '🔒'}</button>
      <div class="song-text"><h3>${h(sg.name)}</h3><div class="small muted">${h(sg.blurb)}</div>${!got && !u.buy ? lockInfo(u) : ''}</div>
      <div class="song-act">${on ? '<span class="chip good">✓ Victory song</span>'
        : got ? `<button class="btn ghost sm" data-act="equipsong" data-arg="${sg.id}">Use</button>`
        : u.buy ? `<button class="btn sm" data-act="buysong" data-arg="${sg.id}">🎵 ${u.buy}</button>` : ''}</div>
    </div>`;
  }).join('')}</div>`;
}
let playing = null;
ACTIONS.playsong = (id) => {
  if (playing === id) { songs.stop(); playing = null; return render(); }
  if (!store.get().settings.sound) return toast('Sound is off. Turn it on in Me.');
  playing = id;
  songs.play(songs.SONGS.find((x) => x.id === id), () => { playing = null; if (tab === 'collection') render(); });
  render();
};
ACTIONS.equipsong = (id) => { store.get().equipped.song = id; store.save(); sfx.tap(); render(); };
ACTIONS.buysong = (id) => buyItem('song', songs.SONGS.find((x) => x.id === id), () => { store.get().equipped.song = id; });

function buyItem(kind, item, after) {
  const p = store.get();
  const price = item.unlock.price;
  if (p.notes < price) { sfx.wrong(); return toast(`You need ${price - p.notes} more music notes`); }
  modal(`<div class="center stack"><h2>Unlock ${h(item.name)}?</h2><p class="muted">Costs 🎵 ${price}. You have 🎵 ${p.notes}.</p>
    <button class="btn wide" data-m="y">Unlock</button><button class="btn ghost wide" data-m="n">Not now</button></div>`, (el, close) => {
    el.querySelector('[data-m=n]').onclick = close;
    el.querySelector('[data-m=y]').onclick = () => { p.notes -= price; p.collection.push(`${kind}:${item.id}`); after?.(); store.save(); close(); sfx.unlock(); confetti(24); render(); };
  });
}

function rewardThemes() {
  const p = store.get();
  const owned = new Set(p.collection);
  const have = game.THEMES.filter((t) => t.price === 0 || owned.has('theme:' + t.id)).length;
  return `${collected(have, game.THEMES.length, 'Change the colours of the whole app. Buy new themes with music notes.')}
  <div class="themes">${game.THEMES.map((t) => {
    const got = t.price === 0 || owned.has('theme:' + t.id);
    const on = p.equipped.theme === t.id;
    return `<div class="card theme ${on ? 'on' : ''}">
      <div class="theme-preview" style="--a:${t.accent};--b:${t.accent2}"><span class="tp-bar"></span><span class="tp-row"><i></i><i></i><i></i></span><span class="tp-btn"></span></div>
      <h3>${h(t.name)}</h3>
      <div class="item-foot">${on ? '<span class="chip good">✓ Using</span>'
        : got ? `<button class="btn ghost sm wide" data-act="theme" data-arg="${t.id}">Use</button>`
        : `<button class="btn sm wide" data-act="buytheme" data-arg="${t.id}">🎵 ${t.price}</button>`}</div>
    </div>`;
  }).join('')}</div>`;
}
ACTIONS.buy = (id) => {
  const p = store.get();
  const s = game.STICKERS.find((x) => x.id === id);
  const price = game.PRICE[s.rarity];
  if (p.notes < price) { sfx.wrong(); return toast(`You need ${price - p.notes} more music notes`); }
  modal(`<div class="center stack"><h2>Buy a mystery ${s.rarity} sticker?</h2><p class="muted">Costs 🎵 ${price}. You have 🎵 ${p.notes}.</p>
    <button class="btn wide" data-m="y">Buy it</button><button class="btn ghost wide" data-m="n">Not now</button></div>`, (el, close) => {
    el.querySelector('[data-m=n]').onclick = close;
    el.querySelector('[data-m=y]').onclick = () => {
      p.notes -= price; p.collection.push(id); store.save(); close(); sfx.unlock(); confetti(24);
      modal(`<div class="center stack"><div class="sticker-reveal">${s.e}</div><h2>${h(s.name)}!</h2><p class="muted">${s.rarity} sticker added to your book</p><button class="btn wide" data-m="ok">Yay!</button></div>`, (e2, c2) => e2.querySelector('[data-m=ok]').onclick = () => { c2(); render(); });
    };
  });
};
ACTIONS.theme = (id) => { store.get().equipped.theme = id; store.save(); sfx.tap(); render(); };
ACTIONS.buytheme = (id) => {
  const t = game.THEMES.find((x) => x.id === id);
  buyItem('theme', { ...t, unlock: { price: t.price } }, () => { store.get().equipped.theme = id; });
};

// ---------- Profile ----------
const stat = (ic, val, label, sub) => `<div class="card mstat"><span class="mstat-ic">${ic}</span><b>${val}</b><span class="mstat-label">${label}</span>${sub ? `<span class="mstat-sub">${sub}</span>` : ''}</div>`;

function renderProfile() {
  const p = store.get();
  const rk = game.rankInfo(p.xp);
  const totalAns = Object.values(p.days).reduce((a, d) => a + d.answered, 0);
  const totalOk = Object.values(p.days).reduce((a, d) => a + d.correct, 0);
  return `<div class="card me-head">${companion('greet-face')}
    <div class="grow">
      <h1>${h(p.name)}</h1>
      <div class="me-rank"><span class="chip blast">⭐ Rank ${rk.rank}</span><span class="muted small">${p.xp} XP total</span></div>
      <div class="bar"><i style="width:${(rk.into / rk.need) * 100}%"></i></div>
      <div class="small muted">${rk.need - rk.into} XP to rank ${rk.rank + 1}</div>
    </div>
  </div>
  <div class="mstats">
    ${stat('🔥', p.streak.count, 'Day streak', `Best ${p.streak.best}`)}
    ${stat('🧊', p.streak.freezes, 'Streak freezes', '1 more every 7 days')}
    ${stat('✅', totalOk, 'Right answers', `${p.lessons} lessons`)}
    ${stat('🎯', `${totalAns ? Math.round((totalOk / totalAns) * 100) : 0}%`, 'Accuracy', `${totalAns} answered`)}
  </div>

  <div class="psection"><h2>Settings</h2></div>
  <div class="card settings">
    <div class="list-row"><div class="grow"><h3>Sound</h3><div class="muted small">Sound effects, songs and Star Blaster</div></div><button class="switch ${p.settings.sound ? 'on' : ''}" data-act="sound" aria-label="Sound" aria-pressed="${p.settings.sound}"></button></div>
    <div class="list-row"><div class="grow"><h3>Daily goal</h3><div class="muted small">XP to earn each day. 50 is about 10 minutes.</div></div>
      <div class="seg">${[30, 50, 80, 120].map((v) => `<button class="${p.dailyGoal === v ? 'on' : ''}" data-act="goal" data-arg="${v}">${v}</button>`).join('')}</div></div>
  </div>

  <div class="psection"><h2>Keeping progress safe</h2></div>
  <div class="card settings">
    <div class="list-row"><div class="grow"><h3>Backup file ${backupChip()}</h3><div class="muted small">${backupWhen()} Progress saves on this device by itself. A backup file is a copy you can keep, and use to move to another device.</div></div>
      <div class="me-btns"><button class="btn sm" data-act="backup">💾 Save</button><button class="btn ghost sm" data-act="restore">📂 Restore</button></div></div>
    <div class="list-row"><div class="grow"><h3>On this device ${device.isProtected() ? '<span class="chip good">Protected</span>' : device.isProtected() === false ? '<span class="chip mid">Not protected</span>' : ''}</h3><div class="muted small">${device.isProtected()
      ? 'The browser has agreed not to clear MikuMath’s data to free up space.'
      : device.isStandalone() ? 'The browser may clear MikuMath’s data if the device runs very low on space. Keep backups.' : 'The browser may clear MikuMath’s data if the device runs low on space or MikuMath isn’t used for a while. Installing the app helps.'}</div></div></div>
    ${device.installMode() ? `<div class="list-row"><div class="grow"><h3>${device.installMode() === 'ios' ? 'Add to Home Screen' : 'Install the app'}</h3><div class="muted small">Opens MikuMath like an app, and helps the browser keep your progress.</div></div><button class="btn ghost sm" data-act="${device.installMode() === 'ios' ? 'installGuide' : 'install'}">${device.installMode() === 'ios' ? 'Show me' : 'Install'}</button></div>`
      : device.isStandalone() ? '<div class="list-row"><div class="grow"><h3>App <span class="chip good">Installed</span></h3><div class="muted small">You’re using MikuMath as an app. Always open it from its icon.</div></div></div>' : ''}
    <input type="file" id="file" accept="application/json,.json" class="hidden">
  </div>

  <button class="card me-parent" data-act="parent"><span class="pf-icon place">👪</span><span class="grow"><span class="mp-title">Parent area</span><span class="muted small">Progress by level, times-table heat-map and settings. PIN protected.</span></span><span class="chev">›</span></button>
  ${credit()}`;
}
ACTIONS.sound = () => { const p = store.get(); p.settings.sound = !p.settings.sound; setEnabled(p.settings.sound); store.save(); sfx.tap(); render(); };
ACTIONS.goal = (v) => { if (game.setGoal(+v)) { sfx.unlock(); toast('Daily goal reached! +20 🎵'); } render(); };
ACTIONS.backup = () => store.exportBackup().then((ok) => { if (ok) { toast('Backup saved 💾'); render(); } });

// ---------- Keeping progress safe ----------
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return store.today(d); };
function backupWhen() {
  const d = store.daysSinceBackup();
  return d == null ? 'No backup saved yet.' : d === 0 ? 'Last saved today.' : d === 1 ? 'Last saved yesterday.' : `Last saved ${d} days ago.`;
}
function backupChip() {
  const d = store.daysSinceBackup();
  return d != null && d < 7 ? '<span class="chip good">Up to date</span>' : '<span class="chip mid">Due</span>';
}

// One reminder at a time on the home screen: put the app on the Home Screen first, then keep a weekly backup.
function safetyBanner(p) {
  const t = store.today();
  const snoozed = (k) => (p.snooze?.[k] || '') > t;
  const card = (icon, title, text, act, label, key) => `<div class="card safety"><span class="pf-icon">${icon}</span>
    <div class="grow"><h3>${title}</h3><div class="muted small">${text}</div></div>
    <button class="btn sm" data-act="${act}">${label}</button>
    <button class="safety-x" data-act="snooze" data-arg="${key}" aria-label="Not now">✕</button></div>`;
  const mode = device.installMode();
  if (mode && !snoozed('install')) {
    return mode === 'ios'
      ? card('📲', 'Add MikuMath to your Home Screen', `It keeps your progress safe on this ${device.isIPhone() ? 'iPhone' : 'iPad'}. It takes about a minute.`, 'installGuide', 'Show me', 'install')
      : card('📲', 'Install MikuMath as an app', 'It opens in its own window and helps keep your progress safe.', 'install', 'Install', 'install');
  }
  const d = store.daysSinceBackup();
  if (p.lessons >= 3 && (d == null || d >= 7) && !snoozed('backup')) {
    return card('💾', 'Time to save a backup', d == null ? 'You haven’t saved one yet. It’s a copy of your progress, just in case.' : `Your last one was ${d} days ago.`, 'backup', 'Save', 'backup');
  }
  return '';
}
ACTIONS.snooze = (key) => { const p = store.get(); (p.snooze ||= {})[key] = addDays(key === 'install' ? 7 : 3); store.save(); sfx.tap(); render(); };
ACTIONS.install = () => device.install().then((ok) => { if (ok) { toast('MikuMath installed! 🎉'); device.protectStorage().then(() => render()); } else render(); });

const SHARE_ICON = '<svg class="share-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
ACTIONS.installGuide = () => {
  const p = store.get();
  const has = p && (p.xp > 0 || p.lessons > 0);
  const where = device.isIPhone() ? 'at the bottom of Safari' : 'at the top right of Safari, next to the address bar';
  const step = (n, title, body, extra = '') => `<li class="gstep"><span class="gnum">${n}</span><div class="grow"><h3>${title}</h3><p class="muted">${body}</p>${extra}</div></li>`;
  let n = 0;
  modal(`<div class="guide">
    <span class="pf-icon">📲</span>
    <h2>Add MikuMath to your Home Screen</h2>
    <p class="muted">MikuMath then opens like an app, and ${device.isIPhone() ? 'the iPhone' : 'the iPad'} keeps your progress safe.</p>
    <ol class="gsteps">
      ${has ? step(++n, 'Save your progress', 'The Home Screen app starts fresh, so save a backup first and bring it with you.', '<button class="btn sm" data-g="save">💾 Save backup</button>') : ''}
      ${step(++n, `Tap Share ${SHARE_ICON}`, `It’s ${where}. In Chrome it’s in the address bar.`)}
      ${step(++n, 'Tap “Add to Home Screen”', 'Scroll down the list if you can’t see it, then tap <b>Add</b>.')}
      ${step(++n, 'Open MikuMath from your Home Screen', has ? 'Tap <b>I have a backup file</b> and choose the backup you just saved. From then on, always use the icon.' : 'From now on, always open MikuMath from its icon.')}
    </ol>
    <button class="btn wide" data-g="close">Got it</button>
  </div>`, (el, close) => {
    el.querySelector('[data-g=close]').onclick = () => { close(); render(); };
    const save = el.querySelector('[data-g=save]');
    if (save) save.onclick = () => store.exportBackup().then((ok) => { if (ok) { save.textContent = '✓ Saved'; save.classList.add('good'); save.disabled = true; } });
  });
};
ACTIONS.restore = () => {
  const f = document.getElementById('file');
  f.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    modal(`<div class="center stack"><h2>Restore this backup?</h2><p class="muted">It replaces the progress on this device.</p><button class="btn pink wide" data-m="y">Restore</button><button class="btn ghost wide" data-m="n">Cancel</button></div>`, (el, close) => {
      el.querySelector('[data-m=n]').onclick = close;
      el.querySelector('[data-m=y]').onclick = () => { close(); restoreFrom(file); };
    });
  };
  f.click();
};
ACTIONS.undorestore = () => modal(`<div class="center stack"><h2>Undo the last restore?</h2><p class="muted">The progress from before the restore comes back, and the restored progress is replaced.</p><button class="btn pink wide" data-m="y">Undo restore</button><button class="btn ghost wide" data-m="n">Cancel</button></div>`, (el, close) => {
  el.querySelector('[data-m=n]').onclick = close;
  el.querySelector('[data-m=y]').onclick = () => { close(); const p = store.undoRestore(); if (p) { afterLoad(p); toast('Restore undone'); } render(); };
});
ACTIONS.parent = () => {
  const p = store.get();
  if (parentUnlocked) { tab = 'parent'; return render(); }
  const enter = () => { parentUnlocked = true; tab = 'parent'; render(); window.scrollTo(0, 0); };
  if (p.parent.pin) {
    return pinPad('Enter parent PIN', (pin) => { if (pin !== p.parent.pin) { toast('Wrong PIN'); return false; } enter(); });
  }
  // A new PIN is typed twice, so a slip of the finger can't lock the parent out.
  pinPad('Set a parent PIN', (first) => {
    setTimeout(() => pinPad('Type it again', (second) => {
      if (second !== first) { toast('Those didn’t match. Try again.'); return; }
      p.parent.pin = first; store.save(); enter();
    }, 'Type the same 4 digits to confirm.'));
  }, 'Choose 4 digits. You’ll need them to open the parent area.');
};

function pinPad(title, done, note = '') {
  let pin = '';
  modal(`<div class="pinpad"><span class="pf-icon place">🔒</span><h2>${title}</h2>${note ? `<p class="muted small">${note}</p>` : ''}
    <div class="pin-dots" id="pin">${'<i></i>'.repeat(4)}</div>
    <div class="pin-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map((k) => `<button class="key ${typeof k === 'string' ? 'fn' : ''}" data-k="${k}">${k}</button>`).join('')}</div>
    <button class="btn ghost wide" data-k="cancel">Cancel</button></div>`, (el, close) => {
    const dots = el.querySelector('#pin');
    const show = () => dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < pin.length));
    el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'cancel') return close();
      if (k === 'C') pin = ''; else if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
      show();
      if (pin.length === 4) {
        if (done(pin) !== false) close();
        else { pin = ''; dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); setTimeout(show, 300); }
      }
    });
  });
}

// ---------- Parent ----------
let openReport = new Set();
ACTIONS.report = (id) => { sfx.tap(); openReport.has(id) ? openReport.delete(id) : openReport.add(id); render(); };
const shortDate = (k) => k ? new Date(k + 'T12:00').toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) : '–';

function renderParent() {
  const p = store.get();
  const days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = store.today(d); days.push([k, p.days[k] || { xp: 0, seconds: 0, correct: 0, answered: 0 }, d]); }
  const maxMin = Math.max(10, ...days.map(([, d]) => d.seconds / 60));
  const chart = `<div class="pchart">${days.map(([k, d, dt], i) => {
    const m = Math.round(d.seconds / 60);
    const met = d.xp >= p.dailyGoal;
    return `<div class="pc-col ${i === days.length - 1 ? 'pc-today' : ''}" title="${shortDate(k)}: ${m} min, ${d.xp} XP">
      <span class="pc-val">${m || ''}</span>
      <div class="pc-track"><i class="${met ? 'met' : d.seconds ? 'some' : ''}" style="height:${d.seconds ? Math.max(6, (d.seconds / 60 / maxMin) * 100) : 0}%"></i></div>
      <span class="pc-day">${dt.toLocaleDateString('en-NZ', { weekday: 'narrow' })}</span><span class="pc-date">${dt.getDate()}</span></div>`;
  }).join('')}</div>`;
  const week = days.slice(7).reduce((a, [, d]) => ({ min: a.min + d.seconds / 60, ok: a.ok + d.correct, n: a.n + d.answered, days: a.days + (d.answered ? 1 : 0) }), { min: 0, ok: 0, n: 0, days: 0 });

  const chip = (id) => {
    const a = learn.accuracy(id);
    if (a == null) return '<span class="chip none">–</span>';
    const c = a >= 0.85 ? 'good' : a >= 0.65 ? 'mid' : 'bad';
    return `<span class="chip ${c}">${Math.round(a * 100)}%</span>`;
  };
  const stars = (n) => `<span class="rstars">${'<b>★</b>'.repeat(n)}${'<i>★</i>'.repeat(3 - n)}</span>`;
  const weak = SKILLS.filter((s) => learn.isWeak(s.id));

  const levels = UNITS.map((u, ui) => {
    const list = SKILLS.filter((s) => s.unit === u.id);
    const started = list.filter((s) => p.skills[s.id]?.attempts).length;
    const got = list.reduce((a, s) => a + (p.skills[s.id]?.level || 0), 0);
    const open = openReport.has(u.id);
    const strands = [...new Set(list.map((s) => s.strand))];
    return `<div class="card rlevel ${open ? 'open' : ''}">
      <button class="rl-head" data-act="report" data-arg="${u.id}" aria-expanded="${open}">
        <span class="rl-dot u${ui + 1}"></span>
        <span class="grow"><span class="rl-title">${h(u.title)}</span><span class="muted small">${h(u.years)} · ${started} of ${list.length} started</span></span>
        <span class="rl-stars">★ ${got}/${list.length * 3}</span><span class="unit-chev">⌄</span>
      </button>
      ${open ? `<div class="rl-body"><table class="report">
        <thead><tr><th>Skill</th><th>Stars</th><th>Recent</th><th class="num">Answered</th><th>Last</th></tr></thead>
        ${strands.map((st) => `<tbody><tr class="rl-strand"><th colspan="5">${h(st)}</th></tr>${list.filter((s) => s.strand === st).map((s) => { const sk = p.skills[s.id]; return `<tr>
          <td><div class="rs-name"><span>${s.icon}</span><div><b>${h(s.title)}</b><div class="small muted">${h(s.curriculum || '')}</div></div></div></td>
          <td>${stars(sk?.level || 0)}</td><td>${chip(s.id)}</td><td class="num">${sk?.attempts || 0}</td><td class="small nowrap">${shortDate(sk?.last)}</td></tr>`; }).join('')}</tbody>`).join('')}
      </table></div>` : ''}
    </div>`;
  }).join('');

  let grid = '<table class="heat"><tr><th>×</th>';
  for (let b = 2; b <= 12; b++) grid += `<th>${b}</th>`;
  grid += '</tr>';
  for (let a = 2; a <= 12; a++) {
    grid += `<tr><th>${a}</th>`;
    for (let b = 2; b <= 12; b++) {
      const sc = factScore(a, b);
      grid += `<td class="${sc == null ? '' : sc > 0.8 ? 'hg' : sc > 0.55 ? 'hm' : 'hb'}" title="${a} × ${b} = ${a * b}">${a * b}</td>`;
    }
    grid += '</tr>';
  }
  grid += '</table>';

  return `<div class="page-head"><div class="grow"><h1 class="page-title">Parent area</h1><p class="muted">How ${h(p.name || 'she')} is getting on</p></div><button class="btn ghost sm" data-act="leaveparent">Done</button></div>
  <div class="mstats">
    ${stat('⏱', Math.round(week.min), 'Minutes', 'Last 7 days')}
    ${stat('📅', `${week.days}/7`, 'Days practised', 'Last 7 days')}
    ${stat('✏️', week.n, 'Questions', 'Last 7 days')}
    ${stat('🎯', `${week.n ? Math.round((week.ok / week.n) * 100) : 0}%`, 'Accuracy', 'Last 7 days')}
  </div>

  <div class="psection"><h2>Last 14 days</h2></div>
  <div class="card pcard">
    <div class="legend"><span><i class="met"></i>Met the ${p.dailyGoal} XP goal</span><span><i class="some"></i>Practised</span><span class="muted">Minutes per day</span></div>
    ${chart}
  </div>

  <div class="psection"><h2>Needs attention</h2><span class="muted small">Under 70% recent accuracy</span></div>
  <div class="card settings">
    ${weak.length ? weak.map((s) => `<div class="list-row"><span class="pf-icon place">${s.icon}</span><div class="grow"><h3>${h(s.title)}</h3><div class="small muted">${h(s.curriculum || s.strand)}</div></div>${chip(s.id)}</div>`).join('') : '<div class="list-row"><span class="pf-icon">🎉</span><div class="grow muted">Nothing needs extra practice right now.</div></div>'}
  </div>

  <div class="psection"><h2>Times-table fluency</h2></div>
  <div class="card pcard">
    <div class="legend"><span><i class="hg"></i>Quick and accurate</span><span><i class="hm"></i>Slow or shaky</span><span><i class="hb"></i>Often wrong</span><span><i></i>Not seen yet</span></div>
    <div class="heat-wrap">${grid}</div>
  </div>

  <div class="psection"><h2>All skills</h2><span class="muted small">Tap a level to see each skill</span></div>
  <div class="rlevels">${levels}</div>

  <div class="psection"><h2>Settings</h2></div>
  <div class="card settings">
    <div class="list-row"><div class="grow"><h3>Parent PIN</h3><div class="small muted">Change the 4 digits that open this area.</div></div><button class="btn ghost sm" data-act="newpin">Change</button></div>
    <div class="list-row"><div class="grow"><h3>Placement check</h3><div class="small muted">Re-run the check to move her starting level.</div></div><button class="btn ghost sm" data-act="placement">Start</button></div>
    ${store.canUndoRestore() ? `<div class="list-row"><div class="grow"><h3>Undo the last restore</h3><div class="small muted">Puts back the progress that the last backup restore replaced.</div></div><button class="btn ghost sm" data-act="undorestore">Undo</button></div>` : ''}
    <div class="list-row"><div class="grow"><h3 style="color:var(--bad)">Reset all progress</h3><div class="small muted">Save a backup first. This can’t be undone.</div></div><button class="btn bad sm" data-act="wipe">Reset</button></div>
  </div>`;
}
ACTIONS.leaveparent = () => { parentUnlocked = false; tab = 'profile'; render(); };
ACTIONS.newpin = () => pinPad('New 4-digit PIN', (pin) => { store.get().parent.pin = pin; store.save(); toast('PIN changed'); });
ACTIONS.wipe = () => modal(`<div class="center stack"><h2>Reset everything?</h2><p class="muted">All XP, stars, stickers and streaks on this device will be deleted. This can’t be undone unless you have a backup file.</p><button class="btn bad wide" data-m="y">Yes, reset</button><button class="btn ghost wide" data-m="n">Cancel</button></div>`, (el, close) => {
  el.querySelector('[data-m=n]').onclick = close;
  el.querySelector('[data-m=y]').onclick = () => { close(); store.reset(); parentUnlocked = false; tab = 'learn'; render(); };
});

// ---------- Lesson runner ----------
function startLesson(mode, arg) {
  let qs;
  let title;
  if (mode === 'skill') { qs = learn.buildLesson(arg); title = skillById(arg).title; }
  else if (mode === 'review') { qs = learn.buildReview(); title = 'Review'; }
  else if (mode === 'mixed') { qs = learn.buildMixed(arg); title = 'Mixed challenge'; }
  else if (mode === 'placement') { qs = learn.placementBlock(UNITS[0].id); title = 'Placement check'; }
  else if (mode === 'warmup') { qs = Array.from({ length: 10 }, () => genFact()); title = 'Fact warm-up'; }
  if (!qs || !qs.length) return;
  lesson = {
    mode, arg, title, qs, i: 0, total: qs.length,
    firstTry: new Map(), // index -> ok
    correct: 0, combo: 0, maxCombo: 0, retries: 0,
    input: '', sel: null, phase: 'answer', showHint: false,
    started: Date.now(), qStart: Date.now(), active: 0,
    placement: {},   // skillId -> true/false
    bySkill: {},     // skillId -> { ok, n } first-try results, for scoring reviews per skill
    block: 0,        // index into UNITS of the level being checked
  };
  window.scrollTo(0, 0);
  render();
}

function currentQ() { return lesson.qs[lesson.i]; }

// Test hook for the end-to-end tests, only when the address has ?e2e. It reads the current question and
// works out what to type (or tap) to answer it correctly, checked with the same isCorrect() the lesson uses.
if (new URLSearchParams(location.search).has('e2e') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  const plain = (n) => String(Math.round(n * 1e6) / 1e6).replace('-', '−');
  window.__mikumath = {
    question: () => (lesson && lesson.phase !== 'done' ? currentQ() : null),
    solve() {
      const q = this.question();
      if (!q) return null;
      if (q.type === 'choice') return { choice: q.choices.indexOf(q.answer) };
      const tries = [q.canon, q.answerText, plain(q.answer), q.answer?.toFixed?.(2)].filter((x) => x != null).map((x) => String(x).replace(/-/g, '−'));
      const input = tries.find((t) => /^[−\d./]+$/.test(t) && isCorrect(q, { input: t, sel: null }));
      return { input: input ?? null };
    },
    wrong() {
      const q = this.question();
      if (!q) return null;
      if (q.type === 'choice') return { choice: q.choices.findIndex((c) => c !== q.answer) };
      const input = ['987654', '1', '0'].find((t) => !isCorrect(q, { input: t, sel: null }));
      return { input };
    },
  };
}

function keypadKeys(q) {
  // All keys stay live: dimming '−' or '.' would give the answer away.
  const k = (v, label = v, cls = '') => `<button class="key ${cls}" data-key="${v}">${label}</button>`;
  return `<div class="keypad">
    ${k('7')}${k('8')}${k('9')}${k('/', '⁄')}${k('back', '⌫', 'fn')}
    ${k('4')}${k('5')}${k('6')}${k('.')}${k('−')}
    ${k('1')}${k('2')}${k('3')}${k('0')}${k('clear', 'C', 'fn')}
  </div>`;
}

function renderLesson() {
  const L = lesson;
  if (L.phase === 'done') return renderResults();
  const q = currentQ();
  // Placement can add a block per level, so measure it against the longest possible check.
  const total = L.mode === 'placement' ? SKILLS.filter((s) => s.placement).length : L.qs.length;
  const progress = (L.i / total) * 100;
  const isChoice = q.type === 'choice';
  const fb = L.phase === 'feedback';
  const ok = L.lastOk;
  const shownAnswer = isChoice ? q.answer : (q.pre ? q.pre + (q.pre === '$' ? '' : ' ') : '') + (q.answerText || (q.pre === '$' && !Number.isInteger(q.answer) ? q.answer.toFixed(2) : fmt(q.answer))) + (q.unit ? (q.unit === '°' ? '' : ' ') + q.unit : '');

  const left = `<div class="qleft card">
    <div class="qhead">${companion("avatar")}<span class="qtag">${h(q.tag || skillById(q.skill)?.title || L.title)}</span>${q.retry ? '<span class="chip mid">Try again</span>' : ''}</div>
    <div class="qtext">${q.prompt}${q.big ? `<span class="big">${q.big}</span>` : ''}</div>
    ${q.visual ? `<div class="qvisual">${q.visual}</div>` : ''}
    ${L.showHint && !fb ? `<div class="hint"><b>💡 Hint</b> ${q.hint}</div>` : ''}
  </div>`;
  const right = `<div class="qright card">${isChoice
    ? `<div class="choices">${q.choices.map((c) => `<button class="choice ${L.sel === c ? 'sel' : ''} ${fb && c === q.answer ? 'right' : ''} ${fb && !ok && L.sel === c ? 'wrong' : ''}" data-choice="${h(c)}">${c}</button>`).join('')}</div>`
    : `<div class="answer-row">${q.pre ? `<span class="unit-label">${q.pre}</span>` : ''}<div class="answer-box ${fb ? '' : 'focus'}" style="${fb ? `border-color:${ok ? 'var(--good)' : 'var(--bad)'}` : ''}">${h(L.input)}${fb ? '' : '<span class="caret"></span>'}</div>${q.unit ? `<span class="unit-label">${q.unit}</span>` : ''}</div><div style="${fb ? 'opacity:.35;pointer-events:none' : ''}">${keypadKeys(q)}</div>`}</div>`;

  const foot = fb
    ? `<div class="lesson-foot ${ok ? 'good' : 'bad'}"><div class="foot-in">
        <span class="fb-icon">${ok ? '✓' : '✗'}</span>
        <div class="feedback"><h3>${h(L.praise)}</h3>
        ${ok ? (q.explainOnRight ? `<div class="explain">${q.explain}</div>` : '') : `<div class="explain"><div class="fb-answer">Answer: <b>${shownAnswer}</b></div>${q.explain || ''}</div>`}</div>
        <button class="btn ${ok ? 'good' : 'bad'} foot-btn" id="cont">Continue</button></div></div>`
    : `<div class="lesson-foot"><div class="foot-in">${q.hint ? `<button class="btn ghost sm hintbtn" id="hint" ${L.showHint ? 'disabled' : ''}>💡 Hint</button>` : ''}<div class="grow"></div><button class="btn foot-btn" id="check" ${(isChoice ? L.sel == null : L.input === '') ? 'disabled' : ''}>Check</button></div></div>`;

  $app.innerHTML = `<div class="lesson">
    <div class="lesson-top"><button class="x" id="quit" aria-label="Quit">✕</button><div class="bar"><i style="width:${progress}%"></i></div>
      ${L.mode === 'placement' ? '' : `<span class="lcount">${Math.min(L.i + 1, total)} / ${total}</span>`}<span class="combo" id="combo">${L.combo >= 2 ? `🔥 ×${L.combo}` : ''}</span></div>
    <div class="qarea">${left}${right}</div>
    ${foot}
  </div>`;

  document.getElementById('quit').onclick = () => modal(`<div class="center stack"><h2>Leave this lesson?</h2><p class="muted">You’ll lose progress in this lesson.</p><button class="btn wide" data-m="n">Keep going</button><button class="btn ghost wide" data-m="y">Leave</button></div>`, (el, close) => {
    el.querySelector('[data-m=n]').onclick = close;
    el.querySelector('[data-m=y]').onclick = () => {
      // The minutes still count towards the parent chart, even though the lesson wasn't finished.
      store.dayRecord().seconds += Math.round(lesson.active / 1000); store.save();
      close(); lesson = null; render();
    };
  });
  if (fb) {
    document.getElementById('cont').onclick = next;
  } else {
    document.getElementById('check').onclick = check;
    const hb = document.getElementById('hint');
    if (hb) hb.onclick = () => { L.showHint = true; L.usedHint = true; renderLesson(); };
    $app.querySelectorAll('[data-key]').forEach((b) => b.onclick = () => { unlock(); press(b.dataset.key); });
    $app.querySelectorAll('[data-choice]').forEach((b) => b.onclick = () => { unlock(); sfx.tap(); L.sel = b.dataset.choice; renderLesson(); });
  }
}

function press(k) {
  const L = lesson;
  if (L.phase !== 'answer') return;
  sfx.tap();
  if (k === 'back') L.input = L.input.slice(0, -1);
  else if (k === 'clear') L.input = '';
  else if (k === '−') L.input = L.input.startsWith('−') ? L.input.slice(1) : '−' + L.input;
  else if (L.input.length < 12) {
    if (k === '.' && /\.\d*$/.test(L.input.split('/').pop())) return;
    if (k === '/' && L.input.includes('/')) return;
    L.input += k;
  }
  renderLesson();
}

function isCorrect(q, L) {
  if (q.type === 'choice') return L.sel === q.answer;
  if (q.check) return q.check(L.input.replace(/−/g, '-'));
  const v = parseAnswer(L.input);
  if (Number.isNaN(v)) return false;
  if (q.requireFraction && !L.input.includes('/') && !Number.isInteger(q.answer)) return false;
  return near(v, q.answer, q.tol ?? 1e-6) || (q.accept || []).some((a) => near(v, a, q.tol ?? 1e-6));
}

function check() {
  const L = lesson;
  const q = currentQ();
  const ok = isCorrect(q, L);
  const ms = Date.now() - L.qStart;
  L.active += Math.min(ms, 90000);
  L.lastOk = ok;
  L.phase = 'feedback';
  const first = !q.retry;
  const d = store.dayRecord();
  d.answered++;
  if (ok) d.correct++;
  if (q.fact) recordFact(q.fact, ok, ms);
  if (first) {
    if (q.skill && L.mode !== 'warmup') learn.record(q.skill, ok);
    if (L.mode === 'placement') L.placement[q.skill] = ok;
    if (q.skill) { const s = (L.bySkill[q.skill] ||= { ok: 0, n: 0 }); s.n++; if (ok) s.ok++; }
    if (ok) L.correct++;
  }
  if (ok) {
    L.combo++;
    L.maxCombo = Math.max(L.maxCombo, L.combo);
    L.praise = pick(PRAISE);
    if (L.combo > 0 && L.combo % 5 === 0) sfx.combo(); else sfx.correct();
  } else {
    L.combo = 0;
    L.praise = pick(ENCOURAGE);
    sfx.wrong();
    // Re-ask a fresh version of a missed question at the end (not in placement).
    if (first && L.mode !== 'placement' && L.retries < 4) {
      const sk = skillById(q.skill);
      // Warm-up: ask the same fact again, as the spec says. Lessons: a fresh question on the same skill.
      const again = L.mode === 'warmup' ? { ...q } : { ...sk.gen(q.diff), skill: q.skill, diff: q.diff };
      L.qs.push({ ...again, retry: true });
      L.retries++;
    }
  }
  store.save();
  renderLesson();
  if (ok && L.combo >= 2) document.getElementById('combo')?.classList.add('pop');
}

function next() {
  const L = lesson;
  L.i++;
  L.input = ''; L.sel = null; L.showHint = false; L.phase = 'answer'; L.qStart = Date.now();
  if (L.i >= L.qs.length && L.mode === 'placement') {
    // End of a level's block: move up a level if she passed it and there is one.
    const u = UNITS[L.block];
    if (learn.blockPassed(u.id, L.placement) && L.block < UNITS.length - 1) {
      L.block++;
      const more = learn.placementBlock(UNITS[L.block].id);
      L.qs.push(...more);
      L.total += more.length;
      sfx.unlock();
      toast(`Nice! Moving up to ${UNITS[L.block].title}`);
    }
  }
  if (L.i >= L.qs.length) return finish();
  renderLesson();
}

function finish() {
  const L = lesson;
  const p = store.get();
  const n = L.total;
  const pct = L.correct / n;
  const seconds = Math.round(L.active / 1000);
  store.dayRecord().seconds += seconds;

  let xp = L.correct * 10 + 10 + (pct === 1 ? 10 : 0) + Math.min(10, Math.max(0, L.maxCombo - 2) * 2);
  if (L.mode === 'placement') xp = 30;
  let notes = 5 + L.correct;
  p.notes += notes;
  const res = { xp, notes, pct, seconds, levelUp: null, sticker: null, quests: [], goal: false, rankUp: false };

  if (L.mode === 'skill') {
    const r = learn.finishSkillLesson(L.arg, L.correct, n);
    res.levelUp = r.levelUp ? r.newLevel : null;
  } else if (L.mode === 'review') {
    // Each skill is scored on its own first-try answers, so one weak skill isn't hidden by the others.
    for (const [id, s] of Object.entries(L.bySkill)) learn.finishSkillLesson(id, s.ok, s.n, { review: true });
    res.quests.push(...game.questEvent('review'));
  } else if (L.mode === 'placement') {
    res.startUnit = learn.applyPlacement(L.placement);
  } else if (L.mode === 'warmup') {
    res.quests.push(...game.questEvent('warmup'));
  }
  // Warm-ups, reviews and placement have quests of their own, so only skill lessons and mixed challenges count here.
  if (L.mode === 'skill' || L.mode === 'mixed') res.quests.push(...game.questEvent('lessons'));

  const g = game.addXP(xp);
  res.goal = g.goalJustMet; res.rankUp = g.rankUp;

  // Sticker drop: always on a star level-up or a perfect lesson, else 40% when she got at least half right.
  if (L.mode !== 'placement' && (res.levelUp || pct === 1 || (pct >= 0.5 && Math.random() < 0.4))) res.sticker = game.rollSticker(res.levelUp ? 0.1 : 0);
  p.lessons += 1;
  p.history.unshift({ at: new Date().toISOString(), mode: L.mode, skill: L.arg || null, correct: L.correct, total: n, seconds });
  p.history = p.history.slice(0, 100);
  store.save();
  res.unlocked = game.claimMilestones([['char', CHARACTERS], ['song', songs.SONGS]]);
  L.res = res;
  L.phase = 'done';
  if (p.settings.sound && L.mode !== 'placement') setTimeout(() => songs.play(songs.SONGS.find((x) => x.id === (p.equipped.song || 'hello')) || songs.SONGS[0]), 700);
  else sfx.complete();
  confetti(pct >= 0.8 ? 50 : 20);
  renderLesson();
}

function renderResults() {
  const L = lesson;
  const r = L.res;
  const pct = Math.round(r.pct * 100);
  const headline = L.mode === 'placement' ? 'Sound check complete!' : pct === 100 ? 'Perfect performance!' : pct >= 80 ? 'Great show!' : pct >= 50 ? 'Good practice!' : 'Thanks for practising!';
  const sub = L.mode === 'placement' ? `You’re starting in ${UNITS.find((u) => u.id === r.startUnit).title}. Skills you already know have stars, and anything you missed is first in line.`
    : r.levelUp ? `${skillById(L.arg).title} is now ${'⭐'.repeat(r.levelUp)}${r.levelUp === 3 ? ': mastered!' : ''}`
    : L.mode === 'skill' && pct < 80 ? 'Get 80% or more to earn the next star. Try again when you’re ready.' : pct === 100 ? 'Every single one right. Brilliant work!' : pct >= 80 ? 'Strong work. Keep it up!' : 'Every bit of practice counts.';
  const mins = Math.floor(r.seconds / 60), secs = String(Math.round(r.seconds % 60)).padStart(2, '0');
  const st = store.get();
  const row = (icon, title, sub = '', cls = '') => `<div class="res-row ${cls}"><span class="res-ic">${icon}</span><div class="grow"><div class="res-title">${title}</div>${sub ? `<div class="small muted">${sub}</div>` : ''}</div></div>`;
  const earned = [
    r.goal ? row('🔥', 'Daily goal reached!', `Streak: ${st.streak.count} day${st.streak.count > 1 ? 's' : ''} · +20 🎵`) : '',
    r.rankUp ? row('⭐', 'Rank up!', `You’re now rank ${game.rankInfo(st.xp).rank}`) : '',
    ...r.quests.map((q) => row('🎯', `Quest complete: ${h(q.text)}`, `+${q.reward} 🎵`)),
    ...(r.unlocked || []).map((u) => row(u.kind === 'char' ? characterImg(u.item, 'res-char') : '🎶', `New ${u.kind === 'char' ? 'character' : 'song'}: ${h(u.item.name)}`, 'Find it in Rewards')),
    r.sticker ? row(`<span class="sticker-reveal">${r.sticker.e}</span>`, `New sticker: ${h(r.sticker.name)}`, `<span style="color:${game.RARITY_COLOUR[r.sticker.rarity]};font-weight:800;text-transform:uppercase">${r.sticker.rarity}</span>`, 'res-sticker') : '',
  ].filter(Boolean);
  $app.innerHTML = `<main class="screen full results">
    <div class="res-hero">
      ${companion('result-miku')}
      <h1>${headline}</h1>
      <p class="muted">${h(sub)}</p>
    </div>
    <div class="res-stats">
      <div class="card rstat"><span>✅</span><b>${L.correct}/${L.total}</b><small>Correct</small></div>
      <div class="card rstat"><span>⚡</span><b>+${r.xp}</b><small>XP</small></div>
      <div class="card rstat"><span>🎵</span><b>+${r.notes}</b><small>Notes</small></div>
      <div class="card rstat"><span>⏱</span><b>${mins}:${secs}</b><small>Time</small></div>
    </div>
    ${earned.length ? `<div class="card res-list">${earned.join('')}</div>` : ''}
    ${L.mode === 'warmup' ? blasterCard(L) : ''}
    ${r.goal ? cruiserCard(L) : ''}
    <div class="res-btns">
      ${L.mode === 'skill' && pct < 80 ? `<button class="btn ghost" id="again">Try again</button>` : ''}
      <button class="btn ${(L.mode === 'warmup' && r.played == null) || (r.goal && r.cruised == null) ? 'ghost' : ''}" id="done">Continue</button>
    </div>
  </main>`;
  if (r.sticker && r.played == null) setTimeout(() => sfx.unlock(), 500);
  document.getElementById('done').onclick = () => { songs.stop(); lesson = null; tab = 'learn'; render(); window.scrollTo(0, 0); };
  const again = document.getElementById('again');
  if (again) again.onclick = () => { songs.stop(); startLesson('skill', L.arg); };
  const cruise = document.getElementById('cruise');
  if (cruise) cruise.onclick = () => launchCruiser((score) => { r.cruised = score; renderLesson(); });
  const blast = document.getElementById('blast');
  if (blast) blast.onclick = () => {
    songs.stop();
    const p = store.get();
    playArcade({
      bombs: L.correct, best: p.arcade.best,
      onEnd: (score) => { p.arcade.plays++; p.arcade.best = Math.max(p.arcade.best, score); store.save(); r.played = score; renderLesson(); },
    });
  };
}

// One flight of Star Cruiser when this lesson met the daily goal.
function cruiserCard(L) {
  const r = L.res, c = store.get().cruiser;
  if (r.cruised != null) return `<div class="card blaster cruiser-card"><span class="blaster-ic">🛸</span><div class="grow"><h3>Star Cruiser</h3><div class="small">You scored <b>${r.cruised}</b> · High score <b>${c.best}</b>. Meet tomorrow’s goal to fly again.</div></div></div>`;
  if (c.day === store.today()) return '';
  return `<div class="card blaster cruiser-card"><span class="blaster-ic">🛸</span><div class="grow"><h3>Star Cruiser unlocked!</h3>
    <div class="small">You met your daily goal. Fly through the moon caves!${c.best ? ` High score: <b>${c.best}</b>.` : ''}</div></div>
    <button class="btn pink" id="cruise">Play ▶</button></div>`;
}

// One game of Star Blaster per warm-up, with a megabomb per fact right first time.
function blasterCard(L) {
  const r = L.res, best = store.get().arcade.best;
  if (r.played != null) return `<div class="card blaster"><span class="blaster-ic">🚀</span><div class="grow"><h3>Star Blaster</h3><div class="small">You scored <b>${r.played}</b> · High score <b>${best}</b>. Do another Fact warm-up to play again.</div></div></div>`;
  return `<div class="card blaster"><span class="blaster-ic">🚀</span><div class="grow"><h3>Star Blaster unlocked!</h3>
    <div class="small">You earned <b>${L.correct} megabomb${L.correct === 1 ? '' : 's'}</b>, one for each fact you got right first time.${best ? ` High score: <b>${best}</b>.` : ''}</div></div>
    <button class="btn pink" id="blast">Play ▶</button></div>`;
}

// Hardware keyboard support (Magic Keyboard / Smart Keyboard)
document.addEventListener('keydown', (e) => {
  if (!lesson || lesson.phase === 'done') return;
  if (lesson.phase === 'feedback') { if (e.key === 'Enter') next(); return; }
  const q = currentQ();
  if (q.type === 'choice') {
    const i = Number(e.key) - 1;
    if (i >= 0 && i < q.choices.length) { lesson.sel = q.choices[i]; renderLesson(); }
    if (e.key === 'Enter' && lesson.sel != null) check();
    return;
  }
  if (/^[0-9]$/.test(e.key)) press(e.key);
  else if (e.key === '.' || e.key === '/') press(e.key);
  else if (e.key === '-') press('−');
  else if (e.key === 'Backspace') press('back');
  else if (e.key === 'Enter' && lesson.input) check();
});

function companion(cls) {
  const id = store.get()?.equipped?.char;
  return characterImg(CHARACTERS.find((c) => c.id === id) || CHARACTERS[0], cls);
}

function credit() {
  return `<p class="credit">Hatsune Miku art © Crypton Future Media, INC. <a href="https://piapro.net" target="_blank" rel="noopener">www.piapro.net</a>. Used as non-commercial fan content under the Piapro Character License.<br>MikuMath is a personal learning project, not affiliated with Crypton.</p>`;
}

// ---------- boot ----------
// Steps that follow any change of profile: opening the app, creating a profile, restoring a backup.
function afterLoad(p) {
  setEnabled(p.settings.sound);
  game.checkStreak();
  return device.protectStorage();
}
const p = store.load();
if (p) afterLoad(p).then(() => refresh());
render();
// Ask the browser to keep MikuMath's data, and redraw when the answer (or Chrome's install offer) arrives.
function refresh() { if (store.get() && !lesson && !document.querySelector('.arcade, .modal-back')) render(); }
// The app can stay open for days on an iPad: re-check the streak and the day when it comes back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !store.get()) return;
  const before = JSON.stringify(store.get().streak);
  game.checkStreak();
  if (JSON.stringify(store.get().streak) !== before || document.body.dataset.day !== store.today()) refresh();
});
// Another window on this device (a browser tab and the installed app) saved progress: load it, so the
// two windows don't overwrite each other.
window.addEventListener('storage', (e) => {
  if (e.key !== store.KEY || lesson) return;
  if (e.newValue) { store.load(); refresh(); }
});
device.onInstallChange(refresh);
document.addEventListener('pointerdown', unlock, { once: true });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
