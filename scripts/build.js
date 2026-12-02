#!/usr/bin/env node
'use strict';

// Builds one static app per entry in apps.json into dist/<app-id>/.
// Usage: node scripts/build.js

const fs = require('fs');
const path = require('path');
const lib = require('./lib');

const { ROOT } = lib;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

function main() {
  const project = lib.loadProject(ROOT);
  const errors = lib.validateProject(project);
  if (errors.length) {
    console.error(`Build stopped: ${errors.length} problem(s) found:\n`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const template = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  fs.rmSync(DIST, { recursive: true, force: true });

  for (const app of project.apps) {
    const locale = project.locales[app.locale];
    const outDir = path.join(DIST, app.id);
    fs.mkdirSync(outDir, { recursive: true });

    // Shared app code: identical for every language.
    fs.copyFileSync(path.join(SRC, 'app.js'), path.join(outDir, 'app.js'));
    fs.copyFileSync(path.join(SRC, 'styles.css'), path.join(outDir, 'styles.css'));

    // Language-specific parts.
    const config = lib.buildAppConfig(app, project.content, locale);
    // Pictures for letters and words, if images/<locale>/<id>.png exists.
    const pictures = lib.findImages(ROOT, app.locale, lib.itemIdsOf(config));
    lib.applyImages(config, pictures);
    if (Object.keys(pictures).length) {
      fs.mkdirSync(path.join(outDir, 'images'), { recursive: true });
      for (const rel of Object.values(pictures)) {
        fs.copyFileSync(path.join(ROOT, 'images', app.locale, path.basename(rel)), path.join(outDir, rel));
      }
    }
    fs.writeFileSync(path.join(outDir, 'config.js'), `window.APP_CONFIG = ${JSON.stringify(config, null, 2)};\n`);
    fs.writeFileSync(
      path.join(outDir, 'index.html'),
      lib.renderTemplate(template, {
        LANG: app.locale,
        TITLE: locale.ui.appName,
        THEME_COLOR: app.themeColor,
      }),
    );
    fs.writeFileSync(
      path.join(outDir, 'manifest.webmanifest'),
      JSON.stringify(lib.buildManifest(app, locale.ui), null, 2) + '\n',
    );
    fs.writeFileSync(path.join(outDir, 'icon.svg'), lib.buildIconSvg(app));

    console.log(`built ${app.id} (${app.locale}, ${app.regions.join(', ')}) -> dist/${app.id}/`);
  }
}

main();
