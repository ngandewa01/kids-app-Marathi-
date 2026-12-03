const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Rive animation files and prebuilt SQLite files (content databases) are bundled as assets.
config.resolver.assetExts.push('riv', 'db');

module.exports = config;
