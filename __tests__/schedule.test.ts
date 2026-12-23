import { addDays, isDateKey, localDate, monthGrid, weekday, weekOf } from '@/domain/dates';
import {
  addToDay,
  dayStatus,
  moveDay,
  nextPlanned,
  plannedOn,
  setAlternating,
  setThisWeek,
  weekdayWorkouts,
  weekLetter,
  setWeekday,
  skipOnDay,
  type Schedule,
} from '@/domain/schedule';

let n = 0;
const newId = () => `id-${++n}`;
// 2026-12-21 is a Monday.
const MON = '2026-12-21';
const plan = (): Schedule => {
  let rules = setWeekday([], 1, ['a'], MON, newId);
  rules = setWeekday(rules, 3, ['a'], MON, newId);
  rules = setWeekday(rules, 5, ['a'], MON, newId);
  rules = setWeekday(rules, 0, ['b'], MON, newId);
  return { rules, overrides: [] };
};
const week = (s: Schedule, from = MON) => weekOf(from, 1).map((d) => plannedOn(d, s).join(''));

describe('dates', () => {
  it('handles week boundaries, month ends and daylight saving dates', () => {
    expect(weekOf('2026-12-27', 1)[0]).toBe(MON);
    expect(weekOf('2026-12-27', 0)[0]).toBe('2026-12-27');
    // US daylight saving changes in 2027, and a year end.
    expect([
      addDays('2027-03-13', 1),
      addDays('2027-03-14', 1),
      addDays('2027-11-07', 1),
      addDays('2026-12-31', 1),
    ]).toEqual(['2027-03-14', '2027-03-15', '2027-11-08', '2027-01-01']);
    expect(weekday(MON)).toBe(1);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(monthGrid(2026, 12, 1).flat().filter(Boolean)).toHaveLength(31);
  });
  it('takes the date from the local clock, so travel does not move logged days', () => {
    expect(localDate(new Date(2026, 11, 23, 0, 5))).toBe('2026-12-23');
    expect(localDate(new Date(2026, 11, 23, 23, 55))).toBe('2026-12-23');
  });
});

describe('schedule', () => {
  it('repeats the week', () => {
    expect(week(plan())).toEqual(['a', '', 'a', '', 'a', '', 'b']);
    expect(week(plan(), '2027-03-15')).toEqual(['a', '', 'a', '', 'a', '', 'b']);
    expect(nextPlanned('2026-12-22', plan())).toEqual({ date: '2026-12-23', workoutIds: ['a'] });
  });

  it('moves, skips and adds for one week only', () => {
    const s = plan();
    let overrides = moveDay(s.overrides, '2026-12-23', '2026-12-24', 'a', newId);
    overrides = skipOnDay(overrides, '2026-12-25', 'a', newId);
    overrides = addToDay(overrides, '2026-12-22', 'b', newId);
    expect(week({ ...s, overrides })).toEqual(['a', 'b', '', 'a', '', '', 'b']);
    expect(week({ ...s, overrides }, '2026-12-28')).toEqual(week(s));
    // Undoing by hand leaves no trace.
    const back = moveDay(
      moveDay(s.overrides, '2026-12-23', '2026-12-24', 'a', newId),
      '2026-12-24',
      '2026-12-23',
      'a',
      newId,
    );
    expect(back).toEqual([]);
    expect(skipOnDay(addToDay([], MON, 'b', newId), MON, 'b', newId)).toEqual([]);
  });

  it('does not change past weeks when the plan changes', () => {
    const s = plan();
    const later = '2026-12-30';
    const rules = setWeekday(s.rules, 1, ['b'], later, newId);
    const next = { ...s, rules };
    expect(plannedOn(MON, next)).toEqual(['a']);
    expect(plannedOn('2026-12-28', next)).toEqual(['a']);
    expect(plannedOn('2027-01-04', next)).toEqual(['b']);
  });

  it('works out each day', () => {
    const trained = new Set([MON]);
    expect(dayStatus(MON, '2026-12-23', ['a'], trained)).toBe('done');
    expect(dayStatus('2026-12-22', '2026-12-23', ['a'], trained)).toBe('missed');
    expect(dayStatus('2026-12-23', '2026-12-23', ['a'], trained)).toBe('planned');
    expect(dayStatus('2026-12-24', '2026-12-23', [], trained)).toBe('rest');
  });
});

describe('alternating weeks', () => {
  const alternating = () => {
    let rules = setAlternating(plan().rules, MON, MON, newId);
    // Week B trains on Tuesday only.
    for (const day of [1, 3, 5, 0]) rules = setWeekday(rules, day, [], MON, newId, 'B', MON);
    return setWeekday(rules, 2, ['c'], MON, newId, 'B', MON);
  };

  it('takes turns, also across years and before the anchor', () => {
    const s = { rules: alternating(), overrides: [] };
    expect(week(s)).toEqual(['a', '', 'a', '', 'a', '', 'b']);
    expect(week(s, '2026-12-28')).toEqual(['', 'c', '', '', '', '', '']);
    expect(week(s, '2027-01-04')).toEqual(week(s));
    expect([weekLetter(MON, '2026-12-20'), weekLetter(MON, '2027-03-15')]).toEqual(['B', 'A']);
    expect(nextPlanned('2026-12-27', s)).toEqual({ date: '2026-12-29', workoutIds: ['c'] });
  });

  it('can be told which week it is without rewriting the past', () => {
    const later = '2026-12-30';
    const rules = setThisWeek(alternating(), 'A', '2026-12-28', later, newId);
    const s = { rules, overrides: [] };
    expect(plannedOn('2026-12-29', s)).toEqual(['c']);
    expect(plannedOn('2026-12-30', s)).toEqual(['a']);
    expect(plannedOn(MON, s)).toEqual(['a']);
    expect(weekdayWorkouts(rules, 2, later, 'B')).toEqual(['c']);
  });

  it('goes back to one week by keeping week A', () => {
    const rules = setAlternating(alternating(), null, '2027-01-06', newId);
    const s = { rules, overrides: [] };
    expect(week(s, '2027-01-11')).toEqual(['a', '', 'a', '', 'a', '', 'b']);
    expect(plannedOn('2026-12-29', s)).toEqual(['c']);
  });
});
