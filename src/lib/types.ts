export type QuestionType = "Choices" | "TrueFalse" | "Written";
export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED" | "GRADED";

export interface PageResponse<T> {
  content: T[];
  page: number; // 0-indexed
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface FieldErrorDetail {
  field: string;
  message: string;
}

export interface ErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors: FieldErrorDetail[];
}

export interface ImageResponse {
  id: string;
  imageUrl: string;
  storageKey: string | null;
  createdAt: string;
}

export interface ExamResponse {
  id: string;
  title: string;
  description: string | null;
  shareCode: string | null;
  imageId: string | null;
  imageUrl: string | null;
  startDate: string | null;
  endDate: string | null;
  durationSeconds: number | null;
  durationMins: number | null;
  retriable: boolean;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface OptionResponse {
  id: string;
  body: string;
  correct: boolean; // always false when includeAnswers=false
  point: number; // always 0 when includeAnswers=false
  imageId: string | null;
  imageUrl: string | null;
}

export interface QuestionResponse {
  id: string;
  type: QuestionType;
  body: string;
  imageId: string | null;
  imageUrl: string | null;
  points: number;
  options: OptionResponse[];
}

export interface ExamQuestionResponse {
  position: number;
  question: QuestionResponse;
}

export interface AttemptResponse {
  id: string;
  examId: string;
  studentId: string;
  attemptNumber: number;
  status: AttemptStatus;
  score: number;
  startedAt: string;
  submittedAt: string | null;
}

export interface AnswerResponse {
  id: string;
  attemptId: string;
  questionId: string;
  optionId: string | null; // null = skipped
  score: number;
  createdAt: string;
}

export interface LeaderBoardEntryResponse {
  examId: string;
  studentId: string;
  studentName: string;
  bestAttemptId: string | null;
  score: number;
  timeTakenMins: number | null;
  loggedIn: string | null;
  finishedIn: string | null;
}

/* API Keys */
export interface ApiKeyResponse {
  id: string;
  name: string;
  keyPrefix: string;
  roles: string;
  active: boolean;
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface CreatedApiKeyResponse {
  apiKey: ApiKeyResponse;
  rawKey: string;
}

/* Request DTOs */
export interface CreateExamRequest {
  title: string;
  description?: string | null;
  imageId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  durationSeconds?: number | null;
  retriable?: boolean;
}

export interface UpdateExamRequest {
  title?: string;
  description?: string | null;
  imageId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  durationSeconds?: number | null;
  retriable?: boolean;
}

export interface CreateOptionRequest {
  body: string;
  correct: boolean;
  point?: number;
  imageId?: string | null;
}

export interface CreateQuestionRequest {
  type: QuestionType;
  body: string;
  imageId?: string | null;
  points: number;
  options: CreateOptionRequest[];
}

export interface AttachQuestionsRequest {
  questions: { questionId: string; position: number }[];
}

export interface StartAttemptRequest {
  studentId: string;
}

export interface SaveAnswerRequest {
  questionId: string;
  optionId: string | null;
}

export interface CreateApiKeyRequest {
  name: string;
  expiresAt?: string | null;
  roles?: string[];
}

export interface CreateStudentRequest {
  username: string; // 3..100 chars, unique
  email: string; // valid email, unique
  password: string; // min 8 chars
  name: string; // full display name
  dob?: string | null; // optional ISO date (YYYY-MM-DD)
}

export interface StudentResponse {
  id: string;
  username: string;
  email: string;
  name: string;
  dob: string | null;
  createdById: string | null;
  createdAt: string;
}

export type AccountRole = "TUTOR" | "STUDENT";

export interface RegisterRequest {
  username: string; // 3..100 chars, unique
  email: string; // valid email, unique
  password: string; // min 8 chars
  name: string; // full display name
  dob?: string; // optional ISO date (YYYY-MM-DD)
  role: AccountRole;
}

export interface LoginRequest {
  email?: string; // provide email OR username
  username?: string; // students (and tutors) can log in by username
  password: string;
}

export interface AuthUserResponse {
  id: string;
  username: string;
  email: string;
  name: string;
  roles: string[]; // e.g. ["ROLE_TEACHER", "ROLE_TUTOR"] or ["ROLE_STUDENT"]
}

export interface AuthResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresInSeconds: number; // 86400 (24h)
  user: AuthUserResponse;
}

export type AuthMode = "jwt" | "apiKey" | "none";

export interface AuthConfig {
  mode: AuthMode;
  token: string;
  apiKey: string;
  studentId: string;
  user: AuthUserResponse | null;
}
