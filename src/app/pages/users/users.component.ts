import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { HubUser, LANG_LABEL, LangKey, ROLE_LABEL, Role, UserSortField, copyText, fullName, initials, maskSecret } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BreadcrumbComponent } from '../../shared/breadcrumb.component';
import { DropdownComponent } from '../../shared/dropdown.component';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { PagerComponent } from '../../shared/pager.component';

interface UserForm {
  id: number | null;
  login: string;
  password: string;
  lastName: string;
  firstName: string;
  email: string;
  langKey: LangKey;
  activated: boolean;
  authorities: Role[];
}

/** Constants.LOGIN_REGEX của backend (bản rút gọn) */
const LOGIN_RE = /^[_.@A-Za-z0-9-]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Quản lý người dùng: GET/POST/PUT/DELETE /api/admin/users, GET /api/authorities */
@Component({
  selector: 'app-users',
  standalone: true,
  imports: [DatePipe, FormsModule, BreadcrumbComponent, IconComponent, ModalComponent, PagerComponent, DropdownComponent],
  templateUrl: './users.component.html',
})
export class UsersComponent {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly roleLabel = ROLE_LABEL;
  readonly langLabel = LANG_LABEL;
  readonly fullName = fullName;
  readonly initials = initials;
  readonly noErrors: Record<string, string> = {};
  readonly mask = maskSecret;
  readonly authorities = this.data.authorities();
  readonly me = computed(() => this.auth.currentUser()?.login);

  // ----- danh sách -----
  readonly page = signal(1);
  readonly size = signal(10);
  readonly sort = signal<UserSortField>('createdDate');
  readonly dir = signal<'asc' | 'desc'>('desc');
  readonly result = computed(() => this.data.queryUsers(this.page(), this.size(), this.sort(), this.dir()));

  sortBy(field: UserSortField): void {
    if (this.sort() === field) this.dir.set(this.dir() === 'asc' ? 'desc' : 'asc');
    else {
      this.sort.set(field);
      this.dir.set('asc');
    }
    this.page.set(1);
  }

  sortIcon(field: UserSortField): string {
    if (this.sort() !== field) return 'selector';
    return this.dir() === 'asc' ? 'chevron-up' : 'chevron-down';
  }

  // ----- xem -----
  readonly viewing = signal<HubUser | null>(null);
  readonly showKey = signal(false);

  view(u: HubUser): void {
    this.showKey.set(false);
    this.viewing.set(u);
  }

  async copyKey(key: string): Promise<void> {
    if (await copyText(key)) this.toast.success('Đã sao chép API key');
  }

  // ----- tạo / sửa -----
  readonly form = signal<UserForm | null>(null);
  readonly submitted = signal(false);
  readonly showPwd = signal(false);

  openCreate(): void {
    this.submitted.set(false);
    this.showPwd.set(false);
    this.form.set({ id: null, login: '', password: '', lastName: '', firstName: '', email: '', langKey: 'vi', activated: true, authorities: ['ROLE_USER'] });
  }

  openEdit(u: HubUser): void {
    this.submitted.set(false);
    this.form.set({
      id: u.id,
      login: u.login,
      password: '',
      lastName: u.lastName,
      firstName: u.firstName,
      email: u.email,
      langKey: u.langKey,
      activated: u.activated,
      authorities: [...u.authorities],
    });
  }

  toggleRole(f: UserForm, r: Role): void {
    f.authorities = f.authorities.includes(r) ? f.authorities.filter(x => x !== r) : [...f.authorities, r];
  }

  errors(f: UserForm): Record<string, string> {
    const e: Record<string, string> = {};
    const login = f.login.trim();
    if (!login) e['login'] = 'Vui lòng nhập tên đăng nhập.';
    else if (login.length > 50 || !LOGIN_RE.test(login)) e['login'] = 'Tối đa 50 ký tự, chỉ gồm chữ, số và . _ @ -';
    else if (this.data.users().some(u => u.login.toLowerCase() === login.toLowerCase() && u.id !== f.id)) e['login'] = 'Tên đăng nhập đã tồn tại.';
    if (f.id === null && (f.password.length < 4 || f.password.length > 100)) e['password'] = 'Mật khẩu từ 4 đến 100 ký tự.';
    if (f.lastName.length > 50) e['lastName'] = 'Tối đa 50 ký tự.';
    if (f.firstName.length > 50) e['firstName'] = 'Tối đa 50 ký tự.';
    const email = f.email.trim();
    if (!email) e['email'] = 'Vui lòng nhập email.';
    else if (email.length < 5 || email.length > 254 || !EMAIL_RE.test(email)) e['email'] = 'Email không hợp lệ.';
    else if (this.data.users().some(u => u.email.toLowerCase() === email.toLowerCase() && u.id !== f.id)) e['email'] = 'Email đã được sử dụng.';
    if (!f.authorities.length) e['authorities'] = 'Chọn ít nhất một quyền.';
    return e;
  }

  save(confirmed = false): void {
    const f = this.form();
    if (!f) return;
    this.submitted.set(true);
    if (Object.keys(this.errors(f)).length) return;
    // Tắt kích hoạt một tài khoản đang hoạt động: hỏi xác nhận trước khi lưu
    const current = f.id === null ? null : this.data.users().find(u => u.id === f.id);
    if (!confirmed && current?.activated && !f.activated) {
      this.deactivating.set(current);
      return;
    }
    const by = this.me() ?? 'admin';
    const body = {
      login: f.login.trim().toLowerCase(),
      lastName: f.lastName.trim(),
      firstName: f.firstName.trim(),
      email: f.email.trim().toLowerCase(),
      langKey: f.langKey,
      activated: f.activated,
      authorities: f.authorities,
    };
    if (f.id === null) {
      this.data.createUser({ ...body, password: f.password }, by);
      this.sort.set('createdDate');
      this.dir.set('desc');
      this.page.set(1);
      this.toast.success('Đã tạo tài khoản', body.login);
    } else {
      this.data.updateUser(f.id, body, by);
      this.toast.success('Đã cập nhật tài khoản', body.login);
    }
    this.form.set(null);
  }

  // ----- kích hoạt (PUT /api/admin/users) -----
  setActivated(u: HubUser, activated: boolean): void {
    this.data.updateUser(u.id, { activated }, this.me() ?? 'admin');
    this.toast.success(activated ? 'Đã kích hoạt tài khoản' : 'Đã vô hiệu hoá tài khoản', u.login);
  }

  // ----- vô hiệu hoá (cần xác nhận) -----
  readonly deactivating = signal<HubUser | null>(null);

  confirmDeactivate(): void {
    const u = this.deactivating();
    if (!u) return;
    this.deactivating.set(null);
    // Xác nhận đến từ form chỉnh sửa thì lưu cả form, còn không thì chỉ tắt kích hoạt
    if (this.form()?.id === u.id) this.save(true);
    else this.setActivated(u, false);
  }

  // ----- xoá -----
  readonly deleting = signal<HubUser | null>(null);

  confirmDelete(): void {
    const u = this.deleting();
    if (!u) return;
    this.data.deleteUser(u.id);
    this.deleting.set(null);
    if (this.result().content.length === 0 && this.page() > 1) this.page.update(p => p - 1);
    this.toast.success('Đã xoá tài khoản', u.login);
  }
}
