'use strict'
// Local axes: +Y up, +Z aisle. Products are illustrative models, never units of stock.
function makeMerch(a,r,g){
 const T=THREE,{mat,box,mesh,cyl,group}=a
 const W=r.width,D=r.depth,back=-D/2+.021
 const isOuter=r.id==='outbag'
 const unit=group(g)
 unit.scale.y=r.h/(isOuter?1.76:2.16)
 const white=mat(0xf4f3ef,.49), trim=mat(0xd6d8db,.38,.35), shadow=mat(0x686970,.58,.12)
 const chrome=mat(0xbfc3cf,.27,.72), rubber=mat(0x22262d,.81), ink=mat(0x202333,.57), red=mat(0xbc0b21,.49)
 const dye=[0xf8f6f1,0x272933,0xeeeef4,0x13295e,0xecf0f5,0x8d2035,0xcfc2e7,0xf5b807,0xff375e,0x99cddf]
 const tint=i=>mat(dye[i],.7)
 const sign=tint(0)
 const photoMats={}
 function print(file){
  if(!photoMats[file]){
   const m=new T.MeshStandardMaterial({map:a.photo(file),roughness:.43})
   photoMats[file]=m
  }
  return photoMats[file]
 }
 function surface(parent,p,v,idx,m){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(v,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  return mesh(parent,geo,m)
 }
 // Rounded custom sections along the length of a shoe or quilted bag.
 function shell(parent,rows,n,m,exp=.66){
  const p=[],uv=[],tri=[]
  const pow=z=>Math.sign(z)*Math.pow(Math.abs(z),exp)
  for(let i=0;i<rows.length;i++){
   const [x,lo,hi,half,offset=0]=rows[i]
   for(let j=0;j<n;j++){
    const angle=2*Math.PI*j/n
    p.push(x,(lo+hi)/2+(hi-lo)/2*pow(Math.cos(angle)),offset+half*pow(Math.sin(angle)))
    uv.push(i/(rows.length-1),j/n)
    const l=i*n+j,u=i*n+(j+1)%n
    if(i)tri.push(l-n,u-n,l,u-n,u,l)
   }
  }
  const end=(rows.length-1)*n
  for(let k=1;k<n-1;k++)tri.push(0,k+1,k,end,end+k,end+k+1)
  return surface(parent,p,uv,tri,m)
 }
 function cord(parent,points,radius,m,steps=10,closed=false,sides=5){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
  return mesh(parent,new T.TubeGeometry(curve,steps,radius,sides,closed),m)
 }
 // Small UV windows from the user's frames, applied to the packaging, not the display.
 function printPanel(parent,x,y,z,w,h,file,[left,top,right,bottom],power=.16,segments=12,bulge=.002){
  const p=[x,y,z+bulge],uv=[(left+right)/1920,1-(top+bottom)/864],tri=[]
  for(let k=0;k<segments;k++){
   const t=(k+.5)*Math.PI*2/segments
   const u=Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**power
   const v=Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**power
   p.push(x+w*u/2,y+h*v/2,z)
   uv.push((left+(u+1)*(right-left)/2)/960,1-(top+(1-v)*(bottom-top)/2)/432)
   tri.push(0,k+1,(k+1)%segments+1)
  }
  return surface(parent,p,uv,tri,print(file))
 }
 // The sport stripe follows the curved outer panel rather than hovering in front of it.
 function stripe(parent,x,y,z,w,h,m,curve=0){
  const shape=[[-.5,-.42,-.5],[-.26,.21,-.17],[-.07,.46,-.04],[.16,.28,-.21],[.5,.065,.04]]
  const p=[],uv=[],tri=[]
  shape.forEach(([u,hi,lo],i)=>{
   p.push(x+u*w,y+h*hi,z+curve*u*u,x+u*w,y+h*lo,z+curve*u*u)
   uv.push(u+.5,1,u+.5,0)
   if(i){const j=2*i;tri.push(j-2,j-1,j,j-1,j+1,j)}
  })
  surface(parent,p,uv,tri,m)
 }
 function plinth(height,panels){
  box(unit,0,.029,-.009,W-.036,.058,D-.047,shadow)
  box(unit,0,(height+.055)*.5,-.01,W-.012,height-.055,D-.027,trim)
  for(let i=0;i<panels;i++)
   box(unit,(i-(panels-1)/2)*(W-.012)/panels,(height+.055)/2,D/2-.014,(W-.012)/panels-.004,height-.073,.021,white,.003)
  box(unit,0,height-.006,0,W,.012,D,white)
 }
 function shelf(y,depth=D-.044){
  box(unit,0,y-.012,back+depth/2,W-.034,.024,depth,white)
  box(unit,0,y-.02,back+depth-.002,W-.04,.004,.008,trim)
  for(const x of [-1,1])box(unit,x*(W/2-.038),y-.034,back+depth*.21,.009,.03,depth*.42,chrome)
 }
 function frame(){
  box(unit,0,1.063,-D/2+.009,W-.004,2.12,.018,mat(0xe7e6e1,.82))
  const count=Math.max(1,Math.round(W/.96))
  for(let i=0;i<=count;i++){
   const x=(i/count-.5)*(W-.024)
   box(unit,x,1.131,back+.005,.017,1.984,.014,trim)
   for(let k=0;k<32;k++)box(unit,x,.347+k*.052,back+.0125,.005,.021,.0014,shadow)
  }
  // Freestanding white light box with the photographed header's crimson motif.
  box(unit,0,2.095,back+.052,W,.13,.138,white,.004)
  box(unit,0,2.026,back+.056,W-.012,.007,.084,trim)
  for(let i=0;i<count;i++)stripe(unit,(i+.5-count/2)*W/count,2.092,back+.122,.149,.051,red)
 }
 function sneaker(parent,x,y,z,i,len){
  const root=group(parent,x,y,z)
  root.scale.setScalar(len/.285)
  root.rotation.y=[.26,.42,.18,.34,.51][i%5]
  const [base,accent,sole]=[
   [0,3,0],[1,7,2],[2,9,0],[0,5,0],[1,2,1],[6,2,0],[0,7,2],
   [2,3,0],[7,0,7],[1,7,1],[8,0,8],[0,6,0],[3,4,0],[5,0,5],[0,1,0]
  ][i%15]
  const upper=tint(base),out=tint(sole)
  const solePath=[[-.144,.029,.034,.008],[-.138,.018,.041,.032],[-.102,.005,.032,.055],[-.061,.001,.031,.058],[-.018,.002,.032,.049],[.029,.008,.034,.042],[.071,.003,.037,.048],[.121,.003,.036,.047],[.14,.013,.04,.039],[.142,.028,.034,.032]]
  shell(root,solePath,8,out,.4)
  // Moulded heel, narrow arch and slightly raised toe.
  shell(root,[[-.142,.03,.037,.012],[-.133,.029,.047,.034],[-.103,.026,.055,.049],[-.068,.024,.058,.055],[-.028,.026,.069,.048],[.001,.026,.091,.042],[.03,.027,.112,.04],[.046,.029,.113,.041],[.066,.031,.09,.044],[.099,.034,.088,.043],[.125,.033,.109,.042],[.135,.037,.11,.035],[.14,.036,.08,.02]],12,upper,.78)
  const t=group(root,.088,.091,0)
  t.rotation.z=-.02
  shell(t,[[-.037,-.005,.001,.004],[-.024,-.005,.006,.022],[.012,-.005,.006,.029],[.034,-.004,.003,.017],[.039,-.004,.002,.004]],8,rubber,.8)
  box(root,.14,.063,.002,.005,.045,.033,tint(accent))
  shell(root,[[.072,.026,.033,.043],[.087,.026,.046,.046],[.12,.025,.072,.048],[.136,.026,.053,.033],[.14,.026,.044,.023]],8,tint(accent),.51)
  cord(root,[[-.113,.044,.037],[-.088,.055,.039],[-.068,.058,.031],[-.069,.061,0],[-.068,.058,-.031],[-.088,.055,-.039],[-.113,.044,-.037]],.0013,base===1?shadow:trim,10,false,4)
  for(const side of [1,-1]){
   const logo=group(root,0,.053,.046*side)
   if(side<0)logo.rotation.y=Math.PI
   stripe(logo,0,0,.001,.126,.036,tint(accent),.028*side)
  }
  for(let j=0;j<4;j++){
   const x=-.02+j*.014,y=.077+.010*j
   cord(root,[[x-.006,y-.016,-.036],[x-.002,y-.002,-.017],[x,y,0],[x+.002,y+.001,.018],[x+.003,y-.012,.036]],.0022,base===1?shadow:sign,6,false,4)
  }
  for(let j=0;j<4;j++)box(root,-.089+.022*j,.005,0,.014,.006,.097,sole===0?trim:rubber)
  box(root,.101,.015,.041,.054,.009,.009,tint(accent))
 }
 function shoes(rows,ystart,spacing,maxWidth){
  const count=Math.max(2,Math.round(W/.274))
  const pitch=(W-.056)/count
  for(let j=0;j<rows;j++)for(let i=0;i<count;i++){
   const x=pitch*(i+.5-count*.5),y=ystart+spacing*j
   const z=back+D*.43
   box(unit,x,y-.007,z,pitch*.66,.012,D*.78,white)
   box(unit,x,y-.019,z-.025,.026,.012,D*.58,chrome)
   box(unit,x,y-.02,z+D*.39,.071,.029,.003,trim)
   box(unit,x-.02,y-.021,z+D*.394,.024,.021,.004,(i+j)%3?sign:tint(7))
   box(unit,x+.012,y-.018,z+D*.395,.025,.005,.004,shadow)
   sneaker(unit,x,y,z,(i*5+j*2+(i+j)%4)%15,Math.min(pitch*.982,maxWidth))
  }
 }

 function holdall(x,y,w,h,d,body,contrast,detail,style){
  const obj=group(unit,x,y,back+D*.49)
  const sloped=style==='taper'
  const y1=sloped ? .53 : .91
  const bevel=style==='pack'?.69:.52
  const rows=[[-.5,.15,y1-.14,.24],[-.48,.06,y1-.06,.39],[-.43,.016,y1,.464],[-.34,.001,y1+.04,.49],[-.23,.004,.97-(sloped?.30:0),.494],[0,.008,sloped?.84:.99,.5],[.19,.003,.969,.496],[.33,0,1,.492],[.394,.019,.956,.47],[.47,.043,.812,.418],[.497,.13,.6,.32],[.5,.2,.46,.21]]
  shell(obj,rows.map(([u,a,b,k])=>[u*w,a*h,b*h,k*d]),16,body,bevel)
  const path=[[-.456,.261,.427],[-.412,y1-.145,.463],[-.241,y1-.07,.493],[.05,sloped?.792:.87,.494],[.32,.878,.483],[.414,.75,.461],[.446,.46,.459],[.425,.189,.439],[.3,.11,.478],[.02,.102,.49],[-.345,.112,.478]]
  const toWorld=([u,v,t])=>[u*w,v*h,t*d]
  cord(obj,path.map(toWorld),.0039,detail,38,true,6)
  // Side compartment, matching welt and a contrasting zip slider.
  const pocket=group(obj,-.006,h*.34,d*.478)
  shell(pocket,[[-.407,.013,.3,.012],[-.38,-.12,.39,.047],[-.25,-.211,.333,.063],[.02,-.226,.326,.064],[.324,-.23,.23,.056],[.401,-.182,.06,.029],[.414,-.119,-.02,.01]].map(([u,lo,hi,t])=>[u*w,lo*h,hi*h,t*d]),10,body,.66)
  stripe(pocket,0,.042*h,d*.07,.49*w,.3*h,contrast,-.007)
  const seam=[[-.402,.511,.51],[-.234,.586,.535],[.084,.586,.538],[.306,.522,.522],[.38,.433,.509]]
  cord(obj,seam.map(toWorld),.0026,detail,22)
  const tab=box(obj,.304*w,.483*h,.512*d,.013,.039,.008,chrome)
  tab.rotation.z=-.24
  if(style==='pack'){
   const handle=group(obj,0,0,-d*.184)
   for(const i of [-1,1]){
    cord(handle,[[i*.28*w,.8*h,-.22*d],[i*.37*w,.66*h,-.52*d],[i*.29*w,.18*h,-.48*d],[i*.284*w,.1*h,-.2*d]],.014,detail,15)
   }
   cord(obj,[[-.14*w,.951*h,0],[-.098*w,1.047*h,0],[.12*w,1.035*h,0],[.172*w,.91*h,0]],.009,detail)
  }else{
   for(const side of [-1,1]){
    const strap=group(obj,0,h*.87,side*d*.21)
    cord(strap,[[-w*.146,-.035,0],[-.061,.036,0],[.09,.04,.013],[.21*w,-.009,0]],.009,detail,15)
   }
   if(sloped)cord(obj,[[-.46*w,.339*h,0],[-.412*w,.58*h,0],[.23*w,h*.993,0],[.407*w,h*.925,0]],.006,detail,32)
  }
  const tag=group(obj,w*.336,h*.62,d*.53)
  tag.rotation.z=-.18
  box(tag,0,0,0,.024,.055,.005,sloped?white:red)
  for(let i=0;i<3;i++)box(tag,0,-.014+i*.005,.003,.017,.002,.001,sloped?ink:white)
 }
 function baseBags(){
  const bottom=.345
  plinth(bottom,Math.max(1,Math.round(W/.83)))
  if(r.id==='bag'){
   holdall(0,bottom,W*.845,.267,D*.67,ink,white,rubber,'duffel')
   return
  }
  const pitch=(W-.058)/6
  const panels=[[mat(0xe7beab),tint(0),tint(0)],[tint(3),tint(6),ink],[tint(1),sign,rubber],[ink,white,ink],[white,shadow,ink]]
  for(let i=0;i<4;i++)holdall(pitch*(i-2.5),bottom,pitch*.943,.39-i*.016,D*.53,...panels[i],'pack')
  holdall(pitch*2,bottom,pitch*1.84,.273,D*.66,tint(6),white,white,'duffel')
 }
 function bags(){
  if(isOuter){
   plinth(.295,1)
   const cyan=mat(0x079ca6,.59)
   const set=[[white,cyan,ink],[white,cyan,trim],[ink,red,white],[white,ink,ink]]
   for(let i=0;i<4;i++){
    const y=.295+i*.369
    if(i)shelf(y)
    holdall(0,y,W*.861,.288,D*.639,...set[i],i===1||i===2?'taper':'duffel')
   }
   for(const side of [-1,1])box(unit,side*(W/2-.01),.87,0,.019,1.61,D-.032,white)
  }else{
   baseBags()
   const set=[[white,mat(0xe3bfcf),trim],[tint(6),white,tint(6)],[mat(0x0098c7,.44),ink,ink]]
   for(let i=0;i<3;i++){
    const y=.746+i*.426
    shelf(y)
    holdall(0,y,W*.9,.325,D*.703,...set[i],i===2?'taper':'duffel')
   }
  }
 }
 function peg(x,y,z){
  box(unit,x,y,(z+back)*.5,.005,.005,z-back,chrome)
  box(unit,x,y+.009,z,.005,.023,.005,chrome)
 }
 function packets(isWire){
  const n=Math.max(2,Math.round(W/(isWire?.135:.134))),pitch=(W-.052)/n
  const rows=isWire?7:3
  const wireImages=[[394,80,426,122],[438,71,467,114],[486,67,519,109],[535,61,573,103],[586,56,627,97],[636,54,674,96],[497,206,539,260],[615,265,658,316]]
  const mixImages=[[726,266,765,313],[771,263,814,311],[836,255,865,309],[883,252,924,300]]
  const height=isWire?.173:.17
  for(let j=0;j<rows;j++){
   const y=(isWire?.521:.539)+j*(isWire?.217:.192)
   if(!isWire)shelf(y-.097,D*.55)
   box(unit,0,y+.089,back+.01,W-.033,.013,.018,chrome)
   for(let i=0;i<n;i++){
    if(isWire&&((i===n-1&&j===5)||(i===0&&j===0)))continue
    const x=(i+.5-.5*n)*pitch,z=back+.122+.009*((i*3+j)%3),w=pitch*.89
    const body=isWire?red:ink
    peg(x,y+.087,z+.015)
    box(unit,x,y,z-.036,w,height,.064,body)
    const pick=isWire?wireImages[(i+3*j)%wireImages.length]:mixImages[(j+i)%mixImages.length]
    printPanel(unit,x,y,z,w,height,'wire',pick,.11,12)
    box(unit,x,y+.081,z+.002,.019,.005,.004,trim)
    for(let layer=0;layer<3;layer++)
     box(unit,x,y+.004,z-.02-layer*.014,w+.001,.161,.003,isWire?mat(0xe83a44,.45):shadow)
   }
  }
 }
 function racketWall(){
  plinth(.263,Math.max(1,Math.round(W/.99)))
  // Shafts trail behind the head of the following racket exactly as on overlapping hook displays.
  const n=Math.max(2,Math.round((W-.038)/.221)),pitch=(W-.038)/n
  const colors=[ink,red,trim,mat(0x00778c,.38),mat(0xcd8620,.35),mat(0x314599,.44)]
  const sleeves=[[32,99,71,149],[108,95,146,146],[177,93,213,143],[277,83,315,134],[346,79,382,132],[68,164,108,216],[141,161,181,213],[218,154,262,207],[308,153,345,208],[105,275,146,323],[279,267,314,316],[352,265,390,313]]
  for(let j=0;j<4;j++){
   const cy=1.836-j*.346
   box(unit,0,cy+.125,back+.015,W-.035,.017,.014,trim)
   for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*pitch
    const y=cy+.009*Math.cos(i*2.2+j*1.7)
    const z=back+.081+j*.038
    const obj=group(unit,x,y,z)
    const frame=colors[(j*2+i*5)%colors.length]
    const span=Math.min(.097,pitch*.417),h=.129
    obj.rotation.z=.029*Math.sin(i+j*4.2)
    const rim=Array.from({length:24},(_,t)=>{
     const theta=t*Math.PI/12
     return [span*Math.cos(theta)*(1+.08*Math.sin(theta)),h*Math.sin(theta),0]
    })
    peg(x,y+h-.008,z+.016)
    cord(obj,rim,.006,frame,28,true,6)
    cyl(obj,0,-.244,0,.004,.233,frame,8)
    const grip=i%3===0?rubber:(i%4===0?tint(7):white)
    cyl(obj,0,-.429,0,.013,.173,grip,10)
    cyl(obj,0,-.345,0,.012,.015,frame,10)
    cyl(obj,0,-.516,0,.015,.008,rubber,10)
    if((i+j*3)%5===3){
     for(let k=-8;k<=8;k++){
      const t=k/9,f=Math.sqrt(1-t*t)
      box(obj,0,t*h,0,2*span*f,.0016,.001,trim)
      box(obj,t*span,0,.001,.0016,2*h*f,.001,trim)
     }
    }else{
     const uv=sleeves[(i*3+j*5)%sleeves.length]
     printPanel(obj,0,0,.0002,span*1.953,h*1.979,'wire',uv,1,24,.006)
    }
    if((i+j)%4===0){
     const tag=group(obj,.015,-.209,.008)
     tag.rotation.z=.11
     box(tag,0,0,0,.032,.06,.002,white)
     box(tag,0,.017,.0016,.029,.012,.001,frame)
    }
   }
  }
 }
 function cases(){
  plinth(.263,1)
  const n=4,pitch=(W-.044)/n
  const samples=[ink,red,rubber,mat(0x158f87),mat(0x503a78),mat(0x007bc6)]
  for(let j=0;j<4;j++){
   const y=1.797-j*.373
   box(unit,0,y+.141,back+.009,W-.038,.016,.017,trim)
   for(let i=0;i<n;i++){
    const x=(i+.5-n*.5)*pitch,z=back+.135
    const tintCode=[1,0,3,5,2,9][(i+j*2)%6]
    peg(x,y+.144,z+.009)
    box(unit,x,y,z-.036,pitch*.822,.278,.061,tint(tintCode),.012)
    const front=samples[(i*2+j)%samples.length]
    box(unit,x,y,z,pitch*.8,.27,.013,front,.005)
    stripe(unit,x,y,z+.008,pitch*.59,.061,tintCode===1?white:trim)
    box(unit,x,y-.035,z+.009,pitch*.43,.004,.002,trim)
    for(const u of [-1,1])box(unit,x+u*pitch*.329,y,z+.008,.003,.218,.003,trim)
    box(unit,x-.009,y+.106,z+.008,.047,.013,.003,ink)
    box(unit,x-.032,y-.122,z+.011,.034,.048,.004,white)
   }
  }
 }
 if(!isOuter)frame()
 if(r.id==='case')cases()
 else if(r.id==='wire'){plinth(.313,1);packets(true)}
 else if(r.id==='mix'){plinth(.313,1);packets(false);shoes(4,1.114,.228,.276)}
 else if(r.type==='鞋墙'){baseBags();shoes(5,.775,.252,.281)}
 else if(r.type==='背包架')bags()
 else racketWall()
}

