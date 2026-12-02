'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const lib = require('../scripts/lib');

const project = lib.loadProject();

// A small, valid project used as the base for the negative tests below.
function miniProject() {
  return {
    apps: [{
      id: 'demo', locale: 'xx-XX', regions: ['IN-XX'],
      themeColor: '#123456', backgroundColor: '#ffffff',
    }],
    content: {
      categories: [{
        id: 'colors', emoji: '🎨',
        items: [
          { id: 'c1', emoji: '🟥' },
          { id: 'c2', emoji: '🟦' },
          { id: 'c3', emoji: '🟩' },
        ],
      }],
    },
    locales: {
      'xx-XX': {
        ui: Object.fromEntries(lib.REQUIRED_UI.map((k) => [k, `text-${k}`])),
        categories: { colors: 'Colors' },
        items: {
          c1: { name: 'Red' },
          c2: { name: 'Blue' },
          c3: { name: 'Green' },
        },
      },
    },
  };
}

test('the real project in this repository is valid', () => {
  assert.deepEqual(lib.validateProject(project), []);
});

test('every app in apps.json has a matching locale file', () => {
  for (const app of project.apps) {
    assert.ok(project.locales[app.locale], `missing locales/${app.locale}.json`);
  }
});

test('the mini project used by the negative tests is valid', () => {
  assert.deepEqual(lib.validateProject(miniProject()), []);
});

test('a missing UI string is reported', () => {
  const p = miniProject();
  delete p.locales['xx-XX'].ui.learn;
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('ui.learn')), errors.join('\n'));
});

test('a missing item translation is reported', () => {
  const p = miniProject();
  delete p.locales['xx-XX'].items.c2;
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('items.c2 is missing')), errors.join('\n'));
});

test('a typo in a locale item key is reported', () => {
  const p = miniProject();
  p.locales['xx-XX'].items.c9 = { name: 'Typo' };
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('items.c9 does not exist')), errors.join('\n'));
});

test('an item with neither emoji nor symbol is reported', () => {
  const p = miniProject();
  p.content.categories[0].items[0] = { id: 'c1' };
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('needs an emoji or a symbol')), errors.join('\n'));
});

test('a locale can supply the emoji or symbol for an item', () => {
  const p = miniProject();
  p.content.categories[0].items[0] = { id: 'c1' };
  p.locales['xx-XX'].items.c1.symbol = 'A';
  assert.deepEqual(lib.validateProject(p), []);
});

test('a category with fewer than 3 items is reported', () => {
  const p = miniProject();
  p.content.categories[0].items.pop();
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('at least 3 items')), errors.join('\n'));
});

test('two apps cannot share one language', () => {
  const p = miniProject();
  p.apps.push({ ...p.apps[0], id: 'demo-2' });
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('already has an app')), errors.join('\n'));
});

test('regions must be valid India codes', () => {
  const p = miniProject();
  p.apps[0].regions = ['MH'];
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('regions must be')), errors.join('\n'));
});

test('every language in the project has exactly one app', () => {
  const localesWithApps = project.apps.map((a) => a.locale).sort();
  assert.deepEqual(localesWithApps, Object.keys(project.locales).sort());
});

test('an app that points at a missing locale is reported', () => {
  const p = miniProject();
  p.apps[0].locale = 'yy-YY';
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('no locales/yy-YY.json')), errors.join('\n'));
});

test('duplicate app ids are reported', () => {
  const p = miniProject();
  p.apps.push({ ...p.apps[0] });
  const errors = lib.validateProject(p);
  assert.ok(errors.some((e) => e.includes('duplicate app id')), errors.join('\n'));
});

test('buildAppConfig merges shared content with one language', () => {
  const p = miniProject();
  const cfg = lib.buildAppConfig(p.apps[0], p.content, p.locales['xx-XX']);
  assert.equal(cfg.lang, 'xx-XX');
  assert.equal(cfg.categories[0].title, 'Colors');
  assert.deepEqual(cfg.categories[0].items[0], { id: 'c1', name: 'Red', emoji: '🟥' });
});

test('Marathi config uses Marathi text and the shared item ids', () => {
  const app = project.apps.find((a) => a.id === 'marathi');
  const cfg = lib.buildAppConfig(app, project.content, project.locales[app.locale]);
  assert.equal(cfg.lang, 'mr-IN');
  assert.deepEqual(cfg.regions, ['IN-MH']);
  const numbers = cfg.categories.find((c) => c.id === 'numbers');
  assert.deepEqual(numbers.items[0], { id: 'number-1', name: 'एक', symbol: '१' });
  const english = project.apps.find((a) => a.id === 'english');
  const engCfg = lib.buildAppConfig(english, project.content, project.locales[english.locale]);
  // Same shared topics, same item ids, different language. (Marathi has its own alphabet groups.)
  const ids = (c, cat) => c.categories.find((x) => x.id === cat).items.map((i) => i.id);
  assert.deepEqual(ids(cfg, 'numbers'), ids(engCfg, 'numbers'));
  assert.deepEqual(ids(cfg, 'animals'), ids(engCfg, 'animals'));
});

test('renderTemplate escapes values and rejects unknown placeholders', () => {
  assert.equal(
    lib.renderTemplate('<title>{{TITLE}}</title>', { TITLE: 'A & <B>' }),
    '<title>A &amp; &lt;B&gt;</title>',
  );
  assert.throws(() => lib.renderTemplate('{{MISSING}}', {}), /MISSING/);
});

test('manifest uses the localized name and language', () => {
  const p = miniProject();
  const m = lib.buildManifest(p.apps[0], p.locales['xx-XX'].ui);
  assert.equal(m.name, 'text-appName');
  assert.equal(m.lang, 'xx-XX');
  assert.equal(m.theme_color, '#123456');
});
