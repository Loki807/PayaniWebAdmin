/** Turns an API failure (NSwag ApiException or HttpErrorResponse with problem details) into text for the user. */
export interface ProblemText {
  status: number;
  /** The backend's stable error code (for example "hold.seats_taken"), when it sent one. */
  code?: string;
  title: string;
  details: string[];
}

interface ProblemBody {
  code?: string;
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
  missingDocuments?: string[];
}

function parseBody(body: unknown): ProblemBody | null {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as ProblemBody;
    } catch {
      return body.trim() ? { detail: body } : null;
    }
  }

  return body && typeof body === 'object' ? (body as ProblemBody) : null;
}

function isProblemBody(value: unknown): value is ProblemBody {
  if (!value || typeof value !== 'object' || value instanceof Error) {
    return false;
  }

  const candidate = value as ProblemBody & { type?: unknown };
  return (
    typeof candidate.code === 'string' ||
    typeof candidate.type === 'string' ||
    typeof candidate.title === 'string' ||
    typeof candidate.detail === 'string'
  );
}

export function describeProblem(error: unknown): ProblemText {
  const candidate = error as {
    status?: number;
    response?: unknown;
    error?: unknown;
    message?: string;
  } | null;
  const status = candidate?.status ?? 0;
  // NSwag throws the parsed problem details object itself (not an ApiException) for documented error responses.
  const body =
    candidate?.response === undefined && candidate?.error === undefined && isProblemBody(candidate)
      ? candidate
      : parseBody(candidate?.response ?? candidate?.error);
  const details: string[] = [];
  if (body?.errors) {
    for (const messages of Object.values(body.errors)) {
      details.push(...messages);
    }
  }

  const title =
    body?.detail ??
    body?.title ??
    (status === 0 ? 'errors.network' : (candidate?.message ?? 'errors.unknown'));
  return { status, code: body?.code, title, details };
}
