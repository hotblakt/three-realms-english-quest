import type { CombatEvent } from '../../src/forest-v3/domain/contracts';
import { soundsForEvent, type Sound } from '../../forest-v3-preview/audio.ts';

export function showcaseSounds(event: CombatEvent, swordStage: number): Sound[] {
  // A cancelled wind-up produces no whoosh. Only the simulation's release emits it.
  if (event.type === 'ActionStarted' && event.action === 'sword') return [];
  if (event.type === 'HitWindowOpened' && event.sourceId === 'player' &&
      event.shape.kind === 'sector' && swordStage > 0) {
    if (swordStage === 3) return ['follow', 'slash'];
    return [swordStage === 2 ? 'follow' : 'slash'];
  }
  // A closed guardian shell is an impact even when health did not change.
  if (event.type === 'HitResolved' && event.sourceId === 'player' && event.result === 'shell') {
    return ['impact'];
  }
  return soundsForEvent(event);
}
