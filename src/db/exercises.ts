import type { Exercise, ExerciseMedia, MediaKind } from '@/domain/types';

import { nowIso, type Db } from './types';

type Row = {
  id: string;
  name: string;
  aliases: string;
  primary_muscles: string;
  secondary_muscles: string;
  equipment: Exercise['equipment'];
  mechanic: Exercise['mechanic'];
  movement_pattern: Exercise['movementPattern'];
  metric_type: Exercise['metricType'];
  cues: string | null;
  instructions: string;
  pinned_note: string;
  default_rest_seconds: number | null;
  weight_step: number | null;
  unit_override: Exercise['unitOverride'];
  track_records: number;
  is_custom: number;
  source_id: string | null;
  training_max: number | null;
  training_max_unit: Exercise['trainingMaxUnit'];
};

const fromRow = (r: Row): Exercise => ({
  id: r.id,
  name: r.name,
  aliases: JSON.parse(r.aliases),
  primaryMuscles: JSON.parse(r.primary_muscles),
  secondaryMuscles: JSON.parse(r.secondary_muscles),
  equipment: r.equipment,
  mechanic: r.mechanic,
  movementPattern: r.movement_pattern,
  metricType: r.metric_type,
  cues: r.cues ? JSON.parse(r.cues) : null,
  instructions: r.instructions,
  pinnedNote: r.pinned_note,
  defaultRestSeconds: r.default_rest_seconds,
  weightStep: r.weight_step,
  unitOverride: r.unit_override,
  trackRecords: r.track_records === 1,
  isCustom: r.is_custom === 1,
  sourceId: r.source_id,
  trainingMax: r.training_max,
  trainingMaxUnit: r.training_max_unit,
});

/** Includes deleted custom exercises when asked, so old workouts can still name them. */
export async function listExercises(db: Db, includeDeleted = false): Promise<Exercise[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT * FROM exercises ${includeDeleted ? '' : 'WHERE deleted_at IS NULL'} ORDER BY name COLLATE NOCASE`,
    [],
  );
  return rows.map(fromRow);
}

export async function getExercise(db: Db, id: string): Promise<Exercise | null> {
  const row = await db.getFirstAsync<Row>('SELECT * FROM exercises WHERE id = ?', [id]);
  return row ? fromRow(row) : null;
}

/** Creates or updates, and marks the row so seeding never overwrites it. */
export async function saveExercise(db: Db, e: Exercise): Promise<void> {
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO exercises (id, name, aliases, primary_muscles, secondary_muscles, equipment, mechanic,
       movement_pattern, metric_type, cues, instructions, pinned_note, default_rest_seconds, weight_step,
       unit_override, track_records, is_custom, source_id, training_max, training_max_unit, edited_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, aliases = excluded.aliases,
       primary_muscles = excluded.primary_muscles, secondary_muscles = excluded.secondary_muscles,
       equipment = excluded.equipment, mechanic = excluded.mechanic, movement_pattern = excluded.movement_pattern,
       metric_type = excluded.metric_type, cues = excluded.cues, pinned_note = excluded.pinned_note,
       default_rest_seconds = excluded.default_rest_seconds, weight_step = excluded.weight_step,
       unit_override = excluded.unit_override, track_records = excluded.track_records,
       training_max = excluded.training_max, training_max_unit = excluded.training_max_unit,
       edited_at = excluded.edited_at, updated_at = excluded.updated_at, deleted_at = NULL`,
    [
      e.id,
      e.name,
      JSON.stringify(e.aliases),
      JSON.stringify(e.primaryMuscles),
      JSON.stringify(e.secondaryMuscles),
      e.equipment,
      e.mechanic,
      e.movementPattern,
      e.metricType,
      e.cues ? JSON.stringify(e.cues) : null,
      e.instructions,
      e.pinnedNote,
      e.defaultRestSeconds,
      e.weightStep,
      e.unitOverride,
      e.trackRecords ? 1 : 0,
      e.isCustom ? 1 : 0,
      e.sourceId,
      e.trainingMax ?? null,
      e.trainingMax == null ? null : (e.trainingMaxUnit ?? null),
      now,
      now,
      now,
    ],
  );
}

export async function setExerciseDeleted(db: Db, id: string, deleted: boolean): Promise<void> {
  const now = nowIso();
  await db.runAsync('UPDATE exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND is_custom = 1', [
    deleted ? now : null,
    now,
    id,
  ]);
}

export async function listMedia(db: Db, exerciseId: string): Promise<ExerciseMedia[]> {
  const rows = await db.getAllAsync<{
    id: string;
    kind: MediaKind;
    uri: string;
    start_seconds: number | null;
    end_seconds: number | null;
  }>(
    `SELECT id, kind, uri, start_seconds, end_seconds FROM exercise_media
     WHERE exercise_id = ? AND deleted_at IS NULL ORDER BY sort_order, created_at DESC`,
    [exerciseId],
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    uri: r.uri,
    startSeconds: r.start_seconds,
    endSeconds: r.end_seconds,
  }));
}

/** One clip and one YouTube link per exercise: adding replaces the old one. */
export async function setMedia(db: Db, exerciseId: string, media: ExerciseMedia): Promise<void> {
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE exercise_media SET deleted_at = ?, updated_at = ? WHERE exercise_id = ? AND kind = ? AND deleted_at IS NULL',
      [now, now, exerciseId, media.kind],
    );
    await db.runAsync(
      `INSERT INTO exercise_media (id, exercise_id, kind, uri, start_seconds, end_seconds, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        media.id,
        exerciseId,
        media.kind,
        media.uri,
        media.startSeconds,
        media.endSeconds,
        media.kind === 'local_video' ? 0 : 1,
        now,
        now,
      ],
    );
  });
}

export async function setMediaDeleted(db: Db, id: string, deleted: boolean): Promise<void> {
  const now = nowIso();
  await db.runAsync('UPDATE exercise_media SET deleted_at = ?, updated_at = ? WHERE id = ?', [
    deleted ? now : null,
    now,
    id,
  ]);
}
