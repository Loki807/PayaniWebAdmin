import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import {
  CampaignAudience,
  CampaignRequest,
  CampaignResponse,
  CampaignStatus,
  CampaignText,
  NotificationApi,
  NotificationChannel,
} from '@payani/shared/api/notification-api';
import { AuthService } from '../../core/auth.service';
import {
  campaignAudienceKey,
  campaignStatusKey,
  campaignStatusSeverity,
  enumOptions,
} from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { OperationsLookups } from '../operations/operations-filters';
import {
  CampaignLanguage,
  CampaignLanguages,
  CampaignLimits,
  bodyLimit,
  campaignProblems,
  smsParts,
} from './campaign-limits';

const SriLankaTimeZone = '+0530';

/** What Operations may do with a campaign in each status (same rules as the Notification Service). */
export function campaignActions(status: CampaignStatus) {
  return {
    edit: status === CampaignStatus.Draft || status === CampaignStatus.Scheduled,
    schedule: status === CampaignStatus.Draft || status === CampaignStatus.Scheduled,
    send: status === CampaignStatus.Draft || status === CampaignStatus.Scheduled,
    unschedule: status === CampaignStatus.Scheduled,
    cancel: status === CampaignStatus.Draft || status === CampaignStatus.Scheduled,
  };
}

const blankText = (): CampaignText => ({ en: '', ta: '', si: '' });

/**
 * Push and SMS campaigns to all customers, all drivers, all owners or the customers of one route. Each person gets
 * the text in their language (English when that language is left empty). A campaign is sent now or scheduled, and
 * the job sends due campaigns every minute.
 */
@Component({
  selector: 'pa-campaigns',
  imports: [
    DatePipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TabsModule,
    TagModule,
    TextareaModule,
  ],
  providers: [OperationsLookups],
  templateUrl: './campaigns.page.html',
})
export class CampaignsPage {
  private readonly api = inject(NotificationApi);
  private readonly notify = inject(NotifyService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly translate = inject(TranslateService);
  private readonly changes = inject(ChangeDetectorRef);
  protected readonly lookups = inject(OperationsLookups);
  protected readonly canEdit = inject(AuthService).hasAnyRole(Can.operate);

  protected readonly timeZone = SriLankaTimeZone;
  protected readonly statusKey = campaignStatusKey;
  protected readonly statusSeverity = campaignStatusSeverity;
  protected readonly audienceKey = campaignAudienceKey;
  protected readonly actionsFor = campaignActions;
  protected readonly languages = CampaignLanguages;
  protected readonly limits = CampaignLimits;
  protected readonly bodyLimit = bodyLimit;
  protected readonly smsParts = smsParts;
  protected readonly Push = NotificationChannel.Push;
  protected readonly Sms = NotificationChannel.Sms;
  protected readonly CustomersOfRoute = CampaignAudience.CustomersOfRoute;
  protected readonly statusOptions = enumOptions(CampaignStatus, 'enums.campaignStatus');
  protected readonly channelOptions = enumOptions(NotificationChannel, 'enums.channel', [
    NotificationChannel.Sms,
    NotificationChannel.Push,
  ]);
  protected readonly audienceOptions = enumOptions(CampaignAudience, 'enums.campaignAudience');

  protected readonly campaigns = signal<CampaignResponse[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly recipients = signal<number | null>(null);

  protected status: CampaignStatus | null = null;
  protected first = 0;
  protected rows = 25;

  protected editOpen = false;
  protected editing: CampaignResponse | null = null;
  protected form: CampaignRequest = this.blankForm();
  protected language: CampaignLanguage = 'en';

  protected scheduleOpen = false;
  protected scheduling: CampaignResponse | null = null;
  protected scheduleAt: Date | null = null;

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.rows = event.rows ?? this.rows;
    }

    this.loading.set(true);
    this.api
      .getAdminCampaigns(
        this.status ?? undefined,
        Math.floor(this.first / this.rows) + 1,
        this.rows,
      )
      .subscribe({
        next: (result) => {
          this.campaigns.set(result.items);
          this.total.set(result.totalCount);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected filter(): void {
    this.first = 0;
    this.load();
  }

  protected create(): void {
    this.editing = null;
    this.form = this.blankForm();
    this.language = 'en';
    this.countAudience();
    this.editOpen = true;
  }

  protected edit(campaign: CampaignResponse): void {
    this.editing = campaign;
    this.form = {
      name: campaign.name,
      channel: campaign.channel,
      audience: campaign.audience,
      routeId: campaign.routeId,
      title: { ...campaign.title },
      body: { ...campaign.body },
    };
    this.language = 'en';
    this.countAudience();
    this.editOpen = true;
  }

  protected get problems() {
    return campaignProblems(this.form.channel, this.form.title, this.form.body);
  }

  protected get formValid(): boolean {
    return (
      !!this.form.name.trim() &&
      (this.form.audience !== CampaignAudience.CustomersOfRoute || !!this.form.routeId) &&
      this.problems.length === 0
    );
  }

  protected hasProblem(language: CampaignLanguage): boolean {
    return this.problems.some((problem) => problem.language === language);
  }

  /** How many people the audience reaches on this channel (phones for SMS, app installs for push). */
  protected countAudience(): void {
    if (this.form.audience === CampaignAudience.CustomersOfRoute && !this.form.routeId) {
      this.recipients.set(null);
      return;
    }

    this.recipients.set(null);
    this.api
      .postAdminCampaignsAudienceCount({
        channel: this.form.channel,
        audience: this.form.audience,
        routeId: this.form.routeId,
      })
      .subscribe({
        next: (result) => this.recipients.set(result.recipients),
        error: (error: unknown) => this.notify.error(error),
      });
  }

  protected save(): void {
    if (!this.formValid) {
      return;
    }

    const request: CampaignRequest = {
      ...this.form,
      name: this.form.name.trim(),
      routeId:
        this.form.audience === CampaignAudience.CustomersOfRoute ? this.form.routeId : undefined,
      title:
        this.form.channel === NotificationChannel.Push ? trimText(this.form.title) : blankText(),
      body: trimText(this.form.body),
    };
    this.saving.set(true);
    const call = this.editing
      ? this.api.putAdminCampaignsByCampaignId(this.editing.id, request)
      : this.api.postAdminCampaigns(request);
    call.subscribe({
      next: () => {
        this.saving.set(false);
        this.editOpen = false;
        this.changes.markForCheck();
        this.notify.success('common.saved');
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notify.error(error);
      },
    });
  }

  protected openSchedule(campaign: CampaignResponse): void {
    this.scheduling = campaign;
    const at = new Date(Date.now() + 2 * 60 * 60_000);
    at.setMinutes(0, 0, 0);
    this.scheduleAt = campaign.scheduledAt ? new Date(campaign.scheduledAt) : at;
    this.scheduleOpen = true;
  }

  protected get scheduleValid(): boolean {
    const at = this.scheduleAt?.getTime() ?? 0;
    return at > Date.now() + 60_000 && at <= Date.now() + 60 * 86_400_000;
  }

  protected schedule(): void {
    const campaign = this.scheduling;
    if (!campaign || !this.scheduleAt || !this.scheduleValid) {
      return;
    }

    this.saving.set(true);
    this.api
      .postAdminCampaignsByCampaignIdSchedule(campaign.id, {
        scheduledAt: this.scheduleAt.toISOString(),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.scheduleOpen = false;
          this.changes.markForCheck();
          this.notify.success('campaigns.scheduled');
          this.load();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notify.error(error);
        },
      });
  }

  protected sendNow(campaign: CampaignResponse): void {
    this.confirmation.confirm({
      header: this.translate.instant('campaigns.sendNow'),
      message: this.translate.instant('campaigns.sendConfirm', { name: campaign.name }),
      acceptButtonProps: { label: this.translate.instant('campaigns.sendNow') },
      rejectButtonProps: {
        label: this.translate.instant('common.cancel'),
        severity: 'secondary',
        text: true,
      },
      accept: () =>
        this.act(this.api.postAdminCampaignsByCampaignIdSend(campaign.id), 'campaigns.sent'),
    });
  }

  protected unschedule(campaign: CampaignResponse): void {
    this.act(
      this.api.postAdminCampaignsByCampaignIdUnschedule(campaign.id),
      'campaigns.unscheduled',
    );
  }

  protected cancel(campaign: CampaignResponse): void {
    this.confirmation.confirm({
      header: this.translate.instant('campaigns.cancel'),
      message: this.translate.instant('campaigns.cancelConfirm', { name: campaign.name }),
      acceptButtonProps: {
        label: this.translate.instant('campaigns.cancel'),
        severity: 'danger',
      },
      rejectButtonProps: {
        label: this.translate.instant('common.back'),
        severity: 'secondary',
        text: true,
      },
      accept: () =>
        this.act(this.api.postAdminCampaignsByCampaignIdCancel(campaign.id), 'campaigns.cancelled'),
    });
  }

  protected routeName(routeId: string | undefined): string {
    return this.lookups.routes().find((route) => route.id === routeId)?.name ?? '';
  }

  private act(
    request: ReturnType<NotificationApi['postAdminCampaignsByCampaignIdSend']>,
    done: string,
  ): void {
    request.subscribe({
      next: (updated) => {
        this.campaigns.update((list) =>
          list.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.notify.success(done);
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  private blankForm(): CampaignRequest {
    return {
      name: '',
      channel: NotificationChannel.Push,
      audience: CampaignAudience.AllCustomers,
      routeId: undefined,
      title: blankText(),
      body: blankText(),
    };
  }
}

function trimText(text: CampaignText): CampaignText {
  return { en: text.en.trim(), ta: text.ta.trim(), si: text.si.trim() };
}
