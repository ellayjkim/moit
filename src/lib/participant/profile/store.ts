// 시연용 프로필 편집(쿠키) — 순수 함수. 연동 후에는 PATCH /api/shared/profile/me(닉네임·대학·학적)와
// PATCH /api/shared/profile/me/birth-date(생년월일 정정, 정정 기록)로 바꾼다.
// 쿠키 값: { [시연용 이용자 id]: ProfileOverride }. 항목이 없으면 시연용 기본값을 쓴다.
// 인증 정보(student_verified·verified_university)는 이 화면에서 바꾸지 않는다.
import { toKstDate } from "@/lib/shared/event-state/kst";
import type { Viewer } from "@/lib/shared/eligibility/types";
import type { DemoPersona } from "@/lib/participant/demo/personas";

export const DEMO_PROFILE_COOKIE = "moit_demo_profile";

export type StudentStatus = Viewer["student_status"];

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 12;
export const UNIVERSITY_MAX = 30;

export const STUDENT_STATUS_OPTIONS: ReadonlyArray<{ value: StudentStatus; label: string }> = [
  { value: "student", label: "대학생" },
  { value: "non_student", label: "대학생 아님" },
  { value: "unknown", label: "선택 안 함" },
];

export interface ProfileOverride {
  nickname: string;
  university: string | null;
  student_status: StudentStatus;
  birth_date: string | null;
  /** 생년월일을 정정한 시각 (운영에서는 정정 기록이 서버에 남는다) */
  birth_date_corrected_at?: string;
}

export type ProfileStore = Record<string, ProfileOverride>;

const NICKNAME = new RegExp(`^[가-힣A-Za-z0-9]{${NICKNAME_MIN},${NICKNAME_MAX}}$`);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = new Set<string>(STUDENT_STATUS_OPTIONS.map((o) => o.value));

/** 실제 달력에 있는 날짜이고, 1900-01-01 ~ 오늘(KST) 사이인지 */
export function isValidBirthDate(value: string, now: number): boolean {
  if (!DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return false;
  return value >= "1900-01-01" && value <= toKstDate(now);
}

function sanitizeOverride(v: unknown, now: number): ProfileOverride | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.nickname !== "string" || !NICKNAME.test(o.nickname)) return null;
  if (typeof o.student_status !== "string" || !STATUSES.has(o.student_status)) return null;
  const university = typeof o.university === "string" && o.university.trim() && o.university.length <= UNIVERSITY_MAX ? o.university.trim() : null;
  const birth = typeof o.birth_date === "string" && isValidBirthDate(o.birth_date, now) ? o.birth_date : null;
  const corrected = typeof o.birth_date_corrected_at === "string" && !Number.isNaN(Date.parse(o.birth_date_corrected_at)) ? o.birth_date_corrected_at : undefined;
  return {
    nickname: o.nickname,
    university,
    student_status: o.student_status as StudentStatus,
    birth_date: birth,
    ...(corrected ? { birth_date_corrected_at: corrected } : {}),
  };
}

export function parseProfileStore(raw: string | undefined, now: number): ProfileStore {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: ProfileStore = {};
    for (const [persona, v] of Object.entries(value as Record<string, unknown>)) {
      if (persona.length > 40) continue;
      const o = sanitizeOverride(v, now);
      if (o) out[persona] = o;
    }
    return out;
  } catch {
    return {};
  }
}

/** 화면에 보일 현재 프로필 (편집 폼 기본값) */
export function currentProfile(persona: DemoPersona): ProfileOverride | null {
  if (!persona.viewer || !persona.nickname) return null;
  return {
    nickname: persona.nickname,
    university: persona.university ?? null,
    student_status: persona.viewer.student_status,
    birth_date: persona.viewer.birth_date,
  };
}

/** 저장한 편집 내용을 시연용 이용자에 덮어쓴다. 인증된 학생의 학적은 바꾸지 않는다. */
export function applyProfile(persona: DemoPersona, store: ProfileStore): DemoPersona {
  const o = store[persona.id];
  if (!o || !persona.viewer) return persona;
  return {
    ...persona,
    nickname: o.nickname,
    university: o.university,
    viewer: {
      ...persona.viewer,
      student_status: persona.viewer.student_verified ? persona.viewer.student_status : o.student_status,
      birth_date: o.birth_date,
    },
  };
}

/**
 * 폼 입력 검사. takenNicknames: 다른 이용자가 쓰는 닉네임(대소문자 구분 없이 비교).
 * 성공하면 저장할 값, 실패하면 오류 문구 목록.
 */
export function profileFromForm(
  form: { get(name: string): unknown },
  current: ProfileOverride,
  options: { verifiedStudent: boolean; takenNicknames: readonly string[]; now: number },
): { value: ProfileOverride; errors: [] } | { value: null; errors: string[] } {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const errors: string[] = [];

  const nickname = text("nickname");
  if (!NICKNAME.test(nickname)) errors.push(`닉네임은 한글·영문·숫자 ${NICKNAME_MIN}~${NICKNAME_MAX}자로 써 주세요 (띄어쓰기·기호 제외).`);
  else if (options.takenNicknames.some((n) => n.toLowerCase() === nickname.toLowerCase())) errors.push("이미 다른 사람이 쓰는 닉네임이에요.");

  const university = text("university");
  if (university.length > UNIVERSITY_MAX) errors.push(`학교 이름은 ${UNIVERSITY_MAX}자까지 쓸 수 있어요.`);

  const status = text("student_status");
  const student_status = options.verifiedStudent ? current.student_status : STATUSES.has(status) ? (status as StudentStatus) : null;
  if (!student_status) errors.push("학적을 골라 주세요.");

  const birth = text("birth_date");
  if (birth && !isValidBirthDate(birth, options.now)) errors.push("생년월일을 다시 확인해 주세요.");
  // 생년월일은 지울 수 없고 정정만 할 수 있다 (연령 판정 근거)
  if (!birth && current.birth_date) errors.push("생년월일은 지울 수 없어요. 잘못 입력했다면 정정해 주세요.");

  if (errors.length > 0 || !student_status) return { value: null, errors };
  const birth_date = birth || null;
  const corrected = birth_date !== current.birth_date ? new Date(options.now).toISOString() : current.birth_date_corrected_at;
  return {
    value: {
      nickname,
      university: university || null,
      student_status,
      birth_date,
      ...(corrected ? { birth_date_corrected_at: corrected } : {}),
    },
    errors: [],
  };
}
