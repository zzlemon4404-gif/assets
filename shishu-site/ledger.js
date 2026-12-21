'use strict';

let ledgerCat='';let ledgerView='stock';/* 默认先看导入的账面库存，不一上来对比 */
let ledgerMode='round';
let ledgerQuery='';
let ledgerFilter='';
let ledgerReview=null;
let ledgerNotice='';
let importSequence=0;
let firstImport=1,secondImport=0;
let ledgerPermission='view';/* 账面库存权限：view=仅查看，edit=可更改 */
let ledgerOriginalCat='';
const ledgerEditable=()=>ledgerPermission==='edit';
function requireLedgerEdit(){
  if(ledgerEditable())return true;
  flash('当前是仅查看，切到「可更改」后再改。',true);
  return false;
}
function ledgerCategoryOptions(list,getCategory,includeAll=true){
  const present=[...new Set(list.map(getCategory).filter(Boolean))];
  const ordered=[...(includeAll?stockCategories():categories),...present];
  return [...new Set(ordered.filter(c=>includeAll||present.includes(c)))];
}
function ledgerCategoryButtons(list,current,action,getCategory=p=>productCategory(p)||'__none__',includeAll=true){
  const options=ledgerCategoryOptions(list,getCategory,includeAll);
  const buttons=['',...options].map(c=>{
    const count=c?list.filter(p=>getCategory(p)===c).length:list.length;
    const label=c==='__none__'?'未分类':c||'全部品类';
    return `<button type="button" data-action="${action}" data-id="${safe(c)}" aria-pressed="${current===c}">${safe(label)}<em>${count}</em></button>`;
  }).join('');
  const manage=action==='ledger-cat'
    ?(ledgerEditable()?btn('＋ 自定义品类','ledger-cat-add','','quiet')+btn('管理品类','ledger-cat-manage','','quiet'):'<span class="muted">仅查看：品类不可改</span>')
    :'';
  return `<div class="ledger-categories" aria-label="按品类筛选"><span class="cat-label">商品分类</span>${buttons}${manage}</div>`;
}
function ledgerOriginal(){
  if(stock.originalLedger?.catalog)return stock.originalLedger;
  const batch=(stock.ledgerHistory||[]).find(b=>b.catalog);
  if(batch)return {name:batch.name,time:batch.time,catalog:batch.catalog};
  return {name:'模拟原库存',time:'',catalog:Store.model.map(p=>({...p,actual:p.expected}))};
}
function showLedgerOriginal(){
  const original=ledgerOriginal();
  const all=original.catalog||[];
  const getCategory=p=>p.category||'__none__';
  const rows=all.filter(p=>!ledgerOriginalCat||getCategory(p)===ledgerOriginalCat);
  const qty=rows.reduce((n,p)=>n+(p.actual??p.expected??0),0);
  const amount=rows.reduce((n,p)=>n+(p.actual??p.expected??0)*(p.retail||0),0);
  openDialog(`<div class="dialog-head"><div><h1 id="detail-title" tabindex="-1">原库存记录</h1>
    <small class="muted">${safe(original.name||'导入原库存')}${original.time?' · '+safe(date.format(new Date(original.time))):''} · 刚导入未更改</small></div>${btn('关闭','close-detail')}</div>
    <div class="dialog-body original-record">
    <p class="muted">这里是刚导入时的原信息，只看不改；当前账面库存页显示更改后的信息。</p>
    ${ledgerCategoryButtons(all,ledgerOriginalCat,'ledger-original-cat',getCategory,false)}
    <p class="muted">共 ${rows.length} 款　账面库存 ${qty} 件　零售金额 ${Store.cash(amount)}</p>
    <div class="table-wrap stock-table ledger-table"><table><thead><tr>
      <th>品名</th><th>条码</th><th>款号</th><th>品类</th><th class="num">账面库存</th><th class="num">零售价</th><th class="num">门店会员价</th><th class="num">进货价</th><th class="num">零售金额</th>
    </tr></thead><tbody>${rows.map(p=>{const actual=p.actual??p.expected;return `<tr>
      <td class="product-name-cell"><strong>${safe(p.name)}</strong></td>
      <td class="barcode-cell"><figure class="table-barcode">${barcodeFigure(p.code)}</figure></td>
      <td class="code">${safe(p.style||p.id)}</td><td>${safe(p.category?categoryPathText(p.category):'未分类')}</td>
      <td class="num">${actual==null?'未盘':num(actual)}</td>
      <td class="num">${Store.cash(p.retail)}</td><td class="num">${Store.cash(p.memberPrice??null)}</td><td class="num">${Store.cash(p.cost)}</td>
      <td class="num">${actual==null?'—':Store.cash(actual*(p.retail||0))}</td></tr>`}).join('')||
      '<tr><td colspan="9" class="empty">当前品类下没有商品</td></tr>'}</tbody></table></div></div>`);
}
function ledgerCategoryError(value,except=''){
  if(!value)return '请输入品类名称。';
  if(value.length>16)return '品类名称最多 16 个字。';
  if(stockCategories().some(c=>c!==except&&c===value))return '这个品类已经有了。';
  return '';
}
function showLedgerCategoryManager(){
  if(!requireLedgerEdit())return;
  const custom=stock.customCategories??[];
  const present=[...new Set(products.map(p=>productCategory(p)).filter(Boolean))];
  const all=[...new Set([...stockCategories(),...present])];
  openDialog(`<div class="dialog-head"><h1 id="detail-title" tabindex="-1">管理品类</h1>${btn('关闭','close-detail')}</div>
    <div class="dialog-body ledger-category-manager">
    <p class="muted">所有品类都能改名和删除：改名后该品类商品一起改；按「删除品类及物品」并两次确认后，该品类和里面的物品全部消失，不能撤销。商品也可按品名关键词自动归类（球拍、羽毛球线、鞋、服装、袜子手胶等配件）。</p>
    <div class="custom-cat-add">${btn('按品名自动归类全部商品','ledger-cat-auto','','primary')}</div>
    <div class="custom-cat-add"><label>新品类<input id="ledger-new-cat" maxlength="16" placeholder="比如：训练用品"></label>${btn('添加品类','ledger-cat-add-submit','','primary')}</div>
    ${all.length?all.map(c=>{const n=products.filter(p=>productCategory(p)===c).length;const isCustom=custom.includes(c);return `<div class="custom-cat-row" data-cat="${safe(c)}">
      <input value="${safe(c)}" maxlength="16" aria-label="品类名称">${btn('改名','ledger-cat-rename',c)}
      <span class="muted">${n} 款物品</span>
      ${btn('删除品类及物品','ledger-cat-delete',c,'danger-outline')}</div>`}).join('')
      :'<p class="muted">没有品类了。</p>'}
    <p id="ledger-cat-error" class="warn" role="alert"></p></div>`);
  focus('ledger-new-cat');
}
function addLedgerCategory(){
  if(!requireLedgerEdit())return;
  const value=$('ledger-new-cat')?.value.trim()||'';
  const error=ledgerCategoryError(value);
  if(error){$('ledger-cat-error').textContent=error;return;}
  stock.deletedCategories=(stock.deletedCategories??[]).filter(c=>c!==value);
  if(stock.categoryRenames)delete stock.categoryRenames[value];
  if(!categories.includes(value))(stock.customCategories??=[]).push(value);
  ledgerCat=value;
  save();renderLedger();showLedgerCategoryManager();flash('品类已添加：'+value);
}
function renameLedgerCategory(oldName){
  if(!requireLedgerEdit())return;
  const row=[...document.querySelectorAll('.custom-cat-row')].find(el=>el.dataset.cat===oldName);
  const value=row?.querySelector('input')?.value.trim()||'';
  if(value===oldName){flash('品类名称没变');return;}
  const error=ledgerCategoryError(value,oldName);
  if(error){$('ledger-cat-error').textContent=error;return;}
  stock.deletedCategories=(stock.deletedCategories??[]).filter(c=>c!==value);
  const renames=stock.categoryRenames??={};
  const base=Object.keys(renames).find(k=>renames[k]===oldName)||(categories.includes(oldName)?oldName:null);
  if(base){if(value===base)delete renames[base];else renames[base]=value;}
  stock.customCategories=(stock.customCategories??[]).map(c=>c===oldName?value:c);
  for(const id of Object.keys(stock.productCategories??{}))if(stock.productCategories[id]===oldName)stock.productCategories[id]=value;
  for(const p of products)if(p.category===oldName)p.category=value;
  if(ledgerCat===oldName)ledgerCat=value;
  if(typeof categoryFilter!=='undefined'&&categoryFilter===oldName)categoryFilter=value;
  stock.logs.unshift({id:'',zone:null,mode:'category',from:oldName,to:value,time:new Date().toISOString()});
  save();renderLedger();showLedgerCategoryManager();flash('品类已改名：'+oldName+' → '+value);
}
function autoClassifyAllProducts(){
  if(!requireLedgerEdit())return;
  if(!window.confirm('按品名关键词重新归类全部 '+products.length+' 款商品？手动改过的品类也会被覆盖，认不出关键词的归到「'+categoryDisplayName('其他')+'」。'))return;
  let changed=0;
  for(const p of products){
    const cat=autoCategoryByName(p.name)||categoryDisplayName('其他');
    if(productCategory(p)!==cat)changed++;
    p.category=cat;(stock.productCategories??={})[p.id]=cat;
  }
  stock.logs.unshift({id:'',zone:null,mode:'category',from:'按品名自动归类',to:'共 '+products.length+' 款，改了 '+changed+' 款',time:new Date().toISOString()});
  save();renderLedger();showLedgerCategoryManager();flash('已按品名自动归类：共 '+products.length+' 款，改了 '+changed+' 款');
}
function deleteLedgerCategory(nameToDelete){
  if(!requireLedgerEdit())return;
  const victims=products.filter(p=>productCategory(p)===nameToDelete);
  if(!window.confirm('删除品类「'+nameToDelete+'」？里面 '+victims.length+' 款物品会全部消失。'))return;
  if(!window.confirm('再确认一次：真的删除「'+nameToDelete+'」和里面 '+victims.length+' 款物品吗？删了不能撤销。'))return;
  const ids=new Set(victims.map(p=>p.id)),codes=new Set(victims.map(p=>p.code));
  for(let i=products.length-1;i>=0;i--)if(ids.has(products[i].id))products.splice(i,1);
  if(stock.catalog)stock.catalog=stock.catalog.filter(p=>!ids.has(p.id));
  for(const id of ids){
    delete stock.counts?.[id];delete stock.unassigned?.[id];
    delete stock.productCategories?.[id];delete stock.productNotes?.[id];
    if(stock.ledger?.values)delete stock.ledger.values[id];
  }
  stock.holds=(stock.holds??[]).filter(h=>!ids.has(h.id));
  const frozen=stock.rounds?.at(-1)?.frozenPrices;
  if(frozen)for(const code of codes)delete frozen[code];
  stock.customCategories=(stock.customCategories??[]).filter(c=>c!==nameToDelete);
  const renames=stock.categoryRenames??={};
  const base=Object.keys(renames).find(k=>renames[k]===nameToDelete)||(categories.includes(nameToDelete)?nameToDelete:null);
  if(base)delete renames[base];
  stock.deletedCategories=[...new Set([...(stock.deletedCategories??[]),nameToDelete,...(base?[base]:[])])];
  if(ledgerCat===nameToDelete)ledgerCat='';
  if(typeof categoryFilter!=='undefined'&&categoryFilter===nameToDelete)categoryFilter='';
  stock.logs.unshift({id:'',zone:null,mode:'category',from:nameToDelete,to:'已删除品类及 '+victims.length+' 款物品',time:new Date().toISOString()});
  save();renderLedger();showLedgerCategoryManager();flash('品类「'+nameToDelete+'」和里面 '+victims.length+' 款物品已删除');
}
function setLedgerActual(p,target){
  const before=totals(stock,p).amount,current=before??0;
  let delta=target-current;
  if(!delta&&before!==null)return;
  stock.counts[p.id]??={};stock.unassigned??={};
  if(before===null&&target===0){
    stock.counts[p.id][p.locations?.[0]||'racket']=0;
  }else if(delta>0){
    const counted=locations(stock,p).filter(z=>count(stock,p.id,z)!==null);
    if(counted.length)stock.counts[p.id][counted[0]]+=delta;
    else if(unassigned(stock,p.id)>0)stock.unassigned[p.id]+=delta;
    else stock.counts[p.id][p.locations?.[0]||'racket']=target;
  }else{
    let remove=-delta;
    const fromUnassigned=Math.min(remove,unassigned(stock,p.id));
    if(fromUnassigned){stock.unassigned[p.id]-=fromUnassigned;remove-=fromUnassigned;}
    for(const z of locations(stock,p)){
      if(!remove)break;
      const n=count(stock,p.id,z);
      if(n===null)continue;
      const take=Math.min(remove,n);
      stock.counts[p.id][z]=n-take;remove-=take;
    }
  }
  stock.logs.unshift({id:p.id,zone:null,before,after:target,mode:'edit',time:new Date().toISOString()});
}
function showLedgerEditProduct(id){
  if(!requireLedgerEdit())return;
  const p=item(id);if(!p)return;
  const actual=totals(stock,p).amount;
  const currentCategory=productCategory(p)||'其他';
  const options=ledgerCategoryOptions(products).filter(c=>c!=='__none__');
  openDialog(`<div class="dialog-head"><h1 id="detail-title" tabindex="-1">改账面库存信息</h1>${btn('关闭','close-detail')}</div>
    <div class="dialog-body"><p class="muted">款号 ${safe(p.id)} · 条码 ${safe(p.code)}（款号和条码不改）</p>
    <form id="ledger-edit-form" class="ledger-edit-form">
      <label class="wide">品名<input name="name" maxlength="80" value="${safe(p.name)}" required></label>
      <label>品类<select name="category" required>${options.map(c=>opt(c,currentCategory)).join('')}</select></label>
      <label>实际库存（件）<input name="actual" inputmode="numeric" maxlength="5" value="${actual??''}" required></label>
      <label>零售价<input name="retail" inputmode="decimal" value="${p.retail??''}" required></label>
      <label>门店会员价（可不填）<input name="memberPrice" inputmode="decimal" value="${p.memberPrice??''}"></label>
      <label>进货价（可不填）<input name="cost" inputmode="decimal" value="${p.cost??''}"></label>
      <div class="actions wide"><button type="submit" class="primary">保存更改</button>${btn('取消','close-detail')}</div>
    </form>
    <p class="muted">价格改的是商品资料；本轮冻结价不变，差异金额仍按冻结价算。原库存记录里仍是刚导入的信息。</p>
    <p id="ledger-edit-error" class="warn" role="alert"></p></div>`);
  $('ledger-edit-form').addEventListener('submit',e=>{e.preventDefault();saveLedgerEditProduct(e.target,id);});
  focus('detail-title');
}
function saveLedgerEditProduct(form,id){
  if(!requireLedgerEdit())return;
  const p=item(id);if(!p)return;
  const fields=new FormData(form);
  const nameValue=String(fields.get('name')??'').trim();
  const category=String(fields.get('category')??'').trim();
  const actual=Stock.quantity(String(fields.get('actual')??''));
  const retail=Number(fields.get('retail'));
  const costRaw=String(fields.get('cost')??'').trim();
  const cost=costRaw===''?null:Number(costRaw);
  const memberRaw=String(fields.get('memberPrice')??'').trim();
  const memberPrice=memberRaw===''?null:Number(memberRaw);
  const error=message=>{$('ledger-edit-error').textContent=message;};
  if(!nameValue)return error('品名不能为空。');
  if(!stockCategories().includes(category)&&!ledgerCategoryOptions(products).includes(category))return error('请选择品类。');
  if(actual===null)return error('实际库存请输入 0 到 99999 的整数。');
  if(!Number.isFinite(retail)||retail<0)return error('请核对零售价。');
  if(cost!==null&&(!Number.isFinite(cost)||cost<0))return error('请核对进货价。');
  if(memberPrice!==null&&(!Number.isFinite(memberPrice)||memberPrice<0))return error('请核对门店会员价。');
  const before={name:p.name,category:productCategory(p),actual:totals(stock,p).amount,retail:p.retail,cost:p.cost};
  p.name=nameValue;p.scanName=nameValue;p.retail=retail;p.cost=cost;p.memberPrice=memberPrice;p.categoryPath=categoryLevels(category);
  (stock.productCategories??={})[p.id]=category;
  setLedgerActual(p,actual);
  stock.logs.unshift({id:p.id,zone:null,mode:'note',from:'账面库存改信息前：'+before.name+' · '+before.category+' · '+(before.actual??'未盘')+' 件 · 零售 '+before.retail,
    to:'改后：'+nameValue+' · '+category+' · '+actual+' 件 · 零售 '+retail,time:new Date().toISOString()});
  save();detail.close();renderLedger();flash('账面库存信息已保存');
}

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
    <tbody>${rows.map(({p,cells})=>`<tr data-ledger-sku="${p.id}" data-sku="${p.id}" data-category-drag title="拖到上方品类按钮归类">
      <td>${productNameEditor(p)}<small class="meta digits">${safe(p.code)}</small></td>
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
  /* 导入的账面库存按软件格式直接展现：不带实际库存、不带差异，对比在后面标签 */
  const rows=matches.map(p=>{
    /* 这里显示导入的账面量，不读可编辑的实际库存。 */
    return {p,actual:p.expected,retail:p.retail,cost:p.cost,memberPrice:p.memberPrice??null};
  });
  const qty=rows.reduce((n,r)=>n+(r.actual??0),0);
  const amount=rows.reduce((n,r)=>n+(r.actual??0)*(r.retail||0),0);
  const source=stock.ledger?.name?('导入文件：'+safe(stock.ledger.name)):'模拟数据（导入 Excel 后这里显示导入的账面库存）';
  return `<p class="muted">${source}　共 ${rows.length} 款　账面库存 ${qty} 件　零售金额 ${Store.cash(amount)}</p>
  <div class="table-wrap stock-table ledger-table"><table><thead><tr>
    <th>品名</th><th>条码</th><th>款号</th><th>品类</th><th class="num">账面库存</th><th class="num">零售价</th><th class="num">门店会员价</th><th class="num">进货价</th><th class="num">零售金额</th>${ledgerEditable()?'<th>操作</th>':''}
  </tr></thead><tbody>${rows.map(({p,actual,retail,cost,memberPrice})=>`<tr data-ledger-sku="${p.id}" data-sku="${p.id}" data-category-drag title="拖到上方品类按钮归类">
    <td class="product-name-cell">${productNameEditor(p)}</td>
    <td class="barcode-cell"><span class="ledger-barcode-text">${safe(p.code||'—')}</span><details><summary>条码图</summary><figure class="table-barcode">${barcodeFigure(p.code)}</figure></details></td>
    <td class="code">${safe(p.style||p.id)}</td><td>${safe(productCategory(p)?categoryPathText(productCategory(p)):'未分类')}</td>
    <td class="num">${actual===null?'未盘':num(actual)}</td>
    <td class="num">${Store.cash(retail)}</td><td class="num">${Store.cash(memberPrice)}</td><td class="num">${Store.cash(cost)}</td>
    <td class="num">${actual===null?'—':Store.cash(actual*(retail||0))}</td>
    ${ledgerEditable()?`<td>${btn('改信息','ledger-edit-product',p.id,'quiet small-btn')}</td>`:''}</tr>`).join('')||
    `<tr><td colspan="${ledgerEditable()?10:9}" class="empty">当前筛选下没有商品</td></tr>`}</tbody></table></div>`;
}

function renderLedger(){
  const batches=ledgerBatches();
  const latest=batches[0];
  const editable=ledgerEditable();
  const heading=`<div class="screen-head ledger-head">${btn('原库存记录','ledger-original','','quiet')}
    <h1 id="ledger-title" tabindex="-1">账面库存</h1>
    
    <span class="muted">${stock.ledger?"本机导入":"模拟盘点"}</span>
    <div class="ledger-permission" role="group" aria-label="账面库存权限"><span>权限</span>
      <button type="button" data-action="ledger-permission" data-id="view" aria-pressed="${!editable}">仅查看</button>
      <button type="button" data-action="ledger-permission" data-id="edit" aria-pressed="${editable}">可更改</button></div>
    <label class="file-label primary-import ${editable?'':'is-disabled'}" ${editable?'':'aria-disabled="true" title="仅查看不能导入，切到可更改"'}>导入 Excel 表格<input id="ledger-file" type="file" accept=".xlsx,.csv,.tsv,text/csv,text/tab-separated-values" ${editable?'':'disabled'}></label>
    <button id="link-import" class="quiet small-btn" ${editable?'':'disabled title="仅查看不能导入，切到可更改"'}>粘贴链接</button>
    <button data-export>导出表格</button>
    <button type="button" data-action="ledger-summary" ${editable?'':'disabled title="仅查看不能生成总结，切到可更改"'}>生成总结</button></div>`;
  const q=ledgerQuery.toLowerCase();
  const searchMatches=products.filter(p=>[p.name,p.code,p.id,productCategory(p)].some(v=>String(v||'').toLowerCase().includes(q)));
  const tabs=`<form id="ledger-search-form" class="ledger-local-search" role="search"><label for="ledger-search-text">搜索账面库存</label><input id="ledger-search-text" type="search" value="${safe(ledgerQuery)}" placeholder="商品名称、款号或条码"><button type="submit">搜索</button></form><div class="ledger-tabs">
    ${[['stock','账面库存'],['compare','实际库存 / 账面库存比对'],['detail','明细'],['history','导入记录']].map(([id,label])=>{
      const blocked=!editable&&['compare','detail'].includes(id);
      return `<button data-action="ledger-view" data-id="${id}" aria-pressed="${id===ledgerView}" ${blocked?'disabled title="仅查看不能比对，切到可更改"':''}>${label}</button>`;
    }).join('')}
    ${ledgerQuery&&ledgerView!=='history'?btn(`搜索 ${ledgerQuery} · 清除`,'ledger-clear','','quiet'):''}</div>
    ${ledgerCategoryButtons(searchMatches,ledgerCat,'ledger-cat')}`;
  const matches=searchMatches.filter(p=>!ledgerCat||(productCategory(p)||'__none__')===ledgerCat);
  let body='';
  if(ledgerView==='stock')body=ledgerImportedStock(matches);
  if(ledgerView==='compare')body=ledgerComparison(matches,batches);
  if(ledgerView==='detail'){
    const rows=matches.map(p=>{const f=stock.rounds.at(-1).frozenPrices?.[p.code],retail=f?f.retail:p.retail,cost=f?f.cost:p.cost;return {p,cells:[safe(categoryPathText(productCategory(p))),num(p.expected),number(totals(stock,p).amount),totals(stock,p).diff==null?"待定":signed(totals(stock,p).diff),Store.cash(retail),Store.cash(p.memberPrice??null),Store.cash(cost),p.expected==null?"—":Store.cash(retail*p.expected)]}});
    body=ledgerTable(['品类','实际库存','账面库存','差异','零售价','门店会员价','进货价','实际库存金额'],rows);
  }
  if(ledgerView==='history'&&ledgerMode==='batches')body=ledgerComparison(products,batches);
  if(ledgerView==='history'&&ledgerMode!=='batches'){
    body=`<ul class="log">${batches.map((batch,i)=>`<li><div><strong>${safe(batchName(batch))}</strong>
      <small class="meta">${Object.keys(batch.values).length} 款</small></div>
      ${i>0&&batch.catalog?'<button data-restore="'+i+'" '+(editable?'':'disabled title="仅查看不能载入，切到可更改"')+'>载入此版本</button>':''}${i<batches.length-1?'<button type="button" data-action="ledger-history" data-id="'+i+'" '+(editable?'':'disabled title="仅查看不能比对，切到可更改"')+'>与上次比对</button>':''}</li>`).join('')}</ul>`;
  }
  let preview='';
  if(ledgerReview){
    const a=ledgerReview.catalog;
    const skipped=(ledgerReview.errors||[]).length;
    const actQty=a.reduce((n,p)=>n+(p.actual??p.expected),0),actRetail=a.reduce((n,p)=>n+(p.actual??p.expected)*p.retail,0),actCost=a.reduce((n,p)=>n+(p.actual??p.expected)*(p.cost||0),0),bookQty=a.reduce((n,p)=>n+p.expected,0);
    preview='<section class="ledger-review"><h2>导入预览 · '+safe(ledgerReview.name)+'</h2><p>'+a.length+' 款　账面库存 '+actQty+' 件　按账面库存算零售金额 '+Store.cash(actRetail)+'　按账面库存算进货金额 '+Store.cash(actCost)+'　（实际库存 '+bookQty+' 件，金额不在这里混算）　导入数量记为账面库存，差异页与本轮实盘对比；已有商品实际库存保留，新商品实际库存暂按导入数。'+(skipped?'异常 '+skipped+' 行跳过，其余照常导入。':'')+'</p>'+
    (skipped?'<details class="import-errors"><summary>异常 '+skipped+' 行，已跳过（点开看明细）</summary>'+ledgerReview.errors.map(e=>'<p>跳过 · '+safe(e)+'</p>').join('')+'</details>':'')+
    '<div class="actions">'+(a.length?'<button type="button" class="primary" data-action="ledger-confirm" '+(editable?'':'disabled title="仅查看不能导入，切到可更改"')+'>'+(skipped?'跳过异常行，确认导入其余':'确认导入')+'</button>':'')+btn('取消','ledger-cancel')+'</div>'+
    '<div class="table-wrap"><table><thead><tr><th>品名 / 条码</th><th>品类</th><th>实际库存</th><th>账面库存</th><th>零售价</th><th>门店会员价</th><th>进货价</th></tr></thead><tbody>'+a.map(p=>'<tr><td>'+safe(p.name)+'<figure class="table-barcode">'+barcodeFigure(p.code)+'</figure></td><td>'+safe(categoryPathText(p.category))+'</td><td>'+(totals(stock,p).amount??p.actual??'—')+'</td><td>'+p.expected+'</td><td>'+Store.cash(p.retail)+'</td><td>'+Store.cash(p.memberPrice??null)+'</td><td>'+Store.cash(p.cost)+'</td></tr>').join('')+'</tbody></table></div></section>';
  }
  $('ledger').innerHTML=heading+
    (ledgerNotice?`<p role="status" class="callout">${safe(ledgerNotice)}</p>`:'')+
    (preview||tabs+body)+`<details class="more-settings"><summary aria-label="更多设置">⋯ 更多 / 设置</summary><div class="more-settings-panel"><div><strong>危险区</strong><small>清空导入、扫码、挂单、审核和全部记录，回到模拟初始数据，不能撤销。</small></div>${btn('全部清空','clear-all','','clear-all-btn')}</div></details>`;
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
  if(action==='ledger-permission'){
    ledgerPermission=id==='edit'?'edit':'view';if(!ledgerEditable())renamingProduct='';
    if(!ledgerEditable()&&['compare','detail'].includes(ledgerView))ledgerView='stock';
    renderLedger();
    flash(ledgerEditable()?'已切到可更改：能改信息、增删改品类和比对':'已切到仅查看：不能改信息、品类和比对');
    return;
  }
  if(action==='ledger-original'){showLedgerOriginal();return;}
  if(action==='ledger-original-cat'){ledgerOriginalCat=ledgerOriginalCat===id?'':id;showLedgerOriginal();return;}
  if(action==='ledger-cat'){ledgerCat=ledgerCat===id?'':id;renderLedger();return;}
  if(action==='ledger-cat-add'||action==='ledger-cat-manage'){showLedgerCategoryManager();return;}
  if(action==='ledger-cat-add-submit'){addLedgerCategory();return;}
  if(action==='ledger-cat-rename'){renameLedgerCategory(id);return;}
  if(action==='ledger-cat-delete'){deleteLedgerCategory(id);return;}
  if(action==='ledger-cat-auto'){autoClassifyAllProducts();return;}
  if(action==='ledger-edit-product'){showLedgerEditProduct(id);return;}
  if(action==='ledger-cancel'){cancelLedgerAction();return;}
  if(action==='ledger-confirm'&&ledgerReview){
    if(!requireLedgerEdit())return;
    const latest={...ledgerReview,time:new Date().toISOString()};
    if(!latest.catalog.length)return;/* 异常行已在预览跳过，其余导入 */
    const next=structuredClone(stock);Store.restart(next,latest);
    if(!Store.write(next)){location.reload();return}
    location.replace('./#ledger');location.reload();return;
  }
  if(['ledger-summary','ledger-freeze'].includes(action)&&!requireLedgerEdit())return;
  if(reviewAction(action,id))return;
  if(action==='ledger-view'){if(['compare','detail'].includes(id)&&!requireLedgerEdit())return;ledgerView=id;ledgerMode='round';ledgerFilter='';}
  if(action==='ledger-clear')ledgerQuery='';
  if(action==='ledger-mode'){ledgerMode=id;ledgerFilter='';}
  if(action==='ledger-history'){
    if(!requireLedgerEdit())return;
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
    if(!requireLedgerEdit())return;
    if(e.dataTransfer.files.length===1)loadLedger(e.dataTransfer.files[0]);
    else flash('一次请放入一个文件',true);
  });
}

async function loadLedger(file){
  if(!file)return;
  if(!requireLedgerEdit())return;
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
