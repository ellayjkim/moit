# MOIT(모잇)

> 새로운 발견이 새로운 만남으로.

대학생이 주최한 행사 중 내가 실제로 참여할 수 있는 행사를 골라 보여 주고, 신청과 동행 모집까지 이어 주는 지도 기반 웹서비스.

## 시작하기

```bash
nvm use            # .nvmrc의 22.23.5 (22.12 이상 22.x면 동작)
npm install
cp .env.example .env.local   # 값은 팀원에게 받아 채운다
npm run dev
```

http://localhost:3000 에서 확인.

| 명령 | 내용 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript 검사 |
| `npm test` | 단위 테스트 (Vitest). F1 테스트 추가 전까지는 러너 실행 확인만 함 |

## 문서

`main`에서 직접 개발하지 않는다. 브랜치: `feature/participant`(Claude Code), `feature/organizer`(ChatGPT Codex).

| 문서 | 내용 |
|---|---|
| [docs/DEVELOPMENT_RULES.md](docs/DEVELOPMENT_RULES.md) | 공통 개발·협업 규칙 (역할, 폴더 소유권, 브랜치) |
| [CLAUDE.md](CLAUDE.md) | Claude Code 지침 (개인 사용자 영역) |
| [AGENTS.md](AGENTS.md) | ChatGPT Codex 지침 (주최자·운영자 영역, 공통 DB) |
| [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md) | 공통 DB·데이터 규격 |
| [docs/UI_GUIDE.md](docs/UI_GUIDE.md) | 공통 디자인 가이드라인 |
| [docs/MOIT_PRD.pdf](docs/MOIT_PRD.pdf) | 최종 PRD |
| [docs/HANDOFF_TO_CODEX.md](docs/HANDOFF_TO_CODEX.md) | Codex 담당자 인수 문서 |
