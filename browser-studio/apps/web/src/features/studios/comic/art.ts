import Konva from 'konva';
import { sceneFor, scenePicture } from '@openhiggsfield/scenes';
import { picture } from '../../../kit/media.ts';
import { paper, slots, type Box, type Page, type Panel, type Reading } from './book.ts';

// A small cache of original WebGL stills keeps text edits independent of the
// scene renderer. Uploaded pages live exclusively in the user's draft.
const samples = new Map<string,Promise<Blob>>();
function sample(name:string) {
  const previous = samples.get(name);
  if (previous) return previous;
  if (samples.size>=12) samples.delete(samples.keys().next().value!);
  const made = scenePicture(sceneFor(name),1280,960);
  samples.set(name,made);
  made.catch(()=>samples.delete(name));
  return made;
}

function strip(group:Konva.Group, panel:Panel, box:Box) {
  const {width,height}=box;
  const speech = panel.speech.trim();
  const caption = panel.caption.trim();
  let top = 15;
  if (caption) {
    const note = new Konva.Text({ text:caption, fill:'#fff', fontFamily:'Inter Variable, sans-serif',
      width:width-64,fontSize:24,fontStyle:'bold',lineHeight:1.2, x:32,y:26 });
    const band = note.height()+24;
    if (band>height*.52) throw Error('Shorten the caption or use a larger panel.');
    group.add(new Konva.Rect({ x:15,y:15,width:width-30,height:band,fill:'rgba(20,21,25,.9)' }),note);
    top += band+12;
  }
  if (!speech) return;
  const speaker = panel.speaker.trim();
  const bubble = new Konva.Group();
  const w = Math.min(width-48,Math.max(300,width*.58));
  const body = new Konva.Text({ text:speech,fontStyle:'bold',fontFamily:'Inter Variable, sans-serif',
    align:'center',fill:'#15151a',fontSize:28,width:w-40,x:20,y:speaker?50:20,lineHeight:1.17 });
  const h = Math.ceil(body.y()+body.height()+20);
  if (height-h-top<40) throw Error('Split the dialogue or switch to a larger panel.');
  bubble.position({x:Math.round(16+(width-w-32)*panel.x/100),y:Math.round(top+(height-h-top-40)*panel.y/100)});
  const left = panel.x>50;
  bubble.add(new Konva.Rect({width:w,height:h,fill:'white',stroke:'#191b21',strokeWidth:4,cornerRadius:35}),
    new Konva.Line({points:left ? [w*.72,h-3,w*.53,h+22,w*.6,h-3] : [w*.28,h-3,w*.47,h+22,w*.4,h-3],
      stroke:'#191b21',strokeWidth:4,lineJoin:'round',fill:'white',closed:true}),
    new Konva.Line({points:[w*.26,h-4,w*.74,h-4],stroke:'white',strokeWidth:10}),
    body);
  if (speaker) bubble.add(new Konva.Text({text:speaker,width:w-40,x:20,y:17,fontFamily:'Inter Variable, sans-serif',
    fontStyle:'bold',fontSize:20,align:'center',height:28,ellipsis:true,wrap:'none',fill:'#5c4175'}));
  group.add(bubble);
}

export async function drawPage(page:Page,direction:Reading,signal?:AbortSignal) {
  const root = new Konva.Group({ ...paper,listening:false });
  const images:ImageBitmap[]=[];
  try {
    await document.fonts.ready;
    root.add(new Konva.Rect({ ...paper,fill:'#fffcf8' }));
    for (const [i,box] of slots(page,direction).entries()) {
      signal?.throwIfAborted();
      const p = page.panels[i]!;
      const {x,y,width,height}=box;
      const group = new Konva.Group({x,y,width,height,clip:{x:0,y:0,width,height}});
      root.add(group);
      try {
        const image = await picture(p.image?.blob ?? await sample(p.scene.trim() || 'Wide road'));
        images.push(image);
        const scale = Math.max(width/image.width,height/image.height)*p.zoom/100;
        group.add(new Konva.Image({image,x:(width-image.width*scale)*p.pan/100,y:(height-image.height*scale)*p.tilt/100,
          width:image.width*scale,height:image.height*scale}));
        strip(group,p,box);
        group.add(new Konva.Rect({width,height,stroke:'#16171c',strokeWidth:10}));
      } catch (error) {
        throw Error('Panel '+(i+1)+' · '+(error as Error).message);
      }
    }
    signal?.throwIfAborted();
    return root.toCanvas({ ...paper,x:0,y:0,pixelRatio:1 });
  } finally { root.destroy(); images.forEach(image=>image.close()); }
}
