import { useMenuStore } from '@/ui/menu-store';

export type MenuItem = { label: string; onPress: () => void; destructive?: boolean };

/** Android and web: our own bottom sheet. */
export function showMenu(title: string, items: MenuItem[]) {
  useMenuStore.open({ title, items });
}
