# Empathy Engine — Future Expo 2050

*Before you judge someone online, live one day in their place.*

A real-time 3D town that runs in the browser. The visitor flies through it with the
scroll wheel, meets seven people, and lives one cyberbullying incident twice: as
Maya, the person it happens to, and as Leo, the person who sends it. Both sides
share the same town, the same people, the same timeline and the same world state.

There is also a **living city**: fly freely, become any of sixteen inhabitants, and
live bullying from either side in conversations written live by an AI model.

On top of that sits an optional **2050 layer**: an Empathy Lens that shows feelings
as light, hidden thoughts and the ties between people; a real rewind with parallel
realities; a companion that explains; a town-wide empathy meter driven by what
actually happens; possible futures; inhabitants who come to you; and a maglev, pods,
air taxis and live public displays in the town. See
[`docs/CITY_2050.md`](docs/CITY_2050.md).

Domain: **Human relationships**. Nothing here is a video or a slideshow: every frame
is drawn live as you move.

## Run it

Double-click **`START.bat`**, or:

```
npm install        (first time only)
npm run dev        → http://localhost:5210
```

Needs Node.js 22 or newer and a recent Chrome or Edge.

The guided story works offline and sends nothing anywhere. The **living city's
conversations need the internet and an AI key**: copy `.env.example` to `.env` and put
a Groq key in it (`GROQ_API_KEY=...`), then restart. The key stays on this computer
(the page talks to a small local relay, `server/aiPlugin.ts`); what you type in a
conversation, and the characters' descriptions, are sent to Groq to get the reply.
Without a key the city still opens and you can fly and walk, but people cannot answer
and the page says so. The app must be run with `npm run dev` or `npm run preview`:
the `dist/` folder alone on a static host has no relay, so no AI.

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 5210 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the build on port 4180 |
| `npm test` | 9 unit tests of the story logic (every combination of choices) |
| `npm run tour` | Drives a real browser through the whole experience: 81 checks, 22 screenshots |
| `npm run city` | Drives a real browser through the living city with live AI: 72 checks, 12 screenshots |
| `npm run future` | Drives a real browser through the 2050 layer with live AI (lens, thoughts, rewind, realities, companion, meter, futures, incidents, feelings travelling to friends) |
| `npm run views` | Saves pictures of the town from fourteen fixed viewpoints (add `evening`) for checking it by eye |
| `npm run typecheck` | TypeScript check |

## Controls

| Action | Mouse / touch | Keyboard |
|---|---|---|
| Fly forward / back | Scroll wheel, or drag on a phone | `↓` `↑` (or `S` `W`) |
| Next / previous place | The rail on the right, or the card's buttons | `→` `←`, `PageDown` `PageUp`, `Home`, `End` |
| Sound on / off | Sound button | `M` |
| Talk to someone | Click the person or their name | `Tab` to a name, `Enter` |
| Next line / pick a choice | Click | `Space` / `1` `2` `3` `4` |
| Switch perspective | Observer · Maya · Leo, at the top | |
| Pause | Pause button | `Space` (outside a conversation) |
| Leave a conversation or panel | Leave ✕ | `Esc` |
| Presenter notes and timer | Menu | `P` |
| Help | Menu | `H` |

The Menu also has sound, reduced motion, large text and restart.

### Living city

Open it from the welcome screen or the Menu (“Explore the living city”).

| Action | How |
|---|---|
| Fly | `W` `A` `S` `D`, `Q` / `E` down / up, `Shift` faster, drag to look, wheel to zoom |
| Choose a person | Click them, then **Become …** (or **Fly closer**) |
| Walk as that person | `W` `A` `S` `D`, `Shift` to run, drag to look around, wheel for distance |
| Talk to someone | Click them (your character walks over), or `E` when you are close |
| Say something | Click a suggestion, type anything and press `Enter`, or click the microphone and speak |
| End a conversation | **End conversation**, or `Esc` |
| Leave the body | `F` |
| Change side | **Be the target** / **Be the bully**, at the top |
| Back to the guided story | **Guided story**, at the top |
| Empathy Lens / Companion / Evening / Town panel | `L` / `C` / `N` / `T`, or the dock at the bottom |
| Rewind | **↺ rewind to here** under any of your own lines, or **↺ Rewind and try other words** at the end |
| Another reality | **Step into Reality …** in the “Parallel realities” box |
| Answer someone who comes to you | **Listen** / **Not now**, **Go over** / **Keep walking** |

## What is in it

- **The town (Alder Park)**: school with yard and court, streets, pavements, houses,
  shops, Fountain Square with a town hall, a park with a pond and bus stop, and the
  Engine pavilion. Trees move in the wind, traffic, a shuttle bus, birds, delivery
  drones, a fountain, and daylight that goes from morning to dusk along the route.
- **Realistic people**: sixteen motion-captured human models with skin, hair and
  clothes, faces that move (17 feelings, blinking, talking mouth, gaze), walking,
  running and gesture animation. Seven of them play the guided story. If the model
  files cannot load, the earlier code-drawn figures are used for the story instead.
- **The living city**: the sixteen inhabitants walk, stop, form pairs and talk on
  their own. Free camera, become anyone, walk, approach, talk.
  - **Be the bully**: walk up to someone; suggested lines (mock, provoke, insult,
    intimidate, make uncomfortable, or back off) or anything you type. They react
    from their personality, mood and what you said before. Afterwards you are shown
    their private thought and their wellbeing. Nothing is scored or rewarded.
  - **Be the target**: someone walks up and starts on you. Six kinds of answer
    (defend, confident, ask to stop, say how it feels, ignore, seek help) or anything
    you type. “Seek help” brings a nearby person into the conversation.
  - People remember: meet the same person again and they bring it up.
  - **You are the only one who speaks for your character.** The AI writes the other
    people. Your character says exactly the line you picked or typed; nothing is
    said, chosen or skipped for you; and only you end a conversation (if someone
    wants to leave, the panel says so and they stay until you decide). A line the AI
    writes for your character by mistake is thrown away.
  - Type the name of someone within earshot and they come over and join.
  - **Speak instead of typing**: the microphone button in the chat writes what you
    say into the box. Nothing is sent until you press `Enter`, so you can correct
    a word that was misheard. It uses the speech recognition built into Edge and
    Chrome, which sends the sound of your voice to the browser maker's service
    (Microsoft or Google) to be turned into text; the button is not shown in
    browsers without it.
  - **Voices**: with Sound on, every line is spoken, yours too, by the speech built
    into the browser, using only voices installed on the computer. The speaker's
    mouth moves from the first sound to the last.
  - Safety: the model is told to keep it at school level; slurs, threats of violence
    and sexual content are refused and the conversation stops with a note.
- **Nine stops** on one camera route: arrival, today's problem (the evidence), the
  people, four moments of the story, the 2050 solution, reflection.
- **Four moments × two sides**, each with three or four choices. What one side
  chooses changes what the other side lives (for example, if Leo refuses to post,
  Maya's phone shows Theo as the sender).
- **Four meters** for the shared world: Maya's wellbeing, people around Maya, Leo's
  awareness, chat hostility. Three endings per side.
- **Evidence panel** with sourced figures only, a **solution panel** labelled built /
  simulated / proposed, risks with answers, limits, and a **reflection** with four
  questions and a live poll (stored only on this device).

## How it is built

| Layer | Folder | What it does |
|---|---|---|
| Story | `src/story/` | The scenario as plain data and pure functions. Knows nothing about 3D or React. |
| Content | `src/data/` | Evidence with sources, the 2050 proposal, presenter notes. |
| State | `src/state/` | A small store, the scene runner, and the `director` that lets the story move the world. |
| World | `src/world/` | three.js: town, characters, faces, camera route, staging, light. `person.ts` is the realistic human, `Roam.ts` the living city (cameras, walking, collisions, what inhabitants do). |
| City | `src/city/`, `src/ai/` | Who the sixteen inhabitants are; `society.ts` (ties, ripples, town log, empathy meter); the conversation engine (prompt, memory, moods, thoughts, rewind, realities, futures). |
| 2050 | `src/world/lens.ts`, `src/world/future.ts`, `src/ui/Future.tsx` | The lens, companion, meter hologram and future hologram; the maglev, pods, air taxis, displays and skyline; the dock, invitations and town panel. |
| AI relay | `server/aiPlugin.ts` | Keeps the key on this computer and forwards conversations to Groq. |
| Interface | `src/ui/` | React: top bar, rail, meters, dialogue, phone, panels, sound. |
| Tests | `tests/`, `scripts/tour.mjs`, `scripts/city.mjs`, `scripts/future.mjs` | Unit tests and the three automated visitor walkthroughs. |

Technologies: TypeScript, three.js (WebGL), React, Vite. No game engine. The town's
shapes are generated by code (since 7 December 2026 as a 2050 district: glass floors
under planted plates, garden towers, canals; see docs/CITY_2050.md). Ground surfaces
are photographed materials (asphalt, paving, grass, bark, wood); glass facades, road
markings and displays are drawn by code, and the living city is lit by a
photographed sky. The people are model files (see Credits). If the photo files are
missing the town falls back to fully painted textures (`?photo=0` forces this). The guided story's dialogue is written in advance; the living city's
dialogue is written live by a language model (`openai/gpt-oss-120b` on Groq, about one
second per reply when measured here).

To change the story, edit `src/story/scenario.ts`. To move a person or the sun, edit
`src/world/staging.ts`. To change the camera path, edit `src/world/route.ts`.

## Documents

- [`docs/TOUR_PLAN.md`](docs/TOUR_PLAN.md) — the 6–7 minute guided tour and the defence questions
- [`docs/CITY_2050.md`](docs/CITY_2050.md) — the 2050 layer: every feature, where its data comes from, and its limits
- [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) — what was tested, what passed, what is incomplete
- [`docs/PLATFORMS.md`](docs/PLATFORMS.md) — the teacher's four platforms and the honest status
- `docs/Empathy_Engine_Technical.pptx` — four technical slides with real screenshots (made before the living city and the 2050 layer; not updated)
- `docs/screenshots/` — taken by `npm run tour` from the running build

## Credits

- **People and their animations**: Microsoft Rocketbox Avatar Library, MIT licence,
  <https://github.com/microsoft/Microsoft-Rocketbox>. Sixteen avatars and 46
  motion-capture clips, converted to a compact format by `scripts/convert-people.mjs`
  and `scripts/convert-textures.py`. The list of files and the licence text are in
  [`public/people/CREDITS.md`](public/people/CREDITS.md).
- **Town materials and sky**: Poly Haven, CC0, <https://polyhaven.com>. Ten
  materials and one sky, listed with their pages in
  [`public/town/CREDITS.md`](public/town/CREDITS.md); prepared by
  `scripts/convert-town.py`.
- Everything else (the town's shapes, the 2050 additions, interface, story, sound)
  was made for this project. The reference pictures in `images reference/` and
  `new images reference/` were used for ideas only; nothing in them was copied.

## Honest status

- **The 2050 layer is real where it says so and rule-based where it says so.**
  Thoughts, replies, the companion's remarks in a conversation and possible futures
  are written by the AI. The ties between people, who steps in and when, the ripples
  and the empathy meter are hand-written rules and arithmetic on what really
  happened. Incidents between inhabitants without you have no generated words. The
  full list is in `docs/CITY_2050.md`.
- **The free AI key is limited.** About 8 000 tokens per minute per model. When the
  main model is busy the relay uses two smaller backup models on the same key
  (plainer replies); if all are busy a reply can take 10–30 seconds.

- **Not placed on Artsteps, Spatial, Frame VR or ThingLink.** That needs the group's
  own account and permission to put the build online. See `docs/PLATFORMS.md`.
- **Still not at the level of the Unreal Engine reference images.** The people are
  realistic and the town now has photographed materials, a photographed sky, real
  shadows and contact shadows. But the buildings are simple boxes with painted
  windows (no modelled window frames, balconies, interiors or clutter), the tree
  crowns are stylised shapes, and there is no ray tracing. The photographed sky is
  used in the living city only; the guided story keeps its painted sky because its
  time of day changes.
- The photo materials cost speed: on the test laptop the living city runs at 28–41
  fps with them (about 50 without contact shadows, which the app drops by itself on
  a slow computer; `?ao=0` turns them off, `?photo=0` goes back to painted textures).
- The AI conversations are real but imperfect: English; you type or speak and the
  computer speaks back (speaking needs the internet and a microphone the browser
  is allowed to use, and it can mishear); the voices are the plain system ones,
  often only one male and one female, told apart by pitch, with no emotion in them;
  they need the
  internet and a key, can hit the free tier's rate limit (the relay waits and retries,
  then says so), and the model can occasionally answer oddly. Memories and moods last
  until the page is reloaded.
- Inhabitants talking to each other in the background are animated, not AI-written;
  only conversations you take part in use the model.
- Lips open and close for exactly as long as the voice speaks; they are not shaped
  to each sound.
- The one thing that can stop a conversation without you is safety: slurs, threats
  of violence and sexual content are refused with a note. The panel stays open and
  you still decide when to leave.
- No headset.
- Nothing has been published, deployed or pushed anywhere.
