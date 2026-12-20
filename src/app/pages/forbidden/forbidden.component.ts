import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-forbidden',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="rs-card text-center mx-auto" style="max-width: 520px; margin-top: 8vh; padding: 2.75rem 2rem">
      <div class="confirm justify-content-center mb-3"><span class="ic"><app-icon name="lock" [size]="20" /></span></div>
      <div class="text-muted-rs small-rs fw-semibold mb-1">Lỗi 403</div>
      <h1 class="fs-5 fw-semibold mb-2">Bạn không có quyền truy cập trang này</h1>
      <p class="text-muted-rs mb-4">
        Chức năng chỉ dành cho tài khoản có quyền Quản trị viên. Liên hệ quản trị viên nếu bạn cần được cấp quyền.
      </p>
      <div class="d-flex gap-2 justify-content-center">
        <a [routerLink]="auth.homeUrl()" class="btn btn-primary">Về trang chủ</a>
        <button type="button" class="btn btn-default" (click)="auth.logout()">Đăng nhập tài khoản khác</button>
      </div>
    </div>
  `,
})
export class ForbiddenComponent {
  readonly auth = inject(AuthService);
}
