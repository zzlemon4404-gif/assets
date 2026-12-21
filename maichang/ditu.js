'use strict'
// Orthographic camera. Geometry uses metres and +Z up. Display models do not encode SKU counts.
const DituJianhua=(()=>{
 const rad=Math.PI/180, clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
 const ink='#151b23', metal='#a1a9b2', pale='#d9e2ea', enamel='#d1d6dc'
 const fabric=['#acdedb','#db8c69','#778bb7','#e1c593','#92aa85','#c48694','#cdd7e0']
 const shade=(color,k)=>{
  const n=parseInt(color.slice(1),16)
  return '#'+[16,8,0].map(i=>clamp(Math.round((n>>i&255)*k),0,255).toString(16).padStart(2,'0')).join('')
 }
 // Source UVs use the 960 × 432 video frames. Static facings are illustrative, never inventory data.
 const photos=new Map()
 function photo(key){
  if(!photos.has(key)){
   const img=new Image()
   photos.set(key,img)
  }
  return photos.get(key)
 }
 // Map one or two affine triangles to the projected face. Clip to the underlying 3D polygon.
 function texture(ctx,uv,pts,project){
  const [img,a,b,c,d,e,f,g,h]=uv
  if(!img.naturalWidth)return
  const mapped=uv.basis?uv.basis.map(project):[pts[2],pts[3],pts[0],pts[1]]
  ctx.save();ctx.clip()
  function triangle([x,y],[u,v],[i,j],[p,q],[r,s],[t,w],partial){
   u-=x;v-=y;i-=x;j-=y
   const det=u*j-v*i
   if(!det)return
   const m=((r-p)*j-(t-p)*v)/det,n=((s-q)*j-(w-q)*v)/det
   const o=((t-p)*u-(r-p)*i)/det,l=((w-q)*u-(s-q)*i)/det
   ctx.save()
   if(partial){
    ctx.beginPath();ctx.moveTo(p,q);ctx.lineTo(r,s);ctx.lineTo(t,w);ctx.closePath();ctx.clip()
   }
   ctx.transform(m,n,o,l,p-m*x-o*y,q-n*x-l*y)
   ctx.drawImage(img,0,0,960,432)
   ctx.restore()
  }
  const [tl,tr,br,bl]=mapped
  if(e===undefined)triangle([a,b],[c,b],[a,d],tl,tr,bl,false)
  else{
   triangle([a,b],[c,d],[e,f],tl,tr,br,true)
   triangle([a,b],[e,f],[g,h],tl,br,bl,true)
  }
  ctx.restore()
 }
 // Mannequin silhouettes sampled on the actual display stand, extruded in local depth.
 const mannequins=[
  ['front',.36,1.82,'#a92d36',[[207,196],[215,175],[240,154],[238,126],[258,126],[267,161],[290,169],[310,188],[321,232],[334,230],[343,256],[323,250],[307,231],[295,274],[309,292],[324,336],[317,340],[342,431],[327,431],[294,354],[265,326],[243,345],[229,339],[222,367],[218,431],[202,431],[197,365],[212,328],[226,305],[234,278],[251,270],[224,239]]],
  ['display',.29,1.32,'#2f5083',[[182,377],[203,280],[218,263],[208,217],[217,198],[252,199],[265,241],[292,275],[300,394],[286,403],[281,383],[258,390],[258,431],[208,431],[210,383],[184,394]]],
  ['display',.376,1.86,'#252533',[[340,227],[353,186],[390,158],[415,143],[421,131],[455,139],[467,157],[499,178],[518,221],[505,320],[498,358],[525,366],[525,431],[445,431],[445,391],[431,431],[405,431],[409,382],[376,384],[385,289],[400,298],[386,276],[354,258]]],
  ['display',.41,1.89,'#e7dcbd',[[613,202],[637,170],[671,157],[693,123],[718,130],[732,166],[755,180],[800,290],[811,315],[783,305],[737,235],[712,398],[700,398],[693,431],[670,431],[684,399],[659,390],[650,431],[632,431],[637,391],[615,394],[641,239],[615,221]]],
  ['jump',2.25,1.96,'#3c989c',[[284,43],[295,24],[302,25],[304,87],[334,70],[377,47],[378,32],[404,39],[411,48],[456,46],[535,0],[571,0],[457,65],[438,99],[440,177],[457,194],[439,277],[398,276],[361,342],[343,384],[327,371],[342,286],[367,258],[336,267],[317,307],[303,285],[314,243],[362,246],[360,175],[349,95],[302,108],[289,103]]]
 ]
 function fixture(r){
  const sin=Math.sin(r.axis),cos=Math.cos(r.axis)
  const sx=r.width/2,sy=r.depth/.8,sz=r.height/(r.type==='前台'?1.52:2.08)
  const world=([x,y,z])=>[r.x+x*sx*cos-y*sy*sin,r.y+x*sx*sin+y*sy*cos,z*sz]
  // Parts occupy vertical shelves. Paint each shelf back to front before the next level.
  const parts=[]
  let level=0
  const colors='#d6dee9'
  function prism(path,near,far,c,upright=true){
   const face=(d)=>path.map(([x,y])=>world(upright?[x,d,y]:[x,y,d]))
   const a=face(near),b=face(far),faces=[]
   // Winding is counter-clockwise in local (x,z) for upright prisms, (x,y) for floors.
   if(upright)faces.push([a,shade(c,.8)],[b.slice().reverse(),c])
   else faces.push([b,shade(c,1.16)])
   for(let i=0;i<path.length;i++){
    const j=(i+1)%path.length,dx=path[j][0]-path[i][0],dy=path[j][1]-path[i][1]
    const len=Math.hypot(dx,dy)
    const k=upright ? .82-.22*dx/len-.09*dy/len:.83-.065*dy/len-.085*dx/len
    const side=[a[i],a[j],b[j],b[i]]
    faces.push([upright?side.reverse():side,shade(c,k)])
   }
   const center=path.reduce((v,[x,y])=>[v[0]+x/path.length,v[1]+y/path.length],[0,0])
   parts.push({faces,level,x:center[0],y:upright?(near+far)/2:center[1]})
  }
  function box(x,y,z,w,d,h,c){
   prism([[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]],z,z+h,c,false)
  }
  function shape(x,y,z,w,d,h,c,path){
   prism(path.map(([a,b])=>[x+a*w,z+b*h]),y-d/2,y+d/2,c)
  }
  function mapLast(face,spec){
   const [name,...uv]=spec
   parts.at(-1).faces[face][2]=[photo(name),...uv]
  }
  function mannequin(index,x){
   const [file,w,h,c,path]=mannequins[index]
   const X=path.map(p=>p[0]),Y=path.map(p=>p[1])
   const a=Math.min(...X),b=Math.min(...Y),right=Math.max(...X),bottom=Math.max(...Y)
   const base=index===4 ? .12:.04
   const local=([i,j])=>[x+w*((i-a)/(right-a)-.5),base+h*(bottom-j)/(bottom-b)]
   const outline=path.map(local)
   let area=0
   for(const [i,p] of outline.entries()){
    const q=outline[(i+1)%outline.length]
    area+=p[0]*q[1]-q[0]*p[1]
   }
   if(area<0)outline.reverse()
   prism(outline,-.065,.065,c)
   const f=parts.at(-1).faces
   // Side polygons should not occlude the detail of a concave front.
   for(const [face,y] of [[0,-.065],[1,.065]]){
    const uv=[photo(file),a,b,right,bottom]
    uv.basis=[[x-w/2,y,base+h],[x+w/2,y,base+h],[x+w/2,y,base],[x-w/2,y,base]].map(world)
    f[face][2]=uv;f[face][3]=true
   }
   f.push(...f.splice(0,2))
  }
  function rack(){
   const white='#ebedf1'
   const type={
    racket:'球拍墙',case:'配件架',wire:'配件架',mix:'鞋墙',shoe:'鞋墙',bag:'背包架',
    outbag:'背包架',wall:'衣架',coat:'衣架',sport:'衣架',tube:'通用货架',sock:'配件架'
   }[r.id]
   if(r.type!==type)return false
   function panel(z,h,img,y=.02,d=.46,w=1.94){
    box(0,y,z,w,d,h,white)
    mapLast(3,img)
   }
   function shelf(z,depth=.75){
    level++
    box(0,0,z,2,depth,.023,white)
    level++
   }
   if(r.id==='tube'){
    box(0,0,.185,1.96,.78,1.78,white)
    mapLast(1,['other',660,45,859,51,855,412,666,412])
    mapLast(3,['other',660,45,859,51,855,412,666,412])
    for(const i of [2,4])mapLast(i,['tube',428,18,533,15,519,425,429,427])
    level++
    for(let i=0;i<7;i++){
     const x=-.817+i*.272
     const ring=ellipse.map(([a,b])=>[x+.254*a,.5*(b-.5)])
     prism(ring,1.965,2.08,i<3?'#f4ede1':'#b82430',false)
    }
    return true
   }
   if(r.id==='coat'||r.id==='sport'){
    const jacket=r.id==='coat'
    const img=jacket?['coat',422,198,615,179,621,427,426,427]:['sport',362,149,518,126,540,392,375,405]
    panel(.31,1.35,img,0,.56,1.78)
    mapLast(1,img)
    for(let i of [-1,1])box(i*.95,0,.185,.10,.78,1.52,white)
    shelf(1.704)
    box(0,0,1.727,1.1,.48,.347,jacket?'#e6e9f1':'#414450')
    const bag=jacket?['coat',394,64,526,140]:['sport',310,8,444,92]
    mapLast(1,bag);mapLast(3,bag)
    return true
   }
   if(r.id==='sock'){
    box(0,0,.185,2,.79,.286,white)
    level++
    panel(.47,1.59,['sock',404,50,665,4,690,220,452,312],0,.39)
    mapLast(1,['other',298,86,647,108,638,395,324,352])
    return true
   }
   // Separate shelf lips, plinths, top trims and facing photos keep the display's depth.
   box(0,-.363,.185,1.99,.074,1.895,white)
   parts.at(-1).back=true
   box(0,0,.185,2,.74,.19,white)
   shelf(.375)
   if(r.id==='shoe'||r.id==='bag'){
    panel(.398,.353,r.id==='shoe'?['shoes',151,226,549,273,551,355,149,321]:['shoes',580,286,742,393])
    shelf(.751)
    if(r.id==='shoe'){
     panel(.774,1.211,['rear',174,150,553,115,553,409,174,408],-.057,.49)
    }else{
     panel(.774,1.211,['rear',555,116,757,95,757,423,561,410])
    }
   }else if(r.id==='wall'){
    panel(.398,.835,['wall',0,40,749,37,746,403,0,390])
    shelf(1.233)
    box(-.668,-.154,1.256,.636,.27,.729,white)
    mapLast(3,['rear',815,121,958,342])
    box(.313,-.154,1.256,1.29,.27,.729,white)
    mapLast(3,['gate',145,119,258,201])
   }else if(r.id==='outbag'){
    panel(.398,1.587,['coat',625,26,779,18,776,351,631,318])
   }else if(r.id==='racket'){
    // The frame contains four columns, repeated to span the long racket display.
    for(let i=0;i<2;i++){
     box((i-.5)*.982,-.15,.398,.98,.33,1.587,white)
     mapLast(3,i?['wire',3,72,385,427]:['left',534,132,900,92,900,372,534,367])
    }
   }else{
    const images={wire:['wire',394,72,705,48,703,378,404,380],mix:['mix',399,19,669,26,669,390,402,404],case:['left',426,149,530,132,531,368,427,372]}
    panel(.398,1.587,images[r.id],-.109,.38)
   }
   level++
   box(0,-.064,1.984,2,.663,.096,white)
   mapLast(3,['rear',179,126,521,102,521,121,179,145])
   // Supplied photos show signs above the wall displays. All heights remain illustrative.
   if(['shoe','bag','wall','racket','case','wire','mix'].includes(r.id)){
    level++
    box(0,-.36,2.079,2,.08,.54,'#c4bdb5')
    const poster={
     wall:['upper',207,26,799,9,835,276,178,306],
     shoe:['hall',249,0,421,55],
     racket:['case',372,14,555,78,556,191,367,155],
     wire:['case',613,96,712,134,712,219,614,205]
    }[r.id]
    if(poster){
     box(0,-.299,2.138,r.id==='racket'?1.16:1.73,.035,.421,ink)
     mapLast(3,poster)
    }
   }
   return true
  }
  const round=[[-.4,0],[.4,0],[.5,.12],[.5,.7],[.37,.92],[.18,1],[-.18,1],[-.37,.92],[-.5,.7],[-.5,.12]]
  const ellipse=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8)/2,.5+Math.sin(i*Math.PI/8)/2])
  const tee=[[-.33,0],[.33,0],[.31,.58],[.48,.48],[.6,.79],[.22,1],[.08,.9],[-.08,.9],[-.22,1],[-.6,.79],[-.48,.48],[-.31,.58]]
  const shoe=[[-.5,.07],[-.45,0],[.42,0],[.5,.13],[.48,.31],[.18,.48],[-.08,.98],[-.26,.74],[-.44,.92]]
  if(!['display','lobby'].includes(r.id)){
   box(0,0,0,2,.8,.12,metal)
   level++
   box(0,0,.12,2,.8,.065,enamel)
  }
  level++
  const desk=r.type==='前台',height=desk?1.52:2.08
  if(r.type==='设施'||r.id==='room'){
   switch(r.id){
    case 'room':
     box(0,-.36,.185,2,.08,1.82,'#9aa6ae')
     for(let i of [-1,1])box(.94*i,0,.185,.12,.76,1.82,'#c4ccd3')
     box(-.26,.03,.185,1.18,.54,.405,'#525d70')
     level++
     box(-.26,.03,.59,1.18,.54,.1,ink)
     level++
     for(let i=5;i<14;i++)box(-.83+i*.128,.293,.24,.13,.09,1.77,i%2?'#626d86':'#8996ac')
     level++
     box(0,0,2,2,.8,.08,pale)
     break
    case 'bench':
     for(let i of [-1,1])box(.8*i,0,.185,.17,.65,1.12,ink)
     level++
     box(0,0,1.3,2,.8,.16,ink)
     level++
     for(let i of [-1,1])box(.5*i,0,1.46,.967,.78,.62,'#818b9b')
     break
    case 'gate':
     // Only the direction is known. Do not infer the number of passageways.
     box(0,0,.185,1.92,.42,1.7,'#596779')
     mapLast(3,['jump',463,139,653,220])
     level++
     box(0,0,1.885,2,.48,.13,metal)
     level++
     prism([[-.05,.18],[-.05,-.02],[-.11,-.02],[0,-.18],[.11,-.02],[.05,-.02],[.05,.18]],2.015,2.08,pale,false)
     break
    case 'machine':
     box(0,0,.185,.37,.18,1.26,ink)
     level++
     box(0,0,1.445,1.96,.67,.256,ink)
     mapLast(3,['machine',608,191,726,247]);mapLast(1,['machine',608,191,726,247])
     level++
     for(let i of [-1,1])box(i*.72,0,1.7,.29,.47,.36,'#c83439')
     prism(ellipse.map(([x,y])=>[x*1.14,(y-.5)*.48]),1.705,1.81,metal,false)
     level++
     prism(ellipse.map(([x,y])=>[x*1.01,(y-.5)*.39]),1.81,1.817,ink,false)
     break
    case 'lobby':break
    case 'display':
     for(let i=0;i<4;i++){
      box(i*.49-.73,0,.005,.23,.49,.032,ink)
      mannequin(i,i*.49-.73)
     }
     break
    case 'jump':
     box(0,0,.185,.046,.04,.67,metal)
     mannequin(4,0)
     break
    default:box(0,0,.185,1.94,.75,1.895,metal)
   }
  }else if(desk){
   box(0,0,.19,1.92,.72,.75,'#e5e8df')
   mapLast(3,['desk',267,147,433,252,436,430,284,330])
   level++
   box(0,0,.94,2,.8,.09,'#e5e7ef')
   level++
   box(-.45,0,1.03,.2,.16,.18,metal)
   box(.45,.08,1.03,.48,.24,.04,ink)
   level++
   box(-.45,0,1.2,.61,.08,.32,ink)
   box(-.45,.045,1.225,.54,.02,.26,'#80b8bb')
  }else if(!rack()){
   const levels=({'背包架':2,'鞋墙':4,'配件架':3,'球拍墙':1,'衣架':1})[r.type]||3
   const step=1.79/levels
   for(let j=0;j<levels;j++){
    const z=.185+step*j
    const start=parts.length
    const narrow=r.type==='衣架'||r.type==='球拍墙'
    for(let i of [-1,1])box(i*.953,0,z,.082,narrow ? .12:.73,step,metal)
    if(!narrow)box(0,-.345,z,1.82,.06,step,'#46515c')
    const count=r.id==='racket'?8:r.id==='shoe'?4:r.id==='tube'?3:({'鞋墙':3,'配件架':5,'背包架':3,'衣架':3,'球拍墙':4})[r.type]||4
    for(let i=0;i<count;i++){
     const x=(i-(count-1)/2)*1.78/count, c=r.id==='wire'?'#c54148':r.id==='coat'?(i%2?'#cdd6db':'#34466d'):fabric[(i+j*3)%fabric.length]
     if(r.id==='tube'){
      box(x,0,z,.43,.24,.52,c)
      box(x,0,z+.46,.44,.25,.065,pale)
      continue
     }
     switch(r.id==='shoe'&&!j?'背包架':r.id==='mix'&&j<2?'配件架':r.type){
      case '衣架':
       shape(x,0,z+.36,.49,.16,1.24,c,tee)
       box(x,0,z+1.6,.026,.035,.154,pale)
       box(x,.09,z+1.08,.24,.02,.03,pale)
       break
      case '背包架':
       if(r.id==='shoe'){
        shape(x,0,z,.4,.35,.36,c,round)
        break
       }
       shape(x,0,z,.48,.35,.68,c,round)
       shape(x,.212,z+.06,.4,.09,.27,shade(c,.78),round)
       box(x,.265,z+.26,.27,.012,.017,pale)
       box(x,0,z+.68,.17,.04,.045,ink)
       break
      case '鞋墙':
       shape(x,.08,z+.046,.427,.25,.26,c,shoe)
       box(x,.08,z,.43,.26,.046,pale)
       box(x,.217,z+.13,.17,.018,.03,pale)
       break
      case '球拍墙':
       box(x,0,z+.09,.024,.03,.91,pale)
       box(x,0,z+.09,.065,.06,.35,c)
       const rw=r.id==='racket' ? .2:.415
       shape(x,0,z+.91,rw,.048,.71,c,ellipse)
       for(const side of [-1,1])shape(x,side*.026,z+.96,rw*.84,.01,.61,'#4a5561',ellipse)
       break
      case '配件架':
       box(x,0,z,.26,.32,.405,c)
       box(x,.168,z+.07,.21,.016,.14,pale)
       box(x,0,z+.405,.075,.1,.077,metal)
       break
      default:
       box(x,0,z,.416,.54,.39,c)
       box(x,.277,z+.2,.23,.02,.095,pale)
     }
    }
    // Sort back panels and uprights by the camera-facing side as a group.
    parts[start].wall=-1;parts[start+1].wall=1
    if(!narrow)parts[start+2].back=true
    level++
    if(j<levels-1)box(0,0,z+step-.04,1.99,.77,.04,enamel)
    level++
   }
   box(0,0,1.975,2,['衣架','球拍墙'].includes(r.type) ? .16:.76,.105,colors)
  }
  const top=['shoe','bag','wall','racket','case','wire','mix'].includes(r.id)?2.62:height
  const corners=[0,top].flatMap(z=>[-1,1].flatMap(x=>[-.4,.4].map(y=>world([x,y,z]))))
  return {r,parts,corners}
 }
 function hull(poly){
  const side=pts=>{
   const out=[]
   for(const p of pts){
    while(out.length>1){
     const a=out.at(-2),b=out.at(-1)
     if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
     out.pop()
    }
    out.push(p)
   }
   out.pop()
   return out
  }
  poly.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  return side(poly).concat(side(poly.reverse()))
 }
 function mount(container,racks,opts={}){
  const models=racks.map(r=>{
   const w=r.w||2,d=r.d||.8
   const tall=d>w&&r.id!=='room'
   const axis=((r.angle||0)+(tall?-90:0))*rad
   return fixture({...r,color:/^#[a-f0-9]{6}$/i.test(r.color)?r.color:'#9bbab8',
    axis,width:tall?d:w,depth:tall?w:d,height:r.h||(r.type==='前台'?1.52:2.08)})
  })
  const floor={left:-.16,top:-.16,width:9.38,depth:7.65}
  for(const {corners} of models)for(const [x,y] of corners){
   const w=Math.max(floor.width+floor.left,x+.1),d=Math.max(floor.depth+floor.top,y+.1)
   floor.left=Math.min(floor.left,x-.1);floor.top=Math.min(floor.top,y-.1)
   floor.width=w-floor.left;floor.depth=d-floor.top
  }
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false})
  canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:grab;user-select:none'
  canvas.tabIndex=0
  canvas.setAttribute('aria-label','卖场三维图。拖动平移，右键或按住 Shift 拖动旋转视角，滚轮缩放，双击货架聚焦。')
  container.append(canvas)
  const M=Math, camera=()=>({...cam})
  let cam={x:0,y:0,z:.9,scale:88,yaw:28,pitch:34,...opts.camera}
  let W,H,dpr,cx,cy,vw,vh,animation,drawFrame,delay,drag=null,objects=[],labels=[],hovered=null
  const inset=()=>typeof opts.insets==='function'?opts.insets():opts.insets||{}
  function viewport(){
   const {top=0,right=0,bottom=0,left=0}=inset()
   vw=M.max(120,W-left-right);vh=M.max(120,H-top-bottom)
   cx=left+vw/2;cy=top+vh/2
  }
  function fit(group,overview){
   viewport()
   if(!group.length)return {...cam,x:0,y:0,z:0,scale:70}
   const a=cam.yaw*rad,h=cam.pitch*rad
   let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,sumZ=0
   for(const m of group)for(const [x,y,z] of m.corners){
    const u=x*M.cos(a)-y*M.sin(a)
    const v=(x*M.sin(a)+y*M.cos(a))*M.sin(h)-z*M.cos(h)
    x0=M.min(x0,u);x1=M.max(x1,u);y0=M.min(y0,v);y1=M.max(y1,v)
    sumZ+=z
   }
   if(overview){
    for(const x of [floor.left,floor.left+floor.width])for(const y of [floor.top,floor.top+floor.depth]){
     const u=x*M.cos(a)-y*M.sin(a),v=(x*M.sin(a)+y*M.cos(a))*M.sin(h)
     x0=M.min(x0,u);x1=M.max(x1,u);y0=M.min(y0,v);y1=M.max(y1,v)
    }
   }
   const n=group.length*8,z=sumZ/n,u=(x0+x1)/2,v=((y0+y1)/2+z*M.cos(h))/M.sin(h)
   const scale=M.min(overview?125:285,(vw-34)/(x1-x0),(vh-54)/(y1-y0))*(overview ? .985:.93)
   return {...cam,x:u*M.cos(a)+v*M.sin(a),y:v*M.cos(a)-u*M.sin(a),z,scale}
  }
  function pan(base,dx,dy){
   const a=base.yaw*rad,depth=dy/M.sin(base.pitch*rad)
   return {...base,x:base.x-(dx*M.cos(a)+depth*M.sin(a))/base.scale,
                   y:base.y-(depth*M.cos(a)-dx*M.sin(a))/base.scale}
  }
  function paint(){
   if(!W||!H)return
   viewport()
   const {x,y,z,scale:s,yaw,pitch}=cam
   const a=yaw*rad,h=pitch*rad,ca=M.cos(a),sa=M.sin(a),ch=M.cos(h),sh=M.sin(h)
   const u=cx-s*(x*ca-y*sa),v=cy-s*((x*sa+y*ca)*sh-z*ch)
   const project=([X,Y,Z])=>[u+s*(X*ca-Y*sa),v+s*((X*sa+Y*ca)*sh-Z*ch)]
   ctx.setTransform(dpr,0,0,dpr,0,0)
   const light=ctx.createRadialGradient(cx,cy,10,cx,cy,M.max(W,H)*.73+10)
   light.addColorStop(0,'#2a3139');light.addColorStop(1,'#15191f')
   ctx.fillStyle=light;ctx.fillRect(0,0,W,H)
   // Render a visual cutaway floor under the known coordinates. Its edge is not a measured wall.
   const {left,top,width,depth}=floor
   ctx.save()
   ctx.transform(s*ca,sh*s*sa,-s*sa,sh*s*ca,u,v)
   ctx.fillStyle='#818895';ctx.fillRect(left+sa*.115,top+ca*.115,width,depth)
   ctx.beginPath();ctx.rect(left,top,width,depth);ctx.clip()
   const tile=ctx.createLinearGradient(left,top,left+width,top+depth)
   tile.addColorStop(0,'#9eacbc');tile.addColorStop(.39,'#d5dce3');tile.addColorStop(.65,'#e5ebf2');tile.addColorStop(1,'#b6c1d3')
   ctx.fillStyle=tile;ctx.fillRect(left,top,width,depth)
   if(s>14){
    const gap=.83
    const extent=M.ceil((M.hypot(W,H)/s+M.abs(z))*1.5/sh/gap)+2
    const gx=M.floor(x/gap),gy=M.floor(y/gap)
    const xMin=M.max(M.floor(left/gap),gx-extent),xMax=M.min(M.ceil((left+width)/gap),gx+extent)
    const yMin=M.max(M.floor(top/gap),gy-extent),yMax=M.min(M.ceil((top+depth)/gap),gy+extent)
    ctx.beginPath()
    for(let i=xMin;i<=xMax;i++){
     ctx.moveTo(i*gap,yMin*gap);ctx.lineTo(i*gap,yMax*gap)
    }
    for(let i=yMin;i<=yMax;i++){
     ctx.moveTo(xMin*gap,i*gap);ctx.lineTo(xMax*gap,i*gap)
    }
    ctx.lineWidth=.29/s;ctx.strokeStyle='rgba(104,118,136,.31)';ctx.stroke()
    // Reflected ceiling lights on the polished floor.
    for(let i=xMin;i<=xMax;i++)for(let j=yMin;j<=yMax;j++){
     if(i%3||j%3)continue
     const px=(i+.4)*gap,py=(j+.66)*gap
     const glint=ctx.createRadialGradient(px,py,0,px,py,.73)
     glint.addColorStop(0,'rgba(255,255,255,.96)');glint.addColorStop(.054,'rgba(255,255,255,.94)')
     glint.addColorStop(.063,'rgba(255,255,255,.25)');glint.addColorStop(1,'rgba(255,255,255,0)')
     ctx.fillStyle=glint;ctx.fillRect(px-.74,py-.74,1.48,1.48)
    }
   }
   ctx.restore()
   objects=[];labels=[]
   const visible=[]
   for(const m of models){
    const {r}=m
    const [px,py]=project([r.x,r.y,0])
    const margin=s*M.hypot(r.width,r.depth)/2
    if(px<-margin||px>W+margin||py<-margin||py>H+margin+r.height*s)continue
    const axis=a+r.axis
    ctx.save()
    ctx.transform(s*M.cos(axis),s*sh*M.sin(axis),-s*M.sin(axis),s*sh*M.cos(axis),px,py)
    if(r.id==='bench'){
     ctx.fillStyle='#a493b4'
     ctx.fillRect(-.92,-.56,2.04,1.39)
     ctx.strokeStyle='#ddd0de';ctx.lineWidth=.018
     ctx.strokeRect(-.83,-.5,1.83,1.25);ctx.strokeRect(-.76,-.44,1.69,.78)
    }
    if(r.id!=='lobby'){
     const w=r.width,d=r.depth
     for(let i=0;i<18;i++){
      const t=i/18,k=t*.34
      ctx.fillStyle='rgba(26,36,48,'+((r.id==='display' ? .025:.052)*(1-t))+')'
      ctx.beginPath();ctx.roundRect(-w/2-k,-d/2-k,w+k*2.5,d+k*2.65,.02+k);ctx.fill()
     }
    }
    ctx.restore()
    visible.push({m,px,py,axis,path:hull(m.corners.map(project))})
   }
   visible.sort((p,q)=>p.py-q.py)
   ctx.lineJoin='round';ctx.lineWidth=.55
   for(const {m,axis,path} of visible){
    const {r,parts}=m
    ctx.beginPath()
    path.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath()
    if(s<12){ctx.fillStyle=r.color;ctx.fill()}
    else{
     const X=M.sin(axis),Y=M.cos(axis)
     for(const part of parts)part.depth=part.back?-4*Y:part.wall?2*part.wall*X:part.x*X+part.y*Y
     parts.sort((p,q)=>p.level-q.level||p.depth-q.depth)
     for(const part of parts){
      for(const [points,c,uv,complex] of part.faces){
       const [x0,y0]=project(points[0]),[x1,y1]=project(points[1]),[x2,y2]=project(points[2])
       if(complex){
        const p=points.map(project)
        let area=0
        for(let i=0;i<p.length;i++){
         const a=p[i],b=p[(i+1)%p.length]
         area+=a[0]*b[1]-a[1]*b[0]
        }
        if(area<=0)continue
       }else if((x1-x0)*(y2-y0)<=(y1-y0)*(x2-x0))continue
       ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2)
       for(let i=3;i<points.length;i++)ctx.lineTo(...project(points[i]))
       ctx.closePath()
       if(points.length===4&&!uv&&M.abs(y1-y2)>10&&s>45){
        const tint=ctx.createLinearGradient(x1,y1,x2,y2)
        tint.addColorStop(0,shade(c,.84));tint.addColorStop(.22,shade(c,.94))
        tint.addColorStop(.96,c);tint.addColorStop(1,shade(c,1.06))
        ctx.fillStyle=tint
       }else ctx.fillStyle=c
       ctx.fill()
       ctx.strokeStyle=c;ctx.stroke()
       if(uv)texture(ctx,uv,[project(points[0]),project(points[1]),project(points[2]),project(points[3])],project)
      }
     }
    }
    objects.push({id:r.type==='设施'?null:r.id,path})
   }
   // Use short codes at overview, showing names in close-up. Keep labels clear of one another.
   ctx.font='600 12px Inter, "Microsoft YaHei UI", sans-serif';ctx.textBaseline='middle'
   const detailed=s>88
   const order=visible.slice().sort((a,b)=>Number(a.m.r.type==='设施')-Number(b.m.r.type==='设施'))
   for(const {m,px,py,path} of order){
    const {r}=m
    const fixture=r.type==='设施'
    if(fixture&& !['lobby','gate'].includes(r.id))continue
    const txt=r.id==='front'?'前台':fixture?r.name:String(detailed?r.name||r.code:r.code||r.name).slice(0,10)
    const text=txt+(fixture?'':r.qty==null?' · —':' · '+r.qty)
    const w=M.ceil(ctx.measureText(text).width)+23,h=23
    const top=M.min(...path.map(p=>p[1])),bottom=M.max(...path.map(p=>p[1]))
    const place=r.id==='lobby'?[[px,bottom+14]]:[[px,top-9],[px,top+18],[px,(top+bottom)/2],[px,py],[px,bottom+12]]
    const match=place.map(([a,b])=>({x:M.round(a-w/2),y:M.round(b-h/2)}))
     .find(({x,y})=>x>=0&&x+w<=W&&y>=0&&y+h<=H&&
      !labels.some(l=>x<l.x+l.w+3&&l.x<x+w+3&&y<l.y+l.h+3&&l.y<y+h+3))
    if(!match)continue
    const {x,y}=match
    if(y+h>=top-3&&y<top){
     ctx.beginPath()
     ctx.moveTo(px,y+h);ctx.lineTo(px,py-r.height*s*ch)
     ctx.strokeStyle=r.color;ctx.lineWidth=1.2;ctx.stroke()
    }
    ctx.beginPath();ctx.roundRect(x,y,w,h,7)
    ctx.fillStyle='rgba(14,17,21,.87)';ctx.fill()
    ctx.strokeStyle='#586370';ctx.lineWidth=1;ctx.stroke()
    ctx.fillStyle=r.color;ctx.beginPath();ctx.arc(x+9,y+11.5,3,0,M.PI*2);ctx.fill()
    ctx.fillStyle='#eef4f9';ctx.fillText(text,x+16,y+h/2+.5)
    labels.push({x,y,w,h,id:fixture?null:r.id})
   }
  }
  function hit(clientX,clientY){
   const rect=canvas.getBoundingClientRect(),x=clientX-rect.left,y=clientY-rect.top
   if(x<0||x>rect.width||y<0||y>rect.height)return null
   for(const l of labels)if(x>=l.x&&x<=l.x+l.w&&y>=l.y&&y<=l.y+l.h)return l.id
   for(let i=objects.length-1;i>=0;i--){
    const {id,path}=objects[i]
    if(path.every(([a,b],j)=>{
     const [c,d]=path[(j+1)%path.length]
     return (c-a)*(y-b)>=(d-b)*(x-a)
    }))return id
   }
   return null
  }
  let goal=null
  function refresh(){
   if(drawFrame)return
   drawFrame=requestAnimationFrame(()=>{drawFrame=null;paint()})
  }
  function stop(){
   cancelAnimationFrame(animation)
   goal=null
  }
  function move(next){
   stop()
   opts.hover?.(null,0,0)
   const start=performance.now(),base=camera()
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    cam=next;refresh();return
   }
   goal=next
   function frame(now){
    const t=1-(1-clamp((now-start)/330,0,1))**3
    if(t<1){
     for(const key of ['x','y','z','pitch','yaw','scale'])cam[key]=base[key]+(next[key]-base[key])*t
     animation=requestAnimationFrame(frame)
    }else{cam=next;goal=null}
    paint()
   }
   animation=requestAnimationFrame(frame)
  }
  function focus(ids){
   const wanted=new Set(ids)
   const group=models.filter(m=>wanted.has(m.r.id))
   if(group.length)move(fit(group,false))
  }
  function zoom(factor){
   const base=goal||cam
   move({...base,scale:clamp(base.scale*factor,M.min(5,base.scale),440)})
  }
  function home(){move(fit(models,true))}
  const rotate=angle=>{const b=goal||cam;move({...b,yaw:b.yaw+angle})}
  const tilt=angle=>{const b=goal||cam;move({...b,pitch:clamp(b.pitch+angle,18,86)})}
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{
   e.preventDefault()
   stop()
   opts.hover?.(null,0,0)
   const scale=clamp(cam.scale*M.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-380,380)*.0016),M.min(5,cam.scale),440)
   const k=scale/cam.scale-1
   cam=pan({...cam,scale},(e.offsetX-cx)*k,(e.offsetY-cy)*k)
   refresh()
  }
  canvas.onpointerdown=e=>{
   if(drag||!e.isPrimary)return
   stop()
   opts.hover?.(null,0,0)
   canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,base:camera(),turn:e.button!==0||e.shiftKey,button:e.button}
   canvas.style.cursor='grabbing'
  }
  canvas.onpointermove=e=>{
   if(!e.isPrimary)return
   if(!drag){
    const id=hit(e.clientX,e.clientY)
    opts.hover?.(id,e.clientX,e.clientY)
    canvas.style.cursor=id===null?'grab':'pointer'
    return
   }
   const {x,y,base,turn}=drag,dx=e.clientX-x,dy=e.clientY-y
   if(!drag.moved&&M.hypot(dx,dy)<4)return
   drag.moved=true
   cam=turn?{...base,yaw:base.yaw+.35*dx,pitch:clamp(base.pitch+.25*dy,18,86)}:pan(base,dx,dy)
   refresh()
  }
  canvas.onpointerleave=()=>opts.hover?.(null,0,0)
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;canvas.style.cursor='grab'}
  canvas.onpointerup=e=>{
   if(!drag||!e.isPrimary)return
   const {moved,button}=drag
   drag=null
   if(moved||button!==0)return
   const id=hit(e.clientX,e.clientY)
   if(id===null)return
   clearTimeout(delay)
   if(hovered===id){
    hovered=null;focus([id]);return
   }
   hovered=id
   delay=setTimeout(()=>{hovered=null;opts.click?.(id)},245)
  }
  function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const initial=!W
   W=w;H=h;dpr=M.min(2,devicePixelRatio||1)
   canvas.width=M.round(w*dpr);canvas.height=M.round(h*dpr)
   if(initial&&!opts.camera)cam=fit(models,true)
   paint()
  }
  const loading=new AbortController()
  for(const image of photos.values())if(!image.complete)image.addEventListener('load',refresh,{signal:loading.signal,once:true})
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function destroy(){
   loading.abort()
   observer.disconnect()
   clearTimeout(delay);stop();cancelAnimationFrame(drawFrame)
   canvas.remove()
  }
  return {focus,home,zoom,rotate,tilt,hit,destroy,camera:()=>({...goal||cam})}
 }
 return {mount}
})()
