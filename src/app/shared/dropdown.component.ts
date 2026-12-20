import { Component, ElementRef, HostListener, OnDestroy, inject, input, signal } from '@angular/core';

/**
 * Menu thả xuống. Menu dùng position: fixed nên không bị cắt trong bảng có thanh cuộn.
 *   <app-dropdown>
 *     <button trigger>...</button>
 *     <div menu><button class="dd-item">...</button></div>
 *   </app-dropdown>
 */
@Component({
  selector: 'app-dropdown',
  standalone: true,
  host: { style: 'display:inline-block' },
  template: `
    <span class="d-inline-flex" (click)="toggle($event)"><ng-content select="[trigger]" /></span>
    @if (open()) {
      <div
        class="dd-menu"
        [style.top.px]="top()"
        [style.bottom.px]="bottom()"
        [style.right.px]="right()"
        [style.min-width.px]="minWidth()"
        (click)="close()"
      >
        <ng-content select="[menu]" />
      </div>
    }
  `,
})
export class DropdownComponent implements OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly minWidth = input<number>(200);

  readonly open = signal(false);
  readonly top = signal<number | null>(null);
  readonly bottom = signal<number | null>(null);
  readonly right = signal<number>(0);

  private readonly onScroll = () => this.close();

  toggle(e: MouseEvent): void {
    if (this.open()) {
      this.close();
      return;
    }
    const trigger = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const openUp = trigger.bottom + 280 > window.innerHeight && trigger.top > 300;
    this.top.set(openUp ? null : trigger.bottom + 6);
    this.bottom.set(openUp ? window.innerHeight - trigger.top + 6 : null);
    this.right.set(Math.max(8, window.innerWidth - trigger.right));
    this.open.set(true);
    document.addEventListener('scroll', this.onScroll, true);
  }

  close(): void {
    this.open.set(false);
    document.removeEventListener('scroll', this.onScroll, true);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.close();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.close();
  }

  ngOnDestroy(): void {
    document.removeEventListener('scroll', this.onScroll, true);
  }
}
