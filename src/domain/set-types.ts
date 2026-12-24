import type { SetType } from './types';

export const SET_TYPE_NAMES: Record<SetType, string> = {
  working: 'Working set',
  warmup: 'Warm-up set',
  drop: 'Drop set',
  failure: 'To failure',
  amrap: 'As many reps as possible',
  rest_pause: 'Rest-pause',
  myo: 'Myo-reps',
  cluster: 'Cluster set',
};

/** Shown in place of the set number. */
export const SET_TYPE_MARKS: Record<SetType, string | null> = {
  working: null,
  warmup: 'W',
  drop: 'D',
  failure: 'F',
  amrap: 'A',
  rest_pause: 'RP',
  myo: 'M',
  cluster: 'C',
};
