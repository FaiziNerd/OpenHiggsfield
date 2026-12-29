import useEmblaCarousel from 'embla-carousel-react';
import {ArrowLeft, ArrowRight} from 'lucide-react';
import {useEffect, useState, type ReactNode} from 'react';

/** Keep the carousel API out of individual guides and tool cards. */
export function GuideRail({name, children, className=''}:{name:string;children:ReactNode;className?:string}) {
  const [viewport, rail] = useEmblaCarousel({align:'start', containScroll:'trimSnaps'});
  const [can, setCan] = useState({prev:false,next:false});
  useEffect(()=>{
    if(!rail)return;
    const sync=()=>setCan({prev:rail.canScrollPrev(),next:rail.canScrollNext()});
    sync();
    rail.on('select',sync).on('reInit',sync);
    return ()=>{rail.off('select',sync).off('reInit',sync)};
  },[rail]);
  function scroll(direction:'scrollNext'|'scrollPrev'){
    rail?.[direction](matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  return <div className={'guide-rail '+className} aria-label={name} role="region">
    <div ref={viewport} className="guide-viewport"><div className="guide-track">{children}</div></div>
    {(can.prev||can.next)&&<div className="guide-arrows">
      <button disabled={!can.prev} aria-label={'Previous '+name} onClick={()=>scroll('scrollPrev')}><ArrowLeft size={18}/></button>
      <button disabled={!can.next} aria-label={'Next '+name} onClick={()=>scroll('scrollNext')}><ArrowRight size={18}/></button>
    </div>}
  </div>
}
