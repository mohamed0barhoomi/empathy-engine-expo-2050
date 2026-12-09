/**
 * Every number shown in the exhibition, with the source it comes from.
 * Checked against the original publications in December 2026.
 * The cyberbullying figures were read from the sources; the two virtual-reality
 * studies were checked from their published abstracts and summaries.
 */

export interface Source {
  id: string
  short: string
  full: string
  url: string
}

export const SOURCES: Record<string, Source> = {
  who: {
    id: 'who',
    short: 'WHO/Europe, HBSC study, 2024',
    full: 'WHO Regional Office for Europe (2024). “One in six school-aged children experiences cyberbullying.” Health Behaviour in School-aged Children (HBSC) study, 2021/22 survey: about 279,000 young people aged 11, 13 and 15 in 44 countries and regions.',
    url: 'https://www.who.int/europe/news/item/27-03-2024-one-in-six-school-aged-children-experiences-cyberbullying--finds-new-who-europe-study',
  },
  unicef: {
    id: 'unicef',
    short: 'UNICEF U-Report poll, 2019',
    full: 'UNICEF (2019). “UNICEF poll: More than a third of young people in 30 countries report being a victim of online bullying.” U-Report poll of more than 170,000 people aged 13 to 24.',
    url: 'https://www.unicef.org/press-releases/unicef-poll-more-third-young-people-30-countries-report-being-victim-online-bullying',
  },
  pew: {
    id: 'pew',
    short: 'Pew Research Center, 2022',
    full: 'Pew Research Center (2022). “Teens and Cyberbullying 2022.” Survey of 1,316 U.S. teens aged 13 to 17.',
    url: 'https://www.pewresearch.org/internet/2022/12/15/teens-and-cyberbullying-2022/',
  },
  jmir: {
    id: 'jmir',
    short: 'John et al., J Med Internet Res, 2018',
    full: 'John A. et al. (2018). “Self-Harm, Suicidal Behaviours, and Cyberbullying in Children and Young People: Systematic Review.” Journal of Medical Internet Research 20(4): e129.',
    url: 'https://www.jmir.org/2018/4/e129',
  },
  herrera: {
    id: 'herrera',
    short: 'Herrera et al., PLoS ONE, 2018',
    full: 'Herrera F., Bailenson J., Weisz E., Ogle E., Zaki J. (2018). “Building long-term empathy: A large-scale comparison of traditional and virtual reality perspective-taking.” PLoS ONE 13(10): e0204494.',
    url: 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0204494',
  },
  martingano: {
    id: 'martingano',
    short: 'Martingano, Hererra & Konrath, 2021',
    full: 'Martingano A. J., Hererra F., Konrath S. (2021). “Virtual Reality Improves Emotional but Not Cognitive Empathy: A Meta-Analysis.” Technology, Mind, and Behavior 2(1). 43 studies, 5,644 participants.',
    url: 'https://doi.org/10.1037/tmb0000034',
  },
  katsaros: {
    id: 'katsaros',
    short: 'Katsaros, Yang & Fratamico, ICWSM 2022',
    full: 'Katsaros M., Yang K., Fratamico L. (2022). “Reconsidering Tweets: Intervening during Tweet Creation Decreases Offensive Content.” Proceedings of the International AAAI Conference on Web and Social Media, 16, 477-487.',
    url: 'https://ojs.aaai.org/index.php/ICWSM/article/view/19308',
  },
}

/** Evidence that the core idea - a pause before sending - has a measurable effect. */
export const PAUSE_EVIDENCE = {
  figures: [
    { value: '22%', label: 'revised the post' },
    { value: '9%', label: 'cancelled it' },
    { value: '6%', label: 'fewer offensive posts overall' },
  ],
  text: 'In a randomised experiment on Twitter, people who were shown a simple “reconsider” prompt before posting changed what they did.',
  source: SOURCES.katsaros,
}

export interface Stat {
  id: string
  figure: string
  /** How many of the 30 figures light up in the 3D classroom. */
  of30: number
  claim: string
  detail: string
  caveat: string
  source: Source
}

export const STATS: Stat[] = [
  {
    id: 'one-in-six',
    figure: '1 in 6',
    of30: 5,
    claim: 'school-aged children say they have been cyberbullied.',
    detail: 'Across 44 countries, and rising: from 12% to 15% of boys and from 13% to 16% of girls since 2018.',
    caveat: 'In a class of 30, that is five people.',
    source: SOURCES.who,
  },
  {
    id: 'one-in-three',
    figure: '1 in 3',
    of30: 10,
    claim: 'young people in a 30-country poll said they had been a victim of online bullying.',
    detail: 'One in five said they had skipped school because of cyberbullying and violence.',
    caveat: 'An open online poll: it describes the 170,000 who answered, not every young person.',
    source: SOURCES.unicef,
  },
  {
    id: 'nearly-half',
    figure: '46%',
    of30: 14,
    claim: 'of U.S. teens have experienced at least one kind of cyberbullying.',
    detail: 'The most common kind is the simplest: being called an offensive name (32%).',
    caveat: 'One country, six behaviours counted, from name-calling to threats.',
    source: SOURCES.pew,
  },
  {
    id: 'one-in-eight',
    figure: '1 in 8',
    of30: 4,
    claim: 'adolescents say they have cyberbullied someone else.',
    detail: 'The senders are in the room too. They are who the Empathy Engine is built for.',
    caveat: 'Self-reported, so the real number is probably higher.',
    source: SOURCES.who,
  },
]

export const CONSEQUENCES = [
  {
    text: '1 in 5 young people in the UNICEF poll skipped school because of cyberbullying and violence.',
    source: SOURCES.unicef,
  },
  {
    text: 'A systematic review found that young people who are cyberbullied have roughly twice the odds of self-harm (odds ratio 2.35).',
    source: SOURCES.jmir,
  },
]

/** Our own reasoning, shown as such - not statistics. */
export const GAPS = [
  { title: 'Reporting', text: 'works after the message has landed.' },
  { title: 'Word filters', text: 'catch spellings, not meaning.' },
  { title: 'Blocking', text: 'protects one person and teaches the sender nothing.' },
]

/** What research says about stepping into someone else's place in a virtual world: one result for, one against. */
export const PERSPECTIVE_EVIDENCE = [
  {
    kind: 'for' as const,
    text: 'In two experiments, people who lived another person’s situation in virtual reality kept more positive attitudes for longer, and more of them signed a petition to help, than people who only imagined it. (The topic was homelessness, not bullying.)',
    source: SOURCES.herrera,
  },
  {
    kind: 'against' as const,
    text: 'A review of 43 studies found that virtual reality raises the feeling of empathy but not the skill of understanding another person’s point of view, and that it did no better than cheaper methods such as reading.',
    source: SOURCES.martingano,
  },
]
