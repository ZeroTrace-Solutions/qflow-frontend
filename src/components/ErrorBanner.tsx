"use client";

import Link from "next/link";
import { AlertCircle, KeyRound, LogIn, ShieldAlert, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "./AuthContext";
import { useLanguage } from "./LanguageContext";

interface ErrorBannerProps {
  error: unknown;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorBanner({
  error,
  onDismiss,
  className = "",
}: ErrorBannerProps) {
  const { openModal } = useAuth();
  const { t } = useLanguage();

  if (!error) return null;

  const isApiError = error instanceof ApiError;
  const status = isApiError ? error.status : null;
  const message = isApiError
    ? error.body.message || error.body.error
    : error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
  const fieldErrors = isApiError ? error.body.fieldErrors : [];

  const statusHints: Record<number, string> = {
    400: t.errors[400],
    401: t.errors[401],
    403: t.errors[403],
    404: t.errors[404],
    409: t.errors[409],
  };
  const hint = status ? statusHints[status] : null;

  return (
    <div
      role="alert"
      className={`rounded-lg border border-[#fecdca] bg-[#fef3f2] p-4 text-sm text-[#b42318] ${className}`}
    >
      <div className="flex items-start gap-3">
        {status === 401 || status === 403 ? (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {status !== null && status > 0 && (
              <span className="inline-flex items-center rounded border border-[#fecdca] bg-white px-1.5 py-0.5 font-mono text-xs font-semibold text-[#b42318]">
                {status}
              </span>
            )}
            <p className="font-medium leading-snug">{message}</p>
          </div>
          {hint && <p className="mt-1 text-xs text-[#912018]/80">{hint}</p>}

          {fieldErrors.length > 0 && (
            <ul className="mt-2.5 space-y-1 border-t border-[#fecdca] pt-2 text-xs">
              {fieldErrors.map((fe, idx) => (
                <li key={`${fe.field}-${idx}`} className="flex gap-1.5">
                  <span className="font-mono font-semibold">{fe.field}:</span>
                  <span>{fe.message}</span>
                </li>
              ))}
            </ul>
          )}

          {status === 401 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#b42318] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#912018]"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t.errors.signInBtn}
              </Link>
              <button
                type="button"
                onClick={openModal}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#b42318]/30 bg-white px-2.5 py-1.5 text-xs font-medium text-[#b42318] transition-colors hover:bg-[#fee4e2]"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {t.errors.pasteTokenBtn}
              </button>
            </div>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 opacity-70 transition-opacity hover:opacity-100"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
