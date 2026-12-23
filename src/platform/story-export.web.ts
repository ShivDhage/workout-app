// Image export needs a phone. The browser build only previews the card.
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

const unsupported = async (): Promise<never> => {
  throw new Error('Exporting images works on the phone.');
};
export const capture = (
  _view: RefObject<ComponentRef<typeof View> | null>,
  _width: number,
  _height: number,
): Promise<string> => unsupported();
export const saveImages = (_uris: string[]): Promise<void> => unsupported();
export const shareImage = (_uri: string): Promise<void> => unsupported();
export const instagramAvailable = async () => false;
export const shareToInstagram = (_uri: string, _sticker: boolean): Promise<void> => unsupported();
