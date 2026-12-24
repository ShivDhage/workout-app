const PHOTO_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

export const photoUrl = (key: string, index: number) => `${PHOTO_BASE}/${encodeURIComponent(key)}/${index}.jpg`;
