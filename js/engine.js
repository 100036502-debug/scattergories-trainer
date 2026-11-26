/* Scattergories Trainer — game engine.
   Everything here is data + rules; no DOM. UI lives in app.js.

   Contents:
     - The official 20-letter dice set (never Q, U, V, X, Y, Z)
     - Simulated opponents (1-10, three skill tiers) driven by the tiered answer bank
     - Rarity scoring: Rare (0 opponents) / Uncommon (1) / Common (2-3 or more)
     - Round scoring incl. alliteration bonuses and duplicate detection
     - Session stats, XP and badge logic
     - Weakness detection for drill mode */
window.ST_ENGINE = (function () {
  "use strict";

  /* Official Scattergories dice letters — Q, U, V, X, Y, Z never appear. */
  const DICE_LETTERS = ["A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","R","S","T","W"];

  const SKILLS = {
    casual:      { label: "Casual",      fill: 0.50, weights: [0.72, 0.24, 0.04] },
    experienced: { label: "Experienced", fill: 0.78, weights: [0.50, 0.40, 0.10] },
    expert:      { label: "Expert",      fill: 0.92, weights: [0.18, 0.50, 0.32] }
  };

  const DIFFICULTIES = {
    easy:     { label: "Easy table",     mix: [0.70, 0.30, 0.00] },
    balanced: { label: "Balanced table", mix: [0.40, 0.40, 0.20] },
    hard:     { label: "Tough table",    mix: [0.10, 0.45, 0.45] }
  };

  const OPPONENT_NAMES = [
    "Alex","Bree","Cody","Dana","Eli","Fern","Gus","Hana","Ivan","Jules",
    "Kai","Lena","Milo","Nora","Omar","Pia","Ravi","Sana","Tess","Wade"
  ];

  function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function randInt(n) { return Math.floor(Math.random() * n); }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function weightedTier(weights) {
    const r = Math.random();
    if (r < weights[0]) return "t1";
    if (r < weights[0] + weights[1]) return "t2";
    return "t3";
  }

  function randomLetter(exclude) {
    const pool = exclude && exclude.length
      ? DICE_LETTERS.filter(l => exclude.indexOf(l) === -1)
      : DICE_LETTERS;
    return rand(pool.length ? pool : DICE_LETTERS);
  }

  function makeOpponents(count, difficulty) {
    const mix = (DIFFICULTIES[difficulty] || DIFFICULTIES.balanced).mix;
    return shuffle(OPPONENT_NAMES).slice(0, count).map(name => {
      const r = Math.random();
      const skill = r < mix[0] ? "casual" : (r < mix[0] + mix[1] ? "experienced" : "expert");
      return { name, skill };
    });
  }

  function bankFor(category) {
    return (window.ST_ANSWERS && window.ST_ANSWERS[category]) || { t1: [], t2: [], t3: [] };
  }

  /* Is this answer already known for this category (any tier)? */
  function knownAnswer(category, raw) {
    const key = window.ST_VALIDATOR.normalizeKey(raw);
    if (!key) return false;
    const b = bankFor(category);
    for (const tier of ["t1", "t2", "t3"]) {
      for (const a of (b[tier] || [])) {
        if (window.ST_VALIDATOR.normalizeKey(a) === key) return true;
      }
    }
    return false;
  }

  /* Three example answers from other tiers, to teach better plays. */
  function examplesFor(category, excludeKey, n) {
    const b = bankFor(category);
    const out = [];
    for (const tier of ["t2", "t3", "t1"]) {
      const pool = shuffle((b[tier] || []).filter(a => window.ST_VALIDATOR.normalizeKey(a) !== excludeKey));
      for (const a of pool) {
        if (out.length >= n) break;
        if (out.indexOf(a) === -1) out.push(a);
      }
      if (out.length >= n) break;
    }
    return out;
  }

  /* Simulate every opponent answering every category for a round.
     Opponents only submit answers that pass the letter check (same rules as the
     player: article stripping + the lenient proper-noun rule). Opponents MAY
     share answers — that is exactly what creates Common/Uncommon. */
  function generateOpponentRound(categories, letter, opponents) {
    const perOpp = {};
    for (const opp of opponents) {
      const taken = new Set(); // an individual opponent never repeats itself
      const answers = {};
      for (const cat of categories) {
        const sk = SKILLS[opp.skill];
        let ans = "";
        if (Math.random() < sk.fill) {
          const tier = weightedTier(sk.weights);
          const order = [tier, "t2", "t1", "t3"];
          for (const t of order) {
            const avail = (bankFor(cat)[t] || []).filter(a =>
              window.ST_VALIDATOR.check(a, letter).ok &&
              !taken.has(window.ST_VALIDATOR.normalizeKey(a)));
            if (avail.length) { ans = rand(avail); break; }
          }
        }
        answers[cat] = ans;
        if (ans) taken.add(window.ST_VALIDATOR.normalizeKey(ans));
      }
      perOpp[opp.name] = answers;
    }
    return perOpp;
  }

  function rarityOf(count) {
    if (count === 0) return "Rare";
    if (count === 1) return "Uncommon";
    return "Common";
  }

  /* Score one round for the player.
     playerAnswers: { category: rawText }
     opponentAnswers: { name: { category: rawText } }
     Row statuses: valid | wrong-letter | duplicate | blank | rejected */
  function scoreRound(categories, letter, playerAnswers, opponentAnswers) {
    const V = window.ST_VALIDATOR;
    const oppCount = {};
    for (const name in opponentAnswers) {
      for (const cat of categories) {
        const a = ((opponentAnswers[name][cat]) || "").trim();
        if (!a) continue;
        const k = cat + "::" + V.normalizeKey(a);
        oppCount[k] = (oppCount[k] || 0) + 1;
      }
    }

    const seen = new Set();
    return categories.map(cat => {
      const raw = ((playerAnswers[cat]) || "").trim();
      const row = {
        category: cat, raw,
        status: "blank", rarity: "\u2014", points: 0, matches: 0,
        allitBonus: 0, opponentsWith: null, examples: [], challenge: false, key: ""
      };
      if (!raw) return row;

      const c = V.check(raw, letter);
      row.matches = c.matches;
      if (!c.ok) { row.status = c.reason; return row; }

      const kk = cat + "::" + c.key;
      // Official rule: the same word cannot be used twice in a round, even for
      // different categories — duplicates are checked round-wide.
      if (seen.has(c.key)) { row.status = "duplicate"; return row; }
      seen.add(c.key);

      row.key = c.key;
      row.status = "valid";
      row.challenge = !knownAnswer(cat, raw);

      const others = oppCount[kk] || 0;
      row.opponentsWith = others;
      row.rarity = rarityOf(others);
      row.allitBonus = V.alliterationBonus(c);
      row.points = others === 0 ? 1 + row.allitBonus : 0;
      row.examples = examplesFor(cat, c.key, 3);
      return row;
    });
  }

  /* Each opponent scores 1 point per answer that nobody else at the table has.
     Used for the win/loss announcement at the end of a game. */
  function opponentTotals(categories, playerAnswers, letter, opponentAnswers) {
    const V = window.ST_VALIDATOR;
    const counts = {};
    const add = (who, cat, a) => {
      if (!a) return;
      const key = V.normalizeKey(a);
      if (!key) return;
      const k = cat + "::" + key;
      (counts[k] = counts[k] || []).push(who);
    };
    for (const cat of categories) {
      const raw = ((playerAnswers[cat]) || "").trim();
      if (raw && V.check(raw, letter).ok) add("YOU", cat, raw);
    }
    for (const name in opponentAnswers) {
      for (const cat of categories) {
        add(name, cat, ((opponentAnswers[name][cat]) || "").trim());
      }
    }
    const totals = {};
    for (const name in opponentAnswers) totals[name] = 0;
    for (const k in counts) {
      if (counts[k].length === 1) {
        const who = counts[k][0];
        if (who !== "YOU" && totals[who] !== undefined) totals[who] += 1;
      }
    }
    return totals;
  }

  function roundStats(rows) {
    const total = rows.length;
    const nonBlank = rows.filter(r => r.raw).length;
    const valid = rows.filter(r => r.status === "valid").length;
    const dups = rows.filter(r => r.status === "duplicate").length;
    const rare = rows.filter(r => r.rarity === "Rare").length;
    const uncommon = rows.filter(r => r.rarity === "Uncommon").length;
    const bestAllit = rows.reduce((m, r) => Math.max(m, r.allitBonus), 0);
    const bestAllitRow = rows.find(r => r.allitBonus === bestAllit && bestAllit > 0) || null;
    return {
      total, nonBlank, valid, rare, uncommon, dups, bestAllit, bestAllitRow,
      fillRate: total ? nonBlank / total : 0,
      dupRate: nonBlank ? dups / nonBlank : 0,
      rareRate: valid ? rare / valid : 0,
      score: rows.reduce((s, r) => s + r.points, 0)
    };
  }

  function xpForRound(rows, stats) {
    const allit = rows.reduce((s, r) => s + r.allitBonus, 0);
    return stats.score * 5 + stats.rare * 10 + allit * 10;
  }

  const BADGES = [
    { id: "first-round",    name: "Opening Move",   desc: "Finish your first round." },
    { id: "rare-air",       name: "Rare Air",       desc: "5 Rare answers in a single round." },
    { id: "clean-sweep",    name: "Clean Sweep",    desc: "3 rounds in a row with zero blanks." },
    { id: "tongue-twister", name: "Tongue Twister", desc: "Score a 3-point alliteration answer." },
    { id: "rare-hunter",    name: "Rare Hunter",    desc: "25 Rare answers lifetime." },
    { id: "high-roller",    name: "High Scorer",    desc: "15+ points in a single round." },
    { id: "marathon",       name: "Marathoner",     desc: "Play 25 rounds lifetime." },
    { id: "perfect",        name: "Perfect Round",  desc: "Fill every category, every answer unique." }
  ];

  function evaluateBadges(profile, currentRoundRows) {
    const earned = [];
    const has = id => profile.badges.indexOf(id) !== -1;
    if (!has("first-round") && profile.roundsPlayed >= 1) earned.push("first-round");
    if (currentRoundRows) {
      const rareInRound = currentRoundRows.filter(r => r.rarity === "Rare").length;
      const roundScore = currentRoundRows.reduce((s, r) => s + r.points, 0);
      if (!has("rare-air") && rareInRound >= 5) earned.push("rare-air");
      if (!has("tongue-twister") && currentRoundRows.some(r => r.points >= 3)) earned.push("tongue-twister");
      if (!has("high-roller") && roundScore >= 15) earned.push("high-roller");
      if (!has("perfect") && currentRoundRows.length > 0 && currentRoundRows.every(r => r.status === "valid")) earned.push("perfect");
    }
    if (!has("clean-sweep") && (profile.zeroBlankStreak || 0) >= 3) earned.push("clean-sweep");
    if (!has("rare-hunter") && (profile.rareLifetime || 0) >= 25) earned.push("rare-hunter");
    if (!has("marathon") && profile.roundsPlayed >= 25) earned.push("marathon");
    return earned;
  }

  /* Weakest categories by lifetime stats: low fill, low rare rate, high duplicate rate.
     Used by Weakness-drill mode. */
  function weakestCategories(profile, n) {
    const stats = profile.catStats || {};
    return Object.keys(stats)
      .map(cat => {
        const s = stats[cat];
        const fill = s.attempts ? s.filled / s.attempts : 0;
        const rareRate = s.filled ? s.rare / s.filled : 0;
        const dup = s.filled ? s.dup / s.filled : 0;
        const weakness = 2 * (1 - fill) + (1 - rareRate) + dup;
        return { cat, weakness, attempts: s.attempts };
      })
      .filter(x => x.attempts >= 1)
      .sort((a, b) => b.weakness - a.weakness)
      .slice(0, n)
      .map(x => x.cat);
  }

  return {
    DICE_LETTERS, SKILLS, DIFFICULTIES, OPPONENT_NAMES,
    rand, shuffle, randomLetter, makeOpponents,
    bankFor, knownAnswer, examplesFor, generateOpponentRound,
    rarityOf, scoreRound, opponentTotals, roundStats, xpForRound,
    BADGES, evaluateBadges, weakestCategories
  };
})();
