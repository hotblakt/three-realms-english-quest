import type Phaser from 'phaser';
import { launchForest } from '../forest-batch-b-preview/boot';
import { loadLandmarks } from '../forest-batch-c-preview/loadLandmarks';
import { alphaScene } from '../forest-v3-preview/scene';
import { benchmarkSettings, cinematicAudioKey, cinematicDatabase, selectBenchmarkComposition } from './settings';
import { installCinematicLight } from './light';
import { installCinematicHud } from './hud';
import '../forest-v3-preview/alpha.css';
import './cinematic.css';

const settings = benchmarkSettings(location.search);
document.body.classList.add('cinematic-forest');
if (settings.lighting) document.body.classList.add('cinematic-light');

launchForest(loadLandmarks, undefined, base => {
  const AlphaScene = alphaScene(base, { database: cinematicDatabase, audioKey: cinematicAudioKey, cinematic: true });
  return class extends AlphaScene {
    protected override vegetationOpacity(image: Phaser.GameObjects.Image, x: number, y: number, size: number) {
      const opacity = super.vegetationOpacity(image, x, y, size);
      return settings.lighting ? Math.max(.10, 1 - (1 - opacity) * 1.08) : opacity;
    }

    override async create() {
      await super.create();
      if (!this.controlsReady) return;
      if (settings.lighting) installCinematicLight(this);
      installCinematicHud(this);
    }
  };
}, () => selectBenchmarkComposition(settings));
