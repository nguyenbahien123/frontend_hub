import { Component, computed, input } from '@angular/core';

import { IconComponent } from '../../shared/icon.component';

export type SignPhase = 'sending' | 'waiting' | 'done' | 'failed';

/** Tiến trình một giao dịch ký: gửi yêu cầu -> chờ người ký xác nhận -> hoàn tất */
@Component({
  selector: 'app-sign-progress',
  standalone: true,
  imports: [IconComponent],
  template: `
    <ol class="steps">
      @for (s of steps(); track s.label) {
        <li [class]="s.state">
          <span class="dot">
            @switch (s.state) {
              @case ('done') { <app-icon name="check" [size]="13" [stroke]="2.5" /> }
              @case ('failed') { <app-icon name="x" [size]="13" [stroke]="2.5" /> }
              @case ('active') { <span class="spin"></span> }
            }
          </span>
          <span>
            <span class="t">{{ s.label }}</span>
            @if (s.note) {
              <span class="d">{{ s.note }}</span>
            }
          </span>
        </li>
      }
    </ol>
  `,
  styles: `
    .steps { list-style: none; margin: 0; padding: 0; }
    li { display: flex; gap: 0.75rem; position: relative; padding-bottom: 1.1rem; }
    li:last-child { padding-bottom: 0; }
    li:not(:last-child)::after {
      content: ''; position: absolute; left: 10px; top: 24px; bottom: 2px; width: 1px; background: var(--rs-border);
    }
    .dot {
      width: 21px; height: 21px; min-width: 21px; border-radius: 50%;
      border: 1px solid var(--rs-border); background: #fff; color: #fff;
      display: inline-flex; align-items: center; justify-content: center; margin-top: 1px;
    }
    .t { display: block; font-weight: 500; color: var(--rs-muted); }
    .d { display: block; font-size: 0.75rem; color: var(--rs-muted); margin-top: 0.1rem; }
    li.done .dot { background: var(--rs-heading); border-color: var(--rs-heading); }
    li.done .t, li.active .t { color: var(--rs-heading); }
    li.failed .dot { background: var(--rs-danger); border-color: var(--rs-danger); }
    li.failed .t { color: var(--rs-danger); }
    li.active .dot { border-color: var(--rs-primary); }
    .spin {
      width: 11px; height: 11px; border-radius: 50%;
      border: 2px solid var(--rs-primary-soft-2); border-top-color: var(--rs-primary);
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class SignProgressComponent {
  readonly phase = input.required<SignPhase>();
  /** Bước bị lỗi khi phase = failed */
  readonly failedAt = input<'send' | 'wait'>('send');
  readonly message = input<string>('');

  readonly steps = computed(() => {
    const p = this.phase();
    const failSend = p === 'failed' && this.failedAt() === 'send';
    const failWait = p === 'failed' && this.failedAt() === 'wait';
    return [
      {
        label: 'Gửi yêu cầu ký',
        state: p === 'sending' ? 'active' : failSend ? 'failed' : 'done',
        note: failSend ? this.message() : '',
      },
      {
        label: 'Chờ người ký xác nhận',
        state: p === 'waiting' ? 'active' : failWait ? 'failed' : p === 'done' ? 'done' : 'todo',
        note: p === 'waiting' ? 'Người ký xác nhận trên ứng dụng của nhà cung cấp chữ ký số.' : failWait ? this.message() : '',
      },
      { label: 'Hoàn tất', state: p === 'done' ? 'done' : 'todo', note: '' },
    ];
  });
}
