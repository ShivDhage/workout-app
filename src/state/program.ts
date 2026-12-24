import { saveEntry, listEntries, setEntryDeleted } from '@/db/diary';
import { readSchedule, saveSchedule } from '@/db/schedule';
import { saveWorkout, setWorkoutDeleted } from '@/db/workouts';
import type { Db } from '@/db/types';
import { addDays, localDate, weekOf, type DateKey } from '@/domain/dates';
import type { ProgramRun, ProgramWeek } from '@/domain/diary';
import { setAlternating, setWeekday } from '@/domain/schedule';
import { buildTemplate, DELOAD, programWeek, TEMPLATES, type Profile, type Program } from '@/domain/templates';
import type { Exercise, Workout } from '@/domain/types';
import { ensurePhotos } from '@/platform/files';
import { useToast } from '@/ui/overlays';

import { newId, useExercises, useSettings, useWorkouts } from './data';
import { useEntries } from './diary';
import { useStore } from './store';
import { useToday } from './today';

/** The program running on a date, with the week it is in. A one-week light week wins over a longer program. */
export function activeRun(runs: ProgramRun[], date: DateKey) {
  const current = runs.flatMap((run) => {
    const at = programWeek(run, date);
    return at ? [{ run, ...at }] : [];
  });
  return current.sort((a, b) => a.run.weeks.length - b.run.weeks.length)[0] ?? null;
}

export function useActiveRun() {
  const today = useToday();
  const runs = useEntries('program_runs');
  return runs && activeRun(runs, today);
}

export const readActiveRun = async (db: Db, date: DateKey) => activeRun(await listEntries(db, 'program_runs'), date);

/** Finds library exercises by key for templates. */
export function useTemplateExercises() {
  const exercises = useExercises();
  if (!exercises) return null;
  const byKey = new Map([...exercises.values()].map((e) => [e.sourceId, e]));
  return (key: string): Exercise => byKey.get(key)!;
}

export function usePrograms() {
  const { write } = useStore();
  const toast = useToast();
  const settings = useSettings();
  const workouts = useWorkouts();
  const find = useTemplateExercises();

  const addTemplate = async (id: string, profile?: Profile | null): Promise<Workout> => {
    const order = Math.max(0, ...(workouts ?? []).map((w) => w.sortOrder)) + 1;
    const workout = buildTemplate(
      TEMPLATES.find((t) => t.id === id)!,
      find!,
      newId,
      order,
      profile ?? undefined,
    );
    await write((db) => saveWorkout(db, workout));
    fetchPhotos(workout);
    return workout;
  };
  const fetchPhotos = (workout: Workout) => {
    const ids = new Set(workout.groups.flatMap((g) => g.exercises.map((e) => e.exerciseId)));
    // Fetched now, so they are there without a connection later.
    for (const t of TEMPLATES)
      for (const line of t.lines) {
        const e = find!(line.replace(/^\+ /, '').split(' ')[0]);
        if (ids.has(e.id) && e.sourceId && !e.sourceId.startsWith('custom:')) ensurePhotos(e.sourceId).catch(() => {});
      }
  };

  return {
    ready: !!settings && !!workouts && !!find,
    addTemplate,
    /** Starts a program from this week. With `program`, its workouts replace the weekly schedule. */
    async start(name: string, weeks: ProgramWeek[], program?: Program, profile?: Profile | null) {
      const today = localDate();
      const run: ProgramRun = {
        id: newId(),
        name,
        startsOn: weekOf(today, settings!.weekStartsOn)[0],
        weeks,
        endedOn: null,
      };
      const order = Math.max(0, ...workouts!.map((w) => w.sortOrder)) + 1;
      const made = new Map(
        [...new Set(program?.days.map(([, id]) => id))].map((id, i) => [
          id,
          buildTemplate(
            TEMPLATES.find((t) => t.id === id)!,
            find!,
            newId,
            order + i,
            profile ?? undefined,
          ),
        ]),
      );
      let undo: ((db: Db) => Promise<void>) | undefined;
      await write(async (db) => {
        const schedule = await readSchedule(db);
        const ended = (await listEntries(db, 'program_runs')).filter((r) => programWeek(r, today));
        undo = async (d) => {
          await setEntryDeleted(d, 'program_runs', run.id, true);
          for (const r of ended) await saveEntry(d, 'program_runs', r);
          for (const w of made.values()) await setWorkoutDeleted(d, w.id, true);
          if (program) await saveSchedule(d, schedule);
        };
        for (const r of ended) await saveEntry(db, 'program_runs', { ...r, endedOn: addDays(today, -1) });
        for (const w of made.values()) await saveWorkout(db, w);
        if (program) {
          let rules = setAlternating(schedule.rules, null, today, newId);
          for (let day = 0; day < 7; day++) {
            const ids = program.days.filter(([d]) => d === day).map(([, id]) => made.get(id)!.id);
            rules = setWeekday(rules, day, ids, today, newId);
          }
          await saveSchedule(db, { ...schedule, rules });
        }
        await saveEntry(db, 'program_runs', run);
      });
      made.forEach(fetchPhotos);
      toast({ message: `Started ${name}`, undo: () => write((db) => undo!(db)) });
    },
    /** A single light week from today, without ending a longer program. */
    async lightWeek() {
      const run: ProgramRun = {
        id: newId(),
        name: 'Lighter week',
        startsOn: localDate(),
        weeks: [DELOAD],
        endedOn: null,
      };
      await write((db) => saveEntry(db, 'program_runs', run));
      toast({
        message: 'This week is lighter now',
        undo: () => write((db) => setEntryDeleted(db, 'program_runs', run.id, true)),
      });
    },
    async stop(run: ProgramRun) {
      await write((db) => saveEntry(db, 'program_runs', { ...run, endedOn: addDays(localDate(), -1) }));
      toast({ message: `Ended ${run.name}`, undo: () => write((db) => saveEntry(db, 'program_runs', run)) });
    },
  };
}
