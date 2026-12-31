"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { authApi } from "@/lib/api";
import type { AccountRole } from "@/lib/types";
import { useAuth } from "@/components/AuthContext";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type Tab = "login" | "register";

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const initialTab: Tab =
    searchParams.get("mode") === "register" ? "register" : "login";
  const initialRole: AccountRole =
    searchParams.get("role") === "tutor" ? "TUTOR" : "STUDENT";

  const { setSession } = useAuth();
  const { t, isRtl } = useLanguage();
  const { success, error: toastError } = useToast();

  const [tab, setTab] = useState<Tab>(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register state — always default to STUDENT so kids never pick TUTOR by mistake
  const [role, setRole] = useState<AccountRole>(initialRole);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [dob, setDob] = useState("");
  const [confirmTutorOpen, setConfirmTutorOpen] = useState(false);

  const redirectAfterAuth = (roles: string[]) => {
    if (nextUrl && nextUrl.startsWith("/")) {
      router.push(nextUrl);
      return;
    }
    if (roles.includes("ROLE_STUDENT")) {
      router.push("/");
    } else {
      router.push("/tutor");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const identifier = loginIdentifier.trim();
    if (!identifier || !loginPassword) {
      toastError(t.auth.emailOrUsername + " / " + t.auth.password);
      return;
    }

    setSubmitting(true);
    try {
      const payload = identifier.includes("@")
        ? { email: identifier, password: loginPassword }
        : { username: identifier, password: loginPassword };
      const res = await authApi.login(payload);
      setSession(res);
      success(t.auth.welcomeBackToast);
      redirectAfterAuth(res.user.roles);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const submitRegistration = async (selectedRole: AccountRole) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.register({
        username: username.trim(),
        email: regEmail.trim(),
        password: regPassword,
        name: name.trim(),
        dob: dob.trim() || undefined,
        role: selectedRole,
      });
      setSession(res);
      setConfirmTutorOpen(false);
      success(
        selectedRole === "STUDENT"
          ? t.auth.welcomeStudentToast
          : t.auth.welcomeTeacherToast
      );
      redirectAfterAuth(res.user.roles);
    } catch (err) {
      setConfirmTutorOpen(false);
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (username.trim().length < 3 || username.trim().length > 100) {
      toastError(t.auth.usernameTutorHint);
      return;
    }
    if (regPassword.length < 8) {
      toastError(t.auth.password + " " + t.auth.passwordMinHint);
      return;
    }

    if (role === "TUTOR") {
      setConfirmTutorOpen(true);
      return;
    }

    await submitRegistration("STUDENT");
  };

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
          <h1 className="text-2xl font-semibold tracking-tight text-[#0b0f14]">
            {tab === "login"
              ? t.auth.welcomeBack
              : role === "STUDENT"
              ? t.auth.createStudentTitle
              : t.auth.createTeacherTitle}
          </h1>
          <p className="mt-1 text-xs text-[#5a6573]">
            {tab === "login"
              ? t.auth.loginSubtitle
              : role === "STUDENT"
              ? t.auth.studentSubtitle
              : t.auth.teacherSubtitle}
          </p>
        </div>

        {/* Tab switcher */}
        <div className="mt-6 grid grid-cols-2 rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] p-1">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              tab === "login"
                ? "bg-white text-[#0b0f14] shadow-sm"
                : "text-[#5a6573] hover:text-[#0b0f14]"
            }`}
          >
            {t.auth.signInTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              tab === "register"
                ? "bg-white text-[#0b0f14] shadow-sm"
                : "text-[#5a6573] hover:text-[#0b0f14]"
            }`}
          >
            {t.auth.signUpTab}
          </button>
        </div>

        {error !== null && (
          <ErrorBanner
            error={error}
            onDismiss={() => setError(null)}
            className="mt-4"
          />
        )}

        {tab === "login" ? (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.emailOrUsername}
              </label>
              <input
                id="login-identifier"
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
                htmlFor="login-password"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.password}
              </label>
              <div className="relative">
                <input
                  id="login-password"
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
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1b4a80] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#153b66] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? t.auth.signingIn : t.auth.signInBtn}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            {/* Student-first role banner */}
            {role === "STUDENT" ? (
              <div className="flex items-start gap-3 rounded-xl border border-[#c5d7ec] bg-[#eef4fb] p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1b4a80] text-white">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-semibold text-[#0b0f14]">
                      {t.auth.studentCardTitle}
                    </p>
                    <CheckCircle2 className="h-4 w-4 text-[#1b4a80]" />
                  </div>
                  <p className="mt-0.5 text-xs text-[#5a6573]">
                    {t.auth.studentCardDesc}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#fedf89] bg-[#fffaeb] p-3.5">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#b54708]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0b0f14]">
                      {t.auth.tutorWarnTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5a6573]">
                      {t.auth.tutorWarnDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRole("STUDENT")}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#1b4a80] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#153b66]"
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      {t.auth.switchBackStudent}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="reg-name"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.fullName}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  role === "STUDENT" ? "Sara Ahmed" : "Ada Lovelace"
                }
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-username"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.username}
              </label>
              <input
                id="reg-username"
                type="text"
                required
                minLength={3}
                maxLength={100}
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={role === "STUDENT" ? "sara_2026" : "prof_ada"}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-xs text-[#0b0f14] placeholder:font-sans placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#5a6573]">
                {role === "STUDENT"
                  ? t.auth.usernameStudentHint
                  : t.auth.usernameTutorHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.email}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder={
                  role === "STUDENT"
                    ? t.auth.studentEmailPlaceholder
                    : t.auth.tutorEmailPlaceholder
                }
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.password}{" "}
                <span className="font-normal text-[#5a6573]">
                  {t.auth.passwordMinHint}
                </span>
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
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

            <div>
              <label
                htmlFor="reg-dob"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                {t.auth.birthday}{" "}
                <span className="font-normal text-[#5a6573]">
                  ({t.common.optional})
                </span>
              </label>
              <input
                id="reg-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition-colors disabled:opacity-60 ${
                role === "STUDENT"
                  ? "bg-[#1b4a80] hover:bg-[#153b66]"
                  : "bg-[#0b0f14] hover:bg-[#1c2430]"
              }`}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting
                ? t.auth.creatingAccount
                : role === "STUDENT"
                ? t.auth.createStudentBtn
                : t.auth.createTeacherBtn}
            </button>

            {role === "STUDENT" && (
              <div className="border-t border-[#e2e6eb] pt-4 text-center">
                <button
                  type="button"
                  onClick={() => setRole("TUTOR")}
                  className="text-xs text-[#5a6573] transition-colors hover:text-[#0b0f14] hover:underline"
                >
                  {t.auth.switchToTutorLink}
                </button>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Friendly double-check before creating a Tutor account */}
      <ConfirmDialog
        open={confirmTutorOpen}
        title={t.auth.confirmTutorTitle}
        description={t.auth.confirmTutorDesc}
        confirmLabel={t.auth.confirmTutorYes}
        cancelLabel={t.auth.confirmTutorNo}
        loading={submitting}
        onConfirm={() => void submitRegistration("TUTOR")}
        onCancel={() => {
          setConfirmTutorOpen(false);
          setRole("STUDENT");
        }}
      />
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-md items-center justify-center px-4 py-24 text-sm text-[#5a6573]">
          <Loader2 className="h-4 w-4 animate-spin text-[#1b4a80]" />
        </div>
      }
    >
      <AuthPageContent />
    </Suspense>
  );
}
