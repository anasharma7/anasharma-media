# anasharma.com

A Next.js site, statically exported and deployed to GitHub Pages on your custom domain.

## Publishing a new essay

1. Add a new file to `content/essays/`, e.g. `content/essays/the-quiet-theft.mdx`
2. Fill in the frontmatter at the top (title, dek, category, date, readTime, author, featured)
3. Write the essay body below the second `---` line in plain markdown
4. Commit and push:

```
git add .
git commit -m "publish: the quiet theft"
git push origin main
```

GitHub Actions builds and deploys automatically, live in one to two minutes.

## Editing signals

Hand-written signals live in `content/signals.json`, edit directly, same commit/push workflow.

## Live news signals (new)

`content/signals-live.json` is auto-generated, don't edit it by hand, it gets overwritten.

A scheduled GitHub Action (`.github/workflows/fetch-news.yml`) runs every 4 hours, pulls fresh headlines from a curated set of AI/tech RSS feeds (see `scripts/fetch-signals.mjs` for the list), and commits the results automatically. The homepage merges `content/signals.json` (yours) and `content/signals-live.json` (auto-pulled) together, your hand-written ones are never touched or overwritten.

To trigger a fetch manually instead of waiting: go to the repo's **Actions** tab → **Fetch live signals** → **Run workflow**.

To test locally: `npm run fetch-signals`

To add or remove news sources, edit the `FEEDS` array at the top of `scripts/fetch-signals.mjs`.

Repeats are filtered out by `scripts/signal-filter.mjs`: one article per story, one per person or company (so one Nvidia/Jensen piece, not five), no outlet promos, and broad feeds only pass AI/tech headlines. If one name starts flooding the feed, add it to `ENTITIES` there. To re-filter the current file without fetching: `node scripts/signal-filter.mjs content/signals-live.json`.

Climate, energy and EV stories go to a separate sky wire, `content/signals-sky.json` (also auto-generated), shown under "Looking Up" next to the celestial section on `/read`. Its feeds are in `SKY_FEEDS` in `scripts/fetch-signals.mjs`.

## Local development

```
npm install
npm run dev
```

## One-time setup required for the live news feature

Repo **Settings → Actions → General → Workflow permissions** must be set to **"Read and write permissions"**, otherwise the scheduled fetch can't commit its results back to the repo.

## How deployment works

- `next.config.mjs` sets `output: 'export'`, static export, no server required.
- `.github/workflows/deploy.yml` builds and publishes on every push to `main`.
- `.github/workflows/fetch-news.yml` refreshes live signals on a schedule and commits changes, which in turn triggers a deploy.
- `public/CNAME` keeps the custom domain intact across rebuilds.

## Mixmedia Studio art (Dusk Atlas)

`/studio` is visual-only. Canvas pieces live in `components/studio/VisualGallery.tsx` and share the palette in `components/studio/dusk.ts`. To add a piece, add it there and put its id in `ORDER`; nothing else needs touching.

- `components/studio/stage.ts` paints the pieces: one shared animation clock, tiles breathe at 30fps only while on screen, first paints wait for idle time, one shared grain tile.
- `components/studio/StudioWorld.tsx` is the gallery: click a piece to step inside it (full screen, arrows walk to the next one, press and drag to scatter sparks, ↻ re-dreams, ⤓ keeps a print). `/studio/#piece-id` opens straight into a piece.
- `components/studio/hang.ts` is "hang your own": a visitor drops in a picture, it is re-coloured into the dusk palette in their browser and kept in their localStorage. Nothing is uploaded anywhere.
- Image pieces take `src` (full print, loaded only when stepped into) and `tile` (light copy for the grid).

Some stills are coded in Python. To re-render them into `public/studio/`:

```
pip install -r scripts/art/requirements.txt
python3 scripts/art/dusk_atlas.py            # fixed seeds
python3 scripts/art/dusk_atlas.py --seed 7   # re-dream with a new seed
```

Each still is written twice: `name.jpg` (full print) and `name-tile.jpg` (light grid copy).
