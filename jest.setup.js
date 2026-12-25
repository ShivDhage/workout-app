// What the screen tests need from the phone. The rest of the app is the real thing.
/* global jest */
jest.mock('expo-sqlite', () => {
  const { createElement, useEffect, useState, createContext, use } = require('react');
  const Context = createContext(null);
  return {
    SQLiteProvider: ({ children, onInit }) => {
      const { db } = require('./__tests__/support/app');
      const [ready, setReady] = useState(false);
      const [error, setError] = useState(null);
      useEffect(() => {
        onInit(db).then(() => setReady(true), setError);
      }, [db, onInit]);
      if (error) throw error;
      return ready ? createElement(Context, { value: db }, children) : null;
    },
    useSQLiteContext: () => use(Context),
    openDatabaseAsync: async () => require('./__tests__/support/app').db,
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
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true, isInternetReachable: true }) }));
// Held at a version that only comes as an ES module, which Jest cannot require. Only SVG style sheets use it.
jest.mock('css-select', () => ({}));
