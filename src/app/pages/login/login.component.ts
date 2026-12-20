import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, IconComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly mode = signal<'login' | 'forgot' | 'sent'>('login');

  username = '';
  password = '';
  rememberMe = true;
  email = '';
  readonly showPwd = signal(false);
  readonly error = signal<string | null>(null);
  readonly loading = signal(false);
  readonly submitted = signal(false);

  /** POST /api/authenticate */
  submit(): void {
    this.submitted.set(true);
    if (!this.username.trim() || !this.password || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    setTimeout(() => {
      const err = this.auth.login(this.username, this.password, this.rememberMe);
      this.loading.set(false);
      if (err) {
        this.error.set(err);
        return;
      }
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      this.router.navigateByUrl(returnUrl && returnUrl !== '/' ? returnUrl : this.auth.homeUrl());
    }, 400);
  }

  /** POST /api/account/reset-password/init */
  requestReset(): void {
    this.submitted.set(true);
    if (!this.validEmail() || this.loading()) return;
    this.loading.set(true);
    setTimeout(() => {
      this.loading.set(false);
      this.mode.set('sent');
    }, 500);
  }

  validEmail(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim());
  }

  go(mode: 'login' | 'forgot'): void {
    this.mode.set(mode);
    this.error.set(null);
    this.submitted.set(false);
  }
}
