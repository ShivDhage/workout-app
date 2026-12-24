import * as ImageManipulator from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Linking, TurboModuleRegistry, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { pngSize } from '@/domain/story';

const APP_ID = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID ?? '';

async function sizeOf(uri: string) {
  return pngSize((await new File(uri).bytes()).slice(0, 24));
}

/** Captures the view as a PNG and checks the pixel size, resizing if the screen scale rounded it off. */
export async function capture(
  view: RefObject<ComponentRef<typeof View> | null>,
  width: number,
  height: number,
): Promise<string> {
  let uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  if (!uri.startsWith('file:')) uri = `file://${uri}`;
  const size = await sizeOf(uri);
  if (size?.width !== width || size.height !== height) {
    const fixed = await ImageManipulator.manipulateAsync(uri, [{ resize: { width, height } }], {
      format: ImageManipulator.SaveFormat.PNG,
    });
    uri = fixed.uri;
    const after = await sizeOf(uri);
    if (after?.width !== width || after.height !== height)
      throw new Error(`The image came out ${after?.width} × ${after?.height}.`);
  }
  return uri;
}

export async function saveImages(uris: string[]) {
  const permission = await requestPermissionsAsync(true);
  if (!permission.granted) throw new Error('Allow adding to Photos in the Settings app to save images.');
  for (const uri of uris) await Asset.create(uri);
}

export async function shareImage(uri: string) {
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}

/** Needs a Facebook App ID, a build that contains react-native-share (not Expo Go) and Instagram. */
export async function instagramAvailable(): Promise<boolean> {
  if (!APP_ID || !TurboModuleRegistry.get('RNShare')) return false;
  try {
    return await Linking.canOpenURL('instagram-stories://share');
  } catch {
    return false;
  }
}

export async function shareToInstagram(uri: string, sticker: boolean) {
  // Loaded only here, because requiring it throws where the native part is missing.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { default: Share, Social } = require('react-native-share');
  await Share.shareSingle({
    social: Social.InstagramStories,
    appId: APP_ID,
    ...(sticker
      ? { stickerImage: uri, backgroundTopColor: '#111015', backgroundBottomColor: '#111015' }
      : { backgroundImage: uri }),
  });
}
