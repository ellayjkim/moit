"use client";

import { useRef, type ReactNode } from "react";

/** details 드롭다운: 안의 form을 제출하면 닫는다. (JS가 없어도 details 자체는 동작) */
export function DetailsMenu({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details
      ref={ref}
      className={className}
      onSubmitCapture={() => {
        if (ref.current) ref.current.open = false;
      }}
    >
      {children}
    </details>
  );
}
