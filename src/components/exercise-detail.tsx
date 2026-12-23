import { View } from 'react-native';

import type { Exercise } from '@/domain/types';
import { Text } from '@/ui/text';
import { FONTS, useTheme } from '@/ui/theme';

import { Demo } from './demo';
import { MuscleMap } from './muscle-map';

export const CUE_LABELS = { setup: 'Set up', move: 'Move', breathe: 'Breathe', avoid: 'Avoid' } as const;

/** Demo, muscle map, cues and pinned note. */
export function ExerciseDetail({ exercise }: { exercise: Exercise }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <Demo exercise={exercise} />
      <MuscleMap primary={exercise.primaryMuscles} secondary={exercise.secondaryMuscles} />
      {exercise.cues ? (
        <View style={{ gap: 6 }}>
          {(Object.keys(CUE_LABELS) as (keyof typeof CUE_LABELS)[]).map((key) =>
            exercise.cues?.[key] ? (
              <Text key={key}>
                <Text style={{ fontFamily: FONTS.bold }}>{CUE_LABELS[key]} </Text>
                {exercise.cues[key]}
              </Text>
            ) : null,
          )}
        </View>
      ) : (
        exercise.instructions !== '' && <Text>{exercise.instructions}</Text>
      )}
      {exercise.pinnedNote !== '' && (
        <View style={{ backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12 }}>
          <Text>
            <Text style={{ fontFamily: FONTS.bold }}>Pinned note </Text>
            {exercise.pinnedNote}
          </Text>
        </View>
      )}
    </View>
  );
}
