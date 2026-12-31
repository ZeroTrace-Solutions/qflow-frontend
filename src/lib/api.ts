import type {
  AnswerResponse,
  ApiKeyResponse,
  AttachQuestionsRequest,
  AttemptResponse,
  AuthConfig,
  AuthResponse,
  AuthUserResponse,
  CreateApiKeyRequest,
  CreatedApiKeyResponse,
  CreateExamRequest,
  CreateQuestionRequest,
  CreateStudentRequest,
  ErrorResponse,
  ExamQuestionResponse,
  ExamResponse,
  ImageResponse,
  LeaderBoardEntryResponse,
  LoginRequest,
  PageResponse,
  QuestionResponse,
  RegisterRequest,
  SaveAnswerRequest,
  StudentResponse,
  UpdateExamRequest,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";

export const AUTH_STORAGE_KEY = "qflow_auth_config";

export class ApiError extends Error {
  public readonly status: number;

  constructor(public readonly body: ErrorResponse) {
    super(body.message || body.error || `Request failed (${body.status})`);
    this.name = "ApiError";
    this.status = body.status;
  }
}

export function getStoredAuth(): AuthConfig {
  if (typeof window === "undefined") {
    return { mode: "none", token: "", apiKey: "", studentId: "", user: null };
  }
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return { mode: "none", token: "", apiKey: "", studentId: "", user: null };
    }
    const parsed = JSON.parse(raw) as Partial<AuthConfig>;
    return {
      mode:
        parsed.mode === "jwt" || parsed.mode === "apiKey"
          ? parsed.mode
          : "none",
      token: typeof parsed.token === "string" ? parsed.token : "",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      studentId: typeof parsed.studentId === "string" ? parsed.studentId : "",
      user:
        parsed.user && typeof parsed.user === "object"
          ? (parsed.user as AuthUserResponse)
          : null,
    };
  } catch {
    return { mode: "none", token: "", apiKey: "", studentId: "", user: null };
  }
}

function buildFallbackError(
  status: number,
  message: string,
  path: string
): ErrorResponse {
  return {
    timestamp: new Date().toISOString(),
    status,
    error: status === 0 ? "Network Error" : `HTTP ${status}`,
    message,
    path,
    fieldErrors: [],
  };
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  authOverride?: Partial<AuthConfig>
): Promise<T> {
  const headers = new Headers(options.headers);
  const auth = { ...getStoredAuth(), ...authOverride };

  if (!headers.has("Authorization") && !headers.has("X-API-Key")) {
    if (auth.mode === "jwt" && auth.token.trim()) {
      headers.set("Authorization", `Bearer ${auth.token.trim()}`);
    } else if (auth.mode === "apiKey" && auth.apiKey.trim()) {
      headers.set("X-API-Key", auth.apiKey.trim());
    }
  }

  // Never set Content-Type manually for FormData so the browser sets the multipart boundary
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? `Unable to reach QFlow API at ${API_BASE}: ${err.message}`
        : `Unable to reach QFlow API at ${API_BASE}`;
    throw new ApiError(buildFallbackError(0, message, path));
  }

  if (res.status === 204) return undefined as T;

  if (!res.ok) {
    let errBody: ErrorResponse;
    try {
      const json = (await res.json()) as Partial<ErrorResponse>;
      errBody = {
        timestamp: json.timestamp ?? new Date().toISOString(),
        status: json.status ?? res.status,
        error: json.error ?? res.statusText ?? "Error",
        message: json.message ?? `Request failed with status ${res.status}`,
        path: json.path ?? path,
        fieldErrors: Array.isArray(json.fieldErrors) ? json.fieldErrors : [],
      };
    } catch {
      errBody = buildFallbackError(
        res.status,
        res.statusText || `Request failed with status ${res.status}`,
        path
      );
    }
    throw new ApiError(errBody);
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

/* ---- Typed endpoint helpers ---- */

export const authApi = {
  register: (payload: RegisterRequest) =>
    apiFetch<AuthResponse>(
      "/auth/register",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      { mode: "none", token: "", apiKey: "" }
    ),
  login: (payload: LoginRequest) =>
    apiFetch<AuthResponse>(
      "/auth/login",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      { mode: "none", token: "", apiKey: "" }
    ),
  me: (tokenOverride?: string) =>
    apiFetch<AuthUserResponse>(
      "/auth/me",
      {},
      tokenOverride
        ? { mode: "jwt", token: tokenOverride }
        : undefined
    ),
};

export const imagesApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiFetch<ImageResponse>("/images", {
      method: "POST",
      body: form,
    });
  },
  get: (id: string) => apiFetch<ImageResponse>(`/images/${id}`),
  remove: (id: string) =>
    apiFetch<void>(`/images/${id}`, { method: "DELETE" }),
};

export const examsApi = {
  list: (page = 0, size = 10, sort = "createdAt,desc") =>
    apiFetch<PageResponse<ExamResponse>>(
      `/exams?page=${page}&size=${size}&sort=${encodeURIComponent(sort)}`
    ),
  get: (examId: string) => apiFetch<ExamResponse>(`/exams/${examId}`),
  getByShareCode: (shareCode: string) =>
    apiFetch<ExamResponse>(`/exams/share/${encodeURIComponent(shareCode)}`),
  create: (payload: CreateExamRequest) =>
    apiFetch<ExamResponse>("/exams", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (examId: string, payload: UpdateExamRequest) =>
    apiFetch<ExamResponse>(`/exams/${examId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  publish: (examId: string) =>
    apiFetch<ExamResponse>(`/exams/${examId}/publish`, {
      method: "POST",
    }),
  remove: (examId: string) =>
    apiFetch<void>(`/exams/${examId}`, { method: "DELETE" }),
  getQuestions: (examId: string, includeAnswers = false) =>
    apiFetch<ExamQuestionResponse[]>(
      `/exams/${examId}/questions?includeAnswers=${includeAnswers}`
    ),
  attachQuestions: (examId: string, payload: AttachQuestionsRequest) =>
    apiFetch<ExamQuestionResponse[]>(`/exams/${examId}/questions`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  detachQuestion: (examId: string, questionId: string) =>
    apiFetch<void>(`/exams/${examId}/questions/${questionId}`, {
      method: "DELETE",
    }),
  getLeaderboard: (examId: string, page = 0, size = 20) =>
    apiFetch<PageResponse<LeaderBoardEntryResponse>>(
      `/exams/${examId}/leaderboard?page=${page}&size=${size}`
    ),
};

export const questionsApi = {
  list: (page = 0, size = 50, sort = "createdAt,desc") =>
    apiFetch<PageResponse<QuestionResponse>>(
      `/questions?page=${page}&size=${size}&sort=${encodeURIComponent(sort)}`
    ),
  get: (questionId: string) =>
    apiFetch<QuestionResponse>(`/questions/${questionId}`),
  create: (payload: CreateQuestionRequest) =>
    apiFetch<QuestionResponse>("/questions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  remove: (questionId: string) =>
    apiFetch<void>(`/questions/${questionId}`, { method: "DELETE" }),
};

export const attemptsApi = {
  startOrResume: (examId: string, studentId: string) =>
    apiFetch<AttemptResponse>(`/exams/${examId}/attempts`, {
      method: "POST",
      body: JSON.stringify({ studentId }),
    }),
  listForStudent: (examId: string, studentId: string) =>
    apiFetch<AttemptResponse[]>(
      `/exams/${examId}/attempts?studentId=${encodeURIComponent(studentId)}`
    ),
  saveAnswer: (
    attemptId: string,
    studentId: string,
    payload: SaveAnswerRequest
  ) =>
    apiFetch<AnswerResponse>(
      `/attempts/${attemptId}/answers?studentId=${encodeURIComponent(studentId)}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    ),
  submit: (attemptId: string, studentId: string) =>
    apiFetch<AttemptResponse>(
      `/attempts/${attemptId}/submit?studentId=${encodeURIComponent(studentId)}`,
      {
        method: "POST",
      }
    ),
};

export const apiKeysApi = {
  list: () => apiFetch<ApiKeyResponse[]>("/api-keys"),
  create: (payload: CreateApiKeyRequest) =>
    apiFetch<CreatedApiKeyResponse>("/api-keys", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  revoke: (id: string) =>
    apiFetch<ApiKeyResponse>(`/api-keys/${id}`, {
      method: "DELETE",
    }),
};

export const studentsApi = {
  list: (page = 0, size = 20) =>
    apiFetch<PageResponse<StudentResponse>>(
      `/students?page=${page}&size=${size}`
    ),
  create: (payload: CreateStudentRequest) =>
    apiFetch<StudentResponse>("/students", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
