# MOIT(모잇) 공통 개발 및 협업 규칙

> Claude Code와 ChatGPT Codex가 **함께 따르는 공통 규칙**이다. `CLAUDE.md`와 `AGENTS.md`는 모두 이 문서를 참조한다.
> 이 문서는 공통 파일이다. 고치기 전에 변경 내용과 이유를 상대 담당자와 협의한다.
> 2026-11-30: DATA_CONTRACT v1.0·UI_GUIDE v0.2 최종 협의(`docs/CONTRACT_REVIEW_v1.0_REPLY.md`)를 반영했다.

## 1. 서비스와 기준 문서

대학생이 주최한 행사 중 **내가 실제로 참여할 수 있는 행사**를 걸러 보여 주는 지도 기반 반응형 웹서비스다.

- 신청, 행사별 공개 대화(번개팟), 함께 기획하기 커뮤니티까지 이어 준다.
- 모바일 브라우저를 우선하고, 초기 지역은 신촌·홍대다.

| 문서 | 내용 |
|---|---|
| `docs/MOIT_PRD.pdf` | 최초 PRD (기능 요구사항). 아래 문서와 다르면 아래 문서가 우선 |
| `docs/DEVELOPMENT_RULES.md` | 이 문서 — 역할·폴더·라우트·브랜치·코딩 규칙 |
| `docs/DATA_CONTRACT.md` | 공통 DB·데이터 규격 v1.0 (Codex 작성 → 공동 확정) |
| `docs/F1_ELIGIBILITY_SPEC.md` | F1 참여 판정 규칙·테스트 표 (Claude 작성 → 공동 확정) |
| `docs/UI_GUIDE.md` | 공통 디자인 가이드 v0.2 (공동 확정) |
| `docs/CONTRACT_REVIEW_*.md` | 협의 기록 (회신 원문) |
| `README.md`, `.env.example` | 실행 방법, 환경변수 이름 |

역할 분담은 PRD 8장보다 **이 문서 2장이 우선**한다.

**이번 개발 범위에서 제외되는 것**

- 실제 결제·정산·환불(홍보 결제는 시연용 처리), 티켓 발행
- 개인 간 DM, 알림 기능
- 네이티브 앱
- AI 자연어 추천

하나의 저장소, 하나의 Next.js 프로젝트, 하나의 Supabase DB를 함께 쓴다. 개인 사용자와 주최자는 별도 회원 유형이 아니라 **한 계정에서 모드를 전환**한다. 모드 쿠키는 화면 표시용이고 권한의 근거가 아니다.

## 2. 역할 분담

A = Claude Code, B = ChatGPT Codex. 기능별 상세 경계는 `DATA_CONTRACT.md` 1장 표를 따른다.

### 개인 사용자·공용 커뮤니티 영역 — Claude Code (A)

- 탐색: 지도 홈(`/`), 홈 매거진, 행사 목록, 네이버 지도·위치 기반 탐색
- F1 참여 판정 모듈과 필터 화면
- 행사 화면: 행사 상세, 참가 신청(이용자 측 UX)
- 노출: 프리미엄 홍보 행사 **노출**, 브랜드 광고 배너 **노출**
- 커뮤니티: 행사별 실시간 번개팟 UX, 양 모드 공용 커뮤니티(글·댓글·선택 투표·작성자 결과)
- 개인 영역: 개인 캘린더, 마이페이지(`/me`, 양 모드 공용), 모드 전환
- 공통 레이아웃: 공통 헤더·5탭 내비게이션, 공통 UI 컴포넌트(배지·카드·칩·달력 등) 선작성. Codex가 리뷰하고 재사용한다.

### 주최자·운영자·공통 DB 영역 — ChatGPT Codex (B)

- 계정·DB: Supabase Auth·세션, 공통 DB·RLS·Storage·마이그레이션·생성 타입, 공통 서버 API(`/api/shared/*`)
- 주최자 행사 관리: 대시보드, Gemini AI 포스터 분석·등록 양식, 행사 등록·수정·검수 요청·공개·취소·종료, 정원·수동 마감, 신청자 관리
- 홍보·캘린더: 프리미엄 홍보 신청·누적 시간·일시정지·재개·시연 결제, 주최자 캘린더
- 커뮤니티 서버: 커뮤니티·번개팟의 DB·권한·집계·Realtime 권한
- 운영자 화면: 검수·신고·광고 관리

### F1 참여 판정

- 순수 판정 모듈 위치는 `src/lib/shared/eligibility/`다. **Claude**가 작성하고, 수정할 때는 양측이 리뷰한다. 규칙과 테스트 표는 `docs/F1_ELIGIBILITY_SPEC.md`에 있다.
- Codex는 F4 신청 서버에서 같은 모듈로 최종 재검증한다. 클라이언트 계산은 화면용이며 권한의 근거가 아니다.
- 판정 결과는 네 가지다: `참여 가능` / `확인 필요` / `인증 시 참여 가능` / `참여 불가`.
  - '확인 필요'는 목록에서 빼지 않고 따로 묶는다.
  - 종료 행사는 자동 제외한다.
  - 주류 법정 연령 미충족 행사는 필터와 관계없이 노출하지 않는다.

### 홍보·광고 경계

| | Codex | Claude |
|---|---|---|
| 프리미엄 홍보 | 신청·동의, 누적 활성 시간·일시정지·재개·종료, 홍보 상태 DB 저장, 시연용 결제 | 서버가 준 활성 상태로 홈 카테고리·지도 목록 우대, '홍보' 표시, 참여 가능(eligible) 이용자에게만 우대 |
| 브랜드 광고 | 광고 이미지·링크 등록·수정, 노출 기간·활성화 관리(운영자 영역) | 홈 광고 배너 영역, 활성 광고 조회·노출, '광고' 표시, 클릭 시 링크 이동 |

Claude는 홍보 신청·광고 관리 시스템을 만들지 않는다.

### 공통 환경 구축 담당

| 항목 | 담당 |
|---|---|
| GitHub 저장소·공동 작업자 초대, Next.js 초기 프로젝트 | Claude Code 담당자 |
| 공통 레이아웃(헤더·5탭)·모드 전환, 디자인 토큰·폰트·브랜드 자산 배치 | Claude Code 담당자 |
| NAVER Maps·Geocoding API 발급, Vercel 배포 | Claude Code 담당자 |
| Supabase 프로젝트, 공통 DB 설계·관리, 로그인·회원 인증 | Codex 담당자 |
| Gemini API 발급 | Codex 담당자 |
| 개발 규칙·데이터 규격, 디자인 가이드 | 공동 협의 |
| 초기 행사 데이터 수집, 최종 통합 테스트 | 공동 |

## 3. 기술 스택

| 구분 | 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, `src/`, Turbopack), React 19, TypeScript |
| 스타일 | Tailwind CSS v4 (`src/app/globals.css`의 `@theme` 토큰), 라이트 모드만 |
| 글꼴 | Wanted Sans(한글·본문, `src/app/fonts/` 가변 글꼴, `next/font/local`, SIL OFL 1.1), Space Grotesk(영문·숫자, `next/font/google`) |
| 아이콘 | `lucide-react` (선 굵기 1.75~2) |
| DB·회원·이미지·실시간 | Supabase (PostgreSQL, Auth, Storage, Realtime) — `@supabase/supabase-js`, `@supabase/ssr` |
| 지도 | NAVER Maps API, Geocoding API |
| AI | Gemini API(시연), Claude·ChatGPT 구독(시드 추출) — 같은 프롬프트·같은 JSON 형식 |
| 테스트 | Vitest (`npm test`) — 순수 로직 단위 테스트 |
| 배포 | Vercel |
| 런타임 | Node.js 22.12 이상 22.x (`engines`), 팀 검증 버전 22.23.5 (`.nvmrc`), npm — `package-lock.json` 커밋 |

## 4. 폴더 구조와 소유권

```
src/
  app/
    (participant)/      [Claude]  개인 사용자·공용 화면 (URL에 그룹명 없음)
    api/participant/    [Claude]
    api/shared/         [Codex]   공통 서버 API (공개 행사·신청·광고 등)
    auth/               [Codex]   로그인·가입 화면
    organizer/          [Codex]   주최자 화면 /organizer/*
    api/organizer/      [Codex]
    api/ai/             [Codex]   AI 포스터 분석
    admin/              [Codex]   운영자 화면 /admin/*
    layout.tsx          [공통]
    globals.css         [공통]    디자인 토큰
    page.tsx            [공통]    임시 — 지도 홈은 (participant)/page.tsx 로 이동 예정
    favicon.ico, icon.svg, apple-icon.png   [공통] 브랜드 아이콘
  components/
    participant/        [Claude]
    organizer/          [Codex]   (운영자 화면 컴포넌트 포함)
    shared/             [공통]    UI_GUIDE 기준 공통 컴포넌트 (Claude 선작성, Codex 리뷰)
  lib/
    participant/        [Claude]
    shared/eligibility/ [공통]    F1 판정 모듈 — 작성 Claude, 수정 시 양측 리뷰
    shared/event-state/ [공통]    KST 날짜·행사 시간·접수 상태 순수 유틸 — 작성 Claude, 양측 리뷰 (위치 확정)
    organizer/          [Codex]   홍보 사용 시간 계산(getPromotionUsage) 포함, Claude 리뷰
    gemini/             [Codex]   서버 전용
    supabase/           [공통]    작성: Codex
  types/                [공통]    작성: Codex (DATA_CONTRACT 기준, database.ts = DB 생성 타입)
public/brand/           [공통]    로고·워드마크 (원본 형태·색 변경 금지)
supabase/migrations/    [공통]    DB 구조 생성·변경은 Codex 전담
docs/                   [공통]
CLAUDE.md               [Claude 지침]   AGENTS.md [Codex 지침]
package.json, package-lock.json, next.config.ts, tsconfig.json, vitest.config.mts,
eslint.config.mjs, .env.example, .gitignore, .nvmrc, README.md   [공통]
```

### 라우트

| 경로 | 화면 | 담당 |
|---|---|---|
| `/` | 지도 (기본 진입) | Claude |
| `/home` | 홈 매거진 | Claude |
| `/events/[id]`, `/events/[id]/chat` | 행사 상세, 번개팟 | Claude |
| `/community` 이하 | 커뮤니티 (양 모드 공용, 내비게이션만 모드별) | Claude |
| `/calendar` | 개인 캘린더 | Claude |
| `/me` | 마이페이지 (양 모드 공용, 모드별 메뉴) | Claude |
| `/organizer`, `/organizer/events` 이하, `/organizer/calendar` | 주최자 대시보드·행사 관리·캘린더 | Codex |
| `/auth/*` | 로그인·가입 | Codex |
| `/admin/*` | 운영자 | Codex |

세부 경로는 구현하면서 충돌이 생기면 이 표를 함께 고친다. `/organizer/me`는 만들지 않는다.

## 5. 충돌 방지 규칙 (반드시 지킨다)

1. 두 AI 모두 같은 기준 문서(1장 표)와 이 문서를 기준으로 개발한다.
2. 각 AI는 **지정된 담당 폴더의 파일만** 수정한다.
3. 상대방 담당 코드나 공통 파일을 임의로 수정·삭제하지 않는다. 필요하면 **무엇을·왜** 바꾸는지 먼저 설명하고 협의한다.
4. **DB 구조 변경은 Codex 담당자가 전담**한다. Claude는 마이그레이션을 만들지 않고, 필요한 항목은 `docs/DATA_CONTRACT.md` 요청란에 적어 전달한다.
5. 새 패키지 설치·기술 스택 변경은 패키지 이름·용도·대안을 설명하고 사전 협의한다.
6. `main`에서 직접 기능을 개발하지 않는다.
7. 기능별로 **구현 → 실행 확인 → 오류 수정 → 커밋** 순서로 작게 진행한다.
8. Pull Request로 상대방 검토를 거친 뒤 `main`에 통합한다.
9. 작업 시작 전 최신 `main`을 받아 반영한다.
10. 마지막 날 한꺼번에 통합하지 않고 기능별로 중간 연동 테스트를 한다.
11. API 키·개인정보가 담긴 파일은 GitHub에 올리지 않는다.
12. AI가 만든 코드에 문제가 생겨도 상대방 영역을 임의로 고쳐 해결하지 않는다. 상대 담당자에게 알린다.
13. 상대 영역의 기능이 필요하면 직접 구현하지 말고 인터페이스(함수 시그니처·API 응답 형식)를 요청한다.

## 6. 브랜치·커밋

| 브랜치 | 용도 |
|---|---|
| `main` | 정상 작동하는 공통 프로젝트 |
| `feature/shared-<주제>` | 공통 환경·문서 작업 (예: `feature/shared-setup`) |
| `feature/participant`, `feature/participant-<기능>` | Claude Code 담당 영역 |
| `feature/organizer`, `feature/organizer-<기능>` | ChatGPT Codex 담당 영역 |

- 기능이 완성되면 각자 브랜치에서 `main`으로 PR을 열고, 상대방 검토 후 병합한다.
- 병합 후 각자 브랜치에 `main`을 다시 반영한다.
- 공통 파일 변경은 기능 변경과 섞지 말고 별도 커밋으로 올린다. 가능하면 별도 PR로 올린다.
- 커밋 메시지는 `<type>(<scope>): <요약>` 형식이다.
  - type: `feat|fix|chore|docs|refactor|style|test`
  - scope: `participant|organizer|admin|db|shared`
  - 예: `feat(participant): 홈 행사 카드 목록 추가`
- PR 본문에는 변경 이유, 확인 방법, 공통 파일 변경 여부를 적는다.

## 7. 코딩 규칙

- TypeScript strict. `any` 대신 `src/types`의 공통 타입 사용. DB 컬럼명·상태값은 `DATA_CONTRACT.md`와 똑같이 쓴다.
- 기본은 Server Component, 상호작용이 필요한 컴포넌트만 `"use client"`.
- import는 `@/` 별칭 (`@/lib/...`, `@/components/...`).
- 파일명: 컴포넌트 `PascalCase.tsx`, 그 외 `kebab-case.ts`, 테스트 `*.test.ts`, 라우트 폴더는 소문자 kebab-case.
- 화면 문구는 한국어, 코드 식별자는 영어.
- 스타일은 Tailwind + `globals.css` 디자인 토큰(`bg-brand-lime`, `text-status-eligible-fg` 등). 색상값 하드코딩 금지. 공통 UI는 `src/components/shared` 사용.
- 커밋 전 `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` 통과.
- 모바일 크롬·사파리에서 동작을 확인한다. 화면만이 아니라 실제 데이터와 연동해 작동해야 완료로 본다.

### 데이터·AI 원칙

- 날짜·참가비·참여 대상·연령 같은 명확한 조건 판단은 AI가 아니라 **규칙 기반 코드**(F1 모듈)가 한다.
- AI 추출 시 불확실·누락 항목은 추측하지 않고 `'확인 필요'`로 남긴다. 주최자가 확인·수정한 뒤 검수 요청 → 운영자 승인 → 주최자 공개 순서로 등록된다.
- '확인 필요' 행사는 목록에서 빼지 않고 따로 묶어 표시한다. 종료된 행사는 자동 제외한다.
- 현재 위치는 동의를 받아 주변 행사 표시에만 쓰고 저장하지 않는다. 생년월일은 보호된 회원 정보로만 다루고 공개 DTO에 넣지 않는다.
- 테스트용 가상 데이터는 `data_scope`로 실제 행사와 구분하고, 화면에 '시연' 표시를 한다.

## 8. 환경변수·보안

- 실제 값은 `.env.local`에만 두고 GitHub에 올리지 않는다. `.env.example`에는 이름만 적는다.
- 브라우저에 노출돼도 되는 공개 식별자만 `NEXT_PUBLIC_` 접두사를 쓴다(예: 지도 Client ID). 비밀 키는 서버 코드에서만 사용한다.
- Supabase service role 키, Gemini 키, NAVER Client Secret은 서버 전용.
- 비밀 값은 메신저 등 안전한 채널로 주고받는다.

## 9. 개발 순서

| 단계 | 내용 | 상태 |
|---|---|---|
| 1 | GitHub 저장소·Next.js 초기 프로젝트, 공동 작업자 초대 | 완료 |
| 2 | 데이터 규격·F1 명세·디자인 가이드 협의 | 완료 (확정본 문서 반영 중) |
| 3 | 공통 설정: 패키지·폰트·토큰·브랜드 자산·개발 규칙 | 진행 중 (`feature/shared-setup`) |
| 4 | Supabase 마이그레이션·공통 타입·RLS (Codex) | 대기 |
| 5 | P0: 수동 등록·검수·공개 ↔ 지도·목록·상세, F1·F4·신청자 관리, AI 자동 채움 | |
| 6 | P1: 홍보·광고·홈, 개인·주최자 캘린더 | |
| 7 | P2: 커뮤니티·투표, 실시간 번개팟, 신고·차단 | |
| 8 | P3: 참석 자기 기록, 대학 인증, 운영자 고도화 | |
| 9 | 통합 테스트·오류 수정, Vercel 배포·시연 준비 | |

> 일정이 밀리면 P3 → P2 순서로 줄이고, P0(승인·공개 최소 경로, 걸러내기, AI 포스터 분석, 신청)는 지킨다.

## 10. 필수 중간 연동 테스트 (공동)

- [x] 주최자가 등록하고 운영자가 승인한 뒤 주최자가 공개한 행사가 개인 사용자 홈·지도에 표시된다 (2026-12-14, 통합 홈 노출 및 Production 지도 핀 확인)
- [ ] AI가 추출하고 주최자가 확인한 참여 조건이 개인 사용자 판정에 정확히 반영된다
- [x] 개인 사용자가 신청하면 주최자 신청자 목록에 표시되고 정원이 반영된다 (2026-12-14, `6a8059a`와 공유 개발 DB에서 기존 QA 접수 1건 및 정원 1/20 확인)
- [ ] 홍보 중인 행사가 참여 가능 이용자에게만 '홍보'로 우대된다. 만석·수동 마감 때는 일시정지된다
- [ ] 커뮤니티 투표 응답이 정상 집계되고 작성자만 개인별 응답을 본다
- [ ] 주최자가 행사를 수정·취소하면 개인 사용자 화면과 번개팟에 반영된다
- [ ] 다른 이용자의 신청 정보·생년월일 등 개인정보에 무단 접근할 수 없다 (RLS)

## 11. 미결 사항

- [ ] DATA_CONTRACT v1.0 확정본, 마이그레이션·RLS·생성 타입 (Codex)
- [x] F1 공통 유틸 위치 `src/lib/shared/event-state/` — 명세 v0.5와 구현 일치
- [x] F1 공통 필드명 및 이유 코드 — 명세 v0.5, 6장 이유 코드 목록 및 DATA_CONTRACT 기준
- [x] F1 연령 기준일 — KST 행사 시작일과 판정일 중 늦은 날짜로 확정 및 구현
- [ ] 대학·지역 표준 코드 목록 (Claude 초안 → Codex 저장 표현)
- [ ] 홍보 가격·판매 형태(시연), 포스터 추출 정확도 목표치, 최종 발표일

### 제출 이후 후속 개발

- 관리자 신고 처리 화면(P3). 관리자 전용 신고 조회 RPC는 구현돼 있다. 화면과 상태 전이·처리 이력은 후속 범위다.
- 주최자 대시보드의 별도 수요조사 결과 카드. 현재 수요조사와 투표는 공통 커뮤니티에서 이용한다.
