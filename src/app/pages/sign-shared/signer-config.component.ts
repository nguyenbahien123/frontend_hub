import { Component, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { CA_PROVIDERS, RmsCertInfo } from '../../core/models';
import { SignApiService } from '../../core/sign-api.service';
import { IconComponent } from '../../shared/icon.component';

export interface SignerConfig {
  sp_id: string;
  sp_password: string;
  ca_name: string;
  user_id: string;
  serial_number: string;
}

export function signerConfigValid(c: SignerConfig): boolean {
  return !!(c.sp_id.trim() && c.sp_password && c.ca_name && c.user_id.trim() && c.serial_number);
}

/**
 * Phần "Cấu hình ký số" dùng chung cho Ký PDF và Ký hash:
 * tài khoản tích hợp (sp_id/sp_password), nhà cung cấp (ca_name), người ký (user_id)
 * và chứng thư (serial_number) lấy qua POST /sign_v2/get_certificate.
 */
@Component({
  selector: 'app-signer-config',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="section-title">Tài khoản tích hợp</div>
    <div class="row g-3">
      <div class="col-sm-6">
        <label class="form-label" for="sp_id">Tên đăng nhập <span class="req">*</span></label>
        <input id="sp_id" class="form-control" [class.is-invalid]="showErrors() && !config().sp_id.trim()" [ngModel]="config().sp_id" (ngModelChange)="patch({ sp_id: $event })" [disabled]="disabled()" autocomplete="off" />
      </div>
      <div class="col-sm-6">
        <label class="form-label" for="sp_password">Mật khẩu <span class="req">*</span></label>
        <input id="sp_password" type="password" class="form-control" [class.is-invalid]="showErrors() && !config().sp_password" [ngModel]="config().sp_password" (ngModelChange)="patch({ sp_password: $event })" [disabled]="disabled()" placeholder="Mật khẩu tài khoản Hub" autocomplete="new-password" />
      </div>
    </div>

    <div class="divider"></div>

    <div class="section-title">Người ký</div>
    <div class="mb-3">
      <label class="form-label" for="ca_name">Nhà cung cấp chữ ký số <span class="req">*</span></label>
      <select id="ca_name" class="form-select" [class.is-invalid]="showErrors() && !config().ca_name" [ngModel]="config().ca_name" (ngModelChange)="changeSigner({ ca_name: $event })" [disabled]="disabled()">
        <option value="" disabled>Chọn nhà cung cấp</option>
        @for (ca of providers; track ca.key) {
          <option [value]="ca.key">{{ ca.label }}</option>
        }
      </select>
    </div>
    <div class="mb-3">
      <label class="form-label" for="user_id">Tài khoản Remote Signing <span class="req">*</span></label>
      <div class="d-flex gap-2">
        <input id="user_id" class="form-control" [class.is-invalid]="showErrors() && !config().user_id.trim()" [ngModel]="config().user_id" (ngModelChange)="changeSigner({ user_id: $event })" [disabled]="disabled()" placeholder="Số CCCD, MST hoặc mã người dùng" autocomplete="off" />
        <button type="button" class="btn btn-default text-nowrap" (click)="loadCerts()" [disabled]="disabled() || loading()">
          <app-icon name="search" [size]="16" /> {{ loading() ? 'Đang tìm…' : 'Tìm chứng thư' }}
        </button>
      </div>
    </div>

    <label class="form-label">Chứng thư số <span class="req">*</span></label>
    @if (certError()) {
      <div class="notice error"><app-icon name="alert" [size]="16" /> {{ certError() }}</div>
    } @else if (certs() === null) {
      <div class="cert-empty" [class.invalid]="showErrors() && !config().serial_number">Nhập tài khoản Remote Signing rồi bấm <b>Tìm chứng thư</b>.</div>
    } @else if (certs()!.length === 0) {
      <div class="cert-empty">Không tìm thấy chứng thư số nào của người ký này.</div>
    } @else {
      <div class="d-flex flex-column gap-2">
        @for (c of certs(); track c.serial_number) {
          <label class="choice" [class.on]="c.serial_number === config().serial_number">
            <input class="form-check-input mt-1" type="radio" name="cert" [checked]="c.serial_number === config().serial_number" (change)="patch({ serial_number: c.serial_number })" [disabled]="disabled()" />
            <span class="min-w-0">
              <span class="t code d-block">{{ c.serial_number }}</span>
              <span class="d d-block">{{ c.issuerDN }}</span>
            </span>
          </label>
        }
      </div>
    }
  `,
  styles: `
    .cert-empty {
      border: 1px dashed var(--rs-border);
      border-radius: 0.5rem;
      padding: 0.75rem 0.875rem;
      color: var(--rs-muted);
      font-size: 0.8125rem;
      b { color: var(--rs-heading); font-weight: 600; }
      &.invalid { border-color: var(--rs-danger); }
    }
    .min-w-0 { min-width: 0; }
  `,
})
export class SignerConfigComponent {
  private readonly api = inject(SignApiService);

  readonly config = model.required<SignerConfig>();
  readonly showErrors = input(false);
  readonly disabled = input(false);

  readonly providers = CA_PROVIDERS;
  readonly certs = signal<RmsCertInfo[] | null>(null);
  readonly loading = signal(false);
  readonly certError = signal<string | null>(null);

  patch(p: Partial<SignerConfig>): void {
    this.config.update(c => ({ ...c, ...p }));
  }

  /** Đổi CA hoặc người ký thì danh sách chứng thư cũ không còn đúng */
  changeSigner(p: Partial<SignerConfig>): void {
    this.patch({ ...p, serial_number: '' });
    this.certs.set(null);
    this.certError.set(null);
  }

  /** POST /sign_v2/get_certificate */
  async loadCerts(): Promise<void> {
    const c = this.config();
    if (!c.ca_name || !c.user_id.trim()) {
      this.certError.set('Chọn nhà cung cấp và nhập tài khoản Remote Signing trước.');
      return;
    }
    this.loading.set(true);
    this.certError.set(null);
    const res = await this.api.getCertificate({ sp_id: c.sp_id.trim(), sp_password: c.sp_password, user_id: c.user_id.trim(), ca_name: c.ca_name });
    this.loading.set(false);
    if (res.status_code !== 200 || !res.data) {
      this.certs.set(null);
      this.certError.set(`Không lấy được chứng thư: ${res.message}`);
      return;
    }
    const list = res.data.user_certificates;
    this.certs.set(list);
    this.patch({ serial_number: list.length === 1 ? list[0].serial_number : '' });
  }

  reset(): void {
    this.certs.set(null);
    this.certError.set(null);
  }
}
