import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import {
  Language,
  MessageResponse,
  MessageStatus,
  NotificationApi,
  NotificationChannel,
  TemplateResponse,
} from '@payani/shared/api/notification-api';
import { enumOptions } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { missingPlaceholders, smsSegments, unknownPlaceholders } from './template-text';

const SriLankaTimeZone = '+0530';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary';

const statusSeverity: Record<MessageStatus, Severity> = {
  [MessageStatus.Queued]: 'info',
  [MessageStatus.Sent]: 'success',
  [MessageStatus.Delivered]: 'success',
  [MessageStatus.Failed]: 'danger',
};

/**
 * Notification wording (SMS, push and e-mail templates in each language), the log of every message sent with
 * resend, and a test message to check the Text.lk or SMTP settings.
 */
@Component({
  selector: 'pa-notifications',
  imports: [
    DatePipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TabsModule,
    TagModule,
    TextareaModule,
  ],
  templateUrl: './notifications.page.html',
})
export class NotificationsPage implements OnInit {
  private readonly api = inject(NotificationApi);
  private readonly notify = inject(NotifyService);
  private readonly changes = inject(ChangeDetectorRef);

  protected readonly timeZone = SriLankaTimeZone;
  protected readonly channelOptions = enumOptions(NotificationChannel, 'enums.channel');
  protected readonly statusOptions = enumOptions(MessageStatus, 'enums.messageStatus');
  protected readonly testChannelOptions = enumOptions(NotificationChannel, 'enums.channel', [
    NotificationChannel.Sms,
    NotificationChannel.Email,
  ]);
  protected readonly Sms = NotificationChannel.Sms;
  protected readonly Email = NotificationChannel.Email;

  protected readonly templates = signal<TemplateResponse[]>([]);
  protected readonly templatesLoading = signal(false);
  protected templateChannel: NotificationChannel | null = null;
  protected templateLanguage: Language | null = null;
  protected readonly languageOptions = enumOptions(Language, 'enums.language');
  protected readonly templateFilter = signal<{
    channel: NotificationChannel | null;
    language: Language | null;
  }>({
    channel: null,
    language: null,
  });
  protected readonly shownTemplates = computed(() => {
    const filter = this.templateFilter();
    return this.templates().filter(
      (template) =>
        (filter.channel === null || template.channel === filter.channel) &&
        (filter.language === null || template.language === filter.language),
    );
  });

  protected readonly editing = signal<TemplateResponse | null>(null);
  protected editOpen = false;
  protected editSubject = '';
  protected editBody = '';
  protected editActive = true;
  protected readonly saving = signal(false);

  protected readonly messages = signal<MessageResponse[]>([]);
  protected readonly messageTotal = signal(0);
  protected readonly messagesLoading = signal(false);
  protected messageChannel: NotificationChannel | null = null;
  protected messageStatus: MessageStatus | null = null;
  protected messageSearch = '';
  protected messageFirst = 0;
  protected messageRows = 25;
  protected readonly resending = signal<string | null>(null);
  protected readonly viewing = signal<MessageResponse | null>(null);
  protected viewOpen = false;

  protected testChannel: NotificationChannel = NotificationChannel.Sms;
  protected testRecipient = '';
  protected testText = 'Payani test message.';
  protected readonly testing = signal(false);
  protected readonly testResult = signal<MessageResponse | null>(null);

  ngOnInit(): void {
    this.loadTemplates();
  }

  protected channelKey(channel: NotificationChannel): string {
    return `enums.channel.${NotificationChannel[channel]}`;
  }

  protected languageKey(language: Language): string {
    return `enums.language.${Language[language]}`;
  }

  protected statusKey(status: MessageStatus): string {
    return `enums.messageStatus.${MessageStatus[status]}`;
  }

  protected statusSeverity(status: MessageStatus): Severity {
    return statusSeverity[status];
  }

  protected loadTemplates(): void {
    this.templatesLoading.set(true);
    this.api.getAdminTemplates().subscribe({
      next: (templates) => {
        this.templates.set(templates);
        this.templatesLoading.set(false);
      },
      error: (error: unknown) => {
        this.templatesLoading.set(false);
        this.notify.error(error);
      },
    });
  }

  protected filterTemplates(): void {
    this.templateFilter.set({ channel: this.templateChannel, language: this.templateLanguage });
  }

  protected edit(template: TemplateResponse): void {
    this.editing.set(template);
    this.editSubject = template.subject ?? '';
    this.editBody = template.body;
    this.editActive = template.isActive;
    this.editOpen = true;
  }

  /** Placeholders in the text that this message does not know; the API refuses those. */
  protected unknown(): string[] {
    const template = this.editing();
    return template
      ? unknownPlaceholders(`${this.editSubject} ${this.editBody}`, template.placeholders)
      : [];
  }

  /** Allowed placeholders the new text leaves out: allowed, but usually a mistake. */
  protected missing(): string[] {
    const template = this.editing();
    return template
      ? missingPlaceholders(template.body, `${this.editSubject} ${this.editBody}`)
      : [];
  }

  protected segments(): number {
    return smsSegments(this.editBody);
  }

  protected save(): void {
    const template = this.editing();
    if (!template || this.editBody.trim() === '' || this.unknown().length > 0) {
      return;
    }
    this.saving.set(true);
    const subject = this.editSubject.trim();
    this.api
      .putAdminTemplatesByTemplateId(template.id, {
        subject:
          template.channel === NotificationChannel.Sms || subject === '' ? undefined : subject,
        body: this.editBody.trim(),
        isActive: this.editActive,
      })
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.templates.update((list) =>
            list.map((item) => (item.id === saved.id ? saved : item)),
          );
          this.editOpen = false;
          this.changes.markForCheck();
          this.notify.success('notifications.saved');
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notify.error(error);
        },
      });
  }

  protected loadMessages(event?: TableLazyLoadEvent): void {
    if (event) {
      this.messageFirst = event.first ?? 0;
      this.messageRows = event.rows ?? this.messageRows;
    }
    this.messagesLoading.set(true);
    this.api
      .getAdminMessages(
        this.messageChannel ?? undefined,
        this.messageStatus ?? undefined,
        this.messageSearch.trim() || undefined,
        Math.floor(this.messageFirst / this.messageRows) + 1,
        this.messageRows,
      )
      .subscribe({
        next: (result) => {
          this.messages.set(result.items);
          this.messageTotal.set(result.totalCount);
          this.messagesLoading.set(false);
        },
        error: (error: unknown) => {
          this.messagesLoading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected filterMessages(): void {
    this.messageFirst = 0;
    this.loadMessages();
  }

  protected view(message: MessageResponse): void {
    this.viewing.set(message);
    this.viewOpen = true;
  }

  protected resend(message: MessageResponse): void {
    this.resending.set(message.id);
    this.api.postAdminMessagesByMessageIdResend(message.id).subscribe({
      next: (sent) => {
        this.resending.set(null);
        this.notify.success(
          sent.status === MessageStatus.Failed
            ? 'notifications.resendFailed'
            : 'notifications.resent',
        );
        this.loadMessages();
      },
      error: (error: unknown) => {
        this.resending.set(null);
        this.notify.error(error);
      },
    });
  }

  protected sendTest(): void {
    if (this.testRecipient.trim() === '' || this.testText.trim() === '') {
      return;
    }
    this.testing.set(true);
    this.testResult.set(null);
    this.api
      .postAdminTest({
        channel: this.testChannel,
        recipient: this.testRecipient.trim(),
        text: this.testText.trim(),
      })
      .subscribe({
        next: (message) => {
          this.testing.set(false);
          this.testResult.set(message);
        },
        error: (error: unknown) => {
          this.testing.set(false);
          this.notify.error(error);
        },
      });
  }
}
