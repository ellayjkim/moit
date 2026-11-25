# Codex 담당자 인수 문서 (0단계 완료 · 2026-11-26)

## 1. 완료된 것 (Claude Code)

- GitHub 비공개 저장소 `ellayjkim/moit` 생성, `main` 브랜치 초기 커밋
- Next.js **16.4.6** (App Router, `src/`, TypeScript, Tailwind CSS v4, ESLint, Turbopack) 초기화
- Node.js 22 고정 (`.nvmrc`, `package.json` engines), 패키지 매니저 npm
- 영역별 폴더 생성 및 각 폴더 `README.md`에 담당자 표기
- 공통 규칙: `AGENTS.md` (단일 원본) ← `CLAUDE.md`가 `@AGENTS.md`로 불러옴
- `.env.example` (변수 이름만), `.gitignore`에서 `.env.example`만 예외 허용
- `npm run lint` / `typecheck` / `build` 통과 확인

**하지 않은 것:** Supabase 프로젝트·DB·마이그레이션, 패키지 추가 설치, 기능 화면, Vercel 연결.

## 2. Codex가 먼저 읽을 파일

1. `AGENTS.md` — 역할 분담, 폴더 소유권, 브랜치·커밋 규칙, 개발 단계 (Codex는 이 파일을 자동으로 읽음)
2. `docs/MOIT_PRD.pdf` — 최종 PRD (역할 분담은 AGENTS.md 2장이 우선)
3. `docs/DATA_CONTRACT.md` — 개인 사용자 영역이 필요로 하는 데이터 요청 목록
4. `docs/DESIGN.md` — 함께 확정할 디자인 항목

## 3. Codex 담당 폴더

```
src/app/host/  src/app/admin/  src/app/api/host/  src/app/api/admin/
src/components/host/  src/components/admin/
src/lib/supabase/  src/lib/filters/  src/lib/host/  src/lib/admin/
src/types/  supabase/
```

## 4. 1단계에서 Codex에 요청하는 작업

| 순서 | 작업 | 산출물 |
|---|---|---|
| 1 | Supabase 프로젝트 생성, 환경변수 값 공유(안전한 채널로, GitHub 금지) | `.env.local` 값 |
| 2 | DB 스키마·RLS·마이그레이션 | `supabase/migrations/*` |
| 3 | DB 타입·공통 열거값 | `src/types/*` |
| 4 | Supabase 클라이언트(서버/브라우저) | `src/lib/supabase/*` |
| 5 | F1 걸러내기 함수 시그니처(구현은 이후 가능) | `src/lib/filters/*` |
| 6 | `docs/DATA_CONTRACT.md` 확정본으로 갱신, 3장 요청 항목에 답변 | 문서 |

**Claude 측 추가 요청:** 관심 행사(찜) 저장 구조가 PRD 테이블에 없음 → 스키마에 포함 검토 부탁.

## 5. 합의가 필요한 결정

- Supabase 관련 패키지(예: `@supabase/supabase-js`, `@supabase/ssr`) 설치 — 공통 파일(`package.json`) 변경이므로 `chore/common-supabase` PR로 진행
- `.env.example` 변수 이름 확정 (현재 초안: Supabase URL·anon·service role, NAVER Map client id·secret, Gemini)
- 로그인 수단(이메일/소셜)과 운영자 권한 판별 방식
- 디자인 가이드(`docs/DESIGN.md` 체크리스트)
- 열거값 코드(영문 코드값 + 한국어 라벨 방식 제안)

## 6. 저장소 접근

1. 저장소 소유자가 GitHub에서 Codex 담당자를 collaborator로 초대: `Settings → Collaborators → Add people`
2. 클론 후 실행:
   ```bash
   git clone https://github.com/ellayjkim/moit.git
   cd moit && npm install && cp .env.example .env.local
   npm run dev
   ```
3. 작업은 `feat/db-*`, `feat/host-*`, `feat/admin-*` 브랜치에서 하고 PR로 병합 (`main` 직접 push 금지)
