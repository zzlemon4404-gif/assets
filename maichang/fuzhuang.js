'use strict'
// Local garment coordinates are metres. These displays never determine stock quantities.
function makeApparel(a,r,g){
 const T=THREE, tau=2*Math.PI, {sin,cos,abs,pow}=Math
 const {box,group,mat,mesh}=a
 const wall=r.id==='wall',coats=r.id==='coat'
 const surveyed=wall||coats||r.id==='sport'
 const w=surveyed?r.width:1.26,d=surveyed?r.depth:.66,h=surveyed?r.h:1.5
 const porcelain=mat(0xf6f6f2,.37,.08),alloy=mat(0xd5d9e0,.28,.7)
 const chrome=mat(0x989ea6,.26,.83),rubber=mat(0x262936,.61)
 const gray=mat(0xc0c4c8,.67),tag=mat(0xfff7e5,.76),scarlet=mat(0xb81032,.55)
 const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide})
 const satin=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,side:T.DoubleSide})
 const white=0xf9f8f5,pink=0xf7d9de,blue=0x2949a1,red=0xc30d39,sky=0x60bcdf
 const black=0x171925,navy=0x152146,mist=0xe6e5fa,lilac=0xa39bd9,ice=0xc5ddf8
 const palettes=new Map()
 function color(hex){
  if(!palettes.has(hex))palettes.set(hex,new T.Color(hex))
  return palettes.get(hex)
 }
 // Horizontal rings from neck to hem. A shared seam keeps the silhouette smooth when viewed from behind.
 function weave(p,material,steps,rows,sample){
  const geometry=new T.BufferGeometry(),verts=[],colors=[],indices=[]
  for(let j=0;j<rows;j++)for(let i=0;i<steps;i++){
   const phase=tau*i/steps
   const [x,y,z,tint,light=1]=sample(j,cos(phase),sin(phase),phase)
   const c=color(tint)
   verts.push(x,y,z)
   colors.push(c.r*light,c.g*light,c.b*light)
   if(j){
    const u=(j-1)*steps+i,v=(j-1)*steps+(i+1)%steps
    indices.push(u,v,u+steps,v,v+steps,u+steps)
   }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return mesh(p,geometry,material)
 }
 const curve=(p,points,radius,m,segments=Math.max(points.length*2,5),sides=5)=>{
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  return mesh(p,new T.TubeGeometry(path,segments,radius,sides),m)
 }
 function rod(p,from,to,radius,m,n=10){
  const start=new T.Vector3(...from),end=new T.Vector3(...to)
  const vec=end.clone().sub(start),len=vec.length()
  const o=mesh(p,new T.CylinderGeometry(radius,radius,len,n),m)
  o.position.copy(start.lerp(end,.5))
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vec.normalize())
  return o
 }
 function hanger(p,hero,i){
  curve(p,[[-.023,0,0],[-.019,.024,0],[.01,.028,0],[.024,.009,0],[.001,-.024,0],[0,-.086,0]],.0028,chrome,9,4)
  const plastic=hero?porcelain:i%3===2?gray:alloy
  for(const side of [-1,1])rod(p,[0,-.075,0],[.186*side,-.147,.001],.009,plastic,6)
 }
 function card(p,x,y,z,i){
  const t=group(p,x,y,z);t.rotation.z=(i%2?.13:-.12)
  rod(t,[0,.025,0],[0,-.025,0],.001,gray,4)
  box(t,0,-.06,0,.038,.076,.003,tag)
  box(t,0,-.037,.0019,.038,.01,.0008,scarlet)
  for(let k=0;k<6;k++)box(t,(k-2.5)*.0045,-.073,.002,.0012*(k%2+1),.015,.001,rubber)
 }
 function garment(root,i,base,detail=0,puff=false){
  const hero=detail===2,fg=detail>0
  const seed=i*13.7,accent=base===white||base===mist||base===ice||base===pink?(i%3===1?red:blue):white
  const body=puff?satin:fabric
  const length=(puff?.706:.655)+.035*sin(seed)
  const bend=.009*sin(i*2)
  const jacket=puff||(!wall&&i%8===3)
  const depth=puff?.056:hero?.036:.022
  hanger(root,hero,i)
  const rings=puff?24:fg?28:16
  const levels=[0,.018,.045,.085,.157,.31,.54,.635,.68,.72,.76,.86,.965,.983,1]
  if(puff)for(let k=1;k<=6;k++)levels.push(k/7-.025,k/7,k/7+.025)
  levels.sort((a,b)=>a-b)
  function bodyPoint(t,c,s,v){
   const f=puff?1-.18*Math.pow(Math.abs(cos(t*7*Math.PI)),12):1
   const shoulder=t<.085?.076+t*1.48:t<.31?.202-(t-.085)*.17:.164+.027*(t-.31)
   const width=(puff?1.076:1)*shoulder*(puff?.92+.08*f:1)
   const fold=sin(7*v+.9*t+seed)+.44*cos(13*v-2.3*t+seed)+.24*cos(17*v+t)
   const x=width*c+bend*t+.003*cos(t*11+seed)*t
   const y=-.094-length*t-.029*Math.max(s,0)*Math.max(1-t*9,0)+.007*t*sin(5*v+seed)
   const z=depth*s*f*(1+.26*cos(6*t))+.009*fold*(.3+.7*t)+.009*t*sin(5*c+seed)
   return [x,y,z,fold]
  }
  weave(root,body,rings,levels.length,(j,c,s,v)=>{
   const t=levels[j],[x,y,z,fold]=bodyPoint(t,c,s,v)
   let col=base
   if(i%4===0&&!puff&&(j===8||j===9))col=accent
   if(i%7===2&&!puff&&abs(c)>.88)col=accent
   if((i%5===2||hero)&&j===1)col=accent
   const seam=puff?1-.36*pow(abs(cos(t*7*Math.PI)),16):.96
   return [x,y,z,col,(.89+.079*fold)*(t>.98?.71:1)*seam]
  })
  // Ribbed neck binding, slightly open on the front.
  weave(root,body,fg?18:12,4,(j,c,s)=>{
   const radius=[.066,.067,.079,.081][j]
   return [radius*c,[-.12,-.084,-.083,-.101][j]-.026*Math.max(s,0),radius*.58*s,
    hero||i%6===1?accent:base,[.3,.75,1,.85][j]]
  })
  for(const side of [-1,1]){
   const len=jacket?.577:.206+.035*cos(seed)
   const sleeveLevels=[0,.09,.26,.57,.82,.875,.94,1]
   if(puff)for(let k=1;k<6;k++)sleeveLevels.push(k/6,k/6-.025,k/6+.025)
   sleeveLevels.sort((a,b)=>a-b)
   weave(root,body,fg?12:8,sleeveLevels.length,(j,c,s,v)=>{
    const t=sleeveLevels[j]
    const inflate=puff?1-.17*pow(abs(cos(t*6*Math.PI)),12):1
    const radius=(t<.1?.013+.58*t:.071-(jacket?.038:.011)*t)*inflate
    const axis=jacket?.174+.038*sin(3.2*t)-t*.005:.157+(.087+.014*sin(seed+side))*t
    const dx=radius*c
    const z=radius*.69*s+.004*sin(seed+v*5+t)+.011*side*sin(3*t)+.007*t*sin(seed)
    const col=(i%3!==1&&!puff&&t>=.875&&t<.99||hero&&t<.26)?accent:base
    return [side*axis+dx,-.133-len*t+(jacket?.06:.30)*dx*side,z,col,(j===0?.74:.98)*inflate]
   })
  }
  if(puff){
   // A folded hood and zipper tape on the insulated jackets.
   weave(root,satin,16,7,(j,c,s)=>{
    const b=[.065,.1,.126,.14,.127,.097,.018][j]
    return [c*b,-.052-j*.018-.025*c*c,-.045+s*b*.51,base,j<2?.68:1]
   })
  }
  if(fg||jacket){
   const seam=mat(accent,.69)
   if(jacket){
    const path=levels.map(t=>{
     const [x,y,z]=bodyPoint(t,0,1,Math.PI/2)
     return [x,y,z+.003]
    })
    curve(root,path,.004,chrome,18,4)
    box(root,0,-.21,depth+.007,.011,.036,.009,alloy)
   }
   if(hero){
    curve(root,[[-.118,-.222,.036],[-.108,-.216,.039],[-.079,-.212,.04]],.004,seam,5,4)
    for(const side of [-1,1]){
     const path=[.07,.11,.24,.47,.71,.86,.977].map(t=>{
      const theta=side===1?.26:Math.PI-.26
      const [x,y,z]=bodyPoint(t,cos(theta),sin(theta),theta)
      return [x,y,z+.004]
     })
     curve(root,path,.0025,seam,10,4)
    }
   }
   if(i%3===0||hero)card(root,.044,-.133,depth+.021,i)
  }
 }
 function frontRow(){
  const upper=group(g,0,h-.094,-d*.06)
  for(const side of [-1,1])rod(upper,[side*w*.467,0,-d*.4],[side*w*.467,0,0],.009,alloy)
  rod(upper,[-w*.47,0,0],[w*.47,0,0],.011,alloy)
  ;[blue,white,lilac,navy].forEach((base,i)=>{
   const x=w*(i-1.5)/4
   const p=group(upper,x,0,.026)
   p.scale.set(.82,1,1)
   p.rotation.y=.07*cos(i*4)
   garment(p,40+i,base,2)
   const shorts=group(p,0,-.58,-.04)
   for(const side of [-1,1]){
    weave(shorts,fabric,10,4,(j,c,s,v)=>[
     .09*side+(.09+.007*j)*c,-.089*j+.006*cos(5*v),.033*s+.005*cos(4*v),
     base===navy?black:base===blue?white:navy,j===3?.74:1])
   }
  })
 }

 function kitbag(){
  const p=group(g,coats?-.068:.065,h+.005,.012)
  p.rotation.y=coats?-.17:.14
  const base=coats?white:navy, accent=coats?pink:0xe3eb16
  const soft=(k)=>Math.sign(k)*pow(abs(k),.57)
  const widths=[.005,.65,.82,.94,.967,.985,1,1,1,.986,.97,.85,.01]
  const y=[.291,.291,.286,.251,.225,.185,.172,.131,.118,.081,.052,.008,0]
  weave(p,satin,40,widths.length,(j,c,s,v)=>{
   const b=widths[j],dy=soft(c)*.046*b
   const ripple=.003*sin(v*18+j*.2)*b
   const line=j===6||j===7
   const tint=j>9||abs(c)>.85&&j>4?navy:
    line&&abs(c)<.46?(coats?0xdf8ba8:red):j<3?base:white
   return [.324*b*soft(c),y[j]+.006*sin(v*7)*b+dy*(j>3&&j<10?1:0),.162*b*soft(s)+ripple,tint,1-.04*cos(8*v)-.12*(j===10)]
  })
  for(const side of [-1,1]){
   curve(p,[[-.315,.117,.077*side],[-.3,.187,.087*side],[-.245,.251,.10*side],
     [-.085,.284,.117*side],[.085,.284,.117*side],[.245,.251,.10*side],
     [.3,.187,.087*side],[.315,.117,.077*side]],.004,coats?gray:rubber,28)
   for(const end of [-1,1]){
    curve(p,[[.16*end,.108,.166*side],[.159*end,.192,.163*side],[.141*end,.287,.1*side],
     [.09*end,.36,.01*side],[0,.375,.011*side]],.011,coats?gray:rubber,16,6)
    box(p,.16*end,.168,.164*side,.029,.035,.008,chrome,.002)
   }
   curve(p,[[-.304,.233,.035*side],[-.31,.115,.069*side],[-.263,.05,.106*side],
     [-.17,.045,.15*side],[0,.046,.161*side],[.178,.045,.15*side],
     [.296,.057,.084*side],[.33,.11,.037*side]],.006,mat(coats?0xbfc1ca:navy,.61),20)
  }
  const t=group(p,.114,.243,.173)
  t.rotation.z=-.25
  box(t,0,-.056,0,.085,.133,.003,mat(accent,.6))
  for(let k=-1;k<2;k++)box(t,-.008,-.067+k*.012,.002,.05,.003,.001,rubber)
 }
 function displayRack(){
  const panelWidth=wall?.026:.032
  if(wall){
   box(g,0,h*.50,-d*.5+.017,w,h,.034,mat(0xe2e1dd,.48))
   box(g,0,.045,0,w-.02,.086,d-.026,gray)
   box(g,0,.129,0,w,.164,d,porcelain,.004)
   for(const x of [-w*.25,w*.25]){
    box(g,x,.128,d*.5+.006,w*.5-.009,.142,.011,porcelain,.003)
    box(g,x,.193,d*.5+.013,.17,.005,.005,chrome)
   }
   box(g,0,h*.553,0,w,.029,d,porcelain,.003)
   box(g,0,h-.028,0,w,.056,d,porcelain,.004)
   box(g,0,h-.059,.045,w*.89,.009,.012,mat(0xfff5d8,.57))
   frontRow()
  }else{
   // Bent end cheeks cap the plinth. The metal rails pass through both cheeks.
   box(g,0,.043,0,w-.08,.084,d-.068,chrome,.005)
   box(g,0,.102,0,w,.041,d,porcelain,.008)
   box(g,0,h-.021,0,w-.078,.042,d,porcelain,.012)
   for(const side of [-1,1]){
    const o=group(g,side*(w/2-.054),h-.054,0)
    const curveGeo=new T.RingGeometry(.022,.054,9,1,side===1?0:Math.PI/2,Math.PI/2)
    for(const face of [-1,1]){
     const arc=mesh(o,curveGeo,porcelain)
     if(face<0){arc.rotation.y=Math.PI;arc.scale.x=-1}
     arc.position.z=face*d/2
    }
    const arc=mesh(o,new T.CylinderGeometry(.054,.054,d,10,1,true,side===1?0:-Math.PI/2,Math.PI/2),porcelain)
    arc.rotation.x=Math.PI/2
    const x=side*(w/2-panelWidth*.5)
    curve(g,[[x+.017*side,h-.217,-.058],[x+.017*side,h-.2,-.01],[x+.017*side,h-.204,.052]],.009,scarlet,8,5)
    for(let j=0;j<7;j++)box(g,x+.017*side,h-.315-j*.028,.228,.002,.017,.005,gray)
   }
   kitbag()
  }
  const rail=wall?h*.514:h-.215
  for(const side of [-1,1]){
   const x=side*(w-panelWidth)*.5
   const bottom=wall?.205:.12,top=wall?h-.025:h-.054
   box(g,x,(top+bottom)/2,0,panelWidth,top-bottom,d,porcelain,.004)
   box(g,side*(w*.5-panelWidth-.004),rail,0,.015,.052,.052,chrome)
   if(!wall)rod(g,[x,rail+.101,-.174],[x,rail+.101,.174],.006,alloy)
  }
  rod(g,[-w*.49,rail,0],[w*.49,rail,0],.016,alloy,16)
  if(!wall)for(const z of [-d*.426,d*.426])rod(g,[-w*.49,rail+.068,z],[w*.49,rail+.068,z],.009,alloy)
  const collection=wall?
   [white,mist,pink,white,sky,white,lilac,navy,red,black,white,sky,navy,white,lilac,black,ice,pink,
    white,mist,white,blue,sky,blue,white,red,blue,white,navy,navy,black,red,black]:
   coats?[navy,blue,navy,white,mist,white,white,black,navy,white,red]:
    [black,black,navy,blue,red,black,navy,blue,white,white,black,mist,navy,sky,pink,white,white,black]
  const occupied=w-(wall?.15:.21)
  const weights=collection.map((_,i)=>(coats&&i<=4?1.7:1)+.083*cos(i*7)+.081*sin(19.71*i))
  const step=occupied/weights.reduce((v,n)=>v+n,0)
  let left=-occupied/2
  collection.forEach((base,i)=>{
   const x=left+step*weights[i]*.5
   left+=step*weights[i]
   const p=group(g,x,rail,.008*sin(i*1.91))
   const end=i===0||i===collection.length-1
   p.rotation.y=(i<collection.length*.5?-1:1)*Math.PI*.5+.043*sin(i*1.7)+.035
   p.rotation.x=.034*cos(i*7)
   p.scale.set(wall?.80:.95,coats?1.05:1+.052*sin(i*11),wall?.68:1)
   garment(p,i,base,(end||i%5===0||coats)?1:0,coats&&i<=4)
  })
 }
 // The three surveyed bays use their own fixtures. A custom rack is fitted to its assigned footprint.
 if(!wall&&!['coat','sport'].includes(r.id)){
  const destination=g
  g=group(destination)
  g.scale.set(r.width/1.26,r.h/1.5,r.depth/.66)
 }
 displayRack()
}

