import * as T from 'three';

export function makeAdventureLook(hero: { weapon: T.Group; bladeParts: readonly T.Object3D[]; torso?: T.Group }, scene: T.Scene, authored = false) {
  if (hero.torso && !authored) {
    const crimson = new T.MeshStandardMaterial({ color: 0xb93747, roughness: .82 });
    const scarf = new T.Mesh(new T.CylinderGeometry(.246, .23, .14, 8), crimson);
    scarf.position.set(0, .64, .025);
    scarf.scale.z = .82;
    hero.torso.add(scarf);
    const tail = new T.Mesh(new T.BoxGeometry(.12, .32, .035), crimson);
    tail.position.set(-.14, .48, -.2);
    tail.rotation.z = -.48;
    hero.torso.add(tail);
  }

  const reward = new T.Group();
  const restWeapon = hero.weapon.rotation.clone();
  const jade = new T.MeshStandardMaterial({ color: 0x86f3ea, roughness: .34, emissive: 0x155451 });
  const gold = new T.MeshStandardMaterial({ color: 0xffb848, roughness: .52 });
  const blade = new T.Mesh(new T.BoxGeometry(.152, .69, .064), jade);
  blade.position.y = -.52;
  const point = new T.Mesh(new T.ConeGeometry(.097, .24, 4), jade);
  point.position.y = -.947;
  point.rotation.x = Math.PI;
  const guard = new T.Mesh(new T.BoxGeometry(.31, .07, .12), gold);
  guard.position.y = -.15;
  reward.add(blade, point, guard);
  if (authored) reward.scale.setScalar(.86);
  hero.weapon.add(reward);

  const crystal = new T.Mesh(new T.OctahedronGeometry(.18), new T.MeshBasicMaterial({ color: 0x7ef8ee }));
  const pulse = new T.Mesh(new T.RingGeometry(.42, .49, 28), new T.MeshBasicMaterial({
    color: 0xffd77b, transparent: true, depthWrite: false, side: T.DoubleSide,
  }));
  pulse.rotation.x = -Math.PI / 2;
  crystal.visible = pulse.visible = false;
  scene.add(crystal, pulse);
  return {
    crystal, pulse,
    equip(unlocked: boolean, showReward = false) {
      // The win pose raises the reward inside Cinematic C. Restore the
      // original weapon pose before movement resumes.
      if (!authored) {
        if (showReward) hero.weapon.rotation.set(Math.PI * .9, 0, .40);
        else hero.weapon.rotation.copy(restWeapon);
      }
      reward.visible = unlocked;
      for (const part of hero.bladeParts) part.visible = !unlocked;
    },
  };
}
