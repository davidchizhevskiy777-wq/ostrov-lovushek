// Общие вещи: материалы, свет, туман, тени. Весь свет в игре считается здесь, одинаково для травы, деревьев, камня и дома.
import * as T from 'three';

export const NL = 8; // сколько тёплых огней светит одновременно
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function vnoise(x, z) { const a = Math.floor(x), b = Math.floor(z); let u = x - a, v = z - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const p = hash(a, b), q = hash(a + 1, b), r = hash(a, b + 1), s = hash(a + 1, b + 1); return p + (q - p) * u + (r - p + (p - q - r + s) * u) * v; }
export function fbm(x, z, o = 4) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += vnoise(x, z) * a; t += a; a *= .5; const n = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = n; } return s / t; }

const v3 = (...a) => new T.Vector3(...a), v4 = (...a) => new T.Vector4(...a), val = value => ({ value });
export const U = {
  uT: val(0), uWind: val(v4(.8, .6, 1, 0)), uSun: val(v3(0, 1, 0)), uSunC: val(v3(1, 1, 1)), uSkyA: val(v3()), uGndA: val(v3()), uFogC: val(v3()), uFogS: val(v3()), uFog: val(v4(.004, .05, 0, 1)),
  uWet: val(0), uRain: val(0), uNight: val(0), uSM: val(null), uSMat: val(new T.Matrix4()), uSMp: val(v4(1 / 2048, .05, 1, 0)), uLP: val(Array.from({ length: NL }, () => v4(0, -999, 0, 1))), uLC: val(Array.from({ length: NL }, () => v3())),
  uHM: val(null), uMM: val(null), uHB: val(v4()), uNz: val(null), uPl: val(v3()), uRefl: val(null), uRes: val(v4(1, 1, 1, 1)), uEye: val(v3()), uGlow: val(0), uLS: val(0), uGT: val(v3(1, 1, 1)), uM2: val(null),
};

export const LIB = /* glsl */`
#define NL ${NL}
uniform float uT,uWet,uRain,uNight,uGlow,uLS;float gLS=1.;uniform vec4 uWind,uFog,uSMp,uHB,uRes;uniform vec3 uSun,uSunC,uSkyA,uGndA,uFogC,uFogS,uPl,uEye,uGT;
uniform highp sampler2DShadow uSM;uniform mat4 uSMat;uniform vec4 uLP[NL];uniform vec3 uLC[NL];uniform sampler2D uHM,uMM,uNz,uM2;
float sat(float x){return clamp(x,0.,1.);}
// яркость пишем в сжатом виде: тогда сглаживание краёв (MSAA) не ломается на границе тёмного и солнечного
vec3 enc(vec3 c){c=max(c,vec3(0.));return sqrt(c/(1.+max(c.r,max(c.g,c.b))));}
vec3 dec(vec3 e){vec3 y=min(e*e,vec3(1.));return y/max(1.-max(y.r,max(y.g,y.b)),.045);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 huv(vec2 p){return (p-uHB.xy)*uHB.z;}
float hAt(vec2 p){return texture2D(uHM,huv(p)).r;}
float sh1(vec3 wp){vec4 s=uSMat*vec4(wp,1.);vec3 c=s.xyz/s.w;if(c.x<0.||c.y<0.||c.x>1.||c.y>1.||c.z>1.||s.w<0.)return 1.;return texture(uSM,vec3(c.xy,c.z-uSMp.w));}
float shadow(vec3 wp,vec3 n,vec2 fc){vec4 s=uSMat*vec4(wp+n*uSMp.y,1.);if(s.w<0.)return 1.;vec3 c=s.xyz/s.w;vec2 e=abs(c.xy-.5)*2.;float ed=max(e.x,e.y);if(ed>1.||c.z>1.)return 1.;
c.z-=uSMp.w;float X=1./uSMp.x,T=uSMp.x*max(1.,uSMp.z*.75);vec2 uv=c.xy*X,b=floor(uv+.5),f=uv+.5-b;b=(b-.5)*uSMp.x;float r;
#ifdef SOFT4
vec2 w0=3.-2.*f,w1=1.+2.*f,a0=(2.-f)/w0-1.,a1=f/w1+1.;r=w0.x*w0.y*texture(uSM,vec3(b+a0*T,c.z))+w1.x*w0.y*texture(uSM,vec3(b+vec2(a1.x,a0.y)*T,c.z))+w0.x*w1.y*texture(uSM,vec3(b+vec2(a0.x,a1.y)*T,c.z))+w1.x*w1.y*texture(uSM,vec3(b+a1*T,c.z));r/=16.;
#else
vec2 w0=4.-3.*f,w2=1.+3.*f,a0=(3.-2.*f)/w0-2.,a1=(3.+f)/7.,a2=f/w2+2.;
r=w0.x*w0.y*texture(uSM,vec3(b+a0*T,c.z))+7.*w0.y*texture(uSM,vec3(b+vec2(a1.x,a0.y)*T,c.z))+w2.x*w0.y*texture(uSM,vec3(b+vec2(a2.x,a0.y)*T,c.z));
r+=w0.x*7.*texture(uSM,vec3(b+vec2(a0.x,a1.y)*T,c.z))+49.*texture(uSM,vec3(b+a1*T,c.z))+w2.x*7.*texture(uSM,vec3(b+vec2(a2.x,a1.y)*T,c.z));
r+=w0.x*w2.y*texture(uSM,vec3(b+vec2(a0.x,a2.y)*T,c.z))+7.*w2.y*texture(uSM,vec3(b+vec2(a1.x,a2.y)*T,c.z))+w2.x*w2.y*texture(uSM,vec3(b+a2*T,c.z));r/=144.;
#endif
return mix(r,1.,smoothstep(.86,1.,ed));}
vec3 lamps(vec3 wp,vec3 n,vec3 v,float ro,float wrap,float sp){vec3 c=vec3(0.);for(int i=0;i<NL;i++){vec3 d=uLP[i].xyz-wp;float q=dot(d,d),R=uLP[i].w;if(q>R*R)continue;float w=1.-q/(R*R);float at=w*w/(1.+q*.55);vec3 l=d*inversesqrt(q+1e-4);float nl=wrap<0.?0.:sat((dot(n,l)+wrap)/(1.+wrap));float s=0.;if(sp>0.){vec3 h=normalize(l+v);float a=ro*ro+.002,k=sat(dot(n,h));k=k*k*(a*a-1.)+1.;s=sp*min(a*a/(k*k*4.),24.)*sat(dot(n,l)*4.);}c+=uLC[i]*at*(nl+s)*(i==0?gLS:1.);}return c;}
// a цвет, ro шероховатость, ao затенение, tr просвечивание на солнце, sp блеск
vec3 shade(vec3 a,vec3 n,vec3 v,vec3 wp,float ro,float ao,vec3 tr,float sp,float shd){
vec3 c=a*mix(uGndA,uSkyA,n.y*.5+.5)*ao;float nl=dot(n,uSun);vec3 sc=uSunC*shd;
c+=a*sc*sat(nl)*mix(1.,ao,.35);c+=tr*sc*(sat(-nl*.6+.25)*.55+pow(sat(dot(-v,uSun)),5.)*1.5)*ao;
if(sp>0.){vec3 h=normalize(uSun+v);float al=ro*ro+.002,k=sat(dot(n,h));k=k*k*(al*al-1.)+1.;float f=sp+(1.-sp)*pow(1.-sat(dot(v,h)),5.);c+=sc*f*min(al*al/(k*k*4.),30.)*sat(nl*3.);c+=mix(uGndA,uSkyA,reflect(-v,n).y*.5+.5)*ao*(1.-ro)*(sp+(1.-sp)*pow(1.-sat(dot(n,v)),5.))*.8;}
c+=a*lamps(wp,n,v,ro,.25,sp/max(.05,dot(a,vec3(.33))))*mix(1.,ao,.7);return c;}
vec3 fogIt(vec3 c,vec3 wp){vec3 d=wp-uEye;float L=length(d);vec3 v=d/max(L,1e-3);float b=uFog.y,dy=d.y*b;float t=abs(dy)<1e-3?1.:(1.-exp(-dy))/dy;float od=uFog.x*L*(.35+.65*exp(-clamp((uEye.y-uFog.z)*b,-2.,20.))*t);
float f=(1.-exp(-od))*uFog.w;float s=sat(dot(v,uSun));vec3 fc=uFogC+uFogS*(pow(s,5.)*.55+pow(s,28.)*.6);return mix(c,fc,f);}
#ifdef FRAG
vec3 nmap(vec3 t,vec3 n,vec3 p,vec2 uv,float k){vec3 q0=dFdx(p),q1=dFdy(p);vec2 s0=dFdx(uv),s1=dFdy(uv);vec3 a=cross(q1,n),b=cross(n,q0);vec3 tg=a*s0.x+b*s1.x,bt=a*s0.y+b*s1.y;float m=max(dot(tg,tg),dot(bt,bt));float s=m==0.?0.:inversesqrt(m);t=t*2.-1.;t.xy*=k;return normalize(tg*t.x*s+bt*t.y*s+n*t.z);}
#endif
vec3 windV(vec3 wp,float k,float ph){float g=texture2D(uNz,wp.xz*.012-uWind.xy*uT*.035).r;float a=uT*1.7+ph+dot(wp.xz,vec2(.21,.17));return vec3(uWind.x,0.,uWind.y)*(k*uWind.z*(g*1.5-.35+sin(a)*.22+sin(a*2.3+ph)*.1));}
float rip(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i),q=fract(t*1.1+h);vec2 o=(vec2(h21(i+7.3),h21(i+3.1))-.5)*.5;float d=length(f-o);return sin((d-q*.42)*48.)*smoothstep(.07,.0,abs(d-q*.42))*(1.-q);}
vec2 ripN(vec2 p){float e=.02,t=uT;float a=rip(p,t)+rip(p*1.7+3.7,t*1.13+.4);float b=rip(p+vec2(e,0.),t)+rip((p+vec2(e,0.))*1.7+3.7,t*1.13+.4);float c=rip(p+vec2(0.,e),t)+rip((p+vec2(0.,e))*1.7+3.7,t*1.13+.4);return vec2(b-a,c-a);}
`;

const texL = new Map(); let texTotal = 0, texDone = 0; export const texProgress = () => texTotal ? texDone / texTotal : 0;
export function tex(src, { srgb = false, clampS = false, aniso = 8, pre = false } = {}) {
  if (texL.has(src)) return texL.get(src); const t = new T.Texture(), im = new Image(); texTotal++; t.wrapS = t.wrapT = clampS ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.premultiplyAlpha = pre;
  t.userData.ready = new Promise(ok => { im.onload = () => { t.image = im; t.needsUpdate = true; texDone++; ok(); }; im.onerror = () => { texDone++; ok(); }; }); im.src = src; texL.set(src, t); return t;
}
export const texReady = () => Promise.all([...texL.values()].map(t => t.userData.ready));

// Универсальный материал. Возможности включаются флагами, поэтому программ немного и они похожи.
export function mat(o = {}) {
  const d = {}, u = { ...U, uCol: val(new T.Color(o.color ?? '#ffffff')), uP: val(v4(o.rough ?? .9, o.spec ?? .03, o.nk ?? 1, o.wetK ?? 1)), uEm: val(new T.Color(o.emissive ?? '#000000')) };
  if (o.map) { d.MAP = 1; u.uMap = val(o.map); } if (o.nmap) { d.NMAP = 1; u.uNm = val(o.nmap); } if (o.uvs) { d.UVS = o.uvs.toFixed(3); } if (o.moss) { d.MOSS = o.moss.toFixed(2); u.uMoss = val(o.mossMap); } if (o.tri) d.TRI = o.tri.toFixed(3);
  if (o.leaf) d.LEAF = o.leaf.toFixed(2); if (o.leaf || o.soft4) d.SOFT4 = 1; if (o.vcol) d.VCOL = 1; if (o.tint) d.TINT = 1; if (o.sway) d.SWAY = o.sway.toFixed(2); if (o.emissive) d.EMIS = 1; if (o.flat) d.FLATS = 1; if (o.defs) Object.assign(d, o.defs); if (o.uni) Object.assign(u, o.uni);
  const vs = depth => `${LIB}
varying vec2 vUv;varying vec3 vW,vN;varying vec4 vC;varying float vF;
#ifdef TINT
attribute vec4 aI;varying vec4 vI;
#endif
#include <skinning_pars_vertex>
${o.vpars || ''}
void main(){vUv=uv;vC=vec4(1.);vF=0.;
#ifdef VCOL
vC=color;
#endif
#ifdef TINT
vI=aI;
#endif
vec3 transformed=position,objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
mat4 M=modelMatrix;
#ifdef USE_INSTANCING
M=M*instanceMatrix;
#endif
${o.vlocal || ''}
vec4 wp=M*vec4(transformed,1.);vN=normalize(mat3(M)*objectNormal);
#ifdef SWAY
{float k=vC.a;vec3 o=vec3(M[3]);float hh=max(0.,wp.y-o.y);wp.xyz+=windV(vec3(o.x,0.,o.z),hh*hh*.0011*SWAY,o.x);
#ifdef LEAF
float ph=dot(position,vec3(7.1,3.3,5.7));float g=texture2D(uNz,wp.xz*.03-uWind.xy*uT*.06).r;wp.xyz+=k*SWAY*uWind.z*(.35+g)*vec3(sin(uT*2.1+ph),.7*sin(uT*2.7+ph*1.7),cos(uT*1.9+ph))*.075;
#endif
}
#endif
${o.vworld || ''}
vW=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;
  const alpha = `
#ifdef LEAF
vec4 tx=texture2D(uMap,vUv);vec2 dx=dFdx(vUv*2048.),dy=dFdy(vUv*2048.);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));float al=tx.a*(1.+lod*.28);`;
  const fs = `#define FRAG
${LIB}
varying vec2 vUv;varying vec3 vW,vN;varying vec4 vC;varying float vF;uniform vec3 uCol,uEm;uniform vec4 uP;
#ifdef TINT
varying vec4 vI;
#endif
#ifdef MAP
uniform sampler2D uMap;
#endif
#ifdef NMAP
uniform sampler2D uNm;
#endif
#ifdef MOSS
uniform sampler2D uMoss;
#endif
${o.fpars || ''}
void main(){vec2 uv=vUv;
#ifdef UVS
uv*=UVS;
#endif
vec3 v=normalize(uEye-vW),n=normalize(vN);
#ifdef FLATS
n=normalize(cross(dFdx(vW),dFdy(vW)));
#endif
#ifndef LEAF
if(!gl_FrontFacing)n=-n;
#endif
vec3 g0=n;float A=1.,ro=uP.x,sp=uP.y,ao=vC.a;vec3 a=uCol*vC.rgb,tr=vec3(0.);${alpha}
A=sat((al-.5)/max(fwidth(al),1e-4)+.5)*smoothstep(.55,1.5,length(uEye-vW));if(A<.02)discard;a*=tx.rgb;
#ifdef TINT
a*=vI.rgb;
#endif
tr=a*vec3(1.25,1.15,.45)*LEAF;
#elif defined(TRI)
vec3 b=pow(abs(n),vec3(4.));b/=b.x+b.y+b.z;vec3 q=vW*TRI;a*=texture2D(uMap,q.zy).rgb*b.x+texture2D(uMap,q.xz).rgb*b.y+texture2D(uMap,q.xy).rgb*b.z;
#ifdef NMAP
{vec3 x=texture2D(uNm,q.zy).xyz*2.-1.,y=texture2D(uNm,q.xz).xyz*2.-1.,z=texture2D(uNm,q.xy).xyz*2.-1.;n=normalize(n+uP.z*(vec3(0.,x.y,x.x)*b.x+vec3(y.x,0.,y.y)*b.y+vec3(z.x,z.y,0.)*b.z));}
#endif
#else
#ifdef MAP
a*=texture2D(uMap,uv).rgb;
#endif
#ifdef TINT
a*=vI.rgb;
#endif
#ifdef NMAP
n=nmap(texture2D(uNm,uv).xyz,n,vW,uv,uP.z);
#endif
#endif
#ifdef MOSS
{float ms=texture2D(uNz,vW.xz*.11+vW.y*.07).g*.5+texture2D(uNz,vW.xz*.6+vW.y*.4).g*.5;float m=smoothstep(.52,.72,ms*.7+n.y*.42*MOSS+(MOSS-1.)*.3);vec3 mc=texture2D(uMoss,(vW.xz+vW.y*.7)*1.3).rgb*vec3(.42,.72,.2);a=mix(a,mc,m*.85);tr+=mc*.15*m;}
#endif
${o.frag || ''}
#ifndef LEAF
{float w=uWet*uP.w*smoothstep(-.6,.5,g0.y+.3);a*=mix(1.,.5,w);ro=mix(ro,.32,w);sp=mix(sp,.05,w);}
#else
{float w=uWet*uP.w;a*=mix(1.,.72,w);sp=mix(0.,.02,w);ro=.45;}
#endif
float sd=uSunC.r+uSunC.b+uLS>.002?shadow(vW,g0,gl_FragCoord.xy):0.;gLS=mix(1.,sd,uLS);vec3 c=shade(a,n,v,vW,ro,ao,tr,sp,sd);
#ifdef EMIS
c+=uEm*vC.rgb;
#endif
${o.post || ''}
gl_FragColor=vec4(enc(fogIt(c,vW)),A);}`;
  const m = new T.ShaderMaterial({ defines: d, uniforms: u, vertexShader: vs(), fragmentShader: fs, side: o.side ?? (o.leaf ? T.DoubleSide : T.FrontSide), vertexColors: !!o.vcol }); m.alphaToCoverage = !!o.leaf;
  // вариант только для карты теней
  const dd = { ...d }; for (const k of ['NMAP', 'MOSS', 'EMIS', 'TINT', 'TRI', 'FLATS']) delete dd[k]; if (!o.leaf) delete dd.MAP;
  m.userData.depth = new T.ShaderMaterial({ defines: dd, uniforms: u, vertexShader: vs(), fragmentShader: o.leaf ? `uniform sampler2D uMap;varying vec2 vUv;void main(){vec2 dx=dFdx(vUv*2048.),dy=dFdy(vUv*2048.);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));if(texture2D(uMap,vUv).a*(1.+lod*.2)<.5)discard;gl_FragColor=vec4(1.);}` : 'void main(){gl_FragColor=vec4(1.);}', side: T.DoubleSide, vertexColors: !!o.vcol, colorWrite: false });
  return m;
}
