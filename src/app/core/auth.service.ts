import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { DataService } from './data.service';
import { HubUser } from './models';

const SESSION_KEY = 'remotesigning-hub.session';

/** Giả lập POST /api/authenticate và GET /api/account. Tài khoản demo: admin/admin, user/user */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly data = inject(DataService);
  private readonly router = inject(Router);

  private readonly sessionLogin = signal<string | null>(localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY));

  readonly currentUser = computed<HubUser | null>(() => {
    const login = this.sessionLogin();
    return login ? (this.data.users().find(u => u.login === login) ?? null) : null;
  });
  readonly isLoggedIn = computed(() => !!this.currentUser()?.activated);
  readonly isAdmin = computed(() => !!this.currentUser()?.authorities.includes('ROLE_ADMIN'));

  login(username: string, password: string, rememberMe: boolean): string | null {
    const user = this.data.findUser(username);
    if (!user || user.password !== password) return 'Tên đăng nhập hoặc mật khẩu không đúng.';
    if (!user.activated) return 'Tài khoản chưa được kích hoạt.';

    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    (rememberMe ? localStorage : sessionStorage).setItem(SESSION_KEY, user.login);
    this.sessionLogin.set(user.login);
    return null;
  }

  logout(): void {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    this.sessionLogin.set(null);
    this.router.navigateByUrl('/login');
  }

  homeUrl(): string {
    return '/sign/pdf';
  }
}
