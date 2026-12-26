// Standard Worker response envelope (Doc 2 3.2) and a typed error that the app error boundary renders.

export interface ErrorDetail {
  path: string;
  code: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ErrorDetail[];
  readonly headers?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    options: { details?: ErrorDetail[]; headers?: Record<string, string> } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = options.details;
    this.headers = options.headers;
  }
}

export function ok<T>(data: T) {
  return { success: true as const, data, error: null };
}

export function errorBody(code: string, message: string, details?: ErrorDetail[]) {
  return {
    success: false as const,
    data: null,
    error: details === undefined ? { code, message } : { code, message, details },
  };
}

export const MESSAGES = {
  VALIDATION_ERROR: 'Request is invalid',
  PAYLOAD_TOO_LARGE: 'Request body is too large',
  NOT_FOUND: 'Not found',
  INTERNAL_ERROR: 'Something went wrong',
  RATE_LIMITED: 'Too many attempts',
  GOOGLE_AUTH_NOT_CONFIGURED: 'Google sign-in is not configured.',
  GOOGLE_UNAVAILABLE: 'Google sign-in is temporarily unavailable.',
} as const;
