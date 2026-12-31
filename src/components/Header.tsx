"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  KeyRound,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  Settings2,
  Users,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { useLanguage } from "./LanguageContext";
import { useToast } from "./ToastContext";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { auth, hydrated, hasCredential, openModal, logout } = useAuth();
  const { t, toggleLocale } = useLanguage();
  const { success } = useToast();

  const isTutor =
    pathname.startsWith("/tutor") &&
    !pathname.startsWith("/tutor/api-keys") &&
    !pathname.startsWith("/tutor/students");
  const isStudents = pathname.startsWith("/tutor/students");
  const isApiKeys = pathname.startsWith("/tutor/api-keys");
  const isAuthPage = pathname.startsWith("/auth");

  const user = hydrated ? auth.user : null;
  const roleLabel = user?.roles.includes("ROLE_STUDENT")
    ? t.nav.studentRole
    : user?.roles.some((r) => r === "ROLE_TUTOR" || r === "ROLE_TEACHER")
    ? t.nav.tutorRole
    : null;

  const handleSignOut = () => {
    logout();
    success(t.nav.signedOutToast);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#e2e6eb] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-[#0b0f14] transition-opacity hover:opacity-80"
          >
            <span className="text-lg font-semibold tracking-tight">
              {t.common.brand}
            </span>
            <span className="hidden rounded border border-[#e2e6eb] bg-[#f7f8fa] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#5a6573] sm:inline-block">
              {t.common.beta}
            </span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <Link
              href="/tutor"
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                isTutor
                  ? "bg-[#eef4fb] text-[#1b4a80]"
                  : "text-[#5a6573] hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              {t.nav.exams}
            </Link>
            <Link
              href="/tutor/students"
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                isStudents
                  ? "bg-[#eef4fb] text-[#1b4a80]"
                  : "text-[#5a6573] hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {t.nav.students}
            </Link>
            <Link
              href="/tutor/api-keys"
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                isApiKeys
                  ? "bg-[#eef4fb] text-[#1b4a80]"
                  : "text-[#5a6573] hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {t.nav.apiKeys}
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#f7f8fa]"
            aria-label="Switch language"
          >
            <Languages className="h-3.5 w-3.5 text-[#1b4a80]" />
            <span>{t.common.switchLang}</span>
          </button>

          {hydrated && user ? (
            <>
              <div className="hidden items-center gap-2 rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-2.5 py-1.5 text-xs md:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-[#067647]" />
                <span className="max-w-[140px] truncate font-medium text-[#0b0f14]">
                  {user.name}
                </span>
                {roleLabel && (
                  <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#5a6573]">
                    {roleLabel}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={openModal}
                title="Auth & API Key settings"
                className="inline-flex items-center justify-center rounded-lg border border-[#e2e6eb] bg-white p-1.5 text-[#5a6573] transition-colors hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
                aria-label="Auth settings"
              >
                <Settings2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e6eb] bg-white px-3 py-1.5 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#fef3f2] hover:text-[#b42318]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.nav.signOut}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={openModal}
                title="Paste JWT or X-API-Key manually"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  hydrated && hasCredential
                    ? "border-[#c5d7ec] bg-[#eef4fb] text-[#1b4a80] hover:bg-[#e1ecf8]"
                    : "border-[#e2e6eb] bg-white text-[#5a6573] hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {hydrated && hasCredential
                    ? auth.mode === "apiKey"
                      ? t.nav.apiKeyActive
                      : t.nav.tokenActive
                    : t.nav.apiKey}
                </span>
              </button>
              {!isAuthPage && (
                <Link
                  href="/auth"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#153b66]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t.nav.signIn}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
