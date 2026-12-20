// Dữ liệu GIẢ cho bản demo. Không có thông tin thật nào ở đây.
import { CaProvider, HubUser, Role } from './models';

export const DB_VERSION = 5;

export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HEX = '0123456789abcdef';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function randHex(rng: () => number, len: number): string {
  let s = '';
  for (let i = 0; i < len; i++) s += HEX[Math.floor(rng() * 16)];
  return s;
}

export function randB64(rng: () => number, len: number): string {
  let s = '';
  for (let i = 0; i < len - 1; i++) s += B64[Math.floor(rng() * 64)];
  return s + '=';
}

export function randUuid(rng: () => number): string {
  const h = randHex(rng, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const daysAgo = (now: Date, d: number, h = 9) => {
  const x = new Date(now);
  x.setDate(x.getDate() - d);
  x.setHours(h, 15, 0, 0);
  return x.toISOString();
};

// [login, password, Họ và tên đệm, Tên, quyền, kích hoạt, ngôn ngữ, tạo cách đây (ngày)]
const USER_SEED: [string, string, string, string, Role[], boolean, 'vi' | 'en', number][] = [
  ['admin', 'admin', 'Quản trị', 'Hệ thống', ['ROLE_ADMIN', 'ROLE_USER'], true, 'vi', 420],
  ['user', 'user', 'Nguyễn Văn', 'An', ['ROLE_USER'], true, 'vi', 300],
  ['easyinvoice_api', 'Demo@123', 'Tích hợp', 'EasyInvoice', ['ROLE_USER'], true, 'vi', 280],
  ['easybooks_api', 'Demo@123', 'Tích hợp', 'EasyBooks', ['ROLE_USER'], true, 'vi', 260],
  ['easypos_api', 'Demo@123', 'Tích hợp', 'EasyPOS', ['ROLE_USER'], true, 'vi', 210],
  ['etax_partner', 'Demo@123', 'Đối tác', 'eTax', ['ROLE_USER'], true, 'vi', 190],
  ['his_hospital', 'Demo@123', 'Bệnh viện', 'HIS Demo', ['ROLE_USER'], true, 'vi', 150],
  ['tranthib', 'Demo@123', 'Trần Thị', 'Bình', ['ROLE_ADMIN', 'ROLE_USER'], true, 'vi', 140],
  ['levanc', 'Demo@123', 'Lê Văn', 'Cường', ['ROLE_USER'], true, 'vi', 120],
  ['phamthid', 'Demo@123', 'Phạm Thị', 'Dung', ['ROLE_USER'], true, 'en', 95],
  ['hoangvane', 'Demo@123', 'Hoàng Văn', 'Em', ['ROLE_USER'], false, 'vi', 80],
  ['dothiphuong', 'Demo@123', 'Đỗ Thị', 'Phương', ['ROLE_USER'], true, 'vi', 60],
  ['vuvangiang', 'Demo@123', 'Vũ Văn', 'Giang', ['ROLE_USER'], true, 'vi', 41],
  ['buithihoa', 'Demo@123', 'Bùi Thị', 'Hoa', ['ROLE_USER'], false, 'vi', 30],
  ['demo_sign', 'Demo@123', 'Tài khoản', 'Demo ký số', ['ROLE_USER'], true, 'vi', 14],
  ['test_partner', 'Demo@123', 'Đối tác', 'Thử nghiệm', ['ROLE_USER'], false, 'en', 5],
];

export function seedUsers(now = new Date()): HubUser[] {
  const rng = mulberry32(20261220);
  return USER_SEED.map(([login, password, lastName, firstName, authorities, activated, langKey, created], i) => ({
    id: i + 1,
    login,
    password,
    firstName,
    lastName,
    email: `${login.replace(/_/g, '.')}@example.com`,
    imageUrl: null,
    activated,
    langKey,
    apiKey: randHex(rng, 32),
    authorities,
    createdBy: i === 0 ? 'system' : i < 8 ? 'admin' : 'tranthib',
    createdDate: daysAgo(now, created, 8 + (i % 8)),
    lastModifiedBy: i === 0 ? 'system' : 'admin',
    lastModifiedDate: daysAgo(now, Math.max(0, Math.floor(created / 3)), 14),
  }));
}

// Theo bảng ca_provider ở môi trường dev: get_providers trả name, neac_key (ca_name), max_files_quantity.
// [tên, neac_key, max_files_quantity] — null giữ nguyên như DB
const PROVIDER_SEED: [string, string | null, number | null][] = [
  ['EASYCA', null, null],
  ['Bkav CA', 'bkav-ca', 10],
  ['Viettel CA', 'viettel-ca', 100],
  ['VNPT CA', 'vnpt-ca', 10],
  ['VNPAY CA', 'vnpay-ca', 100],
  ['Easy CA', 'easy-ca', 10],
  ['TrustCA', 'trust-ca', 100],
  ['Misa CA', 'misa-ca', 100],
  ['IntrustCA', 'intrust-ca', 100],
  ['CMC CA', 'cmc-ca', 100],
  ['Ca2 CA', 'ca2-ca', 10],
  ['FPT CA', 'fpt-ca', 10],
  ['MATBAO CA', 'matbao_ca', 10],
  ['MATBAO CA', 'matbao-ca', 5],
];

export function seedProviders(now = new Date()): CaProvider[] {
  return PROVIDER_SEED.map(([name, neacKey, maxFiles], i) => ({
    id: i === 0 ? 1 : 133 + i,
    name,
    caKey: '',
    neacKey: neacKey as string,
    taxCode: '',
    contact: '',
    phone: '',
    email: '',
    username: '',
    password: '',
    domain: '',
    requestCount: 0,
    maxFilesQuantity: maxFiles as number,
    createdBy: 'system',
    createdDate: daysAgo(now, 400 - i * 20),
    lastModifiedBy: 'system',
    lastModifiedDate: daysAgo(now, 20 + i * 2),
  }));
}
