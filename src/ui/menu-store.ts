import type { MenuItem } from '@/platform/menu';

export type MenuState = { title: string; items: MenuItem[] } | null;
let state: MenuState = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const useMenuStore = {
  open(next: MenuState) {
    state = next;
    emit();
  },
  close() {
    state = null;
    emit();
  },
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
