import { Component, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import { CA_PROVIDERS, SignFile, copyText } from '../../core/models';
import { SignApiService } from '../../core/sign-api.service';
import { ToastService } from '../../core/toast.service';
import { BreadcrumbComponent } from '../../shared/breadcrumb.component';
import { IconComponent } from '../../shared/icon.component';
import { SignPhase, SignProgressComponent } from '../sign-shared/sign-progress.component';
import { SignerConfig, SignerConfigComponent, signerConfigValid } from '../sign-shared/signer-config.component';

const POLL_MS = 2000;
const POLL_LIMIT_MS = 120000;

interface DocRow extends SignFile {
  key: number;
}

@Component({
  selector: 'app-sign-hash',
  standalone: true,
  imports: [FormsModule, IconComponent, BreadcrumbComponent, SignerConfigComponent, SignProgressComponent],
  templateUrl: './sign-hash.component.html',
  styleUrl: '../sign-shared/sign.scss',
})
export class SignHashComponent implements OnDestroy {
  private readonly api = inject(SignApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly signerCmp = viewChild(SignerConfigComponent);

  private seq = 0;
  readonly docs = signal<DocRow[]>([this.newDoc()]);

  readonly signer = signal<SignerConfig>(this.emptySigner());
  readonly showAdvanced = signal(false);
  signAlgorithm = '';
  hashAlgorithm = '';
  urlCallback = '';

  readonly submitted = signal(false);
  readonly phase = signal<SignPhase | null>(null);
  readonly failedAt = signal<'send' | 'wait'>('send');
  readonly message = signal('');
  readonly transactionId = signal('');
  readonly signatures = signal<{ doc_id: string; signature_value: string }[]>([]);
  readonly polling = signal(false);
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollStarted = 0;

  readonly busy = computed(() => this.phase() !== null);
  readonly caLabel = computed(() => CA_PROVIDERS.find(c => c.key === this.signer().ca_name)?.label ?? '');

  private emptySigner(): SignerConfig {
    return { sp_id: this.auth.currentUser()?.login ?? '', sp_password: '', ca_name: '', user_id: '', serial_number: '' };
  }

  private newDoc(): DocRow {
    return { key: ++this.seq, doc_id: '', file_type: '', sign_type: '', data_to_be_signed: '' };
  }

  addDoc(): void {
    this.docs.update(d => [...d, this.newDoc()]);
  }

  removeDoc(key: number): void {
    this.docs.update(d => d.filter(x => x.key !== key));
  }

  docInvalid(d: DocRow): boolean {
    return !d.doc_id.trim() || !d.data_to_be_signed.trim();
  }

  duplicateIds(): boolean {
    const ids = this.docs().map(d => d.doc_id.trim()).filter(Boolean);
    return new Set(ids).size !== ids.length;
  }

  canSubmit(): boolean {
    return this.docs().length > 0 && !this.docs().some(d => this.docInvalid(d)) && !this.duplicateIds() && signerConfigValid(this.signer());
  }

  /** POST /sign_v2/sign */
  async submit(): Promise<void> {
    this.submitted.set(true);
    if (!this.canSubmit() || this.busy()) return;
    const s = this.signer();
    this.phase.set('sending');
    this.message.set('');
    const res = await this.api.signHash({
      sp_id: s.sp_id.trim(),
      sp_password: s.sp_password,
      user_id: s.user_id.trim(),
      ca_name: s.ca_name,
      serial_number: s.serial_number,
      sign_files: this.docs().map(d => ({
        doc_id: d.doc_id.trim(),
        data_to_be_signed: d.data_to_be_signed.trim(),
        file_type: d.file_type.trim(),
        sign_type: d.sign_type.trim(),
      })),
      signAlgorithm: this.signAlgorithm.trim() || undefined,
      hashAlgorithm: this.hashAlgorithm.trim() || undefined,
      url_callback: this.urlCallback.trim() || undefined,
    });
    if (res.status_code !== 200 || !res.data) {
      this.fail('send', res.message);
      return;
    }
    this.transactionId.set(res.data.transaction_id);
    this.phase.set('waiting');
    this.startPolling();
  }

  /** POST /sign_v2/get_status, lặp lại tới khi có chữ ký */
  startPolling(): void {
    this.pollStarted = Date.now();
    this.polling.set(true);
    this.poll();
  }

  private poll(): void {
    this.pollTimer = setTimeout(async () => {
      const s = this.signer();
      const res = await this.api.getHashStatus({
        sp_id: s.sp_id.trim(),
        sp_password: s.sp_password,
        user_id: s.user_id.trim(),
        ca_name: s.ca_name,
        transaction_id: this.transactionId(),
      });
      if (this.phase() !== 'waiting') return;
      if (res.status_code === 200 && res.data?.signatures?.length) {
        this.signatures.set(res.data.signatures);
        this.phase.set('done');
        this.polling.set(false);
        this.toast.success('Ký dữ liệu thành công', `${res.data.signatures.length} chữ ký`);
        return;
      }
      if (res.status_code !== 202) {
        this.fail('wait', res.message);
        return;
      }
      if (Date.now() - this.pollStarted > POLL_LIMIT_MS) {
        this.polling.set(false);
        return;
      }
      this.poll();
    }, POLL_MS);
  }

  private fail(at: 'send' | 'wait', message: string): void {
    this.failedAt.set(at);
    this.message.set(message);
    this.phase.set('failed');
    this.polling.set(false);
  }

  async copy(value: string): Promise<void> {
    if (await copyText(value)) this.toast.success('Đã sao chép chữ ký');
  }

  backToEdit(): void {
    this.stopPolling();
    this.phase.set(null);
  }

  reset(): void {
    this.stopPolling();
    this.docs.set([this.newDoc()]);
    this.signer.set(this.emptySigner());
    this.signerCmp()?.reset();
    this.signAlgorithm = '';
    this.hashAlgorithm = '';
    this.urlCallback = '';
    this.submitted.set(false);
    this.phase.set(null);
    this.transactionId.set('');
    this.signatures.set([]);
  }

  private stopPolling(): void {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
    this.polling.set(false);
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }
}
