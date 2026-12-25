import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { current, MealItemEditor, type DraftItem } from '@/components/meal-items';
import { Scanner } from '@/components/scanner';
import type { Food, MealSlot } from '@/domain/diary';
import { slotAt } from '@/domain/nutrition';
import { foodByBarcode, type FoundFood } from '@/platform/food-lookup';
import { newId } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { useToday } from '@/state/today';
import { Button, Empty, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

type State =
  | { step: 'scan' }
  | { step: 'looking'; code: string }
  | { step: 'found'; food: Food | FoundFood; item: DraftItem }
  | { step: 'missing'; code: string }
  | { step: 'offline'; code: string };

export default function ScanFoodScreen() {
  const today = useToday();
  // eslint-disable-next-line local/no-clock-in-render -- the meal that fits the time this screen was opened
  const { date = today, slot = slotAt(new Date().getHours()) } = useLocalSearchParams<{
    date?: string;
    slot?: MealSlot;
  }>();
  const router = useRouter();
  const { colors } = useTheme();
  const foods = useEntries('foods');
  const diary = useDiary();
  const [state, setState] = useState<State>({ step: 'scan' });
  if (!foods) return null;

  const show = (food: Food | FoundFood) =>
    setState({
      step: 'found',
      food,
      item: {
        key: 'found',
        by: 1,
        base: {
          name: food.name,
          portion: food.serving,
          grams: food.grams,
          source: food.brand || 'the label',
          kcal: food.kcal,
          protein: food.protein,
          carbs: food.carbs,
          fat: food.fat,
        },
      },
    });
  const look = async (code: string) => {
    // Foods scanned before are found without a connection.
    const known = foods.find((f) => f.barcode === code);
    if (known) return show(known);
    setState({ step: 'looking', code });
    try {
      const found = await foodByBarcode(code);
      if (found) show(found);
      else setState({ step: 'missing', code });
    } catch {
      setState({ step: 'offline', code });
    }
  };

  if (state.step === 'scan')
    return (
      <Scanner
        types={['ean13', 'ean8', 'upc_a', 'upc_e']}
        onScan={(code) => {
          look(code);
          return true;
        }}
      />
    );
  if (state.step === 'looking')
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <ActivityIndicator color={colors.accentText} />
        <Text quiet>Looking it up…</Text>
      </View>
    );
  if (state.step === 'found') {
    const { food, item } = state;
    return (
      <Screen>
        <MealItemEditor
          item={item}
          onChange={(next) => setState({ ...state, item: next })}
          onRemove={() => setState({ step: 'scan' })}
        />
        <Button
          kind="primary"
          icon="check"
          label="Add it"
          onPress={async () => {
            const now = current(item);
            const id = 'id' in food ? food.id : newId();
            if (!('id' in food)) await diary.save('foods', { ...food, id, parts: null });
            await diary.save('meals', {
              id: newId(),
              localDate: date,
              slot,
              name: now.name,
              portion: now.portion,
              foodId: id,
              photo: null,
              kcal: now.kcal,
              protein: now.protein,
              carbs: now.carbs,
              fat: now.fat,
            });
            router.back();
          }}
        />
        <Button icon="qr" label="Scan another" onPress={() => setState({ step: 'scan' })} />
        <Text variant="small" quiet>
          Data from Open Food Facts, written by volunteers. Check it against the label.
        </Text>
      </Screen>
    );
  }
  const offline = state.step === 'offline';
  return (
    <Screen>
      <Empty
        icon="food"
        title={offline ? 'No answer' : 'Not found'}
        text={
          offline
            ? 'Looking up a new barcode needs a connection.'
            : 'Nobody has added this product yet. Type it in from the label once, and the app remembers the barcode.'
        }>
        {offline && <Button kind="primary" label="Try again" onPress={() => look(state.code)} />}
        <Button
          kind={offline ? undefined : 'primary'}
          label="Type it in"
          onPress={() => router.replace({ pathname: '/food/custom', params: { barcode: state.code } })}
        />
        <Button label="Scan another" onPress={() => setState({ step: 'scan' })} />
      </Empty>
    </Screen>
  );
}
