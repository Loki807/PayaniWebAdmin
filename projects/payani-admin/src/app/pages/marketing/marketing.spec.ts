import { DiscountType } from '@payani/shared/api/booking-api';
import { CampaignStatus } from '@payani/shared/api/notification-api';
import { campaignActions } from './campaigns.page';
import { discountLabel, toCreateRequest } from './promo-codes.page';

describe('promo codes', () => {
  it('sends the code in capitals and leaves empty limits out', () => {
    const request = toCreateRequest({
      code: ' summer10 ',
      description: ' Summer ',
      discountType: DiscountType.Percent,
      value: 10,
      maxDiscount: null,
      minOrderAmount: 500,
      validFrom: new Date('2026-12-01T00:00:00Z'),
      validTo: new Date('2026-12-31T18:29:00Z'),
      usageLimit: null,
      perUserLimit: 2,
      tripType: null,
      routeId: null,
    });
    expect(request.code).toBe('SUMMER10');
    expect(request.description).toBe('Summer');
    expect(request.maxDiscount).toBeUndefined();
    expect(request.minOrderAmount).toBe(500);
    expect(request.validTo).toBe('2026-12-31T18:29:00.000Z');
  });

  it('shows the discount as a percent or an amount', () => {
    expect(discountLabel({ discountType: DiscountType.Percent, value: 15 })).toBe('15%');
    expect(discountLabel({ discountType: DiscountType.FixedAmount, value: 250 })).toBe('LKR 250');
  });
});

describe('campaign actions', () => {
  it('lets a draft or scheduled campaign change, and nothing after sending', () => {
    expect(campaignActions(CampaignStatus.Draft).unschedule).toBe(false);
    expect(campaignActions(CampaignStatus.Scheduled).unschedule).toBe(true);
    expect(campaignActions(CampaignStatus.Scheduled).send).toBe(true);
    expect(Object.values(campaignActions(CampaignStatus.Sent)).some(Boolean)).toBe(false);
    expect(Object.values(campaignActions(CampaignStatus.Sending)).some(Boolean)).toBe(false);
  });
});
