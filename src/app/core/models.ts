// Model bám đúng DTO/JSON của backend remotesigning-hub.
// Tên trường snake_case giữ nguyên như @JsonProperty ở backend để sau này ghép API thật không phải đổi.

export type Role = 'ROLE_ADMIN' | 'ROLE_USER';
export type LangKey = 'vi' | 'en';

/** AdminUserDTO (+ password chỉ dùng trong bản demo, backend thật lưu hash) */
export interface HubUser {
  id: number;
  login: string;
  password: string;
  firstName: string;
  lastName: string;
  email: string;
  imageUrl: string | null;
  activated: boolean;
  langKey: LangKey;
  createdBy: string;
  createdDate: string;
  lastModifiedBy: string;
  lastModifiedDate: string;
  apiKey: string;
  authorities: Role[];
}

/** Trường được phép sort ở GET /api/admin/users (ALLOWED_ORDERED_PROPERTIES) */
export type UserSortField = 'login' | 'lastName' | 'email' | 'activated' | 'createdDate';

/** Entity CaProvider (bảng ca_provider) */
export interface CaProvider {
  id: number;
  name: string;
  taxCode: string;
  contact: string;
  phone: string;
  email: string;
  username: string;
  password: string;
  domain: string;
  caKey: string;
  neacKey: string;
  requestCount: number;
  maxFilesQuantity: number;
  createdBy: string;
  createdDate: string;
  lastModifiedBy: string;
  lastModifiedDate: string;
}

/** NEACProvidersResponse của POST /sign_v2/get_providers */
export interface ProviderInfo {
  ca_name: string | null;
  name: string | null;
  maxFilesQuantity: number | null;
}

/** Response chung của /sign_v2 và /sign_pdf (BaseAPIRespone) */
export interface ApiResponse<T> {
  status_code: number;
  message: string;
  data: T | null;
}

/** Enum CaProviderKey */
export const CA_PROVIDERS: { key: string; label: string }[] = [
  { key: 'easy-ca', label: 'EasyCA' },
  { key: 'misa-ca', label: 'MISA-CA' },
  { key: 'viettel-ca', label: 'Viettel-CA' },
  { key: 'vnpt-ca', label: 'VNPT-CA' },
  { key: 'fpt-ca', label: 'FPT-CA' },
  { key: 'bkav-ca', label: 'BKAV-CA' },
  { key: 'cmc-ca', label: 'CMC-CA' },
  { key: 'vnpay-ca', label: 'VNPAY-CA' },
  { key: 'trust-ca', label: 'TRUST-CA' },
  { key: 'intrust-ca', label: 'INTRUST-CA' },
];

/** CertFilterRequest */
export interface CertFilterRequest {
  sp_id: string;
  sp_password: string;
  user_id: string;
  ca_name: string;
  serial_number?: string;
}

/** RmsCertInfo */
export interface RmsCertInfo {
  serial_number: string;
  credential_id: string;
  cert_id: string;
  cert_data: string;
  chain_data: { ca_cert: string; root_cert: string } | null;
  issuerDN: string;
}

/** CertificateResponse */
export interface CertificateResponse {
  transaction_id: string;
  user_certificates: RmsCertInfo[];
}

/** SignFile */
export interface SignFile {
  doc_id: string;
  data_to_be_signed: string;
  file_type: string;
  sign_type: string;
  time_stamp?: string;
}

/** SignRequest */
export interface SignRequest extends CertFilterRequest {
  sign_files: SignFile[];
  url_callback?: string;
  signAlgorithm?: string;
  hashAlgorithm?: string;
}

/** SignResponse */
export interface SignResponse {
  transaction_id: string;
}

/** SignResultRequest / PdfSignStatusRequest */
export interface StatusRequest {
  sp_id: string;
  sp_password: string;
  user_id: string;
  ca_name: string;
  transaction_id: string;
}

/** SignResultResponse */
export interface SignResultResponse {
  transaction_id: string;
  signatures: { doc_id: string; signature_value: string; transaction_id: string }[] | null;
  status_code: number;
  message: string;
}

/** PdfSignaturePositionVM */
export interface SignaturePosition {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** PdfSignRequest */
export interface PdfSignRequest extends CertFilterRequest {
  doc_id: string;
  file_data: string;
  url_callback?: string;
  reason?: string;
  location?: string;
  signature_position?: SignaturePosition;
}

/** Response của POST /sign_pdf/sign */
export interface PdfSignResponse {
  transaction_id: string;
  doc_id: string;
}

/** PdfSignStatusDTO */
export interface PdfSignStatus {
  transaction_id: string;
  doc_id: string;
  signed_file: string | null;
  status_code: number;
  message: string;
}

export const ROLE_LABEL: Record<Role, string> = {
  ROLE_ADMIN: 'Quản trị viên',
  ROLE_USER: 'Người dùng',
};

export const LANG_LABEL: Record<LangKey, string> = {
  vi: 'Tiếng Việt',
  en: 'English',
};

export function fullName(u: Pick<HubUser, 'firstName' | 'lastName'> | null | undefined): string {
  if (!u) return '';
  return `${u.lastName ?? ''} ${u.firstName ?? ''}`.trim();
}

export function initials(u: Pick<HubUser, 'firstName' | 'lastName' | 'login'> | null | undefined): string {
  if (!u) return '?';
  const name = fullName(u) || u.login;
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function maskSecret(value: string, visible = 4): string {
  if (!value) return '';
  if (value.length <= visible * 2) return '•'.repeat(value.length);
  return value.slice(0, visible) + '•'.repeat(12) + value.slice(-visible);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  const mb = n / 1024 / 1024;
  return `${Number.isInteger(mb) ? mb : mb.toFixed(2)} MB`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
