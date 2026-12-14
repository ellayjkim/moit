# MOIT(모잇)

> 새로운 발견이 새로운 만남으로. — FIND IT. JOIN IT. MAKE IT.

대학생이 주최한 행사 중 **내가 실제로 참여할 수 있는 행사**를 지도와 홈에서 골라 보여 주고, 신청·행사별 실시간 대화(번개팟)·커뮤니티 투표까지 이어 주는 반응형 웹서비스다. 한 계정에서 개인 사용자 모드와 주최자 모드를 전환하고, 운영자가 행사를 검수한다.

| 항목 | 내용 |
|---|---|
| 서비스 주소 | https://moit-one.vercel.app |
| PRD (최종) | [docs/MOIT_PRD.md](docs/MOIT_PRD.md) — 기능 정의서·워크플로우 포함 (v2.0, 2026.12.14) |
| 팀 | 김윤지 (Claude Code: 개인 사용자·공용 영역), 이서진 (ChatGPT Codex: 주최자·운영자·DB 영역) |
| 과목 | [인공지능프로그래밍] 2인 1조 기말 프로젝트 |

## PRD 기능 ↔ 구현 위치

기능 ID는 [PRD 5장](docs/MOIT_PRD.md#5-기능-정의서)과 같다. 화면 경로는 운영 주소 뒤에 붙여 확인한다.

### 개인 사용자

| ID | 기능 | 화면 | 주요 코드 |
|---|---|---|---|
| F1 | 참여 가능 행사 걸러내기 (4가지 판정, 사유 코드, 주류 연령 숨김) | 홈·지도·상세 배지 | `src/lib/shared/eligibility/` (`evaluate.ts`, `classify.ts`, `age.ts`, `reasons.ts`, 테스트 `*.test.ts`), 명세 `docs/F1_ELIGIBILITY_SPEC.md` |
| F1-a | 개인 맞춤 필터 | `/`, `/home`, `/me/preferences` | `src/lib/shared/eligibility/preferences.ts`, `src/lib/participant/preferences/`, `src/components/participant/PersonalFilterCard.tsx` |
| F2 | 네이버 지도·지역·현재 위치 | `/` | `src/components/participant/map/`, `src/lib/participant/map/` |
| F2-a | 홈 매거진·마감 임박·확인 필요 묶음 | `/home` | `src/lib/participant/home/`, `src/components/participant/HomeFilters.tsx`, `DeadlineSoonList.tsx`, `CollapsedGroup.tsx` |
| F3 | 행사 상세·링크 공유·관심 저장 | `/events/[id]` | `src/app/(participant)/events/[id]/`, `src/lib/participant/events/`, `src/lib/participant/favorites/` |
| F4 | 신청 제출·상태·취소 | `/events/[id]/apply`, `/me` | `src/lib/participant/applications/`, `src/components/participant/ApplyForm.tsx`, 서버 재검증 `src/lib/supabase/f1-server.ts` |
| F6 | 홍보 노출 (참여 가능 이용자에게만 우대) | `/home`, `/` | `src/lib/shared/eligibility/sort.ts`, `src/lib/participant/list/` |
| F7 | 브랜드 광고 배너 | `/home` | `src/components/participant/AdBanner.tsx` |
| F8 | 행사별 실시간 번개팟 | `/events/[id]/chat` | `src/components/participant/chat/ChatRoom.tsx`, `src/lib/participant/chat/`, 실시간 구독 `src/lib/supabase/p2-subscribe.ts` |
| F9 | 커뮤니티 글·댓글·선택 투표·작성자 결과 | `/community` 이하 | `src/app/(participant)/community/`, `src/components/participant/community/`, `src/lib/participant/community/` |
| F10-a | 신고·차단 | `/report`, `/me/blocked` | `src/lib/participant/safety/`, `src/components/participant/SafetyActions.tsx` |
| F12 | 개인 캘린더 | `/calendar` | `src/lib/participant/calendar/`, `src/components/participant/MonthCalendar.tsx` |
| F13 | 다녀왔어요 (참석 자기 기록) | `/calendar` | `src/lib/participant/attendance/` |
| F14 | 마이페이지 | `/me` 이하 | `src/app/(participant)/(tabs)/me/`, `src/lib/participant/me/`, `src/lib/participant/profile/` |
| F15 | 모드 전환·5탭 내비게이션 | 공통 헤더 | `src/lib/shared/mode/`, `src/components/participant/ModeNav.tsx`, `AppHeader.tsx` |

### 주최자·운영자·서버

| ID | 기능 | 화면 | 주요 코드 |
|---|---|---|---|
| F5 | AI 포스터 분석과 행사 등록 | `/organizer/events/new` | `src/app/api/ai/poster/`, `src/lib/gemini/`, `src/components/organizer/EventEditor.tsx`, `src/lib/organizer/event-form.ts` |
| F5-a | 행사 수정·검수 요청·공개·취소·종료·수동 마감 | `/organizer/events/[id]` | `src/app/organizer/`, `src/lib/supabase/g1.ts` |
| F4-b | 신청자 관리 | `/organizer/events/[id]` | `src/lib/supabase/g1.ts` |
| F6-b | 프리미엄 홍보 신청·누적 시간·일시정지 | `/organizer/promotions` | `src/lib/organizer/promotion.ts`, `src/components/organizer/PromotionProductForm.tsx` |
| F12-b | 주최자 대시보드·캘린더 | `/organizer`, `/organizer/calendar` | `src/app/organizer/` |
| F10 | 운영자 검수 | `/admin/reviews` | `src/app/admin/reviews/`, `src/lib/organizer/review.ts` |
| F7-b | 광고 관리 | `/admin/ads` | `src/app/admin/ads/`, `src/lib/organizer/ads.ts` |
| — | 공통 서버 API | | `src/app/api/shared/` |
| — | DB·RLS·권한 | | `supabase/migrations/` (14개), `src/lib/supabase/` |
| — | 로그인 (GitHub)·가입 완료 | `/auth/login`, `/auth/complete` | `src/app/auth/`, `src/lib/supabase/auth-policy.ts` |

후속 과제(PRD 18장): 운영자 신고 처리 화면, 주최자 수요조사 결과 카드, 대학 메일 인증 서버.

## 체험 방법

1. https://moit-one.vercel.app 에 접속한다. 로그인 없이 지도·홈·행사 상세·커뮤니티 목록을 볼 수 있다.
2. '마이' 탭 → '로그인하기' → GitHub 로그인 → 닉네임·생년월일 입력.
3. 홈에서 '개인 맞춤 필터'를 켜고, 행사 상세에서 신청·관심 저장·번개팟을 써 본다.
4. 헤더의 '주최자 모드로 전환'으로 주최자 화면에서 포스터로 행사를 등록한다(운영자 승인 후 공개).

## 기술 스택

Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · Supabase (PostgreSQL, Auth, Storage, Realtime) · NAVER Maps·Geocoding API · Gemini API · Vitest · Vercel

## 폴더 구조

```
src/app/(participant)/   개인 사용자·공용 화면 (URL에 그룹명 없음)   [Claude]
src/app/organizer/       주최자 화면                               [Codex]
src/app/admin/           운영자 화면                               [Codex]
src/app/auth/            로그인·가입                               [Codex]
src/app/api/shared/      공통 서버 API                             [Codex]
src/app/api/ai/          AI 포스터 분석                            [Codex]
src/lib/shared/          F1 판정 모듈, KST 날짜·접수 상태 유틸      [Claude 작성, 양측 리뷰]
src/lib/participant/     개인 사용자 로직                          [Claude]
src/lib/organizer/       주최자 로직                               [Codex]
src/lib/supabase/        DB 접근 함수                              [Codex]
src/components/          화면 컴포넌트
supabase/migrations/     DB 구조·RLS                               [Codex]
docs/                    PRD, 데이터 규격, F1 명세, 디자인 가이드, 개발 규칙
```

## 실행 방법

```bash
nvm use                      # .nvmrc의 Node 22.x
npm ci
cp .env.example .env.local   # Supabase·NAVER·Gemini 값은 팀원에게 받아 채운다 (비공개)
npm run dev                  # http://localhost:3000
```

| 명령 | 내용 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript 검사 |
| `npm test` | 단위 테스트 (Vitest) |

## 검증 결과 (2026.12.14)

- lint, typecheck, build 통과. 단위 테스트 39개 파일, 352개 통과
- 운영 주소에서 공동 연동 테스트 7개 통과 ([docs/DEVELOPMENT_RULES.md](docs/DEVELOPMENT_RULES.md) 10장): 공개 → 홈·지도 표시, AI 추출 조건 → 판정 반영, 신청 → 신청자 목록·정원, 홍보 우대·일시정지, 투표 집계·작성자 결과, 수정·취소 반영, 개인정보 접근 차단(RLS)
- AI 포스터 추출 정확도는 별도 측정 항목으로, 참여 대상 추출에서 미통과 사례가 있다(주최자 확인 단계에서 보정).

## 문서

| 문서 | 내용 |
|---|---|
| [docs/MOIT_PRD.md](docs/MOIT_PRD.md) | **최종 PRD** (기능 정의서·워크플로우 포함) |
| [docs/MOIT_PRD.pdf](docs/MOIT_PRD.pdf) | 초기 PRD v1.0 (2026.11.24) — 변경 내역은 최종 PRD 부록 A |
| [docs/DEVELOPMENT_RULES.md](docs/DEVELOPMENT_RULES.md) | 공통 개발·협업 규칙 (역할, 폴더 소유권, 브랜치, 연동 테스트) |
| [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md) | 공통 DB·데이터 규격 v1.0 |
| [docs/F1_ELIGIBILITY_SPEC.md](docs/F1_ELIGIBILITY_SPEC.md) | F1 참여 판정 규칙·테스트 표 |
| [docs/UI_GUIDE.md](docs/UI_GUIDE.md) | 공통 디자인 가이드 v0.2 |
| [docs/STANDARD_CODES.md](docs/STANDARD_CODES.md) | 대학·지역 표준 코드 |
| [CLAUDE.md](CLAUDE.md), [AGENTS.md](AGENTS.md) | Claude Code·ChatGPT Codex 개발 지침 |
