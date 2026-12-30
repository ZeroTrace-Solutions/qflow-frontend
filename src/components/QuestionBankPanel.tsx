"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { examsApi, questionsApi } from "@/lib/api";
import { isRenderableImageUrl } from "@/lib/format";
import type {
  CreateOptionRequest,
  ExamQuestionResponse,
  QuestionResponse,
  QuestionType,
} from "@/lib/types";
import { useToast } from "./ToastContext";
import { ErrorBanner } from "./ErrorBanner";
import { ImageUploader } from "./ImageUploader";

interface QuestionBankPanelProps {
  examId: string;
  attached: ExamQuestionResponse[];
  bank: QuestionResponse[];
  onAttachedChange: (next: ExamQuestionResponse[]) => void;
  onBankChange: (next: QuestionResponse[]) => void;
}

export function QuestionBankPanel({
  examId,
  attached,
  bank,
  onAttachedChange,
  onBankChange,
}: QuestionBankPanelProps) {
  const { success, error: toastError } = useToast();

  // Reorder / save state
  const [orderDirty, setOrderDirty] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [panelError, setPanelError] = useState<unknown>(null);

  // Create question state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [qType, setQType] = useState<QuestionType>("Choices");
  const [qBody, setQBody] = useState("");
  const [qPoints, setQPoints] = useState("1");
  const [qImageId, setQImageId] = useState<string | null>(null);
  const [qImageUrl, setQImageUrl] = useState<string | null>(null);
  const [options, setOptions] = useState<CreateOptionRequest[]>([
    { body: "", correct: true },
    { body: "", correct: false },
  ]);
  const [creatingQ, setCreatingQ] = useState(false);
  const [autoAttach, setAutoAttach] = useState(true);

  const attachedIds = new Set(attached.map((aq) => aq.question.id));

  const switchType = (nextType: QuestionType) => {
    setQType(nextType);
    if (nextType === "TrueFalse") {
      setOptions([
        { body: "True", correct: true },
        { body: "False", correct: false },
      ]);
    } else if (nextType === "Choices") {
      setOptions([
        { body: "", correct: true },
        { body: "", correct: false },
      ]);
    }
  };

  const resetQuestionForm = () => {
    setQBody("");
    setQPoints("1");
    setQImageId(null);
    setQImageUrl(null);
    setQType("Choices");
    setOptions([
      { body: "", correct: true },
      { body: "", correct: false },
    ]);
    setAutoAttach(true);
    setPanelError(null);
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setPanelError(null);

    const pts = Number(qPoints);
    if (!qBody.trim()) {
      toastError("Question text is required.");
      return;
    }
    if (!Number.isFinite(pts) || pts < 1) {
      toastError("Points must be at least 1.");
      return;
    }

    let preparedOptions: CreateOptionRequest[] = [];
    if (qType === "Choices") {
      preparedOptions = options
        .map((o) => ({ ...o, body: o.body.trim() }))
        .filter((o) => o.body.length > 0);
      if (preparedOptions.length < 2) {
        toastError("Choices questions require at least 2 options.");
        return;
      }
      if (!preparedOptions.some((o) => o.correct)) {
        toastError("Mark at least 1 option as correct.");
        return;
      }
    } else if (qType === "TrueFalse") {
      if (options.length !== 2) {
        toastError("True/False questions require exactly 2 options.");
        return;
      }
      const correctCount = options.filter((o) => o.correct).length;
      if (correctCount !== 1) {
        toastError("Mark exactly 1 option as correct for True/False.");
        return;
      }
      preparedOptions = [
        { body: "True", correct: options[0].correct },
        { body: "False", correct: options[1].correct },
      ];
    }

    setCreatingQ(true);
    try {
      const created = await questionsApi.create({
        type: qType,
        body: qBody.trim(),
        points: Math.round(pts),
        imageId: qImageId,
        options: preparedOptions,
      });
      onBankChange([created, ...bank]);
      success("Question created.");

      if (autoAttach) {
        const nextList = [
          ...attached.map((aq, idx) => ({
            questionId: aq.question.id,
            position: idx,
          })),
          { questionId: created.id, position: attached.length },
        ];
        const updated = await examsApi.attachQuestions(examId, {
          questions: nextList,
        });
        onAttachedChange(updated);
        setOrderDirty(false);
        success("Question attached to exam.");
      }

      resetQuestionForm();
      setShowCreateForm(false);
    } catch (err) {
      setPanelError(err);
    } finally {
      setCreatingQ(false);
    }
  };

  const handleAttachExisting = async (q: QuestionResponse) => {
    setPanelError(null);
    try {
      const nextPayload = [
        ...attached.map((aq, idx) => ({
          questionId: aq.question.id,
          position: idx,
        })),
        { questionId: q.id, position: attached.length },
      ];
      const updated = await examsApi.attachQuestions(examId, {
        questions: nextPayload,
      });
      onAttachedChange(updated);
      setOrderDirty(false);
      success("Question attached.");
    } catch (err) {
      setPanelError(err);
    }
  };

  const handleDetach = async (questionId: string) => {
    setPanelError(null);
    try {
      await examsApi.detachQuestion(examId, questionId);
      const filtered = attached
        .filter((aq) => aq.question.id !== questionId)
        .map((aq, idx) => ({ ...aq, position: idx }));
      onAttachedChange(filtered);
      setOrderDirty(true);
      success("Question detached from exam.");
    } catch (err) {
      setPanelError(err);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= attached.length) return;
    const copy = [...attached];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onAttachedChange(copy.map((aq, idx) => ({ ...aq, position: idx })));
    setOrderDirty(true);
  };

  const handleSaveOrder = async () => {
    setSavingOrder(true);
    setPanelError(null);
    try {
      const updated = await examsApi.attachQuestions(examId, {
        questions: attached.map((aq, idx) => ({
          questionId: aq.question.id,
          position: idx,
        })),
      });
      onAttachedChange(updated);
      setOrderDirty(false);
      success("Question order saved.");
    } catch (err) {
      setPanelError(err);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDeleteFromBank = async (questionId: string) => {
    setPanelError(null);
    try {
      await questionsApi.remove(questionId);
      onBankChange(bank.filter((q) => q.id !== questionId));
      success("Question deleted from bank.");
    } catch (err) {
      setPanelError(err);
    }
  };

  return (
    <div className="space-y-6">
      {panelError !== null && (
        <ErrorBanner
          error={panelError}
          onDismiss={() => setPanelError(null)}
        />
      )}

      {/* Attached Questions */}
      <section className="rounded-xl border border-[#e2e6eb] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e6eb] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0b0f14]">
              Exam Questions ({attached.length})
            </h2>
            <p className="text-xs text-[#5a6573]">
              Reorder questions and click Save Order to persist via{" "}
              <code className="font-mono text-[11px]">
                PUT /exams/&#123;id&#125;/questions
              </code>
              .
            </p>
          </div>
          <div className="flex items-center gap-2">
            {orderDirty && (
              <button
                type="button"
                disabled={savingOrder}
                onClick={handleSaveOrder}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#153b66] disabled:opacity-60"
              >
                {savingOrder ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Order
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1c2430]"
            >
              {showCreateForm ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  Close Form
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  New Question
                </>
              )}
            </button>
          </div>
        </div>

        {/* Create Question Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateQuestion}
            className="mt-4 space-y-4 rounded-lg border border-[#c5d7ec] bg-[#eef4fb]/40 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#0b0f14]">
                Create Question
              </h3>
              <div className="inline-flex rounded-lg border border-[#e2e6eb] bg-white p-0.5">
                {(["Choices", "TrueFalse"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => switchType(t)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      qType === t
                        ? "bg-[#1b4a80] text-white"
                        : "text-[#5a6573] hover:text-[#0b0f14]"
                    }`}
                  >
                    {t === "TrueFalse" ? "True / False" : "Multiple Choice"}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-[#0b0f14]">
                  Question Body <span className="text-[#b42318]">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={qBody}
                  onChange={(e) => setQBody(e.target.value)}
                  placeholder="Enter your question prompt..."
                  className="w-full rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0b0f14]">
                  Points
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={qPoints}
                  onChange={(e) => setQPoints(e.target.value)}
                  className="w-full rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-sm text-[#0b0f14] focus:border-[#1b4a80] focus:outline-none"
                />
              </div>
            </div>

            <ImageUploader
              label="Question Image (optional)"
              imageId={qImageId}
              imageUrl={qImageUrl}
              onUploaded={(img) => {
                setQImageId(img.id);
                setQImageUrl(img.imageUrl);
              }}
              onCleared={() => {
                setQImageId(null);
                setQImageUrl(null);
              }}
            />

            {/* Options */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#0b0f14]">
                  Options{" "}
                  <span className="font-normal text-[#5a6573]">
                    {qType === "TrueFalse"
                      ? "(select exactly 1 correct answer)"
                      : "(at least 2 options, mark ≥ 1 correct)"}
                  </span>
                </label>
                {qType === "Choices" && (
                  <button
                    type="button"
                    onClick={() =>
                      setOptions((prev) => [
                        ...prev,
                        { body: "", correct: false },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1b4a80] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Option
                  </button>
                )}
              </div>

              {qType === "TrueFalse" ? (
                <div className="grid grid-cols-2 gap-2">
                  {options.map((opt, idx) => (
                    <button
                      key={opt.body}
                      type="button"
                      onClick={() =>
                        setOptions([
                          { body: "True", correct: idx === 0 },
                          { body: "False", correct: idx === 1 },
                        ])
                      }
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        opt.correct
                          ? "border-[#067647] bg-[#ecfdf3] text-[#067647]"
                          : "border-[#e2e6eb] bg-white text-[#5a6573] hover:border-[#c8d0da]"
                      }`}
                    >
                      <span>{opt.body}</span>
                      {opt.correct && <Check className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setOptions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, correct: !item.correct }
                                : item
                            )
                          )
                        }
                        title={
                          opt.correct ? "Marked correct" : "Mark as correct"
                        }
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          opt.correct
                            ? "border-[#067647] bg-[#ecfdf3] text-[#067647]"
                            : "border-[#e2e6eb] bg-white text-[#8a94a2] hover:border-[#c8d0da]"
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <input
                        type="text"
                        value={opt.body}
                        onChange={(e) =>
                          setOptions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, body: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 rounded-lg border border-[#e2e6eb] bg-white px-3 py-2 text-sm text-[#0b0f14] placeholder:text-[#8a94a2] focus:border-[#1b4a80] focus:outline-none"
                      />
                      {options.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setOptions((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded-lg p-2 text-[#5a6573] hover:bg-[#fef3f2] hover:text-[#b42318]"
                          aria-label="Remove option"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#c5d7ec]/70 pt-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#0b0f14]">
                <input
                  type="checkbox"
                  checked={autoAttach}
                  onChange={(e) => setAutoAttach(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#1b4a80]"
                />
                Automatically attach to this exam
              </label>
              <button
                type="submit"
                disabled={creatingQ}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4a80] px-4 py-2 text-xs font-medium text-white hover:bg-[#153b66] disabled:opacity-60"
              >
                {creatingQ && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                {creatingQ ? "Saving..." : "Save Question"}
              </button>
            </div>
          </form>
        )}

        {/* Attached list */}
        <div className="mt-4 space-y-2.5">
          {attached.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#c8d0da] bg-[#f7f8fa] py-10 text-center text-xs text-[#5a6573]">
              No questions attached yet. Create one above or attach from the
              Question Bank below.
            </div>
          ) : (
            attached.map((item, idx) => (
              <div
                key={item.question.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-[#e2e6eb] bg-[#f7f8fa]/50 p-4 sm:flex-row sm:items-start"
              >
                <div className="flex min-w-0 flex-1 gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#e2e6eb] bg-white font-mono text-xs font-semibold text-[#0b0f14]">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-[#e2e6eb] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#5a6573]">
                        {item.question.type}
                      </span>
                      <span className="rounded border border-[#c5d7ec] bg-[#eef4fb] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#1b4a80]">
                        {item.question.points} pt
                        {item.question.points !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#0b0f14]">
                      {item.question.body}
                    </p>
                    {isRenderableImageUrl(item.question.imageUrl) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.question.imageUrl!}
                        alt="Question attachment"
                        className="mt-1 max-h-28 rounded-md border border-[#e2e6eb] object-contain"
                      />
                    )}
                    <ul className="mt-1 flex flex-wrap gap-1.5">
                      {item.question.options.map((opt) => (
                        <li
                          key={opt.id}
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs ${
                            opt.correct
                              ? "border border-[#abefc6] bg-[#ecfdf3] font-medium text-[#067647]"
                              : "border border-[#e2e6eb] bg-white text-[#5a6573]"
                          }`}
                        >
                          {opt.correct && <Check className="h-3 w-3" />}
                          {opt.body}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    className="rounded-md border border-[#e2e6eb] bg-white p-1.5 text-[#5a6573] hover:text-[#0b0f14] disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === attached.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    className="rounded-md border border-[#e2e6eb] bg-white p-1.5 text-[#5a6573] hover:text-[#0b0f14] disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDetach(item.question.id)}
                    className="rounded-md border border-[#e2e6eb] bg-white p-1.5 text-[#b42318] hover:bg-[#fef3f2]"
                    aria-label="Detach question"
                    title="Detach from exam"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Reusable Question Bank */}
      <section className="rounded-xl border border-[#e2e6eb] bg-white p-5">
        <div className="border-b border-[#e2e6eb] pb-3">
          <h2 className="text-base font-semibold text-[#0b0f14]">
            Question Bank ({bank.length})
          </h2>
          <p className="text-xs text-[#5a6573]">
            Attach existing questions to this exam or manage your reusable pool.
          </p>
        </div>

        {bank.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#5a6573]">
            No questions in your bank yet.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#e2e6eb]">
            {bank.map((q) => {
              const isAttached = attachedIds.has(q.id);
              return (
                <div
                  key={q.id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-[#e2e6eb] bg-[#f7f8fa] px-1.5 py-0.5 text-[10px] font-medium text-[#5a6573]">
                        {q.type}
                      </span>
                      <span className="font-mono text-[10px] text-[#5a6573]">
                        {q.points} pt{q.points !== 1 ? "s" : ""} ·{" "}
                        {q.options.length} opts
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-[#0b0f14]">
                      {q.body}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {isAttached ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#abefc6] bg-[#ecfdf3] px-2.5 py-1 text-xs font-medium text-[#067647]">
                        <Check className="h-3 w-3" />
                        Attached
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAttachExisting(q)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#c5d7ec] bg-[#eef4fb] px-2.5 py-1 text-xs font-medium text-[#1b4a80] hover:bg-[#e1ecf8]"
                      >
                        <Plus className="h-3 w-3" />
                        Attach
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteFromBank(q.id)}
                      className="rounded-md p-1.5 text-[#8a94a2] hover:bg-[#fef3f2] hover:text-[#b42318]"
                      title="Delete from bank"
                      aria-label="Delete question from bank"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
