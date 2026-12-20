import { Component, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { AuthService } from '../../core/auth.service';
import { CA_PROVIDERS, SignaturePosition, formatBytes } from '../../core/models';
import { MAX_PDF_BYTES, SignApiService } from '../../core/sign-api.service';
import { ToastService } from '../../core/toast.service';
import { BreadcrumbComponent } from '../../shared/breadcrumb.component';
import { IconComponent } from '../../shared/icon.component';
import { SignPhase, SignProgressComponent } from '../sign-shared/sign-progress.component';
import { SignerConfig, SignerConfigComponent, signerConfigValid } from '../sign-shared/signer-config.component';

const POLL_MS = 2000;
const POLL_LIMIT_MS = 120000;

@Component({
  selector: 'app-sign-pdf',
  standalone: true,
  imports: [FormsModule, IconComponent, BreadcrumbComponent, SignerConfigComponent, SignProgressComponent],
  templateUrl: './sign-pdf.component.html',
  styleUrl: '../sign-shared/sign.scss',
})
export class SignPdfComponent implements OnDestroy {
  private readonly api = inject(SignApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly signerCmp = viewChild(SignerConfigComponent);

  readonly maxSize = formatBytes(MAX_PDF_BYTES);

  // ----- tài liệu -----
  readonly file = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);
  readonly dragOver = signal(false);
  private objectUrl: string | null = null;
  readonly previewUrl = signal<SafeResourceUrl | null>(null);
  docId = '';
  reason = '';
  location = '';

  // ----- cấu hình -----
  readonly signer = signal<SignerConfig>(this.emptySigner());
  readonly showPosition = signal(false);
  position: SignaturePosition = { page: 1, x: 36, y: 36, width: 180, height: 60 };
  urlCallback = '';
  readonly showAdvanced = signal(false);

  // ----- giao dịch -----
  readonly submitted = signal(false);
  readonly phase = signal<SignPhase | null>(null);
  readonly failedAt = signal<'send' | 'wait'>('send');
  readonly message = signal('');
  readonly transactionId = signal('');
  readonly signedFile = signal<string | null>(null);
  readonly polling = signal(false);
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollStarted = 0;

  readonly busy = computed(() => this.phase() !== null);
  readonly fileSize = computed(() => (this.file() ? formatBytes(this.file()!.size) : ''));
  readonly caLabel = computed(() => CA_PROVIDERS.find(c => c.key === this.signer().ca_name)?.label ?? '');

  private emptySigner(): SignerConfig {
    return { sp_id: this.auth.currentUser()?.login ?? '', sp_password: '', ca_name: '', user_id: '', serial_number: '' };
  }

  // ---------------- tài liệu ----------------
  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) this.setFile(f);
  }

  onPick(e: Event): void {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) this.setFile(f);
    input.value = '';
  }

  private setFile(f: File): void {
    this.fileError.set(null);
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
      this.fileError.set('Chỉ hỗ trợ tệp PDF.');
      return;
    }
    if (f.size === 0 || f.size > MAX_PDF_BYTES) {
      this.fileError.set(`Tệp phải lớn hơn 0 và không quá ${this.maxSize}.`);
      return;
    }
    this.revokePreview();
    this.objectUrl = URL.createObjectURL(f);
    this.previewUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl + '#toolbar=0&navpanes=0'));
    this.file.set(f);
    this.docId = f.name.replace(/\.pdf$/i, '').replace(/[^\w.-]+/g, '_').slice(0, 60);
  }

  removeFile(): void {
    this.revokePreview();
    this.file.set(null);
    this.docId = '';
  }

  private revokePreview(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.previewUrl.set(null);
  }

  private readBase64(f: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
      r.onerror = () => reject(r.error);
      r.readAsDataURL(f);
    });
  }

  // ---------------- ký ----------------
  canSubmit(): boolean {
    const p = this.position;
    const posOk = !this.showPosition() || (p.page >= 1 && p.width > 0 && p.height > 0 && p.x >= 0 && p.y >= 0);
    return !!this.file() && !!this.docId.trim() && signerConfigValid(this.signer()) && posOk;
  }

  /** POST /sign_pdf/sign */
  async submit(): Promise<void> {
    this.submitted.set(true);
    if (!this.canSubmit() || this.busy()) return;
    const s = this.signer();
    this.phase.set('sending');
    this.message.set('');
    const res = await this.api.signPdf({
      sp_id: s.sp_id.trim(),
      sp_password: s.sp_password,
      user_id: s.user_id.trim(),
      ca_name: s.ca_name,
      serial_number: s.serial_number,
      doc_id: this.docId.trim(),
      file_data: await this.readBase64(this.file()!),
      reason: this.reason.trim() || undefined,
      location: this.location.trim() || undefined,
      url_callback: this.urlCallback.trim() || undefined,
      signature_position: this.showPosition() ? { ...this.position } : undefined,
    });
    if (res.status_code !== 200 || !res.data) {
      this.fail('send', res.message);
      return;
    }
    this.transactionId.set(res.data.transaction_id);
    this.phase.set('waiting');
    this.startPolling();
  }

  /** POST /sign_pdf/get_status, lặp lại tới khi có kết quả */
  startPolling(): void {
    this.pollStarted = Date.now();
    this.polling.set(true);
    this.poll();
  }

  private poll(): void {
    this.pollTimer = setTimeout(async () => {
      const s = this.signer();
      const res = await this.api.getPdfStatus({
        sp_id: s.sp_id.trim(),
        sp_password: s.sp_password,
        user_id: s.user_id.trim(),
        ca_name: s.ca_name,
        transaction_id: this.transactionId(),
      });
      if (this.phase() !== 'waiting') return;
      if (res.status_code === 200 && res.data?.signed_file) {
        this.signedFile.set(res.data.signed_file);
        this.phase.set('done');
        this.polling.set(false);
        this.toast.success('Ký tài liệu thành công', this.docId);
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

  download(): void {
    const b64 = this.signedFile();
    if (!b64) return;
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.docId.trim() || 'document'}_signed.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Quay lại form, giữ nguyên dữ liệu đã nhập */
  backToEdit(): void {
    this.stopPolling();
    this.phase.set(null);
  }

  reset(): void {
    this.stopPolling();
    this.removeFile();
    this.reason = '';
    this.location = '';
    this.urlCallback = '';
    this.position = { page: 1, x: 36, y: 36, width: 180, height: 60 };
    this.showPosition.set(false);
    this.signer.set(this.emptySigner());
    this.signerCmp()?.reset();
    this.submitted.set(false);
    this.fileError.set(null);
    this.phase.set(null);
    this.transactionId.set('');
    this.signedFile.set(null);
  }

  private stopPolling(): void {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
    this.polling.set(false);
  }

  ngOnDestroy(): void {
    this.stopPolling();
    this.revokePreview();
  }
}
