/* Scattergories Trainer — app controller (UI, modes, timer, persistence). */
(function () {
  "use strict";

  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  const LS_SETTINGS = "st_settings_v1";
  const LS_PROFILE = "st_profile_v1";

  const DEFAULT_SETTINGS = {
    mode: "standard",
    list: "list1",
    letter: "A",
    timer: 180,
    visibleCats: 12,
    opponents: 5,
    difficulty: "balanced",
    reroll: false
  };

  const MODES = {
    solo:     { label: "Solo round",     blurb: "One round. You pick the letter and the list.", rounds: 1, pickLetter: true },
    standard: { label: "Standard game",  blurb: "3 rounds, fresh random letters, beat the table.", rounds: 3 },
    sprint:   { label: "Sprint",         blurb: "6 categories, 60-90 seconds. Pure speed.", rounds: 1, cats: 6, maxTimer: 90 },
    rare:     { label: "Rare-hunter",    blurb: "3 rounds. After each: the rarest answers you missed.", rounds: 3, missedReport: true },
    drill:    { label: "Weakness drill", blurb: "A targeted round on your statistically weakest categories.", rounds: 1, cats: 6, noList: true }
  };

  const DEFAULT_PROFILE = {
    xp: 0, badges: [], sessions: [], catStats: {},
    roundsPlayed: 0, rareLifetime: 0, zeroBlankStreak: 0
  };

  function loadJSON(key, defaults) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v ? Object.assign({}, defaults, v) : Object.assign({}, defaults);
    } catch (e) {
      return Object.assign({}, defaults);
    }
  }

  let settings = loadJSON(LS_SETTINGS, DEFAULT_SETTINGS);
  let profile = loadJSON(LS_PROFILE, DEFAULT_PROFILE);

  function saveSettings() { localStorage.setItem(LS_SETTINGS, JSON.stringify(settings)); }
  function saveProfile() { localStorage.setItem(LS_PROFILE, JSON.stringify(profile)); }

  let game = null;
  let timerHandle = null;
  let rerollUsed = false;

  function showScreen(id) {
    $$(".screen").forEach(s => s.classList.add("hidden"));
    $("#" + id).classList.remove("hidden");
    window.scrollTo(0, 0);
  }

  /* ================= HOME ================= */

  function renderModeGrid() {
    const grid = $("#mode-grid");
    grid.innerHTML = "";
    Object.keys(MODES).forEach(id => {
      const m = MODES[id];
      const card = document.createElement("div");
      card.className = "mode-card" + (settings.mode === id ? " selected" : "");
      card.innerHTML = "<h3>" + m.label + "</h3><p>" + m.blurb + "</p>";
      card.onclick = () => { settings.mode = id; saveSettings(); renderModeGrid(); renderSettings(); };
      grid.appendChild(card);
    });
  }

  function renderSettings() {
    const mode = MODES[settings.mode];

    // letter select (solo only)
    $("#field-letter").classList.toggle("hidden", !mode.pickLetter);
    const selLetter = $("#sel-letter");
    if (!selLetter.options.length) {
      ST_ENGINE.DICE_LETTERS.forEach(l => {
        const o = document.createElement("option");
        o.value = l; o.textContent = l;
        selLetter.appendChild(o);
      });
    }
    selLetter.value = ST_ENGINE.DICE_LETTERS.indexOf(settings.letter) !== -1 ? settings.letter : "A";

    // list select
    $("#field-list").classList.toggle("hidden", !!mode.noList);
    const selList = $("#sel-list");
    selList.innerHTML = "";
    ST_LISTS.forEach((l, i) => {
      const o = document.createElement("option");
      o.value = "list" + (i + 1);
      o.textContent = l.name;
      selList.appendChild(o);
    });
    const endless = document.createElement("option");
    endless.value = "endless";
    endless.textContent = "Endless — random 12 from every list";
    selList.appendChild(endless);
    selList.value = settings.list || "list1";
    if (selList.selectedIndex === -1) selList.value = "list1";
    $("#list-hint").textContent = mode.noList ? "" :
      (settings.list === "endless"
        ? "Categories are drawn randomly from the full pool — classic lists never repeat."
        : "Endless mode pulls 12 random categories from every list.");

    $("#sel-timer").value = String(settings.timer);
    $("#sel-cats").value = String(settings.visibleCats);
    $("#rng-opp").value = String(settings.opponents);
    $("#opp-count").textContent = settings.opponents;
    $("#sel-diff").value = settings.difficulty;
    $("#chk-reroll").checked = !!settings.reroll;
    $("#difficulty-hint").textContent =
      ST_ENGINE.DIFFICULTIES[settings.difficulty].label + " \u2014 " +
      settings.opponents + " simulated opponents";
  }

  function renderProfile() {
    $("#xp-chip").textContent = "XP " + profile.xp;
    const box = $("#profile-summary");
    const allBadges = ST_ENGINE.BADGES.map(b =>
      '<span class="badge' + (profile.badges.indexOf(b.id) !== -1 ? "" : " locked") + '" title="' + b.desc + '">' +
      (profile.badges.indexOf(b.id) !== -1 ? "\u2605 " : "") + b.name + "</span>"
    ).join("");
    const recent = profile.sessions.slice(-5).reverse();
    const histRows = recent.map(s =>
      "<tr><td>" + s.date + "</td><td>" + s.mode + "</td><td>" + s.total + "</td><td>" +
      Math.round(s.fill * 100) + "%</td><td>" + s.rare + "</td></tr>"
    ).join("");
    box.innerHTML =
      "<div class='statline'>" +
      "<div><div class='v'>" + profile.xp + "</div><div class='k'>Total XP</div></div>" +
      "<div><div class='v'>" + profile.roundsPlayed + "</div><div class='k'>Rounds played</div></div>" +
      "<div><div class='v'>" + profile.rareLifetime + "</div><div class='k'>Rare answers</div></div>" +
      "<div><div class='v'>" + profile.badges.length + "/" + ST_ENGINE.BADGES.length + "</div><div class='k'>Badges</div></div>" +
      "</div>" +
      "<h3>Badges</h3><div>" + allBadges + "</div>" +
      (recent.length ? "<h3>Recent sessions</h3><table class='rtable'><tr><th>Date</th><th>Mode</th><th>Score</th><th>Fill</th><th>Rare</th></tr>" + histRows + "</table>" : "");
  }

  /* ================= GAME FLOW ================= */

  function startGame() {
    const mode = MODES[settings.mode];
    game = {
      modeId: settings.mode,
      mode,
      roundIndex: 0,
      letters: [],
      rounds: [],
      opponents: ST_ENGINE.makeOpponents(settings.opponents, settings.difficulty),
      playerTotals: []
    };
    if (mode.pickLetter) {
      game.letters = [settings.letter];
    } else {
      const used = [];
      for (let i = 0; i < mode.rounds; i++) {
        const l = ST_ENGINE.randomLetter(used);
        used.push(l);
        game.letters.push(l);
      }
    }
    nextRound();
  }

  function randomCats(n) {
    return ST_ENGINE.shuffle(window.ST_ALL_CATEGORIES).slice(0, n);
  }

  function nextRound() {
    const mode = game.mode;
    const letter = game.letters[game.roundIndex];
    let cats;

    if (game.modeId === "drill") {
      cats = ST_ENGINE.weakestCategories(profile, mode.cats || 6);
      if (cats.length < 3) cats = randomCats(mode.cats || 6); // not enough history yet
    } else if (settings.list === "endless") {
      cats = randomCats(settings.visibleCats);
    } else {
      const idx = parseInt((settings.list || "list1").replace("list", ""), 10) - 1;
      const list = ST_LISTS[Math.max(0, Math.min(ST_LISTS.length - 1, idx))];
      const want = mode.cats || settings.visibleCats;
      cats = want >= list.categories.length
        ? list.categories.slice()
        : ST_ENGINE.shuffle(list.categories).slice(0, want);
    }

    const timerSecs = game.modeId === "sprint" ? Math.min(settings.timer, mode.maxTimer) : settings.timer;
    const round = { letter, categories: cats, timer: timerSecs, answers: {}, rows: null, opponentAnswers: null, stats: null };
    game.rounds.push(round);
    rerollUsed = false;
    startPlay(round);
  }

  function startPlay(round) {
    showScreen("screen-play");
    const mode = game.mode;
    $("#round-info").textContent =
      mode.label + " \u00b7 Round " + (game.roundIndex + 1) + " of " + mode.rounds +
      " \u00b7 " + game.opponents.length + " opponents";

    const letterEl = $("#letter-display");
    letterEl.textContent = round.letter;
    letterEl.classList.remove("hidden");

    const rerollBtn = $("#btn-reroll");
    rerollBtn.classList.toggle("hidden", !(settings.reroll && !rerollUsed));
    rerollBtn.textContent = "Reroll letter (1 left)";

    $("#timer-display").textContent = fmtTime(round.timer);
    $("#timer-display").classList.remove("urgent");

    const inputs = $("#inputs");
    inputs.innerHTML = "";
    round.categories.forEach((cat, i) => {
      const wrap = document.createElement("div");
      wrap.className = "answer-field";
      wrap.innerHTML = "<label>" + (i + 1) + ". " + cat + "</label>";
      const input = document.createElement("input");
      input.type = "text";
      input.autocomplete = "off";
      input.autocapitalize = "off";
      input.spellcheck = false;
      input.dataset.cat = cat;
      input.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          const all = $$("#inputs input");
          const nextEmpty = all.find(el => !el.value.trim());
          if (nextEmpty) nextEmpty.focus();
        }
      });
      wrap.appendChild(input);
      inputs.appendChild(wrap);
    });

    const first = inputs.querySelector("input");
    if (first) first.focus();

    startTimer(round.timer);
  }

  function fmtTime(s) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function startTimer(secs) {
    clearInterval(timerHandle);
    let remaining = secs;
    timerHandle = setInterval(() => {
      remaining -= 1;
      const el = $("#timer-display");
      el.textContent = fmtTime(Math.max(0, remaining));
      if (remaining <= 10) el.classList.add("urgent");
      if (remaining <= 0) finishRound();
    }, 1000);
  }

  function collectAnswers() {
    const map = {};
    $$("#inputs input").forEach(el => { map[el.dataset.cat] = el.value; });
    return map;
  }

  function finishRound() {
    clearInterval(timerHandle);
    const round = game.rounds[game.roundIndex];
    round.answers = collectAnswers();

    const pending = round.categories.filter(cat => {
      const a = (round.answers[cat] || "").trim();
      if (!a) return false;
      const c = window.ST_VALIDATOR.check(a, round.letter);
      return c.ok && !ST_ENGINE.knownAnswer(cat, a);
    });

    if (pending.length) showReview(round, pending);
    else finalizeRound({});
  }

  /* ================= REVIEW (CHALLENGED) ================= */

  function explainChallenge(cat, answer, letter) {
    const foundIn = Object.keys(window.ST_ANSWERS).filter(c => c !== cat && ST_ENGINE.knownAnswer(c, answer));
    if (foundIn.length) {
      return '"' + answer + '" starts with ' + letter + ' and passes the letter check, but I know it best as a "' +
        foundIn[0] + '" answer, not "' + cat + '". In a real game this would go to a group vote \u2014 ' +
        'my default verdict is ACCEPT unless you say otherwise.';
    }
    return '"' + answer + '" starts with ' + letter + ' and passes the letter check, but it is not in my answer ' +
      'bank for "' + cat + '", so I cannot verify it myself. That usually means it is a genuinely rare answer. ' +
      'Default verdict: ACCEPT \u2014 reject only if it clearly does not belong.';
  }

  function showReview(round, pending) {
    showScreen("screen-review");
    const list = $("#review-list");
    list.innerHTML = "";
    pending.forEach(cat => {
      const answer = (round.answers[cat] || "").trim();
      const item = document.createElement("div");
      item.className = "review-item";
      item.dataset.cat = cat;
      item.innerHTML =
        '<div class="cat">' + cat + '</div>' +
        '<div class="answer">' + escapeHTML(answer) + ' <span class="muted">(' + round.letter + ')</span></div>' +
        '<div class="explain">' + escapeHTML(explainChallenge(cat, answer, round.letter)) + '</div>' +
        '<div class="verdict">' +
        '<button class="btn small primary" data-v="accept">Accept</button>' +
        '<button class="btn small" data-v="reject">Reject</button>' +
        '</div>';
      list.appendChild(item);
      item.querySelectorAll(".verdict button").forEach(btn => {
        btn.onclick = () => {
          item.dataset.verdict = btn.dataset.v;
          item.querySelectorAll(".verdict button").forEach(b => b.classList.remove("primary"));
          btn.classList.add("primary");
        };
      });
      item.dataset.verdict = "accept"; // default verdict: accepted
    });
    $("#btn-review-done").onclick = () => {
      const verdicts = {};
      $$("#review-list .review-item").forEach(item => {
        verdicts[item.dataset.cat] = item.dataset.verdict !== "reject";
      });
      finalizeRound(verdicts);
    };
  }

  /* ================= RESULTS ================= */

  function finalizeRound(verdicts) {
    const round = game.rounds[game.roundIndex];
    round.opponentAnswers = ST_ENGINE.generateOpponentRound(round.categories, round.letter, game.opponents);
    const rows = ST_ENGINE.scoreRound(round.categories, round.letter, round.answers, round.opponentAnswers);

    if (verdicts) {
      Object.keys(verdicts).forEach(cat => {
        const row = rows.find(r => r.category === cat);
        if (row && row.status === "valid" && !verdicts[cat]) {
          row.status = "rejected";
          row.points = 0;
          row.rarity = "\u2014";
        } else if (row && verdicts[cat]) {
          row.wasChallenged = true;
        }
      });
    }

    round.rows = rows;
    round.stats = ST_ENGINE.roundStats(rows);

    // profile updates
    profile.roundsPlayed += 1;
    profile.xp += ST_ENGINE.xpForRound(rows, round.stats);
    profile.rareLifetime += round.stats.rare;
    profile.zeroBlankStreak = round.stats.nonBlank === round.stats.total ? (profile.zeroBlankStreak || 0) + 1 : 0;
    rows.forEach(r => {
      const s = profile.catStats[r.category] = profile.catStats[r.category] ||
        { attempts: 0, filled: 0, dup: 0, rare: 0, points: 0 };
      s.attempts += 1;
      if (r.raw) s.filled += 1;
      if (r.status === "duplicate") s.dup += 1;
      if (r.rarity === "Rare") s.rare += 1;
      s.points += r.points;
    });
    const earned = ST_ENGINE.evaluateBadges(profile, rows);
    earned.forEach(b => { if (profile.badges.indexOf(b) === -1) profile.badges.push(b); });

    game.playerTotals.push(round.stats.score);
    const isLastRound = game.roundIndex >= game.mode.rounds - 1;
    if (isLastRound) {
      profile.sessions.push({
        date: new Date().toLocaleDateString(),
        mode: game.mode.label,
        total: game.playerTotals.reduce((a, b) => a + b, 0),
        fill: round.stats.fillRate,
        rare: round.stats.rare
      });
      if (profile.sessions.length > 30) profile.sessions = profile.sessions.slice(-30);
    }
    saveProfile();

    showResults(round, earned);
    game.roundIndex += 1;
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function verdictTag(row) {
    if (row.status === "valid") {
      const extra = (row.wasChallenged ? " <span class='muted'>(accepted)</span>" : "");
      return "<span class='tag ok'>OK</span>" + extra;
    }
    if (row.status === "blank") return "<span class='muted'>\u2014</span>";
    const cls = row.status === "wrong-letter" ? "bad" : "warn";
    const label = {
      "wrong-letter": "Wrong letter", "duplicate": "Duplicate", "rejected": "Rejected"
    }[row.status] || row.status;
    return "<span class='tag " + cls + "'>" + label + "</span>";
  }

  function showResults(round, earnedBadges) {
    showScreen("screen-results");
    const mode = game.mode;
    $("#results-title").textContent =
      mode.label + " \u00b7 Round " + (game.roundIndex + 1) + " of " + mode.rounds + " \u2014 letter " + round.letter;

    const thead = "<tr><th>Category</th><th>Your answer</th><th>Verdict</th><th>Rarity</th><th>Pts</th><th>Examples from other tiers</th></tr>";
    const rowsHTML = round.rows.map(r => {
      const rarity = r.status === "valid"
        ? "<span class='tag " + r.rarity.toLowerCase() + "'>" + r.rarity + "</span>"
        : "<span class='muted'>\u2014</span>";
      const pts = r.points > 1 ? "<b>" + r.points + "</b>" : String(r.points);
      return "<tr><td>" + r.category + "</td><td>" + (r.raw ? escapeHTML(r.raw) : "<span class='muted'>\u2014</span>") +
        "</td><td>" + verdictTag(r) + "</td><td>" + rarity + "</td><td>" + pts + "</td><td class='examples'>" +
        escapeHTML(r.examples.join(" \u00b7 ")) + "</td></tr>";
    }).join("");
    $("#results-table").innerHTML = "<table class='rtable'>" + thead + rowsHTML + "</table>";

    const st = round.stats;
    const allitLine = st.bestAllitRow
      ? escapeHTML(st.bestAllitRow.raw) + " (+" + st.bestAllit + ")"
      : "\u2014";
    $("#session-stats").innerHTML =
      "<h3>Session stats</h3><div class='statline'>" +
      "<div><div class='v'>" + st.score + "</div><div class='k'>Round score</div></div>" +
      "<div><div class='v'>" + Math.round(st.fillRate * 100) + "%</div><div class='k'>Fill rate</div></div>" +
      "<div><div class='v'>" + Math.round(st.dupRate * 100) + "%</div><div class='k'>Duplicate rate</div></div>" +
      "<div><div class='v'>" + Math.round(st.rareRate * 100) + "%</div><div class='k'>Rare rate</div></div>" +
      "<div><div class='v'>" + allitLine + "</div><div class='k'>Best alliteration</div></div>" +
      "</div>";

    // Rare-hunter learning loop
    if (mode.missedReport) {
      const missed = missedRare(round);
      if (missed.length) {
        $("#missed-report").classList.remove("hidden");
        $("#missed-list").innerHTML = missed.map(m =>
          "<div class='missed-cat'><b>" + m.cat + ":</b> <span>" + escapeHTML(m.picks.join(" \u00b7 ")) + "</span></div>"
        ).join("");
      } else {
        $("#missed-report").classList.add("hidden");
      }
    } else {
      $("#missed-report").classList.add("hidden");
    }

    const xpGain = ST_ENGINE.xpForRound(round.rows, st);
    $("#xp-report").innerHTML =
      "<h3>Progress</h3><div class='statline'>" +
      "<div><div class='v'>+" + xpGain + "</div><div class='k'>XP this round</div></div>" +
      "<div><div class='v'>" + profile.xp + "</div><div class='k'>Total XP</div></div>" +
      "<div><div class='v'>" + st.rare + "</div><div class='k'>Rare answers</div></div>" +
      "</div>";

    if (earnedBadges.length) {
      const names = earnedBadges.map(id => {
        const b = ST_ENGINE.BADGES.find(x => x.id === id);
        return b ? b.name + " \u2014 " + b.desc : id;
      });
      $("#badge-report").classList.remove("hidden");
      $("#badge-report").innerHTML = "<h3>Badge unlocked!</h3>" +
        names.map(n => "<span class='badge'>\u2605 " + escapeHTML(n) + "</span>").join("");
    } else {
      $("#badge-report").classList.add("hidden");
    }

    // Game over vs. next round
    const isLastRound = game.roundIndex >= mode.rounds - 1;
    if (isLastRound) {
      showGameOver();
      $("#btn-next-round").textContent = "New game";
      $("#btn-next-round").onclick = () => { showScreen("screen-home"); renderAll(); };
    } else {
      $("#game-over").classList.add("hidden");
      $("#btn-next-round").textContent = "Next round \u2192";
      $("#btn-next-round").onclick = nextRound;
    }
    $("#btn-home").onclick = () => { showScreen("screen-home"); renderAll(); };
  }

  function showGameOver() {
    const totals = ST_ENGINE.opponentTotals(
      game.rounds[game.roundIndex].categories,
      game.rounds[game.roundIndex].answers,
      game.rounds[game.roundIndex].letter,
      game.rounds[game.roundIndex].opponentAnswers
    );
    const myTotal = game.playerTotals.reduce((a, b) => a + b, 0);
    const names = Object.keys(totals);
    const beaten = names.filter(n => myTotal > totals[n]).length;
    const bestName = names.length ? names.reduce((a, b) => totals[a] >= totals[b] ? a : b) : null;
    const perRound = game.rounds.map((r, i) =>
      "<tr><td>" + (i + 1) + "</td><td>" + r.letter + "</td><td>" + r.stats.score + "</td><td>" +
      Math.round(r.stats.fillRate * 100) + "%</td><td>" + r.stats.rare + "</td></tr>").join("");

    $("#game-over").classList.remove("hidden");
    $("#game-over").innerHTML =
      "<h3>Game over</h3>" +
      "<div class='statline'>" +
      "<div><div class='v'>" + myTotal + "</div><div class='k'>Your total</div></div>" +
      "<div><div class='v'>" + beaten + "/" + names.length + "</div><div class='k'>Opponents beaten</div></div>" +
      (bestName ? "<div><div class='v'>" + totals[bestName] + "</div><div class='k'>Best opponent (" + bestName + ")</div></div>" : "") +
      "</div>" +
      "<table class='rtable'><tr><th>Round</th><th>Letter</th><th>Score</th><th>Fill</th><th>Rare</th></tr>" + perRound + "</table>" +
      "<p>" + (beaten === names.length
        ? "You beat the whole table. Try a tougher table or hunt rarer answers."
        : beaten > 0
          ? "Solid \u2014 you beat " + beaten + " of " + names.length + " opponents. Rare answers are what close the gap."
          : "The table got you this time. Watch the examples column and drill your weak categories.") + "</p>";
  }

  function missedRare(round) {
    const out = [];
    for (const cat of round.categories) {
      const row = round.rows.find(r => r.category === cat);
      const used = new Set();
      if (row && row.key) used.add(row.key);
      for (const name in round.opponentAnswers) {
        const a = (round.opponentAnswers[name][cat] || "").trim();
        if (a) used.add(window.ST_VALIDATOR.normalizeKey(a));
      }
      const bank = window.ST_ANSWERS[cat] || { t3: [], t2: [] };
      const V = window.ST_VALIDATOR;
      const picks = (bank.t3 || []).filter(a => !used.has(V.normalizeKey(a))).slice(0, 3);
      let i = 0;
      while (picks.length < 3 && i < (bank.t2 || []).length) {
        const a = bank.t2[i++];
        const k = V.normalizeKey(a);
        if (!used.has(k) && picks.indexOf(a) === -1) { picks.push(a); used.add(k); }
      }
      if (picks.length) out.push({ cat, picks });
    }
    return out;
  }

  /* ================= WIRING ================= */

  // expose a helper used by renderSettings
  window.appOpponentPreview = null;

  function wireControls() {
    $("#sel-letter").addEventListener("change", e => { settings.letter = e.target.value; saveSettings(); });
    $("#sel-list").addEventListener("change", e => { settings.list = e.target.value; saveSettings(); });
    $("#sel-timer").addEventListener("change", e => { settings.timer = parseInt(e.target.value, 10); saveSettings(); });
    $("#sel-cats").addEventListener("change", e => { settings.visibleCats = parseInt(e.target.value, 10); saveSettings(); });
    $("#sel-diff").addEventListener("change", e => { settings.difficulty = e.target.value; saveSettings(); });
    $("#chk-reroll").addEventListener("change", e => { settings.reroll = e.target.checked; saveSettings(); });
    $("#rng-opp").addEventListener("input", e => {
      settings.opponents = parseInt(e.target.value, 10);
      $("#opp-count").textContent = settings.opponents;
      saveSettings();
    });
    $("#btn-start").addEventListener("click", startGame);
    $("#btn-done").addEventListener("click", finishRound);
    $("#btn-reroll").addEventListener("click", () => {
      if (rerollUsed || !settings.reroll || !game) return;
      const round = game.rounds[game.roundIndex];
      const others = ST_ENGINE.DICE_LETTERS.filter(l => l !== round.letter);
      round.letter = ST_ENGINE.rand(others);
      rerollUsed = true;
      $("#letter-display").textContent = round.letter;
      $("#btn-reroll").classList.add("hidden");
      $("#round-info").textContent = $("#round-info").textContent.replace(/letter \w+/, "letter " + round.letter);
    });
    $("#help-btn").addEventListener("click", () => $("#help-overlay").classList.remove("hidden"));
    $("#help-close").addEventListener("click", () => $("#help-overlay").classList.add("hidden"));
    $("#help-overlay").addEventListener("click", e => {
      if (e.target === $("#help-overlay")) $("#help-overlay").classList.add("hidden");
    });
    $("#btn-home").addEventListener("click", () => { showScreen("screen-home"); renderAll(); });
  }

  function renderAll() {
    renderModeGrid();
    renderSettings();
    renderProfile();
  }

  document.addEventListener("DOMContentLoaded", () => {
    wireControls();
    renderAll();
    showScreen("screen-home");
  });
})();
