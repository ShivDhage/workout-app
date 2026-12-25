// The browser build is only used for development checks. expo-sqlite needs these there.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');
// `npm run phone` puts this server on a public address, and it hands out any file in the project folder that it can
// read, also one that git ignores. So it only sees the folders the app is made of, not .env, backups or notes.
const APP = ['src', 'assets', 'modules', 'node_modules', '\\.expo', 'package\\.json', 'app\\.json', 'tsconfig\\.json'];
const root = __dirname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [config.resolver.blockList ?? []]
  .flat()
  .concat(new RegExp(`^${root}[\\\\/](?!(?:${APP.join('|')})(?:[\\\\/]|$)).+`));
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

module.exports = config;
