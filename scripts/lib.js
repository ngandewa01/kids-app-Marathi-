'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

// Every locale must translate these UI strings. The Android app reads them by key.
const REQUIRED_UI = [
  'appName', 'welcome', 'learn', 'quiz', 'home', 'back', 'chooseCategory',
  'listen', 'next', 'score', 'whichIsIt', 'correct', 'tryAgain', 'finished', 'playAgain',
  'trace', 'clear', 'settings', 'holdToReset', 'sound', 'voice',
];

const LOCALE_TAG = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const APP_ID = /^[a-z0-9-]+$/;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const REGION = /^IN(-[A-Z]{2})?$/; // "IN" for all of India, or an ISO 3166-2 code such as IN-MH
const MIN_ITEMS_PER_CATEGORY = 3; // quiz shows 1 correct + 2 wrong options

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Reads apps.json, content/items.json and every locales/*.json.
function loadProject(root = ROOT) {
  const locales = {};
  const localeDir = path.join(root, 'locales');
  for (const file of fs.readdirSync(localeDir)) {
    if (file.endsWith('.json')) {
      locales[path.basename(file, '.json')] = readJson(path.join(localeDir, file));
    }
  }
  return {
    apps: readJson(path.join(root, 'apps.json')).apps,
    content: readJson(path.join(root, 'content', 'items.json')),
    locales,
  };
}

function validateContent(content) {
  const errors = [];
  const cats = content && content.categories;
  if (!Array.isArray(cats) || cats.length === 0) {
    return ['content: "categories" must be a non-empty array'];
  }
  const catIds = new Set();
  const itemIds = new Set();
  for (const cat of cats) {
    if (!isNonEmptyString(cat.id) || catIds.has(cat.id)) {
      errors.push(`content: duplicate or missing category id ${JSON.stringify(cat.id)}`);
    }
    catIds.add(cat.id);
    if (!Array.isArray(cat.items) || cat.items.length < MIN_ITEMS_PER_CATEGORY) {
      errors.push(`content: category "${cat.id}" needs at least ${MIN_ITEMS_PER_CATEGORY} items`);
    }
    for (const item of cat.items || []) {
      if (!isNonEmptyString(item.id) || itemIds.has(item.id)) {
        errors.push(`content: duplicate or missing item id ${JSON.stringify(item.id)}`);
      }
      itemIds.add(item.id);
    }
  }
  return errors;
}

// Categories a language gets. 'only' limits a category to these languages; 'except' leaves them out.
function categoriesFor(content, localeTag) {
  return content.categories.filter((c) => {
    if (Array.isArray(c.only) && !c.only.includes(localeTag)) return false;
    if (Array.isArray(c.except) && c.except.includes(localeTag)) return false;
    return true;
  });
}

function validateLocale(name, locale, content) {
  const errors = [];
  const p = `locale ${name}`;
  if (!LOCALE_TAG.test(name)) errors.push(`${p}: file name must be a BCP 47 tag such as mr-IN`);
  if (!locale || typeof locale !== 'object') return [`${p}: not a JSON object`];

  const ui = locale.ui || {};
  for (const key of REQUIRED_UI) {
    if (!isNonEmptyString(ui[key])) errors.push(`${p}: ui.${key} is missing or empty`);
  }

  const cats = locale.categories || {};
  const items = locale.items || {};
  const applicable = categoriesFor(content, name);
  for (const cat of applicable) {
    if (!isNonEmptyString(cats[cat.id])) errors.push(`${p}: categories.${cat.id} is missing`);
    for (const item of cat.items) {
      const t = items[item.id];
      if (!t) {
        errors.push(`${p}: items.${item.id} is missing`);
        continue;
      }
      if (!isNonEmptyString(t.name)) errors.push(`${p}: items.${item.id}.name is missing`);
      const emoji = t.emoji !== undefined ? t.emoji : item.emoji;
      if (!isNonEmptyString(emoji) && !isNonEmptyString(t.symbol)) {
        errors.push(`${p}: items.${item.id} needs an emoji or a symbol to show`);
      }
    }
  }

  // Catch typos: keys that do not match anything in the shared content.
  const knownItems = new Set(applicable.flatMap((c) => c.items.map((i) => i.id)));
  const knownCats = new Set(applicable.map((c) => c.id));
  for (const id of Object.keys(items)) {
    if (!knownItems.has(id)) errors.push(`${p}: items.${id} does not exist in content/items.json`);
  }
  for (const id of Object.keys(cats)) {
    if (!knownCats.has(id)) errors.push(`${p}: categories.${id} does not exist in content/items.json`);
  }
  return errors;
}

function validateApps(apps, locales) {
  const errors = [];
  if (!Array.isArray(apps) || apps.length === 0) return ['apps.json: "apps" must be a non-empty array'];
  const ids = new Set();
  const localesUsed = new Set();
  for (const app of apps) {
    const p = `app ${JSON.stringify(app.id)}`;
    if (!isNonEmptyString(app.id) || !APP_ID.test(app.id)) {
      errors.push(`${p}: id must be lowercase letters, digits or hyphens`);
    }
    if (ids.has(app.id)) errors.push(`${p}: duplicate app id`);
    ids.add(app.id);
    if (!locales[app.locale]) errors.push(`${p}: no locales/${app.locale}.json for locale "${app.locale}"`);
    // One app per language: states that share a language share one app.
    if (localesUsed.has(app.locale)) errors.push(`${p}: locale "${app.locale}" already has an app`);
    localesUsed.add(app.locale);
    if (!Array.isArray(app.regions) || app.regions.length === 0 || !app.regions.every((r) => REGION.test(r))) {
      errors.push(`${p}: regions must be a non-empty list of codes such as ["IN-MH"]`);
    }
    if (!HEX_COLOR.test(app.themeColor || '')) errors.push(`${p}: themeColor must look like #rrggbb`);
    if (!HEX_COLOR.test(app.backgroundColor || '')) errors.push(`${p}: backgroundColor must look like #rrggbb`);
  }
  return errors;
}

// Returns a list of human-readable problems. An empty list means the project can be built.
function validateProject({ apps, content, locales }) {
  const errors = validateContent(content);
  if (errors.length) return errors; // later checks depend on a valid content file
  for (const [name, locale] of Object.entries(locales)) {
    errors.push(...validateLocale(name, locale, content));
  }
  errors.push(...validateApps(apps, locales));
  return errors;
}

// Flattens shared content and one locale into the single object the browser app reads.
function buildAppConfig(app, content, locale) {
  return {
    id: app.id,
    lang: app.locale,
    regions: app.regions,
    ui: locale.ui,
    categories: categoriesFor(content, app.locale).map((cat) => ({
      id: cat.id,
      emoji: cat.emoji || '',
      title: locale.categories[cat.id],
      items: cat.items.map((item) => {
        const t = locale.items[item.id];
        const out = { id: item.id, name: t.name };
        const emoji = t.emoji !== undefined ? t.emoji : item.emoji;
        if (isNonEmptyString(emoji)) out.emoji = emoji;
        if (isNonEmptyString(t.symbol)) out.symbol = t.symbol;
        return out;
      }),
    })),
  };
}

// Pictures: images/<locale>/<item-id>.png, if present. Extra frames for animation are
// images/<locale>/<item-id>-<name>.png (for example swar-1-blink.png, swar-1-wave2.png).
// Returns { itemId: { image: 'images/<item-id>.png', frames: { name: 'images/...png' } } }.
function findImages(root, localeTag, itemIds) {
  const found = {};
  const dir = path.join(root, 'images', localeTag);
  if (!fs.existsSync(dir)) return found;
  const files = fs.readdirSync(dir);
  for (const id of itemIds) {
    if (!files.includes(`${id}.png`)) continue;
    const frames = {};
    const prefix = `${id}-`;
    for (const f of files) {
      if (f.startsWith(prefix) && f.endsWith('.png')) {
        const name = f.slice(prefix.length, -'.png'.length);
        if (/^[a-z0-9]+$/.test(name)) frames[name] = `images/${f}`;
      }
    }
    found[id] = { image: `images/${id}.png`, frames };
  }
  return found;
}

// Adds 'image' (and 'frames', when there are any) to each item that has pictures. Returns the config.
function applyImages(config, found) {
  for (const cat of config.categories) {
    for (const item of cat.items) {
      const pic = found[item.id];
      if (!pic) continue;
      item.image = pic.image;
      if (Object.keys(pic.frames).length) item.frames = pic.frames;
    }
  }
  return config;
}

function itemIdsOf(config) {
  return config.categories.flatMap((c) => c.items.map((i) => i.id));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = {
  ROOT,
  categoriesFor,
  findImages,
  applyImages,
  itemIdsOf,
  REQUIRED_UI,
  loadProject,
  validateProject,
  validateContent,
  validateLocale,
  validateApps,
  buildAppConfig,
  escapeHtml,
};
