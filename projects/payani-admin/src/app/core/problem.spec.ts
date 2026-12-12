import { HttpErrorResponse } from '@angular/common/http';
import { ApiException } from '@payani/shared/api/trip-api';
import { describeProblem } from './problem';

describe('describeProblem', () => {
  it('reads validation errors from an NSwag ApiException', () => {
    const body = JSON.stringify({
      title: 'One or more validation errors occurred.',
      errors: { Name: ['Name is required.'], Code: ['Code is too long.'] },
    });
    const problem = describeProblem(new ApiException('Bad request', 400, body, {}, null));
    expect(problem.status).toBe(400);
    expect(problem.title).toBe('One or more validation errors occurred.');
    expect(problem.details).toEqual(['Name is required.', 'Code is too long.']);
  });

  it('prefers the problem detail over the title', () => {
    const body = JSON.stringify({
      title: 'Conflict',
      detail: 'A stop with code JAF already exists.',
    });
    expect(describeProblem(new ApiException('Conflict', 409, body, {}, null)).title).toBe(
      'A stop with code JAF already exists.',
    );
  });

  it('reads an HttpErrorResponse body', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { title: 'Trip already departed.' },
    });
    expect(describeProblem(error)).toEqual({
      status: 422,
      title: 'Trip already departed.',
      details: [],
    });
  });

  it('reads the problem details object NSwag throws for a documented error response', () => {
    const problem = describeProblem({
      type: 'https://payani.lk/problems/payment.booking_not_found',
      title: 'Booking was not found. If you just booked, try again in a moment.',
      status: 404,
      code: 'payment.booking_not_found',
    });
    expect(problem).toEqual({
      status: 404,
      code: 'payment.booking_not_found',
      title: 'Booking was not found. If you just booked, try again in a moment.',
      details: [],
    });
  });

  it('reports a network failure', () => {
    expect(describeProblem(new HttpErrorResponse({ status: 0 })).title).toBe('errors.network');
  });

  it('falls back to a generic message', () => {
    expect(describeProblem(null).title).toBe('errors.network');
    expect(describeProblem({ status: 500 }).title).toBe('errors.unknown');
  });
});
