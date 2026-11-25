# Codex 담당자 인수 문서

## 1. 준비된 것 (Claude Code 담당자)

- GitHub 비공개 저장소 `ellayjkim/moit`
- Next.js **16.4.6** (App Router, `src/`, TypeScript, Tailwind CSS v4, ESLint, Turbopack), React 19.3
- Node.js 22 고정 (`.nvmrc`, `package.json` engines), npm + `package-lock.json`
- 협업 계획 STEP 5 기준 폴더 구조, 각 폴더 `README.md`에 담당 표기
- STEP 6 문서: `CLAUDE.md`, `AGENTS.md`, `docs/DEVELOPMENT_RULES.md`, `docs/DATA_CONTRACT.md`(요청 목록), `docs/UI_GUIDE.md`(체크리스트), `README.md`, `.env.example`, `docs/MOIT_PRD.pdf`
- `npm run lint` / `typecheck` / `build` 통과

**만들지 않은 것:** Supabase 프로젝트·DB·마이그레이션, 로그인, 추가 패키지, 기능 화면.

## 2. 시작 방법

1. GitHub 초대를 수락한다 (https://github.com/ellayjkim/moit/invitations).
2. 클론·실행:
   ```bash
   git clone https://github.com/ellayjkim/moit.git
   cd moit
   npm install
   cp .env.example .env.local
   npm run dev
   ```
3. Codex는 `AGENTS.md`를 자동으로 읽고, 그 안의 지시에 따라 `docs/DEVELOPMENT_RULES.md`를 읽는다.
4. `main`에 공통 환경이 병합된 뒤 `main`에서 `feature/organizer` 브랜치를 만들어 작업한다.

## 3. Codex 담당 폴더

`src/app/organizer/`, `src/components/organizer/`, `src/lib/organizer/`, `src/app/api/organizer/`, `src/app/api/ai/`, `src/lib/gemini/`, `src/app/admin/`
+ 작성 담당 공통 영역: `supabase/migrations/`, `src/lib/supabase/`, `src/types/`, `docs/DATA_CONTRACT.md`

## 4. 다음에 Codex 담당자가 할 일 (개발 순서 2~3단계)

| 순서 | 작업 | 산출물 |
|---|---|---|
| 1 | Supabase 프로젝트 생성, Claude 담당자에게 프로젝트 접근 권한 공유 | 대시보드 공유 |
| 2 | 환경변수 값 공유 (메신저 등, GitHub 금지) | `.env.local` 값 |
| 3 | 13개 공통 테이블 설계 → `docs/DATA_CONTRACT.md` 초안 | 문서 |
| 4 | 마이그레이션·RLS·Storage(포스터) | `supabase/migrations/*` |
| 5 | DB 타입·열거값 | `src/types/*` |
| 6 | Supabase 클라이언트, 로그인·회원 인증 | `src/lib/supabase/*` |
| 7 | Gemini API 발급 | `.env.local` |

F1 걸러내기 로직은 Claude 담당(`src/lib/participant/filters/`)이다. AI 추출 참여 조건은 `DATA_CONTRACT.md`에 정한 컬럼·열거값 그대로 저장해 주면 된다.

`docs/DATA_CONTRACT.md` 4~5장에 개인 사용자 영역이 필요로 하는 데이터와 요청 사항이 있다.

## 5. 함께 정할 것

- Supabase 패키지(`@supabase/supabase-js`, `@supabase/ssr`) 설치 — `package.json` 변경이므로 사전 협의
- `.env.example` 변수 이름 확정
- 로그인 수단, 운영자 권한 판별, 모드 전환 조건
- `docs/UI_GUIDE.md` 전 항목
