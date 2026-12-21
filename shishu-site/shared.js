'use strict';
const Store=(()=>{
 const key='shishu-workbench-demo-v1',now=()=>new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'});
 const prices=[[69,31],[899,485],[138,88],[65,31.5],[329,165],[569,320],[159,79.5],[29.9,15]];
 const model=Stock.products.map((p,i)=>({...p,retail:prices[i][0],cost:prices[i][1],category:({'袜子':'配件','羽毛球':'其他'})[p.category]||p.category}));
 function bind(s){
   s.catalog??=structuredClone(model);
   Stock.products.splice(0,Stock.products.length,...s.catalog);
   /* 品类按实际存入生成：目录里有什么店内末级品类就生成什么，不预设固定类 */
   Stock.categories.splice(0,Stock.categories.length,...new Set(s.catalog.map(p=>p.category).filter(Boolean)));
 }
 function load(){
  const s=JSON.parse(localStorage.getItem(key)||'null')||Stock.initial();
  Stock.withInventoryExample(s);bind(s);
  s.originalLedger??=s.ledgerHistory?.find(b=>b.catalog)?structuredClone({name:s.ledgerHistory.find(b=>b.catalog).name,time:s.ledgerHistory.find(b=>b.catalog).time,catalog:s.ledgerHistory.find(b=>b.catalog).catalog,values:s.ledgerHistory.find(b=>b.catalog).values}):undefined;
  s.scanRows??=[];s.rounds??=[];for(const rd of s.rounds)for(const o of rd.items||[]){const e=o.r[3],a=o.r[4];o.r[0]=e==null?'未匹配':a===null?'漏扫':a>e?'盘盈':a<e?'盘亏':'相符';o.r[8]=(o.r[8]&&o.r[8]!=='未标记'&&o.r[8]!=='待核')?'特别标注':'';o.done=''}if(!s.rounds.length)start(s);const r=s.rounds.at(-1);if(r.end&&!r.voided&&!r.archived){r.end='';r.events??=[];r.events.push({time:now(),text:'已自动解除锁定，可继续扫码'})}if(!r.frozenPrices)r.frozenPrices=Object.fromEntries(s.catalog.map(p=>[p.code,{retail:p.retail,cost:p.cost}]));return s
 }
 function start(s){
  s.rounds.push({id:s.rounds.length+1,source:s.ledger?.name,start:now(),items:[],end:'',scans:0,frozenPrices:Object.fromEntries((s.catalog||[]).map(p=>[p.code,{retail:p.retail,cost:p.cost}])),events:[{time:now(),text:'冻结实际库存 · '+(s.ledger?.name||'模拟数据')}],offset:s.logs.length});
 }
 function restart(s,ledger){
  const priorActual=s.ledger?s.counts:null, priorUnassigned=s.ledger?s.unassigned:null;
  const r=s.rounds.at(-1);if(!r.end){r.end=now();r.endedAt=r.endedAt||r.end;r.archived=true;r.events.push({time:now(),text:'重新导入，保留原轮次快照'})}
  if(ledger){s.catalog=structuredClone(ledger.catalog);s.ledger={name:ledger.name,time:ledger.time,values:ledger.values};s.originalLedger=structuredClone({name:ledger.name,time:ledger.time,catalog:ledger.catalog,values:ledger.values});s.ledgerHistory=[ledger,...(s.ledgerHistory||[])];bind(s)}
  s.scanRows=[];s.counts={};s.unassigned={};
  if(ledger)for(const p of s.catalog){
    if(priorActual&&Object.hasOwn(priorActual,p.id))s.counts[p.id]=structuredClone(priorActual[p.id]);
    else if(p.actual!=null){
      const locs=p.locations?.length?p.locations:['racket'];
      s.counts[p.id]=Object.fromEntries(locs.map((z,i)=>[z,i?0:p.actual]));
    }
    if(priorUnassigned&&Object.hasOwn(priorUnassigned,p.id))s.unassigned[p.id]=priorUnassigned[p.id];
  }
  else if(priorActual){s.counts=priorActual;s.unassigned=priorUnassigned??{}}
  s.pending=[];s.holdOffset=s.holds.length;s.previousHolds=[...(s.previousHolds||[]),...s.holds];s.holds=[];s.productNotes={};s.productCategories={};if(ledger){s.deletedCategories=[];s.customCategories=[];s.categoryRenames={}}start(s);sync(s)
 }
 function sync(s){
  const r=s.rounds.at(-1);if(r.archived||r.voided)return r;
  const old=new Map(r.items.map(o=>[o.code,o]));
  const list=s.catalog.map(p=>{
   const t=Stock.totals(s,p),a=s.ledger?Stock.roundCount(s,p.id):t.amount,e=p.expected;
   /* 差异类型只按账面 vs 实盘，和 Excel 一致：没账面=未匹配，没扫到=漏扫，多=盘盈，少=盘亏 */
   const kind=e==null?'未匹配':a===null?'漏扫':a>e?'盘盈':a<e?'盘亏':'相符';
   const hint=({相符:'数量一致',盘亏:'扫到但少于账面，回架核对',盘盈:'实物多于账面，查是否漏录入',漏扫:'一次没扫到，需补扫',未匹配:'账面无此码，核对商品信息'})[kind];
   const frozen=r.frozenPrices?.[p.code];return {code:p.code,id:p.id,source:p.source,r:[kind,p.name,s.productCategories?.[p.id]||p.category,e,a,frozen?frozen.retail:p.retail,frozen?frozen.cost:p.cost,hint],memberPrice:p.memberPrice??null}
  });
  for(const u of s.pending)list.push({code:u.code,note:u.note||'',r:['未匹配',u.name||'待识别商品',u.category||'—',null,u.qty,null,null,'账面无此码，核对商品信息']});
  r.items=list.map((o,i)=>{
   const prev=old.get(o.code),same=prev&&prev.r[4]===o.r[4]&&prev.r[0]===o.r[0];
   o.r.push(prev?.r[8]==='特别标注'?'特别标注':'',o.note!==undefined?o.note:(prev?.r[9]||s.productNotes?.[o.id]||''));
   return {...o,i,done:''}
  });
  const delta=s.logs.slice(0,s.logs.length-r.offset).reverse();
  for(const e of delta){
   if(['scan','append','recount','unmatched'].includes(e.mode))r.scans++;
   const action=({scan:'扫码',append:'追加',recount:'重录',edit:'修改',unmatched:'未匹配',undo:'撤销',transfer:'移动',note:'备注',allocate:'分配',rename:'改品名'})[e.mode]||e.mode;
   r.events.push({time:now(),text:action+' '+(e.code||e.id||'')+' '+(e.qty??e.after??'')})
  }
  r.offset=s.logs.length;return r
 }
 function write(s){
  const v=JSON.parse(localStorage.getItem(key)||'null');
  if((v?.revision||0)!==(s.revision||0)){location.reload();return false}
  s.revision=(s.revision||0)+1;
  try{localStorage.setItem(key,JSON.stringify(s));return true}catch{--s.revision;alert('浏览器存储已满，本次没有保存。');return false}
 }
 addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 addEventListener('storage',e=>{if(e.key===key&&document.visibilityState==='visible'&&document.body.dataset.reconcileOpen!=='1')location.reload()});
 const cash=n=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 function clearAll(){localStorage.removeItem(key);try{localStorage.removeItem('shishu.inventory.sideWidth');sessionStorage.removeItem('shishu.inventory.view.v1')}catch{}}
 return {key,load,sync,write,restart,clearAll,cash,model}
})();
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'){
 const actual=JSON.parse(localStorage.getItem(Store.key)||'null');
 const current=document.querySelector('#desktop')?work:stock;
 if(actual&&current.revision!==actual.revision&&document.body.dataset.reconcileOpen!=='1')location.reload()
 }
});
