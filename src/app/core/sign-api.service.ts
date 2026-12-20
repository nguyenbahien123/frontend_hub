import { Injectable, inject } from '@angular/core';

import { DataService } from './data.service';
import { mulberry32, randB64, randHex, randUuid } from './mock-data';
import {
  ApiResponse,
  CA_PROVIDERS,
  CertFilterRequest,
  CertificateResponse,
  PdfSignRequest,
  PdfSignResponse,
  PdfSignStatus,
  ProviderInfo,
  RmsCertInfo,
  SignRequest,
  SignResponse,
  SignResultResponse,
  StatusRequest,
} from './models';

export const MAX_PDF_BYTES = 25 * 1024 * 1024;

/** Thời gian giả lập người ký xác nhận trên ứng dụng của nhà cung cấp CA */
const CONFIRM_DELAY_MS = 6000;
const PENDING_KEY = 'remotesigning-hub.transactions';

/** PDF một trang tối giản, dùng làm tệp đã ký cho giao dịch giả */
function samplePdf(docId: string): string {
  const text = `BT /F1 18 Tf 72 760 Td (${docId} - SIGNED DEMO) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return btoa(out);
}

interface PendingTx {
  kind: 'hash' | 'pdf';
  createdAt: number;
  userId: string;
  caName: string;
  docIds: string[];
  fileData?: string;
}

/**
 * Giả lập /sign_v2/* và /sign_pdf/* của remotesigning-hub.
 * Request/response đúng tên trường JSON của backend, bọc trong { status_code, message, data }.
 * Ghép backend thật: đổi phần thân mỗi hàm thành http.post(url, body).
 */
@Injectable({ providedIn: 'root' })
export class SignApiService {
  private readonly data = inject(DataService);
  private readonly pending = new Map<string, PendingTx>(this.loadPending());
  private readonly rng = mulberry32(Date.now() & 0xffffffff);

  /** POST /sign_v2/get_providers */
  getProviders(): Promise<ApiResponse<ProviderInfo[]>> {
    return this.reply(() => this.ok((this.data.providers() ?? []).map(p => ({ ca_name: p.neacKey, name: p.name, maxFilesQuantity: p.maxFilesQuantity }))), 250);
  }

  /** POST /sign_v2/get_certificate */
  getCertificate(req: CertFilterRequest): Promise<ApiResponse<CertificateResponse>> {
    return this.reply(() => {
      const err = this.validateBase(req);
      if (err) return err;
      let certs = this.certsOf(req.user_id, req.ca_name);
      if (req.serial_number) certs = certs.filter(c => c.serial_number === req.serial_number);
      return this.ok({ transaction_id: randUuid(this.rng), user_certificates: certs });
    });
  }

  /** POST /sign_v2/sign */
  signHash(req: SignRequest): Promise<ApiResponse<SignResponse>> {
    return this.reply(() => {
      const err = this.validateBase(req);
      if (err) return err;
      if (!req.sign_files?.length) return this.fail(400, 'sign_files is empty');
      for (const f of req.sign_files) {
        if (!f.doc_id) return this.fail(400, 'doc_id is blank');
        if (!f.data_to_be_signed) return this.fail(400, 'data_to_be_signed is blank');
      }
      const id = randUuid(this.rng);
      this.remember(id, { kind: 'hash', createdAt: Date.now(), userId: req.user_id, caName: req.ca_name, docIds: req.sign_files.map(f => f.doc_id) });
      return this.ok({ transaction_id: id });
    });
  }

  /** POST /sign_v2/get_status */
  getHashStatus(req: StatusRequest): Promise<ApiResponse<SignResultResponse>> {
    return this.reply(() => {
      const err = this.validateStatus(req);
      if (err) return err;
      const tx = this.pending.get(req.transaction_id) ?? this.archived(req.transaction_id, 'hash');
      if (!tx || tx.kind !== 'hash') return this.fail(404, 'transaction_id not found');
      const done = Date.now() - tx.createdAt >= CONFIRM_DELAY_MS;
      const body: SignResultResponse = {
        transaction_id: randUuid(this.rng),
        signatures: done ? tx.docIds.map(doc_id => ({ doc_id, signature_value: randB64(this.rng, 344), transaction_id: req.transaction_id })) : null,
        status_code: done ? 200 : 202,
        message: done ? 'SUCCESS' : 'Đang chờ người ký xác nhận trên ứng dụng của nhà cung cấp',
      };
      return { status_code: body.status_code, message: body.message, data: body };
    });
  }

  /** POST /sign_pdf/sign */
  signPdf(req: PdfSignRequest): Promise<ApiResponse<PdfSignResponse>> {
    return this.reply(() => {
      const err = this.validateBase(req);
      if (err) return err;
      if (!req.doc_id) return this.fail(400, 'doc_id is blank');
      if (!req.file_data) return this.fail(400, 'file_data is blank');
      if (Math.floor((req.file_data.length * 3) / 4) > MAX_PDF_BYTES) return this.fail(400, 'file_data exceeds 25MB');
      const id = randUuid(this.rng);
      this.remember(id, { kind: 'pdf', createdAt: Date.now(), userId: req.user_id, caName: req.ca_name, docIds: [req.doc_id], fileData: req.file_data });
      return this.ok({ transaction_id: id, doc_id: req.doc_id });
    }, 900);
  }

  /** POST /sign_pdf/get_status */
  getPdfStatus(req: StatusRequest): Promise<ApiResponse<PdfSignStatus>> {
    return this.reply(() => {
      const err = this.validateStatus(req);
      if (err) return err;
      const tx = this.pending.get(req.transaction_id) ?? this.archived(req.transaction_id, 'pdf');
      if (!tx || tx.kind !== 'pdf') return this.fail(404, 'transaction_id not found');
      const done = Date.now() - tx.createdAt >= CONFIRM_DELAY_MS;
      const body: PdfSignStatus = {
        transaction_id: req.transaction_id,
        doc_id: tx.docIds[0],
        // Bản demo trả lại chính tệp gốc; backend thật trả PDF đã nhúng chữ ký
        signed_file: done ? (tx.fileData ?? null) : null,
        status_code: done ? 200 : 202,
        message: done ? 'SUCCESS' : 'Đang chờ người ký xác nhận trên ứng dụng của nhà cung cấp',
      };
      return { status_code: body.status_code, message: body.message, data: body };
    });
  }

  // ---------------- helpers ----------------

  /** Giữ giao dịch trong sessionStorage để màn Tra cứu trạng thái tìm lại được (trừ nội dung tệp) */
  private remember(id: string, tx: PendingTx): void {
    this.pending.set(id, tx);
    try {
      const list = [...this.pending.entries()].slice(-30).map(([k, v]) => [k, { ...v, fileData: v.fileData && v.fileData.length < 2_000_000 ? v.fileData : undefined }]);
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(list));
    } catch {
      /* bỏ qua */
    }
  }

  private loadPending(): [string, PendingTx][] {
    try {
      return JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? '[]');
    } catch {
      return [];
    }
  }

  /** Mã giao dịch không phát sinh trong phiên này: coi là giao dịch cũ đã hoàn tất (dữ liệu giả) */
  private archived(id: string, kind: 'hash' | 'pdf'): PendingTx | undefined {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.trim())) return undefined;
    const doc = 'DOC-' + id.replace(/-/g, '').slice(0, 6).toUpperCase();
    return { kind, createdAt: 0, userId: '', caName: '', docIds: kind === 'hash' ? [doc, doc + '-2'] : [doc], fileData: kind === 'pdf' ? samplePdf(doc) : undefined };
  }

  private validateBase(req: CertFilterRequest): ApiResponse<never> | null {
    if (!req.sp_id) return this.fail(401, 'sp_id is blank');
    if (!req.sp_password) return this.fail(401, 'sp_password is blank');
    if (!req.user_id) return this.fail(400, 'user_id is blank');
    if (!req.ca_name) return this.fail(400, 'ca_name is blank');
    if (!CA_PROVIDERS.some(c => c.key === req.ca_name)) return this.fail(400, 'ca_name is not support');
    return this.authenticate(req.sp_id, req.sp_password);
  }

  private validateStatus(req: StatusRequest): ApiResponse<never> | null {
    const err = this.validateBase(req);
    if (err) return err;
    if (!req.transaction_id) return this.fail(400, 'transaction_id is blank');
    return null;
  }

  /** userService.isAuthenticate(sp_id, sp_password): sp_id/sp_password là tài khoản trên Hub */
  private authenticate(spId: string, spPassword: string): ApiResponse<never> | null {
    const u = this.data.findUser(spId);
    if (!u || u.password !== spPassword || !u.activated) return this.fail(401, 'Bad credentials');
    return null;
  }

  /** Chứng thư giả, cố định theo user_id + ca_name */
  private certsOf(userId: string, caName: string): RmsCertInfo[] {
    let seed = 0;
    for (const ch of userId + caName) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    const rng = mulberry32(seed);
    const ca = CA_PROVIDERS.find(c => c.key === caName)?.label ?? caName;
    const count = 1 + Math.floor(rng() * 2);
    return Array.from({ length: count }, (_, i) => ({
      serial_number: randHex(rng, 32).toUpperCase(),
      credential_id: randUuid(rng),
      cert_id: `${userId}-${i + 1}`,
      cert_data: randB64(rng, 120),
      chain_data: { ca_cert: randB64(rng, 60), root_cert: randB64(rng, 60) },
      issuerDN: `CN=${ca} Demo CA, O=${ca}, C=VN`,
    }));
  }

  private ok<T>(data: T): ApiResponse<T> {
    return { status_code: 200, message: 'Success', data };
  }

  private fail(status_code: number, message: string): ApiResponse<never> {
    return { status_code, message, data: null };
  }

  /** Giả lập độ trễ mạng */
  private reply<T>(fn: () => ApiResponse<T>, ms = 500): Promise<ApiResponse<T>> {
    return new Promise(resolve => setTimeout(() => resolve(fn()), ms));
  }
}
