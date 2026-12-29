import {useState} from 'react';
import type {Draft} from './draft.ts';

const scenes = [
  ['Motion', 'after-hours', 'A teal roadster speeds past the camera on a wet evening street.'],
  ['Illustration', 'violet-gate', 'An ancient violet gate glows between tall columns at dusk.'],
  ['Landscape', 'amber-dunes', 'Wide view of red dunes under a pale amber sky.'],
] as const;
const paths = [
  ['Create image','image'],['Create video','video'],['Shot planning','cinema'],['Motion','motion'],['Effects','effects'],
  ['Edit','editor'],['Upscale','upscale'],['Storyboard','studios'],['Moodboards','moodboard'],['Library','library'],
];
const questions = [
  ['Where do my results go?', 'Open Library in this browser. Download finished media before clearing site data or changing browsers.'],
  ['Can I start from a photo?', 'Use the plus button with a model that supports a start frame or reference. The full editor shows the slots available on that model.'],
  ['Can I generate on my computer?', 'Connect ComfyUI in Sources. The automatic checkpoint picker handles still images. Video generation needs a compatible video workflow or a video provider.'],
  ['How do I avoid provider fees?', 'Use a local model or try Camera Moves on a photo in your browser. Check your provider pricing before sending any cloud request.'],
];
export function CreationGuide({video, draft, expand}:{video:boolean; draft:Draft; expand:()=>void}){
  const [filter, search] = useState('');
  function compose(){
    const prompt = document.querySelector<HTMLTextAreaElement>('.create-bar textarea');
    if (video && !prompt?.getClientRects().length) expand();
    else prompt?.focus();
    window.scrollTo(0,0);
  }
  return <div className="creation-guide">
    <h2>{video ? 'Plan a short video with OpenHiggsfield' : 'Create a picture with OpenHiggsfield'}</h2>
    <p className="guide-intro">{video ? 'Choose a starting scene, then set the framing and the length of your shot. Select a model that accepts your first frame or open the camera tool to animate a photo in your browser.' : 'Start with an example, choose a model and try another version. A model that accepts a reference can keep the composition of a picture you already have.'}</p>
    <div className="guide-grid">{scenes.map(([title,src,prompt],i)=><button type="button" key={src} onClick={()=>{draft.setPrompt(prompt);compose();}}>
      <img loading="lazy" src={'./reel/'+src+'.jpg'} alt=""/><strong>0{i+1}　{title}</strong><span>{prompt}</span><b>Use prompt ↗</b>
    </button>)}</div>
    <div className="guide-split"><div><h2>{video?'AI video creation with camera controls':'AI photo generator with visual references'}</h2>
      <p>{video?'Set the camera path, add a start frame and choose a duration.':'Draw an edit, combine references and choose a visual style. Model support varies.'}</p>
      <button className="btn btn-lime" onClick={expand}>Open full editor</button></div>
      <img loading="lazy" src={'./reel/'+(video?'night-crossing':'new-angle')+'.jpg'} alt="" /></div>
    {video&&<div className="guide-split"><img src="./reel/storyboard-sheet.jpg" alt="" loading="lazy"/><div><h2>Cinema Studio</h2><p>From script to screen. Plan the cast, choose a look and build a sequence of shots.</p><a className="btn btn-lime" href="#/cinema">Open Cinema Studio</a></div></div>}
    <h2>{video?'Explore AI video models':'One image generator. Multiple models.'}</h2>
    <input className="input" placeholder="Search by model or provider" aria-label="Search by model or provider" value={filter} onChange={e=>search(e.target.value)}/>
    <div className="guide-models">{draft.models.filter(m=>(m.name+' '+m.provider).toLowerCase().includes(filter.trim().toLowerCase())).map(m=><button className="chip" key={m.provider+'/'+m.id} onClick={()=>{draft.choose(m);compose()}}>{m.name} · {m.provider}</button>)}</div>
    {!video&&<div className="guide-split"><img src="./reel/studio-arc.jpg" alt="" loading="lazy"/><div><h2>Image to video</h2><p>Use an image as the first frame or animate a still with a browser camera move.</p><a href="#/video" className="btn btn-lime">Start a video</a> <a href="#/motion" className="btn btn-soft">Camera Moves</a></div></div>}
    <h2>Choose where to run</h2>
    <div className="guide-grid">{[['Browser','Move the camera without an account','motion'],['Local GPU','Connect your computer','sources'],['API key','Check provider costs','pricing']].map(([name,line,to])=><a key={to} href={'#/'+to}><strong>{name}</strong><span>{line} ↗</span></a>)}</div>
    <h2>Learn the tools</h2>
    <div className="row wrap"><a className="btn btn-soft" href="#/learn">Lessons</a><a className="btn btn-soft" href="#/community">Community projects</a><a className="btn btn-soft" href="#/apps">App gallery</a></div>
    <h2>Frequently asked questions</h2>
    {questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    <h2>Explore more AI features</h2>
    <div className="row wrap">{paths.map(([name,to])=><a key={to} className="btn btn-soft" href={'#/'+to}>{name}</a>)}</div>
  </div>
}
