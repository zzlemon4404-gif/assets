'use strict'
const Ditu=(()=>{
 let show,limited=false,labels=false
 const rad=Math.PI/180,clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
 const eyeSpots=[
  [3.43,1.59,5.84,3,8], [1.13,1.58,5.55,60,10], [2.44,1.54,2.99,10,11],
  [4.01,1.53,3.16,-13,10],[6.76,1.61,5.91,30,13],[4.79,1.61,2.74,150,14]
 ]
 function mount(container,racks,options={}){
  if(!limited){
   try{
    show=show||createShowroom()
    return enable(container,racks,options)
   }catch(err){
    console.error('三维渲染初始化失败',err)
    limited=true;container.replaceChildren()
   }
  }
  const lite=DituJianhua.mount(container,racks,{...options,camera:undefined})
  const note=document.createElement('small');note.className='gpu-hint';note.textContent='WebGL 2 不可用，已切换简化视图'
  container.append(note)
  return {...lite,limited:true,walk(){toast('店内漫游需要 WebGL 2，请检查浏览器图形加速')},pins(){},top:lite.home}
 }
 function enable(container,racks,options){
  const T=THREE,V=T.Vector3
  const {canvas,camera,stock}=show
  show.setRacks(racks)
  const layer=document.createElement('div');layer.className='markers'
  container.append(canvas,layer)
  const markers=[]
  for(const [id,o] of stock)if(o.live){
   const b=document.createElement('button')
   b.type='button';b.className='shelf-badge';b.dataset.rack=id
   b.style.setProperty('--tint',o.r.color)
   const text=id==='front'?'前台':o.r.code
   b.textContent=text+(o.r.qty==null?'':' · '+o.r.qty)
   b.setAttribute('aria-label',o.r.name+' '+(o.r.qty??'未盘'))
   layer.append(b);markers.push({b,id,o})
  }
  let w=0,h=0,request=0,anim=0,clickTimer=0,pressed=null,selected=null,halt=false
  const axis=(yaw,pitch)=>new V(Math.sin(yaw*rad)*Math.cos(pitch*rad),Math.sin(pitch*rad),Math.cos(yaw*rad)*Math.cos(pitch*rad))
  const worldCenter=st=>new V(st.x,st.y,st.z)
  const location=st=>st.eye?worldCenter(st):worldCenter(st).addScaledVector(axis(st.yaw,st.pitch),st.dist)
  function allCorners(bb){
   const out=[]
   for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z])out.push(new V(x,y,z))
   return out
  }
  const space=allCorners(new T.Box3(new V(-.2,-.25,-.2),new V(9.16,.01,7.34)))
  for(const rec of stock.values())space.push(...allCorners(rec.bb))
  space.push(new V(-.14,3,-.13),new V(-.13,3,6.65),new V(6.43,3,-.13))
  function fit(yaw,pitch,points=space,fov=28,mode='overview'){
   const aim=axis(yaw,pitch),across=new V(Math.cos(yaw*rad),0,-Math.sin(yaw*rad)),up=new V().crossVectors(aim,across)
   const fy=Math.tan(fov*.5*rad),fx=fy*w/h
   const marginX=mode==='rack'?.78:.934,marginY=mode==='rack'?.75:.92
   function find(dir,extent){
    let a=-Infinity,b=Infinity
    for(const p of points){
     const c=p.dot(dir),z=p.dot(aim)
     a=Math.max(a,c+extent*z);b=Math.min(b,c-extent*z)
    }
    return [(a-b)/2/extent,(a+b)*.5]
   }
   const [dx,cx]=find(across,fx*marginX),[dy,cy]=find(up,fy*marginY)
   const offset=Math.max(dx,dy)
   const z=points.reduce((sum,p)=>sum+p.dot(aim),0)/points.length
   const center=across.multiplyScalar(cx).addScaledVector(up,cy).addScaledVector(aim,z)
   return {x:center.x,y:center.y,z:center.z,dist:offset-z,yaw,pitch,fov,eye:false,mode,near:Math.max(.12,(offset-z)*.03)}
  }
  function centerOn(ids){
   const picks=ids.map(id=>stock.get(id)).filter(Boolean)
   if(!picks.length)return home()
   const o=picks[0],yaw=o.theta/rad
   const pitch=o.r.id==='room'?19:o.r.id==='front'?33:16
   let view=fit(yaw+(o.r.id==='room'?-10:Math.abs(yaw)>45?-11:12),pitch,picks.flatMap(o=>allCorners(o.bb)),39,'rack')
   view.near=Math.max(.04,view.dist-Math.max(...picks.map(q=>q.r.depth*.6+q.r.h*.5*Math.sin(pitch*rad)+q.r.width*.115))-.08)
   if(o.r.id==='room'&&picks.length===1){
    // Section through the doorway so the separate outer bag rack cannot hide the seat.
    const aim=new V(-.044,.58,-.19).applyMatrix4(o.g.matrixWorld)
    view={x:aim.x,y:aim.y,z:aim.z,yaw,pitch:12,dist:1.93,near:1.36,eye:false,mode:'rack',fov:45}
   }
   if(picks.length>1)view.near=.04
   view.focus=ids
   travel(view)
  }
  function home(){travel(fit(21,34))}
  function top(){travel(fit(0,88,space,10,'top'))}
  function walk(index=0){
   const [x,y,z,yaw,pitch]=eyeSpots[index]||eyeSpots[0]
   travel({x,y,z,yaw,pitch,dist:1,fov:62,eye:true,near:.034,mode:'eye',spot:index})
   canvas.focus({preventScroll:true})
  }
  let now,target
  function markersAt(){
   const occupied=[]
   for(const {id,o,b} of markers){
    if(!labels&&(o.r.qty==null||now.eye)&&now.mode!=='top'&&!container.classList.contains('dropping')){b.hidden=true;continue}
    const v=o.center.clone();v.y=now.eye?o.bb.max.y*.62:o.bb.max.y+.055
    v.project(camera)
    const x=(v.x+1)*w/2,y=(1-v.y)*h/2
    b.hidden=v.z>1||v.z< -1||x<23||x>w-23||y<22||y>h-25||now.mode==='rack'&&now.focus&&!now.focus.includes(id)
    if(b.hidden)continue
    let py=y
    for(let i=0;i<5&&occupied.some(q=>Math.abs(q.x-x)<73&&Math.abs(q.y-py)<27);i++)py-=27
    if(py<18){b.hidden=true;continue}
    occupied.push({x,y:py})
    b.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(py)+'px,0) translate(-50%,-50%)'
   }
  }
  const raycaster=new T.Raycaster(),ray=new T.Ray(),point=new V(),ndc=new T.Vector2()
  function hit(x,y){
   const rect=canvas.getBoundingClientRect()
   if(x<rect.left||y<rect.top||x>=rect.right||y>=rect.bottom)return null
   for(const {b,id} of markers)if(!b.hidden){
    const r=b.getBoundingClientRect()
    if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return id
   }
   ndc.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2)
   raycaster.setFromCamera(ndc,camera)
   const normal=point.setFromMatrixColumn(camera.matrixWorld,2)
   const near=camera.near/Math.max(.01,-raycaster.ray.direction.dot(normal))
   let best=Infinity,key=null
   for(const [id,o] of stock){
    if(!o.live)continue
    ray.copy(raycaster.ray).applyMatrix4(o.inv)
    ray.recast(near+.0001)
    if(o.box.containsPoint(ray.origin))return id
    if(ray.intersectBox(o.box,point)){
     const distance=point.distanceToSquared(ray.origin)
     if(distance<best){best=distance;key=id}
    }
   }
   return key
  }
  function paint(){
   if(halt||!w||!h)return
   const position=location(now),center=now.eye?position.clone().sub(axis(now.yaw,now.pitch)):worldCenter(now)
   show.paint({position,center,fov:now.fov,near:now.near,far:Math.max(70,now.dist+38),aspect:w/h},now.eye)
   markersAt()
  }
  function update(){
   if(halt||request)return
   request=requestAnimationFrame(()=>{request=0;paint()})
  }
  function stop(){
   cancelAnimationFrame(anim);anim=0;target=null
  }
  function travel(next){
   options.hover?.(null,0,0);stop()
   options.mode?.(next.mode,next.spot)
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){now=next;paint();return}
   const first=performance.now(),base={...now},delta=((next.yaw-base.yaw)%360+540)%360-180
   const p=location(base),q=location(next)
   target=next
   function step(t){
    const u=clamp((t-first)/435,0,1),k=u*u*(3-2*u)
    if(u>=1){now=next;stop();paint();return}
    const pos=p.clone().lerp(q,k)
    if(base.eye&&next.eye)pos.y+=.26*Math.sin(Math.PI*k)
    const yaw=base.yaw+delta*k,pitch=base.pitch+(next.pitch-base.pitch)*k
    const dist=base.dist+(next.dist-base.dist)*k
    const c=pos.addScaledVector(axis(yaw,pitch),-dist)
    now={x:c.x,y:c.y,z:c.z,dist,yaw,pitch,near:.034,fov:base.fov+(next.fov-base.fov)*k,eye:false,mode:'moving'}
    paint();anim=requestAnimationFrame(step)
   }
   anim=requestAnimationFrame(step)
  }
  function userPose(){
   stop()
   now={...now,mode:now.eye?'eye':'orbit',focus:null,near:now.eye?.04:Math.max(.07,now.dist*.018)}
   options.mode?.(now.mode)
  }
  function rotate(deg){userPose();now.yaw+=deg;update()}
  function tilt(deg){userPose();now.pitch=clamp(now.pitch+deg,now.eye?-66:4,88);update()}
  function walkBy(dx,dz){
   const angle=now.yaw*rad
   const x=now.x+dx*Math.cos(angle)-dz*Math.sin(angle),z=now.z-dx*Math.sin(angle)-dz*Math.cos(angle)
   const test=new V(x,1,z)
   for(const {bb} of stock.values())if(bb.containsPoint(test))return
   now.x=clamp(x,.24,8.95);now.z=clamp(z,.22,7.25)
  }
  function zoom(f){
   if(now.eye){userPose();walkBy(0,Math.log(f)*1.6)}
   else{
    stop();now={...now,mode:'orbit',dist:clamp(now.dist/f,.63,90),near:Math.max(.04,(now.near||.04)+now.dist/f-now.dist)}
    if(now.dist>8||!now.focus)now.near=.04
   }
   update()
  }
  function down(e){
   if(e.button>2)return
   stop();options.hover?.(null)
   canvas.focus({preventScroll:true})
   canvas.setPointerCapture(e.pointerId)
   pressed={x:e.clientX,y:e.clientY,pose:{...now},pan:e.button!==0||e.shiftKey,button:e.button}
   canvas.style.cursor='grabbing'
  }
  function move(e){
   if(!pressed){
    const k=hit(e.clientX,e.clientY)
    canvas.style.cursor=k?'pointer':'grab'
    options.hover?.(k,e.clientX,e.clientY)
    return
   }
   const dx=e.clientX-pressed.x,dy=e.clientY-pressed.y,b=pressed.pose
   if(Math.abs(dx)+Math.abs(dy)<4&&!pressed.drag)return
   if(!pressed.drag){userPose();pressed.drag=true}
   if(pressed.pan){
    const k=2*b.dist*Math.tan(b.fov*rad*.5)/h,angle=b.yaw*rad
    now.x=b.x;now.z=b.z
    if(now.eye)walkBy(-dx*.006,-dy*.006)
    else{
     const v=dy*k/Math.max(.33,Math.sin(b.pitch*rad))
     now.x+=-dx*k*Math.cos(angle)-v*Math.sin(angle)
     now.z+=dx*k*Math.sin(angle)-v*Math.cos(angle)
    }
   }else{
    now.yaw=b.yaw-dx*.34;now.pitch=clamp(b.pitch+dy*(b.eye?-.22:.24),b.eye?-67:4,88)
   }
   update()
  }
  function up(e){
   const p=pressed;pressed=null;canvas.style.cursor='grab'
   if(!p||p.drag||p.button)return
   const id=hit(e.clientX,e.clientY)
   if(!id)return
   clearTimeout(clickTimer)
   if(selected===id){selected=null;centerOn([id]);return}
   selected=id;clickTimer=setTimeout(()=>{selected=null;options.click?.(id)},240)
  }
  function resize(){
   const width=canvas.clientWidth,height=canvas.clientHeight
   if(!width||!height||w===width&&h===height)return
   w=width;h=height
   show.resize(w,h)
   now=now||options.camera||fit(21,34)
   if(!anim&&(now.mode==='overview'||now.mode==='top'))now=fit(now.yaw,now.pitch,space,now.fov,now.mode)
   paint()
  }
  const events=new AbortController()
  const on=(node,type,fn)=>node.addEventListener(type,fn,{passive:false,signal:events.signal})
  on(canvas,'pointerdown',down);on(canvas,'pointermove',move);on(canvas,'pointerup',up)
  on(canvas,'pointercancel',()=>{pressed=null})
  on(canvas,'pointerleave',()=>options.hover?.(null))
  on(canvas,'contextmenu',e=>e.preventDefault())
  on(canvas,'wheel',e=>{e.preventDefault();options.hover?.(null);zoom(Math.exp(-clamp(e.deltaY,-180,180)*.00125))})
  on(canvas,'keydown',e=>{
   if(e.ctrlKey||e.altKey||e.metaKey)return
   const pair={a:[-1,0],d:[1,0],w:[0,1],s:[0,-1],arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]}[e.key.toLowerCase()]
   if(!pair||!now.eye)return
   e.preventDefault();userPose();walkBy(pair[0]*.17,pair[1]*.17);update()
  })
  for(const {b,id} of markers){
   on(b,'click',()=>options.click?.(id))
   on(b,'focus',()=>{const r=b.getBoundingClientRect();options.hover?.(id,r.right,r.top)})
   on(b,'blur',()=>options.hover?.(null))
  }
  on(document,'dragstart',()=>{container.classList.add('dropping');markersAt()})
  on(document,'dragend',()=>{container.classList.remove('dropping');markersAt()})
  show.onLoad(update)
  resize()
  options.mode?.(now.mode,now.spot)
  const observer=new ResizeObserver(resize)
  observer.observe(container)
  function destroy(){
   halt=true;stop();cancelAnimationFrame(request);clearTimeout(clickTimer)
   observer.disconnect();events.abort();show.onLoad(null);layer.remove();canvas.remove()
  }
  return {focus:centerOn,home,top,walk,rotate,tilt,zoom,hit,destroy,camera:()=>({...target||now}),pins(){labels=!labels;markersAt();return labels},get labeled(){return labels}}
 }
 return {mount}
})()
