"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  KeyRound,
  LayoutDashboard,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

export default function LandingPage() {
  const router = useRouter();
  const { t, isRtl } = useLanguage();
  const [shareCode, setShareCode] = useState("");
  const [codeError, setCodeError] = useState("");

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = shareCode.trim().toUpperCase();
    if (!cleaned) {
      setCodeError(t.landing.shareCodeRequired);
      return;
    }
    setCodeError("");
    router.push(`/exam/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <section className="mx-auto max-w-2xl text-center">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-1 text-xs font-medium text-[#5a6573]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1b4a80]" />
          {t.landing.badge}
        </div>

        <h1 className="text-5xl font-semibold tracking-tight text-[#0b0f14] sm:text-6xl">
          {t.common.brand}
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-[#5a6573] sm:text-lg">
          {t.landing.subtitle}
        </p>

        {/* Two Primary Actions */}
        <div className="mt-10 grid gap-4 text-start sm:grid-cols-2">
          {/* Join Exam Card */}
          <form
            onSubmit={handleJoin}
            className="flex flex-col justify-between rounded-xl border border-[#e2e6eb] bg-white p-5 transition-colors hover:border-[#c8d0da]"
          >
            <div>
              <h2 className="text-sm font-semibold text-[#0b0f14]">
                {t.landing.joinTitle}
              </h2>
              <p className="mt-1 text-xs text-[#5a6573]">{t.landing.joinDesc}</p>
              <div className="mt-4">
                <input
                  type="text"
                  dir="ltr"
                  value={shareCode}
                  onChange={(e) => {
                    setShareCode(e.target.value.toUpperCase());
                    if (codeError) setCodeError("");
                  }}
                  placeholder={t.landing.shareCodePlaceholder}
                  aria-label={t.landing.joinTitle}
                  className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-sm uppercase tracking-wider text-[#0b0f14] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
                />
                {codeError && (
                  <p className="mt-1.5 text-xs text-[#b42318]">{codeError}</p>
                )}
              </div>
            </div>
            <div>
              <button
                type="submit"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1b4a80] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#153b66]"
              >
                <span>{t.landing.joinBtn}</span>
                <ArrowRight
                  className={`h-4 w-4 ${isRtl ? "rotate-180" : ""}`}
                />
              </button>
              <p className="mt-2.5 text-center text-[11px] text-[#5a6573]">
                {t.landing.newStudentPrefix}{" "}
                <Link
                  href="/auth?mode=register&role=student"
                  className="font-medium text-[#1b4a80] hover:underline"
                >
                  {t.landing.createStudentLink}
                </Link>
              </p>
            </div>
          </form>

          {/* Tutor Dashboard Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] p-5 transition-colors hover:border-[#c8d0da]">
            <div>
              <h2 className="text-sm font-semibold text-[#0b0f14]">
                {t.landing.tutorTitle}
              </h2>
              <p className="mt-1 text-xs text-[#5a6573]">
                {t.landing.tutorDesc}
              </p>
              <div className="mt-4 space-y-2 text-xs text-[#5a6573]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#1b4a80]" />
                  <span>{t.landing.tutorPoint1}</span>
                </div>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#1b4a80]" />
                  <span>{t.landing.tutorPoint2}</span>
                </div>
              </div>
            </div>
            <Link
              href="/tutor"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0b0f14] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1c2430]"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>{t.landing.openDashboard}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Subtle Feature Strip */}
      <section className="mx-auto mt-20 grid max-w-4xl gap-6 border-t border-[#e2e6eb] pt-10 text-start sm:grid-cols-3">
        <div className="space-y-1.5">
          <Clock className="h-4 w-4 text-[#1b4a80]" />
          <h3 className="text-sm font-medium text-[#0b0f14]">
            {t.landing.feat1Title}
          </h3>
          <p className="text-xs leading-relaxed text-[#5a6573]">
            {t.landing.feat1Desc}
          </p>
        </div>
        <div className="space-y-1.5">
          <ShieldCheck className="h-4 w-4 text-[#1b4a80]" />
          <h3 className="text-sm font-medium text-[#0b0f14]">
            {t.landing.feat2Title}
          </h3>
          <p className="text-xs leading-relaxed text-[#5a6573]">
            {t.landing.feat2Desc}
          </p>
        </div>
        <div className="space-y-1.5">
          <Trophy className="h-4 w-4 text-[#1b4a80]" />
          <h3 className="text-sm font-medium text-[#0b0f14]">
            {t.landing.feat3Title}
          </h3>
          <p className="text-xs leading-relaxed text-[#5a6573]">
            {t.landing.feat3Desc}
          </p>
        </div>
      </section>
    </div>
  );
}
