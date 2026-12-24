import { lockScreenAvailable } from '@/platform/lock-screen';
import { siriAvailable } from '@/platform/quick-actions';
import { Header, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

const WAYS = [
  {
    title: 'App icon',
    text: 'Touch and hold the app icon to start today’s workout, log a meal or log your weight.',
  },
  {
    title: 'Siri and Shortcuts',
    text: 'Say “Start my workout in Workout”, or find the three actions in the Shortcuts app.',
  },
  {
    title: 'Action button',
    text: 'In the Settings app, open Action Button, choose Shortcut, then pick Start workout.',
  },
  {
    title: 'Lock screen and Dynamic Island',
    text: 'While a workout runs, your next set and the rest countdown stay on the lock screen.',
  },
  {
    title: 'Home screen widget',
    text: 'Touch and hold the home screen, tap Edit, then Add Widget, and search for Workout.',
  },
];

export default function ShortcutsScreen() {
  return (
    <Screen>
      <Header title="Shortcuts and widgets" />
      {WAYS.map((w) => (
        <Panel key={w.title}>
          <Text variant="name">{w.title}</Text>
          <Text quiet>{w.text}</Text>
        </Panel>
      ))}
      <Text variant="small" quiet>
        {siriAvailable && lockScreenAvailable
          ? 'With a free Apple ID, the widget may not show your plan. It still starts today’s workout.'
          : 'These work in the installed iPhone app, not in Expo Go.'}
      </Text>
    </Screen>
  );
}
