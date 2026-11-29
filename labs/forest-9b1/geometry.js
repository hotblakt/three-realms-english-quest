import { add, scale, distance, sub, unit } from '../../src/forest-v3/domain/contracts.ts';
export const width = 560, height = 295;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const constrain = (p, r) => ({ x: clamp(p.x, 18+r, width-18-r), y: clamp(p.y, 40+r, height-18-r) });
const canTraverse = (_from, to, body) => distance(to, constrain(to, body.width/2)) < .01;
export function geometry(points) {
  return {
    anchor: id => points[id] && { id, regionId:'arena', point:points[id] },
    onCamera: () => true,
    walkable: (p, actor) => distance(p, constrain(p, actor.radius)) < .01,
    visible: () => true,
    move: (actor, point) => constrain(point, actor.radius),
    intersects(shape, origin, facing, target) {
      const p = sub(target.position, origin);
      const forward = p.x * facing.x + p.y * facing.y;
      const lateral = Math.abs(p.x * facing.y - p.y * facing.x);
      if (shape.kind === 'strip') return forward >= -target.radius && forward <= shape.range + target.radius &&
        lateral <= shape.halfWidth + target.radius;
      const length = distance(origin, target.position);
      if (length <= target.radius) return true;
      return length <= shape.range + target.radius &&
        Math.atan2(lateral, forward) <= shape.degrees * Math.PI / 360 + Math.asin(target.radius / length);
    },
    sweep(from, to, radius, targets) {
      const body = { width: radius * 2, height: radius * 2 };
      const delta = sub(to, from);
      const at = (fraction) => add(from, scale(delta, fraction));
      let terrain;
      if (!canTraverse(from, to, body)) {
        let low = 0, high = 1;
        for (let i = 0; i < 16; i++) {
          const middle = (low + high) / 2;
          if (canTraverse(from, at(middle), body)) low = middle;
          else high = middle;
        }
        terrain = high;
      }
      let result = terrain === undefined ? undefined : { fraction: terrain, targetId: undefined };
      const length = distance(from, to);
      const direction = unit(delta);
      for (const target of targets) {
        const offset = sub(target.position, from);
        const along = offset.x * direction.x + offset.y * direction.y;
        const combined = target.radius + radius;
        const cross = offset.x * direction.y - offset.y * direction.x;
        const square = combined ** 2 - cross ** 2;
        if (square < 0) continue;
        const hit = Math.max(0, along - Math.sqrt(square));
        const fraction = length ? hit / length : 0;
        if (along + Math.sqrt(square) < 0 || hit > length || (!length && distance(from, target.position) > combined)) continue;
        if (!result || fraction < result.fraction - 1e-5) result = { fraction, targetId: target.id };
      }
      return result;
    },
  };
}

