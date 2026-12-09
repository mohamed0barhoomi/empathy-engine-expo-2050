/**
 * The scenario: one fictional incident in four moments ("beats").
 *
 * Every beat has ONE fact, one place and one cast, and two playable sides.
 * A side's text can depend on what the other side decided (see `poster`,
 * `leoRepaired`, `mayaReported`), which is how the two perspectives share a world.
 * All people, messages and events here are invented.
 */
import type { Beat, BeatId, Story } from './types.ts'

/** Who put the photo in the class chat. If Leo refuses, Theo does it himself. */
export const poster = (s: Story) => (s.leo.post === 'refuse' ? 'Theo' : 'Leo')
export const leoRepaired = (s: Story) => s.leo.pileon === 'repair'
export const mayaReported = (s: Story) => s.maya.morning === 'report'
export const leoHelped = (s: Story) => s.leo.photo === 'help'

export const BEATS: Beat[] = [
  /* ------------------------------------------------------------------ 1 */
  {
    id: 'photo',
    stop: 'steps',
    clock: 'Tuesday · 10:20',
    title: 'The photo',
    fact: () => 'Maya slips on the school steps. Her art model breaks. Theo takes a photo.',
    sides: {
      maya: {
        intro: (s) => [
          { who: 'narrator', text: 'The steps are still wet. Maya is carrying three weeks of work to the art room.', cue: { maya: { emo: 'surprised', anim: 'kneel' }, theo: { anim: 'phone', emo: 'smug' }, leo: { emo: 'laugh', anim: 'laugh' } } },
          { who: 'inner', text: 'No. No, no. The tower is snapped in half.', cue: { maya: { emo: 'hurt' } } },
          { who: 'theo', text: 'Oh that is perfect. Don’t move.', cue: { theo: { emo: 'laugh', anim: 'phone' } } },
          leoHelped(s)
            ? { who: 'leo', text: 'Here. This bit rolled down the steps.', cue: { leo: { emo: 'caring', anim: 'kneel' } } }
            : { who: 'inner', text: 'Leo is laughing. Everyone looks at Leo to know when to laugh.', cue: { leo: { emo: 'laugh' } } },
          { who: 'sami', text: 'Maya! Are you okay?', cue: { sami: { emo: 'caring', anim: 'kneel' } } },
        ],
        prompt: 'A phone is pointing at you. What do you do?',
        choices: () => [
          {
            id: 'mask', label: 'Laugh first, so it looks like you don’t care', tone: 'avoid',
            summary: 'laughed it off so nobody would see it hurt',
            effects: { well: -4, host: 2 },
            result: [
              { who: 'maya', text: 'Ha. Yeah. Classic me.', cue: { maya: { emo: 'happy', anim: 'idle' } } },
              { who: 'inner', text: 'My face is smiling. My hands are shaking.', cue: { maya: { emo: 'anxious' } } },
              { who: 'narrator', text: 'Theo reads the laugh as permission.', cue: { theo: { emo: 'smug' } } },
            ],
          },
          {
            id: 'ask', label: 'Look at Theo: “Please delete that.”', tone: 'care',
            summary: 'asked Theo, out loud, to delete the photo',
            effects: { well: 2, aware: 6 },
            result: [
              { who: 'maya', text: 'Theo. Please delete that.', cue: { maya: { emo: 'anxious', anim: 'talk' } } },
              { who: 'theo', text: 'Relax, it’s just for me.', cue: { theo: { emo: 'smug', anim: 'talk' } } },
              { who: 'narrator', text: 'He does not delete it. But Leo heard her say it.', cue: { leo: { emo: 'thinking', anim: 'idle' } } },
            ],
          },
          {
            id: 'leave', label: 'Pick up the pieces and go, without a word', tone: 'avoid',
            summary: 'picked up the pieces and left in silence',
            effects: { well: -2 },
            result: [
              { who: 'narrator', text: 'Maya gathers the pieces. Sami carries the base.', cue: { maya: { emo: 'sad', anim: 'sad' }, sami: { anim: 'idle', emo: 'caring' } } },
              { who: 'inner', text: 'If I don’t react, there is nothing to post. Right?' },
            ],
          },
        ],
      },
      leo: {
        intro: () => [
          { who: 'narrator', text: 'Break time. Maya slips on the wet steps and her model hits the ground.', cue: { maya: { emo: 'hurt', anim: 'kneel' }, theo: { anim: 'phone', emo: 'laugh' }, sami: { emo: 'caring', anim: 'kneel' } } },
          { who: 'theo', text: 'Did you SEE that? I got it. Look at her face.', cue: { theo: { emo: 'laugh', anim: 'talk' }, leo: { emo: 'laugh' } } },
          { who: 'inner', text: 'It is funny. It is also the model she has been carrying around for three weeks.', cue: { leo: { emo: 'thinking' } } },
          { who: 'theo', text: 'I’m sending it to you. You always have the best captions.', cue: { theo: { emo: 'smug' } } },
        ],
        prompt: 'Theo is waiting for you to laugh. What do you do?',
        choices: () => [
          {
            id: 'send', label: '“Send it. That’s gold.”', tone: 'harm',
            summary: 'told Theo to send you the photo',
            effects: { aware: -6, host: 6 },
            result: [
              { who: 'leo', text: 'Send it. That’s gold.', cue: { leo: { emo: 'laugh', anim: 'point' } } },
              { who: 'narrator', text: 'Maya looks up for one second, straight at you. Then down again.', cue: { maya: { emo: 'sad' } } },
              { who: 'inner', text: 'She heard that.' , cue: { leo: { emo: 'neutral', anim: 'idle' } } },
            ],
          },
          {
            id: 'help', label: 'Walk over and help her pick up the pieces', tone: 'care',
            summary: 'went over and helped pick up the pieces',
            effects: { aware: 10, well: 6 },
            result: [
              { who: 'leo', text: 'Here. This bit rolled down the steps.', cue: { leo: { emo: 'caring', anim: 'kneel', at: [36, 15.4] } } },
              { who: 'maya', text: '…Thanks.', cue: { maya: { emo: 'surprised', anim: 'kneel' } } },
              { who: 'theo', text: 'Since when are you the nice one?', cue: { theo: { emo: 'smug', anim: 'talk' } } },
              { who: 'inner', text: 'That stung more than it should. The photo is still on his phone.' , cue: { leo: { emo: 'thinking' } } },
            ],
          },
          {
            id: 'nothing', label: 'Say nothing. Put your phone in your pocket', tone: 'avoid',
            summary: 'said nothing and stayed out of it',
            effects: {},
            result: [
              { who: 'narrator', text: 'You shrug. Theo sends the photo anyway. Your pocket buzzes.', cue: { leo: { emo: 'neutral', anim: 'idle' }, theo: { anim: 'phone' } } },
              { who: 'inner', text: 'I didn’t do anything. That is also what Sami will say I did.' },
            ],
          },
        ],
      },
    },
  },

  /* ------------------------------------------------------------------ 2 */
  {
    id: 'post',
    stop: 'yard',
    clock: 'Tuesday · 13:05',
    title: 'The post',
    fact: (s) => `${poster(s)} posts the photo in the class chat “Year 10B”, 24 members.`,
    sides: {
      maya: {
        intro: (s) => [
          { who: 'narrator', text: 'Lunch. Maya is eating alone by the court when every phone in the yard lights up.', cue: { maya: { anim: 'sitPhone', emo: 'neutral' }, leo: { anim: 'phone', emo: 'smug' }, theo: { anim: 'laugh', emo: 'laugh' } } },
          { who: 'chat', from: poster(s), text: '📸 [photo of Maya on the steps] “when your project sticks the landing better than you do”' },
          { who: 'chat', from: 'Noa', text: '😂😂😂' },
          { who: 'chat', from: 'Kim', text: 'who took this lmaooo' },
          { who: 'inner', text: 'Seen by 23. I am number 24.', cue: { maya: { emo: 'hurt' } } },
          { who: 'narrator', text: 'Across the yard, people look at their phones, then at her.', cue: { ines: { emo: 'anxious', anim: 'phone' } } },
        ],
        prompt: 'The chat is open in your hand. What do you do?',
        choices: (s) => [
          {
            id: 'angry', label: `Reply: “You’re pathetic, ${poster(s)}.”`, tone: 'harm',
            summary: 'hit back with an insult',
            effects: { host: 14, well: -6 },
            result: [
              { who: 'chat', from: 'Maya', text: `You’re pathetic, ${poster(s)}.` },
              { who: 'chat', from: 'Theo', text: 'ooooh she’s MAD 🔥 someone screenshot' },
              { who: 'narrator', text: 'The anger is fair. But now the chat has a fight to watch.', cue: { maya: { emo: 'angry' }, theo: { emo: 'laugh' } } },
            ],
          },
          {
            id: 'calm', label: 'Reply: “That’s not funny. Please take it down.”', tone: 'care',
            summary: 'answered calmly and asked for it to be removed',
            effects: { host: -6, well: 4, aware: 6 },
            result: [
              { who: 'chat', from: 'Maya', text: 'That’s not funny. Please take it down.' },
              { who: 'narrator', text: 'For eleven seconds nobody types.', cue: { leo: { emo: 'thinking', anim: 'phone' } } },
              { who: 'chat', from: 'Noa', text: 'ok yeah maybe delete' },
              { who: 'inner', text: 'It is still there. But one person changed sides.', cue: { maya: { emo: 'anxious' } } },
            ],
          },
          {
            id: 'mute', label: 'Mute the chat and put the phone away', tone: 'avoid',
            summary: 'muted the chat and carried it alone',
            effects: { well: -3 },
            result: [
              { who: 'narrator', text: 'Muted. The phone stops buzzing. The yard does not stop looking.', cue: { maya: { emo: 'sad', anim: 'sitSad' } } },
              { who: 'inner', text: 'Now I don’t know what they are saying. I am not sure that is better.' },
            ],
          },
          {
            id: 'evidence', label: 'Take screenshots before anything gets deleted', tone: 'care',
            summary: 'kept screenshots as evidence',
            effects: { support: 8, well: 2 },
            result: [
              { who: 'narrator', text: 'Screenshot. Screenshot. Names, time, the caption.', cue: { maya: { emo: 'thinking', anim: 'sitPhone' } } },
              { who: 'inner', text: 'I don’t know what I will do with these. But they can’t pretend it didn’t happen.' },
            ],
          },
        ],
      },
      leo: {
        intro: () => [
          { who: 'narrator', text: 'Lunch. The photo is on your phone. Theo is looking over your shoulder.', cue: { leo: { anim: 'phone', emo: 'thinking' }, theo: { anim: 'talk', emo: 'smug' }, maya: { anim: 'sit', emo: 'neutral' } } },
          { who: 'theo', text: 'Post it in 10B. Come on. You’re the funny one.', cue: { theo: { emo: 'laugh' } } },
          { who: 'inner', text: 'Twenty-four people. Maya is one of them. She is sitting right there, by the court.' },
          { who: 'inner', text: 'If I don’t post, I’m boring. If I post, I get the laugh. That’s the whole maths.' , cue: { leo: { emo: 'anxious' } } },
        ],
        prompt: 'Your thumb is over “Send”. What do you do?',
        choices: () => [
          {
            id: 'caption', label: 'Post it to Year 10B with a caption', tone: 'harm',
            summary: 'posted the photo to the whole class with a caption',
            effects: { host: 16, well: -14 },
            result: [
              { who: 'chat', from: 'Leo', text: '📸 [photo of Maya on the steps] “when your project sticks the landing better than you do”' },
              { who: 'chat', from: 'Noa', text: '😂😂😂' },
              { who: 'chat', from: 'Kim', text: 'who took this lmaooo' },
              { who: 'narrator', text: 'Eight reactions in a minute. By the court, Maya’s phone lights up. She stops eating.', cue: { leo: { emo: 'smug' }, maya: { emo: 'hurt', anim: 'sitPhone' } } },
            ],
          },
          {
            id: 'close', label: 'Send it only to your “close friends” list', tone: 'harm',
            summary: 'shared it “only” with close friends',
            effects: { host: 10, well: -10 },
            result: [
              { who: 'narrator', text: 'Nine people. Private. Safe.', cue: { leo: { emo: 'neutral' } } },
              { who: 'narrator', text: 'Four minutes later it is in Year 10B, forwarded by someone you trusted. Your name is still on the caption.', cue: { maya: { emo: 'hurt', anim: 'sitPhone' } } },
              { who: 'inner', text: 'There is no “only” once it leaves my phone.', cue: { leo: { emo: 'anxious' } } },
            ],
          },
          {
            id: 'refuse', label: '“No. Delete it, Theo.”', tone: 'care',
            summary: 'refused to post it and told Theo to delete it',
            effects: { aware: 12, well: -6, host: 8 },
            result: [
              { who: 'leo', text: 'No. Delete it, Theo.', cue: { leo: { emo: 'neutral', anim: 'talk' } } },
              { who: 'theo', text: 'Wow. Fine. I’ll do it myself.', cue: { theo: { emo: 'angry', anim: 'phone' } } },
              { who: 'chat', from: 'Theo', text: '📸 [photo of Maya on the steps] “when your project sticks the landing better than you do”' },
              { who: 'narrator', text: 'You did the right thing and it happened anyway. What you do next still counts.', cue: { maya: { emo: 'hurt', anim: 'sitPhone' }, leo: { emo: 'guilty' } } },
            ],
          },
        ],
      },
    },
  },

  /* ------------------------------------------------------------------ 3 */
  {
    id: 'pileon',
    stop: 'square',
    clock: 'Tuesday · 16:40',
    title: 'The pile-on',
    fact: () => 'After school the post has 31 replies. Someone has made a second edit.',
    sides: {
      maya: {
        intro: (s) => [
          { who: 'narrator', text: 'The square, after school. Maya has not gone home. Sami finds her by the fountain.', cue: { maya: { anim: 'sitSad', emo: 'sad' }, sami: { anim: 'sit', emo: 'caring' }, ines: { anim: 'phone', emo: 'anxious' } } },
          { who: 'chat', from: 'Kim', text: 'new edit just dropped 💀 [the photo, with a sad violin sticker]' },
          { who: 'chat', from: 'Noa', text: 'maya blink twice if ur alive' },
          s.maya.post === 'angry'
            ? { who: 'chat', from: 'Theo', text: '“you’re pathetic” 😭 she’s so dramatic' }
            : { who: 'chat', from: 'Theo', text: 'she’s not even answering lol' },
          { who: 'sami', text: 'You’ve been staring at that for an hour. Talk to me.', cue: { sami: { anim: 'talk', emo: 'caring' } } },
          { who: 'inner', text: 'It is one photo. Why does it feel like the whole school is inside my chest?', cue: { maya: { emo: 'hurt' } } },
        ],
        prompt: 'Sami is waiting. What do you do?',
        choices: () => [
          {
            id: 'tell', label: 'Tell Sami how it actually feels', tone: 'care',
            summary: 'told Sami the truth about how it felt',
            effects: { well: 12, support: 12 },
            result: [
              { who: 'maya', text: 'I feel sick. I keep refreshing it. I don’t want to go in tomorrow.', cue: { maya: { emo: 'hurt', anim: 'sitSad' } } },
              { who: 'sami', text: 'Okay. Then you’re not going in alone. I’ll be at the bus stop at eight.', cue: { sami: { emo: 'caring', anim: 'talk' } } },
              { who: 'narrator', text: 'Nothing online has changed. But it is no longer only hers to carry.', cue: { maya: { emo: 'sad', anim: 'sit' } } },
            ],
          },
          {
            id: 'block', label: 'Leave the group chat and block the worst accounts', tone: 'care',
            summary: 'left the chat and blocked the worst accounts',
            effects: { well: 5, host: -2 },
            result: [
              { who: 'narrator', text: '“Maya left the group.” The buzzing stops.', cue: { maya: { emo: 'thinking', anim: 'sitPhone' } } },
              { who: 'sami', text: 'Good. You don’t have to watch it.', cue: { sami: { emo: 'caring' } } },
              { who: 'inner', text: 'It protects me tonight. It doesn’t take the photo down.', cue: { maya: { emo: 'sad' } } },
            ],
          },
          {
            id: 'pretend', label: '“It’s whatever. I’m fine.”', tone: 'avoid',
            summary: 'said you were fine',
            effects: { well: -10 },
            result: [
              { who: 'maya', text: 'It’s whatever. I’m fine.', cue: { maya: { emo: 'neutral', anim: 'sit' } } },
              { who: 'sami', text: '…Okay. If you’re sure.', cue: { sami: { emo: 'anxious' } } },
              { who: 'narrator', text: 'Sami believes her, because it is easier. She walks home with the phone face-down in her bag.', cue: { maya: { emo: 'sad', anim: 'sitSad' } } },
            ],
          },
        ],
      },
      leo: {
        intro: (s) => [
          { who: 'narrator', text: 'The square, after school. Thirty-one replies. Across the fountain, Maya is sitting very still.', cue: { leo: { anim: 'phone', emo: 'neutral' }, theo: { anim: 'laugh', emo: 'laugh' }, maya: { anim: 'sitSad', emo: 'sad' }, sami: { anim: 'talk', emo: 'angry' } } },
          { who: 'chat', from: 'Kim', text: 'new edit just dropped 💀 [the photo, with a sad violin sticker]' },
          { who: 'chat', from: 'Noa', text: 'maya blink twice if ur alive' },
          { who: 'sami', text: 'She hasn’t answered anyone for three hours. Look at her, Leo.', cue: { sami: { emo: 'angry', anim: 'talk' } } },
          s.leo.post === 'refuse'
            ? { who: 'inner', text: 'I didn’t post it. I also haven’t said one word against it.', cue: { leo: { emo: 'guilty' } } }
            : { who: 'inner', text: 'It was supposed to be funny for a minute. It has been four hours.', cue: { leo: { emo: 'guilty' } } },
        ],
        prompt: 'Sami is looking at you. What do you do?',
        choices: (s) => [
          {
            id: 'joke', label: '“It’s a joke. She needs to chill.”', tone: 'harm',
            summary: 'said it was only a joke',
            effects: { host: 12, well: -10, aware: -6 },
            result: [
              { who: 'leo', text: 'It’s a joke. She needs to chill.', cue: { leo: { emo: 'smug', anim: 'crossed' } } },
              { who: 'sami', text: 'A joke is when both people laugh.', cue: { sami: { emo: 'angry' } } },
              { who: 'narrator', text: 'Sami walks over to Maya. You stay with Theo. The replies keep coming.', cue: { sami: { anim: 'sit', emo: 'caring' } } },
            ],
          },
          {
            id: 'repair', tone: 'care',
            label: s.leo.post === 'refuse' ? 'Write in the chat: “Not funny. Take it down, Theo.”' : 'Delete the post and write: “That was out of line. My bad.”',
            summary: s.leo.post === 'refuse' ? 'spoke up in the chat and told Theo to take it down' : 'deleted the post and said so in the chat',
            effects: { host: -18, well: 10, aware: 14 },
            result: [
              s.leo.post === 'refuse'
                ? { who: 'chat', from: 'Leo', text: 'Not funny anymore. Take it down, Theo.' }
                : { who: 'chat', from: 'Leo', text: 'Deleted it. That was out of line. My bad, Maya.' },
              { who: 'chat', from: 'Noa', text: 'yeah fair. sorry maya' },
              { who: 'theo', text: 'Seriously? You’re killing it.', cue: { theo: { emo: 'angry', anim: 'talk' } } },
              { who: 'narrator', text: 'The copies people saved still exist. But the room has changed, and you changed it.', cue: { leo: { emo: 'guilty', anim: 'idle' }, sami: { emo: 'neutral' } } },
            ],
          },
          {
            id: 'quiet', label: 'Say nothing and let it die down by itself', tone: 'avoid',
            summary: 'went quiet and waited for it to pass',
            effects: { host: 2, well: -3 },
            result: [
              { who: 'narrator', text: 'You put the phone away. Without you, the chat finds new jokes about the same photo.', cue: { leo: { emo: 'anxious', anim: 'idle' } } },
              { who: 'inner', text: 'It will be forgotten by Friday. By everyone except her.' },
            ],
          },
        ],
      },
    },
  },

  /* ------------------------------------------------------------------ 4 */
  {
    id: 'morning',
    stop: 'park',
    clock: 'Wednesday · 08:05',
    title: 'The next morning',
    fact: (s) => (mayaReported(s) ? 'Maya is at the bus stop by the park. The school now knows.' : 'Maya is at the bus stop by the park. She has let two buses go.'),
    sides: {
      maya: {
        intro: (s) => [
          { who: 'narrator', text: 'Wednesday. Maya has let two buses go. Ms Okafor is walking to work through the park.', cue: { maya: { anim: 'sitSad', emo: 'anxious' }, okafor: { anim: 'idle', emo: 'caring' }, leo: { anim: 'idle', emo: 'guilty' } } },
          leoRepaired(s)
            ? { who: 'chat', from: 'Leo', text: s.leo.post === 'refuse' ? 'I should have said something sooner. I’m sorry.' : 'I deleted it. I’m sorry. I mean it.' }
            : { who: 'inner', text: 'The post is still up. I checked at 2 a.m. and again at 6.' },
          { who: 'okafor', text: 'Morning, Maya. That’s the second bus you’ve waved off. Mind if I sit?', cue: { okafor: { anim: 'talk', emo: 'caring' } } },
          { who: 'inner', text: 'She would listen. She would also make it real.', cue: { maya: { emo: 'anxious' } } },
        ],
        prompt: 'She is waiting, without pushing. What do you do?',
        choices: (s) => [
          {
            id: 'counsellor', label: 'Tell Ms Okafor what happened', tone: 'care',
            summary: 'told the school counsellor',
            effects: { well: 16, support: 16 },
            result: [
              { who: 'maya', text: 'There’s a photo of me. It’s everywhere. I can’t walk in there.', cue: { maya: { emo: 'hurt', anim: 'sitSad' } } },
              { who: 'okafor', text: 'Thank you for telling me. You did nothing wrong. We’ll decide the next step together, and nothing happens without you.', cue: { okafor: { emo: 'caring', anim: 'sit', at: [9.65, 79.3] } } },
              { who: 'narrator', text: 'They take the third bus together.', cue: { maya: { emo: 'sad', anim: 'sit' } } },
            ],
          },
          {
            id: 'report', label: s.maya.post === 'evidence' ? 'Report it, with the screenshots you kept' : 'Report the post to the school and the platform', tone: 'care',
            summary: 'reported it to the school and the platform',
            effects: { host: s.maya.post === 'evidence' ? -18 : -12, support: 10, well: 6 },
            result: [
              s.maya.post === 'evidence'
                ? { who: 'narrator', text: 'Names, times, captions: the screenshots make it simple. Mr Barros has it by 08:30.', cue: { maya: { emo: 'thinking', anim: 'sitPhone' } } }
                : { who: 'narrator', text: 'Without screenshots it is slower, but the report goes in. Mr Barros has it by break.', cue: { maya: { emo: 'thinking', anim: 'sitPhone' } } },
              { who: 'okafor', text: 'That took courage. I’ll walk in with you.', cue: { okafor: { emo: 'caring', anim: 'talk' } } },
              { who: 'inner', text: 'Reporting isn’t snitching. It is the only button I have.', cue: { maya: { emo: 'neutral' } } },
            ],
          },
          {
            id: 'home', label: '“I’m fine, miss.” Then walk back home', tone: 'avoid',
            summary: 'said you were fine and went home',
            effects: { well: -14 },
            result: [
              { who: 'maya', text: 'I’m fine, miss. Just tired.', cue: { maya: { emo: 'neutral', anim: 'idle' } } },
              { who: 'okafor', text: 'All right. My door is by the library. Any day, any reason.', cue: { okafor: { emo: 'caring' } } },
              { who: 'narrator', text: 'Maya walks home. One day off becomes easier to repeat than to explain.', cue: { maya: { emo: 'sad', anim: 'sad' } } },
            ],
          },
        ],
      },
      leo: {
        intro: (s) => [
          { who: 'narrator', text: 'Wednesday. You cut through the park. Maya is at the bus stop, alone, not getting on the bus.', cue: { maya: { anim: 'sitSad', emo: 'sad' }, leo: { anim: 'idle', emo: 'anxious' }, okafor: { anim: 'idle', emo: 'neutral' } } },
          mayaReported(s)
            ? { who: 'chat', from: 'Mr Barros', text: 'Leo, my room at 08:30 please. Bring your phone.' }
            : { who: 'inner', text: 'Nobody has said anything to me. I could just keep walking.' },
          { who: 'inner', text: 'Yesterday she was a photo. Today she is a person twenty metres away.', cue: { leo: { emo: 'guilty' } } },
        ],
        prompt: 'She has not seen you yet. What do you do?',
        choices: (s) => [
          {
            id: 'apologise', label: 'Go over and apologise, properly, in person', tone: 'care',
            summary: 'apologised to Maya face to face',
            effects: { well: 12, aware: 14, host: -8 },
            result: [
              { who: 'leo', text: s.leo.post === 'refuse' ? 'I didn’t post it. But I laughed, and I let it run. I’m sorry.' : 'I posted it. It wasn’t a joke, it was you. I’m sorry. I’ll tell them to delete their copies.', cue: { leo: { emo: 'guilty', anim: 'talk', at: [7.9, 76.9] } } },
              { who: 'maya', text: 'It doesn’t fix it. …But thank you for saying it to my face.', cue: { maya: { emo: 'sad', anim: 'sit' } } },
              { who: 'narrator', text: 'An apology does not undo harm. It is where repair starts.', cue: { leo: { emo: 'neutral' } } },
            ],
          },
          {
            id: 'avoid', label: 'Take the other path so she doesn’t see you', tone: 'avoid',
            summary: 'took the other path to avoid her',
            effects: { well: -4, aware: -2 },
            result: [
              { who: 'narrator', text: 'You go round by the pond. It adds four minutes.', cue: { leo: { emo: 'anxious', anim: 'idle' } } },
              { who: 'inner', text: 'I’ll have to take the long way for a lot of mornings.' },
            ],
          },
          {
            id: 'blame', label: mayaReported(s) ? 'Text Theo: “She snitched. Unbelievable.”' : 'Text Theo: “Everyone laughed. Why is it on me?”', tone: 'harm',
            summary: 'blamed everyone else',
            effects: { host: 6, well: -8, aware: -10 },
            result: [
              { who: 'chat', from: 'Leo', text: mayaReported(s) ? 'She snitched. Unbelievable.' : 'Everyone laughed. Why is it on me?' },
              { who: 'chat', from: 'Theo', text: 'fr. she can’t take a joke' },
              { who: 'narrator', text: 'It feels better for a minute. Thirty-one people replied; each of them is telling themselves the same thing.', cue: { leo: { emo: 'angry', anim: 'phone' } } },
            ],
          },
        ],
      },
    },
  },
]

export const BEAT_IDS = BEATS.map((b) => b.id) as BeatId[]
export const beatById = (id: BeatId) => BEATS.find((b) => b.id === id)!
export const beatAtStop = (stop: string) => BEATS.find((b) => b.stop === stop)
