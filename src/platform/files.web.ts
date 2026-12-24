// The browser build is only used for development checks, so it streams instead of storing.
import { photoUrl } from './photo-url';

export async function ensurePhotos(key: string): Promise<string[]> {
  return [0, 1].map((index) => photoUrl(key, index));
}
export async function storeClip(_sourceUri: string, _name: string): Promise<void> {}
export function clipUri(name: string): string {
  return name;
}
export async function storeStoryPhoto(sourceUri: string): Promise<string> {
  return sourceUri;
}
export function storyPhotoUri(name: string): string | null {
  return name;
}
const own = new Map<string, string>();
export async function storeOwnPhoto(sourceUri: string, name: string): Promise<void> {
  own.set(name, sourceUri);
}
export const ownPhotoUri = (name: string): string => own.get(name) ?? name;
