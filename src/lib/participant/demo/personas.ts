// 시연용 이용자(가상). 로그인(Codex) 연동 전, 같은 행사가 이용자에 따라 어떻게 판정되는지 보여 주기 위한 것이다.
// 실제 로그인이 연동되면 getViewer()가 세션 정보를 읽고, 이 파일과 전환 메뉴는 시연 모드에서만 쓴다.
import type { Viewer } from "@/lib/shared/eligibility/types";

export const DEMO_PERSONA_COOKIE = "moit_demo_persona";

/** 참가 신청 상태 (DATA_CONTRACT applications.status) */
export type ApplicationStatus = "submitted" | "accepted" | "rejected" | "canceled";

export interface DemoApplication {
  /** 운영 신청 ID (취소는 행사 ID가 아니라 신청 ID로 한다). 시연 신청에는 없다 */
  id?: string;
  event_id: string;
  status: ApplicationStatus;
  applied_at: string;
}

/** 저장 선호 (profiles: interests, preferred_regions, preferred_max_fee) */
export interface SavedPreferences {
  interests: string[] | null;
  preferred_regions: string[] | null;
  preferred_max_fee: number | null;
}

export interface DemoPersona {
  id: string;
  label: string;
  description: string;
  nickname: string | null;
  /** 자기 신고 학교 이름 (profiles.university). 참여 판정에는 쓰지 않고, 인증 대학만 판정에 쓴다 */
  university?: string | null;
  /** null = 비로그인 */
  viewer: Viewer | null;
  saved?: SavedPreferences;
  applications?: DemoApplication[];
  /** 관심 저장한 행사 id */
  saved_event_ids?: string[];
}

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    id: "anon",
    label: "비로그인",
    description: "로그인하지 않은 상태",
    nickname: null,
    viewer: null,
  },
  {
    id: "student",
    label: "대학생 (미인증)",
    description: "자기 신고 대학생 · 2000년생",
    nickname: "모잇러",
    viewer: { student_status: "student", student_verified: false, verified_university: null, birth_date: "2000-03-01" },
    saved: { interests: ["performance", "exhibition"], preferred_regions: ["sinchon", "idae"], preferred_max_fee: 20000 },
    applications: [
      { event_id: "demo-band-live", status: "submitted", applied_at: "2026-11-30T21:10:00+09:00" },
      { event_id: "demo-engineering-hof", status: "accepted", applied_at: "2026-11-28T13:02:00+09:00" },
      { event_id: "demo-street-busking", status: "accepted", applied_at: "2026-08-30T19:40:00+09:00" },
      { event_id: "demo-canceled-boardgame", status: "submitted", applied_at: "2026-11-26T20:30:00+09:00" },
    ],
    saved_event_ids: ["demo-band-live", "demo-flea-market", "demo-print-works", "demo-campus-jazz"],
  },
  {
    id: "yonsei",
    label: "연세대 인증 학생",
    description: "대학생 인증 완료 · 2004년생",
    nickname: "독수리",
    viewer: { student_status: "student", student_verified: true, verified_university: "yonsei", birth_date: "2004-05-10" },
    saved: { interests: ["festival", "performance"], preferred_regions: ["sinchon"], preferred_max_fee: null },
    applications: [
      { event_id: "demo-yonsei-seminar", status: "accepted", applied_at: "2026-11-29T10:15:00+09:00" },
      { event_id: "demo-closed-pub", status: "rejected", applied_at: "2026-11-25T22:40:00+09:00" },
    ],
    saved_event_ids: ["demo-winter-festa", "demo-dance-crew"],
  },
  {
    id: "minor",
    label: "만 18세 대학생",
    description: "자기 신고 대학생 · 2008년생 (주류 기준 미충족)",
    nickname: "새내기",
    viewer: { student_status: "student", student_verified: false, verified_university: null, birth_date: "2008-03-01" },
    saved: { interests: ["day_hof", "festival"], preferred_regions: ["hongdae", "hapjeong", "sangsu", "yeonnam", "mangwon"], preferred_max_fee: 10000 },
    applications: [{ event_id: "demo-band-live", status: "canceled", applied_at: "2026-11-27T18:00:00+09:00" }],
  },
  {
    id: "non_student",
    label: "일반인",
    description: "대학생 아님 · 1995년생",
    nickname: "동네주민",
    viewer: { student_status: "non_student", student_verified: false, verified_university: null, birth_date: "1995-07-20" },
    saved: { interests: null, preferred_regions: null, preferred_max_fee: 0 },
    applications: [],
  },
];

export const DEFAULT_PERSONA = DEMO_PERSONAS[0];

export function findPersona(id: string | undefined | null): DemoPersona {
  return DEMO_PERSONAS.find((p) => p.id === id) ?? DEFAULT_PERSONA;
}
