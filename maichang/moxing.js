'use strict'
// One metre per unit in the model. Each shelf has a right-handed local frame with +Z facing the aisle.
function createFixtures(refresh){
 const T=THREE, materials=new Map(),photos=new Map(),shapes=new Map()
 function cached(map,key,make){if(!map.has(key))map.set(key,make());return map.get(key)}
 function mat(color,roughness=.65,metalness=0){
  return cached(materials,[color,roughness,metalness].join(':'),()=>new T.MeshStandardMaterial({color,roughness,metalness}))
 }
 function photo(name){
  return cached(photos,name,()=>{
   const canvas=document.createElement('canvas')
   canvas.width=960
   canvas.height=432
   const paint=canvas.getContext('2d')
   const colors={
    case:['#29394c','#94a5bb'], upper:['#415367','#879798'],
    tube:['#25566b','#b2bfce'], sock:['#5c333f','#dcc2a7'],
    bag:['#3e6372','#c1ccd2'], shoes:['#6c7380','#d8dce2']
   }
   const [base,accent]=colors[name]||['#455465','#a6b4c1']
   paint.fillStyle=base
   paint.fillRect(0,0,canvas.width,canvas.height)
   paint.fillStyle=accent
   paint.globalAlpha=.38
   for(let x=-canvas.height;x<canvas.width;x+=52){
    paint.beginPath()
    paint.moveTo(x,0)
    paint.lineTo(x+15,0)
    paint.lineTo(x+canvas.height+15,canvas.height)
    paint.lineTo(x+canvas.height,canvas.height)
    paint.fill()
   }
   const t=new T.CanvasTexture(canvas)
   t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
  })
 }
 function mesh(g,geo,m){
  const item=new T.Mesh(geo,m?.isMaterial||Array.isArray(m)?m:mat(m))
  item.castShadow=item.receiveShadow=true;g.add(item);return item
 }
 function group(g,x=0,y=0,z=0){
  const node=new T.Group();node.position.set(x,y,z);g.add(node);return node
 }
 function box(g,x,y,z,w,h,d,m,b=0){
  const geo=cached(shapes,[w,h,d,b].join(','),()=>b?new RoundedBoxGeometry(w,h,d,b>.035?2:1,b):new T.BoxGeometry(w,h,d))
  const q=mesh(g,geo,m);q.position.set(x,y,z);return q
 }
 function cyl(g,x,y,z,r,h,m,n=16){
  const geo=cached(shapes,'cyl'+n,()=>new T.CylinderGeometry(1,1,1,n))
  const q=mesh(g,geo,m);q.position.set(x,y,z);q.scale.set(r,h,r);return q
 }
 function ball(g,x,y,z,w,h,d,m){
  const q=mesh(g,cached(shapes,'ball',()=>new T.SphereGeometry(.5,16,10)),m)
  q.position.set(x,y,z);q.scale.set(w,h,d);return q
 }
 // Bake local matrices once. Preserve normal and UV seams and per-vertex fabric colors.
 function batch(g){
  g.updateMatrixWorld(true)
  const buckets=new Map(),inv=g.matrixWorld.clone().invert(),others=[]
  g.traverse(o=>{
   if(!o.isMesh)return
   const m=o.material,geo=o.geometry
   if(Array.isArray(m)||o.isInstancedMesh||m.transparent){others.push(o);return}
   if(!geo.attributes.normal)geo.computeVertexNormals()
   const set=cached(buckets,m,()=>({list:[],vertices:0,count:0}))
   set.list.push(o);set.vertices+=geo.attributes.position.count;set.count+=geo.index?.count??geo.attributes.position.count
  })
  const temp=new T.Group()
  for(const o of others)temp.attach(o)
  g.clear()
  for(const o of [...temp.children])g.attach(o)
  const vec=new T.Vector3(),world=new T.Matrix4(),normal=new T.Matrix3()
  for(const [m,{list,vertices,count}] of buckets){
   const pos=new Float32Array(vertices*3),norm=new Float32Array(vertices*3),uv=new Float32Array(vertices*2)
   const color=m.vertexColors?new Float32Array(vertices*3):null
   const indices=vertices<65536?new Uint16Array(count):new Uint32Array(count)
   let base=0,cursor=0
   for(const o of list){
    world.multiplyMatrices(inv,o.matrixWorld);normal.getNormalMatrix(world)
    const {attributes:a,index}=o.geometry,n=a.position.count
    for(let i=0;i<n;i++){
     const v=base+i
     vec.fromBufferAttribute(a.position,i).applyMatrix4(world).toArray(pos,v*3)
     vec.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal).toArray(norm,v*3)
     if(a.uv){uv[v*2]=a.uv.getX(i);uv[v*2+1]=a.uv.getY(i)}
     if(color){if(a.color)vec.fromBufferAttribute(a.color,i);else vec.setScalar(1);vec.toArray(color,v*3)}
    }
    const rev=world.determinant()<0
    for(let i=0;i<(index?.count??n);i++){
     const j=rev?i+2-2*(i%3):i
     indices[cursor++]=base+(index?index.getX(j):j)
    }
    base+=n
   }
   const geo=new T.BufferGeometry()
   for(const [key,data,size] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',color,3]])
    if(data)geo.setAttribute(key,new T.BufferAttribute(data,size))
   geo.setIndex(new T.BufferAttribute(indices,1));mesh(g,geo,m)
  }
 }
 const white=mat(0xeceae6,.42),snow=mat(0xfafafa,.36),chrome=mat(0xb3bbc6,.24,.74),iron=mat(0x383b44,.31,.45)
 const black=mat(0x191c21,.43),silver=mat(0xa4abb1,.48,.35),red=mat(0xbe1c22,.3,.18)
 function stripe(g,x,y,z,w,h,c){return box(g,x,y,z,w,h,.003,c)}
 function stool(g,x,y,z,w,d,h){
  for(let i of [-1,1])for(let j of [-1,1])cyl(g,x+i*w*.39,y+h*.39,z+j*d*.365,.015,h*.78,chrome)
  box(g,x,y+h*.76,z,w-.008,.04,d-.008,iron,.008)
  for(let i=0;i<2;i++){
   let u=x+(i-.5)*w*.5
   box(g,u,y+h-.052,z,w*.5-.009,.104,d,mat(0x17181c,.95),.041)
   box(g,u,y+h-.069,z,w*.5-.005,.006,d+.003,mat(0x33343a),.003)
  }
 }
 function counter(g){
  box(g,0,.45,0,1.29,.88,.591,white,.013)
  box(g,0,.071,0,1.3,.11,.595,silver)
  box(g,0,.92,0,1.31,.052,.62,snow,.011)
  for(let i=-17;i<=17;i++)for(let j=0;j<6;j++)cyl(g,i*.034,.65+j*.034,.297,.006,.002,iron,8).rotation.x=Math.PI/2
  box(g,.22,.963,0,.29,.031,.21,silver,.01)
  cyl(g,.22,1.117,0,.034,.34,white)
  const screen=group(g,.22,1.22,.005);screen.rotation.x=-.17
  box(screen,0,0,0,.48,.302,.061,white,.019)
  box(screen,0,0,.032,.464,.29,.013,black,.009)
  stripe(screen,0,0,.04,.431,.257,mat(0x263a4a,.25))
  for(let i=0;i<6;i++)stripe(screen,-.09, .085-i*.031,.042,.17,.018,i===0?mat(0x68d2c7):mat(0x749598))
  box(g,.22,.966,.213,.408,.026,.139,black,.007)
  for(let i=0;i<18;i++)for(let j=0;j<5;j++)box(g,.032+i*.022,.981,.168+j*.021,.019,.009,.018,iron)
  ball(g,.467,.964,.214,.062,.047,.107,black)
  box(g,-.31,.963,.088,.328,.02,.243,iron,.005)
  box(g,-.31,1.061,-.067,.329,.208,.016,iron,.007).rotation.x=-.32
  box(g,-.31,1.061,-.058,.312,.182,.006,black).rotation.x=-.32
  const seat=group(g,.88,0,.18);seat.rotation.y=-Math.PI/2
  cyl(seat,0,.24,0,.031,.43,iron)
  for(let i=0;i<5;i++){
   const leg=group(seat);leg.rotation.y=i*Math.PI*.4
   box(leg,0,.09,.14,.044,.023,.28,iron,.008)
   ball(leg,0,.045,.267,.06,.08,.08,black)
  }
  box(seat,0,.467,0,.455,.089,.452,black,.044)
  box(seat,0,.716,.202,.447,.438,.071,black,.035).rotation.x=.12
  box(seat,.02,.78,.255,.40,.62,.07,mat(0x27324a,.9),.03).rotation.x=.12
 }
 function stringer(g){
  box(g,0,.045,0,.7,.082,.41,iron,.035)
  cyl(g,0,.481,0,.085,.86,iron,24)
  cyl(g,0,.685,0,.088,.34,red,24)
  box(g,0,.89,0,.83,.16,.405,red,.065)
  box(g,0,.963,0,.745,.042,.388,black,.02)
  box(g,.023,1,0,.712,.034,.071,chrome,.006)
  for(const i of [-1,1]){
   box(g,i*.25,1.062,0,.046,.124,.232,iron,.01)
   for(let j of [-1,1]){
    cyl(g,i*.213,1.14,.12*j,.018,.113,chrome)
    box(g,.226*i,1.17,.118*j,.09,.04,.052,black,.009)
   }
  }
  box(g,-.311,1.04,.148,.177,.122,.102,red,.032)
  box(g,-.311,1.103,.148,.143,.005,.074,iron)
 }
 function dressing(g){
  const fabric=mat(0x45484f,.96)
  for(const i of [-1,1])box(g,.54*i,1.14,0,.042,2.28,1.205,white,.008)
  box(g,0,1.14,-.576,1.09,2.28,.048,white)
  box(g,0,2.2,.495,1.16,.152,.22,snow,.006)
  box(g,0,.014,0,1.08,.028,1.18,mat(0xb2aaa2))
  stool(g,0,.028,-.18,.86,.46,.48)
  cyl(g,0,2.083,.483,.014,1.076,chrome).rotation.z=Math.PI/2
  const drape=new T.PlaneGeometry(.98,2.02,96,19),p=drape.attributes.position
  for(let i=0;i<p.count;i++){
   const u=p.getX(i),v=p.getY(i)
   p.setXYZ(i,u*(1+.093*(1-v)),v+.006*Math.sin(55*u),.032*Math.cos(u*91+Math.sin(8*u)*v)+.01*Math.sin(v*3+u*7))
  }
  drape.computeVertexNormals();fabric.side=T.DoubleSide
  mesh(g,drape,fabric).position.set(0,1.054,.45)
  for(let i=0;i<17;i++)cyl(g,-.46+i*.0575,2.064,.454,.006,.06,chrome)
 }
 function turnstile(g){
  const glass=new T.MeshStandardMaterial({color:0x97cce6,metalness:.26,roughness:.12,transparent:true,opacity:.45,side:T.DoubleSide})
  const glow=new T.MeshBasicMaterial({color:new T.Color(.25,.75,2.6)})
  for(let i=0;i<4;i++){
   const x=(i-1.5)*.805
   box(g,x,.507,0,.121,1.01,1.241,chrome,.05)
   box(g,x,1.025,0,.123,.042,1.24,black,.02)
   box(g,x,1.045,.325,.088,.012,.157,mat(0x348f96),.005)
   stripe(g,x,.72,.624,.075,.42,glow)
   stripe(g,x,.72,-.624,.075,.42,glow)
   if(i<3){
    box(g,x+.391,.503,0,.66,.755,.013,glass)
    box(g,x+.072,.525,0,.012,.779,.02,glow)
   }
  }
 }
 // Real package fronts on individual tubes and hanging cards. UV bounds come from the video frames.
 const packages=new Map()
 function wrap(g,name,geo,x,y,z,x0,y0,x1,y1,turn=0){
  if(!packages.has(name))packages.set(name,new T.MeshStandardMaterial({map:photo(name),roughness:.54}))
  const uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++){
   uv.setXY(i,(x0+(x1-x0)*uv.getX(i))/960,1-(y1-(y1-y0)*uv.getY(i))/432)
  }
  const o=mesh(g,geo,packages.get(name))
  o.position.set(x,y,z);o.rotation.y=turn
 }
 function wireRack(g,r){
  const tubes=r.id==='tube',w=r.width,h=r.h,d=r.depth
  for(let i of [-1,1])for(let j of [-1,1]){
   cyl(g,i*(w/2-.011),h/2,j*(d/2-.01),.012,h,white)
   cyl(g,i*(w/2-.011),.041,j*(d/2-.01),.039,.022,black).rotation.z=1.57
  }
  for(let i=0;i<=(tubes?3:1);i++)box(g,0,.09+i*(h-.09)/(tubes?3:1),0,w,.026,d,snow,.006)
  for(const side of [-1,1]){
   for(let i=0;i<23;i++)cyl(g,(i-11)*w/23,h/2,side*d*.36,.0023,h-.08,silver,6)
   for(let i=0;i<21;i++)box(g,0,.1+i*(h-.14)/20,side*d*.36,w,.004,.004,white)
  }
  if(tubes){
   for(let j=0;j<3;j++){
    for(let i=0;i<11;i++)for(let k=0;k<4;k++){
     const x=(i-5)*.077,y=.304+j*.44,z=(k-1.5)*.073
     const c=j===1?mat(i%4?0x202b24:0x177658):mat(j===0||i%3?0xbb1520:0x355ca2)
     cyl(g,x,y,z,.035,.397,c)
     for(let s of [-1,1])cyl(g,x,y+s*.19,z,.036,.022,white)
     if(!k||k===3){
      const uv=j===1?[[441,136,473,241],[476,126,496,234],[405,132,422,246]][i%3]:[360,296,380,402]
      wrap(g,'tube',new T.CylinderGeometry(.0354,.0354,.35,12,1,true,-1.4,2.8),x,y,z,...uv,k?0:Math.PI)
     }
    }
    for(let k of [-1,1])for(let i=0;i<4;i++)box(g,0,.137+j*.44+i*.034,k*d/2,w,.006,.006,snow)
   }
  }else{
   const colors=[0x202434,0xbfc7d0,0xffffff,0xece8e6,0x385071]
   for(let side of [-1,1])for(let i=0;i<7;i++)for(let j=0;j<4;j++){
    const x=(i-3)*.128,y=.29+j*.303,z=side*.117
    box(g,x,y,z,.114,.232,.085,mat(colors[(i*3+j)%5]),.012)
    box(g,x,y+.071,z+side*.042,.114,.064,.01,side>0?red:iron,.004)
    const patch=[[517,144,551,227],[602,112,629,184],[562,123,588,207],[443,170,483,259]][(i+j)%4]
    wrap(g,'sock',new T.PlaneGeometry(.108,.212),x,y,z+side*.049,...patch,side===1?0:Math.PI)
    cyl(g,x,y+.13,side*.12,.004,.132,chrome,8).rotation.x=Math.PI/2
   }
  }
 }
 const api={box,cyl,ball,mat,mesh,group,photo,batch}
 function build(r){
  const g=new T.Group()
  if(r.id==='room')dressing(g)
  else if(r.id==='gate')turnstile(g)
  else if(r.id==='front')counter(g)
  else if(r.id==='machine')stringer(g)
  else if(r.id==='bench')stool(g,0,0,0,1.18,.43,.45)
  else if(r.id==='display'||r.id==='jump'){if(typeof makeMannequins==='function')makeMannequins(api,r,g)}
  else if(['tube','sock'].includes(r.id))wireRack(g,r)
  else if(r.type==='衣架'&&typeof makeApparel==='function')makeApparel(api,r,g)
  else if(['球拍墙','鞋墙','背包架'].includes(r.type)||['case','wire'].includes(r.id)){
   if(typeof makeMerch==='function')makeMerch(api,r,g)
  }else if(r.type!=='设施')wireRack(g,r)
  if(g.children.length===0&&r.type!=='设施')box(g,0,r.h*.5,0,r.width,r.h,r.depth,white)
  batch(g)
  return g
 }
 return {...api,build}
}
