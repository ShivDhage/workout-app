// Drag to reorder for blocks of different heights. Menus offer Move up and Move down as the alternative.
import { useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { tap } from '@/platform/haptics';

type Block = { key: string; draggable: boolean };

function targetIndex(from: number, offset: number, heights: number[]): number {
  let to = from;
  let travelled = 0;
  const step = offset > 0 ? 1 : -1;
  while (to + step >= 0 && to + step < heights.length) {
    const next = heights[to + step];
    if (Math.abs(offset) < travelled + next / 2) break;
    travelled += next;
    to += step;
  }
  return to;
}

export type Handle = (children: ReactNode) => ReactNode;

function Item({
  active,
  offset,
  index,
  draggable,
  children,
  onHeight,
  onDrop,
}: {
  active: SharedValue<number>;
  offset: SharedValue<number>;
  index: number;
  draggable: boolean;
  children: (handle: Handle | null) => ReactNode;
  onHeight: (h: number) => void;
  onDrop: (translation: number) => void;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: active.get() === index ? offset.get() : 0 }],
    zIndex: active.get() === index ? 1 : 0,
    opacity: active.get() === index ? 0.9 : 1,
  }));
  const pan = usePanGesture({
    runOnJS: true,
    activateAfterLongPress: 150,
    onActivate: () => {
      tap();
      offset.set(0);
      active.set(index);
    },
    onUpdate: (e) => offset.set(e.translationY),
    onDeactivate: (e) => onDrop(e.translationY),
    onFinalize: () => {
      active.set(-1);
      offset.set(0);
    },
  });
  const handle: Handle = (content) => (
    <GestureDetector gesture={pan}>
      <View>{content}</View>
    </GestureDetector>
  );
  return (
    <Animated.View style={style} onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      {children(draggable ? handle : null)}
    </Animated.View>
  );
}

export function DragList<T extends Block>({
  items,
  gap = 10,
  render,
  onMove,
}: {
  items: T[];
  gap?: number;
  render: (item: T, handle: Handle | null) => ReactNode;
  onMove: (key: string, toIndex: number) => void;
}) {
  const heights = useRef<number[]>([]);
  const active = useSharedValue(-1);
  const offset = useSharedValue(0);

  return (
    <View style={{ gap }}>
      {items.map((item, index) => (
        <Item
          key={item.key}
          index={index}
          draggable={item.draggable}
          active={active}
          offset={offset}
          onHeight={(h) => (heights.current[index] = h)}
          onDrop={(translation) => {
            const to = targetIndex(
              index,
              translation,
              items.map((_, i) => (heights.current[i] ?? 0) + gap),
            );
            if (to !== index) onMove(item.key, to);
          }}>
          {(handle) => render(item, handle)}
        </Item>
      ))}
    </View>
  );
}
