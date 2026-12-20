import { Component, OnInit, computed, inject, signal } from '@angular/core';

import { ProviderInfo } from '../../core/models';
import { SignApiService } from '../../core/sign-api.service';
import { BreadcrumbComponent } from '../../shared/breadcrumb.component';
import { IconComponent } from '../../shared/icon.component';
import { PagerComponent } from '../../shared/pager.component';

/** Danh sách nhà cung cấp CA: POST /sign_v2/get_providers (chỉ xem) */
@Component({
  selector: 'app-ca-providers',
  standalone: true,
  imports: [BreadcrumbComponent, IconComponent, PagerComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Tra cứu' }, { label: 'Nhà cung cấp CA' }]" />

    <section class="rs-card">
      <div class="rs-card-head">
        <div>
          <h1>Nhà cung cấp chữ ký số</h1>
          <div class="sub">Các nhà cung cấp đang được cấu hình trên RemoteSigningHub.</div>
        </div>
      </div>

      @if (error()) {
        <div class="notice error"><app-icon name="alert" [size]="16" /> {{ error() }}</div>
      } @else {
        <div class="table-wrap">
          <table class="table-rs">
            <thead>
              <tr>
                <th style="width: 64px">STT</th>
                <th>Tên nhà cung cấp</th>
                <th>Mã CA</th>
                <th class="text-end">Số tệp tối đa mỗi yêu cầu</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr>
                  <td colspan="4" class="empty-state">Đang tải…</td>
                </tr>
              } @else {
                @for (p of pageRows(); track $index; let i = $index) {
                  <tr>
                    <td class="text-muted-rs">{{ (page() - 1) * size() + i + 1 }}</td>
                    <td class="strong">{{ p.name ?? '—' }}</td>
                    <td>@if (p.ca_name) {<span class="tag">{{ p.ca_name }}</span>} @else {<span class="text-muted-rs">—</span>}</td>
                    <td class="text-end">{{ p.maxFilesQuantity ?? '—' }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="empty-state">Chưa có nhà cung cấp nào.</td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <app-pager [total]="providers().length" [(page)]="page" [(size)]="size" />
      }
    </section>
  `,
})
export class CaProvidersComponent implements OnInit {
  private readonly api = inject(SignApiService);

  readonly providers = signal<ProviderInfo[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly size = signal(10);
  /** API trả cả danh sách, phân trang phía giao diện */
  readonly pageRows = computed(() => this.providers().slice((this.page() - 1) * this.size(), this.page() * this.size()));

  async ngOnInit(): Promise<void> {
    const res = await this.api.getProviders();
    this.loading.set(false);
    if (res.status_code !== 200 || !res.data) {
      this.error.set(`Không tải được danh sách (${res.status_code}): ${res.message}`);
      return;
    }
    this.providers.set(res.data);
  }
}
