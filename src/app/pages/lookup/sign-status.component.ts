import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { CA_PROVIDERS, copyText } from '../../core/models';
import { SignApiService } from '../../core/sign-api.service';
import { ToastService } from '../../core/toast.service';
import { BreadcrumbComponent } from '../../shared/breadcrumb.component';
import { IconComponent } from '../../shared/icon.component';
import { LookupAuth, LookupAuthComponent, lookupAuthValid } from './lookup-auth.component';

type Kind = 'hash' | 'pdf';

interface StatusResult {
  kind: Kind;
  status_code: number;
  message: string;
  transaction_id: string;
  signatures: { doc_id: string; signature_value: string }[];
  doc_id: string;
  signed_file: string | null;
}

/** Tra cứu trạng thái giao dịch ký: POST /sign_v2/get_status và POST /sign_pdf/get_status */
@Component({
  selector: 'app-sign-status',
  standalone: true,
  imports: [FormsModule, BreadcrumbComponent, IconComponent, LookupAuthComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Tra cứu' }, { label: 'Trạng thái giao dịch' }]" />

    <section class="rs-card">
      <div class="rs-card-head">
        <div>
          <h1>Tra cứu trạng thái giao dịch</h1>
          <div class="sub">Kiểm tra kết quả của một giao dịch ký theo mã giao dịch.</div>
        </div>
      </div>

      <form (ngSubmit)="search()" novalidate>
        <label class="form-label">Loại giao dịch</label>
        <div class="d-flex gap-2 flex-wrap mb-3">
          <label class="choice" [class.on]="kind() === 'hash'">
            <input class="form-check-input mt-1" type="radio" name="kind" [checked]="kind() === 'hash'" (change)="setKind('hash')" />
            <span><span class="t d-block">Ký dữ liệu hash</span><span class="d d-block">Trả về giá trị chữ ký của từng tài liệu</span></span>
          </label>
          <label class="choice" [class.on]="kind() === 'pdf'">
            <input class="form-check-input mt-1" type="radio" name="kind" [checked]="kind() === 'pdf'" (change)="setKind('pdf')" />
            <span><span class="t d-block">Ký tài liệu PDF</span><span class="d d-block">Trả về tệp PDF đã ký</span></span>
          </label>
        </div>

        <app-lookup-auth [(value)]="auth" [showErrors]="submitted()" />

        <div class="row g-3 mt-0">
          <div class="col-md-6">
            <label class="form-label" for="tx">Mã giao dịch <span class="req">*</span></label>
            <input id="tx" name="tx" class="form-control code" [class.is-invalid]="submitted() && !transactionId.trim()" [(ngModel)]="transactionId" placeholder="transaction_id trả về khi gửi yêu cầu ký" autocomplete="off" />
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

    @if (result(); as r) {
      <section class="rs-card">
        <div class="rs-card-head">
          <div>
            <h2>Kết quả</h2>
            <div class="sub">{{ r.kind === 'hash' ? 'Giao dịch ký dữ liệu hash' : 'Giao dịch ký tài liệu PDF' }}</div>
          </div>
          <span class="st" [class.ok]="state() === 'ok'" [class.pending]="state() === 'pending'" [class.fail]="state() === 'fail'">{{ stateLabel() }}</span>
        </div>

        <dl class="dl mb-0">
          <dt>Mã trạng thái</dt>
          <dd>{{ r.status_code }}</dd>
          <dt>Thông báo</dt>
          <dd>{{ r.message }}</dd>
          <dt>Mã giao dịch</dt>
          <dd class="code">{{ r.transaction_id }}</dd>
          @if (r.kind === 'pdf' && r.doc_id) {
            <dt>Mã tài liệu</dt>
            <dd>{{ r.doc_id }}</dd>
          }
        </dl>

        @if (r.kind === 'hash' && r.signatures.length) {
          <div class="divider"></div>
          <div class="section-title">Chữ ký trả về</div>
          <div class="table-wrap">
            <table class="table-rs" style="table-layout: fixed">
              <thead>
                <tr>
                  <th style="width: 180px">Mã tài liệu</th>
                  <th>Giá trị chữ ký</th>
                  <th style="width: 56px"></th>
                </tr>
              </thead>
              <tbody>
                @for (s of r.signatures; track s.doc_id) {
                  <tr>
                    <td class="strong">{{ s.doc_id }}</td>
                    <td><div class="code ellipsis" style="max-width: 100%" [title]="s.signature_value">{{ s.signature_value }}</div></td>
                    <td class="actions">
                      <button type="button" class="icon-btn sm" (click)="copy(s.signature_value)" aria-label="Sao chép"><app-icon name="copy" [size]="15" /></button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (r.kind === 'pdf' && r.signed_file) {
          <div class="rs-card-foot">
            <button type="button" class="btn btn-primary" (click)="download(r)"><app-icon name="download" [size]="16" /> Tải tệp đã ký</button>
          </div>
        }
      </section>
    }
  `,
})
export class SignStatusComponent {
  private readonly api = inject(SignApiService);
  private readonly session = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly kind = signal<Kind>('hash');
  auth: LookupAuth = this.empty();
  transactionId = inject(ActivatedRoute).snapshot.queryParamMap.get('id') ?? '';
  readonly submitted = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<StatusResult | null>(null);

  readonly state = computed(() => {
    const r = this.result();
    if (!r) return null;
    if (r.status_code === 202) return 'pending';
    return r.status_code === 200 && (r.signatures.length || r.signed_file) ? 'ok' : 'fail';
  });
  readonly stateLabel = computed(() => ({ ok: 'Hoàn tất', pending: 'Đang chờ xác nhận', fail: 'Không thành công' })[this.state() ?? 'fail']);

  private empty(): LookupAuth {
    return { sp_id: this.session.currentUser()?.login ?? '', sp_password: '', ca_name: CA_PROVIDERS[0].key, user_id: '' };
  }

  setKind(k: Kind): void {
    this.kind.set(k);
    this.result.set(null);
    this.error.set(null);
  }

  async search(): Promise<void> {
    this.submitted.set(true);
    if (!lookupAuthValid(this.auth) || !this.transactionId.trim() || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    const req = {
      sp_id: this.auth.sp_id.trim(),
      sp_password: this.auth.sp_password,
      ca_name: this.auth.ca_name,
      user_id: this.auth.user_id.trim(),
      transaction_id: this.transactionId.trim(),
    };
    const kind = this.kind();
    if (kind === 'hash') {
      const res = await this.api.getHashStatus(req);
      this.loading.set(false);
      if (!res.data) return this.fail(res.status_code, res.message);
      this.result.set({
        kind,
        status_code: res.status_code,
        message: res.message,
        transaction_id: req.transaction_id,
        signatures: res.data.signatures ?? [],
        doc_id: '',
        signed_file: null,
      });
    } else {
      const res = await this.api.getPdfStatus(req);
      this.loading.set(false);
      if (!res.data) return this.fail(res.status_code, res.message);
      this.result.set({
        kind,
        status_code: res.status_code,
        message: res.message,
        transaction_id: res.data.transaction_id,
        signatures: [],
        doc_id: res.data.doc_id,
        signed_file: res.data.signed_file,
      });
    }
  }

  private fail(code: number, message: string): void {
    this.result.set(null);
    this.error.set(`Tra cứu không thành công (${code}): ${message}`);
  }

  async copy(value: string): Promise<void> {
    if (await copyText(value)) this.toast.success('Đã sao chép chữ ký');
  }

  download(r: StatusResult): void {
    if (!r.signed_file) return;
    const bytes = Uint8Array.from(atob(r.signed_file), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${r.doc_id || 'document'}_signed.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  reset(): void {
    this.auth = this.empty();
    this.transactionId = '';
    this.submitted.set(false);
    this.error.set(null);
    this.result.set(null);
  }
}
