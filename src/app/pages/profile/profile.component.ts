import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { LangKey, ROLE_LABEL, copyText, fullName, initials, maskSecret } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Thông tin cá nhân: GET /api/account và POST /api/account */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, DatePipe],
  template: `
    <div class="account-page">
      <a routerLink="/" class="back-link"><app-icon name="chevron-left" [size]="16" /> Quay về trang chủ</a>

      <section class="rs-card">
        <div class="rs-card-head">
          <div>
            <h1>Thông tin cá nhân</h1>
            <div class="sub">Cập nhật họ tên, email và ngôn ngữ của tài khoản.</div>
          </div>
        </div>

        @if (user(); as u) {
          <div class="d-flex align-items-center gap-3 mb-4">
            <span class="avatar lg">{{ avatar() }}</span>
            <div>
              <div class="fw-semibold fs-6" style="color: var(--rs-heading)">{{ name() || u.login }}</div>
              <div class="text-muted-rs">{{ u.login }} · {{ roles() }}</div>
            </div>
          </div>

          <form (ngSubmit)="save()" novalidate>
            <div class="row g-3">
              <div class="col-md-6">
                <label class="form-label" for="p-last">Họ và tên đệm</label>
                <input id="p-last" name="lastName" class="form-control" [(ngModel)]="lastName" maxlength="50" />
              </div>
              <div class="col-md-6">
                <label class="form-label" for="p-first">Tên</label>
                <input id="p-first" name="firstName" class="form-control" [(ngModel)]="firstName" maxlength="50" />
              </div>
              <div class="col-md-6">
                <label class="form-label" for="p-email">Email <span class="req">*</span></label>
                <input id="p-email" name="email" type="email" class="form-control" [class.is-invalid]="submitted() && emailError()" [(ngModel)]="email" />
                @if (submitted() && emailError()) {
                  <div class="invalid-msg">{{ emailError() }}</div>
                }
              </div>
              <div class="col-md-6">
                <label class="form-label" for="p-lang">Ngôn ngữ</label>
                <select id="p-lang" name="langKey" class="form-select" [(ngModel)]="langKey">
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="p-login">Tên đăng nhập</label>
                <input id="p-login" class="form-control" [value]="u.login" disabled />
              </div>
              <div class="col-md-6">
                <label class="form-label" for="p-created">Ngày tạo</label>
                <input id="p-created" class="form-control" [value]="u.createdDate | date: 'dd/MM/yyyy'" disabled />
              </div>
            </div>
            <div class="rs-card-foot">
              <button type="button" class="btn btn-default" (click)="load()">Huỷ thay đổi</button>
              <button type="submit" class="btn btn-primary">Lưu thay đổi</button>
            </div>
          </form>
        }
      </section>

      @if (user(); as u) {
        <section class="rs-card">
          <div class="rs-card-head mb-3">
            <div>
              <h2>API key</h2>
              <div class="sub">Khoá của tài khoản, do quản trị viên cấp. Không chia sẻ cho người khác.</div>
            </div>
          </div>
          <div class="secret">
            <span class="code">{{ showKey() ? u.apiKey : mask(u.apiKey) }}</span>
            <button type="button" class="icon-btn sm" (click)="showKey.set(!showKey())" [attr.aria-label]="showKey() ? 'Ẩn' : 'Hiện'"><app-icon [name]="showKey() ? 'eye-off' : 'eye'" [size]="15" /></button>
            <button type="button" class="icon-btn sm" (click)="copyKey(u.apiKey)" aria-label="Sao chép"><app-icon name="copy" [size]="15" /></button>
          </div>
        </section>
      }
    </div>
  `,
})
export class ProfileComponent {
  private readonly auth = inject(AuthService);
  private readonly data = inject(DataService);
  private readonly toast = inject(ToastService);

  readonly user = this.auth.currentUser;
  readonly name = computed(() => fullName(this.user()));
  readonly avatar = computed(() => initials(this.user()));
  readonly roles = computed(() => (this.user()?.authorities ?? []).map(r => ROLE_LABEL[r]).join(', '));
  readonly mask = maskSecret;
  readonly showKey = signal(false);
  readonly submitted = signal(false);

  firstName = '';
  lastName = '';
  email = '';
  langKey: LangKey = 'vi';

  constructor() {
    this.load();
  }

  load(): void {
    const u = this.user();
    if (!u) return;
    this.firstName = u.firstName;
    this.lastName = u.lastName;
    this.email = u.email;
    this.langKey = u.langKey;
    this.submitted.set(false);
  }

  emailError(): string {
    const e = this.email.trim();
    if (!e) return 'Vui lòng nhập email.';
    if (e.length < 5 || e.length > 254 || !EMAIL_RE.test(e)) return 'Email không hợp lệ.';
    if (this.data.users().some(x => x.email.toLowerCase() === e.toLowerCase() && x.id !== this.user()?.id)) return 'Email đã được sử dụng.';
    return '';
  }

  save(): void {
    this.submitted.set(true);
    const u = this.user();
    if (!u || this.emailError()) return;
    this.data.updateUser(u.id, { firstName: this.firstName.trim(), lastName: this.lastName.trim(), email: this.email.trim().toLowerCase(), langKey: this.langKey }, u.login);
    this.toast.success('Đã lưu thông tin cá nhân');
  }

  async copyKey(key: string): Promise<void> {
    if (await copyText(key)) this.toast.success('Đã sao chép API key');
  }
}
