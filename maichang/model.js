'use strict'
// Keep the JD catalog separate from the opening balance and later movements of each count.
const Ledger=(()=>{
const importer=typeof module==='undefined'?Stock:require('./import.js')
const must=(test,message='记录格式有误')=>{if(!test)throw Error(message)}
const integer=(q,min=0)=>must(Number.isSafeInteger(q)&&q>=min&&q<=99999999,'请输入有效的整数数量')
const text=(s,empty=false)=>must(typeof s==='string'&&(empty||s.trim())&&s.length<=3000,'请检查名称、条码或备注')
const space=(typeof module==='undefined'?createSpace:require('./kongjian.js'))({must,integer,text,item})
const fresh=()=>({...space.fresh(),events:[],catalog:new Map(),locations:new Map(),tasks:[],tickets:new Map(),losses:new Map(),period:30,hours:0,source:'',loaded:'',hash:''})
const active=s=>s.tasks.find(t=>t.phase!=='已归档')
function location(s,id){return s.locations.get(id)||{parts:['','','',''],low:null}}
function place(s,id){return location(s,id).parts.filter(Boolean).join(' · ')}
const service=(s,p)=>location(s,p.id).service??['服务项','A护线管','A穿线'].includes(p.cat)
const low=(s,p)=>!service(s,p)&&location(s,p.id).low!==null&&p.b<=location(s,p.id).low
function item(p){return {...p,sold:0,held:0,q:null,resolution:'',memo:'',known:true,last:null}}
const round=x=>Math.round(x*1000)/1000
function expect(x){return x.known?round(x.b-x.sold-x.held):null}
function diff(x){return !x.known||x.q===null?null:round(x.q-expect(x))}
function status(x){return !x.known?'未建档':x.q===null?'未盘点':diff(x)>0?'盘盈':diff(x)<0?'盘亏':'相符'}
function pending(s){
 const m=new Map()
 for(const t of s.tickets.values())if(t.state==='待出库')for(const x of t.lines)m.set(x.id,(m.get(x.id)||0)+x.q)
 return m
}
function scope(s,e,products=[...s.catalog.values()]){
 return products.filter(x=>!service(s,x)&&(!e.field||e.values.includes(e.field==='区域'?location(s,x.id).parts[0]:x.cat)))
}
function create(s,e,source,scan=[]){
 text(e.name)
 const rows=new Map()
 for(const p of source)rows.set(p.id,item({...p,place:place(s,p.id)}))
 must(rows.size,'范围内没有实物商品')
 for(const a of scan){
  if(!rows.has(a.id))rows.set(a.id,{...item({id:a.id,n:'未匹配条码'}),known:false})
  const r=rows.get(a.id)
  r.q=['原表扫码','批量扫码','连续扫码','补录','示例录入'].includes(a.kind)?(r.q||0)+a.q:a.q
  r.last=a.t||null
 }
 return {key:s.events.length+1,name:e.name,scope:e.scope||'全场',from:e.at,source:e.src||s.source,loaded:e.src?e.at:s.loaded,rows,phase:'进行中',changes:[],original:scan}
}
const liveRow=x=>x.known||x.q!==null
const unresolved=x=>!x.resolution&&liveRow(x)&&(!x.known||!!diff(x))
function totals(rows){
 let v={n:0,done:0,book:0,count:0,under:0,over:0,pending:0,unknown:0,sold:0,held:0,retail:0,cost:0,missing:0}
 for(let x of rows){
  if(unresolved(x))v.pending++
  if(!x.known){if(liveRow(x))v.unknown++;continue}
  v.n++;v.book+=x.b;v.sold+=x.sold;v.held+=x.held
  if(x.q===null)continue
  v.done++;v.count+=x.q
  const d=diff(x)
  if(d>0)v.over+=d
  if(d<0)v.under-=d
  if(d){
   if(x.price===null||x.cost===null)v.missing++
   v.retail+=d*(x.price??0);v.cost+=d*(x.cost??0)
  }
 }
 return v
}
const changed=['盘点','销售','挂单扣减','撤销','冲回']
function links(task,id){
 const open=new Map()
 for(let a of task.changes){
  if(a.id!==id)continue
  if(['销售','挂单扣减'].includes(a.kind))open.set(a.no,a)
  if(['撤销','冲回'].includes(a.kind))open.delete(a.target)
 }
 return [...open.values()]
}
function apply(s,e){
 must(e.v===3&&Number.isFinite(Date.parse(e.at)));text(e.info,true)
 let task=s.tasks.find(t=>t.key===e.task)
 let details
 switch(e.kind){
 case '区域设置':case '删除区域':case '补充商品':
 case '货架盘点':case '位置转移':case '移至前台':case '删除实盘':case '恢复实盘':
  details=space.apply(s,task,e);break
 case '导入账面':{
  const d=importer.validate(e.data)
  must(!e.carry||!active(s),'请先归档当前盘点，或仅更新商品档案')
  const t=e.carry?create(s,{...e,src:d.src},scope(s,{},d.items),d.log):null
  if(!e.keep){s.catalog=new Map(d.items.map(p=>[p.id,p]));s.source=d.src;s.loaded=e.at;s.hash=e.hash||''}
  if(t)s.tasks.unshift(t)
  break}
 case '商品设置':{
  must(e.ids.length)
  if(e.parts){must(e.parts.length===4);for(let a of e.parts)text(a,true)}
  if(e.low!==null)integer(e.low)
  if(e.service!==undefined)must(typeof e.service==='boolean')
  for(let id of e.ids)must(s.catalog.has(id))
  for(let id of e.ids)s.locations.set(id,{...location(s,id),parts:e.parts||location(s,id).parts,low:e.low,...e.service===undefined?{}:{service:e.service}})
  break}
 case '新建盘点':{
  must(!active(s),'已有进行中或暂停的盘点，请先归档')
  s.tasks.unshift(create(s,e,scope(s,e)));break}
 case '暂停':case '继续':case '归档':case '重新打开':
  must(task&&(e.kind==='重新打开'?task.phase==='已归档'&&!active(s):task.phase!=='已归档'),'请先完成当前任务')
  if(e.kind==='重新打开')for(const x of task.rows.values())for(const [k,n] of x.bins||[])
   must(!n||s.racks.has(k),'该批次有货位已删除，请在原布局备份中打开')
  task.phase=({'暂停':'已暂停','继续':'进行中','归档':'已归档','重新打开':'进行中'})[e.kind]
  task.end=e.kind==='归档'?e.at:null
  task.snapshot=e.kind==='归档'?pending(s):null
  if(task.end)for(let [id,x] of task.rows)task.rows.set(id,{...x,place:place(s,id)||x.place||''})
  break
 case '盘点':case '销售':case '挂单扣减':case '撤销':case '冲回':case '复核':{
  must(task&&task.phase!=='已归档','归档任务已锁定')
  text(e.id)
  let r=task.rows.get(e.id)
  if(!r){
   must(e.kind==='盘点'&&!s.catalog.has(e.id),'本轮建档时未纳入此商品，请检查品类、区域或服务项设置')
   r={...item({id:e.id,n:'未匹配条码'}),known:false}
  }
  let origin
  let x={...r,resolution:'',memo:''}
  if(e.kind==='复核'){text(e.reason,true);text(e.memo,true);x.resolution=e.reason;x.memo=e.memo}
  if(e.kind==='盘点'){
   must(task.phase==='进行中','请先继续盘点')
   if(e.q!==null)integer(e.q)
   x.q=e.q;x.last=e.at
  }
  if(e.kind==='销售'||e.kind==='挂单扣减'){
   must(x.known,'无法对陌生条码登记销售')
   integer(e.q,1)
   if(e.kind==='销售')x.sold+=e.q
   else{
    let t=s.tickets.get(e.ticket)
    must(t&&t.state==='待出库'&&t.lines.some(a=>a.id===e.id&&a.q===e.q),'挂单已变更，请重新核对')
    must(!links(task,e.id).some(a=>a.ticket===e.ticket),'此商品已计入本轮挂单')
    x.held+=e.q
   }
   if(e.counted){must(x.q!==null&&x.q>=e.q,'已盘数量不足，请检查拿走的货是否已盘过');x.q-=e.q}
  }
  if(e.kind==='撤销'){
   const prev=task.changes.at(-1)
   must(prev&&prev.id===e.id&&prev.no===e.target&&['盘点','销售','挂单扣减'].includes(prev.kind),'只能撤销最近一笔盘点或出库')
   x={...prev.before}
   if(prev.bindings)s.bindings.set(e.id,new Set(prev.bindings))
  }
  if(e.kind==='冲回'){
   const a=links(task,e.id).find(a=>a.no===e.target)
   must(a,'找不到该笔出库记录')
   origin=a
   if(a.kind==='销售')x.sold-=a.q
   else x.held-=a.q
   if(a.counted&&x.q!==null){
    const countedAgain=task.changes.some(b=>b.id===e.id&&b.no>a.no&&(b.kind==='盘点'||b.changesCount))
    if(!countedAgain)x.q+=a.q
    else {x.q=null;x.last=null}
   }
  }
  const bindings=e.kind==='盘点'&&e.distribution?[...s.bindings.get(e.id)||[]]:null
  details=space.sync(s,task,e,r,x,origin)
  task.rows.set(e.id,x)
  task.changes.push({...e,...bindings?{bindings}:{},no:s.events.length+1,before:r,after:x})
  break}
 case '挂单':{
  let t=e.doc
  text(t.person);text(t.memo,true);text(t.phone,true);text(t.when);integer(t.key,1)
  must(['待出库','已出库','已作废'].includes(t.state)&&t.lines.length,'请先扫码添加商品')
  let ids=new Set()
  for(let a of t.lines){text(a.id);text(a.n);integer(a.q,1);must(!ids.has(a.id));ids.add(a.id)}
  const current=active(s),old=s.tickets.get(t.key)
  if(current&&old)for(const a of old.lines){
    if(links(current,a.id).some(m=>m.ticket===t.key))must(t.state!=='已作废'&&t.lines.some(l=>l.id===a.id&&l.q===a.q),'此挂单已计入本轮。修改数量或作废前，请在差异复核中冲回该笔挂单扣减。')
  }
  s.tickets.set(t.key,t);break}
 case '损耗':{
  let d=e.doc;text(d.id);text(d.reason);integer(d.q,1);integer(d.key,1);text(d.n);text(d.when);must(['报废','折价售卖','已作废'].includes(d.mode))
  s.losses.set(d.key,d);break}
 case '偏好设置':must([15,20,25,30].includes(e.period)&&[0,12,24].includes(e.hours));s.period=e.period;s.hours=e.hours;break
 default:throw Error('不支持的记录类型')
 }
 // Retain import details in the journal on disk, not a second copy of every catalog in RAM.
 const {data,details:ignored,...summary}=e
 if(details)summary.details=details
 s.events.push(summary)
 return s
}
function load(raw){let s=fresh();for(let row of raw.split('\n'))if(row.trim())apply(s,JSON.parse(row));return s}
// Prepare a mutation on isolated collections. Publish only after the server confirms the revision.
function stage(s,e){
 const d={...s,events:s.events.slice(),tasks:s.tasks.map(t=>t.key===e.task?{...t,rows:new Map(t.rows),changes:t.changes.slice()}:t)}
 space.stage(s,d,e)
 if(e.kind==='商品设置')d.locations=new Map(s.locations)
 if(e.kind==='挂单')d.tickets=new Map(s.tickets)
 if(e.kind==='损耗')d.losses=new Map(s.losses)
 return apply(d,e)
}
return {space,fresh,apply,stage,load,must,integer,place,location,service,scope,low,active,expect,diff,status,pending,totals,unresolved,liveRow,links,round}
})()
if(typeof module!=='undefined')module.exports=Ledger
