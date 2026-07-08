import { useRef, useEffect, useState } from 'react';
import { Renderer, Program, Triangle, Mesh } from 'ogl';
import './LightRays.css';

const DEFAULT_COLOR = '#ffffff';

const hexToRgb = hex => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return m ? [parseInt(m[1],16)/255, parseInt(m[2],16)/255, parseInt(m[3],16)/255] : [1,1,1];
};

const getAnchorAndDir = (origin, w, h) => {
  const outside = 0.2;
  switch (origin) {
    case 'top-left':    return { anchor:[0,-outside*h],          dir:[0,1]  };
    case 'top-right':   return { anchor:[w,-outside*h],          dir:[0,1]  };
    case 'left':        return { anchor:[-outside*w,0.5*h],      dir:[1,0]  };
    case 'right':       return { anchor:[(1+outside)*w,0.5*h],   dir:[-1,0] };
    case 'bottom-left': return { anchor:[0,(1+outside)*h],       dir:[0,-1] };
    case 'bottom-center':return{ anchor:[0.5*w,(1+outside)*h],   dir:[0,-1] };
    case 'bottom-right':return { anchor:[w,(1+outside)*h],       dir:[0,-1] };
    default:            return { anchor:[0.5*w,-outside*h],      dir:[0,1]  };
  }
};

const VERT = `attribute vec2 position;varying vec2 vUv;void main(){vUv=position*0.5+0.5;gl_Position=vec4(position,0.0,1.0);}`;

const FRAG = `precision highp float;
uniform float iTime;uniform vec2 iResolution;uniform vec2 rayPos;uniform vec2 rayDir;
uniform vec3 raysColor;uniform float raysSpeed;uniform float lightSpread;uniform float rayLength;
uniform float pulsating;uniform float fadeDistance;uniform float saturation;
uniform vec2 mousePos;uniform float mouseInfluence;uniform float noiseAmount;uniform float distortion;
varying vec2 vUv;
float noise(vec2 st){return fract(sin(dot(st.xy,vec2(12.9898,78.233)))*43758.5453123);}
float rayStrength(vec2 src,vec2 refDir,vec2 coord,float sA,float sB,float spd){
  vec2 s2c=coord-src;vec2 dn=normalize(s2c);float ca=dot(dn,refDir);
  float da=ca+distortion*sin(iTime*2.0+length(s2c)*0.01)*0.2;
  float sf=pow(max(da,0.0),1.0/max(lightSpread,0.001));
  float dist=length(s2c);float maxD=iResolution.x*rayLength;
  float lf=clamp((maxD-dist)/maxD,0.0,1.0);
  float ff=clamp((iResolution.x*fadeDistance-dist)/(iResolution.x*fadeDistance),0.5,1.0);
  float pulse=pulsating>0.5?(0.8+0.2*sin(iTime*spd*3.0)):1.0;
  float bs=clamp((0.45+0.15*sin(da*sA+iTime*spd))+(0.3+0.2*cos(-da*sB+iTime*spd)),0.0,1.0);
  return bs*lf*ff*sf*pulse;
}
void mainImage(out vec4 fc,in vec2 fragCoord){
  vec2 coord=vec2(fragCoord.x,iResolution.y-fragCoord.y);
  vec2 frd=rayDir;
  if(mouseInfluence>0.0){vec2 mp=mousePos*iResolution.xy;vec2 md=normalize(mp-rayPos);frd=normalize(mix(rayDir,md,mouseInfluence));}
  vec4 r1=vec4(1.0)*rayStrength(rayPos,frd,coord,36.2214,21.11349,1.5*raysSpeed);
  vec4 r2=vec4(1.0)*rayStrength(rayPos,frd,coord,22.3991,18.0234,1.1*raysSpeed);
  fc=r1*0.5+r2*0.4;
  if(noiseAmount>0.0){float n=noise(coord*0.01+iTime*0.1);fc.rgb*=(1.0-noiseAmount+noiseAmount*n);}
  float b=1.0-(coord.y/iResolution.y);fc.x*=0.1+b*0.8;fc.y*=0.3+b*0.6;fc.z*=0.5+b*0.5;
  if(saturation!=1.0){float g=dot(fc.rgb,vec3(0.299,0.587,0.114));fc.rgb=mix(vec3(g),fc.rgb,saturation);}
  fc.rgb*=raysColor;
}
void main(){vec4 c;mainImage(c,gl_FragCoord.xy);gl_FragColor=c;}`;

const LightRays = ({
  raysOrigin='top-center', raysColor=DEFAULT_COLOR, raysSpeed=1, lightSpread=1,
  rayLength=2, pulsating=false, fadeDistance=1.0, saturation=1.0,
  followMouse=true, mouseInfluence=0.1, noiseAmount=0.0, distortion=0.0, className=''
}) => {
  const containerRef = useRef(null);
  const uniformsRef = useRef(null);
  const rendererRef = useRef(null);
  const mouseRef = useRef({x:0.5,y:0.5});
  const smoothMouseRef = useRef({x:0.5,y:0.5});
  const animRef = useRef(null);
  const cleanupRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const obs = new IntersectionObserver(e=>{setVisible(e[0].isIntersecting);},{threshold:0.1});
    if(containerRef.current) obs.observe(containerRef.current);
    return ()=>obs.disconnect();
  },[]);

  useEffect(() => {
    if(!visible||!containerRef.current) return;
    if(cleanupRef.current){cleanupRef.current();cleanupRef.current=null;}
    const init = async () => {
      if(!containerRef.current) return;
      await new Promise(r=>setTimeout(r,10));
      if(!containerRef.current) return;
      const renderer = new Renderer({dpr:Math.min(window.devicePixelRatio,2),alpha:true});
      rendererRef.current = renderer;
      const gl = renderer.gl;
      gl.canvas.style.width='100%'; gl.canvas.style.height='100%';
      while(containerRef.current.firstChild) containerRef.current.removeChild(containerRef.current.firstChild);
      containerRef.current.appendChild(gl.canvas);
      const uniforms = {
        iTime:{value:0}, iResolution:{value:[1,1]}, rayPos:{value:[0,0]}, rayDir:{value:[0,1]},
        raysColor:{value:hexToRgb(raysColor)}, raysSpeed:{value:raysSpeed}, lightSpread:{value:lightSpread},
        rayLength:{value:rayLength}, pulsating:{value:pulsating?1.0:0.0}, fadeDistance:{value:fadeDistance},
        saturation:{value:saturation}, mousePos:{value:[0.5,0.5]}, mouseInfluence:{value:mouseInfluence},
        noiseAmount:{value:noiseAmount}, distortion:{value:distortion}
      };
      uniformsRef.current = uniforms;
      const geometry = new Triangle(gl);
      const program = new Program(gl,{vertex:VERT,fragment:FRAG,uniforms});
      const mesh = new Mesh(gl,{geometry,program});
      const resize = () => {
        if(!containerRef.current||!renderer) return;
        renderer.dpr=Math.min(window.devicePixelRatio,2);
        const {clientWidth:wC,clientHeight:hC}=containerRef.current;
        renderer.setSize(wC,hC);
        const w=wC*renderer.dpr, h=hC*renderer.dpr;
        uniforms.iResolution.value=[w,h];
        const {anchor,dir}=getAnchorAndDir(raysOrigin,w,h);
        uniforms.rayPos.value=anchor; uniforms.rayDir.value=dir;
      };
      const loop = t => {
        if(!rendererRef.current||!uniformsRef.current) return;
        uniforms.iTime.value=t*0.001;
        if(followMouse&&mouseInfluence>0){
          const s=0.92;
          smoothMouseRef.current.x=smoothMouseRef.current.x*s+mouseRef.current.x*(1-s);
          smoothMouseRef.current.y=smoothMouseRef.current.y*s+mouseRef.current.y*(1-s);
          uniforms.mousePos.value=[smoothMouseRef.current.x,smoothMouseRef.current.y];
        }
        try { renderer.render({scene:mesh}); animRef.current=requestAnimationFrame(loop); }
        catch(e) { return; }
      };
      window.addEventListener('resize',resize);
      resize();
      animRef.current=requestAnimationFrame(loop);
      cleanupRef.current=()=>{
        if(animRef.current){cancelAnimationFrame(animRef.current);animRef.current=null;}
        window.removeEventListener('resize',resize);
        try{const l=renderer.gl.getExtension('WEBGL_lose_context');if(l)l.loseContext();}catch(e){}
        rendererRef.current=null; uniformsRef.current=null;
      };
    };
    init();
    return ()=>{if(cleanupRef.current){cleanupRef.current();cleanupRef.current=null;}};
  },[visible,raysOrigin,raysColor,raysSpeed,lightSpread,rayLength,pulsating,fadeDistance,saturation,followMouse,mouseInfluence,noiseAmount,distortion]);

  useEffect(()=>{
    const handleMouseMove=e=>{
      if(!containerRef.current||!rendererRef.current) return;
      const rect=containerRef.current.getBoundingClientRect();
      mouseRef.current={x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height};
    };
    if(followMouse){window.addEventListener('mousemove',handleMouseMove);return()=>window.removeEventListener('mousemove',handleMouseMove);}
  },[followMouse]);

  return <div ref={containerRef} className={`light-rays-container ${className}`.trim()} />;
};

export default LightRays;
