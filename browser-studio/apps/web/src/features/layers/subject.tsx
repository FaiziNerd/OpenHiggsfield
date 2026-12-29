import { Compare } from '@openhiggsfield/ui';
import { MediaSlot } from '../../kit/media-pick.tsx';
import type { Media } from '../../kit/media.ts';
import './subject.css';

const cutout = './example-cutout.png';

const steps = [
  ['Select a picture','Pick a product shot or portrait from Library, or drop a file on the button.','./reel/product-shot.jpg'],
  ['Find the edges','Choose Quick and cut out the whole subject. The first run uses up to 5 MB.','./reel/character-sheet.jpg'],
  ['Save a transparent PNG','Check the edges, refine the mask and save the visible layers. The original stays on its own layer.',cutout],
];

export function SubjectLanding({pick,opening}:{pick:(file?:Media)=>void;opening:boolean}) {
  return <div className="subject-page">
    <nav aria-label="Breadcrumb"><a href="#/apps">Apps</a><span>/</span> Background removal</nav>
    <section className="subject-hero">
      <div>
        <h1>Transparent<br/>backgrounds</h1>
        <p>Keep the subject and clear the space around it. Your picture stays on this device.</p>
      </div>
      <Compare before={<img src="./reel/product-shot.jpg" alt="Orange bottle in the studio"/>}
        after={<div className="checker"><img src={cutout} alt="Bottle cut out with U²-NetP"/></div>}/>
      {opening ? <p>Opening picture…</p> :
        <MediaSlot label="Remove the background" accept="image" value={undefined} onChange={pick} title="Choose a picture"/>}
    </section>
    <section className="subject-guide">
      <h2>Three steps to take a subject out of a photo and save its outline</h2>
      <div>{steps.map(([title,copy,image],i)=><article key={title}>
        <img className={i===2?'checker':''} src={image} alt=""/>
        <h3>{i+1}. {title}</h3><p>{copy}</p>
      </article>)}</div>
      <a href={cutout} className="btn btn-soft" download="studio-bottle.png">Download the example cutout</a>
    </section>
  </div>;
}
