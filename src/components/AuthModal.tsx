"use client";

import { useState } from "react";
import { KeyRound, ShieldCheck, Trash2, User, X } from "lucide-react";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";
import { API_BASE } from "@/lib/api";
import { isValidUuid } from "@/lib/format";
import type { AuthConfig, AuthMode } from "@/lib/types";

export function AuthModal() {
  const { auth, isModalOpen, closeModal, updateAuth, clearAuth } = useAuth();
  if (!isModalOpen) return null;

  return (
    <AuthModalForm
      key={`${auth.mode}-${auth.token}-${auth.apiKey}-${auth.studentId}`}
      initialAuth={auth}
      closeModal={closeModal}
      updateAuth={updateAuth}
      clearAuth={clearAuth}
    />
  );
}

function AuthModalForm({
  initialAuth,
  closeModal,
  updateAuth,
  clearAuth,
}: {
  initialAuth: AuthConfig;
  closeModal: () => void;
  updateAuth: (next: Partial<AuthConfig>) => void;
  clearAuth: () => void;
}) {
  const { success, error } = useToast();

  const [mode, setMode] = useState<AuthMode>(initialAuth.mode);
  const [token, setToken] = useState(initialAuth.token);
  const [apiKey, setApiKey] = useState(initialAuth.apiKey);
  const [studentId, setStudentId] = useState(initialAuth.studentId);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedStudentId = studentId.trim();
    if (trimmedStudentId && !isValidUuid(trimmedStudentId)) {
      error("Student ID must be a valid UUID.");
      return;
    }

    let resolvedMode: AuthMode = mode;
    if (mode === "jwt" && !token.trim()) resolvedMode = "none";
    if (mode === "apiKey" && !apiKey.trim()) resolvedMode = "none";

    updateAuth({
      mode: resolvedMode,
      token: token.trim(),
      apiKey: apiKey.trim(),
      studentId: trimmedStudentId,
    });
    success("Auth settings saved to local storage.");
    closeModal();
  };

  const handleClear = () => {
    clearAuth();
    setMode("none");
    setToken("");
    setApiKey("");
    setStudentId("");
    success("Cleared stored credentials.");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f14]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[#e2e6eb] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e2e6eb] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eef4fb] text-[#1b4a80]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="text-base font-semibold text-[#0b0f14]"
              >
                Auth & Testing Settings
              </h2>
              <p className="text-xs text-[#5a6573]">
                Temporary local credentials until{" "}
                <code className="font-mono text-[11px]">/api/v1/auth/**</code>{" "}
                is wired
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="rounded-md p-1 text-[#5a6573] transition-colors hover:bg-[#f7f8fa] hover:text-[#0b0f14]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5 px-6 py-5">
          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-[#5a6573]">
              Active Authentication Method
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "jwt", label: "Bearer JWT" },
                  { id: "apiKey", label: "X-API-Key" },
                  { id: "none", label: "None" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    mode === opt.id
                      ? "border-[#1b4a80] bg-[#eef4fb] text-[#1b4a80]"
                      : "border-[#e2e6eb] bg-white text-[#5a6573] hover:border-[#c8d0da] hover:text-[#0b0f14]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {mode === "jwt" && (
            <div>
              <label
                htmlFor="auth-jwt-input"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#0b0f14]"
              >
                <ShieldCheck className="h-4 w-4 text-[#1b4a80]" />
                JWT Bearer Token
              </label>
              <textarea
                id="auth-jwt-input"
                rows={3}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-xs text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#5a6573]">
                Sent as{" "}
                <code className="rounded bg-[#f7f8fa] px-1 font-mono text-[11px]">
                  Authorization: Bearer &lt;token&gt;
                </code>
              </p>
            </div>
          )}

          {mode === "apiKey" && (
            <div>
              <label
                htmlFor="auth-apikey-input"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#0b0f14]"
              >
                <KeyRound className="h-4 w-4 text-[#1b4a80]" />
                API Key
              </label>
              <input
                id="auth-apikey-input"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="qf_..."
                className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-xs text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#5a6573]">
                Sent as{" "}
                <code className="rounded bg-[#f7f8fa] px-1 font-mono text-[11px]">
                  X-API-Key: qf_...
                </code>
              </p>
            </div>
          )}

          <div className="border-t border-[#e2e6eb] pt-4">
            <label
              htmlFor="auth-student-id"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#0b0f14]"
            >
              <User className="h-4 w-4 text-[#1b4a80]" />
              Temporary Student ID (UUID)
            </label>
            <input
              id="auth-student-id"
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="f10e8b22-3344-4d55-9a66-7b88c99d0011"
              className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 font-mono text-xs text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
            />
            <p className="mt-1 text-xs text-[#5a6573]">
              Used for starting, saving, and submitting attempts on{" "}
              <code className="font-mono text-[11px]">/exam/[shareCode]</code>.
            </p>
          </div>

          <div className="rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#5a6573]">
            API Base URL:{" "}
            <code className="font-mono text-[#0b0f14]">{API_BASE}</code>
          </div>

          <div className="flex items-center justify-between border-t border-[#e2e6eb] pt-4">
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#b42318] transition-colors hover:bg-[#fef3f2]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-[#e2e6eb] bg-white px-4 py-2 text-xs font-medium text-[#0b0f14] transition-colors hover:bg-[#f7f8fa]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#153b66]"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
