import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

/** Đổi mật khẩu: POST /api/account/change-password (ManagedUserVM: 4–100 ký tự) */
@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="account-page">
      <a routerLink="/" class="back-link"><app-icon name="chevron-left" [size]="16" /> Quay về trang chủ</a>

      <section class="rs-card">
        <div class="rs-card-head">
          <div>
            <h1>Đổi mật khẩu</h1>
            <div class="sub">Mật khẩu mới có hiệu lực cho lần đăng nhập và các lần gọi API tiếp theo.</div>
          </div>
        </div>

        <form (ngSubmit)="save()" novalidate>
          <div class="mb-3">
            <label class="form-label" for="cur">Mật khẩu hiện tại <span class="req">*</span></label>
            <input id="cur" name="cur" class="form-control" [type]="show() ? 'text' : 'password'" [class.is-invalid]="submitted() && curError()" [(ngModel)]="current" autocomplete="current-password" />
            @if (submitted() && curError()) {
              <div class="invalid-msg">{{ curError() }}</div>
            }
          </div>
          <div class="mb-3">
            <label class="form-label" for="new">Mật khẩu mới <span class="req">*</span></label>
            <input id="new" name="new" class="form-control" [type]="show() ? 'text' : 'password'" [class.is-invalid]="submitted() && !lengthOk()" [(ngModel)]="next" autocomplete="new-password" />
          </div>
          <div class="mb-3">
            <label class="form-label" for="confirm">Xác nhận mật khẩu mới <span class="req">*</span></label>
            <input id="confirm" name="confirm" class="form-control" [type]="show() ? 'text' : 'password'" [class.is-invalid]="submitted() && !matchOk()" [(ngModel)]="confirm" autocomplete="new-password" />
          </div>
          <div class="form-check mb-4">
            <input class="form-check-input" type="checkbox" id="show" [checked]="show()" (change)="show.set(!show())" />
            <label class="form-check-label" for="show">Hiện mật khẩu</label>
          </div>

          <div class="rules">
            <div class="rules-title">Yêu cầu mật khẩu mới</div>
            <div class="rule" [class.ok]="lengthOk()"><app-icon [name]="lengthOk() ? 'check-circle' : 'clock'" [size]="15" /> Từ 4 đến 100 ký tự</div>
            <div class="rule" [class.ok]="matchOk()"><app-icon [name]="matchOk() ? 'check-circle' : 'clock'" [size]="15" /> Khớp với ô xác nhận</div>
          </div>

          <div class="rs-card-foot">
            <a routerLink="/" class="btn btn-default">Huỷ</a>
            <button type="submit" class="btn btn-primary">Đổi mật khẩu</button>
          </div>
        </form>
      </section>
    </div>
  `,
  styles: `
    .rules {
      border: 1px solid var(--rs-border);
      background: #f8fafc;
      border-radius: 0.5rem;
      padding: 0.875rem 1rem;
    }
    .rules-title { font-weight: 600; color: var(--rs-heading); margin-bottom: 0.5rem; font-size: 0.8125rem; }
    .rule { display: flex; align-items: center; gap: 0.5rem; color: var(--rs-muted); font-size: 0.8125rem; padding: 0.15rem 0; }
    .rule.ok { color: var(--rs-success); }
  `,
})
export class ChangePasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly data = inject(DataService);
  private readonly toast = inject(ToastService);

  current = '';
  next = '';
  confirm = '';
  readonly show = signal(false);
  readonly submitted = signal(false);
  readonly wrongCurrent = signal(false);

  lengthOk(): boolean {
    return this.next.length >= 4 && this.next.length <= 100;
  }

  matchOk(): boolean {
    return this.next.length > 0 && this.next === this.confirm;
  }

  curError(): string {
    if (!this.current) return 'Vui lòng nhập mật khẩu hiện tại.';
    if (this.wrongCurrent()) return 'Mật khẩu hiện tại không đúng.';
    return '';
  }

  save(): void {
    this.submitted.set(true);
    this.wrongCurrent.set(false);
    const u = this.auth.currentUser();
    if (!u || !this.current || !this.lengthOk() || !this.matchOk()) return;
    if (u.password !== this.current) {
      this.wrongCurrent.set(true);
      return;
    }
    this.data.updateUser(u.id, { password: this.next }, u.login);
    this.current = this.next = this.confirm = '';
    this.submitted.set(false);
    this.toast.success('Đã đổi mật khẩu');
  }
}
