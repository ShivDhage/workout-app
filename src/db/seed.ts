import { metricType, movementPattern } from '@/domain/classify';
import type { Cues, Equipment, Mechanic, Muscle } from '@/domain/types';

import { readSettings, writeSetting } from './settings';
import { nowIso, type Db } from './types';

export type SeedExercise = {
  id: string;
  mediaId: string;
  key: string;
  name: string;
  aliases: string[];
  force: string | null;
  category: string;
  equipment: Equipment;
  mechanic: Mechanic | null;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  instructions: string;
  cues: Cues | null;
  hasPhotos: boolean;
};
export type Library = { version: string; exercises: SeedExercise[] };

/** Safe to repeat. Exercises the user has edited, and media they removed, are left alone. */
export async function seedLibrary(db: Db, library: Library): Promise<void> {
  const known = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 0', []);
  // A restored backup can name this version and still hold fewer exercises.
  if ((await readSettings(db)).library_version === library.version && (known?.n ?? 0) >= library.exercises.length)
    return;
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    for (const e of library.exercises) {
      await db.runAsync(
        `INSERT INTO exercises (id, name, aliases, primary_muscles, secondary_muscles, equipment, mechanic,
           movement_pattern, metric_type, cues, instructions, pinned_note, track_records, is_custom, source_id,
           created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 1, 0, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, aliases = excluded.aliases,
           primary_muscles = excluded.primary_muscles, secondary_muscles = excluded.secondary_muscles,
           equipment = excluded.equipment, mechanic = excluded.mechanic, movement_pattern = excluded.movement_pattern,
           metric_type = excluded.metric_type, cues = excluded.cues, instructions = excluded.instructions,
           updated_at = excluded.updated_at
         WHERE exercises.edited_at IS NULL`,
        [
          e.id,
          e.name,
          JSON.stringify(e.aliases),
          JSON.stringify(e.primaryMuscles),
          JSON.stringify(e.secondaryMuscles),
          e.equipment,
          e.mechanic,
          movementPattern(e),
          metricType(e),
          e.cues ? JSON.stringify(e.cues) : null,
          e.instructions,
          e.key,
          now,
          now,
        ],
      );
      if (e.hasPhotos) {
        await db.runAsync(
          `INSERT OR IGNORE INTO exercise_media (id, exercise_id, kind, uri, sort_order, created_at, updated_at)
           VALUES (?, ?, 'photo_pair', ?, 100, ?, ?)`,
          [e.mediaId, e.id, e.key, now, now],
        );
      }
    }
    await writeSetting(db, 'library_version', library.version, 'setting-library-version');
  });
}
