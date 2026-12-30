import * as T from './vendor/build/three.module.min.js'
const turbulence=`
float rnd(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1431,.1317,.157));
 a+=dot(a,a.yzx+31.23);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 q=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(rnd(q),rnd(q+vec2(1,0)),f.x),mix(rnd(q+vec2(0,1)),rnd(q+vec2(1,1)),f.x),f.y);
}
float wisps(vec2 p){
  return .516*noise(p)+.261*noise(2.2*p)+.148*noise(4.6*p)+.075*noise(11.9*p);
}`
export const skyFrag=`
varying vec3 ray;
uniform float dusk;
uniform float gala;
uniform vec3 sources[8];
uniform vec3 flashes[8];
${turbulence}
void main(){
 vec3 v=normalize(ray);
 float elev=smoothstep(-.13,.22,v.y);
 vec3 day=mix(vec3(.934,.939,1.073),vec3(.158,.386,.987),elev);
 vec3 eve=mix(vec3(.602,.16,.175),vec3(.005,.026,.136),smoothstep(-.133,.038,v.y));
 vec3 c=mix(day,eve,dusk);
 vec3 sun=normalize(vec3(.659,mix(-.013,-.044,dusk),-.753));
 float f=distance(v,sun);
 float edge=1.-smoothstep(.013,.475,f);
 vec3 light=mix(vec3(1.971,.812,.209),vec3(1.169,.304,.163),dusk);
 c=mix(c,light,edge*.87);
 vec2 uv=vec2(atan(v.z,v.x)*18.,v.y*54.);
 float cloud=smoothstep(.472,.813,wisps(uv+vec2(9.*noise(uv*.145),.32)));
 c=mix(c,mix(vec3(1.13,1.082,.989),vec3(.096,.096,.297),dusk)+light*.75*edge,cloud*.834);
 c+=light*(.71*(1.-smoothstep(.02,.192,f))+15.*(1.-smoothstep(.011,.0125,f)));
 if(gala>.0001){
   vec3 midnight=mix(vec3(.071,.043,.12),vec3(.002,.006,.039),smoothstep(-.08,.151,v.y));
   midnight+=vec3(.021,.025,.064)*cloud*(1.-smoothstep(.145,.408,v.y));
   vec2 cell=uv*vec2(12.,4.);
   float id=rnd(floor(cell));
   vec2 shift=vec2(rnd(floor(cell)+.79),rnd(floor(cell)+2.86))-.5;
   float star=smoothstep(.976,1.,id)*(1.-smoothstep(.015,.215,length(fract(cell)-.5-shift*.576)));
   midnight+=vec3(.36,.428,.51)*star*smoothstep(-.03,.12,v.y);
   for(int i=0;i<8;i++){
     vec3 a=normalize(sources[i]-cameraPosition);
     float d=1.-clamp(dot(a,v),-.999,1.);
     midnight+=flashes[i]*(.006+.027*cloud)*exp(-26.*d);
   }
   c=mix(c,midnight,gala);
 }
 gl_FragColor=vec4(c,1.);
}`
export const waterFrag=`
varying vec3 w;
uniform float t;
uniform float dusk;
uniform float gala;
uniform vec3 sources[8];
uniform vec3 flashes[8];
${turbulence}
void main(){
 vec2 p=w.xz;vec2 q=p*vec2(1.142,3.537);
 vec3 v=normalize(cameraPosition-w);
 float n=noise(q+vec2(0,t*.256));
 float n2=noise(q*2.453+vec2(.35*t,-.421*t));
 float h=.52*n+.283*n2+.222*noise(q*5.81+vec2(t*.228,t*.57));
 vec3 c=mix(vec3(.005,.076,.171),vec3(.009,.49,.473),smoothstep(.161,.825,h));
 c*=mix(vec3(1.),vec3(.422,.268,.428),dusk);
 float fresnel=pow(1.-clamp(v.y,0.,1.),4.);
 c+=mix(vec3(.111,.239,.298),vec3(.042,.059,.119),dusk)*fresnel;
 float crest=smoothstep(.767,.962,h);
 float line=max(abs(p.x)-26.,abs(p.y-6.6)-16.03);
 float foam=(1.-smoothstep(.02,1.669,line+n*.361))*smoothstep(.369,.624,h+sin(line*11.-t*1.17)*.115);
 vec2 normal=normalize(v.xz+vec2(.0001));
 float trail=pow(max(0.,dot(normal,normalize(vec2(-.614,.789)))),33.);
 float sparkle=smoothstep(.628,.93,h+.141*noise(q*9.31+t*.263));
 float flash=smoothstep(.705,.98,noise(q*vec2(4.63,8.997)+vec2(.2,t*.5)));
 c+=vec3(1.,.687,.389)*trail*(sparkle*2.2+flash*4.1+.157)*mix(1.,.65,dusk);
 c+=vec3(.65,.872,.91)*(foam*.814+crest*1.199+flash*.102)*mix(1.,.411,dusk);
 c*=.831+.195*noise(p*.72);
 vec3 haze=mix(vec3(.447,.602,.846),vec3(.062,.103,.218),dusk);
 c=mix(c,haze,smoothstep(42.,238.,length(p))*.917);
 if(gala>.0001){
   c*=mix(vec3(1.),vec3(.174,.337,.587),gala);
   c+=vec3(.003,.034,.04)*gala*(1.-smoothstep(12.,28.,line));
   c=mix(c,vec3(.053,.036,.111),gala*smoothstep(64.,491.,length(p)));
   vec3 reflections=vec3(0.);
   for(int i=0;i<8;i++){
     vec3 light=normalize(sources[i]-w);
     vec2 angle=normalize(light.xz+vec2(.0001))+normal;
     float slope=length(angle)+.169*(h-.5);
     float streak=exp(-slope*slope*86.);
     float tilt=abs(v.y-light.y);
     reflections+=flashes[i]*(streak*(.16+.84*exp(-2.65*tilt)));
   }
   c+=reflections*gala*(1.-smoothstep(90.,222.,length(p)))*(.029+smoothstep(.45,.76,h)*.37+sparkle+2.1*flash);
 }
 gl_FragColor=vec4(c,1.);
}`
// Half-float scene framebuffer. Depth-aware contact shade and focus falloff,
// plus small highlights taken only from the live frame's own mip pyramid.
const fragment=`
varying vec2 vUv;
uniform sampler2D colorMap;
uniform sampler2D depthMap;
uniform vec2 px;
uniform vec2 range;
uniform float focal;
uniform float aperture;
uniform float heightAtOne;
uniform float festival;
uniform vec4 room;
uniform vec3 lampDir;
uniform mat3 orientation;
uniform vec3 eye;
uniform float performanceShot;
uniform float twilight;
float viewZ(vec2 p){
 float d=texture2D(depthMap,p).x;
 return range.x*range.y/(range.y-d*(range.y-range.x));
}
// Integrate the length of the view ray that lies in the shaft of light
// entering the modelled window. The depth buffer stops it at any occluder.
vec3 windowScatter(vec3 col,vec2 uv,float z){
 vec3 dir=orientation*vec3((uv-.5)*heightAtOne*vec2(px.y/px.x,1.),-1.);
 vec3 origin=eye+vec3(room.x,0.,0.);
 origin.yz+=origin.x*lampDir.yx;
 dir.yz+=dir.x*lampDir.yx;
 vec3 inv=1./(dir+vec3(.000013));
 vec3 a=(vec3(.04,1.04,-1.02)-origin)*inv;
 vec3 b=(vec3(2.*room.x,room.z-.93,1.02)-origin)*inv;
 vec3 lo=min(a,b),hi=max(a,b);
 float entry=max(0.,max(lo.x,max(lo.y,lo.z)));
 float end=min(z,min(hi.x,min(hi.y,hi.z)));
 float path=max(0.,end-entry);
 vec3 centre=origin+dir*((entry+end)*.5);
 float stripe=smoothstep(.013,.126,abs(mod(centre.z+.28,.56)-.28));
 float openFrame=smoothstep(0.,.44,min(1.02-abs(centre.z),min(centre.y-1.04,room.z-.93-centre.y)));
 float opticalDepth=path*.031*lampDir.z*exp(-.215*max(0.,centre.x))*(.82+.18*stripe)*openFrame;
 vec3 shaft=mix(vec3(1.07,.876,.629),vec3(.33,.576,1.12),twilight);
 return mix(col,shaft,min(.18,1.-exp(-opticalDepth)));
}
void main(){
 vec2 p=vUv;
 float z=viewZ(p);
 float blur=smoothstep(aperture*.57,aperture*2.83,abs(z-focal));
 if(z>range.y*.95)blur*=1.-festival;
 float stepWorld=z*px.y*heightAtOne;
 float radius=clamp(.243/stepWorld,5.,max(38.,.033/px.y));
 vec3 col=texture2D(colorMap,p).rgb;
 float dark=0.;
 // Paired samples reject flat slopes. Falloff is in scene units.
 if(z<focal+28.){
  vec2 dir=vec2(.894,.448);
  for(int i=0;i<AO_PAIRS;i++){
    float r=(.061+float(i)*(.891/float(AO_PAIRS)))*radius;
    vec2 offset=dir*r*px;
    float a=z-viewZ(p+offset),b=z-viewZ(p-offset);
    vec2 delta=vec2(a,b)/max(stepWorld*r,.0001);
    vec2 ao=delta*inversesqrt(delta*delta+1.);
    vec2 fade=1.-smoothstep(vec2(.052),vec2(.296),abs(vec2(a,b)));
    float horizon=max(0.,dot(ao,fade)-.088);
    dark+=horizon*(1.045/float(AO_PAIRS));
    dir=mat2(.36236,.93204,-.93204,.36236)*dir;
  }
 }
 if(blur>.013){
   float scale=clamp(1./(px.y*980.),.62,2.3);
   vec3 avg=textureLod(colorMap,p,blur*(1.69+max(0.,log2(scale)))).rgb;
   #if AO_PAIRS >= 11
   if(performanceShot>.5&&blur>.085){
     vec2 dir=vec2(0.,blur*3.23*scale);
     float lod=log2(max(1.,length(dir)*.96));
     vec3 lensCol=avg*1.41;
     for(int j=0;j<7;j++){
       lensCol+=textureLod(colorMap,p+px*dir,lod).rgb;
       dir=mat2(.62349,.781831,-.781831,.62349)*dir;
     }
     avg=lensCol/8.41;
   }
   #endif
   col=mix(col,avg,blur);
 }
 vec3 low=textureLod(colorMap,p,3.6).rgb;
 vec3 high=textureLod(colorMap,p,5.36).rgb;
 col*=exp(-min(.89,dark)*(room.x>0.?1.57:1.24)*(1.-blur*.82));
 col+=max(vec3(0.),low-.91)*.144+max(vec3(0.),high-.81)*.116;
 if(room.x>0.){
   col=windowScatter(col,p,z);
   float l=dot(col,vec3(.2126,.7152,.0722));
   col*=mix(vec3(.875,.943,1.069),vec3(1.03,.98,.917),smoothstep(.021,.665,l));
   col=mix(col,vec3(l),.092);
   vec2 lens=(p-.5)*vec2(1.14,1.);
   col*=1.-.304*dot(lens,lens);
 }
 vec2 d=p-.5;
 col*=1.-.326*dot(d,d);
 col*=vec3(1.036,1.005,1.);
 float grey=dot(col,vec3(.2126,.7152,.0722));
 col=mix(vec3(grey),col,1.112);
 gl_FragColor=vec4(max(vec3(0.),col),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
// Keep the same colour grading in the lightest mode, with a single
// linear colour buffer. No depth sampling, focus blur or mip pyramid.
const lightFragment=`
varying vec2 vUv;
uniform sampler2D colorMap;
void main(){
 vec2 d=vUv-.5;
 vec3 col=texture2D(colorMap,vUv).rgb;
 col*=1.-.326*dot(d,d);
 col*=vec3(1.036,1.005,1.);
 float grey=dot(col,vec3(.2126,.7152,.0722));
 col=mix(vec3(grey),col,1.112);
 gl_FragColor=vec4(max(vec3(0.),col),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export function lens(renderer,camera){
  let target,active
  const uniform={
    colorMap:{value:null},depthMap:{value:null},
    px:{value:new T.Vector2()},range:{value:new T.Vector2(camera.near,camera.far)},
    festival:{value:0},focal:{value:35},aperture:{value:8},heightAtOne:{value:.574},
    room:{value:new T.Vector4()},lampDir:{value:new T.Vector3()},orientation:{value:new T.Matrix3()},
    eye:{value:new T.Vector3()},performanceShot:{value:0},twilight:{value:0}
  }
  const post=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const shader=new T.ShaderMaterial({
    uniforms:uniform,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:fragment
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),shader))
  function configure({ao,samples,limited}){
    if(ao===active)return
    active=ao
    target?.dispose()
    target=new T.WebGLRenderTarget(1,1,{
      depthTexture:ao?new T.DepthTexture(1,1,T.UnsignedIntType):null,
      samples:Math.min(renderer.capabilities.maxSamples,samples),
      type:limited?T.UnsignedByteType:T.HalfFloatType,generateMipmaps:!!ao,
      minFilter:ao?T.LinearMipMapLinearFilter:T.LinearFilter
    })
    uniform.colorMap.value=target.texture
    uniform.depthMap.value=target.depthTexture
    shader.fragmentShader=ao?fragment:lightFragment
    shader.defines={AO_PAIRS:ao}
    shader.needsUpdate=true
  }
  function draw(scene,focus,fstop=1,festival=0,street=false){
    uniform.festival.value=festival
    const {width:w,height:h}=renderer.domElement
    target.setSize(w,h)
    uniform.px.value.set(1/w,1/h)
    uniform.focal.value=focus
    uniform.aperture.value=street?61:Math.max(1.28,focus*.318*Math.pow(fstop,.39))
    const room=scene.userData.room
    uniform.performanceShot.value=room&&!street?1:0
    if(room){
      uniform.room.value.copy(room.dims);uniform.lampDir.value.copy(room.slope)
      uniform.twilight.value=room.twilight.value
      uniform.eye.value.copy(camera.position)
      camera.updateMatrixWorld()
      uniform.orientation.value.setFromMatrix4(camera.matrixWorld)
      uniform.aperture.value=street?61:Math.max(.87,focus*.27)
    }else uniform.room.value.set(0,0,0,0)
    uniform.heightAtOne.value=2*Math.tan(camera.fov*Math.PI/360)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(post,flat)
  }
  return {configure,draw,get samples(){return target.samples}}
}
