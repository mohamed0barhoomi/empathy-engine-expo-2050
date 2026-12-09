/**
 * The drone's route through the town, as plain data.
 * Each waypoint is a camera position and the point it looks at. Waypoints with
 * a `stop` are the places the visitor can jump to. `w` is how much scrolling it
 * takes to arrive from the previous waypoint, so long flights do not feel slow.
 */
import type { StopId } from '../story/types.ts'

export type V3 = [number, number, number]

export interface Waypoint {
  pos: V3
  look: V3
  w: number
  stop?: StopId
}

export const ROUTE: Waypoint[] = [
  { stop: 'arrival', pos: [-70, 110, -215], look: [0, 0, -30], w: 0 },
  { pos: [-12, 44, -150], look: [0, 4, -70], w: 1.1 },
  { stop: 'street', pos: [0.8, 6.2, -98], look: [1, 3, -62], w: 0.9 },
  { pos: [-1.5, 5, -44], look: [5, 3, -8], w: 1 },
  { stop: 'gate', pos: [4.4, 2.3, 5.4], look: [16, 1.3, 8.8], w: 0.9 },
  { stop: 'steps', pos: [27.5, 2.7, 8.5], look: [36.2, 1.15, 14], w: 1 },
  { stop: 'yard', pos: [22.5, 3, 22.5], look: [30, 1.15, 31], w: 0.8 },
  { pos: [9, 13, 49], look: [-18, 3, 74], w: 0.9 },
  { stop: 'square', pos: [-18.5, 3.1, 78.5], look: [-31, 1.2, 85.5], w: 1 },
  { pos: [-11, 6, 97], look: [3, 2, 84], w: 0.7 },
  { stop: 'park', pos: [-1.8, 2.8, 84.2], look: [10, 1.2, 78.6], w: 0.7 },
  { stop: 'pavilion', pos: [15, 4.2, 95], look: [30, 3.2, 104], w: 0.9 },
  { stop: 'reflection', pos: [100, 84, 196], look: [0, 0, 26], w: 1.3 },
]

export interface StopInfo {
  id: StopId
  /** Short name on the navigation rail. */
  name: string
  place: string
  clock: string
  /** One sentence shown on arrival. */
  blurb: string
}

export const STOPS: StopInfo[] = [
  { id: 'arrival', name: 'Arrival', place: 'Above Alder Park', clock: 'Tuesday · 07:45', blurb: 'A simulated town, the way a school in 2050 might load it: a place to practise being someone else.' },
  { id: 'street', name: 'Today’s problem', place: 'Alder Street', clock: 'Tuesday · 08:00', blurb: 'An ordinary street. In an ordinary class of 30, about five students are being cyberbullied.' },
  { id: 'gate', name: 'The people', place: 'School gate', clock: 'Tuesday · 08:20', blurb: 'Seven people, one class chat. Walk up to anyone. Then decide whose day you will live.' },
  { id: 'steps', name: 'The photo', place: 'School steps', clock: 'Tuesday · 10:20', blurb: 'Moment 1 of 4. It starts with something small: a slip, and a phone.' },
  { id: 'yard', name: 'The post', place: 'The yard', clock: 'Tuesday · 13:05', blurb: 'Moment 2 of 4. One tap sends it to twenty-four people.' },
  { id: 'square', name: 'The pile-on', place: 'Fountain Square', clock: 'Tuesday · 16:40', blurb: 'Moment 3 of 4. School is over. The chat is not.' },
  { id: 'park', name: 'The next morning', place: 'Park bus stop', clock: 'Wednesday · 08:05', blurb: 'Moment 4 of 4. What happens next depends on who speaks.' },
  { id: 'pavilion', name: 'The 2050 solution', place: 'Engine pavilion', clock: 'Wednesday · 08:30', blurb: 'Step out of the story: what the Empathy Engine is, how it would work, and what could go wrong.' },
  { id: 'reflection', name: 'Reflection', place: 'Above Alder Park', clock: 'Dusk', blurb: 'The same town. Do you see it the same way?' },
]

export const stopIndex = (id: StopId) => STOPS.findIndex((s) => s.id === id)
