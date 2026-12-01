<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — ChatGPT Codex 개발 지침 (MOIT)

작업 전에 [공통 개발 및 협업 규칙](docs/DEVELOPMENT_RULES.md)을 읽고 따른다. 데이터와 권한은 [DATA_CONTRACT v1.0](docs/DATA_CONTRACT.md), 디자인은 [UI_GUIDE](docs/UI_GUIDE.md), F1 판정과 회귀 사례는 [F1 명세](docs/F1_ELIGIBILITY_SPEC.md), 대학·지역 코드는 [표준 코드 목록](docs/STANDARD_CODES.md)을 기준으로 한다. 기존 PRD와의 변경 사항은 공통 데이터 규격의 변경 기록을 따른다.

## 담당 영역

- 주최자 대시보드·캘린더, AI 포스터 분석·등록, 행사 수정·검수 요청·승인 후 공개·취소·종료, 정원 및 접수 관리, 신청자 관리.
- F4 신청 서버, 프리미엄 홍보 신청·활성 시간·일시정지·재개·시연 결제, 운영자 검수·신고·광고 관리.
- Supabase Auth·세션, 공통 DB·RLS·Storage·Realtime 권한·생성 타입을 담당한다. 커뮤니티와 번개팟의 DB·제한 조회·집계·운영자 처리는 Codex, 두 모드의 공용 커뮤니티와 번개팟 사용자 기능은 Claude 담당이다.

## 담당 경로와 공통 경계

- Codex 경로는 `src/app/organizer/`, `src/app/admin/`, `src/app/auth/`, `src/app/api/organizer/`, `src/app/api/ai/`, `src/app/api/shared/`, `src/components/organizer/`, `src/lib/organizer/`, `src/lib/gemini/`다.
- `supabase/migrations/`, `src/lib/supabase/`, `src/types/`, `docs/DATA_CONTRACT.md`는 Codex가 작성·관리하고 공통 변경을 공유한다. DB 적용은 리뷰와 별도 승인 후 Codex가 진행한다.
- `src/lib/shared/eligibility/`와 `src/lib/shared/event-state/`는 Claude가 작성하고 양측이 변경을 리뷰한다. Codex는 F4 서버에서 같은 순수 판정과 시간·접수 유틸을 재사용한다. `getPromotionUsage()`는 Codex가 홍보 영역에서 작성하고 Claude가 리뷰한다.
- Claude의 참여자 폴더와 `CLAUDE.md`는 읽기만 한다. 공용 `/me`·`/community` 사용자 UI와 공통 컴포넌트는 Claude가 작성하고 Codex가 리뷰·재사용한다. 루트 레이아웃·CSS·페이지, 공통 컴포넌트, 공통 문서·설정·패키지·브랜드 자산 변경은 사전 협의한다.

## 작업 및 검증

- 작업 시작 전 상태·브랜치·최신 `main`을 확인한다. 담당 기능은 `feature/organizer-<기능>`, 공통 문서는 별도 작업 브랜치에서 진행해 상대 담당자 리뷰를 거쳐 통합한다.
- `.nvmrc`의 Node 버전과 `package-lock.json`을 사용해 `npm ci`로 설치한다. 커밋 전 `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`를 실행한다. 새 작업 트리에 Next.js 생성 타입이 없으면 `npm exec -- next typegen`으로 먼저 생성한다. 테스트 파일이 없으면 러너 실행 확인으로 기록한다.
- 공통 DB 타입과 공개 DTO를 분리한다. 서버에서 세션·소유권·DB 권한을 확인하고 키와 개인정보를 로그나 Git에 남기지 않는다. 상대 영역에서 수정이 필요하면 담당자에게 영향과 필요한 인터페이스를 전달한다.
