// Keeps demo photos and clips in app storage. Rows store names only, because the container path can change.
import { Directory, File, Paths } from 'expo-file-system';

const PHOTO_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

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
      await File.downloadFileAsync(`${PHOTO_BASE}/${encodeURIComponent(key)}/${index}.jpg`, file, { idempotent: true });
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
