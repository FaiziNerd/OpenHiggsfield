export interface Design {
  mode: 'type' | 'chart' | 'logo';
  text: string;
  label: string;
  rows: string;
  accent: string;
  ink: string;
  background: string;
  aspect: string;
  seconds: number;
  speed: number;
  fps: number;
}

export const first: Design = {
  mode:'type', text:'A new\nperspective.', label:'01   /   STUDIO NOTES',
  rows:'January,32\nFebruary,61\nMarch,48\nApril,85',
  accent:'#d1fe17', ink:'#f4f3f9', background:'#19181f',
  aspect:'16:9', seconds:5, speed:1, fps:24
};

export function bars(text:string) {
  const rows = text.split(/\r?\n/).filter(r=>r.trim());
  if (!rows.length || rows.length>8) throw Error('Enter one to eight rows.');
  return rows.map((row,i)=>{
    const [name,value,extra] = row.split(',').map(t=>t.trim());
    const n = Number(value);
    if (!name || !value || extra!==undefined || !Number.isFinite(n) || n<0 || n>1e9) throw Error('Row '+(i+1)+' needs a label, a comma and a nonnegative number.');
    return {name, value:n};
  });
}

const limit = (x:number)=>Math.max(0,Math.min(1,x));
const ease = (x:number)=>1-(1-limit(x))**4;
export function paint(canvas:HTMLCanvasElement,d:Design,time:number,logo?:ImageBitmap) {
  const g=canvas.getContext('2d');
  if (!g) throw Error('Canvas drawing is unavailable.');
  const w=canvas.width, h=canvas.height, unit=Math.min(w,h);
  const t=time*d.speed;
  const text=(value:string,x:number,y:number,size:number,width:number,color=d.ink,weight=650)=>{
    g.font=weight+' '+size+'px "Inter Variable", sans-serif';
    g.fillStyle=color;
    g.fillText(value,x,y,width);
  };
  g.fillStyle=d.background; g.fillRect(0,0,w,h);
  g.save();
  g.textBaseline='middle';
  g.globalAlpha=ease(t*6);
  g.fillStyle=d.accent;
  g.fillRect(w*.066,h*.085,unit*.025,unit*.025);
  text(d.label,w*.066+unit*.05,h*.085+unit*.0125,unit*.03,w*.76,d.ink,550);
  if (d.mode==='chart') {
    const data=bars(d.rows);
    const max=Math.max(...data.map(row=>row.value),1);
    const step=h*.58/data.length;
    text(d.text.replaceAll('\n',' '),w*.066,h*.21,unit*.078,w*.85);
    data.forEach(({name,value},i)=>{
      const p=ease((t-i*.045)*2.7);
      const y=h*.33+(i+.5)*step;
      const size=Math.min(step*.45,unit*.044);
      text(name,w*.066,y,size,w*.22);
      g.fillStyle=d.ink;g.globalAlpha=.12;g.fillRect(w*.31,y-step*.2,w*.48,step*.4);
      g.globalAlpha=1;g.fillStyle=d.accent;g.fillRect(w*.31,y-step*.2,w*.48*p*value/max,step*.4);
      text((value*p).toLocaleString(undefined,{maximumFractionDigits:2}),w*.81,y,size,w*.14);
    });
  } else if (d.mode==='logo') {
    const p=ease(t*2.2);
    const scale=logo ? Math.min(w*.64/logo.width,h*.36/logo.height)*(.7+.3*p) : 1;
    g.save(); g.beginPath();g.rect(0,h*.27,w,h*.38*p);g.clip();
    if (logo) g.drawImage(logo,(w-logo.width*scale)/2,h*.46-logo.height*scale/2,logo.width*scale,logo.height*scale);
    else {
      g.textAlign='center';
      text(d.text.trim()[0]?.toUpperCase() ?? 'A',w*.5,h*.46,unit*.35,w*.63,d.accent,900);
    }
    g.restore(); g.textAlign='center';g.globalAlpha=ease((t-.18)*3);
    text(d.text.replaceAll('\n',' '),w*.5,h*.75,unit*.08,w*.82);
  } else {
    const lines=d.text.split('\n');
    const size=Math.min(unit*.195,h*.61/lines.length);
    lines.forEach((line,i)=>{
      const p=ease((t-i*.06)*3.3);
      const y=h*.5 + (i-(lines.length-1)/2)*size*1.06;
      g.save();g.beginPath();g.rect(w*.065,y-size*.54,w*.87,size*1.08);g.clip();
      text(line,w*.068,y+(1-p)*size*1.14,size,w*.85,i===lines.length-1?d.accent:d.ink,800);
      g.restore();
    });
  }
  g.fillStyle=d.accent;g.fillRect(w*.066,h*.94,w*.868*limit(time),Math.max(2,unit*.006));
  g.restore();
}
