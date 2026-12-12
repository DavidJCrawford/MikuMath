// Profile + progress persistence. Auto-saves to localStorage; export/import a JSON backup file.
// The key keeps the app's original name (Mathu) so progress saved before the rename still loads.
export const KEY = 'mathu.profile.v1';
const PREV = 'mathu.profile.v1.before-restore';

export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function blank() {
  return {
    version: 1,
    name: '',
    created: new Date().toISOString(),
    xp: 0,
    notes: 0,              // currency (music notes)
    dailyGoal: 50,         // XP per day
    streak: { count: 0, last: null, best: 0, freezes: 1 },
    days: {},              // 'YYYY-MM-DD' -> { xp, seconds, correct, answered }
    skills: {},            // skillId -> { level 0..3, attempts, correct, recent: [1,0,...], last, due }
    facts: {},             // 'a x b' -> { seen, wrong, ms }
    collection: [],        // collectible ids owned
    equipped: { theme: 'teal', char: 'miku', song: 'hello' },
    quests: { date: null, list: [] },
    placementDone: false,
    startUnit: null,       // where the placement check put her, e.g. 'y6'
    settings: { sound: true, music: false },
    parent: { pin: null },
    lessons: 0,            // lessons finished, ever (unlocks characters)
    arcade: { best: 0, plays: 0 }, // Star Blaster, played after each Fact warm-up
    cruiser: { best: 0, plays: 0, day: null }, // Star Cruiser, once a day after the daily goal is met
    history: [],           // recent lessons { at, skill, correct, total, seconds }
    lastBackup: null,      // 'YYYY-MM-DD' of the last backup file saved
    snooze: {},            // banner -> 'YYYY-MM-DD' it is hidden until (install, backup)
  };
}

let state = null;

// ---------- Cleaning saved data ----------
// Saved progress and backup files are untrusted: a hand-edited or damaged file must not be able to
// inject HTML (most screens are built with innerHTML) or leave the app unable to render. sanitise()
// rebuilds a profile from blank(), copying only known fields of the right type and shape.
const ID = /^[a-z0-9][a-z0-9:_-]{0,40}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const num = (v, def = 0, min = 0, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const int = (v, def = 0, min = 0, max = 1e9) => Math.round(num(v, def, min, max));
const id = (v, def = null) => (typeof v === 'string' && ID.test(v) ? v : def);
const date = (v, def = null) => (typeof v === 'string' && DATE.test(v) ? v : def);
const bool = (v, def = false) => (typeof v === 'boolean' ? v : def);
const ids = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => id(x)))] : []);
function entries(v, keyOk, clean) {
  const out = {};
  for (const [k, x] of Object.entries(obj(v))) if (keyOk(k) && x && typeof x === 'object') out[k] = clean(x);
  return out;
}

export function sanitise(data) {
  const d = obj(data);
  const b = blank();
  const s = obj(d.streak), eq = obj(d.equipped), q = obj(d.quests), set = obj(d.settings);
  const name = typeof d.name === 'string' ? d.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) : '';
  const pin = obj(d.parent).pin;
  const goal = [30, 50, 80, 120].includes(d.dailyGoal) ? d.dailyGoal : int(d.dailyGoal, 50, 10, 500);
  return {
    ...b,
    name,
    created: typeof d.created === 'string' && !Number.isNaN(Date.parse(d.created)) ? d.created : b.created,
    xp: int(d.xp),
    notes: int(d.notes),
    dailyGoal: goal,
    streak: { count: int(s.count), last: date(s.last), best: int(s.best), freezes: int(s.freezes, 1, 0, 3) },
    days: entries(d.days, (k) => DATE.test(k), (x) => ({
      xp: int(x.xp), seconds: int(x.seconds), correct: int(x.correct), answered: int(x.answered),
      ...(x.goalPaid || int(x.xp) >= goal ? { goalPaid: true } : {}),
    })),
    skills: entries(d.skills, (k) => ID.test(k), (x) => ({
      level: int(x.level, 0, 0, 3), attempts: int(x.attempts), correct: int(x.correct),
      recent: Array.isArray(x.recent) ? x.recent.slice(-20).map((r) => (r ? 1 : 0)) : [],
      last: date(x.last), due: date(x.due), reviews: int(x.reviews),
    })),
    facts: entries(d.facts, (k) => /^\d{1,2}x\d{1,2}$/.test(k), (x) => ({ seen: int(x.seen), wrong: int(x.wrong), ms: int(x.ms, 0, 0, 60000) })),
    collection: ids(d.collection),
    equipped: { theme: id(eq.theme, b.equipped.theme), char: id(eq.char, b.equipped.char), song: id(eq.song, b.equipped.song) },
    quests: {
      date: date(q.date), v: int(q.v),
      list: Array.isArray(q.list) ? q.list.filter((x) => x && id(x.kind)).map((x) => ({
        kind: x.kind, text: typeof x.text === 'string' ? x.text.replace(/[<>]/g, '').slice(0, 60) : '',
        target: int(x.target, 1, 1, 1000), progress: int(x.progress), done: bool(x.done), reward: int(x.reward, 15, 0, 100),
      })) : [],
      chestClaimed: bool(q.chestClaimed),
    },
    placementDone: bool(d.placementDone),
    startUnit: id(d.startUnit),
    settings: { sound: bool(set.sound, true), music: bool(set.music) },
    parent: { pin: typeof pin === 'string' && /^\d{4}$/.test(pin) ? pin : null },
    lessons: int(d.lessons),
    arcade: { best: int(obj(d.arcade).best), plays: int(obj(d.arcade).plays) },
    cruiser: { best: int(obj(d.cruiser).best), plays: int(obj(d.cruiser).plays), day: date(obj(d.cruiser).day) },
    history: Array.isArray(d.history) ? d.history.filter((x) => x && typeof x === 'object').slice(0, 100).map((x) => ({
      at: typeof x.at === 'string' && !Number.isNaN(Date.parse(x.at)) ? x.at : b.created,
      mode: id(x.mode, 'skill'), skill: id(x.skill), correct: int(x.correct), total: int(x.total), seconds: int(x.seconds),
    })) : [],
    lastBackup: date(d.lastBackup),
    snooze: Object.fromEntries(Object.entries(obj(d.snooze)).filter(([k, v]) => ID.test(k) && date(v))),
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? sanitise(JSON.parse(raw)) : null;
  } catch { state = null; }
  return state;
}

export function create(name) {
  state = blank();
  state.name = name;
  save();
  return state;
}

export function get() { return state; }

export function save() {
  if (state) localStorage.setItem(KEY, JSON.stringify(state));
}

export function reset() {
  localStorage.removeItem(KEY);
  state = null;
}

export function dayRecord(date = today()) {
  if (!state.days[date]) state.days[date] = { xp: 0, seconds: 0, correct: 0, answered: 0 };
  return state.days[date];
}

// Resolves true once the file has been handed over (shared or downloaded), false if she cancelled.
export function exportBackup() {
  const before = state.lastBackup;
  state.lastBackup = today();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const name = `mikumath-backup-${(state.name || 'me').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${today()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  const done = (ok) => { if (!ok) state.lastBackup = before; save(); return ok; };
  // iPad and Chromebook: the share sheet offers "Save to Files". Fall back to a download link.
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    return navigator.share({ files: [file], title: 'MikuMath backup' })
      .then(() => done(true))
      .catch((err) => { if (err?.name === 'AbortError') return done(false); download(blob, name); return done(true); });
  }
  download(blob, name);
  return Promise.resolve(done(true));
}

// Whole days since the last backup, or null if there has never been one.
export function daysSinceBackup() {
  if (!state.lastBackup) return null;
  return Math.round((new Date(today() + 'T12:00') - new Date(state.lastBackup + 'T12:00')) / 86400000);
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function importBackup(file) {
  return file.text().then((text) => {
    const data = JSON.parse(text);
    if (!data || data.version !== 1 || typeof data.xp !== 'number') throw new Error('That file is not a MikuMath backup.');
    // Keep the progress being replaced, so a parent can roll back a mistaken restore (undoRestore).
    const before = localStorage.getItem(KEY);
    if (before) localStorage.setItem(PREV, before);
    state = sanitise(data);
    save();
    return state;
  });
}

// Put back the progress that the last restore replaced. Returns the profile, or null if there is none.
export function undoRestore() {
  const raw = localStorage.getItem(PREV);
  if (!raw) return null;
  try { state = sanitise(JSON.parse(raw)); } catch { return null; }
  localStorage.removeItem(PREV);
  save();
  return state;
}
export const canUndoRestore = () => !!localStorage.getItem(PREV);
