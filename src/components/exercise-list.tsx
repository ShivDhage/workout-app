// Search and filters, shared by the Exercises tab and the picker.
import { useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';

import { muscleNames } from '@/domain/muscles';
import { searchExercises, type ExerciseFilters } from '@/domain/search';
import { EQUIPMENT, MUSCLES, PATTERNS, type Exercise } from '@/domain/types';
import { useLibrary, useSettings } from '@/state/data';
import { Button, Choice, Empty, IconButton, ListRow, Panel, SwitchRow, useTabInsets } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { FONTS, RADIUS, TOUCH, useTheme } from '@/ui/theme';

import { Thumb } from './thumb';

export function ExerciseList({
  onPick,
  header,
  tab,
}: {
  onPick: (exercise: Exercise) => void;
  header?: ReactElement;
  tab?: boolean;
}) {
  const insets = useTabInsets();
  const { colors } = useTheme();
  const library = useLibrary();
  const settings = useSettings();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<ExerciseFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const results = searchExercises(library ?? [], query, filters);
  const active = Object.values(filters).filter(Boolean).length;
  const set = (patch: ExerciseFilters) => setFilters((f) => ({ ...f, ...patch }));

  return (
    <FlatList
      contentInsetAdjustmentBehavior={tab ? 'never' : 'automatic'}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 640, alignSelf: 'center' },
        tab && { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
      data={results}
      keyExtractor={(e) => e.id}
      ListHeaderComponent={
        <View style={{ gap: 12, paddingBottom: 12 }}>
          {header}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={[search.box, { backgroundColor: colors.control }]}>
              <Icon name="search" color={colors.quiet} size={18} />
              <TextInput
                accessibilityLabel="Search by name"
                placeholder="Search by name"
                placeholderTextColor={colors.quiet}
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                clearButtonMode="while-editing"
                maxFontSizeMultiplier={1.3}
                style={[search.input, { color: colors.text }]}
              />
            </View>
            <IconButton
              kind={showFilters || active ? 'primary' : 'filled'}
              icon="sliders"
              label={showFilters ? 'Hide filters' : active ? `Filters (${active})` : 'Filters'}
              onPress={() => setShowFilters(!showFilters)}
            />
          </View>
          {showFilters && (
            <Panel>
              {settings?.gym && (
                <SwitchRow
                  label={`Only what ${settings.gym.name} has`}
                  value={!!filters.gym}
                  onChange={(on) => set({ gym: on ? settings.gym!.equipment : undefined })}
                />
              )}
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
            </Panel>
          )}
          {library && (
            <Text variant="eyebrow" quiet>
              {results.length} exercises
            </Text>
          )}
        </View>
      }
      ListEmptyComponent={
        library ? <Empty icon="search" title="No matches" text="Try fewer words or clear the filters." /> : undefined
      }
      renderItem={({ item, index }) => {
        const first = index === 0;
        const last = index === results.length - 1;
        return (
          <View
            style={[
              { backgroundColor: colors.panel, borderColor: colors.border },
              first && { borderTopLeftRadius: RADIUS.panel, borderTopRightRadius: RADIUS.panel },
              last && { borderBottomLeftRadius: RADIUS.panel, borderBottomRightRadius: RADIUS.panel },
              { borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, overflow: 'hidden' },
            ]}>
            <ListRow
              leading={<Thumb exercise={item} />}
              title={item.name}
              detail={[muscleNames(item.primaryMuscles), item.equipment].filter(Boolean).join(' · ')}
              onPress={() => onPick(item)}
            />
          </View>
        );
      }}
    />
  );
}

const search = StyleSheet.create({
  box: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, paddingHorizontal: 14 },
  input: { flex: 1, minHeight: TOUCH, fontFamily: FONTS.regular, fontSize: 16 },
});
