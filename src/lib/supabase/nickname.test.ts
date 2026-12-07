import { expect, it } from "vitest";
import { normalizeNickname } from "./nickname";

it("normalizes the same Hangul, Latin and digit format as the participant profile", () => {
  expect(normalizeNickname(" 모잇A2 ")).toBe("모잇A2");
  expect(normalizeNickname("a".repeat(12))).toHaveLength(12);
  for (const value of ["가", "a".repeat(13), "한 글", "éx", "모잇!", null]) {
    expect(normalizeNickname(value)).toBeNull();
  }
});
