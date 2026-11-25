<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# MOIT(모잇) 공통 개발 규칙

> 이 파일은 Claude Code와 ChatGPT Codex가 **함께 따르는 단일 규칙 문서**다.
> `CLAUDE.md`는 이 파일을 그대로 불러온다(`@AGENTS.md`). 규칙은 이 파일에서만 고친다.
> 이 파일은 공통 파일이므로 수정 전에 변경 내용과 이유를 상대 담당자에게 공유하고 합의한다.

## 1. 서비스 요약

대학생이 주최한 행사 중 **내가 실제로 참여할 수 있는 행사**를 걸러 보여 주고, 신청과 동행 모집(번개팟)까지 이어 주는 지도 기반 반응형 웹서비스. 모바일 브라우저 우선. 초기 지역 신촌·홍대.
상세 요구사항은 `docs/MOIT_PRD.pdf`(최종 PRD)를 기준으로 하되, 역할 분담은 아래 2장이 우선한다.

**이번 개발 범위에서 제외:** 내부 결제, 티켓 발행, 정산·환불, 실시간 개인 채팅, 네이티브 앱.

## 2. 역할 분담 (최신 · PRD 8장보다 우선)

| 담당 | 도구 | 영역 |
|---|---|---|
| 팀원 A | **Claude Code** | **개인 사용자 영역**: 하단 탭 4개(홈·지도·행사 기획·마이페이지), 행사 상세, 신청서 제출(이용자 측), 번개팟, 행사 기획·수요조사 화면, 홍보·광고의 **조회·노출**, Codex 코드 리뷰 |
| 팀원 B | **ChatGPT Codex** | **공통 DB**(Supabase 프로젝트·스키마·마이그레이션·RLS·타입), Supabase 클라이언트, **F1 걸러내기 규칙 로직**, AI 포스터 분석, **주최자 모드**(행사 등록·신청자 관리·끌어올리기), **운영자 화면**, 광고 데이터 관리, Claude 코드 리뷰 |

- 프리미엄 홍보(F6)·브랜드 광고(F7): Claude는 개인 사용자 화면에서 **데이터를 조회해 '홍보'/'광고' 표시와 함께 노출하는 부분만** 맡는다. 홍보 신청·결제·광고 관리 시스템은 Claude가 만들지 않는다.
- F1 걸러내기: 규칙 로직(`src/lib/filters`)은 Codex, 필터 UI와 호출은 Claude.
- F4 신청: 이용자 신청서 제출 화면은 Claude, 신청 데이터 구조·주최자 신청자 목록은 Codex.
- 시드 데이터 수집과 발표 준비는 함께 한다.

## 3. 기술 스택

| 구분 | 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, `src/` 디렉터리, Turbopack), React 19, TypeScript |
| 스타일 | Tailwind CSS v4 (`src/app/globals.css`의 `@theme` 토큰 사용) |
| DB·회원·이미지 | Supabase (PostgreSQL, Auth, Storage) — **Codex 담당** |
| 지도 | NAVER Maps API, Geocoding API |
| AI | Gemini API(시연), Claude·ChatGPT 구독(시드 추출) — 세 AI 모두 같은 프롬프트·같은 JSON 형식 |
| 배포 | Vercel |
| 런타임 | Node.js 22 (`.nvmrc`), 패키지 매니저 **npm** (`package-lock.json` 커밋) |

## 4. 폴더 구조와 소유권

```
src/
  app/
    layout.tsx, globals.css, page.tsx   [공통]
    (user)/          [Claude]  하단 탭·행사 상세·번개팟·행사 기획 (URL에 그룹명 없음)
    host/            [Codex]   주최자 모드  /host/*
    admin/           [Codex]   운영자 화면  /admin/*
    api/user/        [Claude]  개인 사용자 Route Handler
    api/host/        [Codex]   주최자 Route Handler (AI 포스터 분석 포함)
    api/admin/       [Codex]   운영자 Route Handler
  components/
    ui/              [공통]    버튼·카드·배지 등 공통 UI
    user/            [Claude]
    host/            [Codex]
    admin/           [Codex]
  lib/
    supabase/        [Codex]   Supabase 클라이언트 (모두 사용)
    filters/         [Codex]   F1 걸러내기 규칙 로직 (Claude가 호출)
    user/            [Claude]
    host/, admin/    [Codex]
  types/             [Codex·공통] DB 타입·공통 데이터 타입
supabase/            [Codex]   migrations, seed
docs/                [공통]    PRD 요약, 데이터 규격, 디자인 가이드, 협업 문서
AGENTS.md, CLAUDE.md, package.json, package-lock.json, next.config.ts,
tsconfig.json, eslint.config.mjs, .env.example, .gitignore, .nvmrc   [공통]
```

### 소유권 규칙 (반드시 지킨다)
1. **자기 담당 폴더만 수정한다.** 상대 담당 폴더의 파일은 읽기만 한다.
2. **공통 파일**(`[공통]` 표시)을 고쳐야 하면, 고치기 전에 *무엇을·왜* 바꾸는지 설명하고 상대 담당자 합의를 받는다. 공통 파일 변경은 기능 PR과 섞지 말고 `chore/common-*` 브랜치의 별도 PR로 올린다.
3. **DB 구조 변경은 Codex 한 사람만** 한다. Claude가 필요한 컬럼·테이블이 있으면 `docs/DATA_CONTRACT.md`에 요청을 적고 Codex에 전달한다. Claude는 마이그레이션을 직접 만들지 않는다.
4. **새 패키지 설치**는 설치 전에 패키지 이름·용도·대안을 설명하고 합의한다(`package.json`, `package-lock.json`은 공통 파일).
5. 상대 영역의 기능이 필요하면 직접 구현하지 말고 인터페이스(함수 시그니처·API 응답 형식)를 요청한다.

## 5. 개발 단계 (순차 진행)

각 단계의 완료 기준을 채워야 다음 단계로 넘어간다. 전체 기능을 한꺼번에 구현하지 않는다.

| 단계 | 내용 | 상태 |
|---|---|---|
| 0 | 공통 개발 환경: 저장소, Next.js 초기화, 폴더 구조, 공통 규칙 | 완료 |
| 1 | 공통 규격 확정: DB 스키마·타입(Codex), 데이터 규격, 디자인 가이드, 환경변수 | **진행 예정** |
| 2 | 영역별 기능 개발 (Claude: 개인 사용자 / Codex: 주최자·운영자) | 1단계 확정 후 |
| 3 | 통합·교차 리뷰·모바일 크롬/사파리 확인·Vercel 배포 | |

> **1단계가 확정되기 전까지 개인 사용자 영역의 본격적인 기능 개발을 하지 않는다.**
> 일정이 밀리면 번개팟·행사 기획·운영자 화면부터 줄이고, 걸러내기·AI 포스터 분석·신청은 지킨다.

## 6. 작업 방식

- 기능 하나마다 **계획 → 구현 → 실행 확인 → 커밋** 순서로 작게 진행한다.
- 화면만 있는 것이 아니라 **실제 데이터와 연동해 작동해야 완료**로 본다.
- 모바일 크롬·사파리에서 동작을 확인한다.

### Git / PR
- `main`에 직접 push하지 않는다. 모든 변경은 브랜치 → Pull Request → 상대 담당자(또는 상대 AI) 리뷰 → 병합.
- 브랜치 이름:
  - Claude: `feat/user-<기능>`, `fix/user-<내용>`
  - Codex: `feat/db-<내용>`, `feat/host-<기능>`, `feat/admin-<기능>`, `fix/host-<내용>`
  - 공통 파일: `chore/common-<내용>`
- 커밋 메시지: `<type>(<scope>): <요약>` — type은 `feat|fix|chore|docs|refactor|style|test`, scope는 `user|host|admin|db|common`. 예: `feat(user): 홈 행사 목록 카드 추가`
- PR 본문에 변경 이유, 확인 방법, 공통 파일 변경 여부를 적는다.
- 작업 시작 전 `git pull --rebase origin main`으로 최신 상태를 받는다.

### 코딩 규칙
- TypeScript strict. `any` 대신 `src/types`의 공통 타입을 쓴다.
- 기본은 Server Component. 상호작용이 필요한 컴포넌트만 `"use client"`.
- import 경로는 `@/` 별칭 사용 (`@/lib/...`, `@/components/...`).
- 파일명: 컴포넌트 `PascalCase.tsx`, 그 외 `kebab-case.ts`. 라우트 폴더는 소문자 kebab-case.
- 사용자에게 보이는 문구는 한국어. 코드 식별자는 영어.
- 스타일은 Tailwind 유틸리티 + `globals.css` 디자인 토큰. 임의 색상값 하드코딩 금지(디자인 가이드 확정 후 토큰 사용).
- 커밋 전 `npm run lint`와 `npm run build`가 통과해야 한다.

### 데이터·AI 원칙 (PRD 6장)
- 날짜·참가비·참여 대상 같은 명확한 조건 판단은 AI가 아니라 **규칙 기반 코드**가 한다.
- AI 추출 시 불확실·누락 항목은 추측하지 않고 `'확인 필요'`로 남긴다. 주최자가 확인·수정한 뒤에만 최종 등록.
- '확인 필요' 행사는 목록에서 빼지 않고 따로 묶어 표시한다. 종료된 행사는 자동 제외.
- 현재 위치는 동의를 받아 주변 행사 표시에만 쓰고 저장하지 않는다.
- 테스트용 가상 데이터는 실제 행사와 구분해 표시한다.

## 7. 환경변수·보안

- API 키는 서버 환경변수에만 둔다. 브라우저에 노출돼도 되는 값만 `NEXT_PUBLIC_` 접두사를 쓴다.
- `.env*` 파일은 GitHub에 올리지 않는다. 변수 **이름**만 `.env.example`에 기록한다(공통 파일).
- Supabase service role 키는 서버 코드에서만 사용한다.

## 8. 미결 사항 (1단계에서 확정)

- [ ] DB 스키마·RLS·생성 타입 (Codex) → `docs/DATA_CONTRACT.md` 갱신
- [ ] 개인 사용자 영역이 쓸 조회 인터페이스(행사 목록·상세, 홍보·광고 조회, 신청 제출) 형식
- [ ] F1 걸러내기 함수 시그니처 (Codex)
- [ ] 디자인 가이드: 색상·타이포·간격·공통 UI 컴포넌트 목록 → `docs/DESIGN.md`
- [ ] 인증 방식(Supabase Auth 로그인 수단)과 권한(일반·운영자) 판별 방식
- [ ] 끌어올리기 가격·횟수 기준, 포스터 추출 정확도 목표치, 최종 발표일
