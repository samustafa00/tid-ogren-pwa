import { describe, expect, it } from "vitest";
import { createDefaultScoreState, spendLifeIfAvailable } from "./scoreService";

describe("scoreService", () => {
  it("spends a life synchronously when one is available", () => {
    const state = { ...createDefaultScoreState(), lives: 3 };
    const result = spendLifeIfAvailable(state, 1000);

    expect(result.spent).toBe(true);
    expect(result.state.lives).toBe(2);
  });

  it("does not spend when lives are empty", () => {
    const state = { ...createDefaultScoreState(), lives: 0, lastLifeUpdate: 1000 };
    const result = spendLifeIfAvailable(state, 1200);

    expect(result.spent).toBe(false);
    expect(result.state.lives).toBe(0);
  });
});
