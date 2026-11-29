import type Phaser from 'phaser';
import type { HudState } from '../src/forest-v3/domain/contracts';
import { tuning } from '../src/forest-v3/domain/tuning';
import { ultimate } from '../src/forest-v3/domain/combatV2';

function add<T extends keyof HTMLElementTagNameMap>(parent: Element, tag: T, className: string) {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

function indicator(parent: HTMLElement, title: string, maximum: number, theme: string) {
  const line = add(parent, 'div', 'cin-meter ' + theme);
  add(line, 'span', 'cin-meter-label').textContent = title;
  const track = add(line, 'div', 'cin-meter-track');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', title);
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', String(maximum));
  const fill = add(track, 'span', 'cin-meter-fill');
  const count = add(line, 'span', 'cin-meter-count');
  return (value: number) => {
    if (count.textContent === String(value)) return;
    count.textContent = String(value);
    track.setAttribute('aria-valuenow', String(value));
    fill.style.width = `${value / maximum * 100}%`;
  };
}

export function installCinematicHud(scene: Phaser.Scene) {
  const panel = document.querySelector<HTMLElement>('#alpha-hud')!;
  const vitals = add(panel, 'div', 'cin-vitals');
  const portraitSlot = add(vitals, 'span', 'cin-portrait');
  const portrait = add(portraitSlot, 'img', '');
  portrait.src = `${import.meta.env.BASE_URL}eiku-composition/south.webp`;
  portrait.alt = '影空';
  const bars = add(vitals, 'div', 'cin-bars');
  const health = indicator(bars, '體力', tuning.health, 'cin-health');
  const spirit = indicator(bars, '風力', tuning.spiritMax, 'cin-spirit');
  const encounter = add(bars, 'div', 'cin-encounter');
  const combo = add(encounter, 'span', 'cin-combo');
  const pips = add(encounter, 'span', 'cin-pips');
  pips.setAttribute('role', 'img');
  const sparks = Array.from({ length: ultimate.charge }, () => add(pips, 'i', 'cin-pip'));
  const counter = add(bars, 'span', 'cin-readiness');
  panel.prepend(vitals);

  const labels = [
    ['[data-action="interact"]', '◇', '互動'], ['[data-action="dodge"]', '↝', '閃避'],
    ['[data-action="attack"]', '✦', '揮劍'], ['#east-cast-button', '◈', '風之刃'],
  ];
  for (const [selector, glyph, name] of labels) {
    const button = document.querySelector<HTMLButtonElement>(selector)!;
    button.setAttribute('aria-label', name);
    button.textContent = '';
    const icon = add(button, 'span', 'cin-action-icon');
    icon.ariaHidden = 'true';
    icon.textContent = glyph;
    add(button, 'span', 'cin-action-label').textContent = name;
  }

  const render = (state: HudState) => {
    health(state.health);
    spirit(state.spirit);
    const active = state.phase === 'active';
    encounter.hidden = !active;
    counter.hidden = !active;
    const count = `連斬 ${state.comboStage ?? 0}／3`;
    const charge = state.ultimateCharge ?? 0;
    if (combo.textContent !== count) combo.textContent = count;
    const chargeLabel = state.ultimateSpent ? '奧義已用' : `奧義 ${charge}／${ultimate.charge}`;
    if (pips.getAttribute('aria-label') !== chargeLabel) {
      pips.setAttribute('aria-label', chargeLabel);
      pips.classList.toggle('spent', state.ultimateSpent ?? false);
      sparks.forEach((spark, i) => spark.classList.toggle('filled', i < charge));
    }
    const readiness = state.counterDeadline ? '可反擊' : state.dodgeReady ? '可閃避' : '閃避回復';
    if (counter.textContent !== readiness) counter.textContent = readiness;
  };
  const objective = document.querySelector('#forest-message')!;
  const interact = document.querySelector('[data-action="interact"]')!;
  const updatePrompt = () => interact.classList.toggle('prompted', objective.textContent?.includes('互動') ?? false);
  const observer = new MutationObserver(updatePrompt);
  observer.observe(objective, { childList: true, subtree: true, characterData: true });
  updatePrompt();
  scene.events.on('cinematic-hud', render);
  scene.events.emit('cinematic-hud-request');
  scene.events.once('shutdown', () => {
    observer.disconnect();
    scene.events.off('cinematic-hud', render);
    vitals.remove();
  });
}
