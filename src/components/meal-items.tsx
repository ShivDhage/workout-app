import { useState } from 'react';
import { View } from 'react-native';

import type { Nutrients } from '@/domain/diary';
import { scale, type MealItem } from '@/domain/foods';
import { formatNumber } from '@/domain/units';
import { Button, Field, IconButton, Panel, Stepper } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** `base` is the item as read. `by` scales it, so changing the amount twice does not add rounding errors. */
export type DraftItem = { key: string; base: MealItem; by: number; foodId?: string | null };
export const current = ({ base, by }: DraftItem): MealItem => ({
  ...base,
  ...scale(base, by),
  grams: base.grams && Math.round(base.grams * by),
  portion: base.grams
    ? `${Math.round(base.grams * by)} g`
    : by === 1
      ? base.portion
      : `${formatNumber(by)} × ${base.portion || '1 serving'}`,
});

export const macros = (n: Nutrients) =>
  `P ${Math.round(n.protein)} · C ${Math.round(n.carbs)} · F ${Math.round(n.fat)} g`;

const NUMBERS = [
  ['kcal', 'Calories'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fat', 'Fat (g)'],
] as const;

/** Every number can be changed before anything is saved. */
export function MealItemEditor({
  item,
  onChange,
  onRemove,
}: {
  item: DraftItem;
  onChange: (item: DraftItem) => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  const now = current(item);
  const unknown = !item.base.source && now.kcal === 0;
  const [open, setOpen] = useState(unknown);
  const [text, setText] = useState<Record<string, string>>({});
  const type = (key: string, value: string, apply: (n: number) => DraftItem) => {
    setText({ ...text, [key]: value });
    const n = Number(value.replace(',', '.'));
    if (value.trim() && n >= 0 && n < 20_000) onChange(apply(n));
  };
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="name">{now.name}</Text>
          <Text variant="small" quiet>
            {unknown
              ? 'Not in the food list. Type the numbers from the label.'
              : [now.portion, macros(now)].filter(Boolean).join(' · ')}
          </Text>
          {item.base.guess && (
            <Text variant="small" color={colors.accentText}>
              Best guess: {item.base.source}. Check the amount.
            </Text>
          )}
        </View>
        <Text variant="number">{now.kcal}</Text>
        <Text variant="small" quiet>
          kcal
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {item.base.grams ? (
          <Stepper
            label={`grams of ${now.name}`}
            value={now.grams ?? 0}
            display={`${now.grams} g`}
            step={now.grams! >= 100 ? 10 : 5}
            min={1}
            onChange={(g) => onChange({ ...item, by: g / item.base.grams! })}
          />
        ) : (
          <Stepper
            label={`servings of ${now.name}`}
            value={item.by}
            display={`× ${formatNumber(item.by)}`}
            step={0.25}
            min={0.25}
            onChange={(by) => onChange({ ...item, by })}
          />
        )}
        <View style={{ flex: 1 }} />
        <IconButton icon="edit" label={`Edit ${now.name}`} onPress={() => setOpen(!open)} />
        <IconButton icon="trash" label={`Remove ${now.name}`} onPress={onRemove} />
      </View>
      {open && (
        <>
          <Field
            label="Name"
            value={text.name ?? now.name}
            onChangeText={(name) => {
              setText({ ...text, name });
              if (name.trim()) onChange({ ...item, base: { ...item.base, name: name.trim() } });
            }}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {NUMBERS.map(([key, label]) => (
              <View key={key} style={{ flexGrow: 1, flexBasis: '45%' }}>
                <Field
                  label={label}
                  keyboardType="decimal-pad"
                  value={text[key] ?? formatNumber(now[key])}
                  onChangeText={(v) => type(key, v, (n) => ({ ...item, base: { ...now, [key]: n }, by: 1 }))}
                />
              </View>
            ))}
          </View>
          {item.base.source && (
            <Text variant="small" quiet>
              Numbers from “{item.base.source}”.
            </Text>
          )}
          <Button
            label="Done"
            onPress={() => {
              setText({});
              setOpen(false);
            }}
          />
        </>
      )}
    </Panel>
  );
}
