// Search and filters, shared by the Exercises tab and the picker.
import { useState, type ReactElement } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { muscleNames } from '@/domain/muscles';
import { searchExercises, type ExerciseFilters } from '@/domain/search';
import { EQUIPMENT, MUSCLES, PATTERNS, type Exercise } from '@/domain/types';
import { useLibrary } from '@/state/data';
import { Button, Choice, Field, styles } from '@/ui/controls';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

export function ExerciseList({ onPick, header }: { onPick: (exercise: Exercise) => void; header?: ReactElement }) {
  const { colors } = useTheme();
  const library = useLibrary();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<ExerciseFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const results = searchExercises(library ?? [], query, filters);
  const active = Object.values(filters).filter(Boolean).length;
  const set = (patch: ExerciseFilters) => setFilters((f) => ({ ...f, ...patch }));

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 8 }}
      data={results}
      keyExtractor={(e) => e.id}
      ListHeaderComponent={
        <View style={{ gap: 10, paddingBottom: 4 }}>
          {header}
          <Field
            label="Search by name"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          <Button
            label={showFilters ? 'Hide filters' : active ? `Filters (${active})` : 'Filters'}
            onPress={() => setShowFilters(!showFilters)}
          />
          {showFilters && (
            <View style={{ gap: 12 }}>
              <Choice
                label="Muscle"
                options={MUSCLES}
                value={filters.muscle}
                onChange={(muscle) => set({ muscle })}
                clearable
              />
              <Choice
                label="Equipment"
                options={EQUIPMENT}
                value={filters.equipment}
                onChange={(equipment) => set({ equipment })}
                clearable
              />
              <Choice
                label="Movement"
                options={PATTERNS}
                value={filters.pattern}
                onChange={(pattern) => set({ pattern })}
                clearable
              />
              <Choice
                label="Type"
                options={['compound', 'isolation'] as const}
                value={filters.mechanic}
                onChange={(mechanic) => set({ mechanic })}
                clearable
              />
              {active > 0 && <Button label="Clear filters" onPress={() => setFilters({})} />}
            </View>
          )}
          {library && (
            <Text variant="small" quiet>
              {results.length} exercises
            </Text>
          )}
        </View>
      }
      ListEmptyComponent={library ? <Text quiet>No matches. Try fewer words or clear the filters.</Text> : undefined}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => onPick(item)}
          style={[styles.panel, { backgroundColor: colors.panel, minHeight: TOUCH, gap: 2 }]}>
          <Text variant="name">{item.name}</Text>
          <Text variant="small" quiet>
            {muscleNames(item.primaryMuscles)} · {item.equipment}
          </Text>
        </Pressable>
      )}
    />
  );
}
