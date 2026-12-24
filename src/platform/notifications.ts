// Local notifications only. Failures are ignored: the timer on screen still works.
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // With the app open, the screen plays its own chime.
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function allowed(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function cancel(id: string) {
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {}
}

/** Replaces any notification with the same id. */
export async function scheduleAt(id: string, date: Date, title: string, body: string) {
  try {
    await cancel(id);
    if (date.getTime() <= Date.now() || !(await allowed())) return;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  } catch (error) {
    console.warn('Could not schedule a notification', error);
  }
}
