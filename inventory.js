'use strict';

let stockZone='', categoryFilter='', statusFilter='', sortMode='', activeStockRow='', renamingProduct='';
const checkedStock = new Set();
const noteDrafts = new Map();
const statusStyles = {'未盘':'unseen','已盘':'done','超实际库存':'over','未匹配':'unmatched','差异待定':'partial','未放置':'partial'};
const chip = text => `<span class="status-chip ${statusStyles[text]}">${text}</span>`;
const opt = (value,current,label=value) => `<option value="${safe(value)}" ${value===current?'selected':''}>${safe(label)}</option>`;
const num = n => n===null?'—':n.toLocaleString('zh-CN');
const categoryDisplayName = base => stock.categoryRenames?.[base]||base;
/* 品类按实际存入生成：导入的店内末级品类原样成按钮，不预设固定六类 */
const stockCategories = () => [...new Set([...products.map(p=>stock.productCategories?.[p.id]??p.category),...categories.map(categoryDisplayName),...(stock.customCategories??[])].filter(Boolean))].filter(c=>!(stock.deletedCategories??[]).includes(c));
/* 品类分级：末级品类推出上级（服装>女装>女裤女裙）；认不出的按实际存入只有一级，不编上级 */
function categoryLevels(cat){
  const t=String(cat||'').trim();if(!t)return [];
  const parts=t.split(/\s*(?:>|／|\/|-)\s*/).filter(Boolean);if(parts.length>1)return parts;
  const known={'男装':['服装','男装'],'女装':['服装','女装'],'童装':['服装','童装'],'男裤':['服装','男装','男裤'],'女裤':['服装','女装','女裤'],'女裙':['服装','女装','女裙'],'女裤女裙':['服装','女装','女裤女裙'],'紧身衣':['服装','紧身衣'],'童鞋':['鞋','童鞋'],'男鞋':['鞋','男鞋'],'女鞋':['鞋','女鞋'],'尤尼克斯鞋':['鞋','尤尼克斯鞋'],'包类':['配件','包类'],'大盘线':['羽毛球线','大盘线']};
  if(known[t])return known[t];
  if(/鞋$/.test(t)&&t!=='鞋')return ['鞋',t];
  return [t];
}
const categoryPathText = cat => categoryLevels(cat).join(' / ')||'未分类';
/* 按品名关键词自动归类：顺序从具体到宽泛，认不出返回空 */
function autoCategoryByName(name){
  const t=String(name||'');
  const rules=[
    [/羽毛球线|球线|拍线|线管/,'羽毛球线'],
    [/羽毛球拍|球拍|拍框|空拍/,'球拍'],
    [/鞋垫|鞋带|袜|手胶|握把|护腕|护膝|护踝|护肘|头带|发带|毛巾|水壶|水杯|球包|拍包|背包|手提包|减震器|护线管|胶带|腕带/,'配件'],
    [/鞋|靴/,'鞋'],
    [/上衣|T恤|短袖|长袖|外套|夹克|卫衣|背心|裤|裙|球服|运动服|羽绒|衣服|服装/,'服装'],
    [/羽毛球|球筒|训练球/,'其他'],
  ];
  for(const [re,base] of rules)if(re.test(t))return categoryDisplayName(base);
  return '';
}
const productCategory = product => stock.productCategories?.[product.id]??product.category;
const countedLocations = product => locations(stock,product).filter(id=>count(stock,product.id,id)!==null);

function stockRows(){
  const rows=products.filter(p=>!stockZone||locations(stock,p).includes(stockZone)).map(p=>{
    const total=totals(stock,p);
    const expected=stockZone?expectedAt(stock,p,stockZone):currentExpected(stock,p);
    const at=stockZone?count(stock,p.id,stockZone):total.amount;
    const diff=stockZone?(expected===null||at===null?null:at-expected):total.diff;
    const pending=stockZone?0:unassigned(stock,p.id);
    const assigned=countedLocations(p);
    const places=stockZone?[stockZone]:assigned.length?assigned:locations(stock,p);
    const location=places.map(name).join('、');
    const place=pending?(assigned.length?`${location}、未放置区域`:'未放置区域'):location;
    const status=p.expected==null?'未匹配':at===null?'未盘':pending?'未放置':diff===null?'差异待定':diff>0?'超实际库存':'已盘';
    return {key:p.id,p,name:p.name,code:p.code,category:productCategory(p),expected,at,diff,status,
      partial:!stockZone&&total.coverage==='partial',pending,assigned,place,note:stock.productNotes?.[p.id]??''};
  });
  if(!stockZone)rows.push(...stock.pending.map(r=>({key:`unknown:${r.code}`,p:null,name:'未匹配商品',code:r.code,category:'',
    expected:null,at:r.qty??null,diff:null,status:'未匹配',partial:false,pending:0,assigned:[],place:'待识别',note:''})));
  const q=query.toLowerCase();
  const filtered=rows.filter(r=>{
    const hasLocation=inventoryTab==='pending'?r.pending>0:inventoryTab==='assigned'?r.assigned.length>0:true;
    const matchesStatus=!statusFilter||statusFilter===r.status||(statusFilter==='差异待定'&&r.partial);
    return hasLocation&&matchesStatus&&(!categoryFilter||categoryFilter===r.category)&&
      (!q||[r.name,r.key,r.code,r.category,r.place,r.note].some(s=>s.toLowerCase().includes(q)));
  });
  if(sortMode==='category'){
    const order=stockCategories();
    filtered.sort((a,b)=>(a.category?order.indexOf(a.category):order.length)-(b.category?order.indexOf(b.category):order.length));
  }else if(sortMode==='large'||sortMode==='small'){
    filtered.sort((a,b)=>{
      if(a.diff===null||b.diff===null)return Number(a.diff===null)-Number(b.diff===null);
      return (Math.abs(a.diff)-Math.abs(b.diff))*(sortMode==='large'?-1:1);
    });
  }
  return filtered;
}

function comparisonBar(expected,actual,maximum){
  const scale=maximum??Math.max(1,expected*1.28,actual);
  const percent=value=>Math.min(100,Math.max(0,value/scale*100));
  const style=`--expected:${percent(expected)}%;--actual:${percent(actual)}%;--matched:${percent(Math.min(actual,expected))}%`;
  return `<span class="comparison-bar" style="${style}" role="img" aria-label="账面库存 ${expected} 件，实际库存 ${actual} 件">
    <i class="comparison-track"></i><i class="comparison-actual"></i><i class="comparison-matched"></i><i class="comparison-mark"></i>
  </span>`;
}

function renderCategoryTotals(rows){
  const groups=stockCategories().map(category=>{
    const items=rows.filter(r=>r.category===category);
    if(!items.length)return null;
    const expected=items.every(r=>r.expected!==null)?items.reduce((n,r)=>n+r.expected,0):null;
    const actual=items.some(r=>r.at!==null)?items.reduce((n,r)=>n+(r.at??0),0):null;
    const complete=items.every(r=>r.diff!==null);
    return {category,expected,actual,complete};
  }).filter(Boolean);
  const scale=Math.max(1,...groups.filter(group=>group.complete).flatMap(group=>[group.expected,group.actual]))*1.08;
  const summary=groups.map(({category,expected,actual,complete})=>{
    const difference=complete?signed(actual-expected):actual===null?'未盘':'待定';
    return `<div class="category-total"><strong>${safe(category)}</strong><span>账面库存 ${num(expected)} · ${complete?'实际库存':'已录'} ${num(actual)}</span>
      <div class="category-compare">${complete?comparisonBar(expected,actual,scale):''}<b>${difference}</b></div></div>`;
  }).join('');
  return `<section class="category-totals" aria-labelledby="summary-title"><div class="section-cap"><h2 id="summary-title">按品类汇总</h2><span class="muted">当前筛选 · 件数</span></div>
    ${summary?`<div class="category-grid">${summary}</div>`:'<p class="muted">当前没有可汇总的商品。</p>'}</section>`;
}

function inventoryActionBar(){
  if(!checkedStock.size)return '';
  const movable=[...checkedStock].every(id=>sourceChoices(id,'inventory').length);
  return `<div class="selection-tools"><strong>已选 ${checkedStock.size} 款</strong>
    ${movable?btn('移动到货位','move-checked','','primary'):'<span class="muted">请取消勾选没有已录数量的商品后再移动</span>'}
    ${btn('批量改品类','stock-batch-category')}${btn('清空选中','stock-clear-checked','','quiet')}</div>`;
}

function inventoryHistory(r){
  const history=stock.logs.filter(log=>r.p?log.id===r.key:log.mode==='unmatched'&&log.code===r.code).slice(0,3);
  const actions=r.p?`${r.assigned.length||!r.pending?btn('定位到 2.5D','locate-product',r.key,'primary'):''}
    ${btn('改实际库存','stock-edit',r.key)}${btn('改品类','stock-category',r.key)}
    ${r.pending?btn('分配货位','allocate',r.key):''}${r.assigned.some(id=>(!stockZone||stockZone===id)&&count(stock,r.key,id)>0)?btn('调整货位','stock-move',r.key):''}`:'';
  return `<tr class="stock-expanded"><td colspan="15"><div class="sku-detail">
    <div class="sku-detail-head"><strong>本款变动记录</strong><span class="muted">${safe(r.place)}</span></div>
    ${history.length?`<ul class="sku-events">${history.map(log=>`<li><time datetime="${safe(log.time)}">${date.format(new Date(log.time))}</time>
      <span>${operations[log.mode]}</span>${log.mode==='note'?'':`<strong>${safe(operationText(log))}</strong>`}</li>`).join('')}</ul>`:'<p class="muted">暂无操作记录</p>'}
    ${actions?`<div class="actions sku-actions">${actions}</div>`:''}
    </div></td></tr>`;
}

function inventoryNote(r){
  if(!r.p)return '';
  if(noteDrafts.has(r.key)){
    return `<form class="stock-note-form" data-note-product="${safe(r.key)}">
      <input id="note-input-${safe(r.key)}" name="note" aria-label="商品备注" maxlength="80" value="${safe(noteDrafts.get(r.key))}">
      <button type="submit">保存</button>${btn('取消','stock-note-cancel',r.key,'quiet')}
    </form>`;
  }
  const description=r.note?'编辑商品备注':'添加商品备注';
  return `<button type="button" class="stock-note-button" id="note-button-${safe(r.key)}" data-action="stock-note" data-id="${safe(r.key)}" aria-label="${description}${r.note?`：${safe(r.note)}`:''}">${r.note?`<span>备注</span> ${safe(r.note)}`:'＋ 备注'}</button>`;
}

function toggleInventoryNote(id,editing){
  if(editing)noteDrafts.set(id,stock.productNotes?.[id]??'');
  else noteDrafts.delete(id);
  renderInventory();
  focus(`${editing?'note-input':'note-button'}-${id}`);
}

function saveInventoryNote(form){
  const id=form.dataset.noteProduct;
  const value=String(new FormData(form).get('note')??'').trim();
  const notes=stock.productNotes??={};
  const before=notes[id]??'';
  if(value!==before){
    notes[id]=value;
    stock.logs.unshift({id,zone:null,mode:'note',from:before,to:value,time:new Date().toISOString()});
    save();
    flash('备注已保存');
  }
  toggleInventoryNote(id,false);
}

/* 点品名改名：账面/实际库存两页共用，行内输入保存；原库存记录只看不改，不用这个 */
function productNameEditor(p){
  if(renamingProduct!==p.id)return `<button type="button" class="product-link rename-name" data-action="rename-product" data-id="${safe(p.id)}" title="点品名改名" aria-label="改品名：${safe(p.name)}">${safe(p.name)}<span class="rename-hint" aria-hidden="true">✎</span></button>`;
  return `<form class="rename-form" data-rename-product="${safe(p.id)}"><input id="rename-input-${safe(p.id)}" name="name" maxlength="80" value="${safe(p.name)}" aria-label="新品名" required><button type="submit" class="primary">保存</button>${btn('取消','rename-cancel',p.id,'quiet')}</form>`;
}
function rerenderRenamePage(){if(page==='ledger')renderLedger();else renderInventory();}
function focusRenameName(id){
  const el=[...document.querySelectorAll('[data-action="rename-product"]')].find(b=>b.dataset.id===id);
  el?.focus({preventScroll:true});
}
function startRenameProduct(id){
  if(page==='ledger'&&!requireLedgerEdit())return;
  if(!item(id))return;
  renamingProduct=id;
  rerenderRenamePage();
  focus('rename-input-'+id,true);
}
function cancelRenameProduct(id){
  renamingProduct='';
  rerenderRenamePage();
  focusRenameName(id);
}
function saveRenameProduct(form){
  const id=form.dataset.renameProduct,p=item(id);
  if(!p)return;
  if(page==='ledger'&&!requireLedgerEdit())return;
  const value=String(new FormData(form).get('name')??'').trim();
  if(!value){flash('品名不能为空。',true);focus('rename-input-'+id,true);return;}
  if(value===p.name){cancelRenameProduct(id);flash('品名没变');return;}
  const before=p.name;
  p.name=value;p.scanName=value;
  const cat=stock.catalog?.find(o=>o.id===id);
  if(cat&&cat!==p){cat.name=value;cat.scanName=value;}
  stock.logs.unshift({id,zone:null,mode:'rename',from:before,to:value,time:new Date().toISOString()});
  renamingProduct='';
  save();rerenderRenamePage();focusRenameName(id);
  flash('品名已保存：'+value);
}

function inventoryRow(r,index){
  const open=r.key===activeStockRow;
  const diff=r.diff!==null?signed(r.diff):r.partial||r.status==='差异待定'?'待定':'—';
  const actual=r.at===null?'未盘':`${r.partial?'小计 ':''}${num(r.at)}`;
  const chart=r.diff!==null?comparisonBar(r.expected,r.at):`<span class="muted">${r.at===null?'未盘':r.p?'待定':'—'}</span>`;
  return `<tr data-stock-row="${safe(r.key)}" ${r.p?`data-sku="${r.key}" data-category-drag title="拖到上方品类按钮归类"`:''} aria-expanded="${open}" tabindex="${open||(!activeStockRow&&!index)?0:-1}" class="${open?'selected-row':''}">
    <td class="stock-check">${r.p?`<input type="checkbox" data-pick="${safe(r.key)}" aria-label="选中 ${safe(r.name)}" ${checkedStock.has(r.key)?'checked':''}>`:''}</td>
    <td class="stock-name">${r.p?productNameEditor(r.p):safe(r.name)}<small class="meta digits">${safe(r.code)}</small><div class="stock-mobile-data"><span>${r.p?safe(r.key)+' · ':''}${safe(r.code)}</span>
      <span>${safe(r.place)} · 账面库存 ${num(r.expected)} · ${r.partial?'已录':'实际库存'} ${r.at===null?'未盘':num(r.at)} · 差异 ${diff}</span>
      </div>${inventoryNote(r)}</td>
    <td class="code stock-desktop">${r.p?safe(r.key):'—'}</td><td class="code stock-desktop"><figure class="table-barcode">${barcodeFigure(r.code)}</figure></td>
    <td class="stock-desktop">${safe(r.category?categoryPathText(r.category):'—')}</td><td class="stock-desktop">${safe(r.place)}</td>
    <td class="num stock-desktop">${num(r.expected)}</td><td class="num stock-desktop">${actual}</td>
    <td class="num stock-desktop">${diff}</td><td class="stock-desktop">${chip(r.status)}</td>
    <td class="num">${Store.cash(r.p?frozenPrice(r.p).retail:null)}</td><td class="num">${Store.cash(r.p?.memberPrice??null)}</td><td class="num">${Store.cash(r.p?frozenPrice(r.p).cost:null)}</td><td class="num">${r.p&&r.at!=null?Store.cash((frozenPrice(r.p).retail||0)*r.at):'—'}</td><td class="stock-compare">${chart}</td>
    </tr>${open?inventoryHistory(r):''}`;
}

function inventoryKpis(rows){
  const sum=k=>rows.reduce((n,r)=>n+(r[k]??0),0);
  const diff=rows.reduce((n,r)=>n+(r.diff??0),0);
  const counted=rows.filter(r=>r.at!=null).length;
  const fmt=n=>n.toLocaleString('zh-CN');
  return `<div class="kpi-row" aria-label="库存汇总">
    <div class="kpi-card"><span>商品款数</span><strong>${fmt(rows.length)}</strong><small class="muted">当前筛选结果</small></div>
    <div class="kpi-card"><span>账面库存</span><strong>${fmt(sum('expected'))}</strong><small class="muted">件</small></div>
    <div class="kpi-card"><span>实际库存</span><strong>${fmt(sum('at'))}</strong><small class="muted">已录 ${counted} 款</small></div>
    <div class="kpi-card"><span>差异件数</span><strong class="${diff>0?'up':diff<0?'down':''}">${diff>0?'+':''}${fmt(diff)}</strong><small class="muted">实际 − 账面</small></div>
  </div>`;
}

function renderInventory(){
  const rows=stockRows();
  const visibleKeys=new Set(rows.map(row=>row.key));
  for(const id of checkedStock)if(!visibleKeys.has(id))checkedStock.delete(id);
  if(!rows.some(r=>r.key===activeStockRow))activeStockRow='';
  $('inventory').innerHTML=`<div class="screen-head"><h1 id="inventory-title" tabindex="-1">实际库存</h1><p class="page-purpose">这页干嘛：看实际库存、维护货位对应；点品名可改名保存，拖商品行到上方品类按钮就能归类。账面库存在账面库存页导入比对，差异去差异对账审核。</p><span class="muted">${stock.ledger?"本机导入":"模拟数据"}</span><button data-export>导出表格</button><button id="places">货位对应</button></div>
    ${inventoryKpis(rows)}
    <div class="inventory-tools">
      <div class="inventory-categories" aria-label="按品类筛选">
        ${['',...stockCategories()].map(c=>`<button type="button" data-action="stock-category-filter" data-id="${safe(c)}" aria-pressed="${categoryFilter===c}">${safe(c||'全部')}</button>`).join('')}
        ${btn('＋ 自定义品类','stock-add-category','','quiet')}
      </div>
      <div class="inventory-filters">
        ${btn('全部货位','tab','all',inventoryTab==='all'&&!stockZone?'primary':'')}
        ${btn(`未放置区域 ${pendingItems().length}`,'tab','pending',inventoryTab==='pending'?'primary':'')}
        ${btn('已放置','tab','assigned',inventoryTab==='assigned'?'primary':'')}
        ${stockZone?btn(`货位 ${name(stockZone)} · 清除`,'clear-zone'):''}${query?btn(`搜索 ${query} · 清除`,'clear-search'):''}
        <select id="status-filter" aria-label="盘点状态">${opt('',statusFilter,'全部状态')}${Object.keys(statusStyles).filter(s=>s!=='未放置').map(s=>opt(s,statusFilter)).join('')}</select>
        <select id="stock-sort" aria-label="库存排序">${opt('',sortMode,'排序')}${opt('large',sortMode,'差异最大优先')}${opt('small',sortMode,'差异最小优先')}${opt('category',sortMode,'按品类')}</select>
        <span class="drag-tip muted">拖商品行到上方品类按钮归类（勾选多款一起拖）· 拖动左列框选</span><span class="inventory-legend muted"><i></i> 账面库存 <b></b> 实际库存</span>
      </div>
      <div id="selection-tools">${inventoryActionBar()}</div>
    </div>
    <div class="table-wrap stock-table"><table id="stock-grid"><thead><tr>
      <th class="stock-check"><input type="checkbox" data-pick-all aria-label="选择当前列表全部商品"></th><th>品名</th>
      ${['款号','条码','品类','货位','账面库存','实际库存','差异','状态'].map((t,i)=>`<th class="stock-desktop ${i>3&&i<7?'num':''}">${t}</th>`).join('')}
      <th class="num">零售价</th><th class="num">门店会员价</th><th class="num">进货价</th><th class="num">实际库存金额</th><th>盘点对比</th></tr></thead>
      <tbody>${rows.map(inventoryRow).join('')||'<tr><td colspan="15" class="empty">当前筛选下没有商品</td></tr>'}</tbody></table></div>
    ${renderCategoryTotals(rows)}`+`<details class="more-settings"><summary aria-label="更多设置">⋯ 更多 / 设置</summary><div class="more-settings-panel"><div><strong>危险区</strong><small>清空导入、扫码、挂单、审核和全部记录，回到模拟初始数据，不能撤销。</small></div>${btn('全部清空','clear-all','','clear-all-btn')}</div></details>`;
  refreshSelection('inventory',false);
}

function selectStockRow(row,toggle){
  activeStockRow=toggle&&activeStockRow===row.dataset.stockRow?'':row.dataset.stockRow;
  const id=row.dataset.stockRow;
  renderInventory();
  focusStockRow(id);
}

function focusStockRow(id){
  const row=[...$('stock-grid').querySelectorAll('[data-stock-row]')].find(el=>el.dataset.stockRow===id);
  if(!row)return;
  row.focus({preventScroll:true});
  row.scrollIntoView({block:'nearest',inline:'nearest'});
}

function inventoryDialog(action,id){
  const product=item(id);
  let titleText;
  let inputs;
  if(action==='stock-add-category'){
    titleText='新增品类';
    inputs='<label>品类名称<input id="stock-form-value" name="value" maxlength="16" required></label>';
  }else if(action==='stock-edit'){
    titleText='改实际库存';
    const visible=locations(stock,product);
    const pending=!stockZone&&unassigned(stock,id)>0;
    const first=stockZone||((pending||visible.length!==1)?'':visible[0]);
    const selectedId=pending&&countedLocations(product).length===0?'pending':first;
    const qty=selectedId==='pending'?unassigned(stock,id):selectedId?count(stock,id,selectedId):null;
    inputs=`<label>货位<select id="stock-form-zone" name="zone" required>${opt('',selectedId,'选择货位')}
      ${pending?opt('pending',selectedId,'未放置区域'):''}${visible.map(z=>opt(z,selectedId,`${name(z)} · ${number(count(stock,id,z))}`)).join('')}</select></label>
      <label>确认实际库存<input id="stock-form-value" class="quantity" name="value" inputmode="numeric" maxlength="5" value="${qty??''}" required></label>`;
  }else{
    titleText=action==='stock-batch-category'?'批量改品类':'改品类';
    inputs=`<label>品类<select id="stock-form-value" name="value" required>${opt('','','选择品类')}${stockCategories().map(c=>opt(c,product?productCategory(product):'')).join('')}</select></label>`;
  }
  openDialog(`<div class="dialog-head"><h1 id="detail-title" tabindex="-1">${titleText}</h1>${btn('关闭','close-detail')}</div>
    <div class="dialog-body">${product?`<p class="muted">${safe(product.name)}</p>`:''}
    <form id="stock-edit-form" class="entry stock-edit-form" data-mode="${action}" data-product="${safe(id)}">${inputs}
      <button type="submit" class="primary">确认</button></form>
    <p id="stock-edit-error" class="warn" role="alert"></p></div>`);
  const chooseLocation=$('stock-form-zone')&&!$('stock-form-zone').value;
  focus(chooseLocation?'stock-form-zone':'stock-form-value',action==='stock-edit'&&!chooseLocation);
}

function saveInventoryDialog(form){
  const {mode,product:id}=form.dataset;
  const fields=new FormData(form);
  const value=String(fields.get('value')??'').trim();
  const target=fields.get('zone');
  const error=message=>{$('stock-edit-error').textContent=message;};
  const log=(product,from,to)=>stock.logs.unshift({id:product,zone:null,mode:'category',from,to,time:new Date().toISOString()});
  if(mode==='stock-add-category'){
    if(!value||stockCategories().includes(value))return error('请输入一个新的品类名称。');
    stock.deletedCategories=(stock.deletedCategories??[]).filter(c=>c!==value);
    if(stock.categoryRenames)delete stock.categoryRenames[value];
    if(!categories.includes(value))(stock.customCategories??=[]).push(value);
  }else if(mode==='stock-category'||mode==='stock-batch-category'){
    if(!stockCategories().includes(value))return error('请选择品类。');
    const overrides=stock.productCategories??={};
    for(const sku of mode==='stock-category'?[id]:checkedStock){
      const before=productCategory(item(sku));
      if(before!==value)log(sku,before,value);
      overrides[sku]=value;
    }
    if(mode==='stock-batch-category')checkedStock.clear();
  }else if(mode==='stock-edit'){
    const changed=target==='pending'?Stock.recordUnassigned(stock,id,value,'edit'):Stock.commit(stock,{id,zone:target,value,mode:'edit'});
    if(!changed)return error('请选择货位，输入 0 到 99999 的整数。');
    rememberUndo([changed]);
  }
  if(mode!=='stock-edit')save();
  detail.close();
  renderInventory();
  if(id)focusStockRow(id);else focus('inventory-title');
  flash('已保存',false,mode==='stock-edit');
}
