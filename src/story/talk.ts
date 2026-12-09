/**
 * Free conversations: what each character says when the visitor walks up to
 * them outside the four story moments. The same person answers differently
 * depending on who is asking, because Maya and Leo are not the same to them.
 */
import { PEOPLE } from './characters.ts'
import type { CharId, Line, Perspective, Side } from './types.ts'

export interface TalkOption {
  q: string
  a: Line[]
}
export interface Talk {
  open: Line[]
  options: TalkOption[]
}

const SIDES: Record<Side, Partial<Record<CharId, Talk>>> = {
  maya: {
    sami: {
      open: [{ who: 'sami', text: 'Hey. I saved you a seat. You okay?', cue: { sami: { emo: 'caring', anim: 'talk' } } }],
      options: [
        { q: 'Why are you still friends with Leo?', a: [
          { who: 'sami', text: 'Because he isn’t only that. But I should have told him to stop, in the chat, where everyone could see.', cue: { sami: { emo: 'guilty' } } },
          { who: 'inner', text: 'He is choosing me slowly. But he is choosing.' },
        ] },
        { q: 'What would you do if it was you?', a: [
          { who: 'sami', text: 'Honestly? Hide. Which is why I’m not letting you do it.', cue: { sami: { emo: 'happy' } } },
        ] },
      ],
    },
    ines: {
      open: [{ who: 'ines', text: 'Oh. Hi, Maya.', cue: { ines: { emo: 'anxious', anim: 'talk' } } }],
      options: [
        { q: 'You saw it, didn’t you?', a: [
          { who: 'ines', text: 'Everyone saw it. I didn’t react. I didn’t say anything either. I’m sorry.', cue: { ines: { emo: 'guilty' } } },
          { who: 'inner', text: 'Twenty-two people did nothing. From here, that looked like twenty-two people agreeing.' },
        ] },
        { q: 'Did this happen to you last year?', a: [
          { who: 'ines', text: 'A voice note. It lasted a month. One person messaged me privately to say it wasn’t okay. I still remember who.', cue: { ines: { emo: 'sad' } } },
        ] },
      ],
    },
    theo: {
      open: [{ who: 'theo', text: 'Here she is. No hard feelings, yeah?', cue: { theo: { emo: 'smug', anim: 'talk' } } }],
      options: [
        { q: 'Why did you take the photo?', a: [
          { who: 'theo', text: 'It was funny. I didn’t think. That’s kind of the point of a phone.', cue: { theo: { emo: 'neutral' } } },
          { who: 'inner', text: 'He isn’t cruel. He just never has to feel the other end of it.' },
        ] },
        { q: 'Walk away', a: [
          { who: 'narrator', text: 'You don’t owe him a conversation.', cue: { theo: { emo: 'neutral', anim: 'idle' } } },
        ] },
      ],
    },
    barros: {
      open: [{ who: 'barros', text: 'Maya. I heard about the model. Bring the pieces on Thursday, we’ll rebuild the tower.', cue: { barros: { emo: 'caring', anim: 'talk' } } }],
      options: [
        { q: 'Sir, do you see what happens in the class chat?', a: [
          { who: 'barros', text: 'No. I only know what someone shows me. If something is going on, I need one person to show me.', cue: { barros: { emo: 'thinking' } } },
        ] },
        { q: 'What happens if someone reports a post?', a: [
          { who: 'barros', text: 'We talk to the people involved, the post comes down, and you are told what was done. Nobody is expelled for one mistake. It is about stopping it.', cue: { barros: { emo: 'neutral' } } },
        ] },
      ],
    },
    okafor: {
      open: [{ who: 'okafor', text: 'Hello, Maya. Walk with me a minute?', cue: { okafor: { emo: 'caring', anim: 'talk' } } }],
      options: [
        { q: 'Is it normal that one photo hurts this much?', a: [
          { who: 'okafor', text: 'Yes. Online, it follows you home and it has an audience. Your reaction is in proportion to that, not to “one photo”.', cue: { okafor: { emo: 'caring' } } },
        ] },
        { q: 'If I tell you, do you have to tell everyone?', a: [
          { who: 'okafor', text: 'No. We decide the steps together. I only act without you if you are in danger.', cue: { okafor: { emo: 'neutral' } } },
        ] },
      ],
    },
    leo: {
      open: [{ who: 'narrator', text: 'Leo sees you coming and suddenly finds his shoes very interesting.', cue: { leo: { emo: 'anxious', anim: 'idle' } } }],
      options: [
        { q: 'Why me?', a: [
          { who: 'leo', text: 'It wasn’t about you. You were just… there. I know that’s worse.', cue: { leo: { emo: 'guilty', anim: 'talk' } } },
        ] },
        { q: 'Say nothing and keep walking', a: [
          { who: 'inner', text: 'Not today. I get to choose when.' },
        ] },
      ],
    },
  },
  leo: {
    sami: {
      open: [{ who: 'sami', text: 'Leo. We need to talk about Maya.', cue: { sami: { emo: 'angry', anim: 'talk' } } }],
      options: [
        { q: 'It’s a photo, not a crime.', a: [
          { who: 'sami', text: 'She didn’t eat lunch. She let two buses go this morning. Tell me again it’s a photo.', cue: { sami: { emo: 'angry' } } },
          { who: 'inner', text: 'I only ever see the chat. Sami sees her.' , cue: { leo: { emo: 'guilty' } } },
        ] },
        { q: 'What do I even say to her?', a: [
          { who: 'sami', text: 'Not “sorry if you were offended”. Say what you did, say it was wrong, and delete it. Then leave her alone until she’s ready.', cue: { sami: { emo: 'neutral' } } },
        ] },
      ],
    },
    ines: {
      open: [{ who: 'narrator', text: 'Inès takes half a step back when you come close.', cue: { ines: { emo: 'anxious', anim: 'idle' } } }],
      options: [
        { q: 'Why does everyone look at me like that?', a: [
          { who: 'ines', text: 'Because last year it was me, and you laughed then too. We’re all just hoping to not be next.', cue: { ines: { emo: 'sad', anim: 'talk' } } },
          { who: 'inner', text: 'I don’t even remember that. She remembers the date.', cue: { leo: { emo: 'guilty' } } },
        ] },
        { q: 'Would you have said something?', a: [
          { who: 'ines', text: 'I wanted to. If one person had gone first, I would have been second.', cue: { ines: { emo: 'thinking', anim: 'talk' } } },
        ] },
      ],
    },
    theo: {
      open: [{ who: 'theo', text: 'There he is. Forty reactions, man. You’re famous.', cue: { theo: { emo: 'laugh', anim: 'talk' } } }],
      options: [
        { q: 'Do you ever think about how she feels?', a: [
          { who: 'theo', text: 'Not really? If I think about it, it stops being funny.', cue: { theo: { emo: 'neutral' } } },
          { who: 'inner', text: 'That is the most honest thing he has ever said.' },
        ] },
        { q: 'Delete it from your phone. Now.', a: [
          { who: 'theo', text: '…Fine. But you’re no fun any more.', cue: { theo: { emo: 'angry' } } },
          { who: 'inner', text: 'Being “no fun” costs less than I thought.' , cue: { leo: { emo: 'neutral' } } },
        ] },
      ],
    },
    barros: {
      open: [{ who: 'barros', text: 'Leo. Good timing. How is the class getting on?', cue: { barros: { emo: 'neutral', anim: 'talk' } } }],
      options: [
        { q: 'Sir, what if someone posted something and regrets it?', a: [
          { who: 'barros', text: 'Then that someone takes it down, says so, and comes to tell me before I hear it from anyone else. That order matters.', cue: { barros: { emo: 'thinking' } } },
        ] },
        { q: '“All fine, sir.”', a: [
          { who: 'barros', text: 'Mm. My door is open if “fine” changes.', cue: { barros: { emo: 'neutral' } } },
          { who: 'inner', text: 'He knows something. Or I just feel like everyone does.', cue: { leo: { emo: 'anxious' } } },
        ] },
      ],
    },
    okafor: {
      open: [{ who: 'okafor', text: 'Good morning, Leo. You look like you slept badly.', cue: { okafor: { emo: 'caring', anim: 'talk' } } }],
      options: [
        { q: 'Am I a bully?', a: [
          { who: 'okafor', text: 'You are someone who did a bullying thing. What you do this week decides which of those becomes true.', cue: { okafor: { emo: 'caring' } } },
        ] },
        { q: 'Everyone laughed. Why is it my fault?', a: [
          { who: 'okafor', text: 'Responsibility isn’t a cake that gets smaller when you share it. Each of you holds a whole piece.', cue: { okafor: { emo: 'neutral' } } },
        ] },
      ],
    },
    maya: {
      open: [{ who: 'narrator', text: 'Maya sees you and pulls her bag closer.', cue: { maya: { emo: 'anxious' } } }],
      options: [
        { q: '“Hey. Can I say something?”', a: [
          { who: 'maya', text: 'You already said it. In front of twenty-four people.', cue: { maya: { emo: 'hurt', anim: 'talk' } } },
          { who: 'inner', text: 'I have nothing clever to answer. For once.', cue: { leo: { emo: 'guilty' } } },
        ] },
        { q: 'Leave her in peace', a: [
          { who: 'inner', text: 'Maybe the first kind thing is to not make her manage my guilt.' },
        ] },
      ],
    },
  },
}

/** An observer cannot speak to anyone, but the Engine lets them overhear. */
function observerTalk(id: CharId): Talk {
  const p = PEOPLE[id]
  return {
    open: [{ who: 'narrator', text: `${p.name}, ${p.age === 'Adult' ? p.role.toLowerCase() : p.age}. ${p.bio}` }],
    options: [
      { q: 'Listen to what they are thinking', a: [{ who: id, text: `(thinking) ${p.thought}`, cue: { [id]: { emo: 'thinking' } } }] },
      { q: 'How do they fit into the story?', a: [{ who: 'narrator', text: p.ties }] },
    ],
  }
}

export function talkFor(id: CharId, perspective: Perspective): Talk {
  if (perspective === 'observer') return observerTalk(id)
  if (id === perspective) {
    const p = PEOPLE[id]
    return {
      open: [{ who: 'narrator', text: `This is you: ${p.name}. ${p.bio}` }],
      options: [{ q: 'What am I thinking right now?', a: [{ who: 'inner', text: p.thought }] }],
    }
  }
  return SIDES[perspective][id] ?? observerTalk(id)
}
