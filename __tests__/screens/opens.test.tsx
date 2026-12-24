import { freshDb, openApp } from '../support/app';

jest.setTimeout(60_000);
beforeEach(freshDb);

test.each([
  ['/', 'Today'],
  ['/workouts', 'Workouts'],
  ['/history', 'Progress'],
  ['/exercises', 'Exercises'],
  ['/settings', 'Settings'],
  ['/schedule', 'Repeats'],
  ['/food', 'Water'],
  ['/cardio', 'Go outside'],
  ['/awards', 'Weeks off'],
])('%s opens with an empty app', async (url, text) => {
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  const screen = await openApp(url);
  expect(screen.getAllByText(text)).not.toHaveLength(0);
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
});
