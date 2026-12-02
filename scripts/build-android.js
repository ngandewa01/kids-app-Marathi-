#!/usr/bin/env node
'use strict';

// Writes the per-language inputs the Android app needs, one folder per product flavor:
//   android/app/src/<app-id>/assets/content.json   (UI text, categories, items)
//   android/app/src/<app-id>/res/values/strings.xml (launcher name)
// Run: npm run android:assets

const fs = require('fs');
const path = require('path');
const lib = require('./lib');

const { ROOT } = lib;
const SRC = path.join(ROOT, 'android', 'app', 'src');

function escapeXml(value) {
  return lib.escapeHtml(value);
}

function main() {
  const project = lib.loadProject(ROOT);
  const errors = lib.validateProject(project);
  if (errors.length) {
    console.error(`Android assets not written: ${errors.length} problem(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  for (const app of project.apps) {
    const locale = project.locales[app.locale];
    const flavorDir = path.join(SRC, app.id);
    const assetsDir = path.join(flavorDir, 'assets');
    const valuesDir = path.join(flavorDir, 'res', 'values');
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.mkdirSync(valuesDir, { recursive: true });

    const config = lib.buildAppConfig(app, project.content, locale);
    const pictures = lib.findImages(ROOT, app.locale, lib.itemIdsOf(config));
    lib.applyImages(config, pictures);
    for (const pic of Object.values(pictures)) {
      for (const rel of [pic.image, ...Object.values(pic.frames)]) {
        const dest = path.join(assetsDir, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(path.join(ROOT, 'images', app.locale, path.basename(rel)), dest);
      }
    }
    fs.writeFileSync(path.join(assetsDir, 'content.json'), JSON.stringify(config, null, 2) + '\n');

    fs.writeFileSync(
      path.join(valuesDir, 'strings.xml'),
      [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<resources>',
        `    <string name="app_name">${escapeXml(locale.ui.appName)}</string>`,
        '</resources>',
        '',
      ].join('\n'),
    );

    console.log(`android assets for ${app.id} (${app.locale}) -> android/app/src/${app.id}/`);
  }
}

main();
