import Body from 'react-native-body-highlighter';

import type { BodyFigureProps } from './body-figure.types';

export function BodyFigure({ side, data, colors, fill }: BodyFigureProps) {
  return <Body side={side} data={data} scale={0.45} colors={colors} defaultFill={fill} border="none" />;
}
