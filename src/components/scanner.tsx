import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import { useRef } from 'react';
import { Linking } from 'react-native';

import { tap } from '@/platform/haptics';
import { Button, Empty, Screen } from '@/ui/controls';

/** Reads codes with the camera. `onScan` returns true once it has what it needs. */
export function Scanner({ types, onScan }: { types: BarcodeType[]; onScan: (text: string) => boolean }) {
  const [permission, ask] = useCameraPermissions();
  const done = useRef(false);
  const last = useRef('');
  if (!permission) return null;
  if (!permission.granted)
    return (
      <Screen>
        <Empty icon="camera" title="Camera needed" text="It is only used to read the code.">
          <Button
            kind="primary"
            label={permission.canAskAgain ? 'Allow the camera' : 'Open Settings'}
            onPress={() => (permission.canAskAgain ? ask() : Linking.openSettings())}
          />
        </Empty>
      </Screen>
    );
  return (
    <CameraView
      style={{ flex: 1 }}
      facing="back"
      barcodeScannerSettings={{ barcodeTypes: types }}
      onBarcodeScanned={({ data }) => {
        if (done.current || data === last.current) return;
        last.current = data;
        tap();
        done.current = onScan(data);
      }}
    />
  );
}
