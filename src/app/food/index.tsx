import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BarChart } from '@/components/charts';
import { macros } from '@/components/meal-items';
import { addDays, formatDate, weekday, WEEKDAYS } from '@/domain/dates';
import { MEALS, type MealEntry } from '@/domain/diary';
import { total } from '@/domain/foods';
import { averages, dayTotal, drinkSizes, formatDrink, SLOT_NAMES, targetFor, WATER, waterOn } from '@/domain/nutrition';
import { plannedOn } from '@/domain/schedule';
import { ownPhotoUri } from '@/platform/files';
import { tap } from '@/platform/haptics';
import { newId, useSettings } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { useSchedule } from '@/state/schedule';
import { useSessions } from '@/state/session';
import { useToday } from '@/state/today';
import { Button, Chip, IconButton, ListGroup, ListRow, Panel, Screen, SectionTitle } from '@/ui/controls';
import { Press } from '@/ui/press';
import { Ring } from '@/ui/ring';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';
import { Image } from 'expo-image';

export default function FoodScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const { colors } = useTheme();
  const today = useToday();
  // Follows today, also past midnight, until another day is chosen.
  const [other, setOther] = useState(params.date === today ? null : (params.date ?? null));
  const date = other ?? today;
  const setDate = (d: string) => setOther(d === today ? null : d);
  const settings = useSettings();
  const from = addDays(today, -60);
  const meals = useEntries('meals', from);
  const intakes = useEntries('intakes', from);
  const schedule = useSchedule();
  const sessions = useSessions();
  const diary = useDiary();
  if (!settings || !meals || !intakes || !schedule || !sessions) return null;
  const plan = settings.nutrition;
  const trains = plannedOn(date, schedule).length > 0 || sessions.some((s) => s.localDate === date);
  const target = targetFor(plan, trains);
  const eaten = dayTotal(meals, date);
  const water = waterOn(intakes, date);
  const left = target.kcal == null ? null : target.kcal - eaten.kcal;
  const day = meals.filter((m) => m.localDate === date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6));
  const mean = averages(meals, today);
  const lastDrink = intakes.filter((i) => i.kind === WATER && i.localDate === date).at(-1);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="left" label="The day before" onPress={() => setDate(addDays(date, -1))} />
        <View style={{ alignItems: 'center' }}>
          <Text variant="heading">{date === today ? 'Today' : formatDate(date)}</Text>
          {plan.rest && (
            <Text variant="small" quiet>
              {trains ? 'Training day' : 'Rest day'}
            </Text>
          )}
        </View>
        {date < today ? (
          <IconButton icon="right" label="The day after" onPress={() => setDate(addDays(date, 1))} />
        ) : (
          <View style={{ width: 48 }} />
        )}
      </View>

      <Panel style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
          <Ring part={target.kcal ? eaten.kcal / target.kcal : 0} size={128} width={13} colour={colors.data.effort}>
            <Text variant="title">{eaten.kcal.toLocaleString()}</Text>
            <Text variant="small" quiet>
              kcal
            </Text>
          </Ring>
          <View style={{ flex: 1, gap: 4 }}>
            {left == null ? (
              <Text quiet>Set a daily target to see what is left.</Text>
            ) : (
              <>
                <Text variant="heading">
                  {Math.abs(left).toLocaleString()} {left >= 0 ? 'left' : 'over'}
                </Text>
                <Text quiet>of {target.kcal!.toLocaleString()} kcal</Text>
              </>
            )}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {(['protein', 'carbs', 'fat'] as const).map((key) => (
            <View key={key} style={{ flex: 1, gap: 6 }}>
              <Text variant="small" quiet>
                {key.charAt(0).toUpperCase() + key.slice(1)}
              </Text>
              <Text variant="number">
                {Math.round(eaten[key])}
                <Text variant="small" quiet>
                  {target[key] == null ? ' g' : ` / ${target[key]} g`}
                </Text>
              </Text>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.control, overflow: 'hidden' }}>
                <View
                  style={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.data.time,
                    width: `${target[key] ? Math.min(100, (eaten[key] / target[key]) * 100) : 0}%`,
                  }}
                />
              </View>
            </View>
          ))}
        </View>
        <Button icon="target" raised label="Targets and reminders" onPress={() => router.push('/food/plan')} />
      </Panel>

      {MEALS.map((slot) => {
        const items = day.filter((m) => m.slot === slot);
        return (
          <View key={slot} style={{ gap: 8 }}>
            <SectionTitle
              title={SLOT_NAMES[slot]}
              note={items.length ? `${total(items).kcal} kcal · ${macros(total(items))}` : undefined}
              action="Add"
              onAction={() => router.push({ pathname: '/food/add', params: { date, slot } })}
            />
            {items.length > 0 && (
              <ListGroup>
                {items.map((m) => (
                  <MealRow key={m.id} meal={m} />
                ))}
              </ListGroup>
            )}
          </View>
        );
      })}

      <SectionTitle
        title="Water"
        note={`${formatDrink(water, settings.unit)} of ${formatDrink(plan.waterMl, settings.unit)}`}
      />
      <Panel>
        <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.control, overflow: 'hidden' }}>
          <View
            style={{
              height: 12,
              borderRadius: 6,
              backgroundColor: colors.data.good,
              width: `${Math.min(100, (water / plan.waterMl) * 100)}%`,
            }}
          />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {drinkSizes(settings.unit).map((ml) => (
            <Press
              key={ml}
              accessibilityRole="button"
              accessibilityLabel={`Drank ${formatDrink(ml, settings.unit)}`}
              onPress={() => {
                tap();
                diary.save('intakes', { id: newId(), localDate: date, kind: WATER, amount: ml });
              }}
              style={{
                flexGrow: 1,
                minHeight: 48,
                paddingHorizontal: 12,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.control,
              }}>
              <Text variant="label">+{formatDrink(ml, settings.unit)}</Text>
            </Press>
          ))}
        </View>
        {lastDrink && (
          <Button
            kind="plain"
            label="Take back the last one"
            onPress={() =>
              diary.remove('intakes', lastDrink.id, `Took back ${formatDrink(lastDrink.amount, settings.unit)}`)
            }
          />
        )}
      </Panel>

      {plan.supplements.length > 0 && (
        <>
          <SectionTitle title="Supplements" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {plan.supplements.map((s) => {
              const taken = intakes.find((i) => i.kind === s.id && i.localDate === date);
              return (
                <Chip
                  key={s.id}
                  label={[s.name, s.dose].filter(Boolean).join(' ')}
                  selected={!!taken}
                  onPress={() => {
                    if (taken) diary.remove('intakes', taken.id, `${s.name} not taken`);
                    else diary.save('intakes', { id: newId(), localDate: date, kind: s.id, amount: 1 });
                  }}
                />
              );
            })}
          </View>
        </>
      )}

      {meals.length > 0 && (
        <>
          <SectionTitle
            title="Seven days"
            note={
              mean
                ? `Average of logged days lately: ${mean.kcal.toLocaleString()} kcal, ${mean.protein} g protein`
                : undefined
            }
          />
          <Panel>
            <BarChart
              colour={colors.data.effort}
              format={(n) => (n ? `${n.toLocaleString()} kcal` : 'Nothing logged')}
              goal={target.kcal ? { value: target.kcal, label: 'Target' } : undefined}
              bars={week.map((d) => ({
                key: d,
                label: WEEKDAYS[weekday(d)].slice(0, 2),
                title: formatDate(d),
                value: dayTotal(meals, d).kcal,
              }))}
            />
          </Panel>
        </>
      )}
      <Text variant="small" quiet>
        Food numbers are estimates from public USDA data and package labels.
      </Text>
    </Screen>
  );
}

function MealRow({ meal }: { meal: MealEntry }) {
  const router = useRouter();
  const row = (
    <ListRow
      title={meal.name}
      detail={[meal.portion, macros(meal)].filter(Boolean).join(' · ')}
      value={`${meal.kcal}`}
      onPress={() => router.push({ pathname: '/food/add', params: { id: meal.id } })}
    />
  );
  if (!meal.photo) return row;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 12 }}>
      <Image source={ownPhotoUri(meal.photo)} style={{ width: 44, height: 44, borderRadius: 10 }} contentFit="cover" />
      <View style={{ flex: 1 }}>{row}</View>
    </View>
  );
}
