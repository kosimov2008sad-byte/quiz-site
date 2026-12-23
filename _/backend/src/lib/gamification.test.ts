import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { levelFromXp, levelProgress, LEVEL_THRESHOLDS } from "./gamification.js";

describe("levelFromXp", () => {
  it("starts at level 1", () => {
    assert.equal(levelFromXp(0), 1);
    assert.equal(levelFromXp(499), 1);
  });

  it("crosses thresholds", () => {
    assert.equal(levelFromXp(500), 2);
    assert.equal(levelFromXp(1500), 3);
    assert.equal(levelFromXp(LEVEL_THRESHOLDS[4]), 5);
  });
});

describe("levelProgress", () => {
  it("computes span to next level", () => {
    const p = levelProgress(800);
    assert.equal(p.level, 2);
    assert.equal(p.xpIntoLevel, 300);
    assert.equal(p.xpSpan, 1000);
    assert.equal(p.xpToNext, 700);
  });
});