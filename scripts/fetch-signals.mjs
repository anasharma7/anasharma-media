// Pulls recent headlines from a curated set of AI/tech RSS feeds and writes
// them into content/signals-live.json in the same shape the site expects.
//
// This never touches content/signals.json (your hand-written signals), it
// only manages its own separate file, which the site merges in at build time.
//
// Run manually with: npm run fetch-signals
// Runs automatically on a schedule via .github/workflows/fetch-news.yml

import Parser from 'rss-parser';
import fs from 'fs';
import path from 'path';
import { pickSignals, decodeEntities, isSky } from './signal-filter.mjs';

const OUTPUT_PATH = path.join(process.cwd(), 'content/signals-live.json');
const SKY_OUTPUT_PATH = path.join(process.cwd(), 'content/signals-sky.json');
const MAX_SKY_ITEMS = 9;
const MAX_ITEMS = 15;
const MAX_PER_SOURCE = 3;
// Pull a deeper pool per feed so there is room to drop repeats, promos and
// off-beat items and still fill the page. See scripts/signal-filter.mjs.
const POOL_PER_SOURCE = 10;

// Public RSS feeds, no API key required. Add or remove sources here.
// `broad: true` marks feeds that also cover non-AI/tech topics; their items
// only make it in when the headline is actually about AI or tech.
// If a feed URL goes stale, the fetch for that one source is skipped
// (logged, not fatal) rather than failing the whole run.
const FEEDS = [
  { url: 'https://techcrunch.com/category/artificial-intelligence/feed/', source: 'TechCrunch' },
  { url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', source: 'The Verge' },
  { url: 'https://www.technologyreview.com/feed/', source: 'MIT Technology Review', broad: true },
  { url: 'https://www.wired.com/feed/tag/ai/latest/rss', source: 'Wired' },
  // Investigative / surveillance-tech beat: the "what they're not telling you"
  // side of AI and tech, from outlets that do original reporting.
  { url: 'https://www.404media.co/rss/', source: '404 Media', broad: true },
  { url: 'https://www.eff.org/rss/updates.xml', source: 'EFF', broad: true },
  { url: 'https://feeds.arstechnica.com/arstechnica/tech-policy', source: 'Ars Technica', broad: true },
];

// Climate, energy and EV feeds for the sky wire, shown next to the celestial
// section on /read. Climate/EV headlines from the main feeds land here too.
const SKY_FEEDS = [
  { url: 'https://techcrunch.com/category/climate/feed/', source: 'TechCrunch Climate' },
  { url: 'https://www.canarymedia.com/rss.rss', source: 'Canary Media' },
  { url: 'https://electrek.co/feed/', source: 'Electrek' },
];

const parser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': 'Mozilla/5.0 (compatible; anasharma-signal-bot/1.0)' },
});

function truncate(text, maxLen = 140) {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + '…';
}

async function fetchFeed({ url, source, broad = false }) {
  try {
    const feed = await parser.parseURL(url);
    return (feed.items || [])
      .slice(0, POOL_PER_SOURCE)
      .filter((item) => item.title && item.link)
      .map((item) => ({
        text: truncate(decodeEntities(item.title)),
        source,
        link: item.link,
        flag: 'wire',
        broad,
      }));
  } catch (err) {
    console.error(`Skipping ${source} (${url}): ${err.message}`);
    return [];
  }
}

function write(file, items, label) {
  if (items.length === 0) {
    console.log(`No ${label} items, leaving ${file} untouched.`);
    return;
  }
  fs.writeFileSync(file, JSON.stringify(items, null, 2) + '\n');
  console.log(`Wrote ${items.length} ${label} signals to ${file}`);
}

async function main() {
  console.log(`Fetching ${FEEDS.length + SKY_FEEDS.length} feeds...`);
  const [main, sky] = await Promise.all([
    Promise.all(FEEDS.map(fetchFeed)).then((r) => r.flat()),
    Promise.all(SKY_FEEDS.map(fetchFeed)).then((r) => r.flat()),
  ]);

  // Climate/EV headlines from the main feeds move over to the sky wire.
  const mainPool = main.filter((item) => !isSky(item.text));
  const skyPool = [...sky, ...main.filter((item) => isSky(item.text)).map((item) => ({ ...item, broad: false }))];

  // One article per story and per person/company, sources interleaved.
  write(OUTPUT_PATH, pickSignals(mainPool, { maxItems: MAX_ITEMS, maxPerSource: MAX_PER_SOURCE }), 'live');
  write(SKY_OUTPUT_PATH, pickSignals(skyPool, { maxItems: MAX_SKY_ITEMS, maxPerSource: MAX_PER_SOURCE }), 'sky');
}

main().catch((err) => {
  console.error('fetch-signals failed:', err);
  process.exit(1);
});
