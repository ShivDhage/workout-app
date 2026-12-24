import { useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { QR_LIMIT, workoutText } from '@/domain/share-text';
import { shareText } from '@/platform/documents';
import { useExercises, useWorkouts } from '@/state/data';
import { Button, Empty, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function QrScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const { width } = useWindowDimensions();
  const workout = workouts?.find((w) => w.id === id);
  if (!workout || !exercises) return null;
  const text = workoutText(workout, exercises);
  const size = Math.min(width - 96, 340);
  return (
    <Screen>
      {new TextEncoder().encode(text).length <= QR_LIMIT ? (
        <>
          <View
            accessible
            accessibilityLabel={`QR code for ${workout.name}`}
            style={{ alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 28, padding: 24 }}>
            <QRCode value={text} size={size} ecl="L" />
          </View>
          <Text variant="heading" style={{ textAlign: 'center' }}>
            {workout.name}
          </Text>
          <Text quiet style={{ textAlign: 'center' }}>
            Scan it in this app with Workouts, plus, Scan a code. It works offline. Your weights and notes are not in
            it.
          </Text>
        </>
      ) : (
        <Empty
          icon="qr"
          title="Too long for a code"
          text="Share it as text instead. It can be pasted into the import."
        />
      )}
      <Button
        icon="share"
        label="Share as text"
        onPress={() => shareText(`${workout.name.replace(/[^\w -]/g, '') || 'workout'}.txt`, text, 'text/plain')}
      />
    </Screen>
  );
}
