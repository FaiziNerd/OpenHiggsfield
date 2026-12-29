import { PlainError, type ModelSpec, type Provider } from '@openhiggsfield/contracts';

const labels = { af_heart: 'Heart · Female', af_bella: 'Bella · Female', am_michael: 'Michael · Male', am_adam: 'Adam · Male' };
const speeds = ['0.75', '0.9', '1', '1.1', '1.25', '1.5'];
export const browserSpeech: ModelSpec = {
  id: 'kokoro-82m', provider: 'browser-voice', name: 'Kokoro · Browser voice', maker: 'Hexgrad', output: 'audio',
  about: 'US English only. Your text stays in this browser. First use needs up to 124 MB, including the 92 MB model. Each new voice adds 0.5 MB.',
  promptKey: 'text', promptRequired: true, promptMax: 5000, slots: {},
  voice: { key: 'voice', values: Object.keys(labels), labels, initial: 'af_heart' },
  extras: [{ key: 'speed', label: 'Speed', numeric: true, values: speeds, initial: '1', labels: Object.fromEntries(speeds.map((s) => [s, s + '×'])) }],
};
export const browserVoice: Provider = {
  id: browserSpeech.provider, name: 'Browser voice', about: 'English speech with Kokoro. No key or helper needed.', needs: 'none', local: true, inBrowser: true, makes: ['audio'],
  async models() { return [browserSpeech]; },
  async generate({ prompt, voice = 'af_heart', extras }, { speak, signal, onStatus }) {
    if (!speak) throw new PlainError('Browser speech is unavailable here.');
    if (!Object.hasOwn(labels, voice)) throw new PlainError('Choose a voice first.');
    const speed = extras?.speed ?? '1';
    if (!speeds.includes(speed)) throw new PlainError('Choose a speed first.');
    if (!/[a-z0-9]/i.test(prompt.normalize('NFKD'))) throw new PlainError('Enter English words or numbers.');
    try {
      const blob = await speak({ text: prompt, voice, speed: Number(speed), signal, onStatus });
      return [{ kind: 'audio', blob }];
    } catch (e) {
      if (signal?.aborted) throw new PlainError('Stopped.');
      throw e;
    }
  },
};
