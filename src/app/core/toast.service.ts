import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  readonly toasts = signal<Toast[]>([]);

  success(title: string, message?: string): void {
    this.push({ type: 'success', title, message });
  }

  error(title: string, message?: string): void {
    this.push({ type: 'error', title, message });
  }

  info(title: string, message?: string): void {
    this.push({ type: 'info', title, message });
  }

  dismiss(id: number): void {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }

  private push(t: Omit<Toast, 'id'>): void {
    const id = ++this.seq;
    this.toasts.update(list => [...list, { ...t, id }]);
    setTimeout(() => this.dismiss(id), 4000);
  }
}
