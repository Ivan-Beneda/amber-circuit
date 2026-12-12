import { replay } from './race.ts';
export function handle(data: unknown) {
  if (
    !data ||
    typeof data !== 'object' ||
    !('track' in data) ||
    !('inputs' in data) ||
    Object.keys(data).length !== 2 ||
    typeof data.track !== 'number' ||
    typeof data.inputs !== 'string'
  )
    throw Error('invalid fields');
  const { tick, splits, bumps } = replay(data.track, data.inputs);
  return { tick, splits, bumps };
}
