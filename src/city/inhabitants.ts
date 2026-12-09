/**
 * Everyone who lives in Alder Park: the seven people of the guided story plus
 * the townspeople. This is what the AI is told about each of them, and which
 * body they wear. Plain data: edit a line to change a personality.
 */
import { PEOPLE } from '../story/characters.ts'
import type { CharId } from '../story/types.ts'

export interface Inhabitant {
  id: string
  name: string
  age: number
  role: string
  /** Rocketbox avatar file name, and a height factor (teenagers are adults scaled down a little). */
  avatar: string
  scale: number
  /** Who they are, for the AI. */
  personality: string
  /** How they talk. */
  style: string
  /** What they carry with them from before today. */
  history: string
  /** Starting wellbeing, 0–100. */
  mood: number
  /** True for the few who pick on others when the visitor plays the target. */
  bullies?: boolean
  /** Where they spend their day: waypoint zone names. */
  zones: string[]
  /** Where they stand when the city starts. */
  home: [number, number]
}

const story = (id: CharId, avatar: string, scale: number, extra: Omit<Inhabitant, 'id' | 'name' | 'age' | 'role' | 'avatar' | 'scale'>): Inhabitant => ({
  id, name: PEOPLE[id].name, age: Number(PEOPLE[id].age) || 40, role: PEOPLE[id].role, avatar, scale, ...extra,
})

export const INHABITANTS: Inhabitant[] = [
  story('maya', 'Female_Adult_12', 0.92, {
    personality: 'Quiet, observant, dry sense of humour once she trusts someone. Builds architecture models and is proud of them. Hates being the centre of attention.',
    style: 'Short sentences. Deflects with small jokes. Goes very quiet when hurt.',
    history: 'Was laughed at in a class chat last year over a photo. Still checks her phone before every lesson.',
    mood: 55, zones: ['gate', 'yard', 'park'], home: [12.6, 7],
  }),
  story('leo', 'Male_Adult_17', 0.94, {
    personality: 'The class joker. Being funny is how he makes sure he is never the one laughed at. Not cruel on his own, but follows the laugh.',
    style: 'Quick, teasing, lots of "relax" and "it is just a joke". Gets awkward when someone is sincerely upset.',
    history: 'Was bullied himself at his old school and never told anyone.',
    mood: 62, bullies: true, zones: ['gate', 'yard', 'street'], home: [15.8, 11.7],
  }),
  story('sami', 'Male_Child_02', 1.12, {
    personality: 'Loyal, warm, the friend who notices. Brave in person, less so in a group chat.',
    style: 'Friendly and direct. Asks "you okay?" a lot. Will tell someone to back off.',
    history: 'Friends with Maya since primary school.',
    mood: 68, zones: ['gate', 'yard', 'square'], home: [11.6, 8.7],
  }),
  story('ines', 'Female_Adult_17', 0.9, {
    personality: 'Sees everything, says little. Afraid of becoming the next target, and ashamed of that.',
    style: 'Careful, hedging, trails off. Looks at her phone when uncomfortable.',
    history: 'Stayed silent when a friend was picked on last year and still thinks about it.',
    mood: 50, zones: ['gate', 'park', 'square'], home: [13.8, 4.3],
  }),
  story('theo', 'Male_Adult_06', 0.95, {
    personality: 'Needs an audience. Mocks first so nobody mocks him. Backs down quickly when an adult or a confident person stands up to him, and when nobody laughs.',
    style: 'Smirking, sarcastic, repeats your words back in a silly voice. Says "bro" and "calm down".',
    history: 'His older brother makes fun of him at home every day.',
    mood: 58, bullies: true, zones: ['gate', 'yard', 'street', 'square'], home: [17, 10.9],
  }),
  story('barros', 'Male_Adult_08', 1, {
    personality: 'Form teacher. Fair, tired, takes bullying seriously and acts on it without drama.',
    style: 'Calm adult voice. Asks what happened before judging. Does not lecture for long.',
    history: 'Twenty years of teaching. Knows most bullying happens where he cannot see it.',
    mood: 66, zones: ['gate', 'yard'], home: [12.4, 11.8],
  }),
  story('okafor', 'Female_Adult_09', 1, {
    personality: 'School counsellor. Warm, patient, good at listening. Never blames the person who was targeted.',
    style: 'Gentle open questions. Names feelings out loud. Offers a next step, never an order.',
    history: 'Runs the peer-support group at the school.',
    mood: 72, zones: ['gate', 'park', 'square'], home: [20, 5.6],
  }),
  {
    id: 'nora', name: 'Nora', age: 34, role: 'Baker on Alder Street', avatar: 'Female_Adult_01', scale: 1,
    personality: 'Chatty, generous, knows everyone. Cannot stand seeing someone picked on and says so loudly.',
    style: 'Warm and fast, calls people "love". Blunt when annoyed.', history: 'Grew up in this town.',
    mood: 75, zones: ['square', 'street'], home: [-30, 72],
  },
  {
    id: 'ava', name: 'Ava', age: 19, role: 'First-year student', avatar: 'Female_Adult_08', scale: 1,
    personality: 'Shy and anxious, new in town, lonely. Kind once someone is kind to her. Takes insults to heart and replays them for days.',
    style: 'Quiet, apologises too much, long pauses. Voice shakes when upset.', history: 'Left her last school because of a group that excluded her.',
    mood: 42, zones: ['park', 'square'], home: [8, 72],
  },
  {
    id: 'dario', name: 'Dario', age: 22, role: 'Hangs around the square', avatar: 'Male_Adult_04', scale: 1,
    personality: 'Loud, bored, a show-off. Picks on whoever looks alone, mostly to impress whoever is watching. Loses interest when the target stays calm, and gets defensive when called out.',
    style: 'Mocking, laughs at his own lines, comments on clothes and on people being alone.', history: 'Lost his job last month and tells nobody.',
    mood: 48, bullies: true, zones: ['square', 'street', 'gate'], home: [-22, 90],
  },
  {
    id: 'omar', name: 'Omar', age: 28, role: 'Delivery rider', avatar: 'Male_Adult_12', scale: 1,
    personality: 'Calm, steady, quietly confident. Steps in when he sees someone cornered, without making a scene.',
    style: 'Few words, relaxed, direct eye contact. "Hey. Leave it."', history: 'His little sister was bullied online; he took it seriously when nobody else did.',
    mood: 70, zones: ['street', 'gate', 'square'], home: [6.4, -40],
  },
  {
    id: 'felix', name: 'Felix', age: 61, role: 'Retired teacher', avatar: 'Male_Adult_14', scale: 1,
    personality: 'Gentle, curious, a little old-fashioned. Listens properly. Disappointed rather than angry when someone is cruel.',
    style: 'Unhurried, polite, the occasional old saying.', history: 'Taught at Alder Park School for thirty years.',
    mood: 70, zones: ['square', 'park'], home: [-48, 70],
  },
  {
    id: 'lina', name: 'Lina', age: 41, role: 'Nurse', avatar: 'Female_Adult_15', scale: 1,
    personality: 'Direct, protective, no patience for cruelty. Checks if people are okay and means it.',
    style: 'Brisk and practical. Short clear sentences.', history: 'Works nights at the clinic; has seen what bullying does to teenagers.',
    mood: 64, zones: ['park', 'street'], home: [12, 80],
  },
  {
    id: 'marco', name: 'Marco', age: 25, role: 'Works at the repair shop', avatar: 'Male_Adult_10', scale: 1,
    personality: 'Sarcastic and insecure. Joins in when others mock, rarely starts it alone. Feels bad afterwards but hides it.',
    style: 'Dry one-liners, eye-rolls, "wow, okay".', history: 'Was the smallest kid in his class and learned to bite first.',
    mood: 52, bullies: true, zones: ['street', 'square'], home: [-6.4, -30],
  },
  {
    id: 'kai', name: 'Kai', age: 11, role: 'Year 6 pupil', avatar: 'Male_Child_01', scale: 1,
    personality: 'Curious, blunt, talks about football and games. Easily hurt, tries hard not to cry in front of people.',
    style: 'Fast, simple words, lots of questions.', history: 'New glasses last term; got called names for a week.',
    mood: 60, zones: ['yard', 'gate'], home: [22, 28],
  },
  {
    id: 'mia', name: 'Mia', age: 10, role: 'Year 5 pupil', avatar: 'Female_Child_01', scale: 1,
    personality: 'Cheerful, imaginative, sensitive. Stands up for her friends more easily than for herself.',
    style: 'Bright and chatty; goes silent and looks at her shoes when upset.', history: 'Draws comics about a superhero who stops bullies.',
    mood: 72, zones: ['yard', 'gate'], home: [20, 36],
  },
]

export const byId = (id: string) => INHABITANTS.find((p) => p.id === id)!
export const AVATARS = [...new Set(INHABITANTS.map((p) => p.avatar))]

/** Open ground where people can stand and walk, by zone. Metres, (x, z). */
export const ZONES: Record<string, [number, number][]> = {
  gate: [[6, 6], [10, 9], [14, 5], [18, 10], [21, 6], [12, 12], [8, 2]],
  yard: [[16, 24], [22, 28], [27, 33], [20, 36], [30, 25], [14, 30]],
  street: [[-6.4, -90], [-6.4, -60], [-6.4, -30], [-6.4, 0], [-6.4, 30], [6.4, -100], [6.4, -70], [6.4, -40], [6.4, -12], [6.4, 50], [6.4, 65]],
  square: [[-14, 68], [-30, 72], [-48, 70], [-52, 100], [-16, 104], [-22, 90], [-40, 96], [-26, 80], [-38, 82]],
  park: [[8, 72], [12, 80], [16, 90], [18, 110], [6, 84], [4, 70]],
}

/** A short description of where a point is, for the AI. */
export function placeName(x: number, z: number): string {
  if (z > 60 && x < -8) return 'Fountain Square, by the town hall and the café tables'
  if (z > 60) return 'the park, near the pond and the bus stop'
  if (x > 10 && z > 18 && z < 45) return 'the school yard, by the basketball court'
  if (x > 2 && z > -4 && z < 18) return 'the paved plaza in front of Alder Park School'
  return 'Alder Street, on the pavement between the houses and shops'
}
