'use strict'
function createSpace({must,integer,text,item}){
 const seed=typeof module==='undefined'?Buju:require('./buju.js')
 const colors=['#75c8b8','#e9b470','#85ade6','#cd99e2','#a4ca79','#ed9886']
 const types=['衣架','背包架','球拍墙','鞋墙','配件架','通用货架','储物位']
 const kinds=['货架盘点','位置转移','移至前台','删除实盘','恢复实盘']
 function fresh(){
  const areas=new Map(),racks=new Map()
  seed.forEach(([id,name,title,x,y,w,d,h,type,note],i)=>{
   const code='A'+String(i+1).padStart(2,'0'),color=colors[i%colors.length]
   const area=types.includes(type)?'zone-'+id:null
   if(area)areas.set(area,{id:area,name,code,color})
   racks.set(id,{id,name,title,x,y,w,d,h,type,note,angle:0,area,code,color})
  })
  return {areas,racks,bindings:new Map(),local:new Map(),restored:new Set(),checks:new Map()}
 }
 const front=x=>x?.q==null?null:x.q-[...(x.bins||new Map()).values()].reduce((a,b)=>a+b,0)
 const amount=(x,k)=>k==='front'?front(x):x?.bins?.get(k)??0
 const sources=x=>[...[...(x?.bins||[])].filter(([,n])=>n>0),...front(x)>0?[['front',front(x)]]:[]]
 function position(s,k){
  if(k==='front')return '前台未处理'
  const r=s.racks.get(k),a=s.areas.get(r?.area)
  must(a,'货位不存在，请重新选择')
  return a.code+' '+a.name+(r.name===a.name&&r.code===a.code?'':' / '+r.code+' '+r.name)
 }
 function check(s,x){
  if(x.q!==null)integer(x.q)
  for(const [k,n] of x.bins||[]){must(!n||s.racks.get(k)?.area);integer(n)}
  must(front(x)>=0,'各位置数量超过实盘总数')
 }
 function stage(s,d,e){
  if(e.kind==='区域设置'||e.kind==='删除区域'){
   d.areas=new Map(s.areas);d.racks=new Map(s.racks)
  }
  if(kinds.includes(e.kind)||e.kind==='撤销'||e.kind==='冲回'||(e.kind==='盘点'&&e.distribution)){
   d.bindings=new Map(s.bindings)
   d.checks=new Map(s.checks)
  }
  if(e.kind==='补充商品')d.local=new Map(s.local)
  if(e.kind==='恢复实盘')d.restored=new Set(s.restored)
 }
 const short=a=>{text(a);must(a.length<=40,'名称或编号过长')}
 function configure(s,e){
  const a=e.area
  if(e.kind==='删除区域'){
   must(s.areas.has(a))
   const ids=[...s.racks.values()].filter(r=>r.area===a).map(r=>r.id)
   const task=s.tasks.find(t=>t.phase!=='已归档')||s.tasks[0]
   for(const x of task?.rows.values()||[])for(const [k,q] of x.bins||[])
    must(!q||!ids.includes(k),'区域还有商品，请先转移或处理后再删除')
   for(const k of ids)s.racks.delete(k)
   s.areas.delete(a)
   return
  }
  const no=s.events.length+1,id=a.id||'zone'+no
  must(!a.id||s.areas.has(a.id),'区域不存在')
  short(a.code);short(a.name);must(/^#[a-f0-9]{6}$/i.test(a.color))
  must(![...s.areas.values()].some(b=>b.id!==id&&b.code===a.code),'区域编号已存在')
  must(Array.isArray(e.racks)&&e.racks.length,'至少保留一个货位')
  const used=new Set(),codes=new Set()
  const next=e.racks.map((r,i)=>{
   const old=s.racks.get(r.id)
   must(!r.id||old?.area===id&&!used.has(r.id),'货位不属于此区域')
   short(r.name);short(r.code);must(!codes.has(r.code),'同一区域内货位编号不能重复')
   codes.add(r.code);used.add(r.id)
   must(types.includes(r.type)&&[r.x,r.y,r.angle].every(n=>Number.isFinite(n)&&Math.abs(n)<=360),'请检查设施类型及坐标')
   return {...(old||{w:1.6,d:.55,h:1.6,note:'自定义位置，尺寸待核实'}),id:r.id||'rack'+no+'-'+i,
    area:id,code:r.code,name:r.name,type:r.type,x:r.x,y:r.y,angle:r.angle,color:a.color}
  })
  for(const r of s.racks.values())if(r.area===id)must(used.has(r.id),'不能覆盖已有货位')
  s.areas.set(id,{id,name:a.name,code:a.code,color:a.color})
  next.forEach(r=>s.racks.set(r.id,r))
 }
 function bind(s,id,keys){
  const set=new Set(s.bindings.get(id))
  for(const k of keys)if(k!=='front')set.add(k)
  s.bindings.set(id,set)
 }
 function metadata(s,t,e){
  must(t&&t.phase==='进行中','请先继续当前盘点')
  text(e.id);short(e.n);text(e.cat,true);text(e.spec,true);text(e.sku,true)
  const r=t.rows.get(e.id)
  must(!r?.known&&!s.catalog.has(e.id),'商品已在账面中')
  const data={id:e.id,n:e.n,cat:e.cat,spec:e.spec,sku:e.sku}
  s.local.set(e.id,data)
  t.rows.set(e.id,{...(r||item(data)),...data,known:false})
 }
 function apply(s,t,e){
  if(['区域设置','删除区域'].includes(e.kind)){configure(s,e);return}
  if(e.kind==='补充商品'){metadata(s,t,e);return}
  must(t&&t.phase==='进行中','请先选择进行中的盘点')
  const no=s.events.length+1,restore=e.kind==='恢复实盘',seen=new Set(),details=[]
  let lines=e.lines
  if(restore){
   const old=s.events[e.target-1]
   integer(e.target,1)
   must(old?.kind==='删除实盘'&&old.task===t.key&&!s.restored.has(e.target),'删除记录已恢复或不属于本轮')
   lines=old.details.map(l=>({id:l.id,to:s.racks.has(l.from)?l.from:'front',q:l.q}))
  }
  must(Array.isArray(lines)&&lines.length,'请选择商品')
  // Build every row on a private copy before publishing any part of the batch.
  const updates=new Map()
  for(const l of lines){
   const {id,from,to,q}=l
   text(id)
   const r=updates.get(id)||t.rows.get(id)
   must(r,'商品未纳入本轮，请先核对条码')
   const count=e.kind==='货架盘点',del=e.kind==='删除实盘'
   const key=JSON.stringify([id,count?to:from])
   must(restore||!seen.has(key),'重复选择同一货位商品');seen.add(key)
   const x={...r,bins:new Map(r.bins)}
   integer(q,count&&l.replace===true?0:1)
   const src=count||restore?'':position(s,from),dst=del?'':position(s,to)
   must(!src||!dst||from!==to,'来源与目标相同')
   const before=src?amount(r,from):null,prior=dst?amount(r,to):null
   if(src){
    must(before>=q,'来源数量不足，请核对 '+r.n)
    if(from!=='front'){
     if(before===q)x.bins.delete(from)
     else x.bins.set(from,before-q)
    }
   }
   if(count){
    must(typeof l.replace==='boolean')
    x.q=(r.q??0)+q-(l.replace?prior||0:0)
   }else if(del)x.q-=q
   else if(restore)x.q=(r.q??0)+q
   else must((e.kind==='移至前台')===(to==='front'))
   if(dst&&to!=='front')x.bins.set(to,(count&&l.replace?0:prior)+q)
   if(count||restore||del){x.resolution='';x.memo=''}
   if(count){x.last=e.at;x.checked=new Map(x.checked);x.checked.set(to,e.at)}
   check(s,x)
   updates.set(id,x)
   details.push({id,n:x.n,q,from:src?from:null,to:dst?to:null,src,dst,before,prior,
    left:src?amount(x,from):null,after:dst?amount(x,to):null,totalBefore:r.q,total:x.q})
  }
  if(restore)s.restored.add(e.target)
  t.vacated=new Set(t.vacated)
  const byItem=new Map()
  for(const l of details){
   if(l.from&&l.left===0)t.vacated.add(l.from)
   if(l.to)t.vacated.delete(l.to)
   if(!byItem.has(l.id))byItem.set(l.id,[])
   byItem.get(l.id).push(l)
  }
  for(const [id,x] of updates){
   const r=t.rows.get(id)
   t.rows.set(id,x)
   t.changes.push({no,at:e.at,id,kind:e.kind,info:e.info,before:r,after:x,changesCount:e.kind==='货架盘点'||restore||e.kind==='删除实盘'})
   const bound=new Set(s.bindings.get(id))
   for(const l of byItem.get(id)){
    if(l.from&&l.left===0)bound.delete(l.from)
    if(l.to&&l.to!=='front')bound.add(l.to)
    if(e.kind==='货架盘点'&&l.to!=='front')s.checks.set(l.to,e.at)
   }
   s.bindings.set(id,bound)
  }
  return details
 }
 // Existing v3 rows without bins represent counted but unallocated units.
 function sync(s,t,e,r,x,prev){
  if(e.kind==='复核')return
  if(e.kind==='盘点'){
   if(e.q===null){x.bins=new Map();x.checked=new Map()}
   else if(e.distribution){
    must(Array.isArray(e.distribution))
    const bins=new Map(e.distribution)
    must(bins.size===e.distribution.length)
    for(const [k,n] of bins){must(s.racks.get(k)?.area);integer(n)}
    x.bins=bins;bind(s,x.id,bins.keys())
    x.checked=new Map()
    for(const k of bins.keys()){s.checks.set(k,e.at);x.checked.set(k,e.at)}
   }
  }else if(['销售','挂单扣减'].includes(e.kind)&&e.counted){
   const available=sources(r)
   const parts=e.take??(available.length===1?[[available[0][0],e.q]]:[])
   must(Array.isArray(parts))
   let sum=0
   const bins=new Map(r.bins),used=new Set()
   for(const [k,n] of parts){
    integer(n,1)
    must(!used.has(k)&&amount(r,k)>=n,'来源数量不足')
    used.add(k);sum+=n
    if(k!=='front')bins.set(k,bins.get(k)-n)
   }
   must(sum===e.q,'请按实际出库位置分配全部数量')
   if(r.bins)x.bins=bins
  }else if(e.kind==='冲回'&&prev.counted){
   if(x.q===null){x.bins=new Map();x.checked=new Map()}
   else{
    const bins=new Map(r.bins)
    for(const [k,n] of prev.before.bins||[]){
     const diff=n-amount(prev.after,k)
     if(diff&&s.racks.has(k))bins.set(k,(bins.get(k)||0)+diff)
    }
    if(bins.size){x.bins=bins;bind(s,x.id,bins.keys())}
   }
  }
  // Undo and reversals can follow deletion of a now-empty shelf.
  if(e.kind==='撤销'&&x.bins)x.bins=new Map([...x.bins].filter(([k])=>s.racks.has(k)))
  check(s,x)
  if(!r.bins?.size&&!x.bins?.size)return
  const details=[]
  for(const k of new Set([...r.bins?.keys()||[],...x.bins?.keys()||[],'front'])){
   if(!s.racks.has(k))continue
   const before=k==='front'?front(r):r.bins?.get(k)??null
   const after=k==='front'?front(x):x.bins?.get(k)??null
   if(before===after)continue
   const label=position(s,k)
   details.push({id:x.id,n:x.n,src:label,before,left:after,totalBefore:r.q,total:x.q})
  }
  if(details.length)return details
 }
 return {fresh,stage,apply,sync,position,front,amount,sources,kinds,types}
}
if(typeof module!=='undefined')module.exports=createSpace
