import { useState } from 'react';
import { View } from 'react-native';

import {
  drinkStep,
  EMPTY_PLAN,
  formatDrink,
  macroCalories,
  NO_TARGET,
  type NutritionPlan,
  type Target,
} from '@/domain/nutrition';
import { newId, useSettings, useUpdateSetting } from '@/state/data';
import {
  Button,
  Chip,
  CommitField,
  Field,
  ListGroup,
  ListRow,
  Panel,
  Screen,
  SectionTitle,
  Stepper,
  SwitchRow,
} from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';

const FIELDS = [
  ['kcal', 'Calories'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fat', 'Fat (g)'],
] as const;
const WATER_HOURS = [8, 10, 12, 14, 16, 18, 20];

export default function NutritionPlanScreen() {
  const settings = useSettings();
  const update = useUpdateSetting<NutritionPlan>('nutrition', EMPTY_PLAN);
  const toast = useToast();
  const [draft, setDraft] = useState({ name: '', dose: '', time: '' });
  if (!settings) return null;
  const plan = settings.nutrition;
  const save = (patch: Partial<NutritionPlan>) => update((p) => ({ ...p, ...patch }));
  const saveTarget = (day: 'training' | 'rest') => (patch: Partial<Target>) =>
    update((p) => ({ ...p, [day]: { ...(p[day] ?? NO_TARGET), ...patch } }));
  const time = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(draft.time.trim());
  const timeValid = !draft.time.trim() || !!time;

  return (
    <Screen>
      <SectionTitle title={plan.rest ? 'Training days' : 'Every day'} />
      <TargetFields value={plan.training} onChange={saveTarget('training')} />
      <Panel>
        <SwitchRow
          label="Different on rest days"
          detail="Follows your schedule and what you log"
          value={!!plan.rest}
          onChange={(on) => save({ rest: on ? plan.training : null })}
        />
      </Panel>
      {plan.rest && (
        <>
          <SectionTitle title="Rest days" />
          <TargetFields value={plan.rest} onChange={saveTarget('rest')} />
        </>
      )}
      <Text variant="small" quiet>
        These are your own numbers. The app does not tell you how much to eat. Ask a doctor or dietitian if you are
        unsure.
      </Text>

      <SectionTitle title="Water" />
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text variant="name" style={{ flex: 1 }}>
            Goal
          </Text>
          <Stepper
            label="water a day"
            value={plan.waterMl}
            display={formatDrink(plan.waterMl, settings.unit)}
            step={drinkStep(settings.unit)}
            min={drinkStep(settings.unit)}
            max={8000}
            onChange={(waterMl) => save({ waterMl })}
          />
        </View>
        <Text variant="label" quiet>
          Remind me at
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {WATER_HOURS.map((h) => {
            const on = plan.waterAt.includes(h);
            return (
              <Chip
                key={h}
                label={`${h}:00`}
                selected={on}
                onPress={() =>
                  save({
                    waterAt: on ? plan.waterAt.filter((x) => x !== h) : [...plan.waterAt, h].sort((a, b) => a - b),
                  })
                }
              />
            );
          })}
        </View>
      </Panel>

      <SectionTitle title="Supplements" />
      {plan.supplements.length > 0 && (
        <ListGroup>
          {plan.supplements.map((s) => (
            <ListRow
              key={s.id}
              title={s.name}
              detail={[s.dose, s.time && `reminder at ${s.time}`].filter(Boolean).join(' · ')}
              action={{
                icon: 'trash',
                label: `Delete ${s.name}`,
                onPress: () => {
                  save({ supplements: plan.supplements.filter((x) => x.id !== s.id) });
                  toast({ message: `Deleted ${s.name}`, undo: () => save({ supplements: plan.supplements }) });
                },
              }}
            />
          ))}
        </ListGroup>
      )}
      <Panel>
        <Field
          label="Name"
          placeholder="Creatine"
          value={draft.name}
          onChangeText={(name) => setDraft({ ...draft, name })}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field
              label="Amount (optional)"
              placeholder="5 g"
              value={draft.dose}
              onChangeText={(dose) => setDraft({ ...draft, dose })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Remind at (optional)"
              placeholder="8:00"
              keyboardType="numbers-and-punctuation"
              value={draft.time}
              onChangeText={(t) => setDraft({ ...draft, time: t })}
            />
          </View>
        </View>
        {!timeValid && <Text variant="small">Write the time as 8:00 or 20:30.</Text>}
        <Button
          icon="plus"
          label="Add"
          raised
          disabled={!draft.name.trim() || !timeValid}
          onPress={() => {
            save({
              supplements: [
                ...plan.supplements,
                {
                  id: newId(),
                  name: draft.name.trim(),
                  dose: draft.dose.trim(),
                  time: time ? `${time[1].padStart(2, '0')}:${time[2]}` : null,
                },
              ],
            });
            setDraft({ name: '', dose: '', time: '' });
          }}
        />
      </Panel>
    </Screen>
  );
}

function TargetFields({ value, onChange }: { value: Target; onChange: (patch: Partial<Target>) => void }) {
  const sum = macroCalories(value);
  const full = value.protein != null && value.carbs != null && value.fat != null;
  return (
    <Panel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {FIELDS.map(([key, label]) => (
          <View key={key} style={{ flexGrow: 1, flexBasis: '45%' }}>
            <CommitField
              label={label}
              keyboardType="number-pad"
              placeholder="No target"
              value={value[key] == null ? '' : String(value[key])}
              onCommit={(text) => {
                const n = Math.round(Number(text));
                if (!text.trim() || n === 0) onChange({ [key]: null });
                else if (n > 0 && n < 20_000) onChange({ [key]: n });
              }}
            />
          </View>
        ))}
      </View>
      {full && value.kcal != null && Math.abs(sum - value.kcal) > value.kcal * 0.05 && (
        <Text variant="small" quiet>
          Your protein, carbs and fat add up to {sum.toLocaleString()} kcal.
        </Text>
      )}
    </Panel>
  );
}
