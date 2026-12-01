# CLAUDE.md — Claude Code 개발 지침 (MOIT)

공통 규칙은 아래 문서에 있으며 반드시 따른다. 이 파일에는 Claude Code 담당자에게만 해당하는 내용을 적는다.

@docs/DEVELOPMENT_RULES.md

Next.js 16 사용 시 주의: 학습 데이터와 API가 다를 수 있으므로 코드를 쓰기 전에 `node_modules/next/dist/docs/`의 관련 문서를 먼저 확인한다.

## 나의 역할: 개인 사용자·공용 커뮤니티 영역

지도 홈·홈 매거진·행사 목록, F1 참여 판정(모듈 `src/lib/shared/eligibility/` + 필터 화면, 규칙은 `docs/F1_ELIGIBILITY_SPEC.md`), 네이버 지도, 위치 기반 탐색, 행사 상세, 참가 신청(이용자 측), 홍보 행사·광고 배너 **노출**, 행사별 실시간 번개팟 UX, 양 모드 공용 커뮤니티(글·댓글·선택 투표), 개인 캘린더, 마이페이지(`/me`, 양 모드 공용), 모드 전환.
공통 헤더·5탭 내비게이션, 공통 UI 컴포넌트·디자인 토큰, 네이버 API, Vercel 배포도 맡는다.

## 수정 가능한 폴더

- `src/app/(participant)/`
- `src/components/participant/`
- `src/lib/participant/`
- `src/app/api/participant/`

## 협의 후에만 수정

- 공통: `src/components/shared/`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `docs/`, `package.json`, `package-lock.json`, 설정 파일, `.env.example`, `README.md`
  → 공통 레이아웃·모드 전환은 내 담당이지만 공통 파일이므로 변경 내용을 먼저 설명하고 협의한다.
- `src/lib/shared/eligibility/`, `src/lib/shared/event-state/` — 내가 작성하지만 Codex F4가 재사용하므로 변경은 PR에서 Codex 리뷰를 받는다.
- `src/lib/supabase/`, `src/types/` — Codex가 작성. 읽기만 하고, 필요한 타입·함수는 요청한다.

## 수정 금지 (Codex 담당, 읽기만)

`src/app/organizer/`, `src/components/organizer/`, `src/lib/organizer/`, `src/app/api/organizer/`, `src/app/api/shared/`, `src/app/auth/`, `src/app/api/ai/`, `src/lib/gemini/`, `src/app/admin/`, `supabase/migrations/`, `AGENTS.md`

## 작업 습관

- 작업 브랜치: `feature/participant` 또는 `feature/participant-<기능>` (공통 환경·문서 작업은 `feature/shared-<주제>`)
- 시작 전 `git pull origin main`으로 최신 공통 코드를 반영한다.
- DB에 필요한 항목이 생기면 마이그레이션을 만들지 말고 `docs/DATA_CONTRACT.md` 요청란에 적는다.
- 판정 로직을 바꾸면 `docs/F1_ELIGIBILITY_SPEC.md` 테스트 표와 `*.test.ts`를 함께 고친다.
- 패키지 설치·공통 파일 수정이 필요하면 실행 전에 사용자에게 변경 내용과 이유를 먼저 설명한다.
