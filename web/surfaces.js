import * as T from './vendor/build/three.module.min.js'

// Kept in metres so the width of a vein in a tabletop stays the same when
// the player walks towards it or changes the render resolution.
const normalPass=`
  vec3 surfaceP=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 faceN=normalize(normal*mat3(viewMatrix));
  vec3 faceA=abs(faceN);
  vec3 axisP=mix(surfaceP,orcaLocal,orcaMoving);
  vec2 coords=faceA.y>max(faceA.x,faceA.z)?axisP.zx:(faceA.x>faceA.z?axisP.zy:axisP.xy);
  if(orcaDetail>.5 && dot(vViewPosition,vViewPosition)<1444.){
    vec4 fibres=texture2D(orcaField,coords*vec2(.66,1.17));
    vec4 finish=texture2D(orcaField,coords*vec2(2.33,3.153));
    float high=step(1.5,orcaDetail);
    float metal=step(.55,metalnessFactor);
    vec3 paint=diffuseColor.rgb;
    float wood=step(.057,paint.r)*(1.-step(.68,paint.r))
         *step(.116*paint.r,paint.g)*(1.-step(paint.r*.51,paint.g))
         *(1.-step(paint.g*.64,paint.b))*(1.-metal);
    float stone=0.,fabric=0.,tile=0.;
    #ifdef ORCA_INTERIOR
      float floorFace=step(.67,faceA.y)*step(surfaceP.y,.05);
      tile=floorFace*(1.-step(.002,surfaceP.y));
      fabric=floorFace-tile;
      wood=mix(wood,1.-orcaRoom.w,tile);
      wood*=1.-fabric;
      float wall=max(step(orcaRoom.x-.12,abs(surfaceP.x)),step(orcaRoom.y-.12,abs(surfaceP.z)));
      stone=max(tile*orcaRoom.w,wall*(1.-wood)*(1.-metal));
    #else
      stone=(1.-metal)*(1.-wood)*step(.87,faceA.y)*step(surfaceP.y,1.11);
    #endif
    float grain=fibres.r-.5;
    float grainB=finish.g-.5;
    float pits=finish.a-.5;
    float veins=fibres.b-.5;
    float micro=high*(texture2D(orcaField,coords*7.38).a-.5);
    float patina=texture2D(orcaField,coords*.323).b-.5;
    float weave=0.;
    if(fabric>.5){
      vec2 wool=coords*102.;
      float resolvable=1.-smoothstep(.28,.67,max(fwidth(wool.x),fwidth(wool.y)));
      weave=sin(6.283*wool.x)*sin(6.283*wool.y)*resolvable;
    }
    float relief=mix((.00014*pits+.000066*micro),.00038*grainB,metal);
    relief=mix(relief,.00093*grain+.00016*pits,wood);
    relief=mix(relief,.00066*veins+.00032*pits,stone);
    relief=mix(relief,.00027*weave+.0007*pits,fabric);
    // Derivative bump on the real geometric normal, independent of mesh UVs.
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
    vec3 r1=cross(sy,normal),r2=cross(normal,sx);
    float determinant=dot(sx,r1);
    vec3 gradient=(r1*dFdx(relief)+r2*dFdy(relief))/max(abs(determinant),1.e-9);
    normal=normalize(normal-clamp(gradient*sign(determinant),vec3(-.145),vec3(.145)));
    float rough=roughnessFactor+.128*pits+.086*micro+.188*patina;
    rough=mix(rough,rough+.21*grainB+.078,metal);
    rough=mix(rough,.425+.29*grain+.148*pits,wood);
    rough=mix(rough,.57+.29*veins+.09*pits-tile*.194,stone);
    roughnessFactor=clamp(mix(rough,.78+.19*pits,fabric),.133,.87);
    vec3 variation=vec3(.055*patina+.062*pits+.037*micro);
    variation+=metal*vec3(.196*grainB+.124*patina);
    variation+=wood*vec3(.91,1.06,1.22)*grain;
    variation+=stone*vec3(.38,.42,.44)*veins;
    variation+=fabric*(.102*weave+.33*pits);
    diffuseColor.rgb*=clamp(1.+variation,vec3(.49),vec3(1.52));
  }
`
const windows=`
  // Project the geometry of the mullions from the side window. The further
  // the lit surface, the softer the shadow from the frame and curtains.
  vec3 W=surfaceP;
  float travel=orcaRoom.x+W.x;
  vec2 pane=W.zy+travel*orcaSlope.xy;
  float penumbra=.023+clamp(travel*.013,0.,.137);
  float top=orcaRoom.z-.93;
  float span=top-1.04;
  float inside=min(.968-abs(pane.x),min(top-pane.y,pane.y-1.04));
  float vertical=abs(mod(pane.x+.27875,.5575)-.27875)-.034;
  float horizontal=abs(mod(pane.y-1.04+span/6.,span/3.)-span/6.)-.038;
  float lightShape=smoothstep(-penumbra,penumbra,inside)
    *smoothstep(-penumbra,penumbra,vertical)
    *smoothstep(-penumbra,penumbra,horizontal);
  vec3 lightDir=normalize(vec3(-1.,orcaSlope.y,orcaSlope.x));
  float beam=lightShape*max(0.,dot(faceN,lightDir))*orcaSlope.z;
  reflectedLight.directDiffuse*=.74+mix(vec3(1.,.8,.49),vec3(.32,.59,1.25),orcaDusk)*beam;
  reflectedLight.directSpecular*=.92+mix(vec3(1.,.91,.72),vec3(.65,.82,1.13),orcaDusk)*beam;
  reflectedLight.indirectDiffuse*=vec3(.9,.935,.975);
  // Warm pools directly beneath the four pendants. Unlike an additional
  // shadow map per lamp, these use world coordinates and one falloff.
  vec3 ledge=vec3(abs(W.x)-orcaRoom.x*.488,W.y-orcaRoom.z+.90,abs(W.z)-1.885);
  vec3 towards=vec3(-sign(W.x)*ledge.x,-ledge.y,-sign(W.z)*ledge.z);
  float d=max(.28,dot(ledge,ledge));
  float practical=smoothstep(.45,.89,-ledge.y*inversesqrt(d))
     *max(0.,dot(faceN,towards)*inversesqrt(d))/d;
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.54,.24)*practical*(.46+3.72*orcaDusk);
  // Low-contrast bounce from warm planks at the foot of a cabinet.
  float floorShade=smoothstep(.036,.43,W.y);
  reflectedLight.indirectDiffuse*=mix(vec3(.66,.576,.51),vec3(1.),floorShade);
`
let shared
export function surfaceFields(){
  if(shared)return shared
  const data=new T.DataTexture(new Uint8Array([128,128,128,128]),1,1,T.RGBAFormat)
  data.wrapS=data.wrapT=T.RepeatWrapping
  data.magFilter=T.LinearFilter;data.minFilter=T.LinearMipMapLinearFilter
  data.generateMipmaps=true;data.needsUpdate=true
  const detail={value:0}
  let request
  function quality(level){
    const high=['original','cinema'].includes(level.mode)
    detail.value=high?2:level.mode==='balanced'?1:0
    if(detail.value>0&&!request)request=fetch('./finish.bin',{credentials:'omit',redirect:'error'})
      .then(async response=>{
        if(!response.ok)throw Error('Missing surface field')
        const bytes=new Uint8Array(await response.arrayBuffer())
        if(bytes.length!==1024**2*4)throw Error('Invalid surface field')
        data.image={data:bytes,width:1024,height:1024}
        data.anisotropy=4;data.needsUpdate=true
      }).catch(()=>{request=null})
  }
  function apply(root,room=null){
    const materials=new Map()
    root.traverse(o=>{
      if(!o.isMesh||!o.material.isMeshStandardMaterial||o.material.transparent)return
      const source=o.material
      if(source.userData.glow||source.emissive.getHex()!==0)return
      const moving=Boolean(room&&o.parent.name!=='Interior')
      if(!materials.has(source))materials.set(source,new Map())
      const variants=materials.get(source)
      if(variants.has(moving)){o.material=variants.get(moving);return}
      const mat=o.material=source.clone()
      variants.set(moving,mat)
      mat.customProgramCacheKey=()=>room?'orca-interior-v2':'orca-street-v2'
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{orcaField:{value:data},orcaDetail:detail,orcaMoving:{value:+moving}})
        if(room){
          shader.uniforms.orcaRoom={value:room.dims}
          shader.uniforms.orcaSlope={value:room.slope}
          shader.uniforms.orcaDusk=room.twilight
        }
        shader.vertexShader='varying vec3 orcaLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n orcaLocal=transformed*length(modelMatrix[0].xyz);')
        shader.fragmentShader=`
          uniform sampler2D orcaField;
          uniform float orcaDetail;
          uniform float orcaMoving;
          varying vec3 orcaLocal;
          ${room?'#define ORCA_INTERIOR\n uniform vec4 orcaRoom; uniform vec3 orcaSlope; uniform float orcaDusk;':''}
        `+shader.fragmentShader
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n'+normalPass)
        if(room)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n'+windows)
      }
    })
  }
  shared={apply,quality,get available(){return data.image.width===1024}}
  return shared
}
