# The teacher's four platforms

The workshop brief asks for the exhibition to be built on **one** of Artsteps, Spatial,
Frame VR or ThingLink.

## Status today

**The Empathy Engine is not placed on any of the four platforms.** It runs as its own
web page on this computer (`http://localhost:5210`). No platform integration has been
implemented or tested. Doing it needs two things only the group can give:

1. an account on the chosen platform, and
2. permission to put the build online at a public address, because every one of
   these platforms can only show a web page that is reachable from the internet.

Before the presentation, **ask the teacher** whether a custom-built 3D experience is
accepted as it is, or whether it must sit inside one of the four platforms.

## Comparison

The descriptions below come from each platform's public documentation as read in
December 2026. Features and free-plan limits change; check them again before relying
on them. None of this was tested with an account.

| Platform | What it is | Can it hold this project? | Fit |
|---|---|---|---|
| **Frame VR** | Multi-user 3D rooms in the browser | Has a web-browser / embedded-page asset that can show a live web page on a screen inside the room. The room becomes the lobby; the Engine plays on the big screen. | **Best** |
| **Artsteps** | Gallery builder: walls, images, video, text, guided tour | No live web page inside the gallery. Screenshots and a recorded video on the walls, with a link out to the live experience. | Fallback |
| **ThingLink** | Hotspots on images, 360° photos and video | A screenshot of the town with hotspots; a hotspot can embed or link to a web page. Interactive, but flat. | Possible |
| **Spatial** | Multi-user 3D spaces, Unity-based creator tools | Importing custom interactive logic means rebuilding it in their toolkit. Not realistic in the time left. | Poor |

## Recommended route (about one hour, once permission is given)

1. `npm run build`. The `dist/` folder is a complete static site with relative
   paths, so it can be hosted anywhere.
2. Put `dist/` online on a static host (for example GitHub Pages or Netlify). **This
   makes it public.** It has not been done.
3. Create a Frame VR room. Add a web-browser asset pointing at the address from
   step 2, sized as a large screen. Add three or four of the screenshots from
   `docs/screenshots/` with short captions as an entrance wall.
4. Test in the room: does the page load, does scrolling reach the page, does sound
   play. If the embedded page is refused or too slow, add a clear "Open the
   experience" link instead and present the live page next to the room.
5. Update the "Limits" text in `src/data/exhibit.ts` and the README to say exactly
   what was done.

Fallback if Frame VR does not work: an Artsteps gallery of nine panels, one per stop,
using the screenshots, with the live experience opened from a link for the
interactive part.

## Compliance with the workshop brief

| The teacher asks for | In this project | Status |
|---|---|---|
| A finished virtual exhibition, not a PowerPoint | Real-time 3D town in the browser | Done |
| A real problem with evidence | "Today's problem" panel, four sourced figures, two consequences | Done |
| A 2050 solution with a virtual prototype | The town itself is the prototype; the pavilion explains the 2050 version | Done |
| Benefits, risks, limits | Solution panel: 6 benefits, 6 risks with answers, 6 limits | Done |
| At least one visitor interaction | Scroll flight, talking to 7 people, 25 choices, perspective switch, poll | Done |
| A guided tour of 6–7 minutes | `TOUR_PLAN.md` and the presenter panel (`P`) with a timer | Done |
| A defence (3–4 minutes of questions) | Prepared answers in `TOUR_PLAN.md` and in the presenter panel | Done |
| **Built on one of the four platforms** | Custom web build, not on a platform | **Not done** |
