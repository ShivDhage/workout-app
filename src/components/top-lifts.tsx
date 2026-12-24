import { useRouter } from 'expo-router';

import { formatDate } from '@/domain/dates';
import { exerciseHistory, progressPoints } from '@/domain/progress';
import type { Session } from '@/domain/session';
import { fromKg } from '@/domain/units';
import type { Settings } from '@/state/data';
import { ListGroup, ListRow, SectionTitle } from '@/ui/controls';
import { useTheme } from '@/ui/theme';

/** The weighted lifts trained most often, with their best estimated one-rep max. */
export function TopLifts({ sessions, settings }: { sessions: Session[]; settings: Settings }) {
  const router = useRouter();
  const { colors } = useTheme();
  const seen = new Map<string, { name: string; times: number }>();
  for (const s of sessions)
    for (const e of s.exercises) {
      if (!e.sets.some((x) => x.completedAt && x.weight && x.reps)) continue;
      const entry = seen.get(e.exerciseId) ?? { name: e.name, times: 0 };
      seen.set(e.exerciseId, { ...entry, times: entry.times + 1 });
    }
  const lifts = [...seen]
    .sort((a, b) => b[1].times - a[1].times)
    .slice(0, 5)
    .flatMap(([id, { name }]) => {
      const points = progressPoints(exerciseHistory(sessions, id)).filter((p) => p.oneRepMaxKg != null);
      if (!points.length) return [];
      const best = points.reduce((a, b) => (b.oneRepMaxKg! > a.oneRepMaxKg! ? b : a));
      return [{ id, name, best }];
    });
  if (lifts.length === 0) return null;
  return (
    <>
      <SectionTitle title="Your lifts" note="Best estimated one-rep max" />
      <ListGroup>
        {lifts.map((l) => (
          <ListRow
            key={l.id}
            icon="trophy"
            tint={colors.data.days}
            title={l.name}
            detail={formatDate(l.best.date, true)}
            value={`${Math.round(fromKg(l.best.oneRepMaxKg!, settings.unit))} ${settings.unit}`}
            onPress={() => router.push(`/progress/${l.id}`)}
          />
        ))}
      </ListGroup>
    </>
  );
}
