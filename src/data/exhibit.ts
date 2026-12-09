/**
 * The exhibition's explanatory content: the 2050 proposal, what is real in this
 * prototype, benefits, risks, limits, the closing questions and the presenter's notes.
 */
import type { StopId } from '../story/types.ts'

export const DEFINITION =
  'Cyberbullying is repeated harm done through phones and the internet: messages, posts, photos, being left out. Unlike a comment in a corridor, it follows a person home, it has an audience, and it can be saved and shared again.'

export const AFFECTED = [
  { who: 'The person targeted', text: 'About 1 in 6 school-aged children. Missed school, anxiety, and in the worst cases self-harm.' },
  { who: 'The people who send it', text: 'About 1 in 8 adolescents say they have done it. Most do not see themselves as bullies.' },
  { who: 'Everyone watching', text: 'A class chat has more witnesses than senders. Their silence reads as agreement.' },
]

export type Status = 'built' | 'simulated' | 'proposed'

export const STATUS_LABEL: Record<Status, string> = {
  built: 'Built in this prototype',
  simulated: 'Simulated in this prototype',
  proposed: 'Proposed for 2050',
}

export const PARTS: { title: string; status: Status; text: string }[] = [
  { title: 'A living place', status: 'built', text: 'A real-time 3D town rendered in the browser. Nothing is a video: every frame is drawn as you move.' },
  { title: 'A guided flight', status: 'built', text: 'The scroll wheel moves a drone camera along a designed route, so a whole class can follow one story together.' },
  { title: 'One scenario, two sides', status: 'built', text: 'The story is stored as data: one fact per moment, two sets of thoughts and choices. Both sides read and write the same world state.' },
  { title: 'People who react', status: 'simulated', text: 'In the guided story, faces, posture and replies change with your choices, but every line was written in advance.' },
  { title: 'Full immersion', status: 'proposed', text: 'By 2050: a light headset and haptic bands, so you are inside the yard at eye level instead of watching from a drone.' },
  { title: 'Characters that listen', status: 'built', text: 'In the living city, an AI model writes what each inhabitant says, from their personality, mood and memory, in answer to whatever you type. By 2050: spoken, in your own language and slang, inside limits set by teachers.' },
  { title: 'Scenarios from real life', status: 'proposed', text: 'By 2050: situations built with counsellors from anonymised real cases, matched to the age of the class.' },
  { title: 'A pace that protects', status: 'proposed', text: 'By 2050: with consent, the Engine notices when a visitor is overwhelmed, slows down, and offers the exit.' },
]

export const HOW_IT_WORKS = [
  'You enter the same town as the rest of your class.',
  'You live one incident as the person it happens to.',
  'You live the same incident again as the person who sends it.',
  'You talk about it together, with a teacher or counsellor.',
]

export const BENEFITS = [
  'Understanding from the inside: you make the choices instead of reading about them.',
  'Both sides: the sender is shown as a person who can change, not a monster.',
  'Bystanders see their role: one “take it down” in the chat changes the room.',
  'Help-seeking is practised: telling a friend, a counsellor, reporting with evidence.',
  'Safe rehearsal: a hard moment can be tried, failed and retried without real harm.',
  'A shared reference for digital-citizenship lessons.',
]

export const RISKS: { risk: string; reduce: string }[] = [
  { risk: 'Emotional discomfort, especially for students who have lived this.', reduce: 'Fictional story, content note before starting, pause and exit always visible, an adult present, a debrief afterwards.' },
  { risk: 'Feeling is not understanding. Research finds VR raises emotional empathy more than perspective-taking.', reduce: 'The Engine makes you decide and then play the other side, and it ends with questions, not with a score.' },
  { risk: 'Oversimplifying. Four moments cannot represent every case of bullying.', reduce: 'Said on screen: this is one fictional case. Several scenarios, written with counsellors, are needed.' },
  { risk: 'Privacy, if choices or reactions were recorded.', reduce: 'This prototype stores nothing except an anonymous poll count on the device. A 2050 version must process data locally and never grade students.' },
  { risk: 'Access: not everyone can use a headset, a mouse, or fast motion.', reduce: 'Runs in a browser; keyboard and button navigation; captions for every line; reduced-motion and large-text settings.' },
  { risk: 'Replacing people. Schools might use it instead of staff.', reduce: 'It is a tool for a lesson. It does not replace teachers, counsellors or reporting systems, and says so.' },
]

export const LIMITS = [
  'The people are realistic motion-captured models (Microsoft Rocketbox, MIT licence) and the town uses photographed materials and sky (Poly Haven, CC0), but its buildings are simple shapes built by code. It is not photorealistic like a game-engine film.',
  'The guided story is scripted. In the living city the conversations are written live by an AI model (Groq), in English; you type or speak and plain system voices answer: it needs the internet, what you type is sent to that service, and it can be slow, refuse, or say something off.',
  'The 2050 layer (Empathy Lens, rewind, parallel realities, companion, town meter, possible futures) mixes AI and hand-written rules: thoughts, replies and futures are written by the AI; the ties between people, the ripples and the meter are arithmetic on what happened; street incidents you do not join have no generated words.',
  'One scenario, one school, one kind of bullying.',
  'No headset or haptics: the immersion is a screen.',
  'Tested on Chromium browsers on one laptop. Old computers may run it slowly.',
  'Not yet placed inside one of the teacher’s four platforms. That needs the group’s own account.',
]

export const QUESTIONS = [
  'What did you feel when the phone lit up?',
  'Did the second perspective change how you saw the first?',
  'Which of your choices would you make differently?',
  'If you saw this in your own class chat tomorrow, what would you do?',
]

export const POLL = {
  question: 'If you saw this in your own class chat tomorrow, what would you do?',
  options: [
    { id: 'speak', label: 'Say “not funny” in the chat' },
    { id: 'private', label: 'Message the person privately' },
    { id: 'adult', label: 'Tell an adult or report it' },
    { id: 'nothing', label: 'Probably nothing' },
  ],
}

/** Presenter notes: what to say at each stop and when to leave it (seconds from the start). */
export const CUES: Record<StopId, { leaveBy: number; say: string }> = {
  arrival: { leaveBy: 30, say: 'Name the project and the domain. “This is a town a 2050 school could load to practise being someone else.” Scroll down into the street.' },
  street: { leaveBy: 85, say: 'Open the evidence. “1 in 6, WHO, 279,000 students. In a class of 30 that is five of us. And 1 in 8 say they have done it.”' },
  gate: { leaveBy: 125, say: 'Hover two people, click one. “Seven people, one class chat.” Ask the audience: Maya or Leo first?' },
  steps: { leaveBy: 190, say: 'Play moment 1 as Maya. Let the audience vote on the choice by hands. Point at faces and posture changing.' },
  yard: { leaveBy: 255, say: 'Switch: play moment 2 as Leo. “Same yard, same minute, other side.” Show the phone and the meters moving.' },
  square: { leaveBy: 305, say: 'Play one side quickly, or only show the fact and the bystander. “Thirty-one replies. Most people here are witnesses.”' },
  park: { leaveBy: 345, say: 'Play Maya’s last choice. “What happens next depends on who speaks.” Mention that Leo’s scene changes if she reports.' },
  pavilion: { leaveBy: 385, say: 'Open the 2050 solution. Green = built, amber = simulated, blue = proposed. Read one benefit, one risk and its answer, one limit.' },
  reflection: { leaveBy: 405, say: 'Show both paths. Run the poll by show of hands and tap the counts. Close with the last line.' },
}

export const DEFENCE: { q: string; a: string }[] = [
  { q: 'Why does this problem matter?', a: 'WHO/Europe found 1 in 6 school-aged children cyberbullied, and rising. UNICEF’s poll found 1 in 5 skipping school over it. It happens in every class, including ours.' },
  { q: 'Why is this solution useful?', a: 'Lessons tell you bullying hurts. Here you make the choices and watch a person react. And you play the sender too, which ordinary lessons never do.' },
  { q: 'How does the technology work?', a: 'A browser renders a 3D town in real time with three.js. The scroll wheel moves a camera along a route. The story is data: each moment has one fact and two sides that share one world state.' },
  { q: 'Why two perspectives?', a: 'Most people in a chat are not the target. If we only show the victim, the audience feels sorry and changes nothing. Playing Leo shows how small the step into harm is, and how to step back.' },
  { q: 'Does it really create empathy?', a: 'Partly. A Stanford study found VR perspective-taking gave longer-lasting attitude change. But a review of 43 studies found VR raises feeling more than understanding. So we add decisions, the second side and a debrief.' },
  { q: 'What are the risks?', a: 'Distress for students who lived it, oversimplifying, privacy, and schools using it instead of staff. Each one has an answer on the pavilion wall.' },
  { q: 'What are the technical limits?', a: 'A stylised town, English only, you type or speak and system voices answer, no headset, and the AI conversations need the internet. And it is not inside one of the four platforms yet.' },
  { q: 'Is there real AI in it?', a: 'In the guided story, no: every line is written by us. In the living city, yes: a language model writes each inhabitant’s reply from their personality, mood and memory. Typed text only; voice is still a proposal.' },
  { q: 'What would you improve?', a: 'More scenarios written with counsellors, motion-captured characters, a headset version, other languages, and testing with real classes.' },
]
