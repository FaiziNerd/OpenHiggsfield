// Adapted from the studio’s Editing Room mixer. Both sources stay on their
// original sample clocks and only the output gains are automated.
import { channelsOf, matchLoudness, type LoudnessGoal } from './loudness.ts';

export interface MixSettings {
  start:number; skip:number; fade:number; original:number; overlay:number;
  lower:'none'|'original'|'overlay'; depth:number;
  /** Left out, the mix keeps its level and is only turned down when it would clip. */
  loudness?:LoudnessGoal;
}

/** Envelope follower, with fast attack and slower release. Use every channel
 * independently so a stereo signal with reversed polarity still triggers it. */
export function gainCurve(channels:Float32Array[],rate:number,duration:number,offset:number,depth:number,level:number){
  const steps=Math.max(2,Math.ceil(duration*100)+1);
  const curve=new Float32Array(steps);
  let amount=0;
  for(let index=0;index<steps;index++){
    const start=Math.round((index*duration/(steps-1)-offset)*rate);
    const end=start+Math.max(1,Math.round(rate*.01));
    let power=0;
    for(const track of channels){
      for(let i=Math.max(0,start);i<Math.min(end,track.length);i++)power+=track[i]!*track[i]!;
    }
    const rms=Math.sqrt(power/((end-start)*channels.length));
    const target=Math.min(1,Math.max(0,(rms*level-.008)/.022));
    amount+=(target-amount)*(target>amount?.72:.045);
    curve[index]=1-depth*amount;
  }
  return curve;
}

export async function mixAudio(original:AudioBuffer|null,added:AudioBuffer,seconds:number,settings:MixSettings,signal?:AbortSignal){
  const {start,skip,fade,lower,depth}=settings;
  if(![start,skip,fade,settings.original,settings.overlay,depth].every(n=>Number.isFinite(n)&&n>=0)||
    settings.original>1.5||settings.overlay>1.5||depth>1)throw Error('Check your audio levels and timing.');
  if(start>=seconds)throw Error('Start the new track before the video ends.');
  if(skip>=added.duration)throw Error('Skip fewer seconds at the beginning of the new track.');
  if(!settings.overlay&&(!original||!settings.original))throw Error('Turn up at least one audio track.');
  const duration=Math.min(seconds-start,added.duration-skip);
  const context=new OfflineAudioContext(2,Math.ceil(seconds*48000),48000);
  function track(buffer:AudioBuffer,level:number,when:number,from:number,length:number,edge:number){
    const source=context.createBufferSource();
    source.buffer=buffer;
    const fader=context.createGain(),duck=context.createGain();
    const transition=Math.min(edge,length/2);
    fader.gain.setValueAtTime(transition?0:level,when);
    if(transition){
      fader.gain.linearRampToValueAtTime(level,when+transition);
      fader.gain.setValueAtTime(level,when+length-transition);
      fader.gain.linearRampToValueAtTime(0,when+length);
    }
    source.connect(fader).connect(duck).connect(context.destination);
    source.start(when,from,length);
    return duck;
  }
  const overlay=track(added,settings.overlay,start,skip,duration,fade);
  if(original&&settings.original){
    const base=track(original,settings.original,0,0,Math.min(seconds,original.duration),0);
    if(lower!=='none'&&depth){
      const detector=lower==='overlay'?original:added;
      const channels=Array.from({length:detector.numberOfChannels},(_,i)=>detector.getChannelData(i));
      const gain=lower==='overlay'?overlay.gain:base.gain;
      const begin=lower==='overlay'?0:start;
      const length=lower==='overlay'?seconds:duration;
      const curve=gainCurve(channels,detector.sampleRate,length,lower==='overlay'?0:-skip,depth,lower==='overlay'?settings.original:settings.overlay);
      gain.setValueCurveAtTime(curve,begin,length);
      if(begin+length<seconds)gain.linearRampToValueAtTime(1,Math.min(seconds,begin+length+.2));
    }
  }
  const mix=await context.startRendering();
  let peak=0;
  for(let c=0;c<mix.numberOfChannels;c++){
    const samples=mix.getChannelData(c);
    for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
  }
  if(!Number.isFinite(peak)||peak===0)throw Error('The mix is silent. Check the track levels and start time.');
  if(settings.loudness!==undefined)await matchLoudness(channelsOf(mix),mix.sampleRate,settings.loudness,signal);
  else if(peak>.98)for(let c=0;c<mix.numberOfChannels;c++){
    const samples=mix.getChannelData(c);
    for(let i=0;i<samples.length;i++)samples[i]=samples[i]!*.98/peak;
  }
  return mix;
}
