/* Scattergories Trainer — letter validator.
   PRIORITY #1 of this app: letter checking must be correct.
   Rules implemented:
     1. Leading articles ("A", "An", "The") are ignored; the first content word must
        start with the round letter ("The Apple" is a valid A).
     2. Lenient matching for proper nouns: in a multi-word answer, if ANY word starts
        with the round letter the answer passes ("Harry S. Truman" is a valid S).
     3. Alliteration bonus: in a proper-noun style (multi-word) answer, every EXTRA
        word starting with the letter adds +1 ("Ronald Reagan" = 2 pts,
        "Hubert Horatio Humphrey" = 3 pts). Articles never count as matching words.
     4. Validation is forgiving about case, punctuation and spacing. */
window.ST_VALIDATOR = (function () {
  "use strict";

  const ARTICLES = new Set(["a", "an", "the"]);

  function tokenize(raw) {
    return String(raw || "")
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[^a-z0-9'&\-]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  function contentTokens(tokens) {
    const t = tokens.slice();
    while (t.length && ARTICLES.has(t[0])) t.shift();
    return t;
  }

  // Number of words that start with the round letter (articles never count).
  function matchCount(raw, letter) {
    const L = String(letter || "").toLowerCase();
    if (!L) return 0;
    return contentTokens(tokenize(raw)).filter(w => w[0] === L).length;
  }

  // Loose key for duplicate detection and bank lookup: drops articles & punctuation
  // so "The Office" and "Office" match, and "Re-seal" / "reseal" behave sensibly.
  function normalizeKey(raw) {
    return tokenize(raw)
      .filter(w => !ARTICLES.has(w))
      .join(" ");
  }

  // Returns { ok, reason, matches, key, words }
  // reason: "blank" | "wrong-letter" | "valid"
  function check(raw, letter) {
    const tokens = tokenize(raw);
    if (!tokens.length) {
      return { ok: false, reason: "blank", matches: 0, key: "", words: [] };
    }
    const words = contentTokens(tokens);
    const key = normalizeKey(raw);
    const matches = matchCount(raw, letter);
    const L = String(letter || "").toLowerCase();
    let ok = false;
    if (words.length && words[0][0] === L) {
      ok = true; // standard rule: first content word starts with the letter
    } else if (words.length >= 2 && matches >= 1) {
      ok = true; // lenient proper-noun rule: any word matches
    }
    return { ok, reason: ok ? "valid" : "wrong-letter", matches, key, words };
  }

  function alliterationBonus(checkResult) {
    if (!checkResult || !checkResult.ok) return 0;
    if (checkResult.words.length < 2) return 0;
    return Math.max(0, checkResult.matches - 1);
  }

  return { tokenize, contentTokens, matchCount, normalizeKey, check, alliterationBonus };
})();
