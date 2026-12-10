import { CampaignText, NotificationChannel } from '@payani/shared/api/notification-api';
import { smsSegments } from '../notifications/template-text';

/** Same limits as the Notification Service: two SMS parts, or what a phone shows of a push notification. */
export const CampaignLimits = {
  smsEnglish: 306,
  smsUnicode: 134,
  pushTitle: 65,
  pushBody: 178,
} as const;

export type CampaignLanguage = keyof CampaignText;

export const CampaignLanguages: readonly { code: CampaignLanguage; label: string }[] = [
  { code: 'en', label: 'enums.language.English' },
  { code: 'ta', label: 'enums.language.Tamil' },
  { code: 'si', label: 'enums.language.Sinhala' },
];

/** The longest body allowed in this channel and language. */
export function bodyLimit(channel: NotificationChannel, language: CampaignLanguage): number {
  if (channel === NotificationChannel.Push) {
    return CampaignLimits.pushBody;
  }

  return language === 'en' ? CampaignLimits.smsEnglish : CampaignLimits.smsUnicode;
}

export interface CampaignTextProblem {
  field: 'title' | 'body';
  language: CampaignLanguage;
  key: string;
}

/** What stops the campaign from saving: English body (and push title) required, every text within its limit. */
export function campaignProblems(
  channel: NotificationChannel,
  title: CampaignText,
  body: CampaignText,
): CampaignTextProblem[] {
  const problems: CampaignTextProblem[] = [];
  if (!body.en.trim()) {
    problems.push({ field: 'body', language: 'en', key: 'campaigns.englishRequired' });
  }

  if (channel === NotificationChannel.Push && !title.en.trim()) {
    problems.push({ field: 'title', language: 'en', key: 'campaigns.titleRequired' });
  }

  for (const { code } of CampaignLanguages) {
    if (body[code].length > bodyLimit(channel, code)) {
      problems.push({ field: 'body', language: code, key: 'campaigns.tooLong' });
    }

    if (channel === NotificationChannel.Push && title[code].length > CampaignLimits.pushTitle) {
      problems.push({ field: 'title', language: code, key: 'campaigns.tooLong' });
    }
  }

  return problems;
}

/** SMS parts a text takes (each part is billed). */
export function smsParts(text: string): number {
  return smsSegments(text);
}
