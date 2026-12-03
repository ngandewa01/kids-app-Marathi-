import type { LearningItem } from '../../content/curriculumSchema';

/** Explore: the child taps items to look at them again and again. Done when every item was tapped once. */
export type ExploreState = { kind: 'explore'; itemIds: string[]; tapped: string[] };
export type ExploreEvent = { type: 'tap'; itemId: string };

export function createExplore(items: readonly LearningItem[]): ExploreState {
  return { kind: 'explore', itemIds: items.map((item) => item.id), tapped: [] };
}

export function reduceExplore(state: ExploreState, event: { type: string; itemId?: string }): ExploreState {
  if (event.type !== 'tap' || !event.itemId) return state;
  if (!state.itemIds.includes(event.itemId) || state.tapped.includes(event.itemId)) return state;
  return { ...state, tapped: [...state.tapped, event.itemId] };
}

export const isExploreDone = (state: ExploreState) => state.itemIds.every((id) => state.tapped.includes(id));
