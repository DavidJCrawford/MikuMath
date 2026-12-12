# MikuMath 🎵

[![Tests](https://github.com/DavidJCrawford/MikuMath/actions/workflows/test.yml/badge.svg)](https://github.com/DavidJCrawford/MikuMath/actions/workflows/test.yml)

**A maths practice app for NZ Years 5 to 9, with streaks, songs, stickers and a Hatsune Miku look.**

**▶ Play it:** https://davidjcrawford.github.io/MikuMath/

MikuMath was made for one student getting ready for intermediate school, and named by her. It works through the NZ Curriculum one level at a time, from Year 5 to a Year 9 preview, and makes daily practice something to look forward to. It runs in the browser on an iPad, a Chromebook or a laptop, works offline, and needs no account.

## What's in it

**Maths**

- **102 skills in 5 levels.** Level 0 to Level 3 cover Years 5 to 8, and **High School Ready** previews Year 9. She sees levels, not school years. The skills follow the refreshed NZ Curriculum (*Te Mātaiaho*, Mathematics and statistics).
- **New questions every time.** Questions are generated, not stored. Every question has a hint that nudges without giving the answer away, and a worked explanation afterwards.
- **A placement check** starts at Level 0 and moves up a level each time she does well, so she skips what she already knows.
- **Stars and spaced review.** Each skill earns up to three stars, then comes back for review at growing intervals so it sticks.
- **A Fact warm-up** for times tables and division that teaches strategies ("double, then double again") instead of rote, and targets the facts she finds slow or hard.
- **Mixed challenges** across a whole level.

**Motivation**

- XP and ranks, a daily goal, streaks with freezes, and three daily quests.
- **Rewards:** 48 stickers, 10 characters (the Starlight Crew), 12 original chiptune songs and 10 colour themes, earned with music notes and milestones.
- **Star Blaster**, a retro space shooter after each Fact warm-up, where right answers become screen-clearing megabombs.
- **Star Cruiser**, a cave-flying game unlocked once a day by meeting the daily goal. It gets faster and narrower the further you fly.

**For parents** (behind a PIN)

- Time spent, days practised, questions answered and accuracy for the last 7 days, with a 14-day chart.
- Skills that need attention, a times-table heat-map, and every skill reported against the curriculum.
- Settings, backups, and an undo for a mistaken restore.

**Keeping progress safe**

- Progress saves on the device after every answer. Nothing is sent anywhere.
- **Save backup** puts a file in the Files app, and reminds you when it's been a week.
- The app asks the browser to keep its data, and shows how to add it to the Home Screen, where Safari keeps it for good.

## Using it

**iPad or iPhone:** open the link in Safari, then tap Share → **Add to Home Screen**. It then opens full screen and works offline. A Home Screen app keeps its own storage, separate from Safari, so use one or the other, or move progress across with a backup file.

**Chromebook or laptop:** open the link in Chrome and use the install button in the address bar (or ⋮ → Cast, save and share → Install page as app).

## Development

It's a static site with no build step: HTML, CSS and JavaScript modules, served as they are by GitHub Pages.

```bash
npm start
```

Then open http://localhost:8765.

### Tests

```bash
npm install
```

```bash
npx playwright install chromium webkit
```

```bash
npm run test:all
```

| Suite | Command | What it checks |
|---|---|---|
| Unit | `npm run test:unit` | 61 tests of the logic: answers, saving and cleaning data, XP, goal, streaks, quests, stars, review, placement, facts, songs and catalogues |
| Question generators | `npm run test:generators` | About 122 000 generated questions: each one answerable, with a hint, sensible choices and clean text |
| End-to-end | `npm run test:e2e` | 21 journeys through the real app on a Chromebook, an iPad and an iPhone (Chromium and WebKit) |

GitHub Actions runs all three on every push and pull request.

### Docs

- [docs/technical.md](docs/technical.md): how the app is built, how to change it, testing and releasing.
- [docs/spec.md](docs/spec.md): what the app does and why, kept up to date with a changelog.
- [docs/research.md](docs/research.md): what NZ students should know at the start of Years 6, 7, 8 and 9, with sources.

To see a sample question from every skill, open `tests/gallery.html` (add `?visual=1` for questions with diagrams).

## Credits

Hatsune Miku art © Crypton Future Media, INC. ([piapro.net](https://piapro.net)), used as non-commercial fan content under the Piapro Character License. The other nine characters are original, from art supplied by the family, and all the songs are original to MikuMath. MikuMath is a personal learning project and is not affiliated with Crypton.
