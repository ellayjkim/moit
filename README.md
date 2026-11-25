# MOIT(모잇)

> 새로운 발견이 새로운 만남으로.

대학생이 주최한 행사 중 내가 실제로 참여할 수 있는 행사를 골라 보여 주고, 신청과 동행 모집까지 이어 주는 지도 기반 웹서비스.

## 시작하기

```bash
nvm use            # 또는 Node.js 22 사용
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

## 협업 규칙

개발 규칙·폴더 소유권·브랜치 전략은 [AGENTS.md](AGENTS.md)에 있다 (Claude Code는 `CLAUDE.md`를 통해 같은 파일을 읽는다).

- 최종 PRD: [docs/MOIT_PRD.pdf](docs/MOIT_PRD.pdf)
- 공통 데이터 규격: [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md)
- 디자인 가이드: [docs/DESIGN.md](docs/DESIGN.md)
- Codex 담당자 인수 문서: [docs/HANDOFF_TO_CODEX.md](docs/HANDOFF_TO_CODEX.md)
