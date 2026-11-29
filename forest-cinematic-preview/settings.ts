export const cinematicDatabase = 'three-realms-forest-cinematic-v2';
export const cinematicAudioKey = 'three-realms:forest-cinematic-audio:v1';
export const cameraOptions = { wide: 1.3, framed: 1.52, close: 1.7 } as const;

export function benchmarkSettings(search: string) {
  const params = new URLSearchParams(search);
  const framing = params.get('camera');
  const zoom = framing && Object.hasOwn(cameraOptions, framing)
    ? cameraOptions[framing as keyof typeof cameraOptions] : cameraOptions.framed;
  return { zoom, tier: params.get('tier') === '384' ? 384 : 256, lighting: params.get('quality') !== 'low' };
}

export function selectBenchmarkComposition(settings: ReturnType<typeof benchmarkSettings>) {
  const resolution = document.querySelector<HTMLSelectElement>('[name="resolution"]')!;
  resolution.value = String(settings.tier);
  const zoom = document.querySelector<HTMLSelectElement>('[name="zoom"]')!;
  zoom.add(new Option(String(settings.zoom), String(settings.zoom)));
  zoom.value = String(settings.zoom);
}
