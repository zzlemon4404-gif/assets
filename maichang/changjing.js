'use strict'
// Shared rendering resources survive drawer changes, scans and count commits.
// No inventory values are stored on geometry.
function createShowroom(){
 const T=THREE, V=T.Vector3
 const renderer=new T.WebGLRenderer({antialias:false,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:false})
 if(!renderer.capabilities.isWebGL2){renderer.dispose();throw Error('WebGL 2 不可用')}
 const canvas=renderer.domElement
 canvas.className='shop-view';canvas.tabIndex=0
 canvas.setAttribute('aria-label','卖场三维场景。拖动旋转，右键平移，滚轮缩放，双击货架聚焦。')
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.05,100),mirror=camera.clone()
 const env=new RoomEnvironment(renderer),pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(env,.038).texture
 env.dispose();pm.dispose()
 let onLoad=null
 const a=createFixtures(()=>onLoad?.()),{group,box,mat,cyl,mesh}=a
 const world=group(scene),grounds=group(world),left=group(world),rear=group(world),ceiling=group(world)
 const cold=mat(0xdddfe4,.41),porcelain=mat(0xeeeeee,.47),metal=mat(0x949eaa,.36,.65)
 const led=new T.MeshBasicMaterial({color:new T.Color(1.65,1.57,1.46)})
 const dark=mat(0x3b414c,.48,.16)
 const hemi=new T.HemisphereLight(0xf0f6ff,0xffe8d8,.57);scene.add(hemi)
 const sun=new T.DirectionalLight(0xfff3df,1.58)
 sun.position.set(7.4,11,6.55);sun.target.position.set(4.2,0,3.35)
 scene.add(sun,sun.target)
 const fill=new T.DirectionalLight(0xd5eaff,.64)
 fill.position.set(-5,7,1);scene.add(fill)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-6.7,right:6.7,bottom:-6,top:6,near:2,far:22})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.007
 renderer.shadowMap.autoUpdate=false
 // Porcelain tiles with sub-millimetre grout and subtle mineral inclusions.
 function tiles(){
  const paint=document.createElement('canvas');paint.width=paint.height=1024
  const ctx=paint.getContext('2d')
  let seed=241
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  ctx.fillStyle='#c4c6c9';ctx.fillRect(0,0,1024,1024)
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
   const v=202+Math.round(rnd()*7),l=x*256,b=y*256
   ctx.fillStyle='rgb('+v+','+(v+3)+','+(v+7)+')';ctx.fillRect(l,b,256,256)
   ctx.fillStyle='#ffffffa0';ctx.fillRect(l+1,b+1,255,1);ctx.fillRect(l+1,b+1,1,255)
   ctx.fillStyle='#a0a3a7';ctx.fillRect(l,b,256,1);ctx.fillRect(l,b,1,256)
   ctx.save();ctx.beginPath();ctx.rect(l,b,256,256);ctx.clip()
   for(let i=0;i<46;i++){
    let px=l+rnd()*310,py=b+rnd()*290
    ctx.lineWidth=rnd()*3;ctx.strokeStyle=rnd()<.5?'#ffffff1c':'#6b6a6a09'
    ctx.beginPath();ctx.moveTo(px,py)
    for(let j=0;j<10;j++)ctx.lineTo(px-=rnd()*19,py+=rnd()*21-8)
    ctx.stroke()
   }
   ctx.restore()
  }
  const map=new T.CanvasTexture(paint);map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;map.repeat.set(9.36/3.2,7.54/3.2)
  return new T.MeshStandardMaterial({map,roughness:.35,metalness:.05})
 }
 box(grounds,4.48,-.124,3.57,9.36,.24,7.54,dark,.042)
 box(grounds,4.48,-.049,3.57,9.356,.09,7.536,metal,.017)
 const floor=mesh(grounds,new T.PlaneGeometry(9.36,7.54),tiles())
 floor.rotation.x=-Math.PI/2;floor.position.set(4.48,0,3.57);floor.castShadow=false
 const matCarpet=mat(0x73658d,.94)
 box(grounds,1.37,.004,1.05,1.875,.007,1.27,matCarpet)
 for(let i of [.54,.85,1.9,2.19])box(grounds,i,.008,1.05,.012,.002,1.17,cold)
 for(let i of [.48,1,1.62])box(grounds,1.37,.008,i,1.66,.002,.014,cold)
 // Open mall storefront: only low backdrop panels behind wall racks, no enclosing walls on aisle/lobby sides.
 box(rear,3.18,1.73,-.081,6.51,3.46,.143,cold,.009)
 box(left,-.075,1.73,3.29,.14,3.46,6.707,cold,.009)
 // Light boxes use only the actual photographed sign artwork, never a shelf facade.
 function fascia(g,across){
  const strip=group(g)
  if(!across){strip.rotation.y=Math.PI/2;strip.position.z=6.56}
  const length=across?5.29:6.56
  box(strip,length/2,3.34,.06,length,.20,.134,porcelain,.01)
  box(strip,length/2,3.20,.153,length,.09,.358,porcelain,.009)
  box(strip,length/2,3.14,.3,length,.012,.03,led)
  const signs=across?3:4
  for(let i=0;i<signs;i++){
   const x=(i+.5)*length/signs
   const w=length/signs-.22
   box(strip,x,2.78,.028,w,.68,.064,metal,.009)
   const map=a.photo(i%2?'upper':'case').clone()
   const source=a.photo(i%2?'upper':'case')
   map.repeat.set(...(i%2?[.61,.535]:[.187,.273]));map.offset.set(...(i%2?[.22,.388]:[.38,.627]))
   if(source.image)map.needsUpdate=true
   else{
    const timer=setInterval(()=>{if(source.image){map.needsUpdate=true;clearInterval(timer);onLoad?.()}},140)
    setTimeout(()=>clearInterval(timer),12000)
   }
   const poster=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.22,roughness:.38})
   const plate=mesh(strip,new T.PlaneGeometry(w-.016,.66),poster);plate.position.set(x,2.78,.061)
  }
 }
 fascia(rear,true);fascia(left,false)
 box(ceiling,4.48,3.46,3.57,9.36,.114,7.54,porcelain)
 for(const u of [.9,2.4,3.9,5.4,6.9,8.2])for(const z of [.8,2.3,3.8,5.3,6.7]){
  cyl(ceiling,u,3.385,z,.112,.022,metal,24)
  cyl(ceiling,u,3.372,z,.094,.015,led,24)
 }
 for(let i=0;i<7;i++)box(ceiling,4.48,3.401,.53+i*1.05,9.32,.008,.009,metal)
 
 // Oval No.1 blue-white ceiling light disc + downlight ring: always visible, even top-down.
 const ring=group(world,4.35,3.44,3.55)
 const discPaint=document.createElement('canvas');discPaint.width=1024;discPaint.height=512
 const dc=discPaint.getContext('2d')
 dc.fillStyle='#f4f8ff';dc.fillRect(0,0,1024,512)
 dc.fillStyle='#1c5fd6';dc.beginPath();dc.ellipse(512,256,470,215,0,0,Math.PI*2);dc.fill()
 dc.fillStyle='#ffffff';dc.beginPath();dc.ellipse(512,256,395,168,0,0,Math.PI*2);dc.fill()
 dc.fillStyle='#174ea6';dc.font='900 190px Arial,sans-serif';dc.textAlign='center';dc.textBaseline='middle';dc.fillText('No.1',512,262)
 const discTex=new T.CanvasTexture(discPaint);discTex.colorSpace=T.SRGBColorSpace
 const disc=mesh(ring,new T.CircleGeometry(1,72),new T.MeshBasicMaterial({map:discTex,side:T.DoubleSide}))
 disc.rotation.x=-Math.PI/2;disc.scale.set(2.75,1.45,1);disc.castShadow=false
 const rim=mesh(ring,new T.TorusGeometry(1,.035,12,96),new T.MeshBasicMaterial({color:new T.Color(.35,.65,2.2)}))
 rim.rotation.x=Math.PI/2;rim.scale.set(2.75,1.45,1);rim.castShadow=false
 for(let i=0;i<16;i++){const t=i/16*Math.PI*2;cyl(ring,Math.cos(t)*3.05,-.03,Math.sin(t)*1.72,.075,.035,led,20)}
 for(const g of [grounds,left,rear,ceiling])a.batch(g)
 ceiling.visible=false;ceiling.traverse(o=>o.castShadow=false)
 const stock=new Map(),models=new Map()
 const pooled=new Map()
 function setRacks(racks){
  const active=new Set()
  let changed=false
  stock.clear()
  for(const r of racks){
   if(r.id==='lobby')continue
   const rotate=r.d>r.w&&r.id!=='room'
   const theta=(rotate?Math.PI/2:0)-T.MathUtils.degToRad(r.angle||0)
   const rec={...r,width:rotate?r.d:r.w,depth:rotate?r.w:r.d}
   const staticKey=[r.id,r.type,r.w,r.h,r.d].join('|')
   let g=models.get(r.id)
   if(!g||g.userData.typeKey!==staticKey){
    if(g)world.remove(g)
    g=pooled.get(staticKey)
    if(!g){g=a.build(rec);g.userData.typeKey=staticKey;pooled.set(staticKey,g)}
    world.add(g);models.set(r.id,g);changed=true
   }
   active.add(r.id)
   if(changed||g.rotation.y!==theta||g.position.x!==r.x||g.position.z!==r.y){
    g.position.set(r.x,0,r.y);g.rotation.y=theta
    g.updateWorldMatrix(true,true);changed=true
   }
   const bb=new T.Box3().setFromObject(g)
   const center=bb.getCenter(new V())
   const box=new T.Box3(new V(-rec.width*.5,0,-rec.depth*.5),new V(rec.width*.5,bb.max.y,rec.depth*.5))
   stock.set(r.id,{r:rec,theta,g,bb,center,box,inv:g.matrixWorld.clone().invert(),live:r.type!=='设施'})
  }
  for(const [id,m] of models)if(!active.has(id)){world.remove(m);models.delete(id);changed=true}
  if(changed){needsBake=true;renderer.shadowMap.needsUpdate=true}
 }
 const size=new T.Vector2(),vp=new T.Vector2()
 // Precompute a multi-view visibility atlas for soft occlusion from the store ceiling.
 // It is independent of camera and inventory; rebuild it only for physical layout edits.
 const side=768,visibility=new T.WebGLRenderTarget(4*side,3*side,{
  depthTexture:new T.DepthTexture(4*side,3*side),minFilter:T.NearestFilter,magFilter:T.NearestFilter
 })
 const occluder=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 const depthCamera=new T.OrthographicCamera(-6.45,6.45,6.45,-6.45,.01,22)
 const views=[],directions=[],center=new V(4.4,1.05,3.57)
 for(let i=0;i<12;i++){
  const u=(i+.5)/12,z=.27+.72*u,r=Math.sqrt(1-z*z)
  directions.push(new V(Math.sin(i*2.4)*r,z,Math.cos(i*2.4)*r))
  views.push(new T.Matrix4())
 }
 function bake(){
  const enabled=[left.visible,rear.visible,ceiling.visible]
  left.visible=rear.visible=true;ceiling.visible=false
  scene.overrideMaterial=occluder
  renderer.setRenderTarget(visibility)
  renderer.autoClear=false;renderer.clear()
  for(let i=0;i<12;i++){
   depthCamera.position.copy(center).addScaledVector(directions[i],11)
   depthCamera.lookAt(center);depthCamera.updateMatrixWorld()
   views[i].multiplyMatrices(depthCamera.projectionMatrix,depthCamera.matrixWorldInverse)
   visibility.viewport.set(i%4*side,Math.floor(i/4)*side,side,side);renderer.setRenderTarget(visibility)
   renderer.render(scene,depthCamera)
  }
  renderer.autoClear=true;renderer.setRenderTarget(null)
  visibility.viewport.set(0,0,4*side,3*side)
  scene.overrideMaterial=null
  left.visible=enabled[0];rear.visible=enabled[1];ceiling.visible=enabled[2]
 }
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1)})
 const reflect=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true})
 const uniforms={
  image:{value:target.texture},depthMap:{value:target.depthTexture},reflection:{value:reflect.texture},
  pixel:{value:vp},invProjection:{value:camera.projectionMatrixInverse},inverseView:{value:camera.matrixWorld},
  projectionY:{value:1},sky:{value:0},
  atlas:{value:visibility.depthTexture},lightViews:{value:views},lightDirs:{value:directions}
 }
 const pass=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 coord;
  void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
  uniform sampler2D image,depthMap,reflection;
  uniform mat4 invProjection,inverseView;
  uniform vec2 pixel;
  uniform float projectionY,sky;
  uniform sampler2D atlas;
  uniform mat4 lightViews[12];
  uniform vec3 lightDirs[12];
  float roomVisibility(vec3 world,vec3 nw){
   vec2 tile=vec2(.25,1./3.);
   float weight=0.,shade=0.;
   for(int j=0;j<12;j++){
    float facing=dot(nw,lightDirs[j]);
    if(facing<=.04)continue;
    vec3 pos=(lightViews[j]*vec4(world+.009*nw,1.)).xyz*.5+.5;
    if(min(pos.x,pos.y)<.003||max(pos.x,pos.y)>.997)continue;
    vec2 uv=(vec2(j%4,j/4)+pos.xy)*tile;
    float bias=.0004+.0011*(1.-facing);
    float covered=0.;
    for(int k=0;k<4;k++){
     vec2 off=(vec2(k%2,k/2)-.5)*tile/768.;
     float delta=pos.z-texture2D(atlas,uv+off).r;
     covered+=smoothstep(bias,bias+.0006,delta)*(1.-.78*smoothstep(.012,.115,delta));
    }
    shade+=covered*.25*facing;
    weight+=facing;
   }
   return 1.-.67*shade/max(1.7,weight);
  }
  varying vec2 coord;
  vec3 viewPoint(vec2 p){
   float z=texture2D(depthMap,p).r;
   vec4 v=invProjection*vec4(p*2.-1.,2.*z-1.,1.);
   return v.xyz/v.w;
  }
  // Hemisphere obscurance estimated in view space, distance weighted to preserve silhouettes.
  float ambient(vec3 p,vec3 n){
   float rad=max(.065,min(.36,-p.z*.029));
   float scale=projectionY*rad/max(-p.z,.02);
   float angle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))*6.2831853;
   vec2 v=vec2(cos(angle),sin(angle));
   float occlusion=0.;
   for(int i=0;i<24;i++){
    float w=(float(i)+.5)/24.;
    vec2 uv=coord+v*scale*(.03+w*w)*pixel;
    vec3 delta=viewPoint(uv)-p;
    float d=length(delta);
    occlusion+=max(0.,(dot(n,delta)-.0013)/max(.0005,d)-.09)*max(0.,1.-d/rad);
    v=mat2(-.73737,.67549,-.67549,-.73737)*v;
   }
   return clamp(1.-occlusion*.113,.29,1.);
  }
  vec3 shoulder(vec3 c){
   c=max(vec3(0.),c-.021);
   float p=max(c.r,max(c.g,c.b));
   if(p<.71)return c;
   float res=1.-.0841/(p-.42);
   return mix(c*(res/p),vec3(res),.13*(1.-res/p));
  }
  void main(){
   vec4 raw=texture2D(image,coord);
   vec3 p=viewPoint(coord);
   vec3 world=(inverseView*vec4(p,1.)).xyz;
   vec3 n=normalize(cross(dFdx(p),dFdy(p)));
   vec2 q=(coord-.5)*vec2(1.2,1.);
   vec3 bg=mix(vec3(.135,.162,.202),vec3(.026,.034,.048),smoothstep(.0,.8,length(q-vec2(.0,.21))));
   bg*=1.-.37*exp(-8.*dot(q-vec2(0.,-.19),q-vec2(0.,-.19)));
   bg=mix(bg,vec3(.58,.62,.68),sky);
   vec3 col=raw.rgb/max(raw.a,.001);
   if(raw.a>.01){
    vec3 nw=mat3(inverseView)*n;
    float ao=ambient(p,n)*roomVisibility(world,nw);
    if(abs(world.y)<.0025&&raw.a>.99){
     vec2 uv=vec2(1.-coord.x,coord.y);
     vec3 reflected=vec3(0.);
     vec2 r=vec2(.0018,.0038);
     for(int j=0;j<9;j++){
      float b=float(j)*2.39996;
      reflected+=texture2D(reflection,uv+vec2(cos(b),sin(b))*r*sqrt(float(j))).rgb;
     }
     float ndv=abs(dot(n,normalize(p)));
     col=mix(col,reflected/9., .147+.21*pow(1.-ndv,3.));
    }
    col=shoulder(col*vec3(.54,.55,.585)*ao);
   }
   vec3 outCol=mix(bg,col,raw.a);
   gl_FragColor=vec4(outCol,1.);
   #include <colorspace_fragment>
  }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass);quad.frustumCulled=false
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 let lastSky=false,needsBake=true
 function resize(w,h){
  const ratio=Math.min(Math.max(1.5,devicePixelRatio),2,Math.sqrt(3500000/(w*h)))
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)
  renderer.getDrawingBufferSize(size)
  vp.set(1/size.x,1/size.y)
  target.setSize(size.x,size.y);reflect.setSize(Math.ceil(size.x*.4),Math.ceil(size.y*.4))
 }
 function paint(cam,eye){
  camera.position.copy(cam.position);camera.up.set(0,1,0)
  camera.lookAt(cam.center);camera.aspect=cam.aspect;camera.fov=cam.fov;camera.near=Math.max(cam.near,cam.far*.00085);camera.far=cam.far
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  if(eye!==lastSky){lastSky=eye;renderer.shadowMap.needsUpdate=true}
  ceiling.visible=eye
  left.visible=camera.position.x>0;rear.visible=camera.position.z>0
  uniforms.sky.value=eye?1:0
  uniforms.projectionY.value=camera.projectionMatrix.elements[5]*size.y*.5
  mirror.copy(camera)
  mirror.position.y*=-1
  mirror.up.set(0,-1,0)
  mirror.lookAt(cam.center.x,-cam.center.y,cam.center.z)
  grounds.visible=false
  renderer.setClearColor(0xd1d7df,1)
  renderer.setRenderTarget(reflect)
  const stale=renderer.shadowMap.needsUpdate
  renderer.shadowMap.needsUpdate=false
  if(needsBake){grounds.visible=true;bake();needsBake=false;grounds.visible=false;renderer.setRenderTarget(reflect)}
  renderer.render(scene,mirror)
  grounds.visible=true
  renderer.shadowMap.needsUpdate=stale
  renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0)
  renderer.render(scene,camera)
  renderer.setRenderTarget(null);renderer.render(quad,screen)
 }
 return {canvas,paint,resize,camera,stock,setRacks,renderer,onLoad(fn){onLoad=fn}}
}
