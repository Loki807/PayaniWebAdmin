import { SalesTotals } from '@payani/shared/api/reporting-api';
import { niceMax } from './sales-chart';
import { kpis, percentChange } from './sales-overview';

function totals(overrides: Partial<SalesTotals> = {}): SalesTotals {
  return {
    bookings: 0,
    seats: 0,
    cancellations: 0,
    fares: 0,
    bookingFees: 0,
    discounts: 0,
    sales: 0,
    commission: 0,
    refunds: 0,
    platformRevenue: 0,
    online: 0,
    cash: 0,
    ...overrides,
  };
}

describe('sales overview', () => {
  it('compares with the previous period', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(90, 120)).toBe(-25);
    expect(percentChange(10, 0)).toBeNull();
  });

  it('builds the tiles with their change, marking refunds and cancellations as bad when they rise', () => {
    const tiles = kpis(totals({ sales: 2000, refunds: 30 }), totals({ sales: 1000, refunds: 10 }));
    const sales = tiles.find((tile) => tile.label === 'reports.sales');
    const refunds = tiles.find((tile) => tile.label === 'reports.refunds');
    expect(sales).toEqual({
      label: 'reports.sales',
      value: 2000,
      money: true,
      change: 100,
      inverse: false,
    });
    expect(refunds?.change).toBe(200);
    expect(refunds?.inverse).toBe(true);
  });

  it('rounds the chart axis up to a readable number', () => {
    expect(niceMax(0)).toBe(0);
    expect(niceMax(87)).toBe(100);
    expect(niceMax(1234)).toBe(2000);
    expect(niceMax(42_000)).toBe(50_000);
  });
});
