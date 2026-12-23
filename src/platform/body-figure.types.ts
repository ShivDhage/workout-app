import type { bodyMap } from '@/domain/muscles';

export type BodyFigureProps = {
  side: 'front' | 'back';
  data: ReturnType<typeof bodyMap>;
  colors: [string, string];
  fill: string;
};
