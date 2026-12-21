'use strict';

const Stock = (() => {
  const zones = {
    racket:{label:'球拍墙', x:17, y:32},
    checkout:{label:'收银台', x:27, y:61},
    shoes:{label:'鞋墙', x:36.5, y:15},
    bags:{label:'球包架', x:56, y:19},
    apparel:{label:'服装墙', x:69, y:16},
  };
  const products = [
    {id:'SOC-031', code:'06901234567901', name:'中筒防滑运动短袜三双装加厚毛圈训练款', category:'服装', expected:20, locations:['apparel']},
    {id:'RKT-4U-0824', code:'06901234567891', name:'全碳素轻量训练羽毛球拍进阶双拍礼盒午夜蓝款四号握柄', category:'球拍', expected:100, locations:['racket','bags']},
    {id:'SHU-012', code:'06901234567903', name:'比赛羽毛球 12 只筒装耐打鸭毛训练款', category:'配件', expected:10, locations:['racket']},
    {id:'STR-068-017', code:'06901234567892', name:'比赛级高弹耐打羽毛球线 0.68 毫米曜石灰组合装', category:'羽毛球线', expected:6, locations:['racket']},
    {id:'BAG-018-004', code:'06901234567893', name:'轻量分仓双肩羽毛球拍运动背包城市通勤款', category:'配件', expected:11, locations:['bags']},
    {id:'SHO-042-037', code:'06901234567894', name:'防滑缓震室内羽毛球训练鞋深灰款 42 码', category:'鞋', expected:8, locations:['shoes']},
    {id:'TSH-XL-011', code:'06901234567895', name:'比赛轻量排汗短袖训练上衣午夜蓝加大尺码', category:'服装', expected:9, locations:['apparel']},
    {id:'GRP-003-008', code:'06901234567896', name:'吸汗防滑羽毛球拍手胶三只装', category:'配件', expected:16, locations:['racket']},
  ];
  const categories=['服务项','服装','配件','球拍','鞋','羽毛球线'];
  const getItem = id => products.find(p => p.id === id);
  const locations = (state,item) => [...new Set([...item.locations,...Object.keys(state.counts[item.id]??{})])];
  const unassigned = (state,id) => state.unassigned?.[id]??0;
  function initial(){
    return withInventoryExample({schema:1, counts:{'STR-068-017':{racket:6},'SHO-042-037':{shoes:10},'RKT-4U-0824':{racket:12},'GRP-003-008':{racket:15}}, logs:[], pending:[{code:'06901234567999',qty:2}],unassigned:{},holds:[]});
  }
  function withInventoryExample(state){
    if(state.inventoryExample)return state;
    const time=new Date().toISOString();
    state.counts['SHU-012']={racket:7};
    state.unassigned??={};
    state.unassigned['SOC-031']=15;
    state.productNotes={...state.productNotes,'SOC-031':'待摆上货架','SHU-012':'球拍墙下层'};
    state.logs.push({id:'SHU-012',zone:'racket',before:null,after:7,mode:'scan',time},{id:'SOC-031',zone:null,before:null,after:15,mode:'scan',time});
    state.inventoryExample=true;
    return state;
  }
  function count(state, id, zone){ return state.counts[id]?.[zone] ?? null; }
  function quantity(value){
    if(!/^\d+$/.test(String(value).trim())) return null;
    const n=Number(value);
    return Number.isSafeInteger(n) && n>=0 && n<=99999 ? n : null;
  }
  function commit(state, {id, zone, value, mode}){
    const item=getItem(id);
    const n=quantity(value);
    if(!item||!locations(state,item).includes(zone)||n===null||!['scan','append','recount','edit'].includes(mode)) return null;
    const before=count(state,id,zone);
    if((mode==='scan' && before!==null) || (['append','recount'].includes(mode) && before===null)) return null;
    const after=mode==='append' ? before+n : n;
    if(after>99999) return null;
    state.counts[id]={...state.counts[id],[zone]:after};
    const row={id,zone,before,after,mode,time:new Date().toISOString()};
    state.logs.unshift(row);
    return row;
  }
  function recordUnassigned(state,id,value,mode){
    const n=quantity(value),before=unassigned(state,id);
    if(!getItem(id)||n===null||(!n&&mode!=='edit')||!['scan','append','recount','edit'].includes(mode)||(mode==='scan')!==(before===0))return null;
    const after=mode==='append'?before+n:n;
    if(after>99999)return null;
    state.unassigned??={};state.unassigned[id]=after;
    const row={id,zone:null,before:before||null,after,mode,time:new Date().toISOString()};
    state.logs.unshift(row);return row;
  }
  function roundCount(state,id){
    return state.rounds?.at(-1)?.scanCounts?.[id]??null;
  }
  function recordRoundScan(state,id,value){
    const round=state.rounds?.at(-1),n=quantity(value);
    if(!round||round.archived||round.voided||!getItem(id)||!n)return null;
    round.scanCounts??={};
    const before=roundCount(state,id),after=(before??0)+n;
    if(after>99999)return null;
    round.scanCounts[id]=after;
    const row={id,zone:null,before,after,qty:n,mode:before===null?'scan':'append',roundScan:true,time:new Date().toISOString()};
    state.logs.unshift(row);
    return row;
  }
  function allocate(state,id,target,value,source=null){
    const n=quantity(value),available=source?count(state,id,source):unassigned(state,id);
    const before=target===null?unassigned(state,id):count(state,id,target);
    const valid=zone=>zone===null||(Object.hasOwn(zones,zone)&&zone!=='checkout');
    if(!getItem(id)||!valid(source)||!valid(target)||target===source||!n||!available||n>available||(before??0)+n>99999)return null;
    const after=(before??0)+n;
    const counts={...state.counts[id]};
    state.unassigned??={};
    if(target)counts[target]=after;
    else state.unassigned[id]=after;
    if(source)counts[source]=available-n;
    else state.unassigned[id]=available-n;
    state.counts[id]=counts;
    const row={id,zone:target,source,sourceBefore:available,before,after,amount:n,mode:source?'transfer':'allocate',time:new Date().toISOString()};
    state.logs.unshift(row);return row;
  }
  function transferBatch(state,moves){
    if(!moves.length||new Set(moves.map(m=>m.id)).size!==moves.length)return null;
    // allocate replaces the per-item count object. Stage a whole batch before publishing it.
    const next={counts:{...state.counts},unassigned:{...state.unassigned},logs:[]};
    for(const {id,source,target,qty} of moves){
      if(!allocate(next,id,target,qty,source))return null;
    }
    state.counts=next.counts;
    state.unassigned=next.unassigned;
    state.logs.unshift(...next.logs);
    return next.logs;
  }
  function undoEntries(state,rows){
    if(!rows?.length||rows.some((row,i)=>row!==state.logs[i]))return false;
    const restore=(id,zone,qty)=>{
      if(zone===null)state.unassigned[id]=qty??0;
      else if(qty===null)delete state.counts[id][zone];
      else state.counts[id][zone]=qty;
    };
    const time=new Date().toISOString();
    for(const row of rows){
      if(row.roundScan){
        const counts=state.rounds.at(-1).scanCounts;
        if(row.before===null)delete counts[row.id];else counts[row.id]=row.before;
      }else restore(row.id,row.zone,row.before);
      if(row.amount)restore(row.id,row.source,row.sourceBefore);
      const log={id:row.id,mode:'undo',original:row.mode,time,zone:row.zone,before:row.after,after:row.before};
      if(row.amount)Object.assign(log,{zone:row.source,source:row.zone,amount:row.amount});
      state.logs.unshift(log);
    }
    return true;
  }
  function orderEffects(state,id,zone){
    return (state.holds??[]).filter(h=>h.id===id&&(!zone||h.zone===zone)&&['applied','billed'].includes(h.status)).reduce((sum,h)=>sum+h.qty,0);
  }
  function currentExpected(state,item){ return item.expected; }
  function expectedAt(state,item,zone){
    const baseline=!state.ledger&&item.id==='RKT-4U-0824'&&zone==='racket'?12:item.locations.length===1&&item.locations[0]===zone?item.expected:null;
    if(baseline===null)return null;
    const adjusted=baseline;
    return adjusted>=0?adjusted:null;
  }
  function addHold(state,id,value,note){
    const qty=quantity(value);
    if(!getItem(id)||!qty)return null;
    state.holds??=[];
    const h={ref:`H-${(state.holds.length+1).toString().padStart(3,'0')}`,id,qty,note:String(note??'').trim().slice(0,80),status:'pending',time:new Date().toISOString()};
    state.holds.unshift(h);
    state.logs.unshift({id,zone:null,before:null,after:null,mode:'hold-create',ref:h.ref,qty,time:h.time});
    return h;
  }
  function applyHold(state,ref,zone,alreadyCounted,verified){
    const h=state.holds?.find(h=>h.ref===ref),p=h&&getItem(h.id);
    if(!verified||!p||h.status!=='pending')return false;
    if(p.expected!=null&&h.qty>p.expected)return false;
    const bucket=(!zone||zone==='pending')?null:zone;
    if(bucket&&!Object.hasOwn(zones,bucket))return false;
    /* 口径：已经扫过了就扣掉不重复算；还没扫就补进本轮。账面模式动本轮扫码数，模拟模式动货位/未放置数，实际库存与差异同步。 */
    let before,after;
    if(state.ledger){
      const round=state.rounds?.at(-1);if(!round)return false;
      round.scanCounts??={};
      before=roundCount(state,h.id);
      if(alreadyCounted&&(before===null||before<h.qty))return false;
      after=alreadyCounted?before-h.qty:(before??0)+h.qty;
      if(after>99999)return false;
      if(after)round.scanCounts[h.id]=after;else delete round.scanCounts[h.id];
    }else if(bucket){
      before=count(state,h.id,bucket);
      if(alreadyCounted&&(before===null||before<h.qty))return false;
      after=alreadyCounted?before-h.qty:(before??0)+h.qty;
      if(after>99999)return false;
      state.counts[h.id]={...state.counts[h.id],[bucket]:after};
    }else{
      before=unassigned(state,h.id)||null;
      if(alreadyCounted&&(before===null||before<h.qty))return false;
      after=alreadyCounted?before-h.qty:(before??0)+h.qty;
      if(after>99999)return false;
      state.unassigned??={};state.unassigned[h.id]=after;
    }
    h.status='applied';h.zone=bucket;h.alreadyCounted=alreadyCounted;
    state.logs.unshift({id:h.id,zone:bucket,before,after,mode:'hold-apply',ref,qty:h.qty,time:new Date().toISOString()});
    return true;
  }
  function closeHold(state,ref,mode){
    const h=state.holds?.find(h=>h.ref===ref);
    if(!h||(mode!=='billed'&&mode!=='cancelled')||h.status!==(mode==='billed'?'applied':'pending'))return false;
    h.status=mode;
    state.logs.unshift({id:h.id,zone:h.zone??null,before:null,after:null,mode:`hold-${mode}`,ref,qty:h.qty,time:new Date().toISOString()});
    return true;
  }
  function totals(state,item){
    const values=locations(state,item).map(zone=>count(state,item.id,zone));
    const known=values.filter(n=>n!==null);
    const pending=unassigned(state,item.id),amount=known.reduce((sum,n)=>sum+n,0)+pending;
    const coverage=!known.length&&!pending?'unseen':pending||known.length<values.length?'partial':'complete';
    return {coverage, amount:coverage==='unseen'?null:amount, diff:item.expected!=null&&coverage==='complete'&&!(state.holds??[]).some(h=>h.id===item.id&&h.status==='pending')?amount-currentExpected(state,item):null};
  }
  function coverage(state,zone){
    const items=products.filter(item=>locations(state,item).includes(zone));
    const n=items.filter(item=>count(state,item.id,zone)!==null).length;
    return n===0?'未盘':n<items.length?'部分已盘':'已盘';
  }
  function match(barcode){return products.find(item=>item.code===String(barcode).trim());}
  function deferCode(state,barcode,value){
    const code=String(barcode).trim().slice(0,40);
    if(!code||match(code)||state.pending.some(p=>p.code===code)) return false;
    const qty=quantity(value);if(!qty)return false;
    state.pending.unshift({code,qty,time:new Date().toISOString()});
    return true;
  }
  return {zones,products,categories,initial,withInventoryExample,count,quantity,commit,totals,coverage,match,deferCode,locations,unassigned,recordUnassigned,roundCount,recordRoundScan,allocate,transferBatch,undoEntries,expectedAt,currentExpected,addHold,applyHold,closeHold};
})();

if(typeof module!=='undefined') module.exports=Stock;
