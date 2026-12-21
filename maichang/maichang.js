'use strict'
function initFloor({standalone=false}={}){
 const S=L.space,src=S.sources,locName=k=>S.position(s,k)
 const pending=()=>!!(card||move||$('#floorCode')?.value||$('#floorFind')?.value)
 let map,camera,panel='',category='',picked=new Set(),highlight='',card,move,drag,editing=false,session,cache,focusNext
 const front='front'
 const byRack=k=>s.racks.get(k)
 const racksIn=a=>[...s.racks.values()].filter(r=>r.area===a)

 const active=()=>task()?.phase==='进行中'
 const ensure=()=>L.must(active(),'请先新建或继续盘点')
 const subject=id=>task()?.rows.get(id)||s.local.get(id)||s.catalog.get(id)||{id,n:'未匹配条码'}
 const entry=(x,k,n)=>({x,k,n,key:JSON.stringify([k,x.id])})
 const name=x=>[x.cat,x.spec,x.sku,x.id].filter(Boolean).join(' · ')
 const readable=n=>n==null?'未盘':num(n)+' 件'
 const action=(op,text,ic='',v='',cl='mini')=>btn(op,text,ic,cl,v)
 const tool=(op,label,ic,v='')=>btn(op,'',ic,'square ghost',v,'title="'+label+'" aria-label="'+label+'"')
 function reset(){
  card=move=drag=null;camera=null;panel=category=highlight='';picked.clear();editing=false;session=null
 }
 function unmount(){
  resizePhoto?.disconnect();resizePhoto=null
  if(map){camera=map.camera();map.destroy();map=null}
  if(view!=='floor'){document.body.classList.remove('studio');move=drag=null;panel='';picked.clear();editing=false}
 }
 // Index the selected batch only. The v3 row remains the sole global physical count.
 function index(){
  const rows=new Map([...s.racks.keys()].map(k=>[k,[]]))
  for(const x of task()?.rows.values()||[]){
   if(S.front(x)>0||(!x.known&&!s.local.has(x.id)&&!s.catalog.has(x.id)&&x.q!==null)||(!x.known&&s.local.has(x.id)&&x.q===null))
    rows.get(front).push(entry(x,front,S.front(x)))
   for(const k of new Set([...(s.bindings.get(x.id)||[]),...(x.bins?.keys()||[])]))
    if(byRack(k)?.area)rows.get(k).push(entry(x,k,x.bins?.get(k)??null))
  }
  return rows
 }
 function total(rows,keys=[]){
  if(rows.some(l=>l.n!=null))return arrSum(rows,l=>l.n||0)
  return !rows.length&&keys.some(k=>task()?.vacated?.has(k))?0:null
 }

 // Stable references to original video frames, in normalized image coordinates.
 const scenes=[
  ['front','大厅视角','00:05',[['racket',.138,.33],['wire',.456,.32],['shoe',.59,.24],['bag',.766,.37]]],
  ['bat','球拍墙','01:28',[['racket',.65,.40],['front',.28,.71]]],
  ['case','挂件陈列','00:07',[['case',.349,.676],['racket',.605,.66]]],
  ['wire','转角陈列','01:20',[['racket',.20,.43],['wire',.546,.46],['mix',.82,.37]]],
  ['rear','鞋墙与球包','01:05',[['mix',.10,.56],['shoe',.38,.52],['bag',.689,.46],['wall',.91,.52]]],
  ['adj','服装墙','00:31',[['wire',.10,.28],['shoe',.326,.3],['bag',.448,.48],['wall',.731,.46]]],
  ['room','试衣间','01:00',[['wall',.37,.34],['room',.69,.24]]],
  ['coat','独立陈列','00:21',[['sport',.145,.59],['coat',.505,.56],['outbag',.75,.39]]],
  ['sport','前排服装','00:18',[['sport',.427,.55],['coat',.633,.42]]],
  ['sock','双面配件架','01:54',[['sock',.56,.53]]],
  ['tube','球筒架','01:46',[['tube',.42,.49]]],
  ['desk','店内收银台','01:25',[['front',.532,.48]]]
 ]
 let photo=false,scene=0,resizePhoto
 function gallery(){
  return `<div class="f-reel">${scenes.map(([file,label],i)=>`<button type="button" class="${i===scene?'current':''}" data-do="frame" data-val="${i}" aria-pressed="${i===scene}"><img draggable="false" src="shipai/${file}.jpg" alt=""><span>${label}</span></button>`).join('')}</div>`
 }
 function sceneView(){
  const [file,label,time,points]=scenes[scene]
  return `<div id="storePhoto"><img class="f-real" src="shipai/${file}.jpg" alt="卖场实拍 · ${label}" draggable="false">
   <div class="f-caption"><span>${icon('camera')} 实拍　${time}</span><h2>${label}</h2></div>
   <div class="f-flip flex">${tool('shiftFrame','上一处','chevron-left','-1')}<span>${String(scene+1).padStart(2,'0')} / ${scenes.length}</span>${tool('shiftFrame','下一处','chevron-right','1')}</div>
   ${points.filter(([k])=>byRack(k)).map(([k,x,y])=>{
    const n=total(cache.get(k),[k])
    return `<button data-do="hitRack" data-val="${k}" data-x="${x}" data-y="${y}" class="f-pin" title="${esc(locName(k))}"><i></i>${esc(k===front?'前台未处理':byRack(k).name)}${n==null?'':`<b>${num(n)}</b>`}</button>`
   }).join('')}</div>`
 }
 function wireScene(){
  const el=$('#storePhoto')
  const pins=all('.f-pin')
  function layout(){
   const w=el.clientWidth,h=el.clientHeight,iw=Math.max(w,h*20/9),ih=iw*9/20
   const rects=[]
   for(const b of pins){
    const x=w/2+(+b.dataset.x-.5)*iw,y=h/2+(+b.dataset.y-.5)*ih
    b.hidden=x<0||x>w||y<0||y>h
    if(b.hidden)continue
    const left=Math.max(8,Math.min(x-b.offsetWidth/2,w-b.offsetWidth-8))
    let top=Math.max(77,Math.min(y-18,h-94))
    for(const r of rects)if(left<r.right+6&&left+b.offsetWidth>r.left-6&&Math.abs(top-r.top)<43)top=r.top+45
    rects.push({left,top,right:left+b.offsetWidth})
    b.style.left=left+'px';b.style.top=top+'px'
   }
  }
  layout();resizePhoto=new ResizeObserver(layout);resizePhoto.observe(el)
  for(const b of pins){
   b.onpointermove=e=>hover(b.dataset.val,e.clientX,e.clientY)
   b.onpointerleave=()=>hover(null)
  }
  const reel=$('.f-reel')
  reel.onwheel=e=>{if(reel.scrollWidth>reel.clientWidth&&e.deltaY){e.preventDefault();reel.scrollLeft+=e.deltaY}}
  const sel=reel.querySelector('.current');reel.scrollLeft=sel.offsetLeft-(reel.offsetWidth-sel.offsetWidth)/2
 }
 act.frame=i=>{scene=Number(i);panel='';render(false)}
 act.shiftFrame=n=>act.frame((scene+Number(n)+scenes.length)%scenes.length)
 act.hitRack=k=>open(k)
 function mode(view,spot){
  const eye=view==='eye'
  for(const el of all('[data-do="sceneMode"]'))el.classList.toggle('on',el.dataset.val===(eye?'walk':'map'))
  const bar=$('.walk-presets')
  if(bar)bar.hidden=!eye
  for(const el of all('[data-do="walkTo"]'))el.classList.toggle('on',Number(el.dataset.val)===spot)
  const hints=$('#mapTip')
  if(hints)hints.textContent=eye?'拖动环顾　·　滚轮前进后退　·　方向键移动':'拖动旋转　·　右键平移　·　滚轮缩放　·　双击聚焦'
 }
 act.sceneMode=v=>{
  photo=false;editing=false;panel=''
  render(false)
  if(v==='walk')map.walk()
  if(v==='map')map.home()
 }
 act.walkTo=i=>map.walk(+i)
 act.pins=(v,b)=>b.classList.toggle('on',map.pins())
 act.expand=()=>{document.body.classList.toggle('studio');if(map)requestAnimationFrame(()=>map?.home())}

 function viewFloor(){
  if(session!==task()?.key){reset();session=task()?.key}
  cache=index()
  const t=task(),loose=cache.get(front)
  const nav=[...s.areas.values()].map(a=>`<button data-do="focusArea" data-val="${esc(a.id)}" class="f-zone" title="${esc(a.name)}"><i style="background:${a.color}"></i>${esc(a.code)} ${esc(a.name)}</button>`).join('')
  const scan=card?`<div id="floorCard" draggable="true">${nameCell(subject(card),name(subject(card)))}<div class="between"><small>拖至货架或点击目标</small>${tool('cancelCard','取消扫码','x')}</div></div>`:
   `<div class="flex">${icon('scan-barcode')}<input id="floorCode" autocomplete="off" placeholder="扫码并回车 · F2" maxlength="120">${tool('floorScan','确认条码','arrow-right')}</div>`
  return `<section class="f-root">
   <div class="flex f-bar">
    <div class="f-toggle">${action('sceneMode','三维卖场','box','map','on')+action('sceneMode','店内漫游','footprints','walk','')}</div>
    <details class="f-areas"><summary>${icon('map')} 区域导航 ${icon('chevron-down')}</summary>
     <div class="f-tabs">${nav}${editing?action('areaEdit','新建区域','plus'):''}</div>
    </details>
    <span class="grow"></span>
    ${standalone?'':`<div class="f-search"><div class="flex">${icon('search')}<input id="floorFind" autocomplete="off" placeholder="搜索名称、货号或条码"></div><div id="fResults" hidden></div></div>
    ${!t||t.phase==='已归档'?(s.catalog.size?addTask():action('demo','试用模拟商品','flask-conical')):action('pause',active()?'暂停':'继续',active()?'pause':'play')}
    ${tool('floorLogs','操作记录','history')}
    ${editing?action('floorEdit','结束编辑','check','','mini primary'):tool('floorEdit','编辑布局','settings-2')}`}
   </div>
   <div class="f-main">
    <div class="f-stage">
     ${photo?sceneView():'<div id="floorMap"></div>'}
     <div class="f-left">${standalone?btn('floorOpen','店内前台','inbox','',front):btn('floorOpen','前台未处理 '+tag(loose.length,loose.length?'orange':''),'inbox','',front)}
      ${editing?action('areaEdit','新增区域','plus','','primary'):''}</div>
     ${editing?'<div class="f-scan">点击货架编辑区域与设施</div>':move?`<div class="f-scan between"><b>点击想转移的区域 · ${move.length} 项</b>${action('cancelMove','取消')}</div>`:
       active()?`<div class="f-scan">${scan}</div>`:`<div class="f-scan">${standalone?'布局预览':esc(t?.phase||'暂无盘点数据')+' · 仅查看'}</div>`}
     <div class="walk-presets" hidden>${['主通道','球拍墙','鞋包区','服装墙','独立衣架','店内前台'].map((t,i)=>action('walkTo',t,'',i,'mini ghost')).join('')}</div>
     <div class="f-camera-tools">${photo?'':tool('pins','显示货位编号与实盘数量','tags')}${tool('expand','展开或收起工作台','expand')}</div>
     <div class="f-cam flex"  ${photo?'hidden':''}>${action('fCamera','全景','maximize-2','home','mini ghost')}${[['俯视平面','scan','top'],['左转','rotate-ccw','l'],['右转','rotate-cw','r'],['俯看','chevrons-down','d'],['抬高视线','chevrons-up','u'],['缩小','minus','-'],['放大','plus','+']].map(([t,i,v])=>tool('fCamera',t,i,v)).join('')}</div>
     <div id="fHover" hidden></div>
    </div>
    ${panel?`<div class="f-panel" id="fPanel">${drawer()}</div>`:''}
   </div>
   ${photo?gallery():'<div class="between f-foot"><small id="mapTip">拖动旋转　·　右键平移　·　滚轮缩放　·　双击聚焦</small><small>公开预览 · 商品外观为示意</small></div>'}
  </section>`
 }
 function mount(){
  const data=[...s.racks.values()].map(r=>{
   const list=cache.get(r.id)
   return {...r,qty:total(list,[r.id]),items:list.length,...(r.id===front?{name:'未处理',code:'前台'}:{})}
  })
  const el=$('#floorMap')
  if(photo)wireScene()
  else map=Ditu.mount(el,data,{camera,mode,hover,click:k=>{if(!dlg.open&&view==='floor')guarded(()=>open(k))},insets:{top:65,bottom:55,left:10,right:10}})
  if(map?.labeled)$('[data-do="pins"]').classList.add('on')
  const walkButton=$('[data-do="sceneMode"][data-val="walk"]')
  if(walkButton)walkButton.disabled=!!map?.limited
  if(map?.limited){$('#mapTip').textContent='简化视图 · 拖动平移 · 右键旋转';$('[data-do="pins"]').hidden=true}
  if(focusNext&&map){map.focus(focusNext);focusNext=null}
  const code=$('#floorCode')
  if(code)code.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();guarded(act.floorScan)}}
  const find=$('#floorFind'),res=$('#fResults')
  if(panel)wirePanel()
  if(!find)return
  find.oninput=()=>{
   const q=find.value.trim()
   res.hidden=!q
   if(!q)return
   const list=new Map(s.catalog)
   for(const x of task()?.rows.values()||[])if(!list.has(x.id))list.set(x.id,x)
   const hits=[...list.values()].filter(x=>searchItem(x,q)).sort((a,b)=>Number(b.id===q)-Number(a.id===q)).slice(0,40)
   res.innerHTML=hits.map(x=>btn('mapLocate',`<span>${pName(x)}<small>${esc(name(x))}</small></span>`,'','ghost',x.id)).join('')||'<p>未找到商品</p>'
  }
  find.onblur=()=>{setTimeout(()=>{if(!res.contains(document.activeElement)&&document.activeElement!==find)res.hidden=true},120)}
  find.onfocus=()=>{if(find.value.trim())find.oninput()}
  find.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)res.querySelector('button')?.click();if(e.key==='Escape')res.hidden=true}
 }
 function hover(k,x,y){
  const tip=$('#fHover');if(!tip)return
  tip.hidden=!k||!!drag||dlg.open
  if(tip.hidden)return
  const list=cache.get(k),r=byRack(k),a=r.area
  const keys=a?racksIn(a).map(r=>r.id):[k],group=keys.flatMap(k=>cache.get(k))
  const last=keys.map(k=>s.checks.get(k)).filter(Boolean).sort().at(-1)
  const today=last&&stamp(last).slice(0,10)===stamp().slice(0,10)
  const done=group.filter(l=>{
   const when=l.x.checked?.get(l.k)
   return l.n!=null&&when&&stamp(when).slice(0,10)===stamp().slice(0,10)
  }).length
  tip.innerHTML=`<b>${esc(locName(k))}</b><small>${a?'全区':'未处理'} · ${new Set(group.map(l=>l.x.id)).size} 种 · ${total(group,keys)==null?'暂无实盘':readable(total(group,keys))}</small>
   ${a?`<small>${last?'上次盘点 '+dt(last):'未盘点'}${today?' · 今日已盘 '+done+'/'+group.length+' 个绑定项'+(done&&done===group.length?'，已完成':''):''}</small>`:''}
   ${list.slice(0,4).map(l=>`<div>${pName(l.x)} · ${readable(l.n)}<small>${esc(l.x.id)}</small></div>`).join('')}
   ${list.length>4?'<small>点击查看全部</small>':''}${r.note?`<small>待核实 · ${esc(r.note)}</small>`:''}`
  tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-12,x+16))+'px'
  tip.style.top=Math.max(8,Math.min(innerHeight-tip.offsetHeight-12,y+14))+'px'
 }
 act.floorEdit=()=>{L.must(!card&&!move,'请先处理扫码或转移');photo=false;editing=!editing;panel='';render(false)}
 act.fCamera=v=>({home:()=>map.home(),top:()=>map.top(),l:()=>map.rotate(-30),r:()=>map.rotate(30),d:()=>map.tilt(10),u:()=>map.tilt(-10),'+':()=>map.zoom(1.25),'-':()=>map.zoom(.8)})[v]()
 act.focusArea=a=>{
  $('.f-areas').open=false
  const racks=racksIn(a)
  if(editing)return act.areaEdit(a)
  if(move||card||drag){
   if(racks.length===1)return open(racks[0].id)
   return modal('选择目标货位',racks.map(r=>action('floorDestination',esc(locName(r.id)),'map-pin',r.id)).join(''))
  }
  if(photo||panel){photo=false;panel='';render(false)}
  map.focus(racks.map(r=>r.id))
 }
 act.floorDestination=k=>{close();return open(k)}
 function show(k,id='',focus=false){
  panel=k===front?front:byRack(k).area
  picked.clear();category='';highlight=id?JSON.stringify([k,id]):''
  if(focus){photo=false;focusNext=[k]}
  render(false)
 }
 function open(k){
  if(editing&&k!==front)return act.areaEdit(byRack(k).area)
  if(move||drag?.list)return confirmLines(drag?.list||move,k)
  if(card)return count(card,k,false)
  show(k)
 }
 act.floorOpen=k=>{if(move)return open(k);show(k)}
 act.cancelCard=()=>{card=null;render()}
 act.cancelMove=()=>{const l=move?.[0];move=null;if(l)show(l.k);else render()}
 act.floorScan=()=>{
  ensure()
  const id=val('floorCode')
  L.must(id,'请先输入条码')
  L.must(task().rows.has(id)||!s.catalog.has(id),'此商品不在本轮盘点范围')
  card=id;panel='';render(false)
  if(!task().rows.get(id)?.known&&!s.local.has(id)&&!s.catalog.has(id))act.floorInfo(id)
 }
 act.floorInfo=id=>{
  ensure()
  const p=s.local.get(id)||{}
  modal('补充本地商品',hint('条码 '+esc(id)+' · 信息待核实，仅在本机留存。未确认数量前不增加实盘。')+
   field('名称','localName',p.n,'required')+field('品类','localCat',p.cat)+field('规格','localSpec',p.spec)+field('货号','localSku',p.sku),'保存信息',async()=>{
    await save('补充商品',id+' · '+val('localName'),{task:task().key,id,n:val('localName'),cat:val('localCat'),spec:val('localSpec'),sku:val('localSku')})
    close();render(false)
   })
  focus('#localName')
 }
 function count(id,k,edit){
  ensure()
  const x=task().rows.get(id)
  if(!x||!x.known&&!s.local.has(id)&&!s.catalog.has(id))return act.floorInfo(id)
  const current=k===front?S.front(x):x.bins?.get(k)
  const loose=S.front(x),canMove=!edit&&loose>0&&k!==front
  const choices=[...(canMove?[['move','分配前台已盘数量（总数不变）']]:[]),['add','追加新盘数量'],['set','重盘此位置 · 覆盖']]
  modal(edit?'修改货位实盘':'确认盘点数量',nameCell(x,name(x),'medium')+
   hint(esc(locName(k))+' · 当前位置 '+readable(current)+' · 前台未分配 '+readable(loose))+
   select('处理方式','floorMethod',choices,edit?'set':choices[0][0])+
   field('数量','floorQty',edit?current:canMove?loose:1,'min="0" step="1" max="99999999" required','number'),'确认保存',async()=>{
    const method=val('floorMethod'),q=qty('floorQty',method==='set'?0:1)
    const line=method==='move'?{id,from:front,to:k,q}:{id,to:k,q,replace:method==='set'}
    await commit(method==='move'?'位置转移':'货架盘点',[line],escInfo(x,locName(k),q,method))
    if(!edit)card=null
    close();render(!edit);toast('已保存 · 总实盘 '+num(task().rows.get(id).q))
   })
  focus('#floorQty')
 }
 const escInfo=(x,where,q,method)=>x.n+' · '+where+' · '+({set:'重盘',move:'分配',add:'追加'})[method]+' '+q+' 件'
 function qty(id,min=1){
  const raw=val(id)
  L.must(/^\d{1,8}$/.test(raw)&&!(raw.length>=5&&s.catalog.has(raw)),'请检查数量，不能输入条码或非整数')
  L.integer(+raw,min);return +raw
 }
 const commit=(kind,lines,info)=>save(kind,info,{task:task().key,lines})


 function group(){
  return (panel===front?cache.get(front):racksIn(panel).flatMap(r=>cache.get(r.id)))||[]
 }
 const visible=()=>group().filter(l=>!category||l.x.cat===category)
 const chosen=()=>visible().filter(l=>picked.has(l.key))
 function drawer(){
  const a=s.areas.get(panel),list=group(),rows=visible(),items=rows.filter(l=>l.n>0)
  const can=active()&&!editing
  const sum=total(list,a?racksIn(a.id).map(r=>r.id):[front])
  if(standalone){
   const racks=a?racksIn(a.id):[byRack(front)]
   return `<div class="between"><h2>${a?esc(a.code+' '+a.name):'店内前台'}</h2>${tool('closeDrawer','关闭详情','x')}</div>
    ${racks.map(r=>`<div class="f-row"><b>${esc(r.title||r.name)}</b><small>${esc(r.type)}</small>${r.note?`<small>${esc(r.note)}</small>`:''}</div>`).join('')}
    <small>当前页用于查看场景与货位。</small>`
  }
  return `<div class="between"><h2>${a?esc(a.code+' '+a.name):'前台未处理'}</h2>${tool('closeDrawer','关闭详情','x')}</div>
   <div class="between"><small>${list.length} 项 · ${sum==null?'暂无实盘':readable(sum)}${!a?' · 不代表收银台存货':''}</small>
    <select id="fCategory">${opt([['','全部品类'],...categories(list.map(l=>l.x))],category)}</select></div>
   ${a?'<small>'+esc(racksIn(a.id).map(r=>r.note).filter(Boolean).join(' '))+'</small>':''}
   ${can&&items.length?`<div class="flex wrap f-actions">${action('floorAll','全选')}${action('transfer','转移','move')}${a?action('toFront','移至前台'):''}${action('removeItems','删除','trash-2','','mini warn')}</div><small id="pickedText"></small>`:''}
   <div id="fList">${rows.map((l,i)=>{
    const {x,k,n}=l
    return `<div class="f-row ${highlight===l.key?'located':''}" data-index="${i}" draggable="${can&&n>0}">
     <div class="flex">${can&&n>0?'<input type="checkbox" aria-label="选择商品">':''}
      <div class="grow"><b>${pName(x)}</b><small>${esc(name(x))}</small></div><b class="lime">${readable(n)}</b></div>
     <small>${esc(locName(k))}</small>
     <div class="flex wrap">${can?action('floorModify',n==null?'盘点':'改数量','',i,'link'):''}
      ${can&&n>0?action('transfer','转移','',i,'link')+action('removeItems','删除','',i,'link orange'):''}
      ${can&&!x.known&&!s.catalog.has(x.id)?action('floorInfo','补充信息','',x.id,'link'):''}
      ${action('floorLogs','记录','',x.id,'link')}${x.known&&s.catalog.has(x.id)?action('product','库存详情','',x.id,'link'):''}</div>
    </div>`
   }).join('')||empty('暂无商品',a?'扫码后拖至本区域':'未分配的已盘数量和待补充商品会显示在这里。')}</div>`
 }
 act.closeDrawer=()=>{panel='';picked.clear();render()}
 function mark(){
  const rows=visible()
  for(const el of all('.f-row')){
   const selected=picked.has(rows[+el.dataset.index].key)
   el.classList.toggle('picked',selected)
   if(el.querySelector('input'))el.querySelector('input').checked=selected
  }
  if($('#pickedText'))$('#pickedText').textContent='已选 '+picked.size+' 项 · 从行间空隙框选，拖动或右键转移'
 }
 act.floorAll=()=>{
  const rows=visible().filter(l=>l.n>0)
  picked=new Set(rows.length===picked.size?[]:rows.map(l=>l.key));mark()
 }
 function wirePanel(){
  if(standalone)return
  $('#fCategory').onchange=e=>{category=e.target.value;picked.clear();render(false)}
  mark()
  $('.f-row.located')?.scrollIntoView({block:'nearest'})
  const list=$('#fList'),rows=visible()
  list.onchange=e=>{
   const l=rows[e.target.closest('.f-row').dataset.index]
   if(e.target.checked)picked.add(l.key);else picked.delete(l.key)
   mark()
  }
  list.oncontextmenu=e=>{
   const el=e.target.closest('.f-row')
   if(!active()||!el||!el.draggable)return
   e.preventDefault()
   const i=el.dataset.index
   if(!picked.has(rows[i].key))picked=new Set([rows[i].key])
   mark()
   modal('已选 '+picked.size+' 项',action('transfer','转移到其他货架','move')+(panel===front?'':action('toFront','移至前台','inbox'))+action('removeItems','删除实盘','trash-2','','warn'))
  }
  list.onpointerdown=e=>{
   if(!active()||e.button||e.target!==list)return
   e.preventDefault();list.setPointerCapture(e.pointerId)
   const box=document.createElement('div');box.className='f-box';document.body.append(box)
   list.onpointermove=m=>{
    const x=Math.min(e.clientX,m.clientX),y=Math.min(e.clientY,m.clientY),w=Math.abs(e.clientX-m.clientX),h=Math.abs(e.clientY-m.clientY)
    Object.assign(box.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
    picked.clear()
    for(const el of all('.f-row')){
     const rect=el.getBoundingClientRect()
     if(el.draggable&&rect.left<x+w&&rect.right>x&&rect.top<y+h&&rect.bottom>y)picked.add(rows[el.dataset.index].key)
    }
    mark()
   }
   list.onlostpointercapture=()=>{box.remove();list.onpointermove=null}
  }
 }
 function selectLines(i){
  const list=i!==''?[visible()[+i]]:chosen()
  L.must(list.length&&list.every(l=>l.n>0),'请先选择有实盘数量的商品')
  return list
 }
 act.floorModify=i=>{const l=visible()[+i];count(l.x.id,l.k,true)}
 act.transfer=i=>{
  ensure();L.must(!card,'请先处理扫码卡片');const list=selectLines(i)
  if(dlg.open)close()
  move=list;panel='';photo=false;render(false);map.home()
 }
 act.removeItems=i=>confirmLines(selectLines(i),null)
 act.toFront=i=>confirmLines(selectLines(i),front)
 function confirmLines(list,k){
  ensure()
  const kind=k===null?'删除实盘':k===front?'移至前台':'位置转移'
  L.must(list.every(l=>l.k!==k),'不能转移到原货位')
  const dest=k?locName(k):'扣减本地实盘，可从操作记录恢复。京东账面不变。'
  modal(kind+' · '+list.length+' 项',hint(esc(dest),k?'':'orange')+action('allQty','全部数量')+
   list.map((l,i)=>`<div class="flex"><div class="grow">${pName(l.x)}<small>${esc(l.x.id+' · '+locName(l.k))} · 可用 ${l.n}</small></div>${field('数量','line'+i,l.n,'class="f-qty" required min="1" max="'+l.n+'" step="1"','number')}</div>`).join(''),
   '确认'+kind,async()=>{
    const lines=list.map((l,i)=>({id:l.x.id,from:l.k,to:k,q:qty('line'+i)}))
    await commit(kind,lines,list[0].x.n+' 等 '+list.length+' 项 · '+dest)
    picked.clear();move=null;close()
    if(k&&k!==front)show(k,list[0].x.id,true)
    else render()
    toast(kind+'已保存')
   })
 }
 act.allQty=()=>{for(const el of all('.f-qty'))el.value=el.max}
 page.addEventListener('dragstart',e=>{
  if(view!=='floor'||busy||working||editing)return
  const el=e.target.closest('.f-row')
  if(el?.draggable){
   const l=visible()[el.dataset.index]
   drag={list:picked.has(l.key)?chosen():[l]}
  }else if(e.target.closest('#floorCard'))drag={card}
  if(!drag)return
  if(drag.list&&card){drag=null;e.preventDefault();toast('请先处理扫码卡片');return}
  e.dataTransfer.setData('text/plain',drag.card||'转移')
  e.dataTransfer.effectAllowed='move'
 })
 document.addEventListener('pointerdown',e=>{
  const menu=$('.f-areas[open]')
  if(menu&&!menu.contains(e.target))menu.open=false
 })
 const hit=e=>{
  const pin=e.target.closest('.f-pin')
  if(pin)return pin.dataset.val
  const a=e.target.closest('[data-do="focusArea"]')
  if(a)return racksIn(a.dataset.val).length===1?racksIn(a.dataset.val)[0].id:'area'
  if(e.target.closest('[data-do="floorOpen"]'))return front
  if(e.target.closest('#floorMap'))return map.hit(e.clientX,e.clientY)
 }
 page.addEventListener('dragover',e=>{
  if(!drag)return
  if(e.target.closest('.f-areas summary'))$('.f-areas').open=true
  e.preventDefault();const k=hit(e);e.dataTransfer.dropEffect=k?'move':'none'
  if($('#fHover')){
   const el=$('#fHover')
   el.hidden=!k
   el.textContent=k&&k!=='area'?locName(k):'选择货位'
   el.style.left=Math.max(0,Math.min(e.clientX+12,innerWidth-250))+'px'
   el.style.top=Math.max(0,e.clientY-55)+'px'
  }
 })
 page.addEventListener('drop',e=>{
  if(!drag)return
  e.preventDefault()
  const k=hit(e)
  $('.f-areas').open=false
  if(k==='area'){
   if(drag.list)move=drag.list
   guarded(()=>act.focusArea(e.target.closest('[data-do]').dataset.val))
  }else if(k)guarded(()=>open(k))
 })
 document.addEventListener('dragend',()=>{drag=null;if($('#fHover'))$('#fHover').hidden=true})
 act.floorLogs=id=>{go('logs');search=id;render(false)}
 function log(e,no){
  if(!e.details)return ''
  const missing=e.details.some(l=>l.from&&!byRack(l.from))
  const restore=e.kind==='删除实盘'
  return e.details.map(l=>`<div class="box"><b>${esc(l.n)} · ${esc(l.id)}</b>
   ${l.src?`<p>${esc(l.src)}　${readable(l.before)} → ${readable(l.left)}</p>`:''}
   ${l.dst?`<p>${esc(l.dst)}　${readable(l.prior)} → ${readable(l.after)}</p>`:''}
   <small>总实盘　${readable(l.totalBefore)} → ${readable(l.total)}</small></div>`).join('')+
    (restore?s.restored.has(no)?tag('已恢复','green'):e.task===L.active(s)?.key&&L.active(s)?.phase==='进行中'?
     (missing?hint('原货位已删除，对应数量将恢复到前台未处理。','orange'):'')+action('restoreLines','恢复本次删除','rotate-ccw',no,'primary'):hint('请先在原批次继续盘点再恢复。'):'')
 }
 act.restoreLines=async v=>{
  const old=s.events[+v-1]
  if(!confirm('确认补回本次删除的 '+old.details.length+' 项实盘？已删除货位对应的数量会回到前台。'))return
  await save('恢复实盘','恢复删除记录 #'+v,{task:old.task,target:+v});close();render(false);toast('已恢复')
 }


 function summary(id){
  const x=task()?.rows.get(id)
  const list=[...(x?.bins||[])].filter(([k])=>byRack(k)?.area).map(([k,n])=>byRack(k).name+' × '+n)
  if(S.front(x)>0)list.push('前台未处理 × '+S.front(x))
  return list.join('、')
 }
 function places(id){
  const x=task()?.rows.get(id)
  const items=[...new Set([...(x?.bins?.keys()||[]),...(s.bindings.get(id)||[])])].filter(k=>byRack(k)?.area)
  if(S.front(x)>0||!items.length)items.push(front)
  return items
 }
 function links(id){
  const x=task()?.rows.get(id)
  return places(id).map(k=>{
   const n=k===front?S.front(x):x?.bins?.get(k)
   return action('findShelf',esc(locName(k))+' · '+readable(n),'map-pin',JSON.stringify([id,k]),'ghost')
  }).join('')
 }
 function stock(id){
  const x=task()?.rows.get(id)
  return `<div class="box stack tight"><h3>${esc(task()?.name||'暂无盘点数据')}</h3>${x?`<small>原账面 ${num(x.b)} · 应有 ${num(L.expect(x))} · 实盘 ${readable(x.q)} · 差异 ${signed(L.diff(x))}</small>`:'<small>未纳入本轮</small>'}
   ${links(id)}${x&&active()?action('editCount','修改总实盘','pencil',id):''}</div>
   <small>下方为原商品档案位置标签，仅供筛选及划定盘点范围。</small>`
 }
 act.mapLocate=id=>{
  const keys=places(id)
  if(keys.length===1)return act.findShelf(JSON.stringify([id,keys[0]]))
  modal('选择定位位置',nameCell(subject(id),id)+links(id))
 }
 act.findShelf=v=>{
  const [id,k]=JSON.parse(v)
  if(dlg.open)close()
  if(view!=='floor')go('floor')
  editing=false;move=null
  if(card&&card!==id){if(!confirm('取消当前尚未确认的扫码卡片并定位其他商品？'))return;card=null}
  show(k,id,true)
  if(k===front&&!cache.get(front).some(l=>l.x.id===id)){
   if(active()&&task().rows.has(id)){card=id;render(false);toast('尚无货位，拖到货架后确认盘点')}
   else toast('暂无可分配的实盘，请检查盘点范围')
  }
 }
 function picker(x){
  const list=src(x)
  if(!list.length)return ''
  if(list.length===1)return hint('若已数过，将从 '+esc(locName(list[0][0]))+' 同步扣减。')
  return `<div id="pickFrom">${hint('请按实物来源填写各位置的扣减量，合计须等于本次出库数量。')}${list.map(([k,n],i)=>field(esc(locName(k))+' · 可用 '+n,'take'+i,0,'min="0" max="'+n+'" step="1"','number')).join('')}</div>`
 }
 dlg.addEventListener('change',e=>{
  if(e.target.id==='isCounted'&&$('#pickFrom')){
   $('#pickFrom').hidden=e.target.value==='no'
   for(const el of all('#pickFrom input'))el.disabled=$('#pickFrom').hidden
  }
 })
 function take(x,n){
  const list=src(x)
  if(list.length<=1)return undefined
  const parts=list.map(([k],i)=>[k,qty('take'+i,0)]).filter(([,q])=>q)
  L.must(arrSum(parts,l=>l[1])===n,'各位置合计须为 '+n+' 件')
  return parts
 }
 function recount(x,q,what){
  L.integer(q)
  const keys=[...x.bins.keys()].filter(k=>byRack(k)?.area).concat(front)
  modal('同步修改各位置实盘',nameCell(x,x.id)+hint('目标总数 '+q+' 件，按各位置的最新数量填写。')+
   keys.map((k,i)=>field(esc(locName(k)),'rebin'+i,q===0?0:S.amount(x,k),'required min="0" max="99999999" step="1"','number')).join(''),
   '同步保存',async()=>{
    const amounts=keys.map((k,i)=>[k,qty('rebin'+i,0)])
    L.must(arrSum(amounts,l=>l[1])===q,'请核对各位置之和，应为 '+q)
    await record(x,q,what,amounts.slice(0,-1));close();render(false)
   })
  return false
 }
 function rackForm(r={},i){
  return `<div class="f-rack" data-rid="${esc(r.id)}">${field('货位编号','rc'+i,r.code||'R'+(i+1),'required')+field('货位名称','rn'+i,r.name||'货架','required')+select('陈列类型','rt'+i,S.types,r.type||'通用货架')+field('横坐标','rx'+i,r.x??3,'step="any" required','number')+field('纵坐标','ry'+i,r.y??3,'step="any" required','number')+field('转角 °','ra'+i,r.angle??0,'step="any" required','number')}</div>`
 }
 act.addRack=()=>{$('#rackForms').insertAdjacentHTML('beforeend',rackForm({},all('.f-rack').length));dirty=true}
 act.areaEdit=id=>{
  const a=s.areas.get(id)||{},racks=id?racksIn(id):[{}]
  modal(id?'编辑区域':'新建区域',`<div class="two">${field('区域编号','areaCode',a.code,'required')+field('区域名称','areaName',a.name,'required')}</div>${field('区域颜色','areaColor',a.color||'#75c8b8','','color')}
   ${hint('相对坐标从左后墙角起，向右和向大厅递增。位置与尺寸均为估计，编辑布局不改变实盘。')}
   <div id="rackForms">${racks.map(rackForm).join('')}</div>${action('addRack','关联新货位','plus')}`,'保存布局',async()=>{
    const area={id,code:val('areaCode'),name:val('areaName'),color:val('areaColor')}
    const racks=all('.f-rack').map((el,i)=>({id:el.dataset.rid,code:val('rc'+i),name:val('rn'+i),type:val('rt'+i),x:+val('rx'+i),y:+val('ry'+i),angle:+val('ra'+i)}))
    await save('区域设置',area.code+' · '+area.name,{area,racks})
    close();render(false);map.home()
   },true,'取消',id?action('removeZone','删除区域','trash-2',id,'warn'):'')
 }
 act.removeZone=async id=>{
  if(!confirm('确认删除该区域和所属货位？有货区域将禁止删除。'))return
  await save('删除区域',s.areas.get(id).name,{area:id})
  close();panel='';render(false)
 }
 return {summary,view:viewFloor,mount,unmount,reset,pending,picker,take,recount,stock,log}
}

