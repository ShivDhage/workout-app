import type { bodyMap } from '@/domain/muscles';

export type BodyFigureProps = {
  side: 'front' | 'back';
  data: ReturnType<typeof bodyMap>;
  /** One colour per intensity, from 1. */
  colors: string[];
  fill: string;
  /** Drawn height. The width is half of it. */
  height?: number;
};
