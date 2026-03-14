import assert from "node:assert/strict";
import test from "node:test";

import { SeedValidationError, formatSeed, parseSeed } from "../src/index.js";

test("parseSeed trims whitespace and normalizes canonical values", () => {
  const seed = parseSeed("  G5|Math|Fractions|Lang:English|Ctx:Pizza Party|Mode:Visual  ");

  assert.deepEqual(seed, {
    raw: "G5|Math|Fractions|Lang:English|Ctx:Pizza Party|Mode:Visual",
    grade: "5",
    subject: "math",
    topic: "fractions",
    language: "English",
    context: "Pizza Party",
    mode: "visual",
  });
});

test("formatSeed recreates the canonical seed string", () => {
  const formattedSeed = formatSeed({
    raw: "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual",
    grade: "5",
    subject: "math",
    topic: "fractions",
    language: "english",
    context: "Pizza",
    mode: "visual",
  });

  assert.equal(formattedSeed, "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual");
});

test("parseSeed reports missing segments clearly", () => {
  assert.throws(
    () => parseSeed("G5|Math|Fractions|Lang:English|Ctx:Pizza"),
    (error) => {
      assert.ok(error instanceof SeedValidationError);
      assert.equal(error.message, "Seed must contain exactly 6 pipe-delimited fields.");
      assert.equal(error.issues[0].field, "seed");
      return true;
    },
  );
});

test("parseSeed reports invalid labeled segments", () => {
  assert.throws(
    () => parseSeed("G5|Math|Fractions|Language:English|Ctx:Pizza|Mode:Visual"),
    (error) => {
      assert.ok(error instanceof SeedValidationError);
      assert.equal(error.issues[0].field, "language");
      assert.match(error.issues[0].message, /Lang:/);
      return true;
    },
  );
});
