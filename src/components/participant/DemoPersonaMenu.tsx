import { Check, ChevronDown, UserRound } from "lucide-react";
import { setDemoPersona } from "@/lib/participant/demo/actions";
import { isDemoMode, isPresentationMode } from "@/lib/participant/demo/demo-mode";
import { DEMO_PERSONAS } from "@/lib/participant/demo/personas";
import { getDemoPersona } from "@/lib/participant/events/source";
import { DetailsMenu } from "./DetailsMenu";

const trigger =
  "flex h-9 cursor-pointer list-none items-center gap-1 rounded-chip bg-charcoal pr-2.5 pl-2 text-xs font-semibold whitespace-nowrap text-surface [&::-webkit-details-marker]:hidden";

/**
 * 시연용 이용자 전환 (로그인 연동 전). JS 없이 동작하도록 details + form(Server Action)으로 만든다.
 * 쿠키를 읽으므로 AppHeader에서 Suspense로 감싼다. 서버 설정 MOIT_DEMO_MODE=true일 때만 보인다.
 */
export async function DemoPersonaMenu() {
  if (!isDemoMode()) return null; // 서버 설정으로 시연 모드일 때만 보인다
  const current = await getDemoPersona();
  const presenting = isPresentationMode(); // 발표 모드: 이용자 전환은 남기고 '시연' 표시만 숨긴다
  return (
    <DetailsMenu className="group relative flex-none">
      <summary className={trigger} aria-label={`${presenting ? "이용자" : "시연용 이용자"}: ${current.label} (바꾸기)`}>
        {!presenting && <span className="rounded-chip bg-brand-lime px-1.5 py-0.5 text-[10px] font-bold text-charcoal">시연</span>}
        <UserRound aria-hidden size={14} />
        <span className="max-w-[7.5rem] truncate">{current.label}</span>
        <ChevronDown aria-hidden size={14} className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-64 rounded-button border border-line bg-surface p-1.5 shadow-lg">
        {!presenting && (
          <p className="px-2.5 pt-1.5 pb-2 text-xs text-text-subtle">
            로그인 연동 전, 이용자에 따라 판정이 어떻게 달라지는지 보여 주는 시연용 메뉴예요.
          </p>
        )}
        <ul>
          {DEMO_PERSONAS.map((p) => {
            const selected = p.id === current.id;
            return (
              <li key={p.id}>
                <form action={setDemoPersona}>
                  <input type="hidden" name="persona" value={p.id} />
                  <button
                    type="submit"
                    aria-pressed={selected}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left ${
                      selected ? "bg-lavender" : "hover:bg-surface-muted"
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{p.label}</span>
                      <span className="block text-xs text-text-muted">{p.description}</span>
                    </span>
                    {selected && <Check aria-hidden size={16} className="flex-none text-brand-purple" />}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      </div>
    </DetailsMenu>
  );
}
