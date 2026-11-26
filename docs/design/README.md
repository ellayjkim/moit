# docs/design — 디자인 시안 (공통 참고 자료)

팀원이 만든 확정 로고와 화면 시안이다. Claude Code와 Codex 모두 화면을 만들 때 이 이미지와 `docs/UI_GUIDE.md`를 함께 참고한다.
세부 규격(컬러 코드, 폰트, 레이아웃, 공통 컴포넌트, 반응형)은 `docs/UI_GUIDE.md`가 기준이며, 이미지와 UI_GUIDE가 다르면 UI_GUIDE를 따른다.

> 시안의 행사명·인원·날짜는 **예시 데이터**다. 실제 데이터 규격은 `docs/DATA_CONTRACT.md`를 따른다.

## 파일

| 파일 | 내용 |
|---|---|
| `moit-screens-v1.png` | 전체 화면 시안 10종 — 01 지도 기본, 02 지도 맞춤필터 ON, 03 행사상세·번개팟, 04 홈 프리미엄홍보·광고, 05 커뮤니티 공동기획, 06 커뮤니티 사전수요조사, 07 개인 캘린더, 08 마이메뉴, 09 주최자 대시보드, 10 주최자 캘린더 |
| `organizer-dashboard-v1.png` | 주최자 대시보드 상세 10종 — 01 대시보드 기본, 02 진행행사 목록, 03~05 진행행사 상세, 06 참가신청 행사별 현황, 07~09 신청자 목록, 10 검수대기·검수현황 |
| `../../public/brand/moit-logo-full.png` | 로고 전체형(심볼 + 슬로건 "재미는 지금, 너 주변에 있어" + "FIND IT. JOIN IT. MAKE IT. MOIT.") |

## 화면별 담당 (DEVELOPMENT_RULES 2장 기준)

- 개인 사용자 화면(Claude): `moit-screens-v1.png` 01~08
- 주최자 화면(Codex): `moit-screens-v1.png` 09~10, `organizer-dashboard-v1.png` 전체

## 로고 사용

- 웹사이트에서는 `/brand/moit-logo-full.png` 경로로 쓴다 (`public/` 기준).
- 현재 파일은 흰 배경이 있고 여백이 넓은 PNG다. 헤더용으로는 **배경 투명 + 여백을 잘라낸 버전**(가능하면 SVG)이 필요하다. 받으면 `public/brand/`에 추가한다. (예: `moit-logo.svg`, `moit-symbol.svg`)
