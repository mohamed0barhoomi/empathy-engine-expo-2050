import type { CharId } from './types.ts'

/** How a character is drawn. Read by the world layer; kept as plain data. */
export interface Look {
  height: number
  skin: string
  hair: string
  hairStyle: 'short' | 'long' | 'bun' | 'curly' | 'ponytail' | 'crop' | 'bald'
  top: string
  bottom: string
  shoes: string
  iris: string
  skirt?: boolean
  glasses?: boolean
  backpack?: string
  lanyard?: boolean
  beard?: boolean
}

export interface Person {
  id: CharId
  name: string
  age: string
  role: string
  /** One sentence on who they are. */
  bio: string
  /** How they relate to the others. */
  ties: string
  /** What the Engine lets an observer overhear. */
  thought: string
  look: Look
}

export const PEOPLE: Record<CharId, Person> = {
  maya: {
    id: 'maya',
    name: 'Maya',
    age: '15',
    role: 'The one it happens to',
    bio: 'Quiet, funny once she trusts you, and the best model-maker in Year 10.',
    ties: 'Friends with Sami since primary school. Sits two rows from Leo.',
    thought: 'If I get to the art room before the bell, nobody will see the model until it is finished.',
    look: {
      height: 1.58, skin: '#c98d66', hair: '#2b1a14', hairStyle: 'ponytail', top: '#d9634a',
      bottom: '#2f3a55', shoes: '#f1e8da', iris: '#4a2e1c', backpack: '#e9b44c',
    },
  },
  leo: {
    id: 'leo',
    name: 'Leo',
    age: '15',
    role: 'The one who sends it',
    bio: 'The class joker. Being funny is how he makes sure he is never the one laughed at.',
    ties: 'Theo’s best friend. Likes Sami. Has never really spoken to Maya.',
    thought: 'If they are laughing with me, they are not laughing at me.',
    look: {
      height: 1.7, skin: '#e9b995', hair: '#5a3a22', hairStyle: 'short', top: '#3f6f7a',
      bottom: '#3a3530', shoes: '#22201e', iris: '#3d5a3a', backpack: '#2c2a28',
    },
  },
  sami: {
    id: 'sami',
    name: 'Sami',
    age: '15',
    role: 'The friend',
    bio: 'Loyal, easy-going, friends with almost everyone, which is exactly his problem today.',
    ties: 'Maya’s oldest friend. Plays football with Leo and Theo.',
    thought: 'I don’t want to pick a side. I think not picking is also a side.',
    look: {
      height: 1.68, skin: '#8a5a3c', hair: '#15100d', hairStyle: 'curly', top: '#e6c84f',
      bottom: '#4a5568', shoes: '#f1e8da', iris: '#2a1a10', backpack: '#7a3b2e',
    },
  },
  ines: {
    id: 'ines',
    name: 'Inès',
    age: '14',
    role: 'The bystander',
    bio: 'Sees everything, says little. Last year the jokes were about her.',
    ties: 'In the same class chat. Not close to anyone involved.',
    thought: 'If I say something, it will be me again.',
    look: {
      height: 1.55, skin: '#f0c9a8', hair: '#8a3b22', hairStyle: 'long', top: '#7d9a78',
      bottom: '#5b4a3f', shoes: '#3a2f2a', iris: '#5a7a4a', glasses: true, skirt: true, backpack: '#5d6d8a',
    },
  },
  theo: {
    id: 'theo',
    name: 'Theo',
    age: '15',
    role: 'The one who films',
    bio: 'Always has his phone out. Thinks nothing online is serious.',
    ties: 'Leo’s best friend and loudest audience.',
    thought: 'It’s content. Nobody remembers this stuff next week.',
    look: {
      height: 1.74, skin: '#d9a47c', hair: '#c9a45a', hairStyle: 'crop', top: '#8c4a5a',
      bottom: '#2c3440', shoes: '#f1e8da', iris: '#4a6a8a', backpack: '#3a3a3a',
    },
  },
  barros: {
    id: 'barros',
    name: 'Mr Barros',
    age: 'Adult',
    role: 'Form tutor',
    bio: 'Teaches design. Fair, busy, and not in any of the group chats.',
    ties: 'Tutor of Maya and Leo’s class.',
    thought: 'Thirty students. I see what happens in my room. I do not see their phones.',
    look: {
      height: 1.8, skin: '#b9825c', hair: '#3a3530', hairStyle: 'crop', top: '#e8dcc6',
      bottom: '#4b4038', shoes: '#2a2422', iris: '#3a2a1c', glasses: true, lanyard: true, beard: true,
    },
  },
  okafor: {
    id: 'okafor',
    name: 'Ms Okafor',
    age: 'Adult',
    role: 'School counsellor',
    bio: 'Walks to school through the park every morning. Good at waiting for people to speak.',
    ties: 'Knows most students by name. Her door is next to the library.',
    thought: 'They rarely come to my door. So I try to be where they already are.',
    look: {
      height: 1.7, skin: '#6e452d', hair: '#1a1412', hairStyle: 'bun', top: '#b56a8a',
      bottom: '#33384a', shoes: '#2a2422', iris: '#2a1a10', lanyard: true,
    },
  },
}

export const CHAR_IDS = Object.keys(PEOPLE) as CharId[]
