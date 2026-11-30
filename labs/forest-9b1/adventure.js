const SAVE_KEY = 'three-realms:9c5:adventure:v1';
const FEATS = {sprout: 30, guardian: 70, creek: 25};
export const CREEK_FIND = {x: 479, y: 185};

export function decodeAdventure(raw) {
  try {
    const save = JSON.parse(raw);
    if (save?.version === 1 && Array.isArray(save.feats)) {
      return Object.keys(FEATS).filter(feat => save.feats.includes(feat));
    }
  } catch {
    // A malformed local save can be replaced by a fresh profile.
  }
  return [];
}

export function adventureStatus(feats) {
  const guardian = feats.includes('guardian');
  const creek = guardian && feats.includes('creek');
  const xp = (feats.includes('sprout') || guardian ? FEATS.sprout : 0) +
    (guardian ? FEATS.guardian : 0) + (creek ? FEATS.creek : 0);
  return {xp, level: xp >= 100 ? 2 : 1, guardian, creek};
}

export function openAdventure(storage) {
  let feats = [];
  let persistent = true;

  function refresh() {
    try {
      feats = [...new Set([...feats, ...decodeAdventure(storage().getItem(SAVE_KEY))])];
    } catch {
      persistent = false;
    }
  }
  return {
    status() {
      refresh();
      return {...adventureStatus(feats), persistent};
    },
    award(feat) {
      refresh();
      if (!Object.hasOwn(FEATS, feat) || feats.includes(feat) ||
          (feat === 'creek' && !feats.includes('guardian'))) return false;
      feats.push(feat);
      try {
        storage().setItem(SAVE_KEY, JSON.stringify({version: 1, feats}));
        persistent = true;
      } catch {
        persistent = false;
      }
      return true;
    },
  };
}
