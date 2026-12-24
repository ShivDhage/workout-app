// The running workout on the lock screen, and the plan for the home screen widget. Only in the installed iPhone app.
import { requireOptionalNativeModule } from 'expo';

import type { LockScreenState, PlannedDay } from '@/domain/lock-screen';

type Native = {
  show(workout: string, started: number, stateJson: string): Promise<boolean>;
  hide(): Promise<void>;
  setWeek(group: string, weekJson: string): Promise<void>;
};
const native = requireOptionalNativeModule<Native>('LockScreen');
/** Also in app.json and targets/widget/Info.plist. */
const GROUP = 'group.com.shivdhage.workout';

export const lockScreenAvailable = native != null;

export async function showOnLockScreen(workout: string, startedAt: string, state: LockScreenState) {
  try {
    await native?.show(workout, Date.parse(startedAt) / 1000, JSON.stringify(state));
  } catch (error) {
    console.warn('Could not show the workout on the lock screen', error);
  }
}

export async function clearLockScreen() {
  try {
    await native?.hide();
  } catch {}
}

export async function setWidgetWeek(week: PlannedDay[]) {
  try {
    await native?.setWeek(GROUP, JSON.stringify(week));
  } catch {}
}
