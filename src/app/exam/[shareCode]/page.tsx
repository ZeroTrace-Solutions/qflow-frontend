"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  RotateCcw,
  Send,
  SkipForward,
  User,
} from "lucide-react";
import { attemptsApi, authApi, examsApi } from "@/lib/api";
import {
  formatCountdown,
  formatDateTime,
  formatDuration,
  isRenderableImageUrl,
} from "@/lib/format";
import type {
  AttemptResponse,
  ExamQuestionResponse,
  ExamResponse,
} from "@/lib/types";
import { useAuth } from "@/components/AuthContext";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type Phase = "intro" | "taking" | "result";

// Local answer state: undefined = untouched, null = explicitly skipped, string = optionId
type AnswerMap = Record<string, string | null | undefined>;

function StudentExamContent() {
  const params = useParams<{ shareCode: string }>();
  const shareCode = decodeURIComponent(params?.shareCode ?? "").toUpperCase();

  const { auth, hydrated, hasCredential, setSession, logout } = useAuth();
  const { t, isRtl } = useLanguage();
  const { success, error: toastError } = useToast();

  // Inline login state when student opens exam link while logged out
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<unknown>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [exam, setExam] = useState<ExamResponse | null>(null);
  const [questions, setQuestions] = useState<ExamQuestionResponse[]>([]);
  const [attempt, setAttempt] = useState<AttemptResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  // Load exam metadata by share code
  const loadExam = useCallback(async () => {
    if (!shareCode) return;
    setLoading(true);
    setError(null);
    try {
      const data = await examsApi.getByShareCode(shareCode);
      setExam(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [shareCode]);

  useEffect(() => {
    if (!hydrated || !hasCredential) return;
    const id = window.setTimeout(() => {
      void loadExam();
    }, 0);
    return () => window.clearTimeout(id);
  }, [hydrated, hasCredential, loadExam]);

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const identifier = loginIdentifier.trim();
    if (!identifier || !loginPassword) {
      toastError(t.auth.emailOrUsername + " / " + t.auth.password);
      return;
    }

    setLoggingIn(true);
    try {
      const payload = identifier.includes("@")
        ? { email: identifier, password: loginPassword }
        : { username: identifier, password: loginPassword };
      const res = await authApi.login(payload);
      setSession(res);
      success(t.auth.welcomeBackToast);
      setLoginPassword("");
    } catch (err) {
      setLoginError(err);
    } finally {
      setLoggingIn(false);
    }
  };

  // Compute remaining countdown from attempt.startedAt + exam.durationSeconds
  useEffect(() => {
    if (phase !== "taking" || !attempt || !exam?.durationSeconds) {
      return;
    }

    const deadlineMs =
      new Date(attempt.startedAt).getTime() + exam.durationSeconds * 1000;

    const tick = () => {
      const secs = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [phase, attempt, exam?.durationSeconds]);

  const totalPoints = useMemo(
    () => questions.reduce((sum, q) => sum + q.question.points, 0),
    [questions]
  );

  const answeredCount = useMemo(
    () =>
      Object.values(answers).filter((v) => typeof v === "string").length,
    [answers]
  );

  const skippedCount = useMemo(
    () => Object.values(answers).filter((v) => v === null).length,
    [answers]
  );

  const isStudentAccount = Boolean(
    auth.user && auth.user.roles.includes("ROLE_STUDENT")
  );
  const resolvedStudentId = isStudentAccount
    ? auth.user!.id
    : auth.studentId.trim();

  const handleStartAttempt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    setError(null);

    if (!resolvedStudentId) {
      toastError(t.studentExam.tutorPreviewNotice);
      return;
    }

    setStarting(true);
    try {
      const [attemptRes, questionRes] = await Promise.all([
        attemptsApi.startOrResume(exam.id, resolvedStudentId),
        examsApi.getQuestions(exam.id, false),
      ]);
      setAttempt(attemptRes);
      setQuestions(questionRes);
      setCurrentIndex(0);
      setAnswers({});
      setPhase("taking");
      success(
        attemptRes.attemptNumber > 1
          ? `Started attempt #${attemptRes.attemptNumber}.`
          : "Exam started. Good luck!"
      );
    } catch (err) {
      setError(err);
    } finally {
      setStarting(false);
    }
  };

  const handleSaveAnswer = async (
    questionId: string,
    optionId: string | null
  ) => {
    if (!attempt) return;
    const sid = resolvedStudentId;
    if (!sid) return;

    setSavingQuestionId(questionId);
    setError(null);
    // Optimistically update selection
    const previous = answers[questionId];
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));

    try {
      await attemptsApi.saveAnswer(attempt.id, sid, {
        questionId,
        optionId,
      });
    } catch (err) {
      // Revert on failure
      setAnswers((prev) => ({ ...prev, [questionId]: previous }));
      setError(err);
    } finally {
      setSavingQuestionId(null);
    }
  };

  const handleSubmitAttempt = async () => {
    if (!attempt) return;
    const sid = resolvedStudentId;
    if (!sid) return;

    setSubmitting(true);
    setError(null);
    try {
      const graded = await attemptsApi.submit(attempt.id, sid);
      setAttempt(graded);
      setConfirmSubmit(false);
      setPhase("result");
      success("Exam submitted and graded.");
    } catch (err) {
      setError(err);
      setConfirmSubmit(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setPhase("intro");
    setAttempt(null);
    setAnswers({});
    setCurrentIndex(0);
    setRemainingSeconds(null);
    setError(null);
  };

  if (hydrated && !hasCredential) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#5a6573] hover:text-[#0b0f14]"
        >
          <ArrowLeft className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`} />
          {t.common.backToHome}
        </Link>

        <div className="mt-5 rounded-xl border border-[#e2e6eb] bg-white p-6 sm:p-7">
          <div className="text-center">
            <span
              dir="ltr"
              className="inline-block rounded border border-[#c5d7ec] bg-[#eef4fb] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1b4a80]"
            >
              {shareCode}
            </span>
            <h1 className="mt-3 text-xl font-semibold tracking-tight text-[#0b0f14]">
              {t.studentExam.loginRequiredTitle}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#5a6573]">
              {t.studentExam.loginRequiredDesc}
            </p>
          </div>

          {loginError !== null && (
            <ErrorBanner
              error={loginError}
              onDismiss={() => setLoginError(null)}
              className="mt-4"
            />
          )}

          <form onSubmit={handleInlineLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="exam-login-identifier"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.emailOrUsername}
              </label>
              <input
                id="exam-login-identifier"
                type="text"
                dir="ltr"
                required
                autoComplete="username"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder={t.auth.emailOrUsernamePlaceholder}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-start text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="exam-login-password"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.password}
              </label>
              <div className="relative">
                <input
                  id="exam-login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 pe-10 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 end-0 flex items-center px-3 text-[#8a94a2] hover:text-[#0b0f14]"
                  aria-label={
                    showPassword ? t.auth.hidePassword : t.auth.showPassword
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1b4a80] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#153b66] disabled:opacity-60"
            >
              {loggingIn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {loggingIn ? t.auth.signingIn : t.studentExam.signInToContinue}
            </button>
          </form>

          <p className="mt-4 border-t border-[#e2e6eb] pt-4 text-center text-xs text-[#5a6573]">
            {t.landing.newStudentPrefix}{" "}
            <Link
              href={`/auth?mode=register&role=student&next=${encodeURIComponent(
                `/exam/${shareCode}`
              )}`}
              className="font-medium text-[#1b4a80] hover:underline"
            >
              {t.landing.createStudentLink}
            </Link>
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-3xl items-center justify-center px-4 py-24 text-sm text-[#5a6573]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
        Loading exam{" "}
        <span className="ml-1 font-mono font-medium text-[#0b0f14]">
          {shareCode}
        </span>
        ...
      </div>
    );
  }

  /* ---- INTRO SCREEN ---- */
  if (phase === "intro") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#5a6573] hover:text-[#0b0f14]"
        >
          <ArrowLeft className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`} />
          {t.common.backToHome}
        </Link>

        {error !== null && (
          <ErrorBanner
            error={error}
            onDismiss={() => setError(null)}
            className="mt-5"
          />
        )}

        {exam ? (
          <div className="mt-5 overflow-hidden rounded-xl border border-[#e2e6eb] bg-white">
            {isRenderableImageUrl(exam.imageUrl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={exam.imageUrl!}
                alt={exam.title}
                className="h-44 w-full border-b border-[#e2e6eb] object-cover"
              />
            )}

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-[#e2e6eb] bg-[#f7f8fa] px-2 py-0.5 font-mono text-[11px] font-medium text-[#0b0f14]">
                  {exam.shareCode ?? shareCode}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    exam.retriable
                      ? "border-[#c5d7ec] bg-[#eef4fb] text-[#1b4a80]"
                      : "border-[#e2e6eb] bg-[#f7f8fa] text-[#5a6573]"
                  }`}
                >
                  {exam.retriable
                    ? t.studentExam.retriesAllowed
                    : t.studentExam.singleAttempt}
                </span>
              </div>

              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#0b0f14]">
                {exam.title}
              </h1>
              {exam.description && (
                <p className="mt-2 text-sm leading-relaxed text-[#5a6573]">
                  {exam.description}
                </p>
              )}

              <div className="mt-6 grid gap-3 rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] p-4 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 text-[#1b4a80]" />
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#5a6573]">
                      {t.studentExam.duration}
                    </p>
                    <p
                      dir="ltr"
                      className="text-start text-sm font-medium text-[#0b0f14]"
                    >
                      {formatDuration(exam.durationSeconds)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 text-[#1b4a80]" />
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#5a6573]">
                      {t.studentExam.scheduleWindow}
                    </p>
                    <p className="text-xs font-medium text-[#0b0f14]">
                      {exam.startDate || exam.endDate
                        ? `${formatDateTime(
                            exam.startDate
                          )} → ${formatDateTime(exam.endDate)}`
                        : t.studentExam.openNow}
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleStartAttempt} className="mt-6 space-y-4">
                {isStudentAccount && auth.user ? (
                  <>
                    <div className="flex items-center gap-2.5 rounded-lg border border-[#c5d7ec] bg-[#eef4fb] px-3.5 py-2.5 text-xs">
                      <User className="h-4 w-4 shrink-0 text-[#1b4a80]" />
                      <span className="text-[#5a6573]">
                        {t.studentExam.signedInAs}{" "}
                        <strong className="font-semibold text-[#0b0f14]">
                          {auth.user.name}
                        </strong>{" "}
                        <span dir="ltr">({auth.user.email})</span>
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={starting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1b4a80] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#153b66] disabled:opacity-60"
                    >
                      {starting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {t.studentExam.starting}
                        </>
                      ) : (
                        <>
                          <span>{t.studentExam.startResumeBtn}</span>
                          <ArrowRight
                            className={`h-4 w-4 ${isRtl ? "rotate-180" : ""}`}
                          />
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <div className="space-y-3 rounded-lg border border-[#fedf89] bg-[#fffaeb] p-4 text-xs text-[#0b0f14]">
                    <p className="leading-relaxed text-[#5a6573]">
                      {t.studentExam.tutorPreviewNotice}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      {t.studentExam.switchAccountBtn}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
        ) : (
          !error && (
            <div className="mt-6 rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] p-8 text-center text-sm text-[#5a6573]">
              Exam not found.
            </div>
          )
        )}
      </div>
    );
  }

  /* ---- RESULT SCREEN ---- */
  if (phase === "result" && attempt && exam) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-xl border border-[#e2e6eb] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ecfdf3] text-[#067647]">
            <CheckCircle2 className="h-6 w-6" />
          </div>

          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-[#5a6573]">
            {attempt.status} · Attempt #{attempt.attemptNumber}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0b0f14]">
            {exam.title}
          </h1>

          <div className="mx-auto mt-6 max-w-xs rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] py-5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#5a6573]">
              Final Score
            </p>
            <p className="mt-1 font-mono text-4xl font-semibold text-[#0b0f14]">
              {attempt.score}
              {totalPoints > 0 && (
                <span className="text-xl font-normal text-[#8a94a2]">
                  {" "}
                  / {totalPoints}
                </span>
              )}
            </p>
          </div>

          <div className="mt-6 space-y-1 text-xs text-[#5a6573]">
            <p>Started: {formatDateTime(attempt.startedAt)}</p>
            <p>Submitted: {formatDateTime(attempt.submittedAt)}</p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-[#e2e6eb] bg-white px-4 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa]"
            >
              Back to Home
            </Link>
            {exam.retriable && (
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Start New Attempt
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ---- TIMED EXAM RUNNER ---- */
  const current = questions[currentIndex];
  const currentAnswer = current ? answers[current.question.id] : undefined;
  const isTimeLow = remainingSeconds !== null && remainingSeconds <= 300;
  const isTimeExpired = remainingSeconds === 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      {/* Sticky runner bar */}
      <div className="sticky top-14 z-30 -mx-4 mb-6 border-b border-[#e2e6eb] bg-white/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-[#0b0f14]">
              {exam?.title}
            </h1>
            <p className="text-xs text-[#5a6573]">
              Question {questions.length > 0 ? currentIndex + 1 : 0} of{" "}
              {questions.length} · {answeredCount} answered · {skippedCount}{" "}
              skipped
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {remainingSeconds !== null && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold ${
                  isTimeExpired
                    ? "border-[#fecdca] bg-[#fef3f2] text-[#b42318]"
                    : isTimeLow
                    ? "border-[#fedf89] bg-[#fffaeb] text-[#b54708]"
                    : "border-[#e2e6eb] bg-[#f7f8fa] text-[#0b0f14]"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatCountdown(remainingSeconds)}
              </div>
            )}
            <button
              type="button"
              onClick={() => setConfirmSubmit(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
            >
              <Send className="h-3.5 w-3.5" />
              {t.studentExam.submitExam}
            </button>
          </div>
        </div>
      </div>

      {error !== null && (
        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          className="mb-5"
        />
      )}

      {isTimeExpired && (
        <div className="mb-5 rounded-lg border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-xs font-medium text-[#b42318]">
          Time limit reached. Please submit your attempt now.
        </div>
      )}

      {questions.length === 0 ? (
        <div className="rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] py-16 text-center text-sm text-[#5a6573]">
          This exam has no questions attached yet.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-12">
          {/* Question Card */}
          <div className="rounded-xl border border-[#e2e6eb] bg-white p-5 sm:p-6 md:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e6eb] pb-3">
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#f7f8fa] px-2 py-0.5 font-mono text-xs font-semibold text-[#0b0f14]">
                  Q{currentIndex + 1}
                </span>
                <span className="text-xs text-[#5a6573]">
                  {current.question.type === "TrueFalse"
                    ? "True / False"
                    : "Multiple Choice"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {savingQuestionId === current.question.id && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#5a6573]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </span>
                )}
                <span className="rounded border border-[#c5d7ec] bg-[#eef4fb] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1b4a80]">
                  {current.question.points} pt
                  {current.question.points !== 1 ? "s" : ""}
                </span>
              </div>
            </div>

            <p className="mt-5 text-base font-medium leading-relaxed text-[#0b0f14] sm:text-lg">
              {current.question.body}
            </p>

            {isRenderableImageUrl(current.question.imageUrl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.question.imageUrl!}
                alt="Question visual"
                className="mt-4 max-h-64 rounded-lg border border-[#e2e6eb] object-contain"
              />
            )}

            {/* Options */}
            <div
              className={`mt-6 ${
                current.question.type === "TrueFalse"
                  ? "grid gap-3 sm:grid-cols-2"
                  : "space-y-2.5"
              }`}
            >
              {current.question.options.map((opt, idx) => {
                const selected = currentAnswer === opt.id;
                const letter = String.fromCharCode(65 + idx);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={savingQuestionId === current.question.id}
                    onClick={() =>
                      handleSaveAnswer(current.question.id, opt.id)
                    }
                    className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition-all disabled:opacity-70 ${
                      selected
                        ? "border-[#1b4a80] bg-[#eef4fb] font-medium text-[#0b0f14] ring-1 ring-[#1b4a80]"
                        : "border-[#e2e6eb] bg-white text-[#0b0f14] hover:border-[#c8d0da] hover:bg-[#f7f8fa]"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                        selected
                          ? "border-[#1b4a80] bg-[#1b4a80] text-white"
                          : "border-[#e2e6eb] bg-[#f7f8fa] text-[#5a6573]"
                      }`}
                    >
                      {current.question.type === "TrueFalse"
                        ? opt.body[0]
                        : letter}
                    </span>
                    <span className="flex-1">{opt.body}</span>
                  </button>
                );
              })}
            </div>

            {/* Footer Controls */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e6eb] pt-4">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#e2e6eb] bg-white px-3.5 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-40"
              >
                <ChevronLeft
                  className={`h-4 w-4 ${isRtl ? "rotate-180" : ""}`}
                />
                {t.studentExam.previous}
              </button>

              <button
                type="button"
                disabled={savingQuestionId === current.question.id}
                onClick={() => handleSaveAnswer(current.question.id, null)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  currentAnswer === null
                    ? "border-[#fedf89] bg-[#fffaeb] text-[#b54708]"
                    : "border-[#e2e6eb] bg-white text-[#5a6573] hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
                }`}
              >
                <SkipForward className="h-3.5 w-3.5" />
                {currentAnswer === null
                  ? t.studentExam.skippedLabel
                  : t.studentExam.skipQuestion}
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((i) =>
                      Math.min(questions.length - 1, i + 1)
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0b0f14] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1c2430]"
                >
                  {t.common.next}
                  <ChevronRight
                    className={`h-4 w-4 ${isRtl ? "rotate-180" : ""}`}
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmit(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
                >
                  <Send className="h-3.5 w-3.5" />
                  {t.studentExam.finishSubmit}
                </button>
              )}
            </div>
          </div>

          {/* Question Navigator */}
          <aside className="h-fit rounded-xl border border-[#e2e6eb] bg-white p-4 md:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5a6573]">
              Questions
            </h2>
            <div className="mt-3 grid grid-cols-5 gap-2 md:grid-cols-4">
              {questions.map((item, idx) => {
                const ans = answers[item.question.id];
                const isActive = idx === currentIndex;
                const statusClass =
                  typeof ans === "string"
                    ? "border-[#1b4a80] bg-[#eef4fb] text-[#1b4a80]"
                    : ans === null
                    ? "border-[#fedf89] bg-[#fffaeb] text-[#b54708]"
                    : "border-[#e2e6eb] bg-[#f7f8fa] text-[#5a6573]";
                return (
                  <button
                    key={item.question.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`flex h-9 items-center justify-center rounded-lg border font-mono text-xs font-medium transition-all ${statusClass} ${
                      isActive ? "ring-2 ring-[#0b0f14] ring-offset-1" : ""
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[#e2e6eb] pt-3 text-[11px] text-[#5a6573]">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#1b4a80] bg-[#eef4fb]" />
                Answered ({answeredCount})
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#fedf89] bg-[#fffaeb]" />
                Skipped ({skippedCount})
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#e2e6eb] bg-[#f7f8fa]" />
                Unanswered ({questions.length - answeredCount - skippedCount})
              </div>
            </div>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={confirmSubmit}
        title="Submit exam?"
        description={`You answered ${answeredCount} of ${questions.length} questions (${skippedCount} skipped). Once submitted, your attempt will be graded immediately.`}
        confirmLabel="Submit & Grade"
        loading={submitting}
        onConfirm={handleSubmitAttempt}
        onCancel={() => setConfirmSubmit(false)}
      />
    </div>
  );
}

export default function StudentExamPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-3xl items-center justify-center px-4 py-24 text-sm text-[#5a6573]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
          Loading exam...
        </div>
      }
    >
      <StudentExamContent />
    </Suspense>
  );
}
