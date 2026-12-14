import { isLiveData, loginHref, organizerPagesAvailable, showsDemoNotice } from "@/lib/participant/api/live-mode";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Ban, CalendarDays, ChevronRight, ClipboardList, Heart, LayoutDashboard, LogOut, MessageSquare, UserRound, type LucideIcon } from "lucide-react";
import { DemoBadge } from "@/components/participant/badges";
import { EventPoster } from "@/components/participant/EventPoster";
import type { ApplicationItemView, MeView } from "@/lib/participant/me/build-me";
import { loadMe } from "@/lib/participant/me/load-me";
import { getMySafety } from "@/lib/participant/safety/safety";
import { cancelApplication } from "@/lib/participant/applications/actions";
import { ModeSwitchButton } from "@/components/participant/ModeNav";
import { MODE_LABEL, type AppMode } from "@/lib/shared/mode/mode";
import { getMode } from "@/lib/participant/mode/source";

export const metadata: Metadata = {
  title: "마이 · MOIT 모잇",
};

export default function MePage({ searchParams }: PageProps<"/me">) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-8 lg:pt-8">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <MeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MeContent({ searchParams }: Pick<PageProps<"/me">, "searchParams">) {
  const [view, safety, sp, { mode }] = await Promise.all([loadMe(), getMySafety(), searchParams, getMode()]);
  if (view.kind === "anon") return <AnonMe />;
  return (
    <MemberMe
      view={view}
      mode={mode}
      blockedCount={safety.blocked.length}
      profileSaved={sp.profile === "saved"}
      modeSwitched={sp.mode === "switched"}
    />
  );
}

function AnonMe() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-lavender px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-brand-purple">
        <UserRound aria-hidden size={28} />
      </span>
      <h1 className="text-lg font-bold">로그인하고 내 행사를 관리해 보세요</h1>
      <p className="text-sm text-text-muted">맞춤 조건 저장, 참가 신청 내역, 주최자 모드 전환을 쓸 수 있어요.</p>
      {isLiveData() ? (
        <Link
          href={loginHref("/me")}
          className="mt-1 inline-flex h-12 items-center rounded-button bg-brand-lime px-6 font-bold text-charcoal ring-1 ring-inset ring-charcoal"
        >
          로그인하기
        </Link>
      ) : (
        <span
          role="button"
          aria-disabled="true"
          title="로그인 기능 연동 예정"
          className="mt-1 inline-flex h-12 items-center rounded-button bg-brand-lime px-6 font-bold text-charcoal ring-1 ring-inset ring-charcoal"
        >
          로그인하기
        </span>
      )}
      {showsDemoNotice() && (
        <p className="text-xs text-text-subtle">로그인은 연동 예정이에요. 지금은 오른쪽 위 ‘시연’ 메뉴에서 이용자를 골라 볼 수 있어요.</p>
      )}
    </div>
  );
}

function MemberMe({
  view,
  mode,
  blockedCount,
  profileSaved,
  modeSwitched,
}: {
  view: Extract<MeView, { kind: "member" }>;
  mode: AppMode;
  blockedCount: number;
  profileSaved: boolean;
  modeSwitched: boolean;
}) {
  const organizer = mode === "organizer";
  const { upcoming, past } = view.applications;
  return (
    <div className="flex flex-col gap-3">
      {profileSaved && (
        <p role="status" className="rounded-button bg-status-eligible-bg p-3 text-sm font-semibold text-status-eligible-fg">
          프로필을 저장했어요. 바뀐 학적·생년월일로 참여 가능 여부를 다시 판정해요.
        </p>
      )}
      {modeSwitched && organizer && !organizerPagesAvailable() && (
        <p role="status" className="rounded-button bg-lavender p-3 text-sm font-semibold text-brand-purple-deep">
          주최자 모드로 바꿨어요. 대시보드·행사 관리 화면은 준비 중이에요. 커뮤니티와 마이는 그대로 쓸 수 있어요.
        </p>
      )}
      <div className="flex items-center gap-3">
        <span className="flex h-13 w-13 flex-none items-center justify-center rounded-full bg-lavender text-brand-purple">
          <UserRound aria-hidden size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1.5 text-lg font-bold">
            {view.nickname} {showsDemoNotice() && <DemoBadge />}
          </h1>
          <div className="mt-1 flex flex-wrap gap-1">
            <Tag>{MODE_LABEL[mode]}</Tag>
            <Tag>{view.verifiedLabel}</Tag>
          </div>
        </div>
        <Link href="/me/profile" className="-my-2 inline-flex h-10 flex-none items-center px-1 text-xs font-semibold text-brand-purple">
          편집
        </Link>
      </div>

      <ModeSwitchButton variant="card" />

      {organizer && <OrganizerMenu />}

      {!organizer && (
        <Card
          title="내 맞춤 조건"
          action={
            <Link href="/me/preferences" className="-my-2 inline-flex h-9 items-center px-1 text-xs font-semibold text-brand-purple">
              수정
            </Link>
          }
        >
          <Row label="관심 분야">
            <Chips items={view.preferences.interests} />
          </Row>
          <Row label="선호 지역">
            <Chips items={view.preferences.regions} />
          </Row>
          <Row label="예산" last>
            {view.preferences.budget}
          </Row>
          <p className="mt-2 text-xs text-text-subtle">맞춤 필터를 켜면 이 조건으로 걸러 봐요. 날짜는 화면에서 그때그때 골라요.</p>
        </Card>
      )}

      <Card title={<>내 정보 <span className="text-xs font-normal text-text-subtle">· 나만 볼 수 있어요</span></>}>
        {view.info.map((row, i) => (
          <Row key={row.label} label={row.label} last={i === view.info.length - 1}>
            <span className="flex flex-wrap items-center gap-x-2">
              {row.value}
              {row.badge && <Tag>{row.badge}</Tag>}
            </span>
            {row.note && <span className="block text-xs text-text-subtle">{row.note}</span>}
          </Row>
        ))}
      </Card>

      {!organizer && (
        <Card title={<>참가 신청 내역 <span className="font-display text-brand-purple">{upcoming.length + past.length}</span></>}>
          {upcoming.length + past.length === 0 ? (
            <p className="py-3 text-sm text-text-subtle">아직 신청한 행사가 없어요.</p>
          ) : (
            <>
              <ul>
                {upcoming.map((a) => (
                  <ApplicationRow key={a.eventId} item={a} />
                ))}
              </ul>
              {past.length > 0 && (
                <>
                  <p className="mt-3 mb-1 text-xs font-semibold text-text-subtle">지난 행사</p>
                  <ul>
                    {past.map((a) => (
                      <ApplicationRow key={a.eventId} item={a} />
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          <p className="mt-2 text-xs text-text-subtle">알림은 없어요. 승인 여부는 여기서 확인해 주세요.</p>
        </Card>
      )}

      <ul className="rounded-card border border-line px-4">
        {!organizer && (
          <li className="border-b border-line">
            <Link href="/me/saved" className="flex h-12 items-center gap-3 text-sm">
              <Heart aria-hidden size={18} className="text-brand-purple" />
              <span className="flex-1">저장한 행사</span>
              <span className="font-display font-bold text-brand-purple">{view.savedCount}</span>
              <ChevronRight aria-hidden size={18} className="text-text-subtle" />
            </Link>
          </li>
        )}
        <li className="border-b border-line">
          <Link href="/me/community" className="flex h-12 items-center gap-3 text-sm">
            <MessageSquare aria-hidden size={18} className="text-brand-purple" />
            <span className="flex-1">내 커뮤니티 활동</span>
            <ChevronRight aria-hidden size={18} className="text-text-subtle" />
          </Link>
        </li>
        <li className="border-b border-line last:border-0">
          <Link href="/me/blocked" className="flex h-12 items-center gap-3 text-sm">
            <Ban aria-hidden size={18} className="text-text-subtle" />
            <span className="flex-1">차단한 사용자</span>
            {blockedCount > 0 && <span className="font-display font-bold text-text-muted">{blockedCount}</span>}
            <ChevronRight aria-hidden size={18} className="text-text-subtle" />
          </Link>
        </li>
      </ul>
      {isLiveData() && (
        <form action="/auth/logout" method="post" className="flex justify-center">
          <button type="submit" className="inline-flex h-11 items-center gap-1.5 px-3 text-sm font-semibold text-text-muted">
            <LogOut aria-hidden size={16} />
            로그아웃
          </button>
        </form>
      )}
      {showsDemoNotice() && <p className="text-xs text-text-subtle">‘시연용’ 이용자의 정보와 신청 내역은 예시 데이터예요.</p>}
    </div>
  );
}

const ORGANIZER_MENU: ReadonlyArray<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/organizer", label: "주최자 대시보드", icon: LayoutDashboard },
  { href: "/organizer/events", label: "내 행사 관리", icon: ClipboardList },
  { href: "/organizer/calendar", label: "주최자 캘린더", icon: CalendarDays },
];

/** 주최자 모드 전용 메뉴 (화면은 Codex 담당. 준비 전에는 비활성) */
function OrganizerMenu() {
  return (
    <ul className="rounded-card border border-line px-4" aria-label="주최자 메뉴">
      {ORGANIZER_MENU.map(({ href, label, icon: Icon }) => (
        <li key={href} className="border-b border-line last:border-0">
          {organizerPagesAvailable() ? (
            <Link href={href} className="flex h-12 items-center gap-3 text-sm">
              <Icon aria-hidden size={18} className="text-brand-purple" />
              <span className="flex-1">{label}</span>
              <ChevronRight aria-hidden size={18} className="text-text-subtle" />
            </Link>
          ) : (
            <span aria-disabled="true" className="flex h-12 items-center gap-3 text-sm text-text-disabled">
              <Icon aria-hidden size={18} />
              <span className="flex-1">{label}</span>
              <span className="text-xs font-semibold">준비 중</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function ApplicationRow({ item }: { item: ApplicationItemView }) {
  const tone =
    item.statusTone === "accepted"
      ? "bg-status-eligible-bg text-status-eligible-fg"
      : item.statusTone === "pending"
        ? "bg-lavender text-brand-purple-deep"
        : "bg-status-ineligible-bg text-status-ineligible-fg";
  const body = (
    <>
      <EventPoster poster={item.poster} compact sizes="44px" className="relative h-14 w-11 flex-none" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className={`inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-bold ${tone}`}>{item.statusLabel}</span>
          <span className="text-[11px] text-text-subtle">{item.appliedText}</span>
        </span>
        <span className={`mt-0.5 block truncate text-sm font-semibold ${item.ended ? "text-text-muted" : ""}`}>{item.title}</span>
        <span className="block truncate text-xs text-text-muted">{item.note ?? item.schedule}</span>
      </span>
      {item.href && <ChevronRight aria-hidden size={18} className="flex-none text-text-subtle" />}
    </>
  );
  return (
    <li className="border-b border-line last:border-0">
      {item.href ? (
        <Link href={item.href} className="flex items-center gap-3 py-3">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 py-3">{body}</div>
      )}
      {item.canCancel && (
        <details className="group -mt-1 pb-3 pl-14">
          <summary className="inline-flex h-8 cursor-pointer list-none items-center text-xs font-semibold text-text-subtle [&::-webkit-details-marker]:hidden">
            신청 취소
          </summary>
          <form action={cancelApplication} className="mt-1 flex items-center gap-2 rounded-button bg-surface-muted p-2.5">
            <input type="hidden" name="eventId" value={item.eventId} />
            <span className="flex-1 text-xs text-text-muted">신청을 취소할까요? 다시 신청하면 승인 대기부터 시작해요.</span>
            <button type="submit" className="h-8 flex-none rounded-button bg-charcoal px-3 text-xs font-bold text-surface">
              취소하기
            </button>
          </form>
        </details>
      )}
    </li>
  );
}

function Card({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line p-4">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-sm font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children, last = false }: { label: string; children: ReactNode; last?: boolean }) {
  return (
    <div className={`flex gap-3 py-2.5 text-sm ${last ? "" : "border-b border-line"}`}>
      <span className="w-20 flex-none text-text-subtle">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function Chips({ items }: { items: string[] }) {
  if (items.length === 0) return <span className="text-text-subtle">설정 안 함</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((t) => (
        <span key={t} className="inline-flex h-7 items-center rounded-chip bg-lavender px-2.5 text-xs font-semibold text-brand-purple-deep">
          {t}
        </span>
      ))}
    </span>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-md bg-surface-muted px-2 text-xs font-semibold text-text-muted">
      {children}
    </span>
  );
}
