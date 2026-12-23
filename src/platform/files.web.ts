// The browser build is only used for development checks, so it streams instead of storing.
const PHOTO_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

export async function ensurePhotos(key: string): Promise<string[]> {
  return [0, 1].map((index) => `${PHOTO_BASE}/${encodeURIComponent(key)}/${index}.jpg`);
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
