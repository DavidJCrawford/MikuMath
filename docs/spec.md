# MikuMath spec

A maths practice web app for one Year 6 student in Hamilton who starts Year 7 at Fairfield Intermediate in 2027. It covers **Years 5 to 9**, so it also suits any student from Year 4 up: the placement check finds where to start. The content follows the NZ Curriculum (see [research.md](research.md)).

Status key: ✅ built · 🟡 partly built · ⬜ not yet

## 1. Goals

1. **Close Year 5 and Year 6 gaps** before Year 7 starts (Feb 2027). ✅
2. **Keep pace with the Year 7 and Year 8 programmes**, so she's ahead of each twice-yearly school assessment (SMART or PAT). ✅
3. **Arrive at high school (2029) solid on Year 8 maths**, with a first look at Year 9. That's what entry and placement tests and the later numeracy standard check. ✅
4. **Make her want to come back**: short, fun sessions, streaks, collectibles and Hatsune Miku styling. ✅
5. **Keep it clean and simple**: big touch targets, one question at a time, no clutter. ✅

Not goals:
- Replacing her teacher.
- Teaching new topics from scratch with videos.
- Multiple users or accounts.
- A server.

## 2. Users

- **Student (main user):** about 11, on an **iPad** now and a **school Chromebook** from 2027, in the browser or as an installed app. Likes Hatsune Miku. Needs encouragement after mistakes, and short sessions.
- **Parent:** wants to see what she's practising, where she's struggling, and whether she's using it. Uses the PIN-protected Parent area on the same device.

## 3. Platform and technical decisions

| Decision | Choice | Why |
|---|---|---|
| Hosting | GitHub Pages from `main` in `DavidJCrawford/MikuMath` (public). The old `DavidJCrawford/Mathu` repo and site are left as they were | Free, static, no server |
| Stack | Plain HTML/CSS/ES modules, no build step | Nothing to maintain; edit and push |
| Target device | iPad (portrait and landscape) and Chromebook or laptop, 768–1366 px wide | Her devices. Tested on a MacBook too. Progress is per device and browser; move it with a backup file |
| Input | **On-screen keypad** (0–9 . − / ⌫ C), plus a hardware keyboard if attached | The iOS keyboard covers half the screen and offers letters. Keys are never dimmed, so the keypad never hints at the answer's sign or form |
| Storage | `localStorage` key `mathu.profile.v1`, auto-saved after every answer. The app asks for **persistent storage** (`navigator.storage.persist()`) so the browser won't clear it to free up space | Works offline. No account. Chrome grants persistence quietly (installed apps and well-used sites); Safari grants it to Home Screen apps |
| Backup | **Save backup** exports a JSON file through the share sheet ("Save to Files") or as a download, and records the date. **Restore** imports it, after cleaning every field (see the technical guide). The progress it replaces is kept, and the parent area can **Undo the last restore** | Safari clears a site's data after 7 days of Safari use without a visit, unless it is on the Home Screen. Home Screen apps keep separate storage from Safari, so progress moves across with a backup file |
| Offline | Service worker (network first, cache fallback after 4 s on a slow network; only good responses are cached) and a web app manifest. All modules, character art and icons are precached | Works without Wi-Fi once loaded; installable via "Add to Home Screen" |
| Sound | Web Audio synth chimes and chiptune songs, all made in code. Mute in settings | No audio files or licensing |
| Art | Hatsune Miku image credited to Crypton Future Media under the Piapro Character License (non-commercial fan use), plus 9 original characters from images supplied by the family. Each has a 256 px face portrait and 640 px full art (WebP, about 490 KB for all 20) in `assets/chars/` | She likes Miku. Credit line on the welcome and profile screens |

## 4. Content model

### 4.1 Levels (units)

| Level | Internal id | Matches | Skills |
|---|---|---|---|
| **Level 0** | `y5` | Year 5 · NZC Phase 2, Year 5 | 23 |
| **Level 1** | `y6` | Year 6 · End-of-Year-6 content (NZC Phase 2, Year 6) | 21 |
| **Level 2** | `y7` | Year 7 · NZC Phase 3, Year 7 teaching sequence | 22 |
| **Level 3** | `y8` | Year 8 · NZC Phase 3, Year 8 teaching sequence | 21 |
| **High School Ready** | `y9` | Year 9 preview (NZC Phase 4) plus entry-test mental maths | 15 |

The student sees **Level 0–3** and **High School Ready**, never school years, so a younger or older student isn't labelled by their year. Each level holds one school year's content; the parent area shows the matching year next to each level. The last is called High School Ready because it is a Year 9 preview, not the full Year 9 course. XP progress is called **rank** so it doesn't clash with these levels. Each section is grouped by strand: Number, Algebra, Measurement, Geometry, Statistics, Probability.

### 4.2 Skills

A **skill** is one focused topic, such as "Adding any fractions" or "Polygon angles". Each skill has:
- `id`, `unit`, `strand`, `icon`, `title`
- `curriculum`: the curriculum statement it covers, shown in the parent report
- `placement`: whether it's in the placement check
- `gen(difficulty)`: a function that makes a fresh random question at difficulty 1–3.

Questions are **generated**, not stored. She never runs out of practice, and she can't memorise answers.

The full skill list is in `js/gen/y6.js`, `y7.js`, `y8.js` and `y9.js`. Each line of the curriculum checklists in research.md maps to one or more generator sub-types.

### 4.3 Question format

```js
{
  type: 'num' | 'choice',
  prompt: 'HTML string',
  big: 'large maths expression (optional)',
  answer: Number,            // for num; display string for choice
  choices: ['…'],            // for choice
  check: fn(input) → bool,   // optional custom checker (fractions)
  answerText,                // how the answer is shown on a wrong attempt
  unit, pre,                 // labels around the answer box (cm², $, x =)
  hint,                      // a nudge, shown only if she taps 💡
  explain,                   // the worked solution, shown after a wrong answer
  visual,                    // optional SVG diagram
  tol,                       // optional tolerance for rounded answers
}
```

Answer checking:
- Numbers accept `0.5`, `.5` and `1/2` where the values are equal.
- Fraction questions can require **simplest form**, and can refuse decimals when a fraction is asked for.
- Rounded answers have a tolerance (e.g. circumference to 1 dp).

### 4.4 Diagrams

The diagrams are SVG, drawn in `js/visuals.js`:
- angles on a line and around a point
- triangles
- rectangles and right-angled triangles
- boxes and triangular prisms
- parallelograms and trapeziums
- parallel lines with a transversal
- a coordinate grid (1 or 4 quadrants)
- a number line
- circles and circle parts
- a compass rose
- regular polygons
- Pythagoras triangles

## 5. Learning design

### 5.1 Lessons

- A **lesson** is 8 questions on one skill. The first 2 are one level easier as a warm-up.
- A wrong answer shows the correct answer and a **worked explanation**. A fresh question of the same kind is then added to the end of the lesson (up to 4 retries). Only first attempts count toward the score.
- 💡 **Hint** is optional. It gives a strategy, not the answer.

### 5.2 Mastery (stars)

- Each skill has a level from 0 to 3 stars. A lesson runs at difficulty = level + 1.
- **80% or more** on a lesson earns the next star. Three stars means mastered.
- Recent accuracy (last 20 first attempts) is tracked per skill. Below 70% with at least 5 attempts marks the skill **"needs practice"** on the path and in the parent report.

### 5.3 Spaced review

- After each lesson, a skill is scheduled for review after 1, 3, 7, 14 then 30 days, based on its level and past reviews.
- **Review** mixes questions from skills that are due or weak, weakest first. Passing a review (≥80%) pushes the next review further out; failing pulls it closer.

### 5.4 Placement check

Works for any student from Year 4 up to the end of Year 8. It climbs one level at a time:

1. It starts with **Level 0**: one question (difficulty 2) from each of the level's 6 placement skills, spread across strands.
2. **4 or more right** passes the level, and the check moves up to the next one (Level 1, Level 2, Level 3, High School Ready).
3. Fewer than 4 right stops the check. That level is where she starts.

So it takes 6 to 30 questions, and a student is never given more than one level of questions that are too hard.

Starting stars:
- **Levels passed:** placement skills she got right ★★; skills that weren't tested ★ (spaced review checks them soon); placement skills she missed stay unstarted, so they come first.
- **The level she stopped in:** placement skills she got right ★. The rest are unstarted.
- **Levels above:** untouched.

The result ("You're starting in Level 2") shows on the results screen and is saved as `startUnit`. It can be re-run any time from Practise or the Parent area.

| Level | Placement skills |
|---|---|
| Level 0 | numbers to a million, times tables to 12, tenths and hundredths, parts of amounts, perimeter/area, angle types |
| Level 1 | order of operations, multiply and divide, decimals, percentages, missing numbers, angles |
| Level 2 | integers, HCF and LCM, adding fractions, percentages, equations, angles and parallel lines |
| Level 3 | negative integers, multiplying fractions, ratio, equations, expand and factorise, polygon angles |
| High School Ready | powers, integer × ÷, dividing fractions, percentage multipliers, harder equations, Pythagoras |

### 5.5 Fact warm-up (times tables without rote)

- 10 quick ×/÷ facts (2–12), **weighted toward facts she gets wrong or answers slowly**. ×10 facts are rarer. Up to 4 missed facts are re-asked at the end.
- Untimed: there's no clock. Answer speed is recorded quietly per fact (under about 3.5 s counts as fast) and slow facts come up more often.
- A miss shows a **strategy** instead of "just remember it":
  - ×4: double, double again
  - ×9: ×10 then take one away
  - ×6: 5 lots plus 1 more
  - and similar for the others.
- Speed and accuracy per fact feed a 12 × 12 heat-map in the Parent area.
- Finishing a warm-up unlocks **one game of Star Blaster** (5.7).

### 5.6 Mixed challenge

12 questions from across a level, at each skill's current level. Good practice before a school assessment.

### 5.7 Star Blaster (mini game after the Fact warm-up)

A colourful retro space shooter in original pixel art (`js/arcade.js`), played full screen from the warm-up results.

- **Megabombs:** one for each warm-up fact right first time (0–10). A megabomb clears every enemy and enemy shot on screen with a flash and shockwave, and scores them all.
- **Play:** 5 rows × 8 enemies march side to side and drop at the edges, speeding up as they thin out; the lowest enemy in a random column fires back. A rainbow saucer crosses the top every 14–24 s for 100–300 points. Each wave starts lower and faster.
- **Scoring:** 10–50 per enemy by row (+5 per wave), +100 × wave for clearing a wave. 3 lives, an extra life every 2,000 points (up to 5). Game over when lives run out or the enemies reach the ship.
- **Controls:** ◀ ▶ or A / D, Space to fire (hold for auto-fire), B for a megabomb, Esc or ⏸ to pause; on a touchscreen, on-screen buttons or drag on the playfield to steer and fire. Pauses when the tab is hidden.
- **High score:** saved in the profile (`arcade: { best, plays }`) and shown on the start screen, the game-over screen and the warm-up results.
- **One game per warm-up**, so the game stays a reward for practice.

### 5.8 Star Cruiser (mini game after the daily goal)

A cave-flying game in the same retro pixel style as Star Blaster (`js/cruiser.js`). The ship flies through a moon cave with stalactites hanging from the roof and stalagmites rising from the floor.

- **When:** one flight a day, once the daily goal is met. It is offered on the results screen of the lesson that met the goal, and as a **Star Cruiser unlocked!** banner under the home cards until it has been played that day.
- **Play:** tap, click, Space or ↑ thrusts the ship up; gravity pulls it down. Pairs of rock spikes scroll in from the right with a gap between them. The cave roof and floor are jagged and also count as hits. Crystals sometimes float in the gaps.
- **Lives:** a fixed 3, with no extra lives. Each hit costs a life: a short pause (0.7 s) shows the lives left, then the ship reappears in the next gap and blinks for 1.6 s so it can fly clear. The third hit ends the game.
- **Harder as it goes:** every rock passed makes the cave faster (118 → 255), the gaps narrower (172 → 104) and the rocks closer together (265 → 165), and the gaps can jump further up or down. Every 10 rocks is a new **zone** with a new colour (Crystal Cave, Pink Grotto, Ice Tunnel, Glow Mine, Gold Cavern, Lava Deep, then round again); from zone 3 most rocks also sway up and down, more in each zone.
- **Scoring:** 10 per rock passed, 25 per crystal.
- **Controls:** tap/click anywhere on the cave or the big ▲ FLY button, Space / ↑ / W on a keyboard, Esc or ⏸ to pause. Pauses when the tab is hidden.
- **High score:** saved in the profile (`cruiser: { best, plays, day }`, where `day` is the last day flown) and shown on the start and game-over screens and the results card.

## 6. Gamification

| Element | Rule |
|---|---|
| **XP** | 10 per correct first attempt, +10 for finishing a lesson, +10 for a perfect lesson, up to +10 combo bonus |
| **Ranks** | XP needed per rank grows (60 + 40 × rank). Shown as "⭐ Rank N" in the top bar |
| **Daily goal** | 30 / 50 / 80 / 120 XP (default 50, about 10 minutes). Progress ring on the home screen |
| **Streak** 🔥 | +1 for each day the goal is met. **Streak freeze** 🧊: start with 1, earn 1 every 7 days (max 3); covers one missed day |
| **Music notes** 🎵 | Currency: +1 per correct answer, +5 per lesson, +20 for the daily goal, +15 per quest |
| **Daily quests** | The same 3 every day, in this order: **Do a Fact warm-up**, **Finish 2 lessons** (skill lessons or mixed challenges), **Finish a Review lesson**. They can be done in any order; each is worth 15 notes |
| **Combo** | Counter after 2 right in a row; chime at every 5 |
| **Stickers** | 48 original music and stage stickers in 4 rarities (common, rare, epic, legendary). One is guaranteed for a star level-up or a perfect lesson, 40% chance otherwise if she got at least half right. Locked ones can be bought with notes (40 / 90 / 180 / 400) |
| **Stage themes** | 10 colour themes (Classic Teal free; Sakura, Midnight Live, Citrus Pop, Snow Miku, Ocean Breeze, Lavender Dream, Mint Choc Chip, Sunset Stage, Cherry Pop bought with notes) |
| **Characters** | 10 stage partners, the **Starlight Crew** of Lumina City. Miku is free; after her they alternate boy, girl, boy… and unlock in that order by lessons finished (lifetime count, including placement): Haru 3, Yuki 8, Kenji 15, Suki 25, Ryo 40, Lyra 60, Jun 85, Zuzu 115, Dex 150. Each has a role and a short PG backstory that links to the others (siblings Kenji and Suki, sisters Lyra and Zuzu, cousins Haru and Dex, rival band Midnight Echo with Ryo and Jun). Tap an unlocked portrait for full art and story. The chosen partner appears on the home greeting, beside every question, on the profile and on the results screen |
| **Songs** | 12 original chiptune clips (6–17 s), composed for MikuMath and played by a small Web Audio sequencer (square lead, triangle bass, noise drums). Bought with notes or unlocked by a milestone (stars, streak, rank, lessons finished, or ★★ on every skill in a level). The chosen **victory song** plays at the end of each lesson when sound is on |
| **Unlock rules** | A milestone reward is granted automatically when earned (checked after each lesson and on opening Rewards) and announced on the results screen. Locked items show the target and a progress bar |
| **Celebrations** | Confetti of music notes, the bouncing stage partner on the results screen, the victory song, sticker spin-in |

Tone: always encouraging. Wrong answers get messages like "Close! Have a look at why." There are no lives or hearts, and no penalty for mistakes beyond not earning the star.

## 7. Screens

1. **Welcome:** Miku, name, daily goal, restore from backup, then the placement check offer.
2. **Learn (home):**
   - greeting card: the chosen partner's portrait, a speech bubble, and an **Up next** button showing the next skill's icon and name with Continue (weak skills first, then the first unstarted one in level order)
   - **Today** card: daily goal ring (XP of goal, turns green with "Goal met") beside today's 3 quests, each with a progress bar and note reward; each quest has a **Go** button until it is done: warm-up and review start straight away; "Finish 2 lessons" opens the level holding the Up next skill, scrolls to its card and pulses it. On phones the ring sits above the quests
   - **Star Cruiser unlocked!** banner once the daily goal is met, until she has flown that day
   - placement banner, if not done yet
   - one **safety banner** at most, with ✕ for "not now": on iPad/iPhone in a browser tab, **Add MikuMath to your Home Screen** (Show me opens the guide; ✕ hides it for 7 days); in Chrome when it offers to install, **Install MikuMath as an app**; otherwise, after 3 lessons, **Time to save a backup** when there has been none for 7 days (✕ hides it for 3 days)
   - **Home Screen guide** (modal): 1 save a backup (only if there is progress), 2 tap Share, 3 tap Add to Home Screen, 4 open MikuMath from the Home Screen and restore the backup
   - in a Home Screen app with no profile yet, the welcome screen opens with **Moving from Safari?** and a Restore button
   - **Your levels:** the five levels (Level 0 to High School Ready) as colour-coded bars showing skills started, how many need practice, stars and a progress bar. Tapping a bar opens or closes it; the level holding the next skill starts open, the rest closed
   - inside an open level, compact skill cards grouped by strand: icon, title and a status (gold ★ stars, "Needs practice", "Up next" with a pulse, or "New"), then a mixed challenge button for that level
3. **Lesson:**
   - top row: round quit button, progress bar, "3 / 10" question count (not shown in the placement check), and a combo chip from ×2
   - question card: partner avatar, skill name (and a "Try again" chip on re-asked questions), the question, any big expression in a tinted panel, diagram, and the hint once asked for
   - answer card: answer box and keypad, or choice buttons
   - full-width footer: Hint and Check; after checking it turns green or pink with a ✓ or ✗ badge, the answer and explanation, and Continue
   - on wide landscape screens the two cards sit side by side; otherwise they stack
4. **Results:** partner portrait, a headline and a line matched to the score; four stat tiles (correct, XP, notes, time); one card listing anything earned (daily goal and streak, rank-up, completed quests, new characters or songs, new sticker); the Star Blaster card after a Fact warm-up; the Star Cruiser card when the lesson met the daily goal; Continue, plus Try again if under 80%. Fits on one phone screen.
5. **Practise:** two feature cards side by side, **Fact warm-up** (10 facts, Star Blaster best score) and **Review** (skills due, or "All caught up"; quieter button when nothing is due); a **Mixed challenge** grid with one colour-coded tile per level showing skills, stars and a progress bar; a low-key **Placement check** row at the bottom (shows the starting level and offers Retake).
6. **Rewards:** a segmented tab bar (Stickers, Characters, Songs, Themes). Each tab opens with a strip showing how many are collected, with a progress bar. **Stickers:** grid with a rarity-coloured edge; locked ones are dashed silhouettes showing their price. **Characters:** portrait cards with Choose, "Your partner" or the unlock target. **Songs:** two-column cards with a round ▶ button, Use / price / unlock progress, and "Victory song" on the chosen one. **Themes:** cards with a mini preview of the app in that theme's colours, and Use or a price.
7. **Me:**
   - header card: partner portrait, name, rank chip, XP total and progress to the next rank
   - four stat tiles: day streak (and best), streak freezes, right answers (and lessons), accuracy (and answers)
   - **Settings:** sound switch and daily goal (30 / 50 / 80 / 120)
   - **Keeping progress safe:**
     - **Backup file:** when the last backup was saved, an "Up to date" or "Due" chip (due after 7 days), Save and Restore
     - **On this device:** "Protected" when the browser has granted persistent storage, otherwise "Not protected" with a line on why
     - **Add to Home Screen** (iPad/iPhone, Show me) or **Install the app** (Chrome/Chromebook, opens Chrome's Install dialog) while not running as an app; "Installed" once it is
   - Parent area row
   - Miku credit
8. **Parent area** (4-digit PIN set on first use):
   - PIN pad: four dots that fill as digits are typed, a shake on a wrong PIN, and Cancel
   - header with Done; four stat tiles for the last 7 days: minutes, days practised, questions, accuracy
   - **Last 14 days:** a bar per day with weekday and date, minutes above each bar; full teal when the daily goal was met, light teal when she practised; today outlined
   - **Needs attention:** skills under 70% recent accuracy, or a "nothing needs extra practice" row
   - **Times-table fluency** heat-map with a colour legend
   - **All skills:** one row per level (colour dot, school year, skills started, stars) that opens to a table grouped by strand: stars, recent accuracy, answers and last practised, plus the curriculum line. On phones the table shows skill, stars and accuracy only
   - **Settings:** change PIN, re-run placement, reset all progress

## 8. Data stored on the device

`localStorage['mathu.profile.v1']` holds:

```js
{
  version: 1, name, created, xp, notes, dailyGoal,
  streak: { count, last, best, freezes },
  days: { 'YYYY-MM-DD': { xp, seconds, correct, answered, goalPaid } },
  skills: { [id]: { level, attempts, correct, recent: [0|1…20], last, due, reviews } },
  facts: { 'axb': { seen, wrong, ms } },
  collection: [stickerId | 'theme:id' | 'char:id' | 'song:id'], equipped: { theme, char, song },
  quests: { date, v, list: [{ kind, text, target, progress, done, reward }] },
  placementDone, startUnit, settings: { sound }, parent: { pin }, lessons (lifetime count), arcade: { best, plays }, cruiser: { best, plays, day }, history: [last 100 lessons], lastBackup: 'YYYY-MM-DD', snooze: { install, backup }
}
```

Time on task counts each question's time, capped at 90 s, so idle time is mostly excluded. Time in a lesson she leaves early still counts.

The daily-goal reward (+20 notes and the streak) is paid once a day, when today's XP first reaches the goal; `goalPaid` records it. Changing the goal mid-day can pay it (lowering it below today's XP) but never pays it twice.

Saved data is cleaned by `store.sanitise()` every time it is loaded or restored: unknown fields are dropped, numbers are clamped, ids and dates must match their patterns, and text can't contain HTML. A backup restore also keeps the replaced profile under `mathu.profile.v1.before-restore` until it is undone or replaced by the next restore.

## 9. Quality checks

See [technical.md](technical.md#testing) for how to run them.

- **Question generators** (`npm run test:generators`): **400 questions per skill per difficulty** (about 122 000), each checked for:
  - no `undefined`, `NaN` or `Infinity` in the text
  - numeric answers that are finite and accepted when typed back
  - fraction checkers that accept their own canonical answer
  - multiple-choice answers among the choices, with no duplicates
  - a hint on every typed question
  - 8 questions in every lesson, and 6 placement skills per level.
- **Unit tests** (`npm run test:unit`, 61 tests): answer parsing and number formatting; saving, loading, cleaning and restoring profiles (including hostile backup files); XP, ranks, daily goal, streaks, freezes (including across a daylight-saving change), quests, stickers and unlock rules; stars, spaced review, placement and the next skill; fact strategies and hints; song notation; catalogue rules; the offline file list.
- **End-to-end tests** (`npm run test:e2e`, 21 tests × 3 devices): the real app in Chromium at Chromebook size (1366 × 650) and WebKit as an iPad and an iPhone. They cover first visit, placement, skill lessons (right and wrong answers, retries, keyboard), quitting, warm-up and Star Blaster, review, the quest Go buttons, the daily goal and Star Cruiser, buying a theme, saving and restoring a backup, a hostile backup, the parent PIN and Undo restore. Every test fails on any error in the page, and every screen is checked for sideways overflow.
- **CI:** GitHub Actions runs all three on every push and pull request.

## 10. Roadmap / ideas

- ⬜ Year 9 annual-plan ordering, once the Ministry's Word file is reviewed.
- ⬜ Statistics questions that read a bar or dot plot, not just lists and tables.
- ⬜ "Exam mode": a timed 20-question mixed test, PAT/entry-test style, with a printable result for the parent.
- ⬜ Drag-to-order questions (ordering fractions, decimals, integers).
- ⬜ Draw-on-the-question scratchpad (Apple Pencil) for working.
- ⬜ Weekly summary on the Parent page that can be exported as an image.
- ⬜ Seasonal sticker and theme sets.
- ⬜ Song player that loops a chosen track as background music while practising (off by default).

## 11. Changelog

- **2026-12-12:** Moved to the new **DavidJCrawford/MikuMath** repo (public, GitHub Pages at /MikuMath/). Both addresses are on the same origin (`davidjcrawford.github.io`) and use the same storage key, so in the same browser her progress is already there at the new address. A Home Screen app keeps its own storage, so moving one means saving a backup in the old app, adding the new address to the Home Screen and restoring. The service worker's cache is now named `mikumath-vN` and only deletes its own old versions, so it never clears the old site's offline copy. Code review fixes:
  - Saved data and backup files are cleaned on load and restore, so a damaged or hand-edited file can't inject HTML or stop the app from opening. The parent area can undo the last restore.
  - Daily goal: lowering it mid-day now counts, and raising it again can't pay the reward twice. A streak freeze now works even if the app stayed open over the missed day, and across daylight-saving changes.
  - Reviews score each skill on its own answers, not the whole lesson's.
  - A missed warm-up fact is asked again (was a random new one).
  - New parent PINs are typed twice. Themes ask before spending notes, like songs and stickers.
  - Songs stay silent when sound is off; the song ■ button resets when switching tabs.
  - Sound setting and streak are applied after a restore or a new profile, not just on reload.
  - Time in a lesson she leaves early counts towards the parent chart.
  - Two windows on one device no longer overwrite each other's progress.
  - Service worker: only good responses are cached, the page fallback is only for pages, slow networks fall back to the cache after 4 s, and character art and icons are precached.
  - Added unit tests, end-to-end tests on three devices, CI and a technical guide.
- **2026-12-12:** Renamed the app **MikuMath** (her choice): wordmark, welcome, page title, Home Screen name, backup file names and the first song. The repo, the web address and the saved-data key (`mathu.profile.v1`) keep the old name, so nothing is lost and old backup files still restore.
- **2026-12-12:** Keeping progress safe: asks the browser for persistent storage; tracks the last backup and reminds after 7 days; Home Screen guide for iPad/iPhone and an Install button for Chrome; Me screen shows backup, protection and install status; welcome screen in a Home Screen app offers to restore.
- **2026-12-12:** "Finish 2 lessons" quest gets a Go button that scrolls to the Up next skill.
- **2026-12-12:** Added **Star Cruiser** (5.8), a cave-flying mini game unlocked once a day by the daily goal. Daily quests are now the same three in a set order (warm-up, 2 lessons, review), with Go buttons for the warm-up and review. Only skill lessons and mixed challenges count towards "Finish 2 lessons".
- **2026-12-12:** Parent area tidied: PIN dots and Cancel, stat tiles including days practised, labelled 14-day chart, legend for the heat-map, collapsible skills report grouped by strand, settings rows with descriptions.
- **2026-12-12:** Lesson and results screens tidied: question and answer cards, question count, full-width feedback footer with ✓/✗ badge; results stat tiles (now with time), one earned-items list and a compact Star Blaster card.
- **2026-12-12:** Rewards, Me and Learn tidied to match: Rewards tab bar, collected strips and card grids (theme previews, song cards); Me header, stat tiles and grouped settings; Learn levels open and close, compact skill cards with clear status. Service worker revalidates every file so a release never mixes old and new files.
- **2026-12-12:** Practise screen tidied: feature cards for warm-up and review, level tiles for mixed challenges, placement moved to a small row at the bottom.
- **2026-12-12:** Home hero tidied: aligned greeting and Today cards, Up next button that never wraps its label, clearer daily goal ring and quest rows, compact phone layout.
- **2026-12-12:** Fact warm-up is 10 facts (was 15) and its description no longer claims two minutes. New Star Blaster mini game after each warm-up, with megabombs earned by right answers and a saved high score.
- **2026-12-12:** Sections renamed Level 0–3 and High School Ready (school years shown only to parents); XP levels renamed ranks; the whole-level unlock rule is now `mastered`.
- **2026-12-12:** Characters replaced with the Starlight Crew: 10 characters from supplied art, face portraits, profile view with backstory, unlock in boy/girl order by lifetime lessons (new `lessons` counter, since history keeps only the last 100).
- **2026-12-12:** v1. Research for Years 5–9; 102 skills in 5 year sections (Year 5 to High School Ready); lessons, review, a climbing placement check (Year 5 upwards), fact warm-up, mixed challenge; XP, streaks, quests; Rewards with stickers, characters, songs and themes; parent area; backup and restore; offline PWA; GitHub Pages.
