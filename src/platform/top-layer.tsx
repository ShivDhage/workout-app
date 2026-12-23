import type { ReactNode } from 'react';

/** Android and web: nothing special is needed to draw over screens. */
export function TopLayer({ children }: { children: ReactNode }) {
  return children;
}
