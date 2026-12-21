'use strict'
// Freestanding displays, measured in metres with their fronts along local +Z.
// The moulded limbs and jersey patterns are independent of the stock quantities.
function makeMannequins(a,r,g){
 const T=THREE,V=T.Vector3,pi=Math.PI,tau=pi*2,plusY=new V(0,1,0)
 const {cos,sin,pow,abs}=Math
 const vec=q=>new V(...q)
 const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,side:T.DoubleSide})
 const chalk=0xc6ba9f,slate=0x47484b,red=0xc60c26,sea=0x70d0d2,night=0x101724
 const black=0x202125,blue=0x345795,cream=0xffe6ac,snow=0xf0f0e9,copper=0xf2b444
 const paint=c=>a.mat(c,.54),steel=a.mat(0x8c9096,.28,.82)
 const bead=(p,q,w,h,d,c)=>a.ball(p,...q,w,h,d,paint(c))
 function axis(p,A,B){
  const v=vec(B).sub(vec(A)),length=v.length(),root=a.group(p,...A)
  root.quaternion.setFromUnitVectors(plusY,v.normalize())
  return {root,length}
 }
 function rod(p,A,B,r,c,segments=8){
  const {root,length}=axis(p,A,B)
  return a.cyl(root,0,length/2,0,r,length,typeof c==='number'?paint(c):c,segments)
 }
 function piping(p,points,radius,c,segments=14,round=5){
  const path=new T.CatmullRomCurve3(points.map(vec))
  a.mesh(p,new T.TubeGeometry(path,segments,radius,round,false),typeof c==='number'?paint(c):c)
 }
 // Each row is [height, half-width, half-depth, forward shift, seam shade, lateral shift].
 // Rings winding from front to right are closed without a split in the normals.
 function garment(p,rows,c,{n=18,wrinkles=0,gap=0,dye=null,tilt=0,oval=1}={}){
  const rgb=new T.Color(c),xyz=[],colors=[],indices=[],uv=[]
  const width=n+(gap?1:0),f=v=>Math.sign(v)*pow(abs(v),oval)
  const add=(x,y,z,col,k,u,v)=>{
   xyz.push(x,y,z);colors.push(col.r*k,col.g*k,col.b*k);uv.push(u,v)
  }
  for(let j=0;j<rows.length;j++){
   const [y,rx,rz=rx,z0=0,light=1,x0=0]=rows[j],v=j/(rows.length-1)
   for(let i=0;i<width;i++){
    const u=i/n,t=gap+u*(tau-2*gap),s=sin(t),b=cos(t)
    const fold=wrinkles*(.66*sin(t*7+y*4)+.34*sin(t*12-y*9.3))
    const x=x0+rx*f(s)*(1+fold),z=z0+rz*f(b)*(1+fold)
    const yy=y+tilt*s+.009*sin(3*t+y*6)*Math.min(1,wrinkles*18)
    const col=dye?.(x,y,z,s,b)??rgb
    add(x,yy,z,col,light*(1+fold*1.1),u,v)
    if(j>0&&i<n){
     const a=(j-1)*width+i,d=(j-1)*width+(i+1)%width
     indices.push(a,d,a+width,d,d+width,a+width)
    }
   }
  }
  for(const head of [false,true]){
   const j=head?rows.length-1:0,start=j*width,center=xyz.length/3
   const [y,,,z=0,l=1,x=0]=rows[j]
   add(x,y,z,rgb,l*.87,.5,.5)
   for(let i=0;i<n;i++){
    const k=start+i,h=start+(i+1)%width
    if(head)indices.push(center,k,h);else indices.push(center,h,k)
   }
  }
  const geometry=new T.BufferGeometry()
  for(const [k,data,size] of [['position',xyz,3],['color',colors,3],['uv',uv,2]])geometry.setAttribute(k,new T.Float32BufferAttribute(data,size))
  geometry.setIndex(indices);geometry.computeVertexNormals()
  return a.mesh(p,geometry,shell)
 }
 function taper(p,A,B,radii,color,wrinkles=0){
  const {root,length}=axis(p,A,B)
  garment(root,radii.map(([t,r,d])=>[t*length,r,d||r]),color,{n:12,wrinkles})
 }
 // Baffles are continuous rounded folds; the pinched stitch line casts a small shadow.
 function quilt(p,lo,hi,count,width,depth,color,gap=0,shoulders=false){
  const rows=[]
  for(let i=0;i<count;i++){
   for(const [v,inset,shade] of [[0,.937,.70],[.15,.993,.94],[.46,1.012,1],[.83,.995,.99]]){
    const t=(i+v)/count,y=lo+t*(hi-lo),waist=1-.066*sin(t*pi)+.018*cos(t*2*pi)
    rows.push([y,width*inset*waist,depth*inset,0,shade])
   }
  }
  rows.push([hi,width*.952,depth*.94,0,.78])
  if(shoulders)rows.push([hi+.04,width*.88,depth*.83],[hi+.083,width*.63,depth*.65],[hi+.095,.088,.081])
  garment(p,rows,color,{n:shoulders?26:14,wrinkles:.027,gap,oval:shoulders?.8:.95})
 }
 function boot(p,q,angle,tilt,color){
  const boot=a.group(p,...q)
  boot.rotation.order='YXZ';boot.rotation.set(tilt,angle,0)
  // Heel cuff and tongue slope into the toe box.
  garment(boot,[[-.078,.048,.135,.043],[-.06,.053,.139,.044],[-.047,.054,.14,.044],[-.04,.052,.137,.044]],snow,{n:14,oval:.75})
  garment(boot,[[-.044,.052,.138,.044],[-.025,.052,.138,.044],[-.008,.05,.119,.031],[.034,.046,.078,-.001],[.054,.042,.06,-.02],[.059,.04,.052,-.02]],color,{n:14,oval:.76})
  for(const side of [-1,1]){
   piping(boot,[[.045*side,.013,-.067],[.053*side,-.016,.012],[.046*side,-.02,.115]],.0056,snow,6,4)
  }
  for(let i=0;i<4;i++)rod(boot,[-.028,.034-i*.012,.048+i*.021],[.028,.036-i*.012,.052+i*.021],.0036,snow,5)
 }
 function leg(p,hip,knee,ankle,color,shorts,angle=0,tilt=0){
  taper(p,hip,knee,[[0,.089],[.24,.087],[.56,.073],[.82,.055],[1,.046]],color)
  bead(p,knee,.096,.104,.105,color)
  taper(p,knee,ankle,[[0,.043],[.18,.053],[.36,.057],[.56,.049],[.8,.033],[1,.031]],color)
  const top=vec(ankle).lerp(vec(knee),.28).toArray()
  taper(p,top,ankle,[[0,.037],[.09,.04],[.16,.036],[.5,.035],[.63,.036],[1.08,.033]],snow,.02)
  boot(p,ankle,angle,tilt,shorts===red?0xebe6d8:night)
  if(shorts===null)return
  const end=shorts===red?.56:.83
  const hem=vec(hip).lerp(vec(knee),end).toArray()
  taper(p,hip,hem,[[-.16,.102,.117],[.23,.113,.12],[.63,.11,.119],[.86,.111,.114],[.97,.116,.12],[1,.114,.119]],shorts,.059)
  const side=Math.sign(hip[0])
  const trim=axis(p,hip,hem)
  piping(trim.root,[[side*.101,0,.041],[side*.102,trim.length*.58,.043],[side*.106,trim.length*.985,.043]],shorts===red?.0045:.0075,snow,6)
 }
 function hand(p,q,v,c){
  const dir=vec(v).normalize(),{root}=axis(p,q,vec(q).add(dir).toArray())
  bead(root,[0,.043,0],.067,.112,.049,c)
  for(let i=0;i<4;i++)rod(root,[i*.014-.022,.07,0],[i*.013-.02,.121-Math.abs(i-1)*.008,.012],.0075,c,6)
  rod(root,[.024,.026,0],[.042,.084,.021],.012,c,7)
 }
 function racket(p,grip,angle){
  const u=a.group(p,...grip)
  u.rotation.set(-.12,.1,angle)
  rod(u,[0,-.07,0],[0,.101,0],.014,night)
  rod(u,[0,.101,0],[0,.39,0],.004,steel)
  const ring=new T.Mesh(new T.TorusGeometry(.107,.006,6,36),paint(0x22324a))
  ring.position.y=.508;ring.scale.y=1.25;u.add(ring)
  for(let i=-6;i<=6;i++){
   const k=i/7,x=.105*k,y=.132*k,r=Math.sqrt(1-k*k)
   rod(u,[x,.508-.132*r,0],[x,.508+.132*r,0],.0009,0xd5cfc0,4)
   rod(u,[-.105*r,.508+y,0],[.105*r,.508+y,0],.0009,0xd5cfc0,4)
  }
 }
 function jersey(p,jump){
  const base=jump?sea:red,paint1=new T.Color(jump?0x0c6181:0xf7e5d3),paint2=new T.Color(jump?0xc2e4dc:0x67142b)
  const rows=[]
  for(let i=0;i<=19;i++){
   const t=i/19
   rows.push([.89+.526*t,.18+.021*cos(t*tau)+.016*t,.111+.01*cos(t*tau)+.009*t,.003*t,i===0?.74:1])
  }
  rows.push([1.452,.221,.118],[1.488,.208,.106],[1.52,.158,.093],[1.534,.09,.082])
  garment(p,rows,base,{n:56,wrinkles:.047,tilt:jump?.036:-.014,dye:(x,y,z,s,b)=>{
   const u=x+.025*sin(32*y+7*b)
   if(jump&&abs(.84*(y-.99)-abs(u+.036))<.06)return paint1
   if(jump&&abs(u+.024)<.028)return paint2
   if(!jump&&y<1-.052*sin(25*x))return u>.012?paint2:paint1
  }})
  // Small heat-transfer chest accent, flush against the outer knit.
  const logo=a.group(p,-.11,1.393,.105)
  logo.rotation.y=-.29
  piping(logo,[[-.021,0,0],[-.012,.006,.002],[.023,.001,.002]],.004,snow,6,4)
  const neck=a.group(p,0,1.522,0)
  neck.rotation.z=jump?.143:-.078
  a.cyl(neck,0,.052,0,.069,.124,paint(chalk),22)
  a.cyl(neck,0,.008,0,.088,.021,paint(jump?sea:night),22)
  a.cyl(neck,0,.016,0,.089,.005,paint(snow),22)
  // Sleeve seams follow the mannequin's actual shoulder and elbow angle.
  function arm(side,elbow,wrist){
   const shoulder=[.178*side,1.423+(jump?.033:-.013)*side,0]
   taper(p,shoulder,elbow,[[0,.061],[.29,.061],[.75,.05],[1,.041]],chalk)
   bead(p,elbow,.085,.085,.09,chalk)
   const sleeve=vec(shoulder).lerp(vec(elbow),.515).toArray()
   bead(p,shoulder,.166,.166,.166,base)
   taper(p,shoulder,sleeve,[[0,.084],[.23,.086],[.58,.077],[.95,.081],[1,.082]],base,.049)
   taper(p,elbow,wrist,[[0,.04],[.22,.046],[.45,.043],[.9,.028],[1,.027]],chalk)
   hand(p,wrist,vec(wrist).sub(vec(elbow)).toArray(),chalk)
  }
  if(jump){
   arm(-1,[-.44,1.289,.042],[-.496,1.58,.021])
   arm(1,[.49,1.55,.062],[.727,1.704,.087])
   racket(p,[-.505,1.63,.026],-.89)
  }else{
   arm(-1,[-.255,1.167,.19],[.023,1.1,.317])
   arm(1,[.355,1.18,.127],[.33,1.289,.359])
   racket(p,[.33,1.316,.403],-.51)
  }
 }
 function parka(p,c,child=false){
  const gold=c===cream,body=child?.915:.545,gap=child?.493:.076,plastic=gold?0x383236:slate
  const high=1.433,width=child?.242:.267
  // Recessed lining, sculpted hood, front binding and individual zipper teeth.
  if(child){
   garment(p,[[.877,.19,.121],[1.02,.181,.12],[1.24,.196,.121],[1.411,.2,.114],[1.496,.083,.081]],0xffedb1,{wrinkles:.032})
   a.box(p,0,1.26,.121,.22,.032,.005,paint(copper))
   for(const side of [-1,1])bead(p,[side*.109,1.475,.037],.114,.117,.135,blue)
  }else{
   garment(p,[[body,.166,.129],[high,.191,.146],[1.535,.103,.083]],night)
  }
  quilt(p,body,high,child?6:9,width,.174,c,gap,true)
  const hood=a.group(p,0,1.454,-.064)
  hood.rotation.x=gold?.19:.035
  garment(hood,[[0,.215,.165],[.066,.215,.196],[.123,.18,.163],[.159,.127,.123]],c,{gap:.7,n:24,wrinkles:.044})
  garment(hood,[[.044,.15,.129],[.133,.165,.141],[.162,.113,.113]],night,{n:20,gap:.61})
  if(gold){
   // Open hood shells turn back to form a rolled hem.
   const hoodRim=[[-.125,.036,.132],[-.145,.158,.098],[-.133,.265,.055],[0,.322,.004],[.134,.265,.055],[.145,.158,.098],[.125,.036,.132]]
   piping(hood,hoodRim,.026,cream,24,8)
   const canopy=a.group(hood,0,0,-.048)
   canopy.rotation.x=-.19
   garment(canopy,[[.077,.138,.1],[.177,.167,.128],[.24,.147,.125],[.29,.116,.113],[.321,.076,.071],[.334,.023,.043]],cream,{n:20,gap:.82,wrinkles:.035})
   bead(hood,[0,.167,.005],.329,.318,.235,cream)
   bead(hood,[0,.161,.053],.246,.282,.189,night)
  }
  if(!gold)bead(hood,[0,.058,.015],.354,.198,.228,c)
  a.cyl(p,0,1.562,0,.067,.13,paint(plastic),16)
  if(child){
   bead(p,[0,1.701,.006],.226,.286,.218,plastic)
   garment(p,[[1.767,.117,.113],[1.812,.112,.113],[1.838,.083,.087],[1.858,.04,.045]],0xf7e4ae)
   const brim=bead(p,[0,1.768,.112],.197,.021,.15,0xedd5a0);brim.rotation.x=.14
  }
  for(const i of [-1,1]){
   const off=child?.129:.031
   piping(p,[[i*off,body,.17],[i*off,body+.27,.17],[i*off,1.356,.17],[i*(off+.034),1.51,.11]],.009,gold?0x513e22:night,16)
   if(!child){
    piping(p,[[.168*i,.931,.145],[.159*i,1.005,.155],[.145*i,1.122,.164]],.009,night)
    for(let k=0;k<5;k++)bead(p,[i*.048,body+.095+k*.17,.173],.011,.011,.006,0x403d3b)
   }
  }
  a.box(p,.124,1.37,.167,.052,.013,.004,paint(gold?night:snow))
  function arm(i,elbow,wrist){
   const upper=[i*.218,1.39,0]
   const puff=(v,to,r)=>{
    const {root,length}=axis(p,v,to)
    quilt(root,-.013,length+.006,4,r,r*.96,c)
   }
   puff(upper,elbow,.111)
   bead(p,upper,.225,.207,.217,c);bead(p,elbow,.192,.19,.2,c)
   puff(elbow,wrist,.098)
   rod(p,vec(wrist).lerp(vec(elbow),.083).toArray(),wrist,.086,night,12)
   hand(p,wrist,vec(wrist).sub(vec(elbow)).toArray(),plastic)
  }
  if(child){
   for(const i of [-1,1])arm(i,[.303*i,1.115,.039],[.298*i,.817,.043])
  }else{
   arm(-1,[-.435,1.194,.126],[-.151,1.082,.311])
   arm(1,gold?[.368,1.134,.13]:[.324,1.105,.032],gold?[.523,.926,.303]:[.333,.833,.119])
   // Paper price label at the lower fastening.
   const tag=a.group(p,.047,body+.004,.184);tag.rotation.z=-.115
   a.box(tag,0,0,0,.06,.097,.003,paint(red))
   a.box(tag,0,-.008,.002,.048,.057,.003,paint(0xffefda))
   if(!gold){
    const bag=a.group(p,.355,.53,.128)
    bag.rotation.z=.055
    a.box(bag,0,0,0,.312,.307,.144,paint(0xc31625),.003)
    a.box(bag,0,.153,0,.294,.004,.129,paint(0x70182a))
    for(const i of [-1,1])piping(bag,[[-.082,.15,.057*i],[-.044,.221,.012*i],[.041,.219,.012*i],[.084,.15,.057*i]],.004,0xc1ac85)
    a.box(bag,0,.01,.074,.136,.021,.003,paint(snow))
   }
  }
 }
 function stand(p,x,d,w=.45){
  a.box(p,x,.012,d,w,.022,.375,steel,.005)
  a.box(p,x,.026,d,.076,.007,.076,steel)
 }
 if(r.id==='jump'){
  const p=a.group(g,0,.306,0)
  p.rotation.y=-.114
  stand(g,.025,-.088,.486)
  rod(g,[.025,.025,-.088],[.025,1.235,-.088],.012,steel)
  jersey(p,true)
  leg(p,[-.081,.929,0],[-.172,.526,.108],[-.321,.18,-.061],chalk,night,.1,1.23)
  leg(p,[.089,.929,0],[.105,.529,-.028],[-.2,.546,-.276],chalk,night,-.64,1.41)
  garment(p,[[.755,.21,.125],[.907,.192,.119],[.936,.164,.108]],night,{wrinkles:.044})
  return
 }
 const poses=[[-1.54,.17],[-.72,-.16],[.23,.165],[1.3,-.246]]
 poses.forEach(([x,angle],i)=>{
  const p=a.group(g,x,.016,0);p.rotation.y=angle
  stand(g,x,0,i===0?.812:.423)
  if(!i){
   jersey(p,false)
   garment(p,[[.793,.211,.135],[.886,.205,.141],[.914,.19,.118]],red,{wrinkles:.063})
   leg(p,[-.092,.913,0],[-.314,.543,.078],[-.354,.085,.012],chalk,red,-.45)
   leg(p,[.092,.913,0],[.206,.513,.004],[.382,.084,-.095],chalk,red,.36)
   return
  }
  const child=i===1
  if(child)p.scale.setScalar(.718)
  parka(p,[0,blue,black,cream][i],child)
  for(const side of [-1,1]){
   const knee=[.096*side,.505,side*.032],ankle=[side*.127,.085,side*.055]
   const hip=[.085*side,.95,0]
   leg(p,hip,knee,ankle,slate,null,side*.134)
   if(child)taper(p,hip,ankle,[[0,.099],[.39,.092],[.6,.081],[.94,.066],[1,.063]],night,.048)
  }
 })
}

