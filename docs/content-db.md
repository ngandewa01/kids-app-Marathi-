# The content database

`content.<language>.db` (for example `content.mr-IN.db`) holds the curriculum: categories, learning
items, lessons, lesson-flow templates and references to artwork. It is **read-only**, generated
from `content-src/` (see `content-authoring.md`), bundled in the app, and replaced as a whole when
content changes. It is a different file from `user.db`, which holds profiles, settings and
progress. **The two never share a table, a connection or an import** (lint rules and a test enforce
this; see `architecture.md`). Progress will refer to content by stable text ids only, with no
database link between the files.

## Layout (`schema_version` 1)

```
content_meta        key/value: schema_version, content_version, language, review.*
categories          id, position, title
items               id, category_id, position, name, visual_kind, visual_value
item_assets         item_id, role, asset_id          (illustration links; audio roles are allowed by the layout but unused)
assets              id, kind, status, asset_key, credit
flow_templates      id, title
flow_template_steps template_id, step_key, position, step_type, activity_type, params (JSON),
                    min_items, run_if              PRIMARY KEY (template_id, step_key)
lessons             id, category_id, position, title, goal_text, flow_id, content_hash
lesson_items        lesson_id, item_id, position
```

Steps are identified by `step_key`; `position` only orders them. `content_version` is a hash of the
whole source content, and each lesson has a `content_hash` of its own definition, so saved progress
can tell which lessons changed. Neither is a number someone has to remember to bump.

## Getting it onto the phone (proven on Android in C0)

Expo's own import function is not used (it is marked hidden, and copies straight onto the live
file). `src/data/content/installer.ts` does this at start-up of whatever uses content:

1. Delete a leftover temporary file.
2. If the installed file has the same SHA-256 as the bundled one and opens with a supported layout: done.
3. Otherwise copy the bundle to `<name>.tmp`, check its digest, check it opens and its
   `schema_version` is supported.
4. Only then move it over the real name, and check the digest again.

It never relies on a copy or move being atomic: any state a crash leaves (no file, a truncated file,
a stray temporary file, an old version) is repaired at the next start, because the bundle is always
there to install from. A failed update keeps an older valid copy in use. A newer, unsupported layout
is refused and the installed file is left untouched. `user.db` is never touched.

Expo has no read-only open option, so the app opens it with `PRAGMA query_only = ON`, and the
`ContentDb` interface offers only reads.

## Reading it

`loadCurriculum(db)` reads every table into one `Curriculum` object and checks it again with the same
schema and cross-checks used at build time (so a damaged or hand-edited file is refused). It is
small, so it is read once and the file is closed. `createContentStore` wraps this with a status
(`ready`, `unavailable` for a language with no content, or `error`); a content problem never touches
the profile store.

**Connected to app start-up (since C3), safely.** Once the saved data is ready, `useContentStartup` (called by the
root layout) loads the content in the background for the current language. Nothing waits for it, and a failure
only puts the content store in an `error` state: profiles, settings and the parent area are unaffected. The
content code is loaded **inside that effect and when the lesson routes first open**, never at the top of a
start-up file, because the bundler evaluates every top-level import when the app starts and the schema library is
large. A test (`startupPath.test.tsx`) fails if that regresses. English has no content database, so it simply has no lessons.

## Changing the layout

Content databases are never migrated in place; they are regenerated. To change the layout, change
`scripts/content-db/write.ts`, raise `CONTENT_SCHEMA_VERSION`, and raise `SUPPORTED_CONTENT_SCHEMA`
in the installer in the same app version. An older app then refuses the newer file rather than
guessing. Download management (parent-facing) is M7; offline delivery, installation, recovery and reliability validation are M8.
