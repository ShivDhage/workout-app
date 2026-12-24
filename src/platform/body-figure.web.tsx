// The library's own component puts touch props on every path, which the browser rejects. Draw its shapes directly.
import { bodyBack } from 'react-native-body-highlighter/dist/assets/bodyBack';
import { bodyFront } from 'react-native-body-highlighter/dist/assets/bodyFront';
import Svg, { Path } from 'react-native-svg';

import type { BodyFigureProps } from './body-figure.types';

export function BodyFigure({ side, data, colors, fill, height = 180 }: BodyFigureProps) {
  const levels = new Map<string, number>(data.map((d) => [d.slug, d.intensity]));
  return (
    <Svg width={height / 2} height={height} viewBox={side === 'front' ? '0 0 724 1448' : '724 0 724 1448'}>
      {(side === 'front' ? bodyFront : bodyBack).flatMap((part) => {
        const level = levels.get(part.slug ?? '');
        const paths = [...(part.path?.common ?? []), ...(part.path?.left ?? []), ...(part.path?.right ?? [])];
        return paths.map((d, i) => <Path key={`${part.slug}-${i}`} d={d} fill={level ? colors[level - 1] : fill} />);
      })}
    </Svg>
  );
}
