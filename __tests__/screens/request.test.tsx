import { fireEvent } from '@testing-library/react-native';

import { freshDb, openApp, settle, touch } from '../support/app';

jest.setTimeout(60_000);

test('a request says back what was left out', async () => {
  await freshDb();
  const screen = await openApp('/coach/request');
  await fireEvent.changeText(screen.getByLabelText('What do you want to train?'), 'legs, no barbell, one hour');
  await settle();
  await touch(screen.getByText('Build it'));
  expect(screen.getByText(/60 min · .*no barbell/)).toBeTruthy();
});
