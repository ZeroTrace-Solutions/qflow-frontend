"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { examsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type {
  ExamResponse,
  LeaderBoardEntryResponse,
  PageResponse,
} from "@/lib/types";
import { useAuth } from "@/components/AuthContext";
import { useLanguage } from "@/components/LanguageContext";
import { ErrorBanner } from "@/components/ErrorBanner";

function LeaderboardContent() {
  const params = useParams<{ id: string }>();
  const examId = params?.id ?? "";
  const { hydrated, hasCredential } = useAuth();
  const { t, isRtl } = useLanguage();

  const [exam, setExam] = useState<ExamResponse | null>(null);
  const [data, setData] =
    useState<PageResponse<LeaderBoardEntryResponse> | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadLeaderboard = useCallback(
    async (pageIndex: number) => {
      if (!examId) return;
      setLoading(true);
      setError(null);
      try {
        const [examRes, lbRes] = await Promise.all([
          examsApi.get(examId),
          examsApi.getLeaderboard(examId, pageIndex, 20),
        ]);
        setExam(examRes);
        setData(lbRes);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [examId]
  );

  useEffect(() => {
    if (!hydrated) return;
    const id = window.setTimeout(() => {
      void loadLeaderboard(page);
    }, 0);
    return () => window.clearTimeout(id);
  }, [hydrated, hasCredential, page, loadLeaderboard]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e2e6eb] pb-5 sm:flex-row sm:items-center">
        <div>
          <Link
            href={`/tutor/exams/${examId}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#5a6573] hover:text-[#0b0f14]"
          >
            <ArrowLeft className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`} />
            {t.common.backToExamBuilder}
          </Link>
          <div className="mt-2 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#1b4a80]" />
            <h1 className="text-2xl font-semibold tracking-tight text-[#0b0f14]">
              {t.leaderboard.title}
            </h1>
          </div>
          {exam && (
            <p className="mt-1 text-sm text-[#5a6573]">{exam.title}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => loadLeaderboard(page)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          {t.common.refresh}
        </button>
      </div>

      {error !== null && (
        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          className="mt-6"
        />
      )}

      <div className="mt-6">
        {loading && !data ? (
          <div className="flex items-center justify-center rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] py-16 text-sm text-[#5a6573]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
            Loading leaderboard...
          </div>
        ) : data && data.content.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c8d0da] bg-[#f7f8fa] py-16 text-center">
            <Trophy className="mx-auto h-8 w-8 text-[#8a94a2]" />
            <h3 className="mt-3 text-sm font-semibold text-[#0b0f14]">
              No submissions yet
            </h3>
            <p className="mt-1 text-xs text-[#5a6573]">
              Rankings will appear automatically as soon as students submit
              their attempts.
            </p>
          </div>
        ) : data ? (
          <>
            <div className="overflow-x-auto rounded-xl border border-[#e2e6eb] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e2e6eb] bg-[#f7f8fa] text-xs font-medium uppercase tracking-wider text-[#5a6573]">
                  <tr>
                    <th className="w-20 px-4 py-3 text-start">
                      {t.leaderboard.rank}
                    </th>
                    <th className="px-4 py-3 text-start">
                      {t.leaderboard.student}
                    </th>
                    <th className="px-4 py-3 text-end">
                      {t.leaderboard.score}
                    </th>
                    <th className="px-4 py-3 text-end">
                      {t.leaderboard.timeTaken}
                    </th>
                    <th className="px-4 py-3 text-end">
                      {t.leaderboard.finished}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6eb]">
                  {data.content.map((entry, idx) => {
                    const rank = data.page * data.size + idx + 1;
                    return (
                      <tr
                        key={`${entry.studentId}-${entry.bestAttemptId ?? idx}`}
                        className="transition-colors hover:bg-[#f7f8fa]/60"
                      >
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-semibold ${
                              rank === 1
                                ? "bg-[#1b4a80] text-white"
                                : rank <= 3
                                ? "border border-[#c5d7ec] bg-[#eef4fb] text-[#1b4a80]"
                                : "border border-[#e2e6eb] bg-[#f7f8fa] text-[#5a6573]"
                            }`}
                          >
                            {rank}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-[#0b0f14]">
                            {entry.studentName}
                          </div>
                          <div className="font-mono text-[11px] text-[#8a94a2]">
                            {entry.studentId}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-[#0b0f14]">
                          {entry.score}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-[#5a6573]">
                          {entry.timeTakenMins != null
                            ? `${entry.timeTakenMins} min`
                            : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs text-[#5a6573]">
                          {formatDateTime(entry.finishedIn)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-[#5a6573]">
              <span>
                Page {data.page + 1} of {Math.max(1, data.totalPages)} ·{" "}
                {data.totalElements} ranked
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={data.first || loading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={data.last || loading}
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

export default function LeaderboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-24 text-sm text-[#5a6573]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
          Loading leaderboard...
        </div>
      }
    >
      <LeaderboardContent />
    </Suspense>
  );
}
