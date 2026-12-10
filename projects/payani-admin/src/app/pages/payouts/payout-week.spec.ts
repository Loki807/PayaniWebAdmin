import { lastWeekStart, mondayOf, weekIsOver, weekStartIso } from './payout-week';

describe('payout weeks', () => {
  it('finds the Monday of any day in the week', () => {
    expect(weekStartIso(new Date(2026, 10, 2))).toBe('2026-11-02');
    expect(weekStartIso(new Date(2026, 10, 8))).toBe('2026-11-02');
    expect(weekStartIso(new Date(2026, 10, 5))).toBe('2026-11-02');
  });

  it('settles last week by default', () => {
    expect(lastWeekStart(new Date(2026, 11, 10)).toDateString()).toBe(
      new Date(2026, 10, 30).toDateString(),
    );
  });

  it('knows when a week is over', () => {
    const monday = mondayOf(new Date(2026, 11, 7));
    expect(weekIsOver(monday, new Date(2026, 11, 13))).toBe(false);
    expect(weekIsOver(monday, new Date(2026, 11, 14))).toBe(true);
  });
});

describe('payout actions', () => {
  it('follows draft, approved, paid', async () => {
    const { payoutActions } = await import('./payouts.page');
    const { PayoutStatus } = await import('@payani/shared/api/payment-api');
    expect(payoutActions(PayoutStatus.Draft)).toEqual({
      approve: true,
      paid: false,
      failed: false,
      cancel: true,
    });
    expect(payoutActions(PayoutStatus.Approved)).toEqual({
      approve: false,
      paid: true,
      failed: true,
      cancel: true,
    });
    expect(Object.values(payoutActions(PayoutStatus.Paid)).some(Boolean)).toBe(false);
  });
});
