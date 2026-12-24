// What the screen tests need from the phone. The rest of the app is the real thing.
/* global jest */
jest.mock('expo-sqlite', () => {
  const { createElement, useEffect, useState, createContext, use } = require('react');
  const Context = createContext(null);
  return {
    SQLiteProvider: ({ children, onInit }) => {
      const { db } = require('./__tests__/support/app');
      const [ready, setReady] = useState(false);
      useEffect(() => {
        onInit(db).then(() => setReady(true));
      }, [db, onInit]);
      return ready ? createElement(Context, { value: db }, children) : null;
    },
    useSQLiteContext: () => use(Context),
  };
});
// The browser versions, which do nothing or say that the phone is needed.
jest.mock('@/platform/notifications', () => require('./src/platform/notifications.web'));
jest.mock('@/platform/youtube-player', () => ({ YouTubePlayer: () => null }));
jest.mock('@/platform/quick-actions', () => ({
  siriAvailable: false,
  setIconMenu: () => {},
  listenForEntries: () => () => {},
}));
jest.mock('@/platform/chime', () => ({ chime: () => {}, prepareChime: () => {} }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
