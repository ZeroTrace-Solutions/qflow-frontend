"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { apiKeysApi } from "@/lib/api";
import {
  copyToClipboard,
  formatDateTime,
  fromDatetimeLocalValue,
} from "@/lib/format";
import type { ApiKeyResponse, CreatedApiKeyResponse } from "@/lib/types";
import { useAuth } from "@/components/AuthContext";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export default function ApiKeysPage() {
  const { hydrated, hasCredential, openModal } = useAuth();
  const { t, isRtl } = useLanguage();
  const { success, error: toastError } = useToast();

  const [keys, setKeys] = useState<ApiKeyResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // Create form
  const [name, setName] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [creating, setCreating] = useState(false);

  // One-time rawKey modal
  const [createdKey, setCreatedKey] = useState<CreatedApiKeyResponse | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  // Revoke confirm
  const [revokeTarget, setRevokeTarget] = useState<ApiKeyResponse | null>(null);
  const [revoking, setRevoking] = useState(false);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiKeysApi.list();
      setKeys(list);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || !hasCredential) return;
    const id = window.setTimeout(() => {
      void loadKeys();
    }, 0);
    return () => window.clearTimeout(id);
  }, [hydrated, hasCredential, loadKeys]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toastError("API key name is required.");
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const res = await apiKeysApi.create({
        name: name.trim(),
        expiresAt: fromDatetimeLocalValue(expiresAt),
        roles: ["TEACHER"],
      });
      setCreatedKey(res);
      setCopied(false);
      setKeys((prev) => [res.apiKey, ...prev]);
      setName("");
      setExpiresAt("");
      success("API key created. Copy it now — it will not be shown again.");
    } catch (err) {
      setError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleCopyRawKey = async () => {
    if (!createdKey) return;
    const ok = await copyToClipboard(createdKey.rawKey);
    if (ok) {
      setCopied(true);
      success("Raw API key copied to clipboard.");
    } else {
      toastError("Failed to copy key.");
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    setError(null);
    try {
      const updated = await apiKeysApi.revoke(revokeTarget.id);
      setKeys((prev) =>
        prev.map((k) => (k.id === updated.id ? updated : k))
      );
      success(`Revoked "${revokeTarget.name}".`);
      setRevokeTarget(null);
    } catch (err) {
      setError(err);
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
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
            <KeyRound className="h-5 w-5 text-[#1b4a80]" />
            <h1 className="text-2xl font-semibold tracking-tight text-[#0b0f14]">
              {t.apiKeys.title}
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#5a6573]">{t.apiKeys.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={loadKeys}
          disabled={loading || !hasCredential}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-xs font-medium text-[#0b0f14] hover:bg-[#f7f8fa] disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          {t.common.refresh}
        </button>
      </div>

      {hydrated && !hasCredential && (
        <div className="mt-6 rounded-xl border border-[#c5d7ec] bg-[#eef4fb] p-5">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#1b4a80]">
                Authentication Required
              </h2>
              <p className="mt-1 text-xs text-[#1b4a80]/80">
                Set a Bearer JWT or existing X-API-Key to manage API keys.
              </p>
            </div>
            <button
              type="button"
              onClick={openModal}
              className="rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66]"
            >
              Configure Auth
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

      {/* Create Key Form */}
      <form
        onSubmit={handleCreate}
        className="mt-6 rounded-xl border border-[#e2e6eb] bg-white p-5"
      >
        <h2 className="text-sm font-semibold text-[#0b0f14]">
          {t.apiKeys.createTitle}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label
              htmlFor="apikey-name"
              className="mb-1 block text-xs font-medium text-[#5a6573]"
            >
              Key Name <span className="text-[#b42318]">*</span>
            </label>
            <input
              id="apikey-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Question Generator Agent"
              className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label
              htmlFor="apikey-expires"
              className="mb-1 block text-xs font-medium text-[#5a6573]"
            >
              Expires At (optional)
            </label>
            <input
              id="apikey-expires"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#0b0f14] focus:border-[#1b4a80] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={creating || !hasCredential}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66] disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Create
            </button>
          </div>
        </div>
      </form>

      {/* Keys Table */}
      <div className="mt-6">
        {loading && keys.length === 0 ? (
          <div className="flex items-center justify-center rounded-xl border border-[#e2e6eb] bg-[#f7f8fa] py-16 text-sm text-[#5a6573]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1b4a80]" />
            Loading API keys...
          </div>
        ) : keys.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c8d0da] bg-[#f7f8fa] py-14 text-center">
            <KeyRound className="mx-auto h-7 w-7 text-[#8a94a2]" />
            <p className="mt-2 text-sm font-medium text-[#0b0f14]">
              No API keys yet
            </p>
            <p className="mt-1 text-xs text-[#5a6573]">
              Create one above to authenticate external scripts or agents.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e2e6eb] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e2e6eb] bg-[#f7f8fa] text-xs font-medium uppercase tracking-wider text-[#5a6573]">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Prefix</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Used</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e6eb]">
                {keys.map((k) => (
                  <tr key={k.id} className="hover:bg-[#f7f8fa]/60">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#0b0f14]">{k.name}</div>
                      <div className="font-mono text-[10px] text-[#8a94a2]">
                        {k.roles}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#0b0f14]">
                      {k.keyPrefix}••••••••
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          k.active
                            ? "border-[#abefc6] bg-[#ecfdf3] text-[#067647]"
                            : "border-[#fecdca] bg-[#fef3f2] text-[#b42318]"
                        }`}
                      >
                        {k.active ? "Active" : "Revoked"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5a6573]">
                      {formatDateTime(k.lastUsedAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5a6573]">
                      {k.expiresAt ? formatDateTime(k.expiresAt) : "Never"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {k.active ? (
                        <button
                          type="button"
                          onClick={() => setRevokeTarget(k)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#fecdca] bg-white px-2.5 py-1 text-xs font-medium text-[#b42318] hover:bg-[#fef3f2]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Revoke
                        </button>
                      ) : (
                        <span className="text-xs text-[#8a94a2]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* One-time raw key modal */}
      {createdKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f14]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#e2e6eb] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#fffaeb] text-[#b54708]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#0b0f14]">
                    Copy Your API Key Now
                  </h2>
                  <p className="text-xs text-[#5a6573]">
                    This raw key is displayed only once and cannot be retrieved
                    later.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatedKey(null)}
                className="rounded-md p-1 text-[#5a6573] hover:bg-[#f7f8fa]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] p-3">
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-[#5a6573]">
                {createdKey.apiKey.name}
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 break-all font-mono text-xs font-medium text-[#0b0f14]">
                  {createdKey.rawKey}
                </code>
                <button
                  type="button"
                  onClick={handleCopyRawKey}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#1b4a80] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#153b66]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setCreatedKey(null)}
                className="rounded-lg bg-[#0b0f14] px-4 py-2 text-xs font-medium text-white hover:bg-[#1c2430]"
              >
                I have saved this key
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={revokeTarget !== null}
        title="Revoke API key?"
        description={`"${revokeTarget?.name ?? ""}" will immediately stop working for all requests using X-API-Key.`}
        confirmLabel="Revoke Key"
        danger
        loading={revoking}
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
