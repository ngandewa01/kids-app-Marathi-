// Jest cannot load a SQLite file as a module. Anything that requires a .db file (the bundled content
// database) gets this stand-in asset id instead. The real file is covered by the bundle export.
module.exports = 1;
