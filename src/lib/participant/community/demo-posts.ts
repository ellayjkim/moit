// 시연용 커뮤니티 글·투표·댓글 (가상). DB·권한·집계·신고는 Codex 담당이며, 연동 후 이 파일 대신 DB를 읽는다.
// 시각은 오늘(KST) 기준 상대값이다.
import { DAY_MS, toKstDate } from "@/lib/shared/event-state/kst";

export type PostType = "plan" | "survey";

export interface PollOption {
  id: string;
  label: string;
  /** 다른 이용자들의 표 (시연용 기준값) */
  votes: number;
}

export interface Poll {
  question: string;
  options: PollOption[];
  closes_at: string;
  /** 작성자가 먼저 마감한 경우 */
  closed_by_author: boolean;
}

export interface PostComment {
  id: string;
  author: string;
  body: string;
  created_at: string;
  /** 이 브라우저에서 시연용 이용자가 쓴 댓글이면 그 이용자 id (내 댓글 삭제용) */
  persona_id?: string;
}

export interface CommunityPost {
  id: string;
  type: PostType;
  author: string;
  author_verified_student: boolean;
  title: string;
  body: string;
  created_at: string;
  poll: Poll | null;
  comments: PostComment[];
  /** 시연용 가상 글 (운영 글은 data_scope로 정함) */
  is_demo: boolean;
  /** 이 브라우저에서 시연용 이용자가 쓴 글이면 그 이용자 id (내 글 삭제·작성자 결과용) */
  persona_id?: string;
  /** 고친 글이면 마지막으로 고친 시각 */
  edited_at?: string;
}

export function buildDemoPosts(now: number): CommunityPost[] {
  const at = (dayOffset: number, time: string) => `${toKstDate(now + dayOffset * DAY_MS)}T${time}:00+09:00`;
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

  return [
    {
      id: "post-band-collab",
      type: "plan",
      author: "밴드하는곰",
      author_verified_student: false,
      title: "대학 연합 공연을 기획 중인데 같이 만드실 분 있나요?",
      body: "기획·디자인·영상 쪽 관심 있는 분들과 아이디어부터 같이 나눠 보고 싶어요. 신촌 근처 공연장 위주로 생각하고 있어요.",
      created_at: hoursAgo(2),
      poll: {
        question: "같이 행사 만들 사람 있나요?",
        options: [
          { id: "yes", label: "같이 하고 싶어요", votes: 9 },
          { id: "maybe", label: "아직 고민이에요", votes: 6 },
          { id: "no", label: "별로일 것 같아요", votes: 1 },
        ],
        closes_at: at(6, "23:59"),
        closed_by_author: false,
      },
      comments: [
        { id: "c1", author: "영상덕후", body: "영상 쪽 도울 수 있어요! 홍보 영상 찍어 보고 싶었어요.", created_at: hoursAgo(1) },
        { id: "c2", author: "공강러", body: "평일 저녁이면 참여 가능해요", created_at: hoursAgo(0.5) },
      ],
      is_demo: true,
    },
    {
      id: "post-flea-program",
      type: "plan",
      author: "마켓메이커",
      author_verified_student: true,
      title: "대학생 플리마켓, 어떤 프로그램이 좋을까요?",
      body: "신촌 근처에서 대학생 대상 플리마켓을 열어 보려고 해요. 판매 외에 어떤 프로그램이 있으면 오고 싶으신지 골라 주세요!",
      created_at: at(-1, "21:14"),
      poll: {
        question: "가장 기대되는 프로그램은?",
        options: [
          { id: "busking", label: "버스킹 공연", votes: 17 },
          { id: "class", label: "원데이 클래스", votes: 12 },
          { id: "food", label: "푸드 트럭", votes: 8 },
          { id: "photo", label: "포토 부스", votes: 0 },
        ],
        closes_at: at(9, "23:59"),
        closed_by_author: false,
      },
      comments: [
        { id: "c1", author: "공강러", body: "버스킹 있으면 무조건 가요! 저녁 시간대면 좋겠어요", created_at: at(-1, "22:03") },
        { id: "c2", author: "새내기", body: "원데이 클래스 가격이 너무 비싸지 않았으면 해요", created_at: at(0, "09:40") },
        { id: "c3", author: "모잇러", body: "포토 부스도 있으면 좋을 것 같은데 아직 0표네요 ㅎㅎ", created_at: at(0, "10:12") },
      ],
      is_demo: true,
    },
    {
      id: "post-film-screening",
      type: "plan",
      author: "영화동아리",
      author_verified_student: false,
      title: "캠퍼스 독립영화 상영회, 같이 만들어요",
      body: "학생 단편영화를 모아 상영회를 열려고 해요. 상영작 추천, 공간 아이디어 모두 환영해요.",
      created_at: at(-3, "15:20"),
      poll: {
        question: "상영회는 언제가 좋을까요?",
        options: [
          { id: "weekday", label: "평일 저녁", votes: 30 },
          { id: "weekend", label: "주말 오후", votes: 22 },
        ],
        closes_at: at(-1, "23:59"),
        closed_by_author: false,
      },
      comments: [],
      is_demo: true,
    },
    {
      id: "post-survey-hof",
      type: "survey",
      author: "공대학생회",
      author_verified_student: true,
      title: "이런 행사 하면 올 친구들 있어요? (연합 일일호프 2차)",
      body: "지난 일일호프 반응이 좋아서 2차를 고민 중이에요. 수요가 있으면 날짜를 잡아 볼게요.",
      created_at: hoursAgo(5),
      poll: {
        question: "2차 일일호프에 올 건가요?",
        options: [
          { id: "yes", label: "예", votes: 41 },
          { id: "no", label: "아니오", votes: 7 },
        ],
        closes_at: at(4, "18:00"),
        closed_by_author: false,
      },
      comments: [{ id: "c1", author: "밤산책", body: "이번엔 금요일이면 좋겠어요", created_at: hoursAgo(3) }],
      is_demo: true,
    },
    {
      id: "post-survey-market-fee",
      type: "survey",
      author: "마켓메이커",
      author_verified_student: true,
      title: "플리마켓 판매자 참가비, 얼마가 적당할까요?",
      body: "판매자로 참여하실 분들 의견을 듣고 싶어요. 테이블과 의자는 제공할 예정이에요.",
      created_at: at(-2, "13:00"),
      poll: {
        question: "판매자 참가비로 적당한 금액은?",
        options: [
          { id: "free", label: "무료", votes: 14 },
          { id: "5k", label: "5,000원", votes: 19 },
          { id: "10k", label: "10,000원", votes: 3 },
        ],
        closes_at: at(5, "23:59"),
        closed_by_author: true,
      },
      comments: [],
      is_demo: true,
    },
    {
      id: "post-survey-free",
      type: "survey",
      author: "독수리",
      author_verified_student: true,
      title: "신촌에서 보드게임 모임 하면 어떨까요?",
      body: "투표 없이 의견만 받아요. 댓글로 하고 싶은 게임을 알려 주세요!",
      created_at: at(-4, "19:30"),
      poll: null,
      comments: [{ id: "c1", author: "새내기", body: "스플렌더 좋아해요", created_at: at(-4, "20:10") }],
      is_demo: true,
    },
  ];
}
