// Bluetooth heart-rate straps. They all speak the same standard service.
import { isRunningInExpoGo } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';
import type { BleManager, Subscription } from 'react-native-ble-plx';

import { parseHeartRate } from '@/domain/heart';

export type Strap = { id: string; name: string };
const SERVICE = '0000180d-0000-1000-8000-00805f9b34fb';
const MEASUREMENT = '00002a37-0000-1000-8000-00805f9b34fb';

export const strapsAvailable = !isRunningInExpoGo();

let manager: BleManager | null = null;
async function ready(): Promise<BleManager> {
  if (!manager) {
    const { BleManager } = await import('react-native-ble-plx');
    manager = new BleManager();
  }
  if (Platform.OS === 'android')
    await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
  const ble = manager;
  // Bluetooth takes a moment to report that it is on.
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => done('Bluetooth did not answer. Try again.'), 8000);
    const sub = ble.onStateChange((state) => {
      if (state === 'PoweredOn') done();
      if (state === 'PoweredOff') done('Turn on Bluetooth and try again.');
      if (state === 'Unauthorized') done('Allow Bluetooth for this app in the Settings app.');
      if (state === 'Unsupported') done('This device has no Bluetooth.');
    }, true);
    function done(problem?: string) {
      clearTimeout(timer);
      // The first state can arrive before `sub` is set.
      setTimeout(() => sub.remove());
      if (problem) reject(new Error(problem));
      else resolve();
    }
  });
  return ble;
}

/** Reports straps as they are found. Returns how to stop looking. */
export async function findStraps(found: (strap: Strap) => void, failed: (why: string) => void): Promise<() => void> {
  const ble = await ready();
  await ble.startDeviceScan([SERVICE], null, (error, device) => {
    if (error) return failed(error.message);
    if (device) found({ id: device.id, name: device.name ?? device.localName ?? 'Heart-rate strap' });
  });
  return () => {
    ble.stopDeviceScan();
  };
}

/** Sends every reading to `beat`. `lost` runs once when the connection ends. Returns how to disconnect. */
export async function listenToStrap(id: string, beat: (bpm: number) => void, lost: () => void): Promise<() => void> {
  const ble = await ready();
  const device = await ble.connectToDevice(id, { timeout: 15_000 });
  await device.discoverAllServicesAndCharacteristics();
  const subs: Subscription[] = [
    device.onDisconnected(() => {
      subs.forEach((s) => s.remove());
      lost();
    }),
    device.monitorCharacteristicForService(SERVICE, MEASUREMENT, (error, value) => {
      const bpm = !error && value?.value ? parseHeartRate(value.value) : null;
      if (bpm) beat(bpm);
    }),
  ];
  return () => {
    subs.forEach((s) => s.remove());
    ble.cancelDeviceConnection(id).catch(() => {});
  };
}
