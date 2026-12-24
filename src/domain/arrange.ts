// Reordering and regrouping exercises while a workout is running.
import type { Session, SessionExercise } from './session';
import { GROUP_COLOURS } from './builder';

export function sessionGroups(session: Session): SessionExercise[][] {
  const groups: SessionExercise[][] = [];
  for (const e of session.exercises) {
    const group = groups[groups.length - 1];
    if (group && group[0].group.key === e.group.key) group.push(e);
    else groups.push([e]);
  }
  return groups;
}

function join(session: Session, groups: SessionExercise[][]): Session {
  let colour = 0;
  return {
    ...session,
    exercises: groups.flatMap((items) => {
      const warmup = items[0].group.kind === 'warmup';
      const kind = warmup ? 'warmup' : items.length > 1 ? 'superset' : 'single';
      const group = { key: items[0].group.key, kind, colourIndex: warmup ? 0 : colour++ % GROUP_COLOURS } as const;
      return items.map((e) => ({ ...e, group }));
    }),
  };
}

export function moveSessionGroup(session: Session, key: string, to: number): Session {
  const groups = sessionGroups(session);
  const from = groups.findIndex((g) => g[0].group.key === key);
  if (from < 0) return session;
  const [moved] = groups.splice(from, 1);
  groups.splice(Math.min(Math.max(to, 0), groups.length), 0, moved);
  return join(session, groups);
}

export function joinWithNext(session: Session, key: string): Session {
  const groups = sessionGroups(session);
  const at = groups.findIndex((g) => g[0].group.key === key);
  const next = groups[at + 1];
  if (at < 0 || !next || groups[at][0].group.kind === 'warmup') return session;
  const merged = [...groups[at], ...next.map((e) => ({ ...e, group: groups[at][0].group }))];
  return join(session, [...groups.slice(0, at), merged, ...groups.slice(at + 2)]);
}

export function splitGroup(session: Session, key: string, newId: () => string): Session {
  return join(
    session,
    sessionGroups(session).flatMap((g) =>
      g[0].group.key === key ? g.map((e, i) => [i === 0 ? e : { ...e, group: { ...e.group, key: newId() } }]) : [g],
    ),
  );
}
