# MOIT 주최자·운영자 제출 준비

## PR 단위와 순서

1. 참가자 #7 → #8 → #9 → #10 → #11을 기존 의존 순으로 검토한다. 새 base에서 필수 체크, 승인, diff를 다시 확인한다. #23은 문서 전용이다. #22와 문서가 동일하므로 둘 중 승인된 하나만 반영한다.
2. G1 기초 PR은 로컬 `feature/organizer-g1-pr-prep`에서 시작한다. #23의 문서 트리를 기준으로 분리한 브랜치다. #23 반영 뒤 최신 main 기준으로 다시 비교한다. 로컬 OAuth provider 활성화 설정은 PR에서 제외했다.
3. F1 조회·주최자 운영 통합 PR은 로컬 `feature/organizer-integration-pr-prep`에서 시작한다. `feature/organizer-integration-pr-base`는 G1 초안과 기존 #7을 합친 비교용 로컬 base다. G1과 #7이 실제로 반영된 최신 main에서 다시 적용한다. 적용 후 이전 base와 `git diff` 및 `git log --left-right --cherry-pick`로 중복을 확인한다. 참가자 파일과 #7 파일은 우리 측 패치에서 제외한다.
4. #12의 배포 범위 강제 차단과 #24의 요청별 로그인·내부 접근 권한, Production 원본 미포함을 검증한 뒤 후속 참가자 계보를 통합한다. #24가 남아 있으면 이를 포함한 #39 누적 PR도 보류한다. #11의 루트 교체는 참가자 쪽 계획 변경으로 유지한다.
5. 참가자 지도·홈·상세에 최종 행사 DTO를 연결하고 홈 배너에 광고 API를 연결한다. 공통 헤더·5탭은 팀원이 제공한 공통 컴포넌트를 연결한다. 공통 계약과 연동 순서는 [PARTICIPANT_API_CONTRACT.md](PARTICIPANT_API_CONTRACT.md)를 참고한다.
6. 운영 F4는 마지막에 별도 승인한다. 승인된 F1 헤드, 직접 RPC 권한 차단, 보호된 생년월일 비노출, 공개 철회와 마지막 한 자리 경합, 중복·취소·재신청을 통합 환경에서 다시 확인한다. 커밋된 운영 경로에는 제출 POST가 없다.

## DB 및 배포

- 기존 G1 8개가 기준이다. 신규 마이그레이션은 `20261205000100` F1 서버 전용 읽기 → `20261205000200` 행사 활성시간 홍보 → `20261205000300` 브랜드 광고·Storage → `20261205000400` 운영자 홍보 조회 순서다.
- 공유 적용 전 백업 대상은 DB, Auth 데이터, Storage 파일·메타데이터다. 같은 시점에 쓰기 작업을 중지하고 제한된 저장 위치에 백업한다. 권한·체크섬·복원 절차를 검증하고, 격리된 복원본에서 마이그레이션과 권한을 먼저 동작시킨다. 공유 DB 적용에는 별도 승인이 필요하다.
- Vercel 앱 공개 변수는 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_NAVER_MAP_CLIENT_ID`다. 서버 전용은 `SUPABASE_SERVICE_ROLE_KEY`, `NAVER_MAP_CLIENT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `MOIT_AUTH_ORIGIN`이다. Origin은 배포별 실제 HTTPS 주소로 설정한다.
- GitHub OAuth Client ID·Secret은 대상 Supabase Auth 제공자 설정에서 관리한다. 로컬 `GITHUB_CLIENT_ID`, `GITHUB_SECRET`과 로컬 callback은 Vercel에 복사하지 않는다.
- Production의 `MOIT_DEMO_MODE`, `MOIT_INTERNAL_DATA`, `MOIT_PRESENTATION_MODE`는 비활성으로 유지하고 운영 코드에서도 명시적으로 실패 닫힘을 검증한다. 내부 원본은 별도 권한이 있는 보호된 Preview에서만 다룬다.
- 실제 환경 파일, 키, DB·Storage 백업, CLI 상태 로그, 로컬 세션 발급 도우미·링크, 시트 원본 및 포스터 원본은 제출 대상에서 제외한다. 임시 F4 POST는 격리 검증 복사본에만 생성된다.
- NAVER는 기존 참가자 지도와 동일한 Client ID 이름을 사용한다. NAVER Cloud Maps 애플리케이션의 Geocoding 권한을 확인하고 서버의 비밀 변수로 Client Secret을 공급한다. 브라우저에 Secret을 제공하지 않는다.

## 최종 점검 상태

- Gemini 실제 생성은 기존 키와 임시 모델 선택으로 가상 포스터 한 건에서 성공했다. 모델 환경 변수는 변경하지 않았다. 격리 UI는 외부 키 미설정 상태에서 AI 실패 후 수동 등록과 입력 보존을 확인했다.
- NAVER 자격 증명은 로컬에 없으므로 실제 변환은 별도 협의 후 검증한다. 주소 수정 시 이전 좌표는 클라이언트 상태에서 지운다.
- 주류 행사 포스터는 현재 기존 서명 경계에서 보수적으로 제한된다. 참가자 화면 연동 시 권한 제한을 유지한 채 적격 계정 전용 표시를 별도로 확인한다.
