import { Button, Compare, Range, toast } from '@openhiggsfield/ui';
import { useEffect, useRef, useState } from 'react';
import './compare-clips.css';

/** Play a clip and its edited copy in step, with a divider between them. */
export function CompareClips({before,after,duration,result}:{before:string;after:string;duration:number;result:string}) {
  const [time,seek]=useState(0);
  const [playing,play]=useState(false);
  const left=useRef<HTMLVideoElement>(null),right=useRef<HTMLVideoElement>(null);
  // Anchor both views to the result's audio clock. A slow-motion output
  // advances the original proportionally, so the same action lines up.
  const originalTime=(seconds:number)=>seconds*left.current!.duration/duration;
  function stop() {
    left.current?.pause();
    right.current?.pause();
    play(false);
  }
  function move(seconds:number) {
    stop();
    seek(seconds);
    if (right.current) right.current.currentTime=seconds;
    if (left.current && Number.isFinite(left.current.duration)) left.current.currentTime=originalTime(seconds);
  }
  const [ready,setReady]=useState(false);
  function checkReady() {
    setReady([left.current,right.current].every(el=>el && Number.isFinite(el.duration) && el.duration>0));
  }
  useEffect(()=>{
    if (!playing) return;
    let raf=0;
    function tick() {
      const a=left.current,b=right.current;
      if (!a || !b) return;
      const target=originalTime(b.currentTime);
      if (!a.seeking && Math.abs(a.currentTime-target)>.04) a.currentTime=target;
      seek(b.currentTime);
      raf=requestAnimationFrame(tick);
    }
    tick();
    return ()=>cancelAnimationFrame(raf);
  },[playing,duration]);
  function failed() {
    stop();
    toast('Playback failed. Download the clip to try another player.',{bad:true});
  }
  async function toggle() {
    const a=left.current,b=right.current;
    if (playing) return stop();
    if (!a || !b) return;
    if (b.ended || b.currentTime>=duration) move(0);
    try {
      a.playbackRate=Math.max(.25,Math.min(4,a.duration/duration));
      await Promise.all([a.play(),b.play()]);
      if (!b.paused) play(true);
    } catch (e) { if (left.current && (e as Error).name!=='AbortError') failed(); }
  }
  return <>
    <Compare before={<video ref={left} src={before} muted playsInline preload="auto" aria-label="Original clip"
      onLoadedMetadata={checkReady} onError={failed}/>}
      after={<video ref={right} src={after} playsInline preload="auto" aria-label={result}
        onLoadedMetadata={checkReady} onError={failed} onEnded={()=>{stop();seek(duration);}} onPause={stop}/>}/>
    <div className="row clip-playback">
      <Button size="small" disabled={!ready} onClick={()=>void toggle()}>{playing?'Pause':'Play both'}</Button>
      <div className="grow"><Range label="Compare moment" min={0} max={duration} step={.01} value={time} show={time.toFixed(2)+' s'} onChange={move}/></div>
    </div>
  </>;
}
