// F1 명세 7장 공통 기준값. 테스트 전용.
import type { EligibilityEvent, Viewer } from "./types";

/** 'YYYY-MM-DD HH:mm' (KST) → ISO 8601 */
export function kst(dateTime: string): string {
  const [date, time = "00:00"] = dateTime.split(" ");
  return `${date}T${time}:00+09:00`;
}

/** 기준 시각 2026-12-01 12:00 KST */
export const NOW = Date.parse("2026-12-01T03:00:00Z");

/** 기본 행사 B */
export const BASE_EVENT: EligibilityEvent = {
  status: "active",
  start_at: kst("2026-12-06 18:00"),
  end_at: kst("2026-12-06 21:00"),
  end_schedule_type: "scheduled",
  eligibility: "public",
  eligible_university: null,
  age_policy: "unrestricted",
  alcohol_age_rule_applies: false,
  organizer_min_age: null,
  application_method: "advance",
  application_channel: "internal",
  application_start_at: kst("2026-11-20 00:00"),
  application_deadline: kst("2026-12-06 00:00"),
  application_deadline_is_date_only: false,
  application_open_confirmed: false,
  applications_manually_closed_at: null,
  capacity_limit: null,
  current_count: 0,
  fee: 5000,
  category: "performance",
  region_code: "sinchon",
  promotion: null,
};

export function event(overrides: Partial<EligibilityEvent> = {}): EligibilityEvent {
  return { ...BASE_EVENT, ...overrides };
}

const DEFAULT_BIRTH = "2000-03-01";

function viewer(v: Partial<Viewer>): Viewer {
  return {
    student_status: "unknown",
    student_verified: false,
    verified_university: null,
    birth_date: DEFAULT_BIRTH,
    ...v,
  };
}

/** 이용자 기호 (명세 7장) */
export const VIEWERS = {
  ANON: null,
  V_YONSEI: viewer({ student_status: "student", student_verified: true, verified_university: "yonsei" }),
  V_NOCODE: viewer({ student_status: "student", student_verified: true, verified_university: null }),
  S: viewer({ student_status: "student" }),
  N: viewer({ student_status: "non_student" }),
  U: viewer({ student_status: "unknown" }),
  U_NB: viewer({ student_status: "unknown", birth_date: null }),
  V_YONSEI_N: viewer({ student_status: "non_student", student_verified: true, verified_university: "yonsei" }),
} as const satisfies Record<string, Viewer | null>;

export function uBorn(birth_date: string): Viewer {
  return viewer({ student_status: "unknown", birth_date });
}
