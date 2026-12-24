import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Scanner } from '@/components/scanner';
import { parseWorkouts } from '@/domain/import';
import { Text } from '@/ui/text';

export default function ScanScreen() {
  const router = useRouter();
  const [message, setMessage] = useState('Point the camera at a workout code.');
  return (
    <View style={{ flex: 1, backgroundColor: '#000000' }}>
      <Scanner
        types={['qr']}
        onScan={(text) => {
          // Only text that reads as a workout goes on, and nothing is saved before the preview.
          if (parseWorkouts(text).workouts.length === 0) {
            setMessage('That code is not a workout from this app.');
            return false;
          }
          router.replace({ pathname: '/import', params: { text } });
          return true;
        }}
      />
      <View style={styles.hint}>
        <Text color="#FFFFFF" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 28, backgroundColor: '#000000B3' },
});
