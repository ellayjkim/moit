import { describe, expect, it } from "vitest";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { evaluateEligibility } from "@/lib/shared/eligibility";
import { findPersona } from "@/lib/participant/demo/personas";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import { applyProfile, currentProfile, isValidBirthDate, parseProfileStore, profileFromForm } from "./store";

const form = (v: Record<string, string>) => ({ get: (k: string) => v[k] ?? null });
const student = findPersona("student");
const yonsei = findPersona("yonsei");
const opts = (extra: Partial<{ verifiedStudent: boolean; takenNicknames: string[] }> = {}) => ({
  verifiedStudent: false,
  takenNicknames: ["독수리", "새내기"],
  now: NOW,
  ...extra,
});

describe("시연용 프로필 편집", () => {
  it("닉네임: 한글·영문·숫자 2~12자, 다른 사람이 쓰는 이름은 안 된다", () => {
    const cur = currentProfile(student)!;
    const ok = profileFromForm(form({ nickname: "공연덕후99", student_status: "student", birth_date: "2000-03-01" }), cur, opts());
    expect(ok.value?.nickname).toBe("공연덕후99");
    for (const bad of ["a", "띄어 쓰기", "<script>", "가".repeat(13)]) {
      expect(profileFromForm(form({ nickname: bad, student_status: "student", birth_date: "2000-03-01" }), cur, opts()).errors.length).toBeGreaterThan(0);
    }
    expect(profileFromForm(form({ nickname: "독수리", student_status: "student", birth_date: "2000-03-01" }), cur, opts()).errors).toEqual([
      "이미 다른 사람이 쓰는 닉네임이에요.",
    ]);
  });

  it("생년월일: 실제 날짜·오늘 이전만, 지울 수 없고 바꾸면 정정 시각을 남긴다", () => {
    expect(isValidBirthDate("2001-02-29", NOW)).toBe(false);
    expect(isValidBirthDate("2027-01-01", NOW)).toBe(false);
    expect(isValidBirthDate("2000-02-29", NOW)).toBe(true);
    const cur = currentProfile(student)!;
    expect(profileFromForm(form({ nickname: "모잇러", student_status: "student", birth_date: "" }), cur, opts()).errors).toContain(
      "생년월일은 지울 수 없어요. 잘못 입력했다면 정정해 주세요.",
    );
    const same = profileFromForm(form({ nickname: "모잇러", student_status: "student", birth_date: "2000-03-01" }), cur, opts());
    expect(same.value?.birth_date_corrected_at).toBeUndefined();
    const changed = profileFromForm(form({ nickname: "모잇러", student_status: "student", birth_date: "2009-03-01" }), cur, opts());
    expect(changed.value?.birth_date_corrected_at).toBe(new Date(NOW).toISOString());
  });

  it("인증된 학생의 학적은 바꾸지 않는다", () => {
    const cur = currentProfile(yonsei)!;
    const r = profileFromForm(form({ nickname: "독수리", student_status: "non_student", birth_date: "2004-05-10" }), cur, opts({ verifiedStudent: true, takenNicknames: [] }));
    expect(r.value?.student_status).toBe("student");
    const applied = applyProfile(yonsei, { yonsei: { ...r.value!, student_status: "non_student" } });
    expect(applied.viewer).toMatchObject({ student_status: "student", student_verified: true });
  });

  it("바꾼 생년월일·학적은 참여 판정에 반영된다 (만 18세로 정정하면 주류 행사 숨김)", () => {
    const pub = buildMockEvents(NOW).find((e) => e.id === "demo-engineering-hof")!;
    expect(evaluateEligibility(pub, student.viewer, NOW).hidden).toBe(false);
    const minor = applyProfile(student, { student: { nickname: "모잇러", university: null, student_status: "student", birth_date: "2009-03-01" } });
    expect(evaluateEligibility(pub, minor.viewer, NOW).hidden).toBe(true);
  });

  it("쿠키의 잘못된 값은 버리고, 저장하지 않은 이용자는 기본값 그대로", () => {
    expect(parseProfileStore("x", NOW)).toEqual({});
    expect(parseProfileStore(JSON.stringify({ student: { nickname: "<b>", student_status: "student" } }), NOW)).toEqual({});
    expect(applyProfile(student, {})).toBe(student);
    expect(applyProfile(findPersona("anon"), { anon: { nickname: "누구", university: null, student_status: "student", birth_date: null } }).nickname).toBeNull();
  });
});
