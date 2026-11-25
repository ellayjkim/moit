<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — ChatGPT Codex 개발 지침 (MOIT)

**작업을 시작하기 전에 반드시 `docs/DEVELOPMENT_RULES.md`(공통 개발·협업 규칙)를 읽고 따른다.**
데이터 규격은 `docs/DATA_CONTRACT.md`, 디자인은 `docs/UI_GUIDE.md`, 기능 요구사항은 `docs/MOIT_PRD.pdf`를 기준으로 한다.
이 파일에는 ChatGPT Codex 담당자에게만 해당하는 내용을 적는다.

## 나의 역할: 주최자·운영자 영역 + 공통 DB

주최자 대시보드, Gemini API 연동·AI 포스터 분석, 행사 정보 자동 추출·등록 양식, 행사 등록·수정·취소, 등록 행사 관리, 행사별 신청자 관리, 프리미엄 홍보 신청·끌어올리기·시연용 결제, 신규 행사 기획·사전 수요조사 생성, 투표·설문 결과 집계, 운영자 행사 검수 화면, 광고 등록·관리.
Supabase 프로젝트, 공통 DB 설계·관리(전담), 로그인·회원 인증, Gemini API 발급도 맡는다.

## 수정 가능한 폴더

- `src/app/organizer/`
- `src/components/organizer/`
- `src/lib/organizer/`
- `src/app/api/organizer/`
- `src/app/api/ai/`
- `src/lib/gemini/`
- `src/app/admin/`

## 작성·관리하지만 공통인 영역 (변경 시 상대에게 공유)

- `supabase/migrations/` — DB 구조 생성·변경은 Codex 전담. 변경 전 내용과 이유를 공유한다.
- `src/lib/supabase/`, `src/types/` — `docs/DATA_CONTRACT.md`와 일치시킨다.
- `docs/DATA_CONTRACT.md` — 초안 작성 후 공동 확정.

## 협의 후에만 수정

`src/components/shared/`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `docs/` 기타 문서, `package.json`, `package-lock.json`, 설정 파일, `.env.example`, `README.md`

## 수정 금지 (Claude 담당, 읽기만)

`src/app/(participant)/`, `src/components/participant/`, `src/lib/participant/`, `src/app/api/participant/`, `CLAUDE.md`

## 작업 습관

- 작업 브랜치: `feature/organizer`
- 시작 전 `git pull origin main`으로 최신 공통 코드를 반영한다.
- 패키지 설치·공통 파일 수정이 필요하면 실행 전에 사용자에게 변경 내용과 이유를 먼저 설명한다.
- 개인 사용자 영역에서 문제가 보여도 직접 고치지 말고 알린다.
