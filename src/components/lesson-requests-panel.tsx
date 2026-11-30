"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useMessages } from "@/lib/i18n/locale-context";

type ChildOption = { id: string; name: string };
type TeacherOption = {
  id: string;
  full_name: string;
  organization_type: string | null;
  shared_areas: string[];
};

type RequestItem = {
  id: string;
  sender_id: string;
  receiver_id: string;
  child_profile_id: string | null;
  status: "pending" | "accepted" | "rejected" | "closed";
  message_body: string;
  created_at: string;
  sender: { full_name: string; role: string } | null;
  receiver: { full_name: string; role: string; organization_type?: string | null } | null;
};

type ThreadMessage = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender: { full_name: string } | null;
};

type LessonRequestsPanelProps = {
  role: "parent" | "teacher";
  viewerId: string;
  isSubscriber?: boolean;
  childrenOptions?: ChildOption[];
};

function statusLabel(status: RequestItem["status"], labels: ReturnType<typeof useMessages>["lessonRequests"]) {
  if (status === "pending") return labels.pending;
  if (status === "accepted") return labels.acceptedStatus;
  if (status === "rejected") return labels.rejectedStatus;
  return labels.closedStatus;
}

function maskSenderName(fullName: string | null | undefined, fallback: string): string {
  if (!fullName) return fallback;
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0] + " (Veli)";
  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1][0] ?? "";
  return `${firstName} ${lastInitial}. (Veli)`;
}

function triggerHaptic(pattern: number | number[] = 15) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Haptic support silent fallback
    }
  }
}

export function LessonRequestsPanel({ role, viewerId, isSubscriber = true, childrenOptions = [] }: LessonRequestsPanelProps) {
  const lr = useMessages().lessonRequests;
  const b = useMessages().billingUi;
  const router = useRouter();
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedChildId, setSelectedChildId] = useState("");
  const [requestBody, setRequestBody] = useState("");
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [thread, setThread] = useState<ThreadMessage[]>([]);
  const [threadMessage, setThreadMessage] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => requests.filter((item) => item.status === "pending" && item.receiver_id === viewerId).length,
    [requests, viewerId],
  );

  // Veli ilan taslağını localStorage ile koru (State Persistence)
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const savedBody = localStorage.getItem("zigo_draft_lesson_req_body");
        if (savedBody) setRequestBody(savedBody);
        const savedTeacher = localStorage.getItem("zigo_draft_lesson_req_teacher");
        if (savedTeacher) setSelectedTeacherId(savedTeacher);
        const savedChild = localStorage.getItem("zigo_draft_lesson_req_child");
        if (savedChild) setSelectedChildId(savedChild);
      }
    } catch {
      // LocalStorage access safe fallback
    }
  }, []);

  const handleRequestBodyChange = (val: string) => {
    setRequestBody(val);
    try {
      if (val) localStorage.setItem("zigo_draft_lesson_req_body", val);
      else localStorage.removeItem("zigo_draft_lesson_req_body");
    } catch {
      // safe fallback
    }
  };

  const handleTeacherChange = (val: string) => {
    setSelectedTeacherId(val);
    try {
      if (val) localStorage.setItem("zigo_draft_lesson_req_teacher", val);
      else localStorage.removeItem("zigo_draft_lesson_req_teacher");
    } catch {
      // safe fallback
    }
  };

  const handleChildChange = (val: string) => {
    setSelectedChildId(val);
    try {
      if (val) localStorage.setItem("zigo_draft_lesson_req_child", val);
      else localStorage.removeItem("zigo_draft_lesson_req_child");
    } catch {
      // safe fallback
    }
  };

  async function loadRequests() {
    const response = await fetch("/api/lesson-requests");
    const payload = (await response.json()) as { data?: RequestItem[]; error?: string };
    if (!response.ok) throw new Error(payload.error ?? lr.saveFailed);
    setRequests(payload.data ?? []);
  }

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      setLoading(true);
      try {
        await loadRequests();
        if (role === "parent") {
          const teacherResponse = await fetch("/api/lesson-requests/teachers");
          const teacherPayload = (await teacherResponse.json()) as { data?: TeacherOption[] };
          if (!cancelled) setTeachers(teacherPayload.data ?? []);
        }
      } catch (error) {
        if (!cancelled) {
          setMessage(error instanceof Error ? error.message : lr.saveFailed);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [lr.saveFailed, role]);

  async function createRequest() {
    setPendingAction("create");
    setMessage("");

    try {
      const response = await fetch("/api/lesson-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: selectedTeacherId,
          childProfileId: selectedChildId || undefined,
          messageBody: requestBody,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? lr.saveFailed);

      setMessage(lr.sent);
      setShowComposer(false);
      setRequestBody("");
      setSelectedTeacherId("");
      setSelectedChildId("");
      try {
        if (typeof window !== "undefined") {
          localStorage.removeItem("zigo_draft_lesson_req_body");
          localStorage.removeItem("zigo_draft_lesson_req_teacher");
          localStorage.removeItem("zigo_draft_lesson_req_child");
        }
      } catch {
        // safe fallback
      }
      triggerHaptic([20, 40, 20]);
      await loadRequests();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : lr.saveFailed);
    } finally {
      setPendingAction(null);
    }
  }

  async function updateStatus(requestId: string, status: "accepted" | "rejected" | "closed") {
    setPendingAction(requestId);
    setMessage("");

    try {
      const response = await fetch(`/api/lesson-requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? lr.saveFailed);

      setMessage(status === "accepted" ? lr.accepted : status === "rejected" ? lr.rejected : lr.closed);
      await loadRequests();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : lr.saveFailed);
    } finally {
      setPendingAction(null);
    }
  }

  async function openThread(requestId: string) {
    if (activeRequestId === requestId) {
      setActiveRequestId(null);
      setThread([]);
      return;
    }

    setPendingAction(`thread:${requestId}`);
    setMessage("");

    try {
      const response = await fetch(`/api/lesson-requests/${requestId}`);
      const payload = (await response.json()) as {
        data?: { thread?: ThreadMessage[] };
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? lr.saveFailed);
      setActiveRequestId(requestId);
      setThread(payload.data?.thread ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : lr.saveFailed);
    } finally {
      setPendingAction(null);
    }
  }

  async function sendThreadMessage(requestId: string) {
    setPendingAction(`send:${requestId}`);
    setMessage("");

    try {
      const response = await fetch(`/api/lesson-requests/${requestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: threadMessage }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? lr.saveFailed);

      setThreadMessage("");
      await openThread(requestId);
      await loadRequests();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : lr.saveFailed);
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <section className="-mx-4 bg-white px-4 py-4" data-testid="lesson-requests-panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-crystal">{lr.eyebrow}</p>
          <h2 className="mt-1 text-lg font-black text-night">{lr.title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {role === "parent" ? lr.parentDesc : lr.teacherDesc}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-400">{lr.studentBlockedNote}</p>
        </div>
        {role === "parent" ? (
          <button
            className="zigo-compact-pill tap-scale zigo-cta shrink-0 rounded-lg px-3 py-2 text-xs font-black text-white"
            onClick={() => setShowComposer((current) => !current)}
            type="button"
          >
            {lr.newRequest}
          </button>
        ) : pendingCount > 0 ? (
          <span className="zigo-badge-count rounded-full bg-amber-500 px-2 py-1 text-white">{pendingCount}</span>
        ) : null}
      </div>

      {message ? <p className="mt-3 text-sm font-bold text-crystal">{message}</p> : null}

      {showComposer && role === "parent" && !isSubscriber ? (
        <div className="relative mt-4 rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50 via-white to-purple-50 p-5 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-gradient-to-r from-crystal to-berry text-xl text-white shadow-md">
            👑
          </div>
          <h3 className="mt-2.5 text-sm font-black text-night">{b.lessonLockTitle}</h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-600">{b.lessonLockDesc}</p>
          <a
            href="#zigo-plus-plans"
            className="mt-3.5 inline-block rounded-lg bg-gradient-to-r from-crystal to-berry px-4 py-2.5 text-xs font-black text-white shadow transition hover:opacity-95"
          >
            {b.lessonLockCta}
          </a>
        </div>
      ) : showComposer && role === "parent" ? (
        <div className="mt-4 space-y-3 rounded-2xl border border-cyan-100 bg-cyan-50/40 p-4">
          <label className="block">
            <span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{lr.chooseTeacher}</span>
            <select
              className="zigo-input mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
              onChange={(event) => handleTeacherChange(event.target.value)}
              value={selectedTeacherId}
            >
              <option value="">{lr.chooseTeacher}</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.full_name}
                  {teacher.organization_type ? ` · ${teacher.organization_type}` : ""}
                </option>
              ))}
            </select>
          </label>

          {teachers.length === 0 ? (
            <p className="text-sm font-semibold text-amber-700">{lr.noTeachers}</p>
          ) : null}

          {childrenOptions.length > 0 ? (
            <label className="block">
              <span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{lr.chooseChild}</span>
              <select
                className="zigo-input mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                onChange={(event) => handleChildChange(event.target.value)}
                value={selectedChildId}
              >
                <option value="">{lr.chooseChild}</option>
                {childrenOptions.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block">
            <span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{lr.messageLabel}</span>
            <textarea
              className="zigo-input mt-1 min-h-24 w-full rounded-xl px-3 py-2 text-sm font-semibold"
              onChange={(event) => handleRequestBodyChange(event.target.value)}
              placeholder={lr.messagePlaceholder}
              value={requestBody}
            />
          </label>

          <button
            className="tap-scale zigo-cta w-full rounded-xl px-4 py-3 text-sm font-black text-white disabled:opacity-60"
            disabled={!selectedTeacherId || requestBody.trim().length < 10 || pendingAction === "create"}
            onClick={() => void createRequest()}
            type="button"
          >
            {pendingAction === "create" ? lr.sending : lr.sendRequest}
          </button>
        </div>
      ) : null}

      {loading ? (
        <p className="mt-4 text-sm font-semibold text-slate-500">{lr.sending}</p>
      ) : requests.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4">
          <p className="font-black text-night">{lr.emptyTitle}</p>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {role === "parent" ? lr.emptyParentDesc : lr.emptyTeacherDesc}
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {requests.map((item) => {
            const rawSender = item.sender?.full_name ?? lr.fromParent;
            const counterpart =
              role === "parent"
                ? item.receiver?.full_name ?? lr.toTeacher
                : !isSubscriber
                  ? maskSenderName(rawSender, lr.fromParent)
                  : rawSender;
            const isTeacherPending = role === "teacher" && item.status === "pending" && item.receiver_id === viewerId;

            const peerUserId = item.sender_id === viewerId ? item.receiver_id : item.sender_id;

            return (
              <article className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4" key={item.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-black text-night">{counterpart}</p>
                      {role === "teacher" && !isSubscriber ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.62rem] font-black text-amber-800">
                          Özel Ders
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
                      {statusLabel(item.status, lr)}
                    </p>
                  </div>
                  <time className="text-xs font-semibold text-slate-400">
                    {new Date(item.created_at).toLocaleDateString()}
                  </time>
                </div>
                {/* Öğretmen abone değilse: Talebi görür, ancak ayrıntıları ve veli mesajını okumak/yanıtlamak için Zigo Plus gerekir */}
                {role === "teacher" && !isSubscriber ? (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/80 via-white to-orange-50/70 p-4 shadow-xs">
                    <div className="relative">
                      {/* Blurred teaser placeholder (actual message is redacted server-side until subscribed) */}
                      <p className="select-none text-xs leading-5 font-medium text-slate-400 blur-[4px]">
                        Merhaba hocam, çocuğum için haftalık 2 saat LGS hazırlık özel dersi almak istiyoruz. Hafta içi akşam veya hafta sonu saatleriniz uygun mudur? Dönüş yaparsanız çok seviniriz, teşekkürler.
                      </p>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-night/85 px-3 py-1 text-[0.7rem] font-black text-amber-300 shadow-sm backdrop-blur-xs">
                          <span>🔒</span>
                          <span>Veli Mesajı ve Detaylar Gizli</span>
                        </span>
                      </div>
                    </div>

                    <div className="mt-3.5 space-y-2.5 border-t border-amber-100/80 pt-3">
                      <div className="flex items-center justify-between text-xs font-black text-amber-950">
                        <span className="flex items-center gap-1.5">
                          <span className="text-amber-500">✨</span>
                          <span>Zigo Plus Öğretmen Ayrıcalığı</span>
                        </span>
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[0.65rem] font-black text-amber-800">
                          %50 İndirim Fırsatı
                        </span>
                      </div>

                      <ul className="space-y-1.5 text-[0.72rem] font-semibold text-slate-600">
                        <li className="flex items-center gap-1.5">
                          <span className="text-emerald-600 font-bold">✓</span>
                          <span>Velinin mesajını ve ders beklentisini anında aç</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <span className="text-emerald-600 font-bold">✓</span>
                          <span>Canlı DM ve sohbet başlat, teklifini ilet</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <span className="text-emerald-600 font-bold">✓</span>
                          <span>%0 Komisyon — Kazancınızın %100&apos;ü sizde kalır</span>
                        </li>
                      </ul>

                      <div className="pt-1">
                        <a
                          href="/pricing"
                          onClick={() => triggerHaptic([20, 40])}
                          className="tap-scale flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-4 py-2.5 text-xs font-black text-slate-950 shadow-sm hover:brightness-105 transition"
                        >
                          <span>👑 Talebi Aç &amp; Zigo Plus&apos;a Geç (%50 İndirimli)</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mt-3 text-sm leading-6 text-slate-700">{item.message_body}</p>

                    {isTeacherPending ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          className="tap-scale rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white"
                          disabled={pendingAction === item.id}
                          onClick={() => {
                            triggerHaptic(20);
                            void updateStatus(item.id, "accepted");
                          }}
                          type="button"
                        >
                          {lr.accept}
                        </button>
                        <button
                          className="tap-scale rounded-xl bg-rose-500 px-3 py-2 text-xs font-black text-white"
                          disabled={pendingAction === item.id}
                          onClick={() => {
                            triggerHaptic(20);
                            void updateStatus(item.id, "rejected");
                          }}
                          type="button"
                        >
                          {lr.reject}
                        </button>
                        <a
                          href={`/teacher/lessons?user=${peerUserId}`}
                          className="tap-scale rounded-xl bg-violet-600 px-3 py-2 text-xs font-black text-white hover:bg-violet-700"
                        >
                          💬 Canlı DM Gönder
                        </a>
                      </div>
                    ) : (
                      <div className="mt-3">
                        <a
                          href={`/teacher/lessons?user=${peerUserId}`}
                          className="tap-scale inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-black text-white hover:bg-slate-800"
                        >
                          <span>💬</span>
                          <span>Mesajlaşmayı Aç</span>
                        </a>
                      </div>
                    )}
                  </>
                )}

                {isSubscriber && item.status === "accepted" ? (
                  <div className="mt-3 space-y-3">
                    <button
                      className="tap-scale text-sm font-black text-crystal"
                      onClick={() => void openThread(item.id)}
                      type="button"
                    >
                      {activeRequestId === item.id ? lr.hideThread : lr.openThread}
                    </button>

                    {activeRequestId === item.id ? (
                      <div className="space-y-2 rounded-xl border border-violet-100 bg-white p-3">
                        {thread.length === 0 ? (
                          <p className="text-sm font-semibold text-slate-500">{lr.threadHint}</p>
                        ) : (
                          thread.map((entry) => (
                            <div className="rounded-lg bg-slate-50 px-3 py-2" key={entry.id}>
                              <p className="text-xs font-black text-slate-500">
                                {entry.sender_id === viewerId ? lr.fromYou : entry.sender?.full_name}
                              </p>
                              <p className="mt-1 text-sm leading-6 text-slate-700">{entry.content}</p>
                            </div>
                          ))
                        )}
                        {role === "parent" && !isSubscriber ? (
                          <div className="rounded-xl border border-pink-200 bg-pink-50/70 p-3.5 text-center">
                            <p className="text-xs font-black text-night">{b.lessonThreadLockTitle}</p>
                            <p className="mt-0.5 text-[0.7rem] text-slate-600">{b.lessonThreadLockDesc}</p>
                            <a
                              href="#zigo-plus-plans"
                              className="mt-2 inline-block rounded-lg bg-gradient-to-r from-crystal to-berry px-3 py-1.5 text-[0.7rem] font-black text-white"
                            >
                              {b.lessonThreadLockCta}
                            </a>
                          </div>
                        ) : (
                          <>
                            <label className="block">
                              <span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                                {lr.writeMessage}
                              </span>
                              <textarea
                                className="zigo-input mt-1 min-h-20 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                                onChange={(event) => setThreadMessage(event.target.value)}
                                value={threadMessage}
                              />
                            </label>
                            <div className="flex flex-wrap gap-2">
                              <button
                                className="tap-scale zigo-cta rounded-xl px-3 py-2 text-xs font-black text-white disabled:opacity-60"
                                disabled={!threadMessage.trim() || pendingAction === `send:${item.id}`}
                                onClick={() => void sendThreadMessage(item.id)}
                                type="button"
                              >
                                {lr.sendMessage}
                              </button>
                              <button
                                className="tap-scale rounded-xl bg-slate-200 px-3 py-2 text-xs font-black text-night"
                                disabled={pendingAction === item.id}
                                onClick={() => void updateStatus(item.id, "closed")}
                                type="button"
                              >
                                {lr.close}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
