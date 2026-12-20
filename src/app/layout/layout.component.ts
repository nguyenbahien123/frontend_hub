import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthService } from '../core/auth.service';
import { ROLE_LABEL, fullName, initials } from '../core/models';
import { DropdownComponent } from '../shared/dropdown.component';
import { IconComponent } from '../shared/icon.component';

interface MenuItem {
  label: string;
  icon: string;
  link?: string;
  children?: { label: string; link: string }[];
  adminOnly?: boolean;
}

const MENU: MenuItem[] = [
  {
    label: 'Ký số',
    icon: 'pen',
    children: [
      { label: 'Ký tài liệu PDF', link: '/sign/pdf' },
      { label: 'Ký dữ liệu hash', link: '/sign/hash' },
    ],
  },
  {
    label: 'Tra cứu',
    icon: 'search',
    adminOnly: true,
    children: [
      { label: 'Chứng thư số', link: '/admin/certificates' },
      { label: 'Trạng thái giao dịch', link: '/admin/sign-status' },
      { label: 'Nhà cung cấp CA', link: '/admin/ca-providers' },
    ],
  },
  { label: 'Người dùng', icon: 'users', link: '/admin/users', adminOnly: true },
  // Thông tin cá nhân / Đổi mật khẩu nằm ở menu tài khoản góc trên bên phải
];

const SIDEBAR_KEY = 'remotesigning-hub.sidebar';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, DropdownComponent],
  templateUrl: './layout.component.html',
})
export class LayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly collapsed = signal(localStorage.getItem(SIDEBAR_KEY) === 'collapsed');
  private readonly openGroups = signal<Set<string>>(new Set(['Ký số', 'Tra cứu']));

  readonly url = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      map(e => (e as NavigationEnd).urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly menu = computed(() => MENU.filter(m => !m.adminOnly || this.auth.isAdmin()));
  readonly user = this.auth.currentUser;
  readonly displayName = computed(() => fullName(this.user()) || this.user()?.login || '');
  readonly avatar = computed(() => initials(this.user()));
  readonly roleLabel = computed(() => (this.auth.isAdmin() ? ROLE_LABEL.ROLE_ADMIN : ROLE_LABEL.ROLE_USER));

  toggleSidebar(): void {
    this.collapsed.update(v => !v);
    localStorage.setItem(SIDEBAR_KEY, this.collapsed() ? 'collapsed' : 'expanded');
  }

  isOpen(item: MenuItem): boolean {
    return this.openGroups().has(item.label);
  }

  groupActive(item: MenuItem): boolean {
    return !!item.children?.some(c => this.url().startsWith(c.link));
  }

  toggleGroup(item: MenuItem): void {
    if (this.collapsed()) {
      this.toggleSidebar();
      this.openGroups.update(s => new Set(s).add(item.label));
      return;
    }
    this.openGroups.update(s => {
      const next = new Set(s);
      if (next.has(item.label)) next.delete(item.label);
      else next.add(item.label);
      return next;
    });
  }
}
