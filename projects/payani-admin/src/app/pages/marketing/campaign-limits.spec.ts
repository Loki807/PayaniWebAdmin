import { NotificationChannel } from '@payani/shared/api/notification-api';
import { bodyLimit, campaignProblems, smsParts } from './campaign-limits';

const empty = { en: '', ta: '', si: '' };

describe('campaign limits', () => {
  it('allows two SMS parts: 306 English or 134 Tamil and Sinhala characters', () => {
    expect(bodyLimit(NotificationChannel.Sms, 'en')).toBe(306);
    expect(bodyLimit(NotificationChannel.Sms, 'ta')).toBe(134);
    expect(bodyLimit(NotificationChannel.Push, 'si')).toBe(178);
    expect(smsParts('a'.repeat(306))).toBe(2);
    expect(smsParts('அ'.repeat(134))).toBe(2);
  });

  it('needs the English body, and a title for push', () => {
    expect(campaignProblems(NotificationChannel.Sms, empty, empty).map((p) => p.key)).toEqual([
      'campaigns.englishRequired',
    ]);
    const push = campaignProblems(NotificationChannel.Push, empty, { ...empty, en: 'Hi' });
    expect(push).toEqual([{ field: 'title', language: 'en', key: 'campaigns.titleRequired' }]);
  });

  it('flags texts over the limit per language', () => {
    const body = { en: 'Hello', ta: 'அ'.repeat(135), si: '' };
    expect(campaignProblems(NotificationChannel.Sms, empty, body)).toEqual([
      { field: 'body', language: 'ta', key: 'campaigns.tooLong' },
    ]);
    expect(campaignProblems(NotificationChannel.Push, { ...empty, en: 'Title' }, body)).toEqual([]);
  });
});
