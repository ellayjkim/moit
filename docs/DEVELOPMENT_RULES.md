# MOIT(모잇) 공통 개발 및 협업 규칙

> Claude Code와 ChatGPT Codex가 **함께 따르는 공통 규칙**이다. `CLAUDE.md`와 `AGENTS.md`는 모두 이 문서를 참조한다.
> 이 문서는 공통 파일이다. 고치기 전에 변경 내용과 이유를 상대 담당자와 협의한다.

## 1. 서비스와 기준 문서

대학생이 주최한 행사 중 **내가 실제로 참여할 수 있는 행사**를 걸러 보여 주고, 신청과 동행 모집(번개팟)까지 이어 주는 지도 기반 반응형 웹서비스. 모바일 브라우저 우선, 초기 지역 신촌·홍대.

| 문서 | 내용 |
|---|---|
| `docs/MOIT_PRD.pdf` | 최종 PRD (기능 요구사항) |
| `docs/DEVELOPMENT_RULES.md` | 이 문서 — 역할·폴더·브랜치·코딩 규칙 |
| `docs/DATA_CONTRACT.md` | 공통 DB·데이터 규격 (Codex 초안 → 공동 확정) |
| `docs/UI_GUIDE.md` | 공통 디자인 가이드라인 (공동 확정) |
| `README.md`, `.env.example` | 실행 방법, 환경변수 이름 |

역할 분담은 PRD 8장보다 **이 문서 2장이 우선**한다.

**이번 개발 범위에서 제외:** 내부 결제(홍보 결제는 시연용 처리), 티켓 발행, 정산·환불, 실시간 개인 채팅, 네이티브 앱.

하나의 저장소·하나의 Next.js 프로젝트·하나의 Supabase DB를 함께 쓴다. 개인 사용자와 주최자는 별도 회원 유형이 아니라 **한 계정에서 모드를 전환**한다.

## 2. 역할 분담

### 개인 사용자 영역 — Claude Code
메인 홈·행사 목록, 참여 가능 행사 필터링(F1 규칙 로직과 화면 모두), 네이버 지도 연동, 위치 기반 탐색, 행사 상세, 행사 참가 신청(이용자 측), 프리미엄 홍보 행사 **노출**, 브랜드 광고 배너 **노출**, 번개팟 커뮤니티, 행사 기획·수요조사 **참여**(투표·설문 응답), 마이페이지, 주최자 모드 전환

### 주최자·운영자 영역 — ChatGPT Codex
주최자 대시보드, Gemini API 연동·AI 포스터 분석, 행사 정보 자동 추출·등록 양식, 행사 등록·수정·취소, 등록 행사 관리, 행사별 신청자 관리, 프리미엄 홍보 신청·끌어올리기·홍보 상태 관리·시연용 결제, 신규 행사 기획·사전 수요조사 **생성**, 투표·설문 결과 집계, 운영자 행사 검수 화면, 광고 등록·수정·노출 기간·활성화 관리

### F1 참여 가능 행사 걸러내기
- 규칙 기반 걸러내기 로직과 필터 화면 모두 **Claude** 담당. 로직 위치: `src/lib/participant/filters/`
- Codex는 AI 추출 결과를 `DATA_CONTRACT.md`에 정한 참여 조건 컬럼·열거값 그대로 `events`에 저장한다. 걸러내기는 그 컬럼만 읽는다.
- 걸러내기 결과는 `참여 가능` / `확인 필요` / `제외` 세 가지. '확인 필요'는 목록에서 빼지 않고 따로 묶어 표시, 종료 행사는 자동 제외.

### 홍보·광고 경계
| | Codex | Claude |
|---|---|---|
| 프리미엄 홍보 | 신청, 끌어올리기, 홍보 상태 DB 저장, 시연용 결제 | 홍보 행사 조회 → 홈 상단 노출, '홍보' 표시, 이용자 참여 조건을 충족하는 범위에서만 노출 |
| 브랜드 광고 | 광고 이미지·링크 등록·수정, 노출 기간·활성화 관리(운영자 영역) | 홈 광고 배너 영역, 활성 광고 조회·노출, '광고' 표시, 클릭 시 링크 이동 |

Claude는 홍보 신청·광고 관리 시스템을 만들지 않는다.

### 공통 환경 구축 담당
| 항목 | 담당 |
|---|---|
| GitHub 저장소·공동 작업자 초대, Next.js 초기 프로젝트 | Claude Code 담당자 |
| 공통 레이아웃(하단 내비게이션)·모드 전환 | Claude Code 담당자 (UI_GUIDE 확정 후) |
| NAVER Maps·Geocoding API 발급 | Claude Code 담당자 |
| Vercel 배포 | Claude Code 담당자 |
| Supabase 프로젝트, 공통 DB 설계·관리, 로그인·회원 인증 | Codex 담당자 |
| Gemini API 발급 | Codex 담당자 |
| 개발 규칙·데이터 규격, 디자인 가이드 | 공동 협의 |
| 초기 행사 데이터 수집, 최종 통합 테스트 | 공동 |

## 3. 기술 스택

| 구분 | 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, `src/`, Turbopack), React 19, TypeScript |
| 스타일 | Tailwind CSS v4 (`src/app/globals.css`의 `@theme` 토큰) |
| DB·회원·이미지 | Supabase (PostgreSQL, Auth, Storage) |
| 지도 | NAVER Maps API, Geocoding API |
| AI | Gemini API(시연), Claude·ChatGPT 구독(시드 추출) — 같은 프롬프트·같은 JSON 형식 |
| 배포 | Vercel |
| 런타임 | Node.js 22 (`.nvmrc`), npm — `package-lock.json` 커밋, 버전 동일 유지 |

## 4. 폴더 구조와 소유권

```
src/
  app/
    (participant)/      [Claude]  개인 사용자 화면 (URL에 그룹명 없음)
    api/participant/    [Claude]
    organizer/          [Codex]   주최자 화면 /organizer/*
    api/organizer/      [Codex]
    api/ai/             [Codex]   AI 포스터 분석
    admin/              [Codex]   운영자 화면 /admin/*
    layout.tsx          [공통]
    globals.css         [공통]
    page.tsx            [공통]    임시 — 홈은 (participant)/page.tsx 로 이동 예정
  components/
    participant/        [Claude]
    organizer/          [Codex]   (운영자 화면 컴포넌트 포함)
    shared/             [공통]    UI_GUIDE 기준 공통 컴포넌트
  lib/
    participant/        [Claude]  filters/ = F1 걸러내기 규칙 로직
    organizer/          [Codex]
    gemini/             [Codex]   서버 전용
    supabase/           [공통]    작성: Codex
  types/                [공통]    작성: Codex (DATA_CONTRACT 기준)
supabase/migrations/    [공통]    DB 구조 생성·변경은 Codex 전담
docs/                   [공통]
CLAUDE.md               [Claude 지침]   AGENTS.md [Codex 지침]
package.json, package-lock.json, next.config.ts, tsconfig.json,
eslint.config.mjs, .env.example, .gitignore, .nvmrc, README.md   [공통]
```

## 5. 충돌 방지 규칙 (반드시 지킨다)

1. 두 AI 모두 같은 최종 PRD와 이 문서를 기준으로 개발한다.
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
| `feature/shared-foundation` | 초기 공통 개발 환경 구축 |
| `feature/participant` | Claude Code 담당 영역 |
| `feature/organizer` | ChatGPT Codex 담당 영역 |

- 공통 환경을 `main`에 통합한 뒤 `feature/participant`, `feature/organizer`를 `main`에서 만든다.
- 기능이 완성되면 각자 브랜치 → `main` PR을 열고 상대방 검토 후 병합한다. 병합 후 각자 브랜치에 `main`을 다시 반영한다.
- 공통 파일 변경은 기능 변경과 섞지 말고 별도 커밋(가능하면 별도 PR)으로 올린다.
- 커밋 메시지: `<type>(<scope>): <요약>` — type `feat|fix|chore|docs|refactor|style|test`, scope `participant|organizer|admin|db|shared`. 예: `feat(participant): 홈 행사 카드 목록 추가`
- PR 본문: 변경 이유, 확인 방법, 공통 파일 변경 여부.

## 7. 코딩 규칙

- TypeScript strict. `any` 대신 `src/types`의 공통 타입 사용. DB 컬럼명·상태값은 `DATA_CONTRACT.md`와 똑같이 쓴다.
- 기본은 Server Component, 상호작용이 필요한 컴포넌트만 `"use client"`.
- import는 `@/` 별칭 (`@/lib/...`, `@/components/...`).
- 파일명: 컴포넌트 `PascalCase.tsx`, 그 외 `kebab-case.ts`, 라우트 폴더는 소문자 kebab-case.
- 화면 문구는 한국어, 코드 식별자는 영어.
- 스타일은 Tailwind + `globals.css` 디자인 토큰. 색상값 하드코딩 금지. 공통 UI는 `src/components/shared` 사용.
- 커밋 전 `npm run lint`, `npm run typecheck`, `npm run build` 통과.
- 모바일 크롬·사파리에서 동작을 확인한다. 화면만이 아니라 실제 데이터와 연동해 작동해야 완료로 본다.

### 데이터·AI 원칙 (PRD 6장)
- 날짜·참가비·참여 대상 같은 명확한 조건 판단은 AI가 아니라 **규칙 기반 코드**가 한다.
- AI 추출 시 불확실·누락 항목은 추측하지 않고 `'확인 필요'`로 남긴다. 주최자가 확인·수정한 뒤에만 최종 등록.
- '확인 필요' 행사는 목록에서 빼지 않고 따로 묶어 표시한다. 종료된 행사는 자동 제외.
- 현재 위치는 동의를 받아 주변 행사 표시에만 쓰고 저장하지 않는다.
- 테스트용 가상 데이터는 실제 행사와 구분해 표시한다.

## 8. 환경변수·보안

- 실제 값은 `.env.local`에만 두고 GitHub에 올리지 않는다. `.env.example`에는 이름만 적는다.
- 브라우저에 노출돼도 되는 공개 식별자만 `NEXT_PUBLIC_` 접두사를 쓴다(예: 지도 Client ID). 비밀 키는 서버 코드에서만 사용한다.
- Supabase service role 키, Gemini 키, NAVER Client Secret은 서버 전용.
- 비밀 값은 메신저 등 안전한 채널로 주고받는다.

## 9. 개발 순서

| 단계 | 내용 | 상태 |
|---|---|---|
| 1 | GitHub 저장소·Next.js 초기 프로젝트 | 완료 (공동 작업자 초대 남음) |
| 2 | Supabase 프로젝트 생성·공통 DB 설계 (Codex) | 대기 |
| 3 | 폴더 구조·데이터 규격·AI 지침·디자인 확정 (공동) | 진행 중 |
| 4 | 각자 개발 브랜치 생성 | |
| 5 | 개인 사용자·주최자 기본 화면 병렬 개발 | |
| 6 | 주최자 행사 등록 ↔ 개인 사용자 행사 조회 연동 | |
| 7 | 네이버 지도·Gemini API 연동 | |
| 8 | 행사 신청 ↔ 주최자 신청자 관리 연동 | |
| 9 | 프리미엄 홍보·광고 | |
| 10 | 번개팟, 행사 기획·수요조사 (간단 구현) | |
| 11 | 운영자 화면·추가 기능 | |
| 12 | 통합 테스트·오류 수정 | |
| 13 | Vercel 배포·시연 준비 | |

> **3단계(데이터 규격·디자인) 확정 전까지 각자 영역의 본격적인 기능 개발을 시작하지 않는다.**
> 일정이 밀리면 번개팟·행사 기획·운영자 화면부터 줄이고, 걸러내기·AI 포스터 분석·신청은 지킨다.

## 10. 필수 중간 연동 테스트 (공동)

- [ ] 주최자가 등록하고 운영자가 승인한 행사가 개인 사용자 홈·지도에 표시된다
- [ ] AI가 추출한 참여 조건이 개인 사용자 필터링에 정확히 반영된다
- [ ] 개인 사용자가 신청하면 주최자 신청자 목록에 표시된다
- [ ] 주최자가 끌어올린 행사가 홈에 '홍보' 행사로 표시된다
- [ ] 주최자가 만든 설문에 응답하면 결과가 정상 집계된다
- [ ] 주최자가 행사를 수정·취소하면 개인 사용자 화면에 반영된다
- [ ] 다른 이용자의 신청 정보·개인정보에 무단 접근할 수 없다 (RLS)

## 11. 미결 사항

- [ ] DB 스키마·RLS·생성 타입 (Codex) → `DATA_CONTRACT.md`
- [ ] 로그인 수단과 운영자 권한 판별 방식 (Codex)
- [ ] UI_GUIDE 전 항목, 모드 전환 방식
- [ ] 끌어올리기 가격·횟수, 포스터 추출 정확도 목표치, 최종 발표일
