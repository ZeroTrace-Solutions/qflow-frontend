"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { studentsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { PageResponse, StudentResponse } from "@/lib/types";
import { useAuth } from "@/components/AuthContext";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ErrorBanner } from "@/components/ErrorBanner";

function generateFriendlyPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  const arr = new Uint32Array(10);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i++) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

export default function TutorStudentsPage() {
  const { hydrated, hasCredential, openModal } = useAuth();
  const { t, isRtl } = useLanguage();
  const { success, error: toastError } = useToast();

  const [pageData, setPageData] =
    useState<PageResponse<StudentResponse> | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<unknown>(null);
  const [showPassword, setShowPassword] = useState(true);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState("");

  const loadStudents = useCallback(async (pageIndex: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await studentsApi.list(pageIndex, 20);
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
      void loadStudents(page);
    }, 0);
    return () => window.clearTimeout(id);
  }, [hydrated, hasCredential, page, loadStudents]);

  const resetForm = () => {
    setName("");
    setUsername("");
    setEmail("");
    setPassword("");
    setDob("");
    setCreateError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (username.trim().length < 3 || username.trim().length > 100) {
      toastError(t.auth.usernameTutorHint);
      return;
    }
    if (password.length < 8) {
      toastError(`${t.auth.password} ${t.auth.passwordMinHint}`);
      return;
    }

    setCreating(true);
    try {
      const created = await studentsApi.create({
        name: name.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        dob: dob.trim() || null,
      });
      success(`${t.students.createdToast} (${created.name})`);
      setShowCreate(false);
      resetForm();
      setPage(0);
      await loadStudents(0);
    } catch (err) {
      setCreateError(err);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e2e6eb] pb-5 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/tutor"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#5a6573] hover:text-[#0b0f14]"
          >
            <ArrowLeft className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`} />
            {t.common.backToDashboard}
          </Link>
          <div className="mt-2 flex items-center gap-2">
            <Users className="h-5 w-5 text-[#1b4a80]" />
            <h1 className="text-2xl font-semibold tracking-tight text-[#0b0f14]">
              {t.students.title}
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#5a6573]">{t.students.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadStudents(page)}
            disabled={loading || !hasCredential}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            {t.common.refresh}
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            disabled={!hasCredential}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66] disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {t.students.addStudent}
          </button>
        </div>
      </div>

      {hydrated && !hasCredential && (
        <div className="mt-6 rounded-xl border border-[#c5d7ec] bg-[#eef4fb] p-5">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#1b4a80]">
                {t.tutor.authRequiredTitle}
              </h2>
              <p className="mt-1 text-xs text-[#1b4a80]/80">
                {t.students.authRequiredDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={openModal}
              className="rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
            >
              {t.tutor.configureAuth}
            </button>
          </div>
        </div>
      )}

      {error !== null && (
        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          className="mt-6"
        />
      )}

      {/* Create Student Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f14]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creating) {
              setShowCreate(false);
            }
          }}
        >
          <div className="w-full max-w-md rounded-xl border border-[#e2e6eb] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e2e6eb] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#0b0f14]">
                  {t.students.createTitle}
                </h2>
                <p className="text-xs text-[#5a6573]">
                  {t.students.createDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md p-1 text-[#5a6573] hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 px-6 py-5">
              {createError !== null && (
                <ErrorBanner
                  error={createError}
                  onDismiss={() => setCreateError(null)}
                />
              )}

              <div>
                <label
                  htmlFor="student-name"
                  className="mb-1 block text-xs font-medium text-[#0b0f14]"
                >
                  {t.auth.fullName} <span className="text-[#b42318]">*</span>
                </label>
                <input
                  id="student-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sara Ahmed"
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="student-username"
                  className="mb-1 block text-xs font-medium text-[#0b0f14]"
                >
                  {t.auth.username} <span className="text-[#b42318]">*</span>
                </label>
                <input
                  id="student-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={100}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="sara_2026"
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-xs text-[#0b0f14] placeholder:font-sans placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="student-email"
                  className="mb-1 block text-xs font-medium text-[#0b0f14]"
                >
                  {t.auth.email} <span className="text-[#b42318]">*</span>
                </label>
                <input
                  id="student-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sara@school.edu"
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="student-password"
                    className="text-xs font-medium text-[#0b0f14]"
                  >
                    {t.auth.password} <span className="text-[#b42318]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setPassword(generateFriendlyPassword())}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1b4a80] hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    {t.students.generatePassword}
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="student-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 pe-10 font-mono text-xs text-[#0b0f14] placeholder:font-sans placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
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

              <div>
                <label
                  htmlFor="student-dob"
                  className="mb-1 block text-xs font-medium text-[#0b0f14]"
                >
                  {t.auth.birthday}{" "}
                  <span className="font-normal text-[#5a6573]">
                    ({t.common.optional})
                  </span>
                </label>
                <input
                  id="student-dob"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e6eb] pt-4">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => {
                    setShowCreate(false);
                    resetForm();
                  }}
                  className="rounded-lg border border-[#e2e6eb] bg-white px-4 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66] disabled:opacity-60"
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  {creating ? t.common.saving : t.students.addStudent}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Students Table */}
      <div className="mt-6">
        {loading && !pageData ? (
          <div className="flex items-center justify-center rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] py-16 text-sm text-[#5a6573]">
            <Loader2 className="me-2 h-4 w-4 animate-spin text-[#1b4a80]" />
            {t.students.loading}
          </div>
        ) : pageData && pageData.content.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c8d0da] bg-[#f7f8fa] py-16 text-center">
            <Users className="mx-auto h-8 w-8 text-[#8a94a2]" />
            <h3 className="mt-3 text-sm font-semibold text-[#0b0f14]">
              {t.students.emptyTitle}
            </h3>
            <p className="mt-1 text-xs text-[#5a6573]">
              {t.students.emptyDesc}
            </p>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {t.students.addStudent}
            </button>
          </div>
        ) : pageData ? (
          <>
            <div className="overflow-x-auto rounded-xl border border-[#e2e6eb] bg-white">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-[#e2e6eb] bg-[#f7f8fa] text-xs font-medium uppercase tracking-wider text-[#5a6573]">
                  <tr>
                    <th className="px-4 py-3 text-start">
                      {t.students.nameCol}
                    </th>
                    <th className="px-4 py-3 text-start">
                      {t.students.usernameCol}
                    </th>
                    <th className="px-4 py-3 text-start">
                      {t.students.emailCol}
                    </th>
                    <th className="px-4 py-3 text-start">
                      {t.students.dobCol}
                    </th>
                    <th className="px-4 py-3 text-end">
                      {t.students.createdCol}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6eb]">
                  {pageData.content.map((student) => (
                    <tr
                      key={student.id}
                      className="transition-colors hover:bg-[#f7f8fa]/60"
                    >
                      <td className="px-4 py-3 font-medium text-[#0b0f14]">
                        {student.name}
                      </td>
                      <td
                        dir="ltr"
                        className="px-4 py-3 text-start font-mono text-xs text-[#0b0f14]"
                      >
                        {student.username}
                      </td>
                      <td
                        dir="ltr"
                        className="px-4 py-3 text-start text-xs text-[#5a6573]"
                      >
                        {student.email}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5a6573]">
                        {student.dob ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-end text-xs text-[#5a6573]">
                        {formatDateTime(student.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-[#5a6573]">
              <span>
                {t.tutor.pageOf} {pageData.page + 1} /{" "}
                {Math.max(1, pageData.totalPages)} · {pageData.totalElements}{" "}
                {t.students.studentsCount}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pageData.first || loading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-40"
                >
                  <ChevronLeft
                    className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`}
                  />
                  {t.common.prev}
                </button>
                <button
                  type="button"
                  disabled={pageData.last || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-40"
                >
                  {t.common.next}
                  <ChevronRight
                    className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`}
                  />
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
