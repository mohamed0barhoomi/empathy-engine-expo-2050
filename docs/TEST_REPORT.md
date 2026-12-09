# Test report

Date: 6 December 2026, last full run 7 December 2026 · Build: production (`npm run build`) · Machine: one Windows 11
laptop, AMD Radeon integrated graphics, Microsoft Edge (Chromium).

## Summary

| Test | Result |
|---|---|
| Automated visitor walkthrough (`npm run tour`) | **81 of 81 checks passed** |
| Living-city walkthrough with live AI (`npm run city`) | **72 of 72 checks passed** on the rebuilt town before its last two visual corrections; not yet repeated cleanly after them (see "The rebuilt town") |
| 2050 layer with live AI (`npm run future`) | **90 of 90 checks passed**, same remark |
| Story unit tests (`npm test`) | **9 of 9 passed** |
| TypeScript check (`npm run typecheck`) | No errors |
| Browser console during the whole walkthrough | No errors |

The walkthrough starts the production build, opens the installed Edge with the real
graphics card, and uses the experience the way a visitor does: wheel, mouse clicks on
3D bodies, keyboard, buttons. Its raw results are in `tour-results.json` and its 22
screenshots in `screenshots/`. The screenshots in the slides come from that run.

## What was tested

| Area | Checks | What it covers |
|---|---|---|
| Loading, arrival | 5 | The town loads, the welcome explains the controls, entering starts the flight |
| Camera | 8 | Scroll forward and back, no page scroll, smooth steps (no jump), stop snapping, rail jumps, locked during a conversation |
| Problem | 4 | Evidence panel, four sourced figures, links |
| Characters, dialogue | 10 | Seven name tags, clicking a 3D body selects the person, free conversations, the same person answers differently to Maya and to Leo |
| Maya, Leo, switch | 16 | Each moment opens as a close scene, inner voice, choices, "now live the same moment as…" keeps the place and time |
| Shared world, consequences | 9 | Leo refusing makes Theo the sender on Maya's phone; Leo repairing changes Maya's morning; Maya reporting changes Leo's; meters move; faces and posture change |
| Solution, reflection, poll | 10 | Built / simulated / proposed labels, every risk answered, "does not replace teachers", sources listed, poll counts, survives reload, can be cleared |
| Controls, navigation, presenter | 9 | Rail marks which moments were lived by whom, pause, resume, nothing moves while paused, help, presenter notes with timer, restart |
| Accessibility | 4 | Name tags are real buttons (Tab, Enter), every control has a name, one main heading, reduced motion cuts instead of flying |
| Phone size (390 px) | 2 | No sideways overflow, card and rail fit |
| Fallback | 2 | Without WebGL the page says so and the story is still playable as text |
| Console | 1 | No error or warning-as-error during the whole run |
| Performance | 1 | Last run, with the rebuilt 2050 town: 36 frames per second on the street, 835 draw calls, 1,368,000 triangles, loaded in 6.5 s. (Before the rebuild: 45–51 fps; with the first, plain town: 88 fps, 728,000 triangles.) The check itself only requires more than 12 fps. |

The unit tests enumerate all 8,748 complete stories (every choice on both sides) and
check: choices are well-formed in every reachable world, meters stay within 0–100,
all three endings are reachable on both sides, harmful choices never raise Maya's
wellbeing or calm the chat, and one side's decisions change the other side's scenes.

## Problems found during testing, and fixed

| Problem | Fix |
|---|---|
| Close-up camera showed characters' backs, or another person blocked the view | Camera is placed in front of the speaker; people re-staged |
| Jumping between far stops moved 125 m in 1.4 s | Speed limit on the flight: 141 m now takes 6.5 s, largest step 0.83 m |
| Characters sunk into benches and pavements; seated people stood up to talk | Thinner pavement, lower seats, seated gestures |
| School sign cropped; black gate leaves; heavy pavilion dome | Text fitted to the sign; gate and dome rebuilt |
| Scenes too dark at arrival, the square and dusk | Light presets brightened |
| More than 1,000 draw calls for the static town | Static geometry merged per material, trees instanced |
| Mr Barros stood behind the navigation rail at the gate and could not be clicked | Moved into view |
| Poll double-counted on fast double taps | Guarded |
| Several checks in the test script itself were wrong (timing, wrong reference value) | Test corrected; the product behaviour was right |

## Not tested, or incomplete

- **Other browsers and machines.** Only Edge on one laptop. Firefox, Safari, a school
  PC and a projector were not tried. Test on the presentation computer beforehand.
- **Real phones and touch.** Phone size was emulated in the desktop browser; no real
  phone was used. Desktop is the target.
- **Screen readers.** Buttons are named and lines are captioned as text, but no screen
  reader was run. Colour contrast was checked by eye, not measured.
- **Sound.** The ambient sound is generated in the browser and switches on and off;
  the tests run muted, so nobody has judged how it sounds on speakers in a room.
- **Real visitors.** No student or teacher outside the group has tried it.
- **Platform integration.** Not implemented (see `PLATFORMS.md`).

## Implemented, simulated, proposed

| | What |
|---|---|
| **Implemented** | Real-time 3D town; scroll-driven camera; seven animated characters; two playable perspectives on one shared world state; 25 choices with different consequences; evidence, solution and reflection panels; poll; presenter mode; keyboard, captions, reduced motion, large text |
| **Implemented (living city)** | Free camera; selecting and becoming any of 16 inhabitants; walking with collisions; inhabitants walking and gathering on their own; conversations written live by an AI model for both sides of bullying, with suggestions, free text, emotion shown on face and body, a helper who can join, aftermath, and memory between meetings |
| **Simulated** | In the guided story, characters "reacting": their faces, posture and replies are scripted in advance. In the living city, background chats between inhabitants are animation only. The class chat is fictional. The four meters are a model written by us, not measured data. |
| **Proposed for 2050, not built** | Headset and haptics; AI characters that understand spoken words in any language; scenarios built from real anonymised cases with counsellors; adaptive pacing with consent |

## Known limits

Realistic people in a stylised town; not photorealistic. English only. AI only in the
living city, typed by you and spoken by system voices, online. No multi-user: a
class follows on one shared screen. The 3D needs WebGL and a reasonably recent
computer; the adaptive quality lowers resolution when the frame rate drops.

## Living city (added in the upgrade)

Run with `npm run build && npm run city`. The conversations in this test are real
calls to the AI service, so the sentences differ on every run; the latest run's full
transcript is saved in `docs/city-results.json` and the screenshots are
`docs/screenshots/city-*.jpg`.

| Test from the brief | What was checked | Result |
|---|---|---|
| 1 · Bully | Walk-up prompt; AI opening line; suggestions cover mock / provoke / insult / intimidate / make uncomfortable / back off and change each turn; free text understood; emotion named and shown on the body; no repeated replies; aftermath thought; wellbeing fell (60 → 32 in the last run); memory stored; what was typed appears in what they remember; meeting again they bring it up; nothing rewards the bullying | 16 of 16 |
| 2 · Target | Click-select in 3D; become; camera follows; walk; another inhabitant approaches and speaks first; six response kinds; reaction to a suggestion and to free text; “seek help” brings a second person who speaks; aftermath for each; walk on afterwards | 18 of 18 |
| 3 · Visual quality | Compared by eye with the reference images, from the fourteen fixed viewpoints of `npm run views`, by day and in the evening. People: realistic bodies, faces, hair, motion-captured walking; their clothes are still of the 2020s, plus a wrist band and an earpiece. Town (rebuilt 7 December 2026): rounded glass floors under pale plates with planted terraces, garden towers, glass shopfronts with names on displays, canals with footbridges, cycle lanes, driverless pods, a tapering skyline. It now reads as one 2050 district from the air and from the street. Up close it is simpler than the references: one glass texture per facade type, nothing modelled inside, round stylised trees and plants. | Partly met |
| 4 · Overall | Free camera in every direction, drag, zoom, no jumps (largest step 0.5 m per frame); 16 inhabitants, 10 moved and 4 were talking in a 6-second sample; role switch without reload; return to the guided story; frame rate; console | 23 of 23 |

Frame rate on the test laptop (integrated AMD graphics, 1440 × 810), with the photo
materials: guided story 45–51 fps; living city 28–41 fps with contact shadows, about
50 without. Before the photo materials it was 49–68 and 34–43 (about 60 without) (the app
drops them by itself on a slow computer, or add `?ao=0` to the address).

Found and fixed during these tests: the aftermath sometimes came back empty (now
asked twice, and an honest error if still empty instead of invented text); the AI
service's rate limit (the relay now waits and retries); the helper who arrived was
not the one named in the suggestion; the camera looked at the wrong point after
“Fly closer”; double sending on a fast click.

### Player authority (added 7 December 2026)

Nine further checks in `npm run city`, all passing:

- left alone for 8 seconds, nothing is said or chosen for the visitor and the turn is not skipped;
- a picked suggestion and a typed sentence appear word for word;
- in both roles the only lines under "You" are the ones the test sent;
- in both roles the conversation is still open until "End conversation" is clicked;
- a deliberately bad answer put in place of the AI's (two lines written for the visitor's character and `end: true`) is handled correctly: the forced lines are thrown away, the conversation stays open, and the panel only says that the person wants to go.

The microphone button has four checks: it is there, what is heard goes into the
box, nothing is sent until the visitor sends it, and the line is then said word for
word and answered. A test browser has no microphone, so the browser's recogniser was
replaced by a stand-in that "hears" one sentence; **real speech into a real
microphone was not tested by us**. Clicking a person who is far away walks the
visitor's character over and opens the talk (one check).

Voices were checked by hand in the app's browser: two English voices installed on
this laptop (one male, one female), the start and end events fire, and a test line
took 4.1 s. Nobody listened to them in a room; the automated tests run with sound off.

Not tested: a real class using it; other browsers than Edge; a phone (the city needs a
keyboard and mouse); long sessions of an hour or more; what the model says to very
unusual input beyond the few lines tried.

## The rebuilt town (7 December 2026, second pass)

Run with `npm run build && npm run views -- evening`. It flies the free camera to
fourteen fixed viewpoints (from the air, wide, along the street, homes, shops,
school, square, canal, civic hall, park, towers, a road, two people close up, the
school yard), by day and in the evening, saves each as
`docs/screenshots/view-*.jpg` and measures the frame rate there. **Every picture
was looked at by us; nothing in this test is checked by the computer except the
frame rate and the console.**

| What was looked for | Result |
|---|---|
| Does every viewpoint read as the same 2050 district | Yes, by day and in the evening |
| Anything floating, cut off, black or flickering | Three faults found and fixed (below) |
| Frame rate at each viewpoint (1440 × 810, lens off) | 43–55 fps at every viewpoint with nothing else drawing 3D; 23–43 in the last run, taken while the app was also open in another tab |
| Console errors | None |

Found by looking at the pictures, and fixed:

- *Plants standing in the air beside the towers and at rounded corners.* The
  planting followed a square outline while the terraces are rounded. It now follows
  the real outline of each terrace.
- *Glass too pale and flat, plants too large, the fountain's spray falling in rows,
  a boxy black pod, washed-out shopfronts* (first pictures of the rebuild): darker
  reflective glass, smaller plants, each drop of spray with its own timing, a
  tapered pod, shop interiors.
- *The civic clock had hands but no hour marks*; marks added.

**State of the automated tests on the rebuilt town, honestly:**

- On the rebuilt town, `npm run city` passed 72 of 72 and `npm run future` 90 of 90
  (38–43 fps). That was the build **before** the last two visual corrections (the
  planting outline and the clock marks). Those corrections change where plants
  stand and add twelve marks; they do not touch any behaviour.
- Before that clean pass, one run of both had failed (city stopped at 19 of 26 on
  selecting a person; 2050 layer 88 of 90 at 10 fps). Selecting a person by hand in
  the same build worked.
- On the final build, `npm test` passed 9 of 9 and `npm run tour` 81 of 81.
- On the final build the two AI suites were started twice and **neither run was
  clean**: the app was open and drawing in another tab at the same time, the test
  browser fell to 6–9 fps, and timing checks failed (first run: city stopped at 41
  of 44, 2050 layer at 72 of 75; second run: city 70 of 72, with 35 fps at the start
  and 9 at the end; the 2050 layer was stopped part way so as not to slow the app
  for the person using it). Low frame rate, timing checks failing, then a clean
  pass once nothing else is drawing: this happened twice before, so we believe it
  is the cause here too. **We did not prove that, and a clean run of both AI suites
  on the final build has not been done.** To do it: close every other tab showing
  the town, then `npm run build && npm run city && npm run future`.

Not checked: the rebuilt town on any other computer or browser; the evening
pictures on a projector; whether visitors find their way as easily as before.

## The 2050 layer (added 7 December 2026)

Run with `npm run build && npm run future`. Like the city test it talks to the real
AI service, so the sentences differ on every run. Results of the last run are in
`docs/future-results.json`, screenshots in `docs/screenshots/future-*.jpg`. Last
full run: **90 of 90**. After it, on the same build, `npm run city` gave 72 of 72,
`npm run tour` 81 of 81 and `npm test` 9 of 9.

| Area | What was checked | Checks |
|---|---|---|
| Town of 2050 | Maglev moves and its countdown comes from its real position; meter over the fountain; evening on and off | 5 |
| Empathy Lens | Off by default; a light on all 16 people; ties drawn; legend; light turns red when angry, gold when happy, in pieces in distress | 8 |
| A feeling that travels | Hurting one person lowers the wellbeing of the people tied to them by the computed amount (last run: Maya −14 → Sami −8, Inès −4, Ms Okafor −4); one red line per person; not to those who mock them; tag and face on arrival; shown with the lens off; the same in gold for warmth; inside a real conversation the amounts in the panel equal the real change | 7 |
| Hidden thoughts | AI thought on request, shown above the person and in the card; a different person thinks something different; every spoken line has an unspoken one; hidden with the lens off | 7 |
| Companion | On, off; says it will not speak for you; its remark in a conversation is written by the AI for that moment; it adds no line and picks none | 5 |
| Consequences | Wellbeing falls during the conversation, the panel shows the same number, face and light follow the feeling the AI gave | 6 |
| Rewind and parallel realities | Back to the exact moment (messages, wellbeing, thought, choices); different words give a different answer; the other reality is kept, labelled simulated, can be entered and left; rewind after the end removes the memory and log entry, and takes back what had travelled to friends | 15 |
| Memory, meter, ties | One memory, of the reality ended in; the number on screen equals the formula at four points; ripples only reach people who were not there | 8 |
| Possible future | Asked for, written by the AI, labelled as not a prediction, hologram appears and goes | 5 |
| The town comes to you | Someone asks for a moment; no starts nothing; yes opens a conversation; a street incident starts, wears its target down, can be joined as a witness or walked past (recorded), and ends by itself | 14 |
| Start, town panel, overall | The city opens with all 2050 tools off; the panel opens, lists, closes; frame rate; everything switches off again; guided story still opens; no console errors; no rate-limit refusals | 10 |

Frame rate in that run (same laptop, 1440 × 810, nothing else drawing 3D): 41 fps
when the city opened, 37 fps with lens and companion on. In the city test: 34 and 39.

**What went wrong during these tests, and what was done**

- *The AI stopped answering for the visitor while a test was running.* The free key
  gives each model 8 000 tokens a minute and the test was using them. The relay now
  asks two other models on the same key (`openai/gpt-oss-20b`, then
  `qwen/qwen3.8-27b`) when the first is busy. Seven requests sent at once were all
  answered in under a second, six of them by a backup.
- *A backup model left out the six choices in a real conversation.* The app now asks
  once more when fewer than four usable choices come back. Replies from the backup
  models are real AI replies but from smaller models; we have not compared their
  quality with the main model beyond these runs.
- *One run measured 7 fps and failed four timing checks.* Three other pages were
  drawing the city on the same graphics card at that moment (two preview tabs and
  the visitor's own browser). With those closed the numbers above were measured.
- Two test assumptions were wrong and were corrected (a wait that was too short at a
  low frame rate; a check that did not expect a friend to walk over and join).

**Not tested:** the 2050 layer with a real class; the travelling lines over long
sessions with many at once (the test had at most six at a time); the companion's
and backup models' wording beyond the lines in these runs; anything on a phone.
