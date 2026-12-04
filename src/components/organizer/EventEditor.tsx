"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveDraftAction } from "@/app/organizer/actions";
import type { PosterAnalysis } from "@/lib/gemini/poster-schema";
import { categories, kstFormValue } from "@/lib/organizer/event-form";
import type { OrganizerEvent } from "@/lib/supabase/g1";

type Choice = { code: string; name: string };
const control = "mt-1 block min-h-11 w-full rounded-button border border-line bg-surface px-2 py-1";
const primary = "rounded-button bg-brand-lime px-4 py-3 font-bold text-charcoal disabled:opacity-50";
const notes: Record<string, string> = {
  title: "행사명", start_at: "시작 일시", end_at: "종료 일시", venue: "장소",
  fee: "참가비", eligibility: "참여 대상", age_policy: "연령 조건",
  application_deadline: "신청 마감", organizer_name: "주최자",
};

export function EventEditor({ event, universities, regions }: {
  event?: OrganizerEvent; universities: Choice[]; regions: Choice[];
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const poster = useRef<HTMLInputElement>(null);
  const edited = useRef(new Set<string>());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [analysisFailed, setAnalysisFailed] = useState(false);
  const [analysis, setAnalysis] = useState<PosterAnalysis | null>(null);
  const [savedId, setSavedId] = useState(event?.id ?? null);
  const [schedule, setSchedule] = useState<string>(event?.end_schedule_type ?? "");
  const [method, setMethod] = useState<string>(event?.application_method ?? "");
  const [channel, setChannel] = useState<string>(event?.application_channel ?? "");
  const [policy, setPolicy] = useState<string>(event?.age_policy ?? "");
  const [limited, setLimited] = useState(event ? (event.capacity_limit ? "yes" : "no") : "");
  const [precision, setPrecision] = useState(event?.application_deadline_is_date_only ? "date" : "time");

  async function runAnalysis() {
    const image = poster.current?.files?.[0];
    if (!image) { setMessage("포스터를 선택해 주세요."); return; }
    setBusy(true);
    setMessage("");
    setAnalysisFailed(false);
    try {
      const data = new FormData();
      data.set("poster", image);
      const response = await fetch("/api/ai/poster", { method: "POST", body: data });
      if (!response.ok) throw new Error();
      const result = (await response.json()).data as PosterAnalysis;
      setAnalysis(result);
      for (const name of ["title", "category", "description", "organizer_name", "start_at", "venue",
        "address", "fee", "eligibility", "eligibility_note", "age_note", "sns_url"] as const) {
        const input = form.current?.elements.namedItem(name);
        if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement || input instanceof HTMLTextAreaElement)
          || input.value || edited.current.has(name) || result[name] === null) continue;
        input.value = name === "start_at" ? kstFormValue(result[name]) : String(result[name]);
      }
      setMessage("비어 있는 항목에 분석 후보를 채웠어요. 종료 일정·연령·신청 방식은 직접 확인해 주세요.");
    } catch {
      setAnalysisFailed(true);
      setMessage("포스터를 분석하지 못했어요. 입력한 내용은 그대로예요. 직접 입력하거나 다시 분석해 주세요.");
    }
    finally { setBusy(false); }
  }

  const input = (name: string, label: string, value?: string | number | null, type = "text", required = false) =>
    <label>{label}<input name={name} type={type} defaultValue={value ?? ""} required={required} className={control}
      step={["latitude", "longitude"].includes(name) ? "any" : undefined} /></label>;
  const choice = (name: string, label: string, values: readonly (readonly [string, string])[], value?: string | null) =>
    <label>{label}<select name={name} defaultValue={value ?? ""} className={control}>
      <option value="">선택</option>{values.map(([code, title]) => <option key={code} value={code}>{title}</option>)}
    </select></label>;
  const universityOptions = universities.map(({ code, name }) => [code, name] as const);
  const deadlineDate = event?.application_deadline_is_date_only && event.application_deadline
    ? kstFormValue(new Date(Date.parse(event.application_deadline) - 86400000).toISOString()).slice(0, 10) : "";

  return (
    <form ref={form} className="grid gap-5" onChange={(e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement) edited.current.add(e.target.name);
    }} onSubmit={async (e) => {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      setMessage("");
      const data = new FormData(e.currentTarget);
      const image = poster.current?.files?.[0];
      let id = savedId;
      try {
        const result = await saveDraftAction(id, data);
        if ("error" in result) { setMessage(result.error.message); return; }
        id = result.data;
        setSavedId(id);
        if (image) {
          const upload = new FormData();
          upload.set("poster", image);
          const response = await fetch("/api/organizer/events/" + id + "/poster", { method: "POST", body: upload });
          if (!response.ok) { setMessage("정보는 저장됐지만 포스터 업로드에 실패했어요. 이 화면에서 다시 시도할 수 있어요."); return; }
        }
        router.push("/organizer/events/" + id);
        router.refresh();
      } catch { setMessage("저장하지 못했어요. 입력한 내용을 유지했어요."); }
      finally { setBusy(false); }
    }}>
      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-bold">포스터 등록</h2>
        {event?.review_status === "approved"
          ? <p className="mt-3 text-sm text-text-muted">승인된 포스터는 유지합니다.</p>
          : <>
            <label className="mt-3 block">포스터 이미지
              <input ref={poster} type="file" accept="image/jpeg,image/png,image/webp" className={control} />
            </label>
            <button type="button" onClick={runAnalysis} disabled={busy} className="mt-3 rounded-button border border-brand-purple px-4 py-2 font-semibold text-brand-purple">
              {analysisFailed ? "AI 분석 다시 시도" : "AI로 분석하기"}
            </button>
            {analysisFailed && <a href="#event-info" onClick={() => {
              const title = form.current?.elements.namedItem("title");
              if (title instanceof HTMLInputElement) title.focus();
            }} className="ml-3 inline-block px-2 py-2 text-brand-purple underline">직접 입력하기</a>}
          </>}
        {analysis && <details className="mt-3 rounded-button bg-lavender p-3 text-sm">
          <summary className="cursor-pointer font-semibold">AI 분석 후보와 확인할 항목</summary>
          <ul className="mt-2 space-y-1">{[...new Set([...analysis.missing_fields, ...analysis.uncertain_fields])].map((key) =>
            <li key={key}>{notes[key] ?? key} 확인 필요</li>)}</ul>
          <dl className="mt-2 grid gap-1">{(["end_at", "application_start_at", "application_deadline", "university",
            "eligible_university", "age_policy", "application_method", "application_url"] as const).map((key) =>
            <div key={key}><dt className="inline font-semibold">{notes[key] ?? key} </dt><dd className="inline">{analysis[key] ?? "미확인"}</dd></div>)}</dl>
        </details>}
      </section>
      <section id="event-info" className="grid gap-4 rounded-card border border-line bg-surface p-5 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">행사 정보</h2>
        {input("title", "행사명", event?.title, "text", true)}
        {choice("category", "카테고리", categories, event?.category)}
        {input("organizer_name", "주최자 이름", event?.organizer_name, "text", true)}
        {choice("university", "주최 대학", universityOptions, event?.university)}
        {input("venue", "장소", event?.venue)}
        {input("address", "주소", event?.address)}
        {choice("region_code", "지역", regions.map(({ code, name }) => [code, name] as const), event?.region_code)}
        {input("fee", "참가비 (원)", event?.fee, "number")}
        {input("latitude", "위도", event?.latitude, "number")}
        {input("longitude", "경도", event?.longitude, "number")}
        {input("source_url", "공식 출처 URL", event?.source_url, "url")}
        {input("source_note", "출처 설명", event?.source_note)}
        {input("sns_url", "공식 SNS URL", event?.sns_url, "url")}
        <label className="sm:col-span-2">행사 설명<textarea name="description" defaultValue={event?.description ?? ""} className={control} rows={3} /></label>
      </section>
      <section className="grid gap-4 rounded-card border border-line bg-surface p-5 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">행사 일정 확인</h2>
        {input("start_at", "시작 일시 (KST)", kstFormValue(event?.start_at), "datetime-local")}
        <label>종료 일정<select name="end_schedule_type" className={control} value={schedule}
          onChange={(e) => setSchedule(e.target.value)} required>
          <option value="">선택</option><option value="scheduled">종료 일시 확정</option>
          <option value="undecided">종료 일시 미정</option><option value="ongoing">지속 운영 행사</option>
        </select></label>
        {schedule === "scheduled" && input("end_at", "종료 일시 (KST)", kstFormValue(event?.end_at), "datetime-local", true)}
        {schedule && schedule !== "scheduled" && <p className="rounded-button bg-lavender p-3 text-sm sm:col-span-2">
          종료 일정이 확정되는 즉시 행사 정보를 수정해 주세요.
        </p>}
      </section>
      <section className="grid gap-4 rounded-card border border-line bg-surface p-5 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">참여 자격과 신청</h2>
        {choice("eligibility", "참여 대상", [["public", "누구나"], ["students_only", "대학생"],
          ["specific_university", "특정 대학"], ["unknown", "확인 필요"]], event?.eligibility)}
        {choice("eligible_university", "참여 제한 대학·캠퍼스", universityOptions, event?.eligible_university)}
        {input("eligibility_note", "참여 조건 안내", event?.eligibility_note)}
        <label>연령 정책<select name="age_policy" className={control} value={policy} onChange={(e) => setPolicy(e.target.value)}>
          <option value="">선택</option><option value="unrestricted">제한 없음</option><option value="restricted">제한 있음</option>
          <option value="unknown">확인 필요</option></select></label>
        {policy === "restricted" && <>
          <label className="self-end"><input type="checkbox" name="alcohol_age_rule_applies" defaultChecked={event?.alcohol_age_rule_applies} /> 주류 법적 기준 적용</label>
          {input("organizer_min_age", "주최자 자체 최소 만 나이", event?.organizer_min_age, "number")}
        </>}
        {input("age_note", "연령 원문 안내", event?.age_note)}
        <label>신청 방식<select name="application_method" className={control} value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">선택</option><option value="walk_in">현장 방문</option><option value="advance">사전 신청</option>
          <option value="inquiry">주최자 문의</option><option value="unknown">확인 필요</option></select></label>
        {method === "advance" && <>
          <label>신청 채널<select name="application_channel" className={control} value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="">선택</option><option value="internal">모잇 신청</option><option value="external">외부 신청</option>
            <option value="unknown">확인 필요</option></select></label>
          {channel === "external" && input("application_url", "공식 신청 링크", event?.application_url, "url", true)}
          {input("application_start_at", "신청 시작 (KST)", kstFormValue(event?.application_start_at), "datetime-local")}
          <label>신청 마감 단위<select name="deadline_precision" className={control} value={precision} onChange={(e) => setPrecision(e.target.value)}>
            <option value="time">시각까지</option><option value="date">날짜까지</option></select></label>
          {precision === "date" ? input("application_deadline_date", "신청 마감일 (KST)", deadlineDate, "date")
            : input("application_deadline", "신청 마감 (KST)", kstFormValue(event?.application_deadline), "datetime-local")}
          <label className="self-end"><input type="checkbox" name="application_open_confirmed" defaultChecked={event?.application_open_confirmed} /> 시작일 없이 현재 접수 중</label>
          {channel === "internal" && <>
            <label>정원 제한<select name="limited" className={control} value={limited} required
            onChange={(e) => setLimited(e.target.value)}>
            <option value="">선택</option><option value="no">정원 제한 없음</option><option value="yes">정원 제한 있음</option>
          </select></label>
            {limited === "yes" && input("capacity_limit", "최대 신청 인원", event?.capacity_limit, "number", true)}
          </>}
        </>}
      </section>
      {message && <p role="status" className="rounded-button bg-lavender p-3">{message}</p>}
      <button type="submit" disabled={busy} className={primary}>행사 정보 저장</button>
    </form>
  );
}
