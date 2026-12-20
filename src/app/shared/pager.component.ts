import { DecimalPipe } from '@angular/common';
import { Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';

/**
 * Phân trang kiểu EasySign:
 *   Tổng số: N bản ghi            [10 v] Bản ghi/trang  « ‹ 1 2 3 4 5 … 3943 › »
 */
@Component({
  selector: 'app-pager',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    @if (total() > 0) {
      <div class="pager">
        <div class="total">Tổng số: <b>{{ total() | number: '1.0-0' : 'en-US' }}</b> bản ghi</div>
        <div class="right">
          <label class="size">
            <select class="form-select" [ngModel]="size()" (ngModelChange)="changeSize($event)" aria-label="Số bản ghi mỗi trang">
              @for (s of sizes; track s) {
                <option [ngValue]="s">{{ s }}</option>
              }
            </select>
            Bản ghi/trang
          </label>
          <div class="pages">
            <button class="pg" type="button" [disabled]="page() <= 1" (click)="go(1)" aria-label="Trang đầu">«</button>
            <button class="pg" type="button" [disabled]="page() <= 1" (click)="go(page() - 1)" aria-label="Trang trước">‹</button>
            @for (p of pages(); track $index) {
              @if (p === 0) {
                <span class="gap">…</span>
              } @else {
                <button class="pg" type="button" [class.on]="p === page()" (click)="go(p)">{{ p }}</button>
              }
            }
            <button class="pg" type="button" [disabled]="page() >= pageCount()" (click)="go(page() + 1)" aria-label="Trang sau">›</button>
            <button class="pg" type="button" [disabled]="page() >= pageCount()" (click)="go(pageCount())" aria-label="Trang cuối">»</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class PagerComponent {
  readonly total = input.required<number>();
  readonly page = model<number>(1);
  readonly size = model<number>(10);
  readonly sizes = [10, 20, 50, 100];

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));

  /** 5 trang quanh trang hiện tại; thêm trang đầu/cuối và dấu … (0) khi bị cắt */
  readonly pages = computed(() => {
    const n = this.pageCount();
    const cur = this.page();
    if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
    const start = Math.max(1, Math.min(cur - 2, n - 4));
    const end = start + 4;
    const out: number[] = [];
    if (start > 1) out.push(1);
    if (start > 2) out.push(0);
    for (let p = start; p <= end; p++) out.push(p);
    if (end < n - 1) out.push(0);
    if (end < n) out.push(n);
    return out;
  });

  go(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.pageCount()));
  }

  changeSize(s: number): void {
    this.size.set(s);
    this.page.set(1);
  }
}
