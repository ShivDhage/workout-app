import Body from 'react-native-body-highlighter';

import type { BodyFigureProps } from './body-figure.types';

export function BodyFigure({ side, data, colors, fill, height = 180 }: BodyFigureProps) {
  return <Body side={side} data={data} scale={height / 400} colors={colors} defaultFill={fill} border="none" />;
}
