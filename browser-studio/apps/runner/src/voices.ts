/** Speech with the voices this computer already has. The text goes through a file, never through the command line. */
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface Voice { id: string; language: string }
export interface Speech { voices(): Promise<Voice[]>; speak(text: string, voice: string): Promise<Buffer> }
const run = (file: string, args: string[], env: Record<string, string> = {}) => new Promise<string>((resolve, reject) => { execFile(file, args, { timeout: 60_000, maxBuffer: 8e6, env: { ...process.env, ...env }, windowsHide: true }, (error, out) => (error ? reject(error) : resolve(out))); });
/** `say -v ?` prints: Name, spaces, language code, a hash and an example. */
export const readMac = (text: string): Voice[] => text.split('\n').flatMap((line) => { const m = /^(.+?)\s{1,}([a-z]{2,3}[_-][\w-]+)\s+#/.exec(line); return m ? [{ id: m[1]!.trim(), language: m[2]!.replace('_', '-') }] : []; });
export const readEspeak = (text: string): Voice[] => text.split('\n').slice(1).flatMap((line) => { const p = line.trim().split(/\s+/); return p.length >= 4 ? [{ id: p[1]!, language: p[3]!.replace(/_/g, ' ') }] : []; });
const WINDOWS_LIST = "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name + '|' + $_.VoiceInfo.Culture.Name }";
const WINDOWS_SPEAK = "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; if ($env:OH_VOICE) { $s.SelectVoice($env:OH_VOICE) }; $s.SetOutputToWaveFile($env:OH_OUT); $s.Speak([IO.File]::ReadAllText($env:OH_IN)); $s.Dispose()";
async function list(): Promise<Voice[]> {
  if (process.platform === 'darwin') return readMac(await run('/usr/bin/say', ['-v', '?']));
  if (process.platform === 'win32') return (await run('powershell', ['-NoProfile', '-Command', WINDOWS_LIST])).split(/\r?\n/).flatMap((l) => { const [id, language] = l.split('|'); return id && language ? [{ id, language }] : []; });
  return readEspeak(await run('espeak-ng', ['--voices']).catch(() => ''));
}
/** macOS lists joke voices such as Albert and Bubbles among the real ones. Good everyday voices come first, so one of them is the default. */
const EVERYDAY = ['Samantha', 'Daniel', 'Karen', 'Moira', 'Tessa', 'Rishi'];
export const everydayFirst = (all: Voice[]): Voice[] => { const rank = (v: Voice) => { const at = EVERYDAY.indexOf(v.id); return at < 0 ? EVERYDAY.length : at; }; return [...all].sort((a, b) => rank(a) - rank(b)); };
let known: Promise<Voice[]> | undefined;
export const computerSpeech: Speech = {
  voices() { known ??= list().then(everydayFirst).catch(() => { known = undefined; return []; }); return known; },
  async speak(text, voice) {
    const folder = await mkdtemp(join(tmpdir(), 'openhiggsfield-')); const from = join(folder, 'text.txt'); const to = join(folder, 'speech.wav');
    try {
      await writeFile(from, text, 'utf8');
      if (process.platform === 'darwin') await run('/usr/bin/say', [...(voice ? ['-v', voice] : []), '-f', from, '-o', to, '--file-format=WAVE', '--data-format=LEI16@22050']);
      else if (process.platform === 'win32') await run('powershell', ['-NoProfile', '-Command', WINDOWS_SPEAK], { OH_IN: from, OH_OUT: to, OH_VOICE: voice });
      else await run('espeak-ng', [...(voice ? ['-v', voice] : []), '-f', from, '-w', to]);
      return await readFile(to);
    } finally { await rm(folder, { recursive: true, force: true }); }
  },
};
