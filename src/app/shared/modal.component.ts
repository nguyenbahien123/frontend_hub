import { Component, HostListener, OnDestroy, OnInit, input, output } from '@angular/core';

import { IconComponent } from './icon.component';

/** Các popup đang mở, theo thứ tự mở */
const openStack: ModalComponent[] = [];

/**
 * Popup dùng chung. Cha tự bật/tắt bằng @if:
 *   @if (editing()) { <app-modal title="..." (closed)="editing.set(null)"> ... <div footer>nút</div></app-modal> }
 */
@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="mx-overlay" (mousedown)="onBackdrop($event)">
      <div class="mx-dialog" [class.mx-lg]="size() === 'lg'" [class.mx-sm]="size() === 'sm'" role="dialog" aria-modal="true">
        @if (title()) {
          <div class="mx-header">
            <h5 class="d-flex align-items-center gap-2">@if (icon()) {<app-icon [name]="icon()" [size]="20" [class.text-danger-rs]="danger()" />}{{ title() }}</h5>
            <button type="button" class="icon-btn sm" (click)="closed.emit()" aria-label="Đóng"><app-icon name="x" /></button>
          </div>
        }
        <div class="mx-body"><ng-content /></div>
        <div class="mx-footer"><ng-content select="[footer]" /></div>
      </div>
    </div>
  `,
})
export class ModalComponent implements OnInit, OnDestroy {
  readonly title = input<string>('');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  /** Icon trước tiêu đề, ví dụ 'warning' cho popup xác nhận */
  readonly icon = input<string>('');
  readonly danger = input(false);
  readonly closed = output<void>();

  onBackdrop(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }

  ngOnInit(): void {
    openStack.push(this);
  }

  ngOnDestroy(): void {
    openStack.splice(openStack.indexOf(this), 1);
  }

  /** Esc chỉ đóng popup trên cùng */
  @HostListener('document:keydown.escape')
  onEsc(): void {
    if (openStack[openStack.length - 1] === this) this.closed.emit();
  }
}
