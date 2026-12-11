// Picks a varied, non-repetitive set of live signals from raw RSS items.
//
// Ana's rule for the live wire: one article per story, and one article per
// person or company. A news cycle (say, a chip-smuggling scandal) should show
// up once, not take over the page. Kept separate from fetch-signals.mjs so it
// can be run against a saved file without hitting the network:
//
//   node scripts/signal-filter.mjs content/signals-live.json

import fs from 'fs';
import { fileURLToPath } from 'url';

// Who or what a headline is "about". Any alias match tags the item with the
// canonical key, and only one item per key makes it onto the page.
// Add names here when a single person or company starts flooding the feeds.
export const ENTITIES = {
  nvidia: ['nvidia', 'jensen', 'huang'],
  'chip-export-fight': [
    'chip smuggl', 'smuggling', 'chip diversion', 'chip war', 'chip controls',
    'export control', 'chip ban', 'chips to china',
  ],
  openai: ['openai', 'chatgpt', 'sam altman', 'altman', 'sora'],
  anthropic: ['anthropic', 'dario amodei', 'amodei'],
  google: ['google', 'gemini', 'deepmind', 'alphabet', 'sundar pichai', 'pichai'],
  meta: ['meta', 'zuckerberg', 'instagram', 'facebook', 'whatsapp', 'llama'],
  microsoft: ['microsoft', 'copilot', 'nadella'],
  apple: ['apple', 'iphone', 'siri', 'homeview', 'tim cook'],
  musk: ['elon musk', 'musk', 'xai', 'grok', 'tesla', 'spacex', 'starlink', 'neuralink'],
  amazon: ['amazon', 'alexa', 'aws', 'bezos'],
  tiktok: ['tiktok', 'bytedance'],
  deepseek: ['deepseek'],
  perplexity: ['perplexity'],
  mistral: ['mistral'],
  palantir: ['palantir', 'peter thiel'],
  flock: ['flock safety', 'flock'],
  clearview: ['clearview'],
};

// Outlet self-promotion and housekeeping, never news.
const PROMO = [
  /^psa\b/i, /\bhoodies?\b/i, /\bmerch\b/i, /\bback in stock\b/i, /\bour (new )?podcast\b/i,
  /\bsubscribe\b/i, /\bnewsletter\b/i, /\bgift guide\b/i, /\bdeals?\b/i, /\bsale\b/i,
  /\bpodcast:/i, /\d+% off\b/i, /\(\$[\d,]+ off\)/i, /\blow ends soon\b/i, /\bbest .* deals?\b/i, /\bwe'?re hiring\b/i, /\bthis week in\b/i, /\broundtables?:/i, /\bwebinar\b/i, /\bevent recap\b/i,
];

// Broad feeds (general tech, policy, investigative) only pass items that are
// actually about AI, tech power, surveillance, privacy or the internet.
// Matched at the start of a word, so 'surveil' covers surveillance and
// 'app' covers apps but not 'happens'.
const TECH_TERMS = [
  'ai', 'a\\.i\\.', 'artificial intelligence', 'machine learning', 'models?', 'llms?', 'chatbot',
  'algorithm', 'agent', 'robot', 'automat', 'deepfake', 'synthetic', 'neural', 'gpus?', 'chips?',
  'semiconductor', 'data ?cent', 'surveil', 'privacy', 'facial recognition', 'biometric',
  'tracking', 'spyware', 'hack', 'cyber', 'encrypt', 'breach', 'leak', 'scam', 'platform',
  'apps?', 'software', 'internet', 'online', 'social media', 'big tech', 'tech', 'digital',
  'data', 'computer', 'code', 'open source', 'copyright', 'pira', 'repair', 'censor',
  'moderation', 'crypto', 'quantum', 'drones?', 'license plate', 'camera', 'smartphone', 'phone',
].map((t) => new RegExp(`\\b${t}`, 'i'));

// Climate, energy and EV stories. These go to the separate sky wire next to
// the celestial section instead of the main AI/tech wire.
const SKY_TERMS = [
  'climate', 'carbon', 'emission', 'co2', 'methane', 'warming', 'heat ?wave', 'wildfire',
  'evs?\\b', 'electric vehicle', 'electric car', 'electric truck', 'e-bike', 'charging', 'charger',
  'batter', 'solar', 'wind (power|farm|turbine|energy)', 'offshore wind', 'geothermal', 'fusion',
  'nuclear', 'grid', 'power plant', 'utilit', 'renewable', 'clean energy', 'energy',
  'heat pump', 'gas station', 'fossil', 'oil and gas', 'lithium', 'hydrogen', 'decarboni',
  'permitting', 'weather', 'drought', 'flood', 'sea level', 'kelp', 'ocean',
].map((t) => new RegExp(`\\b${t}`, 'i'));

export function isSky(title) {
  const hay = decodeEntities(title);
  return SKY_TERMS.some((re) => re.test(hay));
}

const STOP = new Set(
  ('a an the and or but of to in on for with at by from as is are was were be been being it its ' +
   'this that these those how why what who whom when where which while about into over after ' +
   'before up down out new says said say can could will would should may might just not no ' +
   'you your we our they their he his she her them i me my us than then so if more most now ' +
   'get gets got here there all also has have had do does did make makes made want wants').split(' ')
);

const ENTITY_MAP = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…',
};

export function decodeEntities(text) {
  return String(text)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITY_MAP[name.toLowerCase()] ?? m);
}

function stem(word) {
  return word
    .replace(/(ings?|ed|es|s)$/, '')
    .replace(/(.)\1$/, '$1');
}

export function contentTokens(title) {
  return new Set(
    decodeEntities(title)
      .toLowerCase()
      .replace(/[’']s\b/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/[\s-]+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map(stem)
  );
}

// Aliases match from the start of a word; short ones (like 'aws' or 'meta')
// must also end at a word boundary so 'laws' or 'metadata' don't count.
function aliasRegex(alias) {
  const esc = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${esc}${alias.length <= 5 ? '\\b' : ''}`, 'i');
}
const ENTITY_RES = Object.entries(ENTITIES).map(([key, aliases]) => [key, aliases.map(aliasRegex)]);

export function entitiesOf(title) {
  const hay = decodeEntities(title);
  return ENTITY_RES.filter(([, res]) => res.some((re) => re.test(hay))).map(([key]) => key);
}

export function isPromo(title) {
  return PROMO.some((re) => re.test(decodeEntities(title)));
}

export function isOnBeat(title) {
  const hay = decodeEntities(title);
  return TECH_TERMS.some((re) => re.test(hay));
}

// Same story if the headlines share most of their meaningful words.
export function sameStory(aTokens, bTokens) {
  let shared = 0;
  for (const t of aTokens) if (bTokens.has(t)) shared++;
  const union = aTokens.size + bTokens.size - shared;
  if (union === 0) return true;
  return shared / union >= 0.34 || shared >= 4;
}

/**
 * items: [{ text, source, link, flag, broad?, date? }], newest-first per source.
 * Returns at most maxItems, at most maxPerSource per outlet, one per story and
 * one per entity. Sources are interleaved so no outlet dominates the top.
 */
export function pickSignals(items, { maxItems = 15, maxPerSource = 3 } = {}) {
  const bySource = new Map();
  for (const item of items) {
    if (!item.text || !item.link) continue;
    const text = decodeEntities(item.text);
    if (isPromo(text)) continue;
    if (item.broad && !isOnBeat(text)) continue;
    if (!bySource.has(item.source)) bySource.set(item.source, []);
    bySource.get(item.source).push({ ...item, text });
  }

  const picked = [];
  const seenLinks = new Set();
  const seenEntities = new Set();
  const perSource = new Map();
  const queues = [...bySource.values()];

  let progressed = true;
  while (picked.length < maxItems && progressed) {
    progressed = false;
    for (const queue of queues) {
      if (picked.length >= maxItems) break;
      while (queue.length) {
        const item = queue.shift();
        if ((perSource.get(item.source) || 0) >= maxPerSource) {
          queue.length = 0;
          break;
        }
        const link = item.link.split('?')[0];
        if (seenLinks.has(link)) continue;
        const tokens = contentTokens(item.text);
        const ents = entitiesOf(item.text);
        if (ents.some((e) => seenEntities.has(e))) continue;
        if (picked.some((p) => sameStory(p.tokens, tokens))) continue;

        seenLinks.add(link);
        ents.forEach((e) => seenEntities.add(e));
        perSource.set(item.source, (perSource.get(item.source) || 0) + 1);
        picked.push({ ...item, tokens });
        progressed = true;
        break;
      }
    }
  }

  return picked.map(({ text, source, link, flag }) => ({ text, source, link, flag }));
}

// CLI: re-filter an existing file in place (no network).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: node scripts/signal-filter.mjs <signals-live.json>');
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const out = pickSignals(raw.map((i) => ({ ...i, broad: true })));
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  console.log(`Kept ${out.length} of ${raw.length} signals in ${file}`);
}
