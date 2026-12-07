import { API_PREFIX, apiErrorSchema } from "@deliup/contracts";
import { userMessage } from "@deliup/utils";
import type { ZodType } from "zod";

export const API_URL = `${process.env.API_URL ?? "http://localhost:4000"}${API_PREFIX}`;
export const SESSION_COOKIE = "deliup_session";
export const REFRESH_COOKIE = "deliup_refresh";
export const LOCATION_COOKIE = "deliup_location";

export class ApiError extends Error {
  status: number;
  code: string;
  requestId?: string;
  details?: Array<{ field: string; message: string }>;

  constructor(status: number, code: string, message: string, requestId?: string, details?: Array<{ field: string; message: string }>) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

export async function readError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get("x-request-id") ?? undefined;
  try {
    const body: unknown = await response.json();
    const parsed = apiErrorSchema.safeParse(body);
    if (parsed.success) {
      return new ApiError(
        response.status,
        parsed.data.code,
        userMessage(parsed.data.code, parsed.data.message),
        parsed.data.requestId ?? requestId,
        parsed.data.details,
      );
    }
  } catch {
    // corpo vazio ou não JSON
  }
  const code = response.status === 401 ? "UNAUTHENTICATED" : response.status === 403 ? "FORBIDDEN" : "UNAVAILABLE";
  return new ApiError(response.status, code, userMessage(code), requestId);
}

export async function parseBody<T>(response: Response, schema: ZodType<T>): Promise<T> {
  if (!response.ok) throw await readError(response);
  if (response.status === 204) {
    throw new ApiError(response.status, "INVALID_PAYLOAD", "A resposta veio vazia.");
  }
  const json: unknown = await response.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(502, "INVALID_PAYLOAD", "A resposta da API não está no formato esperado.");
  }
  return parsed.data;
}

export function cookieBase(maxAge?: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: maxAge ?? 60 * 60,
  };
}
