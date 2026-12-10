import { TranslateService } from '@ngx-translate/core';
import { describeProblem } from '@payani/shared/core/problem';

/**
 * A message for the user. Known backend codes have their own translated text (errors.<code with _ for .>);
 * anything else shows the server's own message, which is in English.
 */
export function errorText(error: unknown, translate: TranslateService): string {
  const problem = describeProblem(error);
  if (problem.status === 0) {
    return translate.instant('errors.network');
  }

  if (problem.code) {
    const key = `errors.${problem.code.replace(/\./g, '_')}`;
    const text = translate.instant(key);
    if (text !== key) {
      return text;
    }
  }

  if (problem.status === 401) {
    return translate.instant('errors.auth_unauthorized');
  }

  if (problem.status === 429) {
    return translate.instant('errors.http_429');
  }

  if (problem.status >= 500) {
    return translate.instant('errors.server');
  }

  return problem.title.startsWith('errors.') ? translate.instant(problem.title) : problem.title;
}

/** True when the API answered with this error code. */
export function hasCode(error: unknown, code: string): boolean {
  return describeProblem(error).code === code;
}
