// Walkable harbour atlas baked by model/bake-walk.mjs. Values are in town units.
// A distance field makes glancing contact with a curved wall slide smoothly.
export const radius=.35
export function ground(data,van){
  const view=new DataView(data)
  if(view.getUint32(0)!==0x574c4b31)throw Error('Unknown walking atlas')
  const w=view.getUint16(4,true),h=view.getUint16(6,true),n=w*h
  const left=view.getFloat32(8,true),north=view.getFloat32(12,true),s=view.getFloat32(16,true)
  if(!s||!w||!h||n>2000000)throw Error('Invalid walking grid')
  const floor=new Uint8Array(n),roof=new Uint8Array(n)
  let end=0
  for(let a=20;a<data.byteLength;a+=4){
    const len=view.getUint16(a,true)
    floor.fill(view.getUint8(a+2),end,end+len)
    roof.fill(view.getUint8(a+3),end,end+len)
    end+=len
  }
  if(end!==n)throw Error('Truncated walking atlas')
  return fieldFromAtlas(w,h,left,north,s,floor,roof,van)
}

// Project the loaded model, including table tops, shelves and the resident,
// onto a 4 cm grid. This keeps the collision map in sync with the .blend.
// Do this once on entry, before animating the joints. No per-frame raycasts.
export function roomGround(root,[width,depth,high]){
  const s=25,w=Math.ceil(width*s)+4,h=Math.ceil(depth*s)+4
  const left=-w/(2*s),north=-h/(2*s)
  const floor=new Uint8Array(w*h),roof=new Uint8Array(w*h).fill(Math.min(150,(high-2.38)*100))
  for(let j=0;j<h;j++){
    const edge=j<3||j>=h-3
    roof.fill(0,j*w,j*w+(edge?w:3))
    roof.fill(0,(j+1)*w-3,(j+1)*w)
  }
  root.updateMatrixWorld(true)
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    const {index,attributes:{position:p}}=mesh.geometry,e=mesh.matrixWorld.elements
    const x=new Float32Array(p.count),y=new Float32Array(p.count),z=new Float32Array(p.count)
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      x[i]=(a*e[0]+b*e[4]+c*e[8]+e[12]-left)*s
      z[i]=(a*e[2]+b*e[6]+c*e[10]+e[14]-north)*s
      y[i]=a*e[1]+b*e[5]+c*e[9]+e[13]
    }
    const n=index?index.count:p.count
    for(let i=0;i<n;i+=3){
      const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2
      if(Math.max(y[a],y[b],y[c])<.085)continue
      const cap=Math.max(0,Math.floor((Math.min(y[a],y[b],y[c])-2.22)*100))
      if(cap>=150)continue
      const minZ=Math.max(0,Math.floor(Math.min(z[a],z[b],z[c])))
      const maxZ=Math.min(h-1,Math.floor(Math.max(z[a],z[b],z[c])))
      for(let j=minZ;j<=maxZ;j++){
        let lo=w,hi=-1
        for(let k=0;k<3;k++){
          const u=k===0?a:k===1?b:c,v=k===0?b:k===1?c:a
          if(z[u]>=j&&z[u]<=j+1){lo=Math.min(lo,x[u]);hi=Math.max(hi,x[u])}
          if(z[v]===z[u])continue
          for(let line=j;line<=j+1;line++){
            const t=(line-z[u])/(z[v]-z[u])
            if(t<0||t>1)continue
            const px=x[u]+t*(x[v]-x[u])
            lo=Math.min(lo,px);hi=Math.max(hi,px)
          }
        }
        const end=Math.min(w-1,Math.floor(hi))
        for(let k=Math.max(0,Math.floor(lo));k<=end;k++){
          const cell=j*w+k
          if(roof[cell]>cap)roof[cell]=cap
        }
      }
    }
  })
  const host=root.getObjectByName('Host').position
  for(let j=0;j<h;j++)for(let k=0;k<w;k++)
    if((left+(k+.5)/s-host.x)**2+(north+(j+.5)/s-host.z)**2<.45**2)roof[j*w+k]=0
  return fieldFromAtlas(w,h,left,north,s,floor,roof)
}

function fieldFromAtlas(w,h,left,north,s,floor,roof,van){
  const n=w*h
  const field=new Float32Array(n)
  for(let i=w+1;i<n-w-1;i++){
    // Keep drop-offs at the sides of the staircases solid.
    const level=floor[i]
    if(roof[i]&&Math.abs(level-floor[i-1])<=21&&Math.abs(level-floor[i+1])<=21&&
       Math.abs(level-floor[i-w])<=21&&Math.abs(level-floor[i+w])<=21)field[i]=100
  }
  for(let i=w+1;i<n-w-1;i++){
    if(field[i])field[i]=Math.min(field[i],field[i-w]+1,field[i-1]+1,
      field[i-w-1]+Math.SQRT2,field[i-w+1]+Math.SQRT2)
  }
  for(let i=n-w-2;i>w;i--){
    if(field[i])field[i]=Math.min(field[i],field[i+w]+1,field[i+1]+1,
      field[i+w-1]+Math.SQRT2,field[i+w+1]+Math.SQRT2)
  }
  function cell(x,z){
    return Math.floor((z-north)*s)*w+Math.floor((x-left)*s)
  }
  // Bilinear field plus the moving vehicle's rounded rectangular footprint.
  function space(x,z){
    const u=(x-left)*s-.5,v=(z-north)*s-.5
    if(!(u>=0&&v>=0&&u<w-1&&v<h-1))return 0
    const a=u|0,b=v|0,i=b*w+a,tx=u-a,tz=v-b
    let d=((field[i]*(1-tx)+field[i+1]*tx)*(1-tz)+(field[i+w]*(1-tx)+field[i+w+1]*tx)*tz)/s
    if(van&&Math.abs(z-van.z)<3&&Math.abs(x-van.x)<4){
      const dx=Math.max(0,Math.abs(x-van.x)-1.68),dz=Math.max(0,Math.abs(z-van.z)-.842)
      d=Math.min(d,Math.sqrt(dx*dx+dz*dz))
    }
    return d
  }
  const gradient=.085
  function move(p,dx,dz){
    // Subdivide dashes and frame hitches to keep thin handrails watertight.
    let count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.065))
    dx/=count;dz/=count
    for(let j=0;j<count;j++){
      let x=p.x+dx,z=p.z+dz
      for(let k=0;k<4;k++){
        const d=space(x,z)
        if(d>=radius)break
        const a=space(x+gradient,z)-space(x-gradient,z)
        const b=space(x,z+gradient)-space(x,z-gradient)
        const len=Math.hypot(a,b)
        if(len<.0001)break
        const push=(radius-d+.001)/len
        x+=a*push;z+=b*push
      }
      if(space(x,z)>=radius-.002){p.x=x;p.z=z}
      else if(space(p.x+dx,p.z)>=radius)p.x+=dx
      else if(space(p.x,p.z+dz)>=radius)p.z+=dz
    }
  }
  function height(x,z){return (floor[cell(x,z)]||0)*.01}
  function ceiling(x,z){
    let c=150
    for(const [i,j] of head)c=Math.min(c,roof[cell(x+i,z+j)]||0)
    return c*.01
  }
  const head=[[0,0]]
  for(let j=0;j<12;j++)head.push([.30*Math.sin(Math.PI*j/6),.30*Math.cos(Math.PI*j/6)])
  // A small sphere travelling backwards from shoulder height. A nearby
  // wall retracts the camera, including when turning in place.
  function boom(x,z,dx,dz,dist){
    let k=.03
    while(k<dist){
      const px=x+dx*k,pz=z+dz*k
      if(space(px,pz)<.194||roof[cell(px,pz)]<57)return Math.max(0,k-.09)
      k+=.067
    }
    return dist
  }
  return {move,space,height,ceiling,boom}
}

// Short indoor routes for click-to-walk. Reuse the player's clearance test.
// Choose a reachable point at the edge of a piece of furniture, never a
// shortcut through it. Compress the grid path with capsule visibility tests.
export function roomPath(field,[width,depth],from,goal,reach=.47){
  const cell=.12,cols=Math.ceil(width/cell)+1,rows=Math.ceil(depth/cell)+1
  const n=cols*rows,guard=radius+.028
  const point=k=>({x:(k%cols)*cell-width/2,z:Math.floor(k/cols)*cell-depth/2})
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
  const clear=(p,q)=>{
    const count=Math.ceil(distance(p,q)/.05)
    const margin=Math.min(guard,field.space(p.x,p.z)-.001)
    for(let i=1;i<=count;i++){
      const t=i/count
      if(field.space(p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t)<margin)return false
    }
    return true
  }
  if(distance(from,goal)<.12)return []
  if(reach<=.47&&field.space(goal.x,goal.z)>guard&&clear(from,goal))return [goal]
  const prev=new Int32Array(n).fill(-1),queue=new Int32Array(n)
  const seed=Math.round((from.x+width/2)/cell)+cols*Math.round((from.z+depth/2)/cell)
  let best=Infinity,end=-1,tail=0
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
    const k=seed+dx+dz*cols,p=point(k)
    if(k<0||k>=n||field.space(p.x,p.z)<guard||!clear(from,p))continue
    prev[k]=k;queue[tail++]=k
  }
  for(let i=0;i<tail;i++){
    const k=queue[i],p=point(k),d=distance(p,goal)
    if(d<best){end=k;best=d}
    if(d<.084)break
    for(const delta of [-1,1,cols,-cols]){
      const j=k+delta
      if(j<0||j>=n||prev[j]!==-1)continue
      const q=point(j)
      if(field.space(q.x,q.z)<guard||!clear(p,q))continue
      prev[j]=k;queue[tail++]=j
    }
  }
  if(end<0||best>reach)return null
  const reverse=[]
  for(let k=end;;k=prev[k]){
    reverse.push(point(k))
    if(prev[k]===k)break
  }
  const path=[]
  let anchor=from
  for(let k=reverse.length-1;k>=0;){
    let next=0
    while(next<k&&!clear(anchor,reverse[next]))next++
    anchor=reverse[next];path.push(anchor);k=next-1
  }
  return path
}
