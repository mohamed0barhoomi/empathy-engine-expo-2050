/**
 * Where everyone stands at each stop, and the light at that time of day.
 * Plain data: change a number here to move a person or the sun.
 */
import type { Anim, CharId, Emotion, Side, StopId } from '../story/types.ts'

export interface Spot {
  at: [number, number]
  /** An angle in radians, a point to face, or another character to face. */
  face: number | [number, number] | CharId
  anim: Anim
  emo?: Emotion
}

export interface Stage {
  base: Record<CharId, Spot>
  /** Differences when the visitor plays one side. */
  side?: Partial<Record<Side, Partial<Record<CharId, Spot>>>>
}

const W = -Math.PI / 2 // facing west
const E = Math.PI / 2 // facing east

const morning: Stage = {
  base: {
    maya: { at: [5.5, -76], face: [4, -98], anim: 'carry', emo: 'happy' },
    sami: { at: [5.3, -79.4], face: 'maya', anim: 'wave', emo: 'happy' },
    leo: { at: [-5.5, -71], face: 'theo', anim: 'idle', emo: 'happy' },
    theo: { at: [-5.1, -69.5], face: 'leo', anim: 'phone', emo: 'smug' },
    ines: { at: [-5.5, -86], face: [-5.5, -60], anim: 'phone' },
    barros: { at: [9.4, 10.8], face: [0, 9], anim: 'crossed' },
    okafor: { at: [16, 84], face: [9, 78], anim: 'idle' },
  },
}

export const STAGES: Partial<Record<StopId, Stage>> = {
  arrival: morning,
  street: morning,
  gate: {
    base: {
      maya: { at: [12.6, 7], face: [-5, 4], anim: 'carry', emo: 'happy' },
      sami: { at: [11.6, 8.7], face: 'maya', anim: 'talk', emo: 'happy' },
      leo: { at: [15.8, 11.7], face: 'theo', anim: 'laugh', emo: 'laugh' },
      theo: { at: [17, 10.9], face: 'leo', anim: 'phone', emo: 'smug' },
      ines: { at: [13.8, 4.3], face: [-5, 4], anim: 'phone' },
      barros: { at: [12.4, 11.8], face: [-5, 7], anim: 'wave', emo: 'happy' },
      okafor: { at: [20, 5.6], face: [8, 8], anim: 'idle', emo: 'caring' },
    },
  },
  steps: {
    base: {
      maya: { at: [37.2, 14], face: [27, 9], anim: 'kneel', emo: 'hurt' },
      sami: { at: [37.9, 15.8], face: 'maya', anim: 'kneel', emo: 'caring' },
      theo: { at: [34.2, 16.6], face: 'maya', anim: 'phone', emo: 'smug' },
      leo: { at: [35.3, 18], face: 'maya', anim: 'laugh', emo: 'laugh' },
      ines: { at: [37.4, 9.9], face: 'maya', anim: 'idle', emo: 'anxious' },
      barros: { at: [9.5, 10.9], face: [0, 9], anim: 'crossed' },
      okafor: { at: [39.4, 3.2], face: [30, -6], anim: 'idle' },
    },
  },
  yard: {
    base: {
      maya: { at: [33, 29], face: W, anim: 'sitPhone' },
      leo: { at: [25.5, 33], face: 'theo', anim: 'phone', emo: 'smug' },
      theo: { at: [26.7, 33.7], face: 'leo', anim: 'talk', emo: 'smug' },
      sami: { at: [19, 28.6], face: [20, 23], anim: 'idle', emo: 'happy' },
      ines: { at: [33, 35], face: W, anim: 'sitPhone' },
      barros: { at: [13.5, 15], face: [22, 28], anim: 'crossed' },
      okafor: { at: [39.4, 3.2], face: [30, -6], anim: 'idle' },
    },
  },
  square: {
    base: {
      maya: { at: [-27.5, 85.5], face: E, anim: 'sitSad', emo: 'sad' },
      sami: { at: [-27.5, 86.7], face: E, anim: 'sit', emo: 'caring' },
      leo: { at: [-32.6, 79.3], face: 'theo', anim: 'phone' },
      theo: { at: [-31.3, 80.1], face: 'leo', anim: 'laugh', emo: 'laugh' },
      ines: { at: [-24.4, 91], face: 'maya', anim: 'phone', emo: 'anxious' },
      barros: { at: [9.5, 10.9], face: [0, 9], anim: 'crossed' },
      okafor: { at: [-20.5, 74.4], face: [-34, 86], anim: 'idle' },
    },
    side: { leo: { sami: { at: [-33.2, 80.9], face: 'leo', anim: 'talk', emo: 'angry' } } },
  },
  park: {
    base: {
      maya: { at: [9.65, 77.6], face: W, anim: 'sitSad', emo: 'anxious' },
      okafor: { at: [8.5, 79.9], face: 'maya', anim: 'idle', emo: 'caring' },
      leo: { at: [5.6, 69.2], face: 'maya', anim: 'idle', emo: 'guilty' },
      sami: { at: [11.6, 7.4], face: [0, 8], anim: 'idle' },
      theo: { at: [15.4, 10.6], face: [8, 8], anim: 'phone' },
      ines: { at: [13.8, 4.3], face: [-5, 4], anim: 'phone' },
      barros: { at: [9.5, 10.9], face: [0, 9], anim: 'crossed' },
    },
  },
}

/** One moment of daylight. Colours are hex strings; angles are degrees. */
export interface Light {
  /** Compass direction the sunlight comes from (0 = north, 90 = east). */
  az: number
  /** Height of the sun above the horizon. */
  el: number
  sun: string
  sunI: number
  top: string
  horizon: string
  hemiSky: string
  hemiGround: string
  hemiI: number
  fogNear: number
  fogFar: number
  /** 0 by day, 1 when windows and lamps are lit. */
  dusk: number
}

const day: Light = { az: 250, el: 42, sun: '#fff1dc', sunI: 3.1, top: '#4f8fd4', horizon: '#d9e7f1', hemiSky: '#d5e4f6', hemiGround: '#a8997d', hemiI: 0.95, fogNear: 180, fogFar: 760, dusk: 0 }

export const LIGHTS: Record<StopId, Light> = {
  arrival: { az: 78, el: 26, sun: '#ffdcb4', sunI: 3.1, top: '#6b9dd6', horizon: '#f8dcb4', hemiSky: '#d6e4f5', hemiGround: '#c2ad88', hemiI: 1.2, fogNear: 200, fogFar: 820, dusk: 0.12 },
  street: { az: 72, el: 23, sun: '#ffd9ae', sunI: 3, top: '#659bd6', horizon: '#f5dfc0', hemiSky: '#d2e2f5', hemiGround: '#b5a07e', hemiI: 0.9, fogNear: 170, fogFar: 720, dusk: 0 },
  gate: { az: 232, el: 31, sun: '#ffe6c2', sunI: 3.1, top: '#5a95d6', horizon: '#e9e3d2', hemiSky: '#d5e4f6', hemiGround: '#ad9c7f', hemiI: 0.95, fogNear: 180, fogFar: 760, dusk: 0 },
  steps: day,
  yard: { ...day, az: 262, el: 56, sun: '#fff6e8', sunI: 3.3, top: '#4688d6' },
  square: { az: 168, el: 27, sun: '#ffd6a6', sunI: 3.1, top: '#6c9bd2', horizon: '#f3e0c8', hemiSky: '#e4e2de', hemiGround: '#b3a184', hemiI: 1.05, fogNear: 160, fogFar: 680, dusk: 0.15 },
  park: { az: 202, el: 24, sun: '#ffe9cc', sunI: 2.5, top: '#86acd2', horizon: '#ebe6da', hemiSky: '#dfe7ee', hemiGround: '#a9a087', hemiI: 1.05, fogNear: 55, fogFar: 380, dusk: 0 },
  pavilion: { az: 210, el: 30, sun: '#ffe2b8', sunI: 2.8, top: '#74a2d4', horizon: '#f1e3cc', hemiSky: '#dbe5f0', hemiGround: '#ad9f82', hemiI: 1, fogNear: 110, fogFar: 560, dusk: 0 },
  reflection: { az: 262, el: 7, sun: '#ff9a5a', sunI: 1.7, top: '#26335e', horizon: '#f0895c', hemiSky: '#8590bc', hemiGround: '#6a5a52', hemiI: 0.95, fogNear: 220, fogFar: 900, dusk: 1 },
}
