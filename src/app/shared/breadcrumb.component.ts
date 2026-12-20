import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  label: string;
  link?: string;
}

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="crumbs" aria-label="breadcrumb">
      <a routerLink="/">Trang chủ</a>
      @for (c of items(); track c.label; let last = $last) {
        <span class="sep">/</span>
        @if (c.link && !last) {
          <a [routerLink]="c.link">{{ c.label }}</a>
        } @else {
          <span [class.current]="last">{{ c.label }}</span>
        }
      }
    </nav>
  `,
})
export class BreadcrumbComponent {
  readonly items = input<Crumb[]>([]);
}
