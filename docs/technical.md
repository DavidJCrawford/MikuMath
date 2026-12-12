# MikuMath technical guide

How the app is built, how to change it safely, and how it is tested. For what the app does and why, see [spec.md](spec.md). For the curriculum research behind the content, see [research.md](research.md).

## Contents

- [Overview](#overview)
- [Files](#files)
- [How a screen is drawn](#how-a-screen-is-drawn)
- [A lesson, start to finish](#a-lesson-start-to-finish)
- [Saved data](#saved-data)
- [Questions and skills](#questions-and-skills)
- [Rewards and unlocks](#rewards-and-unlocks)
- [Mini games](#mini-games)
- [Offline and installing](#offline-and-installing)
- [Testing](#testing)
- [Releasing](#releasing)
- [Recipes](#recipes)
- [Known limits](#known-limits)

## Overview

MikuMath is a static web app: plain HTML, CSS and JavaScript modules, with no framework, no build step and no server. GitHub Pages serves the repository as it is. Everything runs in the browser, and all progress is saved on the device in `localStorage`. Nothing is sent anywhere.

The only tooling is for tests: Node's built-in test runner for unit tests, and Playwright for end-to-end tests.

```mermaid
flowchart LR
  subgraph Browser
    UI[app.js<br>screens and actions] --> Learn[learn.js<br>stars, review, placement]
    UI --> Game[game.js<br>XP, goal, streak, quests, unlocks]
    UI --> Facts[facts.js<br>times-table facts]
    UI --> Arcade[arcade.js / cruiser.js<br>mini games]
    Learn --> Skills[skills.js + gen/*.js<br>question generators]
    Learn --> Store[store.js<br>profile, backup, sanitise]
    Game --> Store
    Facts --> Store
    Store --> LS[(localStorage)]
  end
  SW[sw.js<br>service worker] -. caches .-> Browser
```

## Files

| Path | What it holds |
|---|---|
| `index.html` | The page shell: meta tags, manifest link, one `<div id="app">` and the module entry point |
| `manifest.webmanifest` | Name, icons and colours for installing the app |
| `sw.js` | Service worker: offline cache (see [Offline](#offline-and-installing)) |
| `css/style.css` | All styles, grouped by screen. Themes set `--accent` and `--accent2` |
| `js/app.js` | Every screen, the lesson runner, results, modals, toasts and the boot sequence |
| `js/store.js` | The saved profile: load, save, `sanitise()`, backup export and import, undo restore |
| `js/game.js` | Ranks, XP, daily goal, streak and freezes, daily quests, stickers, themes, unlock rules |
| `js/learn.js` | Per-skill records, stars, spaced review dates, building lessons, placement, next skill |
| `js/facts.js` | Times-table and division facts: weighted picking, strategy hints, the heat-map score |
| `js/skills.js` | The level list (`UNITS`) and the full skill list (`SKILLS`) |
| `js/gen/y5.js` … `y9.js` | The skills for each level, each with a question generator |
| `js/gen/q.js` | Question builders shared by the generators: `num`, `mc`, `frac`, fraction display |
| `js/util.js` | Random helpers, number formatting, answer parsing |
| `js/visuals.js` | SVG diagrams for questions (shapes, number lines, graphs, compass, bar charts) |
| `js/songs.js` | The chiptune player and the song list |
| `js/sound.js` | Sound effects, made with Web Audio |
| `js/characters.js` | The ten characters, their art and unlock rules |
| `js/arcade.js` | Star Blaster, the space shooter after a Fact warm-up |
| `js/cruiser.js` | Star Cruiser, the cave-flying game after the daily goal |
| `js/device.js` | Install detection (Home Screen, Chrome's install prompt) and persistent storage |
| `assets/` | App icons, and character faces and full art in `assets/chars/` |
| `tests/` | Unit, generator and end-to-end tests, plus `gallery.html` (a sample of every skill) |
| `docs/` | This guide, the spec and the curriculum research |

## How a screen is drawn

`app.js` keeps a little state in module variables: the current `tab`, the running `lesson` (or `null`), and a few view settings (which levels are open, which Rewards tab is showing).

- `render()` rebuilds the whole screen as an HTML string and sets `$app.innerHTML`. It picks the welcome screen, a lesson, or one of the tab screens. The app is small enough that a full redraw on every change is fast.
- Buttons carry `data-act="name"` and an optional `data-arg`. After each redraw, `bind()` connects every such button to `ACTIONS[name](arg)`. To add a button, write the markup and an `ACTIONS` entry.
- `modal(html, onMount)` opens a dialog and `toast(text)` shows a short message.
- Any text that came from the profile or a file goes through `h()` to escape HTML. Text from the question generators is trusted HTML (fractions and diagrams are markup).

## A lesson, start to finish

```mermaid
sequenceDiagram
  participant UI as app.js
  participant L as learn.js
  participant G as game.js
  participant S as store.js
  UI->>L: buildLesson(skill) / buildReview() / buildMixed(level) / placementBlock(level)
  loop each question
    UI->>UI: renderLesson(), she answers on the keypad or taps a choice
    UI->>UI: check(): isCorrect(), record first tries
    UI->>L: record(skill, ok)
    UI->>S: save()
  end
  UI->>L: finishSkillLesson() for stars and the next review date
  UI->>G: questEvent(), addXP(), rollSticker(), claimMilestones()
  G->>S: save()
  UI->>UI: renderResults()
```

- `startLesson(mode, arg)` builds the questions. The modes are `skill`, `review`, `mixed`, `placement` and `warmup`.
- `check()` marks the answer. Only first tries count towards stars and accuracy. A missed question is asked again at the end, up to 4 times per lesson (a new question on the same skill, or the same fact in a warm-up).
- `finish()` works out XP and notes, updates stars or review dates, counts quests, adds XP (which may meet the daily goal), may drop a sticker, records the lesson in `history`, and grants any characters or songs just earned.
- Placement adds the next level's block of questions while she keeps passing, then `applyPlacement()` sets her starting stars.

## Saved data

The profile is one JSON object saved in `localStorage` under `mathu.profile.v1`. The key keeps the app's first name so that progress saved before the rename still loads. [Spec section 8](spec.md#8-data-stored-on-the-device) lists every field.

- **Saving:** `store.save()` writes the whole profile. The app saves after every answer and every change, so there is no Save button.
- **Loading and cleaning:** `store.load()` and `store.importBackup()` both pass the data through `sanitise()`. It rebuilds the profile from `blank()`, copying only known fields of the right type: numbers are clamped, ids and dates must match their patterns, star levels are 0–3, and names and quest text can't contain `<` or `>`. A hand-edited or damaged backup can't inject HTML or leave the app unable to open, and an older profile gains any fields added since.
- **Adding a field:** add it to `blank()` and to `sanitise()`. Without the `sanitise()` line, the field is dropped on the next load. The unit tests catch most mistakes here.
- **Backups:** `exportBackup()` uses the share sheet when the device supports sharing files (iPad, iPhone, Chromebook), so the file can go to the Files app. Otherwise it downloads. `importBackup()` keeps the profile it replaces under `mathu.profile.v1.before-restore`, and the parent area offers **Undo the last restore** while that copy exists.
- **Two windows:** when another window on the device saves (a browser tab and the installed app, say), the `storage` event reloads the profile, so the two don't overwrite each other. An open lesson isn't interrupted.
- **Keeping it:** `device.protectStorage()` asks the browser for persistent storage, so the browser won't clear it to free space. Safari only grants this to Home Screen apps.

## Questions and skills

Each skill in `js/gen/y*.js` looks like this:

```js
{
  id: 'y5-place', unit: 'y5', strand: 'Number', icon: '🔢', title: 'Numbers to a million',
  placement: true,                       // one of the 6 skills each level's placement check uses
  curriculum: 'Y5: read, order and round whole numbers up to 1,000,000',
  gen(d) { /* d is the difficulty, 1–3 */ return num('…', 42, { hint: '…', explain: '…' }); },
}
```

`gen(d)` returns a new question each time. The builders in `q.js` make the common kinds:

| Field | Meaning |
|---|---|
| `type` | `'num'` (typed on the keypad) or `'choice'` (tap one) |
| `prompt`, `big` | The question as HTML, and an optional large expression under it |
| `answer` | The number for `num`; the display string of the right choice for `choice` |
| `choices` | For `choice`: the options, including `answer`, all different |
| `hint`, `explain` | A nudge that doesn't give the answer away, and a worked explanation shown after answering |
| `check(input)`, `canon` | A custom checker (fractions in lowest terms, for example) and the canonical answer it accepts |
| `accept`, `tol`, `requireFraction` | Other accepted values, a tolerance, and whether a fraction must be typed as one |
| `pre`, `unit`, `answerText` | `$` or similar before the answer box, a unit after it, and how to show the answer in feedback |
| `visual` | An SVG diagram from `visuals.js` |

Difficulty follows her stars on the skill: a lesson uses difficulty = stars + 1 (capped at 3), with the first two questions one step easier as a warm-up. Questions don't repeat within a lesson unless a skill's pool runs out.

## Rewards and unlocks

- **Ranks:** rank r to r+1 needs `60 + 40r` XP (`RANK_XP`).
- **Daily goal:** `settleGoal()` pays +20 notes and extends the streak once a day, the moment today's XP reaches the goal. It also runs when the goal setting changes. `days[date].goalPaid` stops a second payment.
- **Streak:** `checkStreak()` runs when the app opens, when it comes back to the front, and before XP is added. One missed day uses a freeze; more breaks the streak. A freeze is earned every 7 days, up to 3.
- **Quests:** the same three each day, in a set order (warm-up, 2 lessons, review), each worth 15 notes.
- **Unlock rules** for characters, songs and themes are one of `{ free }`, `{ price }`, `{ stars }`, `{ streak }`, `{ rank }`, `{ lessons }` or `{ mastered }`. `unlockState()` describes progress for the Rewards screen, and `claimMilestones()` grants milestone items after each lesson. Anything with a price asks before spending.

## Mini games

Both games draw on a `<canvas>` in a full-screen overlay and clean up their listeners when closed.

- **Star Blaster** (`arcade.js`) follows each Fact warm-up. Right answers in the warm-up become megabombs.
- **Star Cruiser** (`cruiser.js`) is one flight a day once the daily goal is met (`p.cruiser.day`). It has three lives, a short pause after each crash, and new zones every 10 rocks with tighter gaps and faster scrolling. `root.snapshot()` exposes the game state to tests.

## Offline and installing

`sw.js` is a network-first service worker:

- Every request goes to the network with `cache: 'no-cache'`, so a release never mixes old and new files.
- Only good responses (`res.ok`) are cached, so a 404 or a server error mid-deploy can't replace a working copy.
- If the network fails, or is slower than 4 seconds and there is a cached copy, the cached copy is used. Pages fall back to `index.html`; other files don't.
- `CORE` lists every file needed offline, and installing the worker caches them all. A unit test checks that every module and character image is in the list.
- The cache is named `mikumath-vN`. Every GitHub Pages site of this account shares one origin and so one set of caches (including the old `/Mathu/` site), so the worker only deletes caches with its own prefix.

The worker only registers over HTTPS, so local testing on `http://localhost` always uses fresh files.

`device.js` shows the right install help: Chrome's install prompt where it is offered, and a Home Screen guide on iPad and iPhone.

## Testing

```bash
npm install
```

```bash
npx playwright install chromium webkit
```

| Command | What it runs | Time |
|---|---|---|
| `npm test` | Unit tests, then the question-generator check | ~5 s |
| `npm run test:unit` | Unit tests only (`tests/unit/*.test.js`), in the NZ time zone | ~1 s |
| `npm run test:generators` | 400 questions per skill per difficulty, about 122 000 | ~4 s |
| `npm run test:e2e` | End-to-end tests in real browsers (`tests/e2e/*.spec.js`) | ~30 s |
| `npm run test:all` | All of the above | ~40 s |

**Unit tests** use Node's built-in `node:test`. `tests/helpers/env.js` provides an in-memory `localStorage`, `fresh()` for a new profile per test, and `at(t, '2026-12-12T10:00')` to fix the date. They cover the logic modules: answer parsing, saving and cleaning data, XP, goal, streaks, quests, stars, review, placement, facts, songs and the catalogues.

**End-to-end tests** use Playwright to drive the real app, served by `python3 -m http.server`, in three projects:

| Project | Engine | Screen |
|---|---|---|
| `chromebook` | Chromium | 1366 × 650 |
| `ipad` | WebKit (Safari's engine) | iPad, touch |
| `iphone` | WebKit | iPhone 13, touch |

`tests/e2e/fixtures.js` has the shared helpers:

- `open(page, profile)` loads the app with a saved profile.
- `seed()` builds a valid profile, using the app's own `sanitise()`.
- `answer()` and `finishLesson()` play through questions.
- `fitsWidth()` checks a screen has no sideways scrolling.
- Every test fails if the page logs an error.

To answer questions, the tests open the app with `?e2e`. On `localhost` only, that adds `window.__mikumath`, which reads the current question and works out a right (or wrong) input using the lesson's own `isCorrect()`.

Useful options:

```bash
npx playwright test --project=ipad --headed
```

```bash
npx playwright test --repeat-each=3
```

```bash
npx playwright show-report
```

**CI:** `.github/workflows/test.yml` runs `npm test` and the end-to-end tests on every push to `main` and every pull request. If they fail, the Playwright report is saved as a build artifact.

**By hand:** `tests/gallery.html` shows a sample question from every skill (`?visual=1` for diagrams only). Check new screens on a real iPad when you can.

## Releasing

1. Make the change and update [spec.md](spec.md), including its changelog.
2. If you added a file the app needs offline, add it to `CORE` in `sw.js`.
3. Bump `CACHE` in `sw.js` (`mikumath-v1` to `mikumath-v2`, and so on).
4. Run `npm run test:all`.
5. Push to `main`. GitHub Pages publishes in about a minute. Open apps pick up the new version on their next load.

## Recipes

**Add a skill:** add an entry to the right `js/gen/y*.js` file with a unique `id`, its `unit`, `strand`, `icon`, `title`, `curriculum` note and a `gen(d)`. Run `npm run test:generators`: it checks every new question. Keep exactly 6 `placement: true` skills per level.

**Add a song:** add an entry to `SONGS` in `songs.js` with `lead`, optional `bass`, `harmony` and `drums`, a `bpm` and an unlock rule. Notes are written like `C5`, `E5/2` (two steps) and `r` (a rest).

**Add a character:** add the face (256 px) and full art (640 px) WebP files to `assets/chars/`, an entry to `CHARACTERS`, and both files to `CORE` in `sw.js`. The unit tests check the order, unlock targets and files.

**Add a sticker or theme:** add it to `STICKERS` or `THEMES` in `game.js`. Ids must be unique.

**Add a saved field:** see [Saved data](#saved-data).

## Known limits

- **Shared origin:** the app runs on `davidjcrawford.github.io`, and every GitHub Pages project site of that account shares its storage. The old `/Mathu/` site reads the same saved progress. Any other Pages site on the account could too. A custom domain would isolate it.
- **The parent PIN is a light lock**, not security. It keeps a child out of the parent area, but it is stored in the profile and in backup files.
- **Restore isn't behind the PIN.** It always asks first, and the parent area can undo it.
- **Accessibility:** the app hasn't had a screen-reader pass. Modals don't trap focus, answer feedback isn't announced, and pinch-zoom is turned off to stop accidental zooming on the keypad.
- **Two windows during a lesson:** if another window saves while a lesson is open, the lesson's save wins when it finishes.
