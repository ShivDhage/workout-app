import { useRouter } from 'expo-router';

import { ACTIVITY_NAMES, activitySummary, distanceUnit } from '@/domain/activity';
import { METRIC_NAMES, metricUnit, readings, smooth, weeklyChange } from '@/domain/body';
import { readinessScore } from '@/domain/coach';
import { localDate } from '@/domain/dates';
import { dayTotal, formatDrink, targetFor, waterOn } from '@/domain/nutrition';
import { formatNumber } from '@/domain/units';
import type { Settings } from '@/state/data';
import { useEntries } from '@/state/diary';
import { Tile, Tiles } from '@/ui/controls';
import { useTheme } from '@/ui/theme';

/** What else belongs to today besides the workout. */
export function TodayTiles({ settings, trains }: { settings: Settings; trains: boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  const checks = useEntries('readiness');
  const metrics = useEntries('body_metrics');
  const today = localDate();
  const meals = useEntries('meals', today);
  const intakes = useEntries('intakes', today);
  const cardio = useEntries('activities');
  if (!checks || !metrics || !meals || !intakes || !cardio) return null;
  const check = checks.find((c) => c.localDate === today);
  const eaten = dayTotal(meals, today).kcal;
  const goal = targetFor(settings.nutrition, trains).kcal;
  const water = waterOn(intakes, today);
  const last = cardio[0];
  const unit = metricUnit('weight', settings.unit);
  const weights = readings(metrics, 'weight', unit);
  const change = weeklyChange(smooth(weights));
  return (
    <Tiles>
      <Tile
        icon="heart"
        colour={colors.data.good}
        title="Readiness"
        value={check ? `${readinessScore(check)}` : 'Check in'}
        detail={check ? 'out of 100' : 'Four quick taps'}
        onPress={() => router.push('/coach/readiness')}
      />
      <Tile
        icon="body"
        colour={colors.data.time}
        title={METRIC_NAMES.weight}
        value={weights.length ? `${formatNumber(Math.round(weights.at(-1)!.value * 10) / 10)} ${unit}` : 'Log it'}
        detail={
          change == null
            ? 'Body and photos'
            : Math.abs(change) < 0.05
              ? 'Steady'
              : `${change > 0 ? 'Up' : 'Down'} ${formatNumber(Math.round(Math.abs(change) * 10) / 10)} ${unit} a week`
        }
        onPress={() => router.push('/body')}
      />
      <Tile
        icon="food"
        colour={colors.data.effort}
        title="Food"
        value={eaten ? `${eaten.toLocaleString()} kcal` : 'Log a meal'}
        detail={goal ? `of ${goal.toLocaleString()}` : `Water ${formatDrink(water, settings.unit)}`}
        onPress={() => router.push('/food')}
      />
      <Tile
        icon="run"
        colour={colors.data.days}
        title="Cardio"
        value={last ? ACTIVITY_NAMES[last.kind] : 'Go'}
        detail={last ? activitySummary(last, distanceUnit(settings.unit)) : 'Run, ride or machine'}
        onPress={() => router.push('/cardio')}
      />
    </Tiles>
  );
}
