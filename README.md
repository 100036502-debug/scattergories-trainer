# Scattergories Trainer

A single-page web app for practicing the two skills that win at Scattergories:
coming up with **lots** of answers fast, and coming up with **rare** ones.

Zero dependencies, zero build step. Open `index.html` in a browser (or serve the
folder with any static file server) and play.

## What it does

- **Faithful rules.** Random letters come from the official 20-letter dice set
  (A–P, R, S, T, W — never Q, U, V, X, Y, Z). 12 categories per round, 3-minute
  timer by default. Answers must start with the round letter; leading
  "A/An/The" don't count; in proper nouns **any** word matching is valid
  ("Harry S. Truman" is a valid S). No repeats within a round, blanks score 0.
- **Simulated table.** 1–10 opponents (default 5) across three skill tiers
  (casual / experienced / expert) submit answers when time runs out.
  Unique answers score 1 point; shared answers score 0.
- **Rarity.** Rare (0 opponents have it) / Uncommon (1) / Common (2–3 or more).
- **Alliteration bonus.** Extra words starting with the letter in a proper noun
  each add +1 ("Ronald Reagan" = 2 pts, "Hubert Horatio Humphrey" = 3 pts),
  auto-verified by the validator.
- **Referee / CHALLENGED flow.** Answers that pass the letter check but that the
  app can't confidently place in the category are flagged; the app explains its
  reasoning and accepts by default, with one-click accept/reject.
- **Five modes.** Solo round (pick letter + list), Standard game (3 rounds,
  cumulative score, win/loss vs the table), Sprint (6 categories, ≤90 s),
  Rare-hunter (shows the rarest answers you missed after every round), and
  Weakness drills ("drill my weakest categories" from lifetime stats).
- **Progress.** XP, 8 badges, fill rate / duplicate rate / rare rate per round,
  and per-category lifetime stats — all persisted in `localStorage`.

## Architecture

```
index.html              markup for the four screens + help overlay
css/style.css           dark theme, responsive layout, timer urgency states
js/
  data.js               the 8 category lists (12 categories each) + category pool
  answers-a.js          answer bank: people & places
  answers-b.js          answer bank: food & household
  answers-c.js          answer bank: science & nature
  answers-d.js          answer bank: entertainment & everyday misc
  validator.js          letter checking, article stripping, proper-noun rule,
                        alliteration bonus, duplicate keys   <- correctness lives here
  engine.js             dice letters, opponent simulation, rarity + scoring,
                        stats, XP, badges, weakness detection   <- simulation lives here
  app.js                modes, screens, timer, review flow, results rendering,
                        localStorage persistence
```

The tiered answer bank is the single source of truth for both the opponent
simulation and the coaching feedback. Every category entry has three tiers:

- `t1` — obvious answers everyone writes first (share them, score 0)
- `t2` — solid mid-tier answers
- `t3` — rare answers ("Aardvark", "Ackee") that actually win rounds

## Adding your own category lists

1. Open `js/data.js` and append a list (12 category names):

```js
{ name: "List 9 — mine", categories: [
  "Cheese", "Card game", "Weather word", /* ...12 total... */
]},
```

2. Give every **new** category an entry in an answer bank file
   (`js/answers-*.js`). Categories that already exist in the bank can be reused
   freely — the bank is keyed by category name:

```js
"Cheese": {
  t1: ["Cheddar", "Mozzarella", "Brie", /* ... */],
  t2: ["Gouda", "Manchego", "Havarti", /* ... */],
  t3: ["Aged Gouda", "Halloumi", "Taleggio", /* ... */]
}
```

3. Done. New lists appear automatically in the list picker; any category also
   joins the Endless-mode pool.

## Running locally

```bash
cd scattergories-trainer
python3 -m http.server 8000   # then visit http://localhost:8000
```

Opening `index.html` directly from disk also works — there are no fetches or
modules, just plain script tags.
