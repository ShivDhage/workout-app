import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { routePaths } from '@/domain/activity';
import type { RoutePoint } from '@/domain/diary';
import { Text } from '@/ui/text';
import { RADIUS, useTheme } from '@/ui/theme';

/** The shape of the route, north up. Drawn on the phone, so it needs no map service and no connection. */
export function RouteMap({ route, height = 240 }: { route: RoutePoint[]; height?: number }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const drawn = width > 0 ? routePaths(route, width, height, 28) : null;
  return (
    <View
      accessible
      accessibilityLabel="Your route"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        height,
        borderRadius: RADIUS.panel,
        backgroundColor: colors.panel,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
      {drawn ? (
        <Svg width={width} height={height}>
          {drawn.paths.map((d, i) => (
            <Path
              key={i}
              d={d}
              stroke={colors.data.effort}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
          <Circle
            cx={drawn.start.x}
            cy={drawn.start.y}
            r={7}
            fill={colors.data.good}
            stroke={colors.panel}
            strokeWidth={2}
          />
          <Circle cx={drawn.end.x} cy={drawn.end.y} r={7} fill={colors.text} stroke={colors.panel} strokeWidth={2} />
        </Svg>
      ) : (
        <Text quiet>Your route appears here.</Text>
      )}
    </View>
  );
}
