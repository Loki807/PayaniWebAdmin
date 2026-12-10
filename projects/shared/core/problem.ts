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

export function describeProblem(error: unknown): ProblemText {
  const candidate = error as {
    status?: number;
    response?: unknown;
    error?: unknown;
    message?: string;
  } | null;
  const status = candidate?.status ?? 0;
  const body = parseBody(candidate?.response ?? candidate?.error);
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
