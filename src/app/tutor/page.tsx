"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileEdit,
  KeyRound,
  Link2,
  ListChecks,
  Loader2,
  Plus,
  RefreshCw,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { examsApi } from "@/lib/api";
import {
  copyToClipboard,
  formatDateTime,
  formatDuration,
  fromDatetimeLocalValue,
} from "@/lib/format";
import type { ExamResponse, PageResponse } from "@/lib/types";
import { useAuth } from "@/components/AuthContext";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ImageUploader } from "@/components/ImageUploader";

export default function TutorDashboardPage() {
  const router = useRouter();
  const { hydrated, hasCredential, openModal } = useAuth();
  const { t } = useLanguage();
  const { success, error: toastError } = useToast();

  const [pageData, setPageData] = useState<PageResponse<ExamResponse> | null>(
    null
  );
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<unknown>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [retriable, setRetriable] = useState(true);
  const [imageId, setImageId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const loadExams = useCallback(async (pageIndex: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await examsApi.list(pageIndex, 10);
      setPageData(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || !hasCredential) return;
    const id = window.setTimeout(() => {
      void loadExams(page);
    }, 0);
    return () => window.clearTimeout(id);
  }, [hydrated, hasCredential, page, loadExams]);

  const resetCreateForm = () => {
    setTitle("");
    setDescription("");
    setStartDate("");
    setEndDate("");
    setDurationMinutes("30");
    setRetriable(true);
    setImageId(null);
    setImageUrl(null);
    setCreateError(null);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const mins = Number(durationMinutes);
    if (!title.trim()) {
      toastError("Exam title is required.");
      return;
    }
    if (!Number.isFinite(mins) || mins < 1) {
      toastError("Duration must be at least 1 minute.");
      return;
    }

    const durationSeconds = Math.round(mins * 60);

    setCreating(true);
    try {
      const created = await examsApi.create({
        title: title.trim(),
        description: description.trim() || null,
        startDate: fromDatetimeLocalValue(startDate),
        endDate: fromDatetimeLocalValue(endDate),
        durationSeconds,
        retriable,
        imageId,
      });
      success(`Created "${created.title}".`);
      setShowCreate(false);
      resetCreateForm();
      router.push(`/tutor/exams/${created.id}`);
    } catch (err) {
      setCreateError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleCopyShareCode = async (code: string) => {
    const ok = await copyToClipboard(code);
    if (ok) success(`Copied share code ${code}`);
    else toastError("Could not copy to clipboard.");
  };

  const handleCopyShareLink = async (code: string) => {
    const url = `${window.location.origin}/exam/${encodeURIComponent(code)}`;
    const ok = await copyToClipboard(url);
    if (ok) success(t.common.linkCopied);
    else toastError("Could not copy to clipboard.");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e2e6eb] pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0b0f14]">
            {t.tutor.title}
          </h1>
          <p className="mt-1 text-sm text-[#5a6573]">{t.tutor.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/tutor/students"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#f7f8fa]"
          >
            <Users className="h-3.5 w-3.5" />
            {t.nav.students}
          </Link>
          <Link
            href="/tutor/api-keys"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#f7f8fa]"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {t.nav.apiKeys}
          </Link>
          <button
            type="button"
            onClick={() => loadExams(page)}
            disabled={loading || !hasCredential}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#f7f8fa] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            {t.common.refresh}
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#153b66]"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.tutor.createExam}
          </button>
        </div>
      </div>

      {/* No auth notice */}
      {hydrated && !hasCredential && (
        <div className="mt-6 rounded-xl border border-[#c5d7ec] bg-[#eef4fb] p-5">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#1b4a80]">
                {t.tutor.authRequiredTitle}
              </h2>
              <p className="mt-1 text-xs text-[#1b4a80]/80">
                {t.tutor.authRequiredDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={openModal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#153b66]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {t.tutor.configureAuth}
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error !== null && (
        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          className="mt-6"
        />
      )}

      {/* Create Exam Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0b0f14]/40 p-4 backdrop-blur-[2px] sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creating) {
              setShowCreate(false);
            }
          }}
        >
          <div className="my-8 w-full max-w-xl rounded-xl border border-[#e2e6eb] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e2e6eb] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#0b0f14]">
                  Create New Exam
                </h2>
                <p className="text-xs text-[#5a6573]">
                  Duration is sent as{" "}
                  <code className="font-mono text-[11px]">durationSeconds</code>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md p-1 text-[#5a6573] hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="space-y-4 px-6 py-5">
              {createError !== null && (
                <ErrorBanner
                  error={createError}
                  onDismiss={() => setCreateError(null)}
                />
              )}

              <div>
                <label
                  htmlFor="exam-title"
                  className="mb-1 block text-xs font-medium text-[#0b0f14]"
                >
                  Title <span className="text-[#b42318]">*</span>
                </label>
                <input
                  id="exam-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Java Fundamentals Midterm"
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="exam-description"
                  className="mb-1 block text-xs font-medium text-[#0b0f14]"
                >
                  Description
                </label>
                <textarea
                  id="exam-description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Chapters 1–3: OOP, Collections, and Streams"
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="exam-start"
                    className="mb-1 block text-xs font-medium text-[#0b0f14]"
                  >
                    Start Date (optional)
                  </label>
                  <input
                    id="exam-start"
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="exam-end"
                    className="mb-1 block text-xs font-medium text-[#0b0f14]"
                  >
                    End Date (optional)
                  </label>
                  <input
                    id="exam-end"
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="exam-duration"
                    className="mb-1 block text-xs font-medium text-[#0b0f14]"
                  >
                    Duration (minutes)
                  </label>
                  <input
                    id="exam-duration"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 font-mono text-[11px] text-[#5a6573]">
                    ={" "}
                    {Number.isFinite(Number(durationMinutes)) &&
                    Number(durationMinutes) > 0
                      ? Math.round(Number(durationMinutes) * 60)
                      : 0}
                    s
                  </p>
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3.5 py-2.5">
                    <div>
                      <span className="block text-xs font-medium text-[#0b0f14]">
                        Allow Retries
                      </span>
                      <span className="text-[11px] text-[#5a6573]">
                        Students can submit multiple attempts
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={retriable}
                      onChange={(e) => setRetriable(e.target.checked)}
                      className="h-4 w-4 accent-[#1b4a80]"
                    />
                  </label>
                </div>
              </div>

              <ImageUploader
                label="Cover Image (optional)"
                imageId={imageId}
                imageUrl={imageUrl}
                onUploaded={(img) => {
                  setImageId(img.id);
                  setImageUrl(img.imageUrl);
                }}
                onCleared={() => {
                  setImageId(null);
                  setImageUrl(null);
                }}
              />

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e6eb] pt-4">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => {
                    setShowCreate(false);
                    resetCreateForm();
                  }}
                  className="rounded-lg border border-[#e2e6eb] bg-white px-4 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#153b66] disabled:opacity-60"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {creating ? "Creating..." : "Create Exam"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Exams List */}
      <div className="mt-6">
        {loading && !pageData ? (
          <div className="flex items-center justify-center rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] py-16 text-sm text-[#5a6573]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
            Loading exams...
          </div>
        ) : pageData && pageData.content.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c8d0da] bg-[#f7f8fa] py-16 text-center">
            <ListChecks className="mx-auto h-8 w-8 text-[#8a94a2]" />
            <h3 className="mt-3 text-sm font-semibold text-[#0b0f14]">
              No exams yet
            </h3>
            <p className="mt-1 text-xs text-[#5a6573]">
              Create your first exam to start building questions and sharing it
              with students.
            </p>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Exam
            </button>
          </div>
        ) : pageData ? (
          <>
            <div className="overflow-hidden rounded-xl border border-[#e2e6eb] bg-white">
              <div className="divide-y divide-[#e2e6eb]">
                {pageData.content.map((exam) => {
                  const published = Boolean(exam.shareCode);
                  return (
                    <div
                      key={exam.id}
                      className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-[#f7f8fa]/60 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/tutor/exams/${exam.id}`}
                            className="truncate text-base font-semibold text-[#0b0f14] hover:text-[#1b4a80]"
                          >
                            {exam.title}
                          </Link>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                              published
                                ? "border-[#abefc6] bg-[#ecfdf3] text-[#067647]"
                                : "border-[#e2e6eb] bg-[#f7f8fa] text-[#5a6573]"
                            }`}
                          >
                            {published ? t.common.published : t.common.draft}
                          </span>
                          {exam.retriable && (
                            <span className="inline-flex items-center rounded-full border border-[#c5d7ec] bg-[#eef4fb] px-2 py-0.5 text-[11px] font-medium text-[#1b4a80]">
                              {t.common.retriable}
                            </span>
                          )}
                        </div>

                        {exam.description && (
                          <p className="line-clamp-1 text-xs text-[#5a6573]">
                            {exam.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#5a6573]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-[#8a94a2]" />
                            {formatDuration(exam.durationSeconds)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-[#8a94a2]" />
                            {exam.startDate || exam.endDate
                              ? `${formatDateTime(
                                  exam.startDate
                                )} → ${formatDateTime(exam.endDate)}`
                              : "Always open"}
                          </span>
                          {exam.shareCode && (
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyShareCode(exam.shareCode!)
                                }
                                className="inline-flex items-center gap-1 rounded border border-[#e2e6eb] bg-[#f7f8fa] px-2 py-0.5 font-mono text-[11px] font-medium text-[#0b0f14] transition-colors hover:border-[#1b4a80] hover:text-[#1b4a80]"
                                title="Copy share code"
                              >
                                {exam.shareCode}
                                <Copy className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyShareLink(exam.shareCode!)
                                }
                                className="inline-flex items-center gap-1 rounded border border-[#c5d7ec] bg-[#eef4fb] px-2 py-0.5 text-[11px] font-medium text-[#1b4a80] transition-colors hover:bg-[#e1ecf8]"
                                title="Copy direct exam link"
                              >
                                <Link2 className="h-3 w-3" />
                                {t.common.copyLink}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/tutor/exams/${exam.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#f7f8fa]"
                        >
                          <FileEdit className="h-3.5 w-3.5" />
                          {t.tutor.editAndQuestions}
                        </Link>
                        <Link
                          href={`/tutor/exams/${exam.id}/leaderboard`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#f7f8fa]"
                        >
                          <Trophy className="h-3.5 w-3.5" />
                          {t.tutor.leaderboard}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pagination */}
            <div className="mt-4 flex items-center justify-between text-xs text-[#5a6573]">
              <span>
                Page {pageData.page + 1} of {Math.max(1, pageData.totalPages)} ·{" "}
                {pageData.totalElements} total
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pageData.first || loading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pageData.last || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
