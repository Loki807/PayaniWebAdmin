import { isPlatformServer } from '@angular/common';
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { PLATFORM_ID, TransferState, inject, makeStateKey } from '@angular/core';
import { from, map, of, switchMap } from 'rxjs';

interface CachedResponse {
  status: number;
  body: string;
  contentType: string;
}

/**
 * Hands API answers that the server already fetched to the browser, so a server-rendered page does not ask twice
 * while it hydrates. Angular's own transfer cache cannot keep Blob bodies (it stores them empty), and the NSwag
 * clients read every response as a Blob, so this one keeps the body as text. Only anonymous GETs are shared; each
 * entry is used once.
 */
export const blobTransferCacheInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    request.method !== 'GET' ||
    request.responseType !== 'blob' ||
    request.headers.has('Authorization')
  ) {
    return next(request);
  }

  const state = inject(TransferState);
  const key = makeStateKey<CachedResponse>(
    `api:${request.urlWithParams}:${request.headers.get('Accept-Language') ?? ''}`,
  );

  if (isPlatformServer(inject(PLATFORM_ID))) {
    return next(request).pipe(
      switchMap((event) => {
        if (!(event instanceof HttpResponse) || !(event.body instanceof Blob) || !event.ok) {
          return of(event);
        }
        const contentType = event.body.type || (event.headers.get('Content-Type') ?? '');
        return from(event.body.text()).pipe(
          map((body) => {
            state.set(key, { status: event.status, body, contentType });
            return event.clone({ body: new Blob([body], { type: contentType }) });
          }),
        );
      }),
    );
  }

  const cached = state.get(key, null);
  if (cached) {
    state.remove(key);
    return of(
      new HttpResponse<Blob>({
        body: new Blob([cached.body], { type: cached.contentType }),
        status: cached.status,
        url: request.urlWithParams,
      }),
    );
  }

  return next(request);
};
