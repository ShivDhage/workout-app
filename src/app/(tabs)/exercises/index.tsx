import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseList } from '@/components/exercise-list';
import { Button } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function ExercisesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
      <ExerciseList
        onPick={(e) => router.push(`/exercises/${e.id}`)}
        header={
          <View style={{ gap: 10 }}>
            <Text variant="title" accessibilityRole="header">
              Exercises
            </Text>
            <Button icon="plus" label="Create exercise" onPress={() => router.push('/edit-exercise/new')} />
          </View>
        }
      />
    </View>
  );
}
