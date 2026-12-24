import type { ReactNode } from 'react';
import { FullWindowOverlay } from 'react-native-screens';

/** Draws above native modals and sheets, which otherwise cover the app's own views. */
export function TopLayer({ children }: { children: ReactNode }) {
  return <FullWindowOverlay>{children}</FullWindowOverlay>;
}
