// The undo toast and the fallback action sheet, drawn above every screen.
import { createContext, use, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopLayer } from '@/platform/top-layer';

import { Button } from './controls';
import { useMenuStore } from './menu-store';
import { Text } from './text';
import { TOUCH, useTheme } from './theme';

type Toast = { message: string; undo?: () => void };
const ToastContext = createContext<(toast: Toast) => void>(() => {});
export const useToast = () => use(ToastContext);

export function Overlays({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const menu = useSyncExternalStore(useMenuStore.subscribe, useMenuStore.get, useMenuStore.get);

  const show = (next: Toast) => {
    clearTimeout(timer.current);
    setToast(next);
    timer.current = setTimeout(() => setToast(null), 6000);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext value={show}>
      {children}
      {toast && (
        <TopLayer>
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.toast,
              { bottom: insets.bottom + 64, backgroundColor: colors.control, borderColor: colors.border },
            ]}>
            <Text style={{ flex: 1 }}>{toast.message}</Text>
            {toast.undo && (
              <Pressable
                accessibilityRole="button"
                style={styles.undo}
                onPress={() => {
                  toast.undo?.();
                  setToast(null);
                }}>
                <Text variant="label" color={colors.accentText}>
                  Undo
                </Text>
              </Pressable>
            )}
          </View>
        </TopLayer>
      )}
      <Modal visible={menu !== null} transparent animationType="fade" onRequestClose={() => useMenuStore.close()}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          style={styles.backdrop}
          onPress={() => useMenuStore.close()}
        />
        <View style={[styles.sheet, { backgroundColor: colors.panel, paddingBottom: insets.bottom + 12 }]}>
          <Text variant="label" quiet style={{ textAlign: 'center' }}>
            {menu?.title}
          </Text>
          {menu?.items.map((item) => (
            <Button
              key={item.label}
              label={item.label}
              kind={item.destructive ? 'danger' : 'secondary'}
              onPress={() => {
                useMenuStore.close();
                item.onPress();
              }}
            />
          ))}
        </View>
      </Modal>
    </ToastContext>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    maxWidth: 608,
    marginHorizontal: 'auto',
    borderRadius: 26,
    borderWidth: 1,
    boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
    paddingLeft: 16,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH + 4,
    elevation: 4,
  },
  undo: { minHeight: TOUCH, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: '#00000080' },
  sheet: { padding: 16, gap: 8, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
});
