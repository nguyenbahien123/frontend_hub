import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { CA_PROVIDERS } from '../../core/models';

export interface LookupAuth {
  sp_id: string;
  sp_password: string;
  ca_name: string;
  user_id: string;
}

export function lookupAuthValid(a: LookupAuth): boolean {
  return !!(a.sp_id.trim() && a.sp_password && a.ca_name && a.user_id.trim());
}

/** Các trường bắt buộc chung của request tra cứu: sp_id, sp_password, ca_name, user_id */
@Component({
  selector: 'app-lookup-auth',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="row g-3">
      <div class="col-md-6 col-xl-3">
        <label class="form-label" for="l-sp">Tên đăng nhập <span class="req">*</span></label>
        <input id="l-sp" class="form-control" [class.is-invalid]="showErrors() && !value().sp_id.trim()" [ngModel]="value().sp_id" (ngModelChange)="patch({ sp_id: $event })" autocomplete="off" />
      </div>
      <div class="col-md-6 col-xl-3">
        <label class="form-label" for="l-pwd">Mật khẩu <span class="req">*</span></label>
        <input id="l-pwd" type="password" class="form-control" [class.is-invalid]="showErrors() && !value().sp_password" [ngModel]="value().sp_password" (ngModelChange)="patch({ sp_password: $event })" placeholder="Mật khẩu tài khoản Hub" autocomplete="new-password" />
      </div>
      <div class="col-md-6 col-xl-3">
        <label class="form-label" for="l-ca">Nhà cung cấp chữ ký số <span class="req">*</span></label>
        <select id="l-ca" class="form-select" [class.is-invalid]="showErrors() && !value().ca_name" [ngModel]="value().ca_name" (ngModelChange)="patch({ ca_name: $event })">
          <option value="" disabled>Chọn nhà cung cấp</option>
          @for (ca of providers; track ca.key) {
            <option [value]="ca.key">{{ ca.label }}</option>
          }
        </select>
      </div>
      <div class="col-md-6 col-xl-3">
        <label class="form-label" for="l-user">Tài khoản Remote Signing <span class="req">*</span></label>
        <input id="l-user" class="form-control" [class.is-invalid]="showErrors() && !value().user_id.trim()" [ngModel]="value().user_id" (ngModelChange)="patch({ user_id: $event })" placeholder="Số CCCD, MST hoặc mã người dùng" autocomplete="off" />
      </div>
    </div>
  `,
})
export class LookupAuthComponent {
  readonly value = model.required<LookupAuth>();
  readonly showErrors = input(false);
  readonly providers = CA_PROVIDERS;

  patch(p: Partial<LookupAuth>): void {
    this.value.update(v => ({ ...v, ...p }));
  }
}
