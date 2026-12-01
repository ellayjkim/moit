import { Heart } from "lucide-react";
import { toggleFavorite } from "@/lib/participant/favorites/actions";

/**
 * 관심 저장(하트) 버튼. form + Server Action이라 JS 없이도 동작한다.
 * 서버·클라이언트 컴포넌트 어디서든 쓸 수 있다(서버 함수만 호출).
 */
export function FavoriteButton({
  eventId,
  saved,
  loggedIn,
  size = "lg",
}: {
  eventId: string;
  saved: boolean;
  loggedIn: boolean;
  size?: "lg" | "sm";
}) {
  const box = size === "lg" ? "h-[52px] w-[52px] rounded-button border" : "h-10 w-10 rounded-chip";
  if (!loggedIn) {
    return (
      <span
        role="button"
        aria-disabled="true"
        aria-label="관심 행사 저장 (로그인 후 사용 가능)"
        title="로그인 후 사용할 수 있어요"
        className={`flex flex-none items-center justify-center border-line text-text-disabled ${box}`}
      >
        <Heart aria-hidden size={size === "lg" ? 22 : 20} />
      </span>
    );
  }
  return (
    <form action={toggleFavorite} className="flex-none">
      <input type="hidden" name="eventId" value={eventId} />
      <button
        type="submit"
        aria-pressed={saved}
        aria-label={saved ? "관심 행사 저장 해제" : "관심 행사로 저장"}
        className={`flex items-center justify-center ${box} ${
          saved ? "border-brand-purple bg-lavender text-brand-purple" : "border-line text-text-muted hover:text-brand-purple"
        }`}
      >
        <Heart aria-hidden size={size === "lg" ? 22 : 20} fill={saved ? "currentColor" : "none"} />
      </button>
    </form>
  );
}
