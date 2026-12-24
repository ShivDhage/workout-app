import { ActionSheetIOS } from 'react-native';

import type { MenuItem } from './menu';

export type { MenuItem };

export function showMenu(title: string, items: MenuItem[]) {
  const destructive = items.findIndex((i) => i.destructive);
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...items.map((i) => i.label), 'Cancel'],
      cancelButtonIndex: items.length,
      destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
    },
    (index) => items[index]?.onPress(),
  );
}
