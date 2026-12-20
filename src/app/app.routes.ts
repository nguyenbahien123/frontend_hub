import { Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard } from './core/guards';
import { LayoutComponent } from './layout/layout.component';

const T = (t: string) => `${t} · RemoteSigningHub`;

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: T('Đăng nhập'),
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'sign/pdf' },

      // Ký số: /sign_pdf/* và /sign_v2/*
      {
        path: 'sign/pdf',
        title: T('Ký số PDF'),
        loadComponent: () => import('./pages/sign-pdf/sign-pdf.component').then(m => m.SignPdfComponent),
      },
      {
        path: 'sign/hash',
        title: T('Ký số hash'),
        loadComponent: () => import('./pages/sign-hash/sign-hash.component').then(m => m.SignHashComponent),
      },

      // Quản trị: /api/admin/users
      {
        path: 'admin/users',
        canActivate: [adminGuard],
        title: T('Người dùng'),
        loadComponent: () => import('./pages/users/users.component').then(m => m.UsersComponent),
      },

      // Tra cứu (quản trị): /sign_v2/get_certificate, get_status, get_providers
      {
        path: 'admin/certificates',
        canActivate: [adminGuard],
        title: T('Tra cứu chứng thư số'),
        loadComponent: () => import('./pages/lookup/certificates.component').then(m => m.CertificatesComponent),
      },
      {
        path: 'admin/sign-status',
        canActivate: [adminGuard],
        title: T('Tra cứu trạng thái giao dịch'),
        loadComponent: () => import('./pages/lookup/sign-status.component').then(m => m.SignStatusComponent),
      },
      {
        path: 'admin/ca-providers',
        canActivate: [adminGuard],
        title: T('Nhà cung cấp CA'),
        loadComponent: () => import('./pages/ca-providers/ca-providers.component').then(m => m.CaProvidersComponent),
      },

      // Tài khoản: /api/account
      {
        path: 'account/settings',
        title: T('Thông tin cá nhân'),
        loadComponent: () => import('./pages/profile/profile.component').then(m => m.ProfileComponent),
      },
      {
        path: 'account/password',
        title: T('Đổi mật khẩu'),
        loadComponent: () => import('./pages/change-password/change-password.component').then(m => m.ChangePasswordComponent),
      },
      {
        path: 'forbidden',
        title: T('Không có quyền'),
        loadComponent: () => import('./pages/forbidden/forbidden.component').then(m => m.ForbiddenComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
