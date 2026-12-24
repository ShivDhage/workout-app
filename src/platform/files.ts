// Keeps demo photos and clips in app storage. Rows store names only, because the container path can change.
import { Directory, File, Paths } from 'expo-file-system';

import { photoUrl } from './photo-url';

const folder = (name: string) => {
  const dir = new Directory(Paths.document, name);
  dir.create({ intermediates: true, idempotent: true });
  return dir;
};

/** Local uris of the start and end photos, downloading them the first time. Throws when offline. */
export async function ensurePhotos(key: string): Promise<string[]> {
  const dir = folder('photos');
  const uris: string[] = [];
  for (const index of [0, 1]) {
    const file = new File(dir, `${key}_${index}.jpg`);
    if (!file.exists) {
      await File.downloadFileAsync(photoUrl(key, index), file, { idempotent: true });
    }
    uris.push(file.uri);
  }
  return uris;
}

export async function storeClip(sourceUri: string, name: string): Promise<void> {
  await new File(sourceUri).copy(new File(folder('clips'), name));
}

export function clipUri(name: string): string {
  return new File(Paths.document, 'clips', name).uri;
}

/** Copies a background photo for the story into app storage and returns its name. */
export async function storeStoryPhoto(sourceUri: string): Promise<string> {
  const name = `background-${Date.now()}.${sourceUri.split('.').pop()?.toLowerCase() || 'jpg'}`;
  await new File(sourceUri).copy(new File(folder('story'), name));
  return name;
}

export function storyPhotoUri(name: string): string | null {
  const file = new File(Paths.document, 'story', name);
  return file.exists ? file.uri : null;
}

/** Progress photos stay in app storage. They are never added to the photo library. */
export async function storeOwnPhoto(sourceUri: string, name: string): Promise<void> {
  await new File(sourceUri).copy(new File(folder('own'), name));
}
export const ownPhotoUri = (name: string): string => new File(Paths.document, 'own', name).uri;
