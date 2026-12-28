/**
 * The pictures of this app: small 3D worlds drawn by the graphics card. Written for OpenHiggsfield, so there are
 * no photos to license. Each world is a distance function; lighting, haze and film finish are shared.
 */
export const VERTEX = `#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;

const HEAD = `#version 300 es
precision highp float;
out vec4 frag;
uniform vec2 uRes; uniform float uTime,uFov,uRoll,uSeed,uNight,uFog; uniform vec3 uEye,uAim,uSky,uHaze,uKey,uBase,uAccent,uSun;
const float PI=3.14159265;
float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
float hash2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=0.5; } return s; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.0)/k; return min(a,b)-h*h*k*0.25; }
float ball(vec3 p,vec3 r){ float a=length(p/r); return a*(a-1.0)/length(p/(r*r)); }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0)-r; }
float limb(vec3 p,vec3 a,vec3 b,float ra,float rb){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*h)-mix(ra,rb,h); }
float tube(vec3 p,float r,float h,float e){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+e; return min(max(d.x,d.y),0.0)+length(max(d,0.0))-e; }
vec2 near(vec2 a,vec2 b){ return a.x<b.x?a:b; }
/* Materials: 1 ground, 2 coat, 3 skin, 4 metal, 5 light, 6 dark, 7 glass, 8 pale. */
vec2 person(vec3 p,float stride){
  float s=sin(stride)*0.16; vec2 r;
  float legs=min(limb(p,vec3(-0.09,0.86,0.0),vec3(-0.1,0.06,s),0.095,0.06),limb(p,vec3(0.09,0.86,0.0),vec3(0.1,0.06,-s),0.095,0.06));
  legs=min(legs,min(box(p-vec3(-0.1,0.05,s+0.04),vec3(0.06,0.05,0.13),0.04),box(p-vec3(0.1,0.05,-s+0.04),vec3(0.06,0.05,0.13),0.04)));
  r=vec2(legs,6.0);
  float body=limb(p,vec3(0,0.84,0),vec3(0,1.36,0.0),0.2,0.185); body=smin(body,limb(p,vec3(-0.17,1.4,0),vec3(0.17,1.4,0),0.1,0.1),0.12);
  body=smin(body,limb(p,vec3(-0.24,1.38,0),vec3(-0.3,0.88,-s*0.9),0.075,0.06),0.05); body=smin(body,limb(p,vec3(0.24,1.38,0),vec3(0.3,0.88,s*0.9),0.075,0.06),0.05);
  body=smin(body,ball(p-vec3(0,1.52,-0.05),vec3(0.14,0.1,0.13)),0.08); r=near(r,vec2(body,2.0));
  r=near(r,vec2(min(ball(p-vec3(0,1.7,0.01),vec3(0.1,0.135,0.115)),limb(p,vec3(0,1.45,0),vec3(0,1.65,0),0.055,0.05)),3.0));
  r=near(r,vec2(ball(p-vec3(0,1.735,-0.025),vec3(0.112,0.125,0.125)),6.0)); return r;
}
vec2 map(vec3 p);
vec3 paint(float m,vec3 p,vec3 n,inout vec3 glow,inout float shine,inout float mirror);
`;
const TAIL = `
vec3 sky(vec3 d){
  float up=max(d.y,0.0); vec3 c=mix(uHaze,uSky,pow(up,0.42)); float s=max(dot(d,uSun),0.0);
  c+=uKey*(pow(s,6.0)*0.22+pow(s,48.0)*0.5+smoothstep(0.9988,0.9994,s)*2.2*(1.0-uNight*0.35));
  if(d.y>0.0){ vec2 q=d.xz/(d.y+0.16)*0.9+uSeed*7.0+uTime*0.012; float f=smoothstep(0.42,0.86,fbm(q)); c=mix(c,mix(uHaze*1.15,uKey,0.28+0.5*pow(s,3.0)),f*0.62*smoothstep(0.02,0.22,d.y)); }
  if(uNight>0.4&&d.y>0.04){ vec2 q=vec2(atan(d.x,d.z)*95.0,d.y*150.0); float h=hash2(floor(q)); c+=step(0.985,h)*smoothstep(0.42,0.0,length(fract(q)-0.5))*fract(h*77.0)*0.9*uNight; }
  return c;
}
float shadow(vec3 o,vec3 d){ float r=1.0,t=0.06; for(int i=0;i<22;i++){ float h=map(o+d*t).x; r=min(r,9.0*h/t); t+=clamp(h,0.05,0.7); if(r<0.01||t>14.0) break; } return clamp(r,0.0,1.0); }
vec3 normal(vec3 p,float t){ vec2 e=vec2(1.0,-1.0)*max(0.0012,t*0.0009); return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x); }
vec2 march(vec3 o,vec3 d,int steps){ float t=0.02; vec2 h=vec2(0.0); for(int i=0;i<150;i++){ if(i>=steps) break; h=map(o+d*t); if(abs(h.x)<0.0009*t+0.0004) return vec2(t,h.y); t+=h.x*0.86; if(t>FAR) break; } return vec2(-1.0,0.0); }
vec3 shade(vec3 o,vec3 d,vec2 hit,out vec3 n,out float mirror){
  vec3 p=o+d*hit.x; n=normal(p,hit.x); vec3 glow=vec3(0.0); float shine=0.15; mirror=0.0;
  vec3 a=paint(hit.y,p,n,glow,shine,mirror); float k=max(dot(n,uSun),0.0); if(k>0.0) k*=shadow(p+n*0.01,uSun);
  float ao=clamp(0.35+map(p+n*0.22).x/0.22*0.65,0.0,1.0); float up=0.5+0.5*n.y;
  vec3 c=a*(uKey*k*2.1+mix(uHaze*0.32,uSky*0.85+0.05,up)*ao+uHaze*0.16*max(dot(n,normalize(vec3(-uSun.x,0.25,-uSun.z))),0.0));
  vec3 hv=normalize(uSun-d); c+=uKey*pow(max(dot(n,hv),0.0),mix(12.0,130.0,shine))*k*shine*2.4;
  float rim=pow(1.0-max(dot(n,-d),0.0),3.0); c+=mix(uHaze,uKey,0.35)*rim*(0.16+shine*0.6)*ao; return c+glow;
}
vec3 film(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec2 uv=(2.0*gl_FragCoord.xy-uRes)/min(uRes.y,uRes.x*1.25); uv=rot(uRoll)*uv;
  vec3 f=normalize(uAim-uEye),r=normalize(cross(vec3(0,1,0.0001),f)*vec3(1,1,1)),u=cross(f,r); vec3 d=normalize(f*(1.0/tan(uFov*0.5))+r*uv.x+u*uv.y),o=uEye;
  vec3 c; 
#ifdef FLAT
  c=flatPicture(uv);
#else
  vec2 h=march(o,d,STEPS); c=sky(d); float t=FAR;
  if(h.x>0.0){ vec3 n; float mirror; t=h.x; c=shade(o,d,h,n,mirror);
#ifdef MIRROR
    if(mirror>0.01){ vec3 p=o+d*t,rd=reflect(d,n); rd=normalize(rd+0.02*vec3(hash2(p.xz*61.0)-0.5,0.0,hash2(p.zx*47.0)-0.5)); vec2 g=march(p+n*0.02,rd,56); vec3 q=sky(rd); if(g.x>0.0){ vec3 n2; float m2; q=mix(shade(p+n*0.02,rd,g,n2,m2),uHaze,1.0-exp(-g.x*g.x*uFog)); } float fr=mirror*(0.25+0.75*pow(1.0-max(dot(n,-d),0.0),4.0)); c=mix(c,q,fr); }
#endif
    c=mix(c,mix(uHaze,uKey*0.8,0.35*pow(max(dot(d,uSun),0.0),4.0)),1.0-exp(-t*t*uFog)); }
  c+=beams(o,d,t);
#endif
  vec2 q=gl_FragCoord.xy/uRes-0.5; c=film(c*1.02); c=pow(c,vec3(0.4545)); c*=1.0-dot(q,q)*0.62; c+=(hash2(gl_FragCoord.xy+fract(uTime*7.0)*311.0)-0.5)*0.032;
  frag=vec4(c,1.0);
}`;

const SOLID = `vec3 body(float m){ return m<1.5?uBase:m<2.5?uAccent:m<3.5?vec3(0.62,0.42,0.32):m<4.5?vec3(0.62,0.64,0.68):m<5.5?uKey:m<6.5?vec3(0.028,0.03,0.036):m<7.5?vec3(0.1,0.13,0.16):vec3(0.86,0.85,0.82); }`;
const PLAIN = `${SOLID} vec3 paint(float m,vec3 p,vec3 n,inout vec3 glow,inout float shine,inout float mirror){ vec3 c=body(m); if(m>3.5&&m<4.5) shine=0.6; if(m>6.5&&m<7.5) shine=1.0; if(m>4.5&&m<5.5) glow=uKey*2.6; EXTRA return c; }`;
const NONE = 'vec3 beams(vec3 o,vec3 d,float t){ return vec3(0.0); }';
const plain = (extra = '') => PLAIN.replace('EXTRA', extra);

interface World { code: string; steps?: number; far?: number; mirror?: boolean; flat?: boolean; eye: [number, number, number]; aim: [number, number, number]; fov: number; fog: number }
export const WORLDS = {
  dunes: { eye: [0.9, 1.35, -4.4], aim: [0, 1.25, 0.6], fov: 40, fog: 0.0016, code: `
    float land(vec2 p){ p+=uSeed*9.0; float r=0.55*sin(p.x*0.32+sin(p.y*0.21)*1.6)+0.35*sin(p.y*0.4+p.x*0.12); return r*smoothstep(1.0,9.0,length(p-uSeed*9.0))*1.5; }
    vec2 map(vec3 p){ float g=(p.y-land(p.xz))*0.8; vec2 r=vec2(g,1.0); vec3 q=p; q.xz*=rot(0.35); return near(r,person(q,uTime*2.2+0.8)); }
    ${plain('if(m<1.5){ float w=sin((p.x+sin(p.z*0.9)*0.6)*16.0+fbm(p.xz*1.4)*5.0); c*=0.93+0.07*w; shine=0.05; }')} ${NONE}` },
  signal: { eye: [-1.3, 1.5, -5.4], aim: [0.7, 1.85, 0.8], fov: 40, fog: 0.0011, code: `
    vec2 map(vec3 p){ float g=(p.y-(fbm(p.xz*0.5+uSeed)*0.34-0.16)*smoothstep(0.4,3.0,length(p.xz)))*0.85; g=min(g,0.8*(p.y-6.0*fbm(p.xz*0.028+3.0)*smoothstep(34.0,60.0,p.z)+0.6)); vec2 r=vec2(g,1.0);
      r=near(r,person(p-vec3(-0.7,0.0,-0.6),uTime*2.0+0.7)); vec3 q=p-vec3(4.6,0.0,8.0); float b=length(q.xz)-4.6; if(b>1.2) return near(r,vec2(max(b,0.4),8.0));
      float tower=limb(q,vec3(0,0,0),vec3(0,3.0,0),0.62,0.34); for(int i=0;i<3;i++){ float a=float(i)*2.094+0.4; tower=min(tower,limb(q,vec3(cos(a)*1.6,0.0,sin(a)*1.6),vec3(0,2.7,0),0.09,0.07)); }
      vec3 s=q-vec3(0,4.3,0); s.xz*=rot(-0.75); s.zy*=rot(0.72); float dish=max(abs(length(s-vec3(0,0,-3.4))-4.3)-0.05,length(s.xy)-2.7); 
      float arm=min(limb(s,vec3(1.6,1.0,0.35),vec3(0,0,-2.4),0.05,0.04),limb(s,vec3(-1.6,1.0,0.35),vec3(0,0,-2.4),0.05,0.04)); arm=min(arm,limb(s,vec3(0,-1.9,0.35),vec3(0,0,-2.4),0.05,0.04)); arm=min(arm,length(s-vec3(0,0,-2.4))-0.2);
      r=near(r,vec2(min(tower,arm),4.0)); return near(r,vec2(dish*0.8,8.0)); }
    ${plain('if(m<1.5){ c*=0.4+0.9*fbm(p.xz*9.0); shine=0.12; } if(m>7.5){ c*=0.8; }')} ${NONE}` },
  peaks: { eye: [0, 3.0, -9], aim: [0, 2.6, 3], fov: 46, fog: 0.00042, far: 70, steps: 130, code: `
    float land(vec2 p){ p=p*0.13+uSeed*13.0; float a=1.0,s=0.0,w=1.0; for(int i=0;i<6;i++){ float n=1.0-abs(noise(p)*2.0-1.0); n*=n; s+=n*a*w; w=clamp(n*1.3,0.0,1.0); a*=0.4; p=mat2(1.6,1.2,-1.2,1.6)*p; } return s*3.9-2.0; }
    vec2 map(vec3 p){ return vec2((p.y-land(p.xz)*smoothstep(-9.0,3.0,p.z))*0.48,1.0); }
    ${plain('float s=smoothstep(0.58,0.82,n.y+fbm(p.xz*2.0)*0.16)*smoothstep(0.2,1.6,p.y+fbm(p.xz)*0.7); c=mix(mix(vec3(0.2),c,0.35)*(0.4+0.6*fbm(p.xz*3.0)),vec3(0.82,0.88,1.0),s); shine=0.1+s*0.2;')}
    vec3 beams(vec3 o,vec3 d,float t){ if(d.y>-0.01) return vec3(0.0); float h=(0.9-o.y)/d.y; if(h<0.0||h>t) return vec3(0.0); vec3 p=o+d*h; return uHaze*0.34*smoothstep(0.45,0.8,fbm(p.xz*0.22+uTime*0.03)); }` },
  ocean: { eye: [0, 1.5, -6], aim: [0.2, 1.5, 2], fov: 42, fog: 0.0006, far: 90, mirror: true, code: `
    float wave(vec2 p){ float s=0.0,a=0.2; vec2 q=p; for(int i=0;i<4;i++){ s+=a*sin(q.x*1.1+uTime*1.1+float(i)*1.7+sin(q.y*0.8)); q=rot(1.1)*q*1.75; a*=0.5; } return s*0.5; }
    vec2 map(vec3 p){ vec2 r=vec2((p.y-wave(p.xz))*0.72,1.0); vec3 q=p-vec3(1.5,0.0,5.4); float k=0.8*(length(q-vec3(0,-1.1,0))-1.9-0.35*noise(q.xz*3.0+q.y*2.0)); r=near(r,vec2(k,6.0));
      float t=tube(q-vec3(0,2.3,0),0.42-0.055*(q.y-0.7),1.7,0.02); r=near(r,vec2(t,8.0)); r=near(r,vec2(tube(q-vec3(0,4.12,0),0.46,0.06,0.02),6.0)); r=near(r,vec2(tube(q-vec3(0,4.42,0),0.24,0.26,0.02),5.0)); return near(r,vec2(ball(q-vec3(0,4.7,0),vec3(0.32,0.2,0.32)),2.0)); }
    ${plain('if(m<1.5){ c=uBase*0.35; shine=0.9; mirror=0.85; } if(m>7.5) c=mix(c,uAccent,step(0.5,fract(p.y*0.75)));')}
    vec3 beams(vec3 o,vec3 d,float t){ vec3 l=vec3(1.5,4.4,5.4); float a=uTime*0.5+0.9; vec3 b=vec3(cos(a),0.0,sin(a)); vec3 w=o-l; float k=dot(d,b),e=dot(d,w),f=dot(b,w),D=1.0-k*k; float s=(k*f-e)/D,u=(f-k*e)/D; if(s<0.0||s>t) return vec3(0.0); float q=length(w+d*s-b*u); return uKey*exp(-q*q*3.4/(0.1+abs(u)*0.06))*0.42/(1.0+abs(u)*0.1); }` },
  street: { eye: [0, 1.55, -6.5], aim: [0, 1.75, 1.0], fov: 46, fog: 0.0022, far: 60, mirror: true, code: `
    vec2 map(vec3 p){ vec2 r=vec2(p.y+0.004*noise(p.xz*9.0),1.0); vec3 q=p; float side=sign(q.x); q.x=abs(q.x)-6.2; float id=floor(q.z/5.0); float h=5.0+9.0*hash(id*1.7+side*4.0+uSeed*3.0); q.z=mod(q.z,5.0)-2.5; r=near(r,vec2(box(q-vec3(0,h*0.5,0),vec3(3.2,h*0.5,2.32),0.05),8.0));
      float sg=box(q-vec3(-3.45,2.7+1.7*hash(id+side),0.4),vec3(0.05,0.9,0.42),0.03); r=near(r,vec2(sg*0.9,5.0+0.2*side)); r=near(r,vec2(box(q-vec3(-3.6,2.35,-0.8),vec3(0.55,0.04,1.2),0.02),6.0));
      vec3 w=p-vec3(0,0,24.0); r=near(r,vec2(box(w-vec3(0,8.0,0),vec3(3.6,9.0,2.0),0.1),8.0)); return near(r,person(p-vec3(0.15,0,-0.4),uTime*2.4+0.6)); }
    ${plain('if(m<1.5){ c=vec3(0.03); shine=0.7; mirror=0.75*smoothstep(0.25,0.6,fbm(p.xz*0.8+uSeed)); } if(m>4.6&&m<5.5){ float pick=hash(floor(p.z/5.0)+sign(p.x)*3.0); vec3 s=mix(uAccent,uKey,step(0.5,pick)); glow=s*(1.6+1.2*step(0.35,fract(p.y*3.0))); } if(m>7.5){ vec2 g=abs(n.x)>0.5?p.zy:p.xy; vec2 id=floor(g*vec2(1.5,1.25)),f=fract(g*vec2(1.5,1.25)); float on=step(0.58,hash2(id+uSeed*9.0+sign(p.x)*7.0))*step(0.18,f.x)*step(f.x,0.82)*step(0.25,f.y)*step(f.y,0.8); c=vec3(0.05,0.055,0.07); glow=on*mix(uKey,uHaze,hash2(id*1.7))*0.85*step(3.0,p.y); }')}
    vec3 beams(vec3 o,vec3 d,float t){ vec3 s=vec3(0.0); for(int i=0;i<5;i++){ float id=float(i)-1.0,sd=mod(float(i),2.0)*2.0-1.0; vec3 l=vec3(sd*2.7,2.7+1.7*hash(id+sd),id*5.0+2.9); float a=clamp(dot(l-o,d),0.0,t); float q=length(o+d*a-l); s+=mix(uAccent,uKey,step(0.5,hash(id+sd*3.0)))*0.055/(0.25+q*q); } return s; }` },
  tunnel: { eye: [0, 1.5, -5.2], aim: [0, 1.5, 3], fov: 48, fog: 0.0032, far: 46, mirror: true, code: `
    vec2 map(vec3 p){ vec2 r=vec2(p.y,1.0); vec3 q=p-vec3(0,1.7,0); float w=2.9-length(q.xy); r=near(r,vec2(w,6.0)); q.z=mod(q.z,3.2)-1.6; float a=abs(length(q.xy)-2.62); r=near(r,vec2(length(vec2(a,q.z))-0.055,5.0)); r=near(r,vec2(max(abs(length(q.xy)-2.78)-0.16,abs(q.z)-0.42)*0.9,4.0)); return near(r,person(p-vec3(0,0,-0.2),uTime*2.0)); }
    ${plain('if(m<1.5){ c=vec3(0.04); shine=0.8; mirror=0.9; } if(m>4.5&&m<5.5) glow=mix(uAccent,uKey,step(0.5,hash(floor(p.z/3.2)+uSeed)))*2.6; if(m>5.5&&p.y>2.0&&length(p.xy)>2.0) c=vec3(0.06);')}
    vec3 beams(vec3 o,vec3 d,float t){ float s=0.0; for(int i=0;i<6;i++){ float z=float(i)*3.2-1.6; float a=(z-o.z)/d.z; if(a>0.0&&a<t){ vec3 p=o+d*a; float q=abs(length(p.xy-vec2(0,1.7))-2.62); s+=0.02/(0.03+q); } } return mix(uAccent,uKey,0.4)*s*0.35; }` },
  portrait: { eye: [0.42, 1.64, -1.75], aim: [0, 1.56, 0], fov: 33, fog: 0.0, code: `
    vec2 map(vec3 p){ vec3 q=p-vec3(0,1.66,0); q.xz*=rot(0.62*(fract(uSeed*7.3)-0.45)+0.05*sin(uTime*0.6)); q.xy*=rot(0.04*sin(uTime*0.4)); vec3 m=vec3(abs(q.x),q.yz);
      float skull=ball(q-vec3(0,0.05,0.02),vec3(0.148,0.17,0.18)); float face=ball(q-vec3(0,-0.045,-0.055),vec3(0.112,0.165,0.125)); float h=smin(skull,face,0.07); h=smin(h,ball(q-vec3(0,-0.155,-0.105),vec3(0.052,0.042,0.05)),0.06);
      h=smin(h,limb(q,vec3(0,0.03,-0.172),vec3(0,-0.045,-0.212),0.014,0.021),0.03); h=smin(h,ball(m-vec3(0.018,-0.052,-0.192),vec3(0.018,0.014,0.02)),0.015); h=smin(h,limb(m,vec3(0.02,0.052,-0.168),vec3(0.078,0.046,-0.142),0.013,0.012),0.03);
      h=-smin(-h,ball(m-vec3(0.05,0.016,-0.178),vec3(0.032,0.02,0.02)),0.028); h=smin(h,ball(m-vec3(0.05,0.013,-0.147),vec3(0.028,0.021,0.022)),0.008); h=smin(h,ball(q-vec3(0,-0.092,-0.171),vec3(0.034,0.0115,0.018)),0.012); h=smin(h,ball(q-vec3(0,-0.114,-0.168),vec3(0.03,0.012,0.017)),0.012); h=smin(h,ball(m-vec3(0.152,0.0,0.02),vec3(0.014,0.036,0.024)),0.012);
      float neck=limb(q,vec3(0,-0.1,0.03),vec3(0,-0.33,0.05),0.072,0.08); vec2 r=vec2(smin(h,neck,0.05),3.0);
      float st=0.0016*sin(atan(q.x,q.z)*60.0+q.y*30.0); float hair; float cut=dot(q-vec3(0,0.112,-0.1),normalize(vec3(0,-0.78,-0.62)))+0.35*abs(q.x)*abs(q.x)*2.0; hair=max(ball(q-vec3(0,0.05,0.045),vec3(0.176,0.205,0.205)),cut-0.0); float bun=uSeed<0.34?length(q-vec3(0,0.12,0.235))-0.078:uSeed<0.67?smin(limb(m,vec3(0.105,0.05,0.07),vec3(0.13,-0.26,0.06),0.075,0.055),limb(q,vec3(0,0.02,0.13),vec3(0,-0.27,0.13),0.12,0.09),0.06):1.0; hair=smin(hair,bun,0.035)+st; r=near(r,vec2(hair,6.0));
      float coat=smin(limb(vec3(abs(p.x),p.yz),vec3(0.05,1.28,0.06),vec3(0.3,1.16,0.06),0.125,0.135),box(p-vec3(0,0.9,0.06),vec3(0.34,0.36,0.17),0.14),0.12); coat=smin(coat,abs(tube(p-vec3(0,1.37,0.035),0.12,0.07,0.02))-0.014,0.035); r=near(r,vec2(coat*0.9,2.0));
      if(uSeed>0.45){ float g=max(ball(m-vec3(0.052,0.014,-0.188),vec3(0.046,0.036,0.016)),-1.0); g=min(g,limb(m,vec3(0.02,0.018,-0.198),vec3(0.0,0.02,-0.2),0.005,0.005)); g=min(g,limb(m,vec3(0.09,0.02,-0.176),vec3(0.155,0.012,0.0),0.005,0.005)); r=near(r,vec2(g,7.0)); } return r; }
    ${plain('if(m>2.5&&m<3.5){ c=mix(vec3(0.3,0.17,0.12),vec3(0.66,0.47,0.39),fract(uSeed*3.7)); vec3 z=p-vec3(0,1.66,0); shine=0.28; } if(m>5.5&&m<6.5){ c=mix(vec3(0.025,0.02,0.02),vec3(0.16,0.07,0.03),fract(uSeed*5.3)); shine=0.45; }')}
    vec3 beams(vec3 o,vec3 d,float t){ if(t<20.0) return vec3(0.0); return mix(uAccent*0.12,uKey*0.12,0.5+0.5*d.x)*(1.0-abs(d.y)); }` },
  product: { eye: [0.5, 1.25, -4.4], aim: [0, 0.98, 0], fov: 32, fog: 0.004, mirror: true, code: `
    vec2 map(vec3 p){ vec2 r=vec2(p.y,1.0); r=near(r,vec2(tube(p-vec3(0,0.16,0),0.95,0.16,0.03),8.0)); r=near(r,vec2(tube(p-vec3(1.15,0.36,0.75),0.42,0.36,0.03),8.0)); r=near(r,vec2(tube(p-vec3(-1.2,0.6,0.9),0.3,0.6,0.03),8.0)); vec3 q=p-vec3(0,0.32,0); q.xz*=rot(uTime*0.25+0.4);
      if(uSeed<0.34){ r=near(r,vec2(box(q-vec3(0,0.56,0),vec3(0.36,0.54,0.17),0.07),7.0)); r=near(r,vec2(tube(q-vec3(0,1.2,0),0.09,0.1,0.01),4.0)); r=near(r,vec2(box(q-vec3(0,1.42,0),vec3(0.15,0.15,0.13),0.03),2.0)); r=near(r,vec2(box(q-vec3(0,0.52,0.172),vec3(0.2,0.14,0.006),0.004),8.0)); r=near(r,vec2(box(q-vec3(0,0.52,-0.172),vec3(0.2,0.14,0.006),0.004),8.0)); }
      else if(uSeed<0.67){ r=near(r,vec2(tube(q-vec3(0,0.6,0),0.33,0.6,0.06),2.0)); r=near(r,vec2(tube(q-vec3(0,1.19,0),0.27,0.03,0.01),4.0)); r=near(r,vec2(tube(q-vec3(0,0.6,0),0.334,0.22,0.01),8.0)); }
      else { float s=smin(ball(q-vec3(0,0.62,0),vec3(0.62,0.62,0.62)),-1000.0,0.01); s=length(q-vec3(0,0.62,0))-0.52; float a=abs(length((q-vec3(0,0.62,0)).xy)-0.72); r=near(r,vec2(s,4.0)); r=near(r,vec2(length(vec2(a,q.z))-0.045,5.0)); }
      return near(r,vec2(length(p-vec3(1.15,1.0,0.75))-0.27,2.0)); }
    ${plain('if(m<1.5){ c=uBase; shine=0.35; mirror=0.35; } if(m>6.5&&m<7.5){ c=uAccent*0.55; mirror=0.55; } if(m>3.5&&m<4.5) mirror=0.75; if(m>7.5) c=mix(uBase,vec3(0.9),0.25); if(m>1.5&&m<2.5) shine=0.6;')} ${NONE}` },
  car: { eye: [-3.1, 1.15, -4.6], aim: [0.1, 0.72, 0.1], fov: 40, fog: 0.0016, mirror: true, code: `
    vec2 map(vec3 p){ vec2 r=vec2(p.y,1.0); vec3 q=p; q.y-=0.02*abs(sin(uTime*9.0))*0.4; vec3 m=vec3(q.x,q.y,abs(q.z)); float body=box(q-vec3(0,0.62,0),vec3(2.1,0.3,0.86),0.2); body=smin(body,box(vec3(q.x-0.4+0.35*sign(q.x-0.4)*max(q.y-0.85,0.0),q.y-1.0,q.z),vec3(0.98,0.3,0.7),0.22),0.2); body=max(body,-(length(vec2(abs(q.x)-1.3,q.y-0.4))-0.44)); vec2 b=vec2(body,2.0);
      b=near(b,vec2(box(vec3(q.x-0.4+0.4*sign(q.x-0.4)*max(q.y-0.85,0.0),q.y-1.06,q.z),vec3(0.84,0.16,0.72),0.08),7.0)); vec3 w=vec3(abs(q.x)-1.3,q.y-0.4,m.z-0.72); b=near(b,vec2(tube(w.xzy,0.38,0.13,0.05),6.0)); b=near(b,vec2(tube((w-vec3(0,0,0.09)).xzy,0.22,0.06,0.02),4.0)); b=near(b,vec2(box(vec3(q.x+2.02,q.y-0.7,m.z-0.55),vec3(0.08,0.05,0.2),0.03),5.0)); b=near(b,vec2(box(vec3(q.x-2.05,q.y-0.74,m.z-0.5),vec3(0.05,0.04,0.28),0.02),5.4)); r=near(r,b);
      float g=(p.y+0.6-7.0*fbm(p.xz*0.04+uSeed*8.0)*smoothstep(9.0,34.0,abs(p.z)))*0.8; return near(r,vec2(g,1.2)); }
    ${plain('if(m<1.1){ c=vec3(0.045); shine=0.6; mirror=0.45*smoothstep(0.35,0.6,fbm(p.xz*0.6)); float l=step(abs(p.z-1.9),0.06)*step(0.5,fract(p.x*0.22+uTime*2.6)); c=mix(c,vec3(0.8),l); } if(m>1.5&&m<2.5){ shine=0.95; mirror=0.4; } if(m>6.5&&m<7.5) mirror=0.7; if(m>5.3&&m<5.5) glow=vec3(2.6,0.12,0.06);')}
    vec3 beams(vec3 o,vec3 d,float t){ vec3 s=vec3(0.0); for(int i=0;i<2;i++){ vec3 l=vec3(-2.12,0.7,float(i)*1.1-0.55); float a=clamp(dot(l-o,d),0.0,t+0.4); float q=length(o+d*a-l); s+=uKey*0.02/(0.012+q*q); } return s*0.6; }` },
  forest: { eye: [0, 1.5, -5.5], aim: [0, 1.7, 2], fov: 46, fog: 0.0062, far: 40, code: `
    vec2 map(vec3 p){ float g=(p.y-0.35*fbm(p.xz*0.7)+0.14)*0.8; vec2 r=vec2(g,1.0); vec2 id=floor(p.xz/2.3); vec2 o=vec2(hash2(id+uSeed),hash2(id+7.3)); vec3 q=p; q.xz=mod(p.xz,2.3)-1.15-(o-0.5)*1.1; float path=smoothstep(0.8,1.5,abs((id.x+0.5)*2.3)); q.x+=sin(p.y*0.6+o.x*6.0)*0.09; float t=length(q.xz)-(0.1+0.15*o.x)*mix(1.4,0.8,clamp(p.y*0.35,0.0,1.0))+0.012*noise(vec2(atan(q.x,q.z)*4.0,p.y*3.0)); if(path<0.5) t=0.75; r=near(r,vec2(t*0.62,6.0)); return near(r,person(p-vec3(0,0.06,-0.6),uTime*2.0)); }
    ${plain('if(m<1.5){ c=uBase*(0.4+0.9*fbm(p.xz*5.0)); } if(m>5.5&&p.y>1.95||m>5.5&&abs(p.x)>0.6) c=mix(vec3(0.06,0.05,0.04),uBase*0.5,smoothstep(0.2,0.8,n.y+0.3*noise(p.xy*3.0)));')}
    vec3 beams(vec3 o,vec3 d,float t){ float s=0.0; for(int i=0;i<14;i++){ float a=(float(i)+hash2(gl_FragCoord.xy))*0.8; if(a>t) break; vec3 p=o+d*a; vec3 q=p-uSun*(p.y/max(uSun.y,0.2)); s+=smoothstep(0.55,0.75,noise(q.xz*1.1+uTime*0.05)); } return uKey*s*0.028*(0.4+1.6*pow(max(dot(d,uSun),0.0),2.0)); }` },
  planet: { eye: [0, 0.6, -6.2], aim: [0, 0.35, 0], fov: 40, fog: 0.0, code: `
    vec2 map(vec3 p){ vec3 c=vec3(1.5,1.0,6.0); vec2 r=vec2(length(p-c)-3.2,1.0); vec3 q=p-c; q.xy*=rot(0.42); q.zy*=rot(-0.28); float a=length(q.xz); r=near(r,vec2(max(abs(q.y)-0.015,max(a-6.2,4.2-a))*0.9,4.0)); vec3 s=p-vec3(-0.9,0.28+0.06*sin(uTime*0.5),-0.8); s.xz*=rot(0.7+uTime*0.08); s.yz*=rot(0.35);
      float f=smin(box(s,vec3(0.2,0.24,0.14),0.09),ball(s-vec3(0,0.38,0),vec3(0.17,0.17,0.17)),0.05); for(int i=0;i<2;i++){ float e=float(i)*2.0-1.0; f=smin(f,limb(s,vec3(e*0.2,0.14,0),vec3(e*0.42,-0.04,-0.14),0.07,0.055),0.05); f=smin(f,limb(s,vec3(e*0.1,-0.22,0),vec3(e*0.16,-0.6,0.12*e),0.085,0.065),0.05); } r=near(r,vec2(f,8.0)); r=near(r,vec2(box(s-vec3(0,0.03,0.19),vec3(0.19,0.24,0.08),0.04),4.0)); return near(r,vec2(ball(s-vec3(0,0.385,-0.075),vec3(0.125,0.105,0.115)),7.0)); }
    ${plain('if(m<1.5){ vec3 q=n; float b=fbm(vec2(q.y*5.0+fbm(q.xz*3.0+uSeed*5.0)*1.6,uSeed*9.0+q.x)); c=mix(uBase,uAccent,b); c=mix(c,uHaze,smoothstep(0.55,0.8,fbm(q.xy*4.0+uSeed)))*0.9; shine=0.1; glow=uHaze*pow(1.0-max(dot(n,normalize(uEye-p)),0.0),3.0)*0.6; } if(m>3.5&&m<4.5&&p.z>1.0){ float a=length(p-vec3(1.5,1.0,6.0)); c=uKey*(0.3+0.7*noise(vec2(a*9.0,0.0))); } if(m>6.5&&m<7.5){ c=vec3(0.2,0.13,0.02); shine=1.0; glow=uKey*0.25; }')} ${NONE}` },
  silk: { eye: [0, 0, -3], aim: [0, 0, 0], fov: 40, fog: 0, flat: true, code: `
    vec2 map(vec3 p){ return vec2(1.0,1.0); } ${plain()} ${NONE}
    vec3 flatPicture(vec2 v){ vec2 p=v*tan(uFov*0.5)*1.5+vec2(uEye.x,uEye.y)*0.4+uSeed*11.0; float t=uTime*0.09; vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t)); vec2 r=vec2(fbm(p+3.4*q+vec2(1.7,9.2)),fbm(p+3.4*q+vec2(8.3,2.8)+t)); float f=noise(p*1.4+2.6*r)*0.7+0.3*noise(p*2.6+4.0*r); float e=0.02; vec2 z=p*1.4+2.6*r,y=p*2.6+4.0*r; float gx=(noise(z+vec2(e,0))*0.7+0.3*noise(y+vec2(e,0)))-f,gy=(noise(z+vec2(0,e))*0.7+0.3*noise(y+vec2(0,e)))-f; vec3 n=normalize(vec3(-gx,-gy,e*0.7)); float k=max(dot(n,normalize(vec3(-0.5,0.6,0.6))),0.0); vec3 c=mix(uSky,uAccent,smoothstep(0.25,0.75,f)); c=mix(c,uKey,smoothstep(0.5,0.95,r.x)*0.7); return c*(0.16+0.95*k)+uKey*pow(k,18.0)*0.65; }` },
  room: { eye: [-1.9, 1.45, -3.0], aim: [0.9, 1.15, 0.9], fov: 44, fog: 0.0016, code: `
    vec2 map(vec3 p){ vec2 r=vec2(p.y,1.0); float w=min(3.1-p.x,min(p.x+3.4,2.7-p.z)); vec3 q=p-vec3(3.1,1.75,0.4); float hole=box(q,vec3(0.5,0.95,1.15),0.02); r=near(r,vec2(max(w,-hole),8.0)); q.z=mod(q.z+0.19,0.38)-0.19; float bl=max(box(vec3(q.x,mod(p.y,0.13)-0.065,q.z),vec3(0.05,0.012,0.4),0.004),hole); r=near(r,vec2(bl*0.7,8.0)); vec3 c=p-vec3(0.35,0,0.75);
      float ch=min(box(c-vec3(0,0.42,0),vec3(0.42,0.1,0.4),0.07),box(c-vec3(0,0.84,0.4),vec3(0.42,0.42,0.09),0.07)); ch=min(ch,box(vec3(abs(c.x)-0.45,c.y-0.58,c.z),vec3(0.07,0.2,0.4),0.05)); r=near(r,vec2(ch,2.0)); r=near(r,vec2(min(tube(p-vec3(-1.1,0.5,1.1),0.34,0.03,0.01),tube(p-vec3(-1.1,0.25,1.1),0.03,0.25,0.01)),6.0)); r=near(r,vec2(tube(p-vec3(-1.1,0.92,1.1),0.2-0.16*(p.y-0.92),0.17,0.02),5.0)); r=near(r,vec2(tube(p-vec3(-1.1,0.64,1.1),0.03,0.12,0.01),4.0)); return near(r,vec2(box(p-vec3(-0.6,1.75,2.68),vec3(0.55,0.72,0.03),0.01),6.0)); }
    ${plain('if(m<1.5){ c=mix(vec3(0.2,0.11,0.06),vec3(0.3,0.18,0.1),step(0.5,fract(p.x*2.5+0.3*floor(p.z*0.6)))); shine=0.35; } if(m>7.5) c=uBase*0.85; if(m>4.5&&m<5.5) glow=vec3(1.3,0.72,0.3); if(m>5.5&&p.z>2.5) c=mix(uAccent,uSky,smoothstep(1.2,2.3,p.y+0.3*sin(p.x*4.0)));')}
    vec3 beams(vec3 o,vec3 d,float t){ vec3 l=vec3(-1.1,0.95,1.1); float a=clamp(dot(l-o,d),0.0,t); float q=length(o+d*a-l); return vec3(1.0,0.55,0.2)*0.03/(0.06+q*q); }` },
  stage: { eye: [0, 0.85, -4.6], aim: [0, 1.35, 0], fov: 46, fog: 0.004, mirror: true, code: `
    vec2 map(vec3 p){ vec2 r=vec2(p.y,1.0); vec3 q=p; q.x=abs(q.x); r=near(r,vec2(box(q-vec3(3.4,1.4,2.2),vec3(0.6,1.4,0.5),0.05),6.0)); r=near(r,vec2(max(abs(length(q.xz-vec2(0.0,1.0))-3.0)-0.04,abs(p.y-3.9)-0.06),4.0)); vec3 s=p-vec3(0.0,0.0,0.2); s.xz*=rot(3.14); r=near(r,person(s,0.6+0.4*sin(uTime*3.0))); return near(r,vec2(min(limb(p,vec3(0,0,-0.12),vec3(0,1.5,-0.16),0.018,0.014),length(p-vec3(0,1.53,-0.15))-0.045),4.0)); }
    ${plain('if(m<1.5){ c=vec3(0.03); shine=0.8; mirror=0.8; } if(m>1.5&&m<2.5) shine=0.7;')}
    vec3 beams(vec3 o,vec3 d,float t){ vec3 s=vec3(0.0); for(int i=0;i<7;i++){ float e=float(i)-3.0; vec3 a=vec3(e*0.95,4.2,2.6-abs(e)*0.2); vec3 b=normalize(vec3(-e*0.2+0.35*sin(uTime*0.8+e*1.3),-1.0,-0.55)); vec3 w=o-a; float k=dot(d,b),x=dot(d,w),y=dot(b,w),D=max(1.0-k*k,0.001); float u=max((y-k*x)/D,0.0); float m=clamp(dot(a+b*u-o,d),0.0,t); float q=length(o+d*m-(a+b*u)); float wd=0.05+u*0.09; s+=mix(uAccent,uKey,mod(float(i),2.0))*exp(-q*q/(wd*wd))*0.34/(0.7+u*0.35); } return s; }` },
  temple: { eye: [0, 1.6, -6.4], aim: [0, 1.75, 1], fov: 46, fog: 0.0026, far: 50, mirror: true, code: `
    vec2 map(vec3 p){ vec2 r=vec2(p.y,1.0); vec3 q=p; q.x=abs(q.x)-2.6; q.z=mod(q.z,3.0)-1.5; float a=atan(q.x,q.z); float c=tube(q-vec3(0,2.4,0),0.36+0.02*cos(a*14.0),2.4,0.03); c=min(c,box(q-vec3(0,0.13,0),vec3(0.55,0.13,0.55),0.03)); c=min(c,box(q-vec3(0,4.75,0),vec3(0.55,0.14,0.55),0.03)); c=min(c,box(vec3(abs(p.x)-2.6,p.y-5.2,0),vec3(0.6,0.34,90.0),0.04)); r=near(r,vec2(c*0.85,8.0)); vec3 o=p-vec3(0,2.3,7.5); r=near(r,vec2(length(o)-1.15,5.0)); return near(r,person(p-vec3(0,0,-1.0),uTime*1.8)); }
    ${plain('if(m<1.5){ c=uBase*0.4; shine=0.8; mirror=0.75; } if(m>7.5) c=uBase*(0.75+0.35*fbm(p.zy*3.0)); if(m>4.5&&m<5.5) glow=uKey*1.8;')}
    vec3 beams(vec3 o,vec3 d,float t){ vec3 l=vec3(0,2.3,7.5); float a=clamp(dot(l-o,d),0.0,t); float q=length(o+d*a-l); return uKey*0.22/(0.7+q*q); }` },
  blocks: { eye: [-2.5, 2.7, -4.1], aim: [-0.2, 1.0, 0.2], fov: 42, fog: 0.0026, code: `
    float top(vec2 id){ return floor(3.0*fbm(id*0.19+uSeed*17.0)*smoothstep(0.9,6.0,length(id-vec2(-0.5)))*2.0)*0.5+0.5; }
    vec2 map(vec3 p){ vec2 r=vec2(p.y-0.22,7.0); vec2 id=floor(p.xz); float d=9.0; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 c=id+vec2(float(i),float(j)); float h=top(c); d=min(d,box(p-vec3(c.x+0.5,h*0.5-0.5,c.y+0.5),vec3(0.488,h*0.5+0.5,0.488),0.05)); } r=near(r,vec2(d*0.9,1.0)); vec3 q=p-vec3(-0.5,0.5+0.12*abs(sin(uTime*2.6)),-0.5); q.xz*=rot(0.6); float b=min(box(q-vec3(0,0.42,0),vec3(0.17,0.22,0.1),0.03),box(q-vec3(0,0.82,0),vec3(0.16,0.16,0.16),0.03)); r=near(r,vec2(b,2.0)); return near(r,vec2(min(box(vec3(abs(q.x)-0.09,q.y-0.12,q.z),vec3(0.07,0.13,0.08),0.02),box(vec3(abs(q.x)-0.07,q.y-0.85,q.z+0.165),vec3(0.028,0.028,0.01),0.004)),6.0)); }
    ${plain('if(m<1.5){ float h=p.y; vec3 g=mix(vec3(0.86,0.74,0.46),uBase,step(0.7,h)); g=mix(g,vec3(0.5),step(2.1,h)); g=mix(g,vec3(0.95),step(2.6,h)); c=n.y>0.5?g:g*0.62; shine=0.12; } if(m>6.5){ c=uSky*0.5; shine=0.9; }')} ${NONE}` },
} satisfies Record<string, World>;
export type WorldId = keyof typeof WORLDS;

export function fragmentFor(id: WorldId): string {
  const w: World = WORLDS[id];
  return `${HEAD}\n#define FAR ${(w.far ?? 38).toFixed(1)}\n#define STEPS ${w.steps ?? 96}\n${w.mirror ? '#define MIRROR\n' : ''}${w.flat ? '#define FLAT\n' : ''}${w.code}\n${TAIL}`;
}
