import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { IdentityApi, UserStatus, UserSummary } from '@payani/shared/api/identity-api';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { AllAdminRoles, AdminRole, Can } from '../../core/roles';
import { ReasonDialog } from '../../shared/reason-dialog';

const roleFilters = ['Customer', 'Owner', 'Driver', ...AllAdminRoles];

/** Customers, owners, drivers and staff. Operations can block a user; SuperAdmin gives admin roles. */
@Component({
  selector: 'pa-users',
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
    TagModule,
    ReasonDialog,
  ],
  templateUrl: './users.page.html',
})
export class UsersPage {
  private readonly api = inject(IdentityApi);
  private readonly notify = inject(NotifyService);
  private readonly auth = inject(AuthService);
  protected readonly canOperate = this.auth.hasAnyRole(Can.operate);
  protected readonly canSetRoles = this.auth.hasAnyRole(Can.superAdmin);
  protected readonly UserStatus = UserStatus;
  protected readonly adminRoles = AllAdminRoles;
  protected readonly roleOptions = roleFilters.map((role) => ({
    label: `roles.${role}`,
    value: role,
  }));
  protected readonly statusOptions = [
    { label: 'enums.userStatus.Active', value: UserStatus.Active },
    { label: 'enums.userStatus.Blocked', value: UserStatus.Blocked },
  ];

  protected readonly users = signal<UserSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected search = '';
  protected role: string | null = null;
  protected status: UserStatus | null = null;
  protected first = 0;
  protected pageSize = 25;

  protected blockOpen = false;
  protected blockTarget: UserSummary | null = null;
  protected rolesOpen = false;
  protected rolesTarget: UserSummary | null = null;
  protected chosenRoles: Record<AdminRole, boolean> = {
    SuperAdmin: false,
    Operations: false,
    Finance: false,
    Support: false,
  };

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.pageSize = event.rows ?? this.pageSize;
    }

    this.loading.set(true);
    this.api
      .getAdminUsers(
        this.search.trim() || undefined,
        this.role ?? undefined,
        this.status ?? undefined,
        Math.floor(this.first / this.pageSize) + 1,
        this.pageSize,
      )
      .subscribe({
        next: (result) => {
          this.users.set(result.items);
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

  protected isSelf(user: UserSummary): boolean {
    return this.auth.user()?.id === user.id;
  }

  protected askBlock(user: UserSummary): void {
    this.blockTarget = user;
    this.blockOpen = true;
  }

  protected block(reason: string): void {
    const user = this.blockTarget;
    if (!user) {
      return;
    }

    this.api.postAdminUsersByUserIdBlock(user.id, { reason }).subscribe({
      next: () => {
        this.notify.success('users.blocked');
        this.load();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected unblock(user: UserSummary): void {
    this.api.postAdminUsersByUserIdUnblock(user.id).subscribe({
      next: () => {
        this.notify.success('users.unblocked');
        this.load();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected editRoles(user: UserSummary): void {
    this.rolesTarget = user;
    for (const role of AllAdminRoles) {
      this.chosenRoles[role] = user.roles.includes(role);
    }

    this.rolesOpen = true;
  }

  protected saveRoles(): void {
    const user = this.rolesTarget;
    if (!user) {
      return;
    }

    const roles = AllAdminRoles.filter((role) => this.chosenRoles[role]);
    this.api.putAdminUsersByUserIdAdminRoles(user.id, { roles }).subscribe({
      next: () => {
        this.rolesOpen = false;
        this.notify.success('common.saved');
        this.load();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }
}
