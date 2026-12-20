import { Injectable, computed, signal } from '@angular/core';

import { DB_VERSION, mulberry32, randHex, seedProviders, seedUsers } from './mock-data';
import { CaProvider, HubUser, UserSortField } from './models';

const STORAGE_KEY = 'remotesigning-hub.db';

interface Db {
  version: number;
  users: HubUser[];
  providers: CaProvider[];
}

export interface Page<T> {
  content: T[];
  totalElements: number;
}

/**
 * Giả lập các API quản lý tài khoản (/api/account, /api/admin/users, /api/authorities).
 * Dữ liệu lưu trong localStorage nên tạo/sửa vẫn còn sau khi F5.
 * Ghép backend thật: thay từng hàm bằng HttpClient, giữ nguyên chữ ký hàm.
 */
@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly db = signal<Db>(this.load());
  private readonly rng = mulberry32(Date.now() & 0xffffffff);

  readonly users = computed(() => this.db().users);
  readonly providers = computed(() => this.db().providers);

  private load(): Db {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Db;
        if (parsed.version === DB_VERSION && Array.isArray(parsed.users) && Array.isArray(parsed.providers)) return parsed;
      }
    } catch {
      /* dữ liệu hỏng -> tạo lại */
    }
    const fresh: Db = { version: DB_VERSION, users: seedUsers(), providers: seedProviders() };
    this.persist(fresh);
    return fresh;
  }

  private persist(db: Db): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      /* hết quota: vẫn chạy trong bộ nhớ */
    }
  }

  private setUsers(fn: (users: HubUser[]) => HubUser[]): void {
    const next = { ...this.db(), users: fn(this.db().users) };
    this.db.set(next);
    this.persist(next);
  }

  private stamp(by: string) {
    return { lastModifiedBy: by, lastModifiedDate: new Date().toISOString() };
  }

  /** GET /api/authorities */
  authorities(): HubUser['authorities'] {
    return ['ROLE_ADMIN', 'ROLE_USER'];
  }

  findUser(login: string): HubUser | undefined {
    const l = login.trim().toLowerCase();
    return this.users().find(u => u.login.toLowerCase() === l);
  }

  /** GET /api/admin/users?page=&size=&sort=field,dir */
  queryUsers(page: number, size: number, sort: UserSortField, dir: 'asc' | 'desc'): Page<HubUser> {
    const sign = dir === 'asc' ? 1 : -1;
    const sorted = [...this.users()].sort((a, b) => {
      const va = a[sort];
      const vb = b[sort];
      if (typeof va === 'boolean' && typeof vb === 'boolean') return (Number(va) - Number(vb)) * sign;
      return String(va ?? '').localeCompare(String(vb ?? ''), 'vi') * sign || a.id - b.id;
    });
    return { content: sorted.slice((page - 1) * size, page * size), totalElements: sorted.length };
  }

  /** POST /api/admin/users */
  createUser(input: Pick<HubUser, 'login' | 'password' | 'firstName' | 'lastName' | 'email' | 'langKey' | 'activated' | 'authorities'>, by: string): HubUser {
    const now = new Date().toISOString();
    const user: HubUser = {
      ...input,
      login: input.login.trim().toLowerCase(),
      id: Math.max(0, ...this.users().map(u => u.id)) + 1,
      imageUrl: null,
      apiKey: randHex(this.rng, 32),
      createdBy: by,
      createdDate: now,
      lastModifiedBy: by,
      lastModifiedDate: now,
    };
    this.setUsers(users => [...users, user]);
    return user;
  }

  /** PUT /api/admin/users/{login} và POST /api/account */
  updateUser(id: number, patch: Partial<HubUser>, by: string): void {
    this.setUsers(users => users.map(u => (u.id === id ? { ...u, ...patch, ...this.stamp(by) } : u)));
  }

  /** DELETE /api/admin/users/{login} */
  deleteUser(id: number): void {
    this.setUsers(users => users.filter(u => u.id !== id));
  }
}
