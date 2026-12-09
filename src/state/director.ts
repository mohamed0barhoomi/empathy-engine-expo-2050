/**
 * The link between the story and the 3D world.
 * The dialogue engine calls these; the world replaces them with real
 * implementations when it starts. Until then (and in tests, or if WebGL is
 * missing) they do nothing, so the story still runs.
 */
import type { CharId, Cue } from '../story/types.ts'

export const director = {
  /** Change faces and body language. */
  cue: (_cue: Cue) => {},
  /** Who is talking right now (drives mouth and gestures). */
  speak: (_id: CharId | null) => {},
  /** Frame these characters in a close shot, or null to return to the drone. */
  focus: (_ids: CharId[] | null) => {},
  /** Fly to a stop. */
  goStop: (_index: number, _instant?: boolean) => {},
  /** Move by a fraction of the route (wheel, keys, touch). */
  nudge: (_amount: number) => {},
  /** Put everyone back where the current stop and story say they are. */
  restage: (_instant?: boolean) => {},
}

/** The same idea for the free city: the conversation engine asks, the world does. */
export const cityDirector = {
  /** Enter or leave the living city. */
  enter: (_on: boolean) => {},
  /** Take control of an inhabitant, or null to return to the flying camera. */
  become: (_id: string | null) => {},
  /** Show a feeling (and optionally a gesture) on someone. 'me' is the visitor's character. */
  express: (_id: string, _emotion: string, _gesture?: string) => {},
  /** Who is speaking right now. */
  speak: (_id: string | null) => {},
  /** Freeze these inhabitants facing the visitor for a conversation; null releases them. */
  engage: (_ids: string[] | null) => {},
  /** Ask the nearest person who is not in the conversation to walk over. Returns their id. */
  summon: (_exclude: string[], _prefer?: string): string | null => null,
  /** Names of people within earshot, nearest first. */
  nearby: (_exclude: string[]): string[] => [],
  /** Where the visitor's character is standing. */
  where: (): string => 'the town',
  /** Fly the free camera to look at someone. */
  lookAt: (_id: string) => {},
  /** What someone is doing right now, in words, for the AI. */
  doing: (_id: string): string => 'in town',
  /** How far apart two people are, in metres. */
  apart: (_a: string, _b: string): number => 0,
  /**
   * Someone nearby who cares about `victim` and has watched enough: they start
   * walking over on their own. Returns their id, or null if nobody does.
   */
  ally: (_victim: string, _exclude: string[], _turns: number): string | null => null,
  /** Walk the visitor's character over to these people and open the conversation. */
  goTalk: (_ids: string[], _kind: 'approach' | 'asked' | 'witness') => {},
  /** The visitor answered an invitation with no. */
  decline: () => {},
}
