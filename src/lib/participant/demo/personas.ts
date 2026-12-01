// 시연용 이용자(가상). 로그인(Codex) 연동 전, 같은 행사가 이용자에 따라 어떻게 판정되는지 보여 주기 위한 것이다.
// 실제 로그인이 연동되면 getViewer()가 세션 정보를 읽고, 이 파일과 전환 메뉴는 시연 모드에서만 쓴다.
import type { Viewer } from "@/lib/shared/eligibility/types";

export const DEMO_PERSONA_COOKIE = "moit_demo_persona";

export interface DemoPersona {
  id: string;
  label: string;
  description: string;
  nickname: string | null;
  /** null = 비로그인 */
  viewer: Viewer | null;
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
  },
  {
    id: "yonsei",
    label: "연세대 인증 학생",
    description: "대학생 인증 완료 · 2004년생",
    nickname: "독수리",
    viewer: { student_status: "student", student_verified: true, verified_university: "yonsei", birth_date: "2004-05-10" },
  },
  {
    id: "minor",
    label: "만 18세 대학생",
    description: "자기 신고 대학생 · 2008년생 (주류 기준 미충족)",
    nickname: "새내기",
    viewer: { student_status: "student", student_verified: false, verified_university: null, birth_date: "2008-03-01" },
  },
  {
    id: "non_student",
    label: "일반인",
    description: "대학생 아님 · 1995년생",
    nickname: "동네주민",
    viewer: { student_status: "non_student", student_verified: false, verified_university: null, birth_date: "1995-07-20" },
  },
];

export const DEFAULT_PERSONA = DEMO_PERSONAS[0];

export function findPersona(id: string | undefined | null): DemoPersona {
  return DEMO_PERSONAS.find((p) => p.id === id) ?? DEFAULT_PERSONA;
}
