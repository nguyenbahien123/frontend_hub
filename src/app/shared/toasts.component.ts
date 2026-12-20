import { Component, inject } from '@angular/core';

import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-toasts',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast-x" [class.error]="t.type === 'error'" [class.info]="t.type === 'info'">
          <app-icon class="ic" [name]="t.type === 'error' ? 'x-circle' : t.type === 'info' ? 'info' : 'check-circle'" [size]="20" />
          <div class="flex-grow-1">
            <div class="t">{{ t.title }}</div>
            @if (t.message) {
              <div class="m">{{ t.message }}</div>
            }
          </div>
          <button type="button" class="icon-btn sm" style="margin:-6px -6px 0 0" (click)="toast.dismiss(t.id)"><app-icon name="x" [size]="14" /></button>
        </div>
      }
    </div>
  `,
})
export class ToastsComponent {
  readonly toast = inject(ToastService);
}
