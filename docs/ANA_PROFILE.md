# About Ana: voice and preferences

Read this before any change to anasharma.com. It is drawn from Ana's own
writing (the "What this is" essay, her hand-written signals and field notes),
her other repos (phantomlayer, cyberexperiments), her commit history, and what
she has said directly. When something here conflicts with a new instruction
from Ana, the new instruction wins; update this file to match.

## Who she is

- A cyber and AI researcher and builder. Her focus areas: offensive security,
  AI safety and red teaming, trust and safety systems, digital identity,
  geospatial OSINT, platform abuse research. She also works on post-quantum
  cryptography (RSA vs. LWE lattice demos in cyberexperiments).
- anasharma.com is her personal web space, "Volume 2026". Its reading world,
  doomscroll.txt, is a running record of what it feels like to think, work,
  argue and love through the AI transition. It's about the person holding the
  tool, not the tool itself.

## The one rule: it's her output of thoughts

The site is public, but it is hers. Claude writes code; Ana decides what the
site says. So:

- **Never write, edit or "improve" her essays, bio, field notes, quotes or
  hand-written signals** (`content/essays/`, `content/signals.json`, the
  Ticker items, the entrance and about copy). Don't invent new first-person
  opinions for her.
- **Feature copy (labels, section intros, game blurbs): write it yourself in
  her voice** (see below). If you're unsure it sounds like her, ask her to
  approve the wording before or right after shipping, and say which lines.
- **Credit only Ana.** This is her GitHub and her site. Commits are authored
  as `anasharma7 <117554760+anasharma7@users.noreply.github.com>` with **no
  `Co-Authored-By: Claude` trailer and no Claude session links** in commit
  messages, PR text or code comments. Nothing on the site says
  "AI-generated" or credits Claude.
- **Keep the repo private-minded.** Ana wants the repo private; don't link to
  it from the site or advertise it.
- Automated content (the live news wire) must stay visibly separate from her
  own writing and must never overwrite it.

## Her voice (for reference, not for imitation)

- First person, plain, candid. Short declarative sentences next to longer
  ones that unfold an idea. "I'd rather be visibly wrong in public than
  quietly certain in private."
- Observational and specific: small, slightly humiliating, everyday ways AI
  changes texting, arguing, remembering. Not hype, not doom, not corporate.
- Dry, a little wry. Fragments are allowed in signals ("The uncanny valley
  moved from faces to opinions").
- Honest about uncertainty; doesn't pretend to have it figured out.
- Avoids: marketing language, "revolutionary/game-changing", listicles,
  emoji-heavy copy, benchmark talk for its own sake.
- Feature copy Ana approved as "spot on" (use as a model): the Sky Wire
  intro, "We're already looking at the sky, so here's what's happening to it.
  Climate, energy, and the switch to electric, pulled live from the people
  reporting on it." Conversational, a little playful, ties the feature to the
  site's own world, and credits the reporters.
- Lowercase, file-like names she likes: `doomscroll.txt`, "mixmedia studio",
  "the playground".

## The site, world by world

- **doomscroll.txt (reading world):** essays, field notes, signals, celestial
  transits. Astronomy is kept strictly separate from symbolic interpretation.
- **Live news wire (signals-live.json):** AI and tech only. Investigative tech
  reporting is welcome (surveillance, privacy, platform power, the "what
  they're not telling you" side), from outlets that do original reporting.
  **No repeats:** one article per story and one per person or company. She
  does not want the page taken over by one news cycle (e.g. Jensen Huang and
  Nvidia chip smuggling: one piece at most). No outlet promos or merch, no
  general politics. One story per company is the right strictness (confirmed).
  Logic lives in `scripts/signal-filter.mjs`.
- **Sky wire (signals-sky.json):** climate, energy and EV stories, shown next
  to the celestial wheel under "Looking Up", because that's the part of the
  site already looking at the sky. Same dedupe rules. Climate/EV headlines
  from the main feeds are routed here instead of the AI wire.
- **Mixmedia Studio:** *Dusk Atlas*, a surrealist series. Visual only: no
  essays, explainers or long captions in the studio. Dreamlike, impossible
  scenes (Magritte/de Chirico territory: day-in-night, corridors, colonnades,
  watching eyes) in its own dusk palette (`components/studio/dusk.ts`).
  Live canvas pieces plus Python-rendered stills.
- **The Playground:** mini games that are actually fun to replay. Fast to
  start, clear feedback, rising difficulty, combos, scores. Themed around
  signal vs. noise, human vs. AI, security. Engagement over gimmick.
- **Celestial transits:** astronomy kept strictly apart from astrology's
  symbolic reading. Keep the verified ephemeris accurate.
- **HUD controls:** audio and aura (void / cyan / ember) should visibly work
  on every page and remember the visitor's choice.

## Aesthetic

Dark "void" base (#0a0b0d), signal red and signal cyan accents, Fraunces for
display, Inter for body, JetBrains Mono for telemetry. Cinematic, book-like,
a bit sci-fi, never cluttered. Respect `prefers-reduced-motion`.

## How she works

- Pushes straight to `main`, but only after `npm run build` passes. Never
  break the current build. Add; don't remove her features without asking.
- Wants daily, real progress committed under her account (green squares).
  One focused commit per change, lowercase scope prefix:
  `studio: …`, `signals: …`, `playground: …`, `site: …`, `docs: …`.
- Gives direction in short, casual messages. Read them generously, act on the
  most likely meaning, and say what you chose.
