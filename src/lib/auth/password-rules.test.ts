import assert from "node:assert/strict";
import {
  PASSWORD_MIN_LENGTH,
  evaluatePassword,
} from "./password-rules";

// Vide
const empty = evaluatePassword("");
assert.equal(empty.valid, false);
assert.equal(empty.score, 0);
assert.equal(empty.strength, "empty");

// Trop court mais avec maj/min/chiffre
const short = evaluatePassword("Abc123456");
assert.equal(short.valid, false);
assert.equal(short.score, 3);
assert.equal(short.strength, "medium");

// Sans majuscule
const noUpper = evaluatePassword("abcdefgh12");
assert.equal(noUpper.valid, false);
assert.equal(noUpper.rules.find((r) => r.id === "upper")?.met, false);

// Sans chiffre
const noDigit = evaluatePassword("Abcdefghij");
assert.equal(noDigit.valid, false);
assert.equal(noDigit.rules.find((r) => r.id === "digit")?.met, false);

// Valide (exactement min length)
const ok = evaluatePassword("MskErp2026");
assert.equal(ok.valid, true);
assert.equal(ok.score, 4);
assert.equal(ok.strength, "strong");
assert.equal(PASSWORD_MIN_LENGTH, 10);

console.log("password-rules.test.ts: ok");
