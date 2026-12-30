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
  const { success, error: toastError } = useToast();

  const [tab, setTab] = useState<Tab>(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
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
    if (!loginEmail.trim() || !loginPassword) {
      toastError("Email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.login({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      setSession(res);
      success(`Welcome back, ${res.user.name}!`);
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
          ? `Welcome to QFlow, ${res.user.name}! You're ready to join an exam.`
          : `Account created! Welcome, ${res.user.name}.`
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
      toastError("Username must be between 3 and 100 characters.");
      return;
    }
    if (regPassword.length < 8) {
      toastError("Password must be at least 8 characters.");
      return;
    }
    if (!name.trim() || !regEmail.trim()) {
      toastError("Full name and email are required.");
      return;
    }

    // Extra friendly safety check before creating a Tutor account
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
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </Link>

      <div className="mt-5 rounded-xl border border-[#e2e6eb] bg-white p-6 sm:p-7">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-[#0b0f14]">
            {tab === "login"
              ? "Welcome back"
              : role === "STUDENT"
              ? "Create your student account"
              : "Create a teacher account"}
          </h1>
          <p className="mt-1 text-xs text-[#5a6573]">
            {tab === "login"
              ? "Sign in to join exams or manage your classes."
              : role === "STUDENT"
              ? "Join exams with a code from your teacher and see your score."
              : "For teachers and tutors who create and publish exams."}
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
            Sign In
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
            Sign Up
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
                htmlFor="login-email"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Password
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
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 pr-10 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#8a94a2] hover:text-[#0b0f14]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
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
              {submitting ? "Signing in..." : "Sign In"}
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
                      Student Account
                    </p>
                    <CheckCircle2 className="h-4 w-4 text-[#1b4a80]" />
                  </div>
                  <p className="mt-0.5 text-xs text-[#5a6573]">
                    Great for taking exams and quizzes shared by your teacher.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#fedf89] bg-[#fffaeb] p-3.5">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#b54708]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0b0f14]">
                      Teacher / Tutor Account
                    </p>
                    <p className="mt-0.5 text-xs text-[#5a6573]">
                      This account is for teachers who create exams. If you are
                      a student taking a test, switch back to Student!
                    </p>
                    <button
                      type="button"
                      onClick={() => setRole("STUDENT")}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#1b4a80] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#153b66]"
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      I&apos;m a student — switch back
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
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  role === "STUDENT" ? "e.g. Sara Ahmed" : "e.g. Ada Lovelace"
                }
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-username"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Username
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
                placeholder={
                  role === "STUDENT" ? "e.g. sara_2026" : "e.g. prof_ada"
                }
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-xs text-[#0b0f14] placeholder:font-sans placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#5a6573]">
                {role === "STUDENT"
                  ? "Pick a simple name without spaces (at least 3 letters)."
                  : "3 to 100 characters, unique across QFlow."}
              </p>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Email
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
                    ? "Your email (ask a parent if needed)"
                    : "teacher@school.edu"
                }
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1 block text-xs font-medium text-[#0b0f14]"
              >
                Password{" "}
                <span className="font-normal text-[#5a6573]">
                  (at least 8 characters)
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
                  placeholder="Create a strong password"
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 pr-10 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#8a94a2] hover:text-[#0b0f14]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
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
                Birthday{" "}
                <span className="font-normal text-[#5a6573]">(optional)</span>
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
                ? "Creating account..."
                : role === "STUDENT"
                ? "Create Student Account"
                : "Create Teacher Account"}
            </button>

            {/* Subtle teacher toggle tucked cleanly below the submit button */}
            {role === "STUDENT" && (
              <div className="border-t border-[#e2e6eb] pt-4 text-center">
                <button
                  type="button"
                  onClick={() => setRole("TUTOR")}
                  className="text-xs text-[#5a6573] transition-colors hover:text-[#0b0f14] hover:underline"
                >
                  Are you a teacher or tutor? Switch to a Teacher account
                </button>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Friendly double-check before creating a Tutor account */}
      <ConfirmDialog
        open={confirmTutorOpen}
        title="Wait — are you a teacher?"
        description="Teacher accounts are only for making and grading exams. If you are a student trying to take a quiz or exam, choose Student instead!"
        confirmLabel="Yes, I'm a Teacher"
        cancelLabel="Go back"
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
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
          Loading...
        </div>
      }
    >
      <AuthPageContent />
    </Suspense>
  );
}
