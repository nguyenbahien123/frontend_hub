import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import { CA_PROVIDERS, RmsCertInfo, copyText } from '../../core/models';
import { SignApiService } from '../../core/sign-api.service';
import { ToastService } from '../../core/toast.service';
import { BreadcrumbComponent } from '../../shared/breadcrumb.component';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { LookupAuth, LookupAuthComponent, lookupAuthValid } from './lookup-auth.component';

/** Tra cứu chứng thư số: POST /sign_v2/get_certificate */
@Component({
  selector: 'app-certificates',
  standalone: true,
  imports: [FormsModule, BreadcrumbComponent, IconComponent, ModalComponent, LookupAuthComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Tra cứu' }, { label: 'Chứng thư số' }]" />

    <section class="rs-card">
      <div class="rs-card-head">
        <div>
          <h1>Tra cứu chứng thư số</h1>
          <div class="sub">Lấy danh sách chứng thư số của người ký tại nhà cung cấp.</div>
        </div>
      </div>

      <form (ngSubmit)="search()" novalidate>
        <app-lookup-auth [(value)]="auth" [showErrors]="submitted()" />
        <div class="row g-3 mt-0">
          <div class="col-md-6 col-xl-6">
            <label class="form-label" for="serial">Số serial</label>
            <input id="serial" name="serial" class="form-control" [(ngModel)]="serial" placeholder="Để trống để lấy tất cả chứng thư" autocomplete="off" />
          </div>
        </div>
        <div class="rs-card-foot">
          <button type="button" class="btn btn-default" (click)="reset()">Đặt lại</button>
          <button type="submit" class="btn btn-primary" [disabled]="loading()">
            <app-icon name="search" [size]="16" /> {{ loading() ? 'Đang tra cứu…' : 'Tra cứu' }}
          </button>
        </div>
      </form>
    </section>

    @if (error()) {
      <div class="notice error mb-4"><app-icon name="alert" [size]="16" /> {{ error() }}</div>
    }

    @if (certs(); as list) {
      <section class="rs-card">
        <div class="rs-card-head">
          <div>
            <h2>Kết quả</h2>
            <div class="sub">{{ list.length }} chứng thư · Mã giao dịch <span class="code">{{ transactionId() }}</span></div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table-rs">
            <thead>
              <tr>
                <th>Số serial</th>
                <th>Cert ID</th>
                <th>Credential ID</th>
                <th>Nơi cấp</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (c of list; track c.serial_number) {
                <tr>
                  <td class="code strong text-nowrap">{{ c.serial_number }}</td>
                  <td class="text-nowrap">{{ c.cert_id }}</td>
                  <td class="code text-nowrap">{{ c.credential_id }}</td>
                  <td class="ellipsis" [title]="c.issuerDN">{{ c.issuerDN }}</td>
                  <td class="actions">
                    <button type="button" class="icon-btn sm" (click)="viewing.set(c)" title="Xem chi tiết" aria-label="Xem chi tiết"><app-icon name="eye" [size]="16" /></button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty-state">Không tìm thấy chứng thư số nào.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    @if (viewing(); as c) {
      <app-modal title="Chi tiết chứng thư số" size="lg" (closed)="viewing.set(null)">
        <dl class="dl mb-4">
          <dt>Số serial</dt>
          <dd class="code">{{ c.serial_number }}</dd>
          <dt>Cert ID</dt>
          <dd>{{ c.cert_id }}</dd>
          <dt>Credential ID</dt>
          <dd class="code">{{ c.credential_id }}</dd>
          <dt>Nơi cấp</dt>
          <dd>{{ c.issuerDN }}</dd>
        </dl>
        @for (b of blobs(c); track b.label) {
          <div class="mb-3">
            <div class="d-flex align-items-center justify-content-between mb-1">
              <label class="form-label m-0">{{ b.label }}</label>
              <button type="button" class="link-btn small-rs" (click)="copy(b.value, b.label)"><app-icon name="copy" [size]="14" /> Sao chép</button>
            </div>
            <textarea class="form-control code" rows="3" readonly [value]="b.value"></textarea>
          </div>
        }
        <div footer>
          <button type="button" class="btn btn-default" (click)="viewing.set(null)">Đóng</button>
        </div>
      </app-modal>
    }
  `,
})
export class CertificatesComponent {
  private readonly api = inject(SignApiService);
  private readonly session = inject(AuthService);
  private readonly toast = inject(ToastService);

  auth: LookupAuth = this.empty();
  serial = '';
  readonly submitted = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly certs = signal<RmsCertInfo[] | null>(null);
  readonly transactionId = signal('');
  readonly viewing = signal<RmsCertInfo | null>(null);

  private empty(): LookupAuth {
    return { sp_id: this.session.currentUser()?.login ?? '', sp_password: '', ca_name: CA_PROVIDERS[0].key, user_id: '' };
  }

  async search(): Promise<void> {
    this.submitted.set(true);
    if (!lookupAuthValid(this.auth) || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    const res = await this.api.getCertificate({
      sp_id: this.auth.sp_id.trim(),
      sp_password: this.auth.sp_password,
      ca_name: this.auth.ca_name,
      user_id: this.auth.user_id.trim(),
      serial_number: this.serial.trim() || undefined,
    });
    this.loading.set(false);
    if (res.status_code !== 200 || !res.data) {
      this.certs.set(null);
      this.error.set(`Tra cứu không thành công (${res.status_code}): ${res.message}`);
      return;
    }
    this.transactionId.set(res.data.transaction_id);
    this.certs.set(res.data.user_certificates);
  }

  blobs(c: RmsCertInfo): { label: string; value: string }[] {
    return [
      { label: 'Dữ liệu chứng thư', value: c.cert_data },
      { label: 'Chứng thư CA', value: c.chain_data?.ca_cert ?? '' },
      { label: 'Chứng thư gốc', value: c.chain_data?.root_cert ?? '' },
    ];
  }

  async copy(value: string, label: string): Promise<void> {
    if (await copyText(value)) this.toast.success('Đã sao chép', label);
  }

  reset(): void {
    this.auth = this.empty();
    this.serial = '';
    this.submitted.set(false);
    this.error.set(null);
    this.certs.set(null);
  }
}
