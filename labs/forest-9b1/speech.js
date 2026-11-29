export const prompts = [
  { word:'the', line:'Find the light.', icon:'🏮', scene:'找到燈光' },
  { word:'they', line:'They are here.', icon:'🌱🌱', scene:'竹芽們來了' },
  { word:'did', line:'Did you see it?', icon:'👀', scene:'你有看到嗎？' },
  { word:'was', line:'It was here.', icon:'🍃', scene:'它剛剛在這裡' },
];
const fillers = new Set(['uh','um','erm']);
const words = text => (text.normalize('NFKC').toLowerCase().match(/[a-z]+/g) ?? []).filter(word => !fillers.has(word));
export function matches(text, prompt) {
  const heard = words(text);
  const line = words(prompt.line);
  return (heard.length === 1 && heard[0] === prompt.word) ||
    (heard.length <= line.length && heard.includes(prompt.word) &&
      line.some((_, start) => heard.every((word, i) => word === line[start+i])));
}
export async function localRecognizer() {
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (typeof Recognition?.available !== 'function') return;
  const recognition = new Recognition();
  if (!('processLocally' in recognition)) return;
  const status = await Recognition.available({langs:['en-US'], processLocally:true});
  if (status !== 'available') return;
  recognition.processLocally = true;
  recognition.lang = 'en-US';
  recognition.maxAlternatives = 3;
  return recognition;
}
