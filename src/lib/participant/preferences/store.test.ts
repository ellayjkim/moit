import { describe, expect, it } from "vitest";
import { parsePreferenceStore, preferencesFor, preferencesFromForm, sanitizePreferences } from "./store";

const form = (entries: Array<[string, string]>) => {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
};

describe("시연용 맞춤 조건 저장", () => {
  it("폼 입력: 알 수 없는 값은 버리고, 코드 표 순서로 맞춘다", () => {
    expect(
      preferencesFromForm(
        form([
          ["interest", "festival"],
          ["interest", "performance"],
          ["interest", "hacking"],
          ["region", "hongdae"],
          ["region", "sinchon"],
          ["fee", "10000"],
        ]),
      ),
    ).toEqual({ interests: ["performance", "festival"], preferred_regions: ["sinchon", "hongdae"], preferred_max_fee: 10000 });
  });

  it("아무것도 고르지 않으면 조건 없음(null), 무료만은 0", () => {
    expect(preferencesFromForm(form([["fee", "0"]]))).toEqual({ interests: null, preferred_regions: null, preferred_max_fee: 0 });
    expect(preferencesFromForm(form([["fee", ""]]))).toEqual({ interests: null, preferred_regions: null, preferred_max_fee: null });
  });

  it("예산은 선택지에 있는 값만", () => {
    expect(sanitizePreferences({ preferred_max_fee: 7777 }).preferred_max_fee).toBeNull();
    expect(sanitizePreferences({ preferred_max_fee: "5000" }).preferred_max_fee).toBeNull();
  });

  it("쿠키: 깨진 값은 무시, 이용자 항목이 없으면 기본 조건", () => {
    expect(parsePreferenceStore("not-json")).toEqual({});
    expect(parsePreferenceStore('["x"]')).toEqual({});
    const store = parsePreferenceStore(JSON.stringify({ student: { interests: ["exhibition", "bad"], preferred_regions: [], preferred_max_fee: 0 } }));
    expect(store.student).toEqual({ interests: ["exhibition"], preferred_regions: null, preferred_max_fee: 0 });
    const defaults = { interests: ["performance"], preferred_regions: null, preferred_max_fee: null };
    expect(preferencesFor(store, "student", defaults)).toEqual(store.student);
    expect(preferencesFor(store, "yonsei", defaults)).toBe(defaults);
  });
});
