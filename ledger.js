'use strict';

let ledgerCat='';let ledgerView='stock';/* 默认先看导入的实际库存，不一上来对比 */
let ledgerMode='round';
let ledgerQuery='';
let ledgerFilter='';
let ledgerReview=null;
let ledgerNotice='';
let importSequence=0;
let firstImport=1,secondImport=0;

function ledgerBatches(){
  const values=Object.fromEntries(products.map(p=>[p.id,p.expected]));
  const samples=[
    {name:'开盘基准 · 模拟',values},
    {name:'上次导入 · 模拟',values:{...values,'SHU-012':12,'STR-068-017':5}}
  ];
  return [...(stock.ledgerHistory??(stock.ledger?[stock.ledger]:[])),...samples];
}

function batchName(batch){
  return batch.time?`${date.format(new Date(batch.time))} · ${batch.name}`:batch.name;
}

function changeLedgerView(id,value){
  if(id==='ledger-filter')ledgerFilter=value;
  if(id==='ledger-first')firstImport=Number(value);
  if(id==='ledger-second')secondImport=Number(value);
  renderLedger();
  focus(id);
}

function ledgerFilterRow(){
  const round=ledgerMode==='round';
  const choices=round?['有差异','未盘','差异待定','一致']:['有变化','未提供','一致'];
  return `<select id="ledger-filter" aria-label="比对状态">${opt('',ledgerFilter,'全部状态')}${choices.map(c=>opt(c,ledgerFilter)).join('')}</select>`;
}

function ledgerTable(headers,rows){
  return `<div class="table-wrap stock-table ledger-table"><table><thead><tr><th>品名</th><th>款号 / 条码</th>
    ${headers.map(h=>`<th class="num">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(({p,cells})=>`<tr data-ledger-sku="${p.id}">
      <td>${btn(p.name,'ledger-product',p.id,'product-link')}<small class="meta digits">${safe(p.code)}</small></td>
      <td class="code">${p.id}<figure class="table-barcode">${barcodeFigure(p.code)}</figure></td>
      ${cells.map((cell,i)=>`<td class="num" data-label="${headers[i]}">${cell}</td>`).join('')}</tr>`).join('')||
    `<tr><td colspan="${headers.length+2}" class="empty">当前筛选下没有商品</td></tr>`}</tbody></table></div>`;
}

function batchSelector(id,value,batches){
  return `<select id="ledger-${id}" aria-label="${id==='first'?'对比起点':'对比终点'}">
    ${batches.map((batch,i)=>opt(i,value,batchName(batch))).join('')}</select>`;
}

function ledgerComparison(matches,batches){
  const round=ledgerMode==='round';
  if(round)return roundComparison(matches);
  const controls=`<div class="filters ledger-controls">
    ${btn('返回导入记录','ledger-view','history')}
    <label>从 ${batchSelector('first',firstImport,batches)}</label>
    <label>到 ${batchSelector('second',secondImport,batches)}</label>
    ${ledgerFilterRow()}</div>`;
  if(!round&&firstImport===secondImport)return controls+'<p class="muted">请选择两个不同批次。</p>';
  const rows=matches.map(p=>{
    const before=batches[firstImport].values[p.id]??null;
    const after=batches[secondImport].values[p.id]??null;
    const diff=before===null||after===null?null:after-before;
    const status=diff===null?'未提供':diff===0?'一致':'有变化';
    return {p,status,diff,cells:[num(before),num(after),diff===null?'—':signed(diff),status]};
  }).filter(r=>!ledgerFilter||ledgerFilter===r.status);
  rows.sort((a,b)=>Math.abs(b.diff??0)-Math.abs(a.diff??0));
  const headers=['原数量','新数量','变化','状态'];
  return controls+ledgerTable(headers,rows);
}


function ledgerImportedStock(matches){
  /* 导入的实际库存按软件格式直接展现：不带总库存、不带差异，对比在后面标签 */
  const rows=matches.map(p=>{
    const t=totals(stock,p),f=stock.rounds.at(-1).frozenPrices?.[p.code];
    const retail=f?f.retail:p.retail,cost=f?f.cost:p.cost,actual=t.amount;
    return {p,actual,retail,cost};
  });
  const qty=rows.reduce((n,r)=>n+(r.actual??0),0);
  const amount=rows.reduce((n,r)=>n+(r.actual??0)*(r.retail||0),0);
  const source=stock.ledger?.name?('导入文件：'+safe(stock.ledger.name)):'模拟数据（导入 Excel 后这里显示导入的实际库存）';
  return `<p class="muted">${source}　共 ${rows.length} 款　实际库存 ${qty} 件　零售金额 ${Store.cash(amount)}</p>
  <div class="table-wrap stock-table ledger-table"><table><thead><tr>
    <th>品名</th><th>条码</th><th>款号</th><th>品类</th><th class="num">实际库存</th><th class="num">零售价</th><th class="num">进货价</th><th class="num">零售金额</th>
  </tr></thead><tbody>${rows.map(({p,actual,retail,cost})=>`<tr data-ledger-sku="${p.id}">
    <td class="product-name-cell">${btn(p.name,'ledger-product',p.id,'product-link')}</td>
    <td class="barcode-cell"><figure class="table-barcode">${barcodeFigure(p.code)}</figure></td>
    <td class="code">${safe(p.id)}</td><td>${safe(productCategory(p))}</td>
    <td class="num">${actual===null?'未盘':num(actual)}</td>
    <td class="num">${Store.cash(retail)}</td><td class="num">${Store.cash(cost)}</td>
    <td class="num">${actual===null?'—':Store.cash(actual*(retail||0))}</td></tr>`).join('')||
    '<tr><td colspan="8" class="empty">当前筛选下没有商品</td></tr>'}</tbody></table></div>`;
}

function renderLedger(){
  const batches=ledgerBatches();
  const latest=batches[0];
  const heading=`<div class="screen-head"><h1 id="ledger-title" tabindex="-1">实际库存</h1>
    <p class="page-purpose">这页干嘛：导入 Excel 后先按软件格式看实际库存；要和总库存比对，点后面的比对标签。差异审核去差异对账。</p>
    <span class="muted">${stock.ledger?"本机导入":"模拟盘点"}</span>
    <label class="file-label primary-import">导入 Excel 表格<input id="ledger-file" type="file" accept=".xlsx,.csv,.tsv,text/csv,text/tab-separated-values"></label>
    <button id="link-import" class="quiet small-btn">粘贴链接</button>
    <button data-export>导出表格</button>${btn('生成总结','ledger-summary')}</div>`;
  const tabs=`<div class="ledger-tabs">
    ${[['stock','实际库存'],['compare','总库存 / 实际库存比对'],['detail','明细'],['history','导入记录']].map(([id,label])=>
      `<button data-action="ledger-view" data-id="${id}" aria-pressed="${id===ledgerView}">${label}</button>`).join('')}
    <select id="ledger-cat" aria-label="品类">${opt('',ledgerCat,'全部品类')}${stockCategories().map(v=>opt(v,ledgerCat)).join('')}</select>${ledgerQuery&&ledgerView!=='history'?btn(`搜索 ${ledgerQuery} · 清除`,'ledger-clear','','quiet'):''}</div>`;
  const q=ledgerQuery.toLowerCase();
  const matches=products.filter(p=>!ledgerCat||productCategory(p)===ledgerCat).filter(p=>[p.name,p.code,p.id,productCategory(p)].some(v=>v.toLowerCase().includes(q)));
  let body='';
  if(ledgerView==='stock')body=ledgerImportedStock(matches);
  if(ledgerView==='compare')body=ledgerComparison(matches,batches);
  if(ledgerView==='detail'){
    const rows=matches.map(p=>{const f=stock.rounds.at(-1).frozenPrices?.[p.code],retail=f?f.retail:p.retail,cost=f?f.cost:p.cost;return {p,cells:[safe(productCategory(p)),num(p.expected),number(totals(stock,p).amount),totals(stock,p).diff==null?"待定":signed(totals(stock,p).diff),Store.cash(retail),Store.cash(cost),p.expected==null?"—":Store.cash(retail*p.expected)]}});
    body=ledgerTable(['品类','总库存','实际库存','差异','零售价','进货价','总库存金额'],rows);
  }
  if(ledgerView==='history'&&ledgerMode==='batches')body=ledgerComparison(products,batches);
  if(ledgerView==='history'&&ledgerMode!=='batches'){
    body=`<ul class="log">${batches.map((batch,i)=>`<li><div><strong>${safe(batchName(batch))}</strong>
      <small class="meta">${Object.keys(batch.values).length} 款</small></div>
      ${i>0&&batch.catalog?'<button data-restore="'+i+'">载入此版本</button>':''}${i<batches.length-1?btn('与上次比对','ledger-history',String(i)):''}</li>`).join('')}</ul>`;
  }
  let preview='';
  if(ledgerReview){
    const a=ledgerReview.catalog;
    const skipped=(ledgerReview.errors||[]).length;
    const actQty=a.reduce((n,p)=>n+(p.actual??p.expected),0),actRetail=a.reduce((n,p)=>n+(p.actual??p.expected)*p.retail,0),actCost=a.reduce((n,p)=>n+(p.actual??p.expected)*(p.cost||0),0),bookQty=a.reduce((n,p)=>n+p.expected,0);
    preview='<section class="ledger-review"><h2>导入预览 · '+safe(ledgerReview.name)+'</h2><p>'+a.length+' 款　实际库存 '+actQty+' 件　按实际库存算零售金额 '+Store.cash(actRetail)+'　按实际库存算进货金额 '+Store.cash(actCost)+'　（总库存 '+bookQty+' 件，金额不在这里混算）　导入数量直接记实际库存，差异页对比总库存（已有商品总库存不变，新商品总库存暂按导入数）。'+(skipped?'异常 '+skipped+' 行跳过，其余照常导入。':'')+'</p>'+
    (skipped?'<details class="import-errors"><summary>异常 '+skipped+' 行，已跳过（点开看明细）</summary>'+ledgerReview.errors.map(e=>'<p>跳过 · '+safe(e)+'</p>').join('')+'</details>':'')+
    '<div class="actions">'+(a.length?btn(skipped?'跳过异常行，确认导入其余':'确认导入','ledger-confirm','','primary'):'')+btn('取消','ledger-cancel')+'</div>'+
    '<div class="table-wrap"><table><thead><tr><th>品名 / 条码</th><th>品类</th><th>总库存</th><th>实际库存</th><th>零售价</th><th>进货价</th></tr></thead><tbody>'+a.map(p=>'<tr><td>'+safe(p.name)+'<figure class="table-barcode">'+barcodeFigure(p.code)+'</figure></td><td>'+safe(p.category)+'</td><td>'+p.expected+'</td><td>'+(p.actual??p.expected)+'</td><td>'+Store.cash(p.retail)+'</td><td>'+Store.cash(p.cost)+'</td></tr>').join('')+'</tbody></table></div></section>';
  }
  $('ledger').innerHTML=heading+
    (ledgerNotice?`<p role="status" class="callout">${safe(ledgerNotice)}</p>`:'')+
    (preview||tabs+body);
}

function cancelLedgerAction(){
  if(ledgerReview||ledgerNotice){ledgerReview=null;ledgerNotice='';importSequence++;}
  else if(ledgerQuery)ledgerQuery='';
  else if(ledgerFilter)ledgerFilter='';
  else return false;
  renderLedger();
  return true;
}

function ledgerAction(action,id){
  if(action==='ledger-cancel'){cancelLedgerAction();return;}
  if(action==='ledger-confirm'&&ledgerReview){
    const latest={...ledgerReview,time:new Date().toISOString()};
    if(!latest.catalog.length)return;/* 异常行已在预览跳过，其余导入 */
    const next=structuredClone(stock);Store.restart(next,latest);
    if(!Store.write(next)){location.reload();return}
    location.replace('./#ledger');location.reload();return;
  }
  if(reviewAction(action,id))return;
  if(action==='ledger-view'){ledgerView=id;ledgerMode='round';ledgerFilter='';}
  if(action==='ledger-clear')ledgerQuery='';
  if(action==='ledger-mode'){ledgerMode=id;ledgerFilter='';}
  if(action==='ledger-history'){
    firstImport=Number(id)+1;secondImport=Number(id);
    ledgerMode='batches';ledgerView='history';ledgerFilter='';ledgerQuery='';
  }
  renderLedger();
}

function setupLedger(){
  refreshArchiveLabel();
  const ledger=$('ledger');
  ledger.addEventListener('dragover',e=>{
    if(!e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();
    ledger.classList.add('receiving');
  });
  ledger.addEventListener('dragleave',e=>{
    if(!ledger.contains(e.relatedTarget))ledger.classList.remove('receiving');
  });
  ledger.addEventListener('drop',e=>{
    e.preventDefault();ledger.classList.remove('receiving');
    if(e.dataTransfer.files.length===1)loadLedger(e.dataTransfer.files[0]);
    else flash('一次请放入一个文件',true);
  });
}

async function loadLedger(file){
  if(!file)return;
  const request=++importSequence;
  ledgerReview=null;ledgerNotice='正在读取…';
  if(!/\.(xlsx|csv|tsv)$/i.test(file.name)){ledgerNotice='请选择 Excel 工作簿（.xlsx）或文本表格。';renderLedger();return;}
  if(file.size>10_000_000){ledgerNotice='文件超过本地样板的 10 MB 上限。';renderLedger();return;}
  renderLedger();
  try{
    const matrix=await readInventorySheet(file);
    if(request!==importSequence)return;
    const {header,codeCol,qtyCol}=inventoryHeader(matrix);
    ledgerReview=parseImport(matrix,header,codeCol,qtyCol,file.name);
    ledgerNotice='';
  }catch(error){if(request!==importSequence)return;ledgerNotice=error.message;}
  if(page==='ledger')renderLedger();
}
