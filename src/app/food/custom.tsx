import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { Food } from '@/domain/diary';
import { formatNumber } from '@/domain/units';
import { newId } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { Button, Field, ListGroup, ListRow, Panel, Screen, SectionTitle } from '@/ui/controls';
import { Text } from '@/ui/text';

const NUMBERS = [
  ['kcal', 'Calories'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fat', 'Fat (g)'],
] as const;

export default function CustomFoodScreen() {
  const { id, barcode } = useLocalSearchParams<{ id?: string; barcode?: string }>();
  const foods = useEntries('foods');
  if (!foods) return null;
  return <Form food={foods.find((f) => f.id === id)} barcode={barcode ?? null} />;
}

function Form({ food, barcode }: { food?: Food; barcode: string | null }) {
  const router = useRouter();
  const diary = useDiary();
  const [draft, setDraft] = useState({
    name: food?.name ?? '',
    serving: food?.serving ?? '1 serving',
    grams: food?.grams ? formatNumber(food.grams) : '',
    kcal: food ? formatNumber(food.kcal) : '',
    protein: food ? formatNumber(food.protein) : '',
    carbs: food ? formatNumber(food.carbs) : '',
    fat: food ? formatNumber(food.fat) : '',
  });
  const n = (key: keyof typeof draft) => Number(draft[key].replace(',', '.'));
  const change = (key: keyof typeof draft) => (value: string) => setDraft({ ...draft, [key]: value });
  const valid =
    draft.name.trim() !== '' &&
    draft.kcal.trim() !== '' &&
    [...NUMBERS.map(([k]) => n(k)), n('grams')].every((x) => x >= 0 && x < 20_000);
  return (
    <Screen>
      <Panel>
        <Field label="Name" value={draft.name} onChangeText={change('name')} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="One serving is" value={draft.serving} onChangeText={change('serving')} />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Grams (optional)"
              keyboardType="decimal-pad"
              value={draft.grams}
              onChangeText={change('grams')}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {NUMBERS.map(([key, label]) => (
            <View key={key} style={{ flexGrow: 1, flexBasis: '45%' }}>
              <Field label={label} keyboardType="decimal-pad" value={draft[key]} onChangeText={change(key)} />
            </View>
          ))}
        </View>
        {(food?.barcode ?? barcode) && (
          <Text variant="small" quiet>
            Barcode {food?.barcode ?? barcode}
          </Text>
        )}
      </Panel>
      {food?.parts && (
        <>
          <SectionTitle title="Made of" />
          <ListGroup>
            {food.parts.map((p, i) => (
              <ListRow key={i} title={p.name} detail={p.portion} value={`${p.kcal}`} />
            ))}
          </ListGroup>
        </>
      )}
      <Button
        kind="primary"
        icon="check"
        label="Save"
        disabled={!valid}
        onPress={async () => {
          await diary.save('foods', {
            id: food?.id ?? newId(),
            name: draft.name.trim(),
            brand: food?.brand ?? '',
            barcode: food?.barcode ?? barcode,
            serving: draft.serving.trim() || '1 serving',
            grams: n('grams') || null,
            parts: food?.parts ?? null,
            kcal: Math.round(n('kcal')),
            protein: n('protein'),
            carbs: n('carbs'),
            fat: n('fat'),
          });
          router.back();
        }}
      />
      {food && (
        <Button
          kind="danger"
          icon="trash"
          label="Delete"
          onPress={() => {
            diary.remove('foods', food.id, `Deleted ${food.name}`);
            router.back();
          }}
        />
      )}
    </Screen>
  );
}
