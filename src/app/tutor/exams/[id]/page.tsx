"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Save,
  Trash2,
  Trophy,
} from "lucide-react";
import { examsApi, questionsApi } from "@/lib/api";
import {
  copyToClipboard,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "@/lib/format";
import type {
  ExamQuestionResponse,
  ExamResponse,
  QuestionResponse,
} from "@/lib/types";
import { useAuth } from "@/components/AuthContext";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ImageUploader } from "@/components/ImageUploader";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { QuestionBankPanel } from "@/components/QuestionBankPanel";

function ExamBuilderContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const examId = params?.id ?? "";

  const { hydrated, hasCredential } = useAuth();
  const { t, isRtl } = useLanguage();
  const { success, error: toastError } = useToast();

  const [exam, setExam] = useState<ExamResponse | null>(null);
  const [attached, setAttached] = useState<ExamQuestionResponse[]>([]);
  const [bank, setBank] = useState<QuestionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Edit form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [retriable, setRetriable] = useState(true);
  const [imageId, setImageId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const hydrateForm = (data: ExamResponse) => {
    setTitle(data.title);
    setDescription(data.description ?? "");
    setStartDate(toDatetimeLocalValue(data.startDate));
    setEndDate(toDatetimeLocalValue(data.endDate));
    setDurationMinutes(
      data.durationSeconds != null
        ? String(Math.max(1, Math.round(data.durationSeconds / 60)))
        : "30"
    );
    setRetriable(data.retriable);
    setImageId(data.imageId);
    setImageUrl(data.imageUrl);
  };

  const loadAll = useCallback(async () => {
    if (!examId) return;
    setLoading(true);
    setError(null);
    try {
      const [examData, attachedData, bankData] = await Promise.all([
        examsApi.get(examId),
        examsApi.getQuestions(examId, true),
        questionsApi.list(0, 100),
      ]);
      setExam(examData);
      hydrateForm(examData);
      setAttached(attachedData);
      setBank(bankData.content);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    if (!hydrated) return;
    const id = window.setTimeout(() => {
      void loadAll();
    }, 0);
    return () => window.clearTimeout(id);
  }, [hydrated, hasCredential, loadAll]);

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const mins = Number(durationMinutes);
    if (!Number.isFinite(mins) || mins < 1) {
      toastError("Duration must be at least 1 minute.");
      return;
    }

    setSaving(true);
    try {
      const updated = await examsApi.update(examId, {
        title: title.trim(),
        description: description.trim() || null,
        startDate: fromDatetimeLocalValue(startDate),
        endDate: fromDatetimeLocalValue(endDate),
        durationSeconds: Math.round(mins * 60),
        retriable,
        imageId,
      });
      setExam(updated);
      hydrateForm(updated);
      success("Exam details saved.");
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    setError(null);
    try {
      const published = await examsApi.publish(examId);
      setExam(published);
      hydrateForm(published);
      success(
        published.shareCode
          ? `Exam published! Share code: ${published.shareCode}`
          : "Exam published."
      );
    } catch (err) {
      setError(err);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteExam = async () => {
    setDeleting(true);
    try {
      await examsApi.remove(examId);
      success("Exam deleted.");
      router.push("/tutor");
    } catch (err) {
      setError(err);
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    const ok = await copyToClipboard(code);
    if (ok) success(`Copied ${code}`);
  };

  const handleCopyLink = async (code: string) => {
    const url = `${window.location.origin}/exam/${encodeURIComponent(code)}`;
    const ok = await copyToClipboard(url);
    if (ok) success(t.common.linkCopied);
    else toastError("Could not copy to clipboard.");
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-24 text-sm text-[#5a6573]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
        Loading exam builder...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Top breadcrumb & actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e2e6eb] pb-5 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/tutor"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#5a6573] hover:text-[#0b0f14]"
          >
            <ArrowLeft className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`} />
            {t.common.backToDashboard}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0b0f14]">
              {exam?.title ?? "Exam Builder"}
            </h1>
            {exam && (
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  exam.shareCode
                    ? "border-[#abefc6] bg-[#ecfdf3] text-[#067647]"
                    : "border-[#e2e6eb] bg-[#f7f8fa] text-[#5a6573]"
                }`}
              >
                {exam.shareCode ? t.common.published : t.common.draft}
              </span>
            )}
          </div>
        </div>

        {exam && (
          <div className="flex flex-wrap items-center gap-2">
            {exam.shareCode ? (
              <>
                <button
                  type="button"
                  onClick={() => handleCopyCode(exam.shareCode!)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-xs font-semibold text-[#0b0f14] hover:border-[#1b4a80] hover:text-[#1b4a80]"
                  title="Copy share code"
                >
                  {exam.shareCode}
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyLink(exam.shareCode!)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c5d7ec] bg-[#eef4fb] px-3 py-2 text-xs font-medium text-[#1b4a80] hover:bg-[#e1ecf8]"
                  title="Copy direct exam link"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {t.common.copyLink}
                </button>
                <Link
                  href={`/exam/${exam.shareCode}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t.examBuilder.preview}
                </Link>
              </>
            ) : (
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66] disabled:opacity-60"
              >
                {publishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Globe className="h-3.5 w-3.5" />
                )}
                {publishing ? t.examBuilder.publishing : t.examBuilder.publishExam}
              </button>
            )}
            <Link
              href={`/tutor/exams/${exam.id}/leaderboard`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa]"
            >
              <Trophy className="h-3.5 w-3.5" />
              {t.tutor.leaderboard}
            </Link>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#fecdca] bg-white px-3 py-2 text-xs font-medium text-[#b42318] hover:bg-[#fef3f2]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.common.delete}
            </button>
          </div>
        )}
      </div>

      {error !== null && (
        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          className="mt-5"
        />
      )}

      {exam && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Metadata Editor */}
          <form
            onSubmit={handleSaveMetadata}
            className="h-fit space-y-4 rounded-xl border border-[#e2e6eb] bg-white p-5 lg:col-span-4"
          >
            <h2 className="border-b border-[#e2e6eb] pb-3 text-base font-semibold text-[#0b0f14]">
              {t.examBuilder.settings}
            </h2>

            <div>
              <label
                htmlFor="edit-title"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Title
              </label>
              <input
                id="edit-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-desc"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Description
              </label>
              <textarea
                id="edit-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-duration"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Duration (minutes)
              </label>
              <input
                id="edit-duration"
                type="number"
                min={1}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
              <p className="mt-1 font-mono text-[11px] text-[#5a6573]">
                durationSeconds ={" "}
                {Number.isFinite(Number(durationMinutes)) &&
                Number(durationMinutes) > 0
                  ? Math.round(Number(durationMinutes) * 60)
                  : 0}
              </p>
            </div>

            <div>
              <label
                htmlFor="edit-start"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Start Date
              </label>
              <input
                id="edit-start"
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-end"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                End Date
              </label>
              <input
                id="edit-end"
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3.5 py-2.5">
              <span className="text-xs font-medium text-[#0b0f14]">
                Allow Retries
              </span>
              <input
                type="checkbox"
                checked={retriable}
                onChange={(e) => setRetriable(e.target.checked)}
                className="h-4 w-4 accent-[#1b4a80]"
              />
            </label>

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

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b0f14] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1c2430] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving ? t.common.saving : t.examBuilder.saveChanges}
            </button>
          </form>

          {/* Right: Question Bank & Attach Panel */}
          <div className="lg:col-span-8">
            <QuestionBankPanel
              examId={examId}
              attached={attached}
              bank={bank}
              onAttachedChange={setAttached}
              onBankChange={setBank}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this exam?"
        description="This action permanently deletes the exam and its question associations. This cannot be undone."
        confirmLabel="Delete Exam"
        danger
        loading={deleting}
        onConfirm={handleDeleteExam}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

export default function ExamBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-24 text-sm text-[#5a6573]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
          Loading exam builder...
        </div>
      }
    >
      <ExamBuilderContent />
    </Suspense>
  );
}
