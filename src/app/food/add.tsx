import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { current, macros, MealItemEditor, type DraftItem } from '@/components/meal-items';
import { MEALS, type Food, type MealSlot } from '@/domain/diary';
import { parseMeal, scale, searchFoods, total, type MealItem } from '@/domain/foods';
import { SLOT_NAMES, slotAt } from '@/domain/nutrition';
import { storeOwnPhoto } from '@/platform/files';
import { searchPackaged, type FoundFood } from '@/platform/food-lookup';
import { listen } from '@/platform/voice';
import { readMeal, useAi } from '@/state/ai';
import { newId } from '@/state/data';
import { useDiary, useEntries } from '@/state/diary';
import { useToday } from '@/state/today';
import { Button, Choice, Field, ListGroup, ListRow, Panel, Screen, SectionTitle, Segmented } from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const fromFood = (f: Food | FoundFood): MealItem => ({
  name: f.name,
  portion: f.serving,
  grams: f.grams,
  kcal: f.kcal,
  protein: f.protein,
  carbs: f.carbs,
  fat: f.fat,
  source: f.brand || 'your saved foods',
});

export default function AddFoodScreen() {
  const params = useLocalSearchParams<{ date?: string; slot?: MealSlot; id?: string }>();
  const meals = useEntries('meals');
  const foods = useEntries('foods');
  if (!meals || !foods) return null;
  return <AddFood key={params.id} params={params} foods={foods} editing={meals.find((m) => m.id === params.id)} />;
}

function AddFood({
  params,
  foods,
  editing,
}: {
  params: { date?: string; slot?: MealSlot };
  foods: Food[];
  editing?: NonNullable<ReturnType<typeof useEntries<'meals'>>>[number];
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();
  const diary = useDiary();
  const ai = useAi();
  const today = useToday();
  const date = editing?.localDate ?? params.date ?? today;
  // eslint-disable-next-line local/no-clock-in-render -- the meal that fits the time this screen was opened
  const [slot, setSlot] = useState<MealSlot>(editing?.slot ?? params.slot ?? slotAt(new Date().getHours()));
  const [mode, setMode] = useState<'words' | 'search' | 'saved'>('words');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [listening, setListening] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const [packaged, setPackaged] = useState<{ query: string; found: FoundFood[] } | null>(null);
  const [recipe, setRecipe] = useState('');
  const [items, setItems] = useState<DraftItem[]>(
    editing
      ? [
          {
            key: editing.id,
            by: 1,
            foodId: editing.foodId,
            base: {
              ...scale(editing, 1),
              name: editing.name,
              portion: editing.portion,
              grams: /^(\d+) g$/.test(editing.portion) ? parseInt(editing.portion, 10) : null,
              source: 'what you saved',
            },
          },
        ]
      : [],
  );
  const add = (found: MealItem[], foodId: string | null = null) =>
    setItems((all) => [...all, ...found.map((base) => ({ key: newId(), base, by: 1, foodId }))]);

  const read = async (words: string, image: string | null) => {
    setMessage('');
    if (!image && !words.trim()) return;
    // The phone's model only helps with photos and with words the plain reader does not know.
    const plain = image ? [] : parseMeal(words);
    const unsure = plain.length === 0 || plain.some((i) => !i.source);
    if (image && !ai?.images) return setMessage(`The photo is kept with the meal. Say what is on it. ${ai?.why || ''}`);
    if (!ai?.text || (!image && !unsure)) {
      add(plain);
      setText('');
      return;
    }
    setBusy(true);
    try {
      const found = await readMeal(words, image ?? undefined);
      if (found.length) {
        add(found);
        setText('');
      } else setMessage('No food found. Describe it instead.');
    } catch {
      if (plain.length) {
        add(plain);
        setText('');
      } else setMessage('That did not work. Describe the meal instead.');
    } finally {
      setBusy(false);
    }
  };

  const takePhoto = async (camera: boolean) => {
    setMessage('');
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
        return setMessage('Allow the camera in Settings.');
      const result = await (camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync)({
        mediaTypes: ['images'],
        quality: 0.6,
      });
      if (result.canceled) return;
      setPhoto(result.assets[0].uri);
      await read(text, result.assets[0].uri);
    } catch {
      setMessage('The photo could not be opened.');
    }
  };

  const speak = () => {
    if (listening) return stop.current?.();
    let heard = '';
    setMessage('');
    setListening(true);
    stop.current = listen({
      onText: (t) => {
        heard = t;
        setText(t);
      },
      onEnd: (problem) => {
        setListening(false);
        if (problem) setMessage(problem);
        else if (heard) read(heard, null);
      },
    });
  };

  const shown = items.map(current);
  const sum = total(shown);
  const save = async () => {
    let file: string | null = editing?.photo ?? null;
    if (photo) {
      file = `${newId()}.jpg`;
      await storeOwnPhoto(photo, file);
    }
    const entries = shown.map((i, n) => ({
      id: n === 0 && editing ? editing.id : newId(),
      localDate: date,
      slot,
      name: i.name,
      portion: i.portion,
      foodId: items[n].foodId ?? null,
      photo: n === 0 ? file : null,
      kcal: i.kcal,
      protein: i.protein,
      carbs: i.carbs,
      fat: i.fat,
    }));
    await diary.save('meals', ...entries);
    if (recipe.trim())
      await diary.save('foods', {
        id: newId(),
        name: recipe.trim(),
        brand: '',
        barcode: null,
        serving: '1 serving',
        grams: null,
        parts: shown.map(({ name, portion, kcal, protein, carbs, fat }) => ({
          name,
          portion,
          kcal,
          protein,
          carbs,
          fat,
        })),
        ...sum,
      });
    router.back();
  };

  const local = mode === 'search' && text.trim().length > 1 ? searchFoods(text, 12) : [];
  const saved = foods.filter((f) => f.name.toLowerCase().includes(text.trim().toLowerCase()));

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Choice label="Meal" options={MEALS} names={SLOT_NAMES} value={slot} onChange={(s) => s && setSlot(s)} />
      {!editing && (
        <Panel>
          <Segmented
            hideLabel
            label="How to add"
            options={['words', 'search', 'saved'] as const}
            names={{ words: 'Describe', search: 'Search', saved: 'Saved' }}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setText('');
              setMessage('');
            }}
          />
          <Field
            label={mode === 'words' ? 'What did you eat?' : mode === 'search' ? 'Food' : 'Find a saved food'}
            placeholder={
              mode === 'words'
                ? '2 scrambled eggs, 2 slices sourdough toast, 1 tbsp butter'
                : mode === 'search'
                  ? 'Banana'
                  : ''
            }
            value={text}
            onChangeText={setText}
            multiline={mode === 'words'}
            style={mode === 'words' ? { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 } : undefined}
          />
          {mode === 'words' && (
            <>
              <Button
                kind="primary"
                icon="check"
                label={busy ? 'Reading…' : 'Work it out'}
                disabled={busy || !text.trim()}
                onPress={() => read(text, null)}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Button grow raised icon="mic" label={listening ? 'Stop' : 'Say it'} onPress={speak} />
                <Button grow raised icon="camera" label="Photo" onPress={() => takePhoto(true)} />
                <Button grow raised icon="image" label="Library" onPress={() => takePhoto(false)} />
              </View>
            </>
          )}
          <Button
            raised
            icon="qr"
            label="Scan a barcode"
            onPress={() => router.replace({ pathname: '/food/scan', params: { date, slot } })}
          />
          {busy && <ActivityIndicator color={colors.accentText} />}
          {!!message && <Text>{message}</Text>}
          {photo && (
            <Text variant="small" quiet>
              The photo will be saved with this meal.
            </Text>
          )}
        </Panel>
      )}

      {mode === 'search' && text.trim().length > 1 && (
        <>
          <ListGroup>
            {local.map((f) => (
              <ListRow
                key={f.name}
                title={f.name}
                detail={`${f.kcal} kcal · ${macros(f)} per 100 g`}
                action={{
                  icon: 'plus',
                  label: `Add ${f.name}`,
                  onPress: () => add([{ ...f, portion: '100 g', grams: 100, source: f.name }]),
                }}
              />
            ))}
            {packaged?.query === text &&
              packaged.found.map((f, i) => (
                <ListRow
                  key={`${f.barcode}-${i}`}
                  title={f.name}
                  detail={[f.brand, `${f.kcal} kcal`, f.serving].filter(Boolean).join(' · ')}
                  action={{ icon: 'plus', label: `Add ${f.name}`, onPress: () => add([fromFood(f)]) }}
                />
              ))}
          </ListGroup>
          {local.length === 0 && <Text quiet>Not in the built-in list.</Text>}
          <Button
            icon="search"
            label={busy ? 'Searching…' : 'Search packaged foods online'}
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              setMessage('');
              try {
                const found = await searchPackaged(text.trim());
                setPackaged({ query: text, found });
                if (found.length === 0) setMessage('Nothing found online either.');
              } catch {
                setMessage('The online search needs a connection. Try again later.');
              } finally {
                setBusy(false);
              }
            }}
          />
          <Text variant="small" quiet>
            Sends only these words to Open Food Facts, a free public database.
          </Text>
        </>
      )}
      {mode === 'saved' && (
        <ListGroup>
          <ListRow icon="plus" title="Make a food of your own" onPress={() => router.push('/food/custom')} />
          {saved.slice(0, 40).map((f) => (
            <ListRow
              key={f.id}
              title={f.name}
              detail={[f.parts ? `${f.parts.length} ingredients` : f.brand, f.serving, `${f.kcal} kcal`]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push({ pathname: '/food/custom', params: { id: f.id } })}
              action={{ icon: 'plus', label: `Add ${f.name}`, onPress: () => add([fromFood(f)], f.id) }}
            />
          ))}
        </ListGroup>
      )}

      {items.length > 0 && (
        <>
          {!editing && <SectionTitle title="Check it" note={`${sum.kcal} kcal · ${macros(sum)}`} />}
          {items.map((item) => (
            <MealItemEditor
              key={item.key}
              item={item}
              onChange={(next) => setItems(items.map((i) => (i.key === next.key ? next : i)))}
              onRemove={() => {
                if (editing) {
                  diary.remove('meals', editing.id, `Deleted ${editing.name}`);
                  router.back();
                  return;
                }
                setItems(items.filter((i) => i.key !== item.key));
                toast({ message: `Removed ${item.base.name}`, undo: () => setItems(items) });
              }}
            />
          ))}
          {items.length > 1 && (
            <Field
              label="Save together as a recipe (optional)"
              placeholder="Name it to reuse it"
              value={recipe}
              onChangeText={setRecipe}
            />
          )}
          <Button
            kind="primary"
            icon="check"
            label={editing ? 'Save changes' : `Add to ${SLOT_NAMES[slot].toLowerCase()}`}
            disabled={busy}
            onPress={save}
          />
        </>
      )}
    </Screen>
  );
}
