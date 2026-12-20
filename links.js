'use strict';
function defaultArea(cat){return ({服装:'apparel',鞋:'shoes',其他:'bags'})[cat]||'racket'}
function groupOf(value){
 return categories.find(t=>t!=='其他'&&value.includes(t))||(/袜|手胶/.test(value)?'配件':/上衣|裤|羽绒|短袖/.test(value)?'服装':'其他')
}
function parseImport(matrix,header,codeCol,qtyCol,name){
 const heads=matrix[header].map(h=>String(h||'').split(/[（(]/)[0].trim());
 const values={},catalog=[],seen=new Set(),errors=[];
 matrix.slice(header+1).forEach((row,i)=>{
  if(!row.some(v=>String(v??'').trim()))return;
  const val=(...names)=>names.map(h=>String(row[heads.indexOf(h)]??'').trim()).find(Boolean);
  const code=String(row[codeCol]??'').trim(),raw=String(row[qtyCol]??'').trim(),expected=Number(raw);
  const prior=Stock.match(code),title=val('商品名称','品名','商品名')||prior?.name;
  const retail=Number(val('门店零售价','零售价','销售价')??prior?.retail),cost=Number(val('平均进货价','进货价')??prior?.cost);
  const error=!/^[a-zA-Z0-9._-]{4,40}$/.test(code)||/^9{3,}$/.test(code)?'条码不全或占位码':seen.has(code)?'条码重复':!raw||!Number.isSafeInteger(expected)||expected<0||expected===999?'库存缺失、负数或 999 占位':!title?'缺少商品名称':![retail,cost].every(v=>Number.isFinite(v)&&v>=0)?'请核对零售价和进货价':'';
  if(error){errors.push('第 '+(header+i+2)+' 行 · '+code+' · '+error);return}
  seen.add(code);
  const category=groupOf(val('店内末级品类','系统末级品类','品类')||prior?.category||title);
  const id=prior?.id||'SKU-'+code;
  values[id]=expected;
  const source=Array.from({length:32},(_,j)=>row[heads.indexOf(exportHeaders[j].split(/[（(]/)[0])]??'');
  if(heads.length===32&&codeCol===1)for(let j=0;j<32;j++)source[j]=row[j]??'';
  catalog.push({name:title,code,category,retail,cost,id,expected,locations:prior?.locations||[defaultArea(category)],source})
 });
 if(!catalog.length&&!errors.length)errors.push('未找到商品');
 return {values,catalog,errors,name}
}
function panel(label,html){
 const d=document.createElement('dialog');d.className='aux';d.innerHTML='<div class="screen-head"><h2>'+label+'</h2><button type="button">关闭</button></div>'+html;document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();return d
}
/* 扫码框：说话 / 图片识别填右边字段；陌生商品保存进未分配并留痕 */
function scanTip(text){const t=$('scan-tip');if(t)t.textContent=text;}
function syncScanFields(){
  const f=ensureScanEdit();
  for(const el of document.querySelectorAll('[data-scan-field]'))el.value=f[el.dataset.scanField]??'';
}
function parseScanWords(raw){
  let str=String(raw||'').trim();
  if(!str)return false;
  const f=ensureScanEdit();
  const style=str.match(/[A-Za-z]{2,}\d{2,}[A-Za-z0-9-]*/)?.[0]||'';
  if(style)str=str.replace(style,' ');
  const costM=str.match(/进货价?\s*[:：]?\s*(\d+(?:\.\d+)?)/);
  const retailM=str.match(/零售价?\s*[:：]?\s*(\d+(?:\.\d+)?)/);
  let rest=str.replace(/进货价?\s*[:：]?\s*\d+(?:\.\d+)?/,' ').replace(/零售价?\s*[:：]?\s*\d+(?:\.\d+)?/,' ');
  const price=!retailM?rest.match(/\d+(?:\.\d+)?(?=\s*元?\s*$)/)?.[0]||'':'';
  if(price)rest=rest.replace(new RegExp(price.replace('.','\\.')+'\\s*元?\\s*$'),' ');
  const brand=scanBrands.find(b=>rest.includes(b))||'';
  const size=rest.match(/(?<![A-Za-z])(XXXL|XXL|XL|XS|L|M|S)\s*码|\d{2}\s*码|均码|(?<![A-Za-z])(XXXL|XXL|XL|XS|L|M|S)(?![A-Za-z])/i)?.[0]?.replace(/\s+/g,'')||'';
  const color=rest.match(/午夜蓝|藏青|深灰|浅灰|米白|奶白|[红黑白蓝黄紫绿粉灰橙棕]色/)?.[0]||'';
  let title=rest;
  for(const token of [brand,size,color])if(token)title=title.replace(token,' ');
  title=title.replace(/[，,、:：;；]/g,' ').replace(/\s+/g,' ').trim();
  if(brand)f.brand=brand;
  if(title)f.name=title;
  if(size)f.size=size.toUpperCase().replace(/^(XXXL|XXL|XL|XS|L|M|S)码$/,'$1');
  if(color)f.color=color;
  if(style)f.style=style.toUpperCase();
  if(retailM)f.retail=retailM[1];else if(price)f.retail=price;
  if(costM)f.cost=costM[1];
  f.category=groupOf((title||str)+' '+(f.name||''));
  syncScanFields();
  scanTip('已填到右边，请核对后保存');
  return true;
}
function scanTalk(){
  const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Rec){scanTip('当前浏览器不支持语音识别，请用输入法听写或在右边填写');return;}
  const rec=new Rec();rec.lang='zh-CN';rec.interimResults=false;
  rec.onresult=e=>{const text=e.results?.[0]?.[0]?.transcript||'';if(text)parseScanWords(text);else scanTip('没听清，请再说一次');};
  rec.onerror=()=>scanTip('语音不可用，请用输入法听写或在右边填写');
  try{rec.start();scanTip('正在听…说品牌、品名、尺码、颜色、价格');}
  catch{scanTip('语音启动失败，请用输入法听写或在右边填写');}
}
async function scanPhoto(file){
  if(!file)return;
  const preview=$('scan-photo-preview');
  if(preview){preview.src=URL.createObjectURL(file);preview.hidden=false;}
  scanTip('正在识别标签…');
  let bitmap=null;
  try{bitmap=await createImageBitmap(file);}catch{bitmap=null;}
  if(!bitmap){scanTip('这张图片打不开，请换一张，或对照标签在右边填写');return;}
  let text='',code='';
  try{
    if('TextDetector' in window){
      const hits=await new TextDetector().detect(bitmap);
      text=hits.map(h=>h.rawValue).filter(Boolean).join(' ');
    }
  }catch{text='';}
  try{
    if('BarcodeDetector' in window){
      const hits=await new BarcodeDetector().detect(bitmap);
      code=hits[0]?.rawValue?.trim()||'';
    }
  }catch{code='';}
  if(text)parseScanWords(text);
  if(code&&code!==missing&&!draft){
    beginScan(code);
    if(text){parseScanWords(text);scanTip('已识别条码和标签文字，请核对右边信息后保存');}
    else if(missing)scanTip('已识别条码，但没识别出标签文字，请对照照片在右边填写');
    return;
  }
  if(!text&&!code)scanTip('当前浏览器无法识别这张标签，请对照照片在右边填写');
  else if(text&&!code)scanTip('已填到右边，请核对后保存');
}
function storeSku(){
  const code=missing,f=ensureScanEdit();
  if(!/^[a-zA-Z0-9._-]{1,40}$/.test(code))return flash('请核对条码',true);
  const n=Stock.quantity($('missing-qty')?.value);
  const retail=Number(f.retail),cost=Number(f.cost);
  if(!n||!String(f.name).trim()||f.retail===''||f.cost===''||![retail,cost].every(v=>Number.isFinite(v)&&v>=0)){
    scanTip('请核对品名、件数、零售价和进货价');return;
  }
  const id='SKU-'+code;
  const p={id,code,brand:String(f.brand).trim(),scanName:String(f.name).trim(),
    name:[f.brand,f.name,f.size,f.color].map(v=>String(v||'').trim()).filter(Boolean).join(' '),
    color:String(f.color).trim(),size:String(f.size).trim(),style:String(f.style).trim(),
    retail,cost,expected:null,category:f.category,locations:[defaultArea(f.category)]};
  const prev=stock.pending.find(u=>u.code===code)?.qty||0;
  if(n+prev>99999){scanTip('件数超出范围，请核对');return;}
  stock.pending=stock.pending.filter(u=>u.code!==code);
  products.push(p);stock.catalog.push(p);
  stock.productCategories??={};stock.productCategories[id]=p.category;
  Stock.recordUnassigned(stock,id,n+prev,'scan');
  stock.logs.unshift({id,mode:'note',from:'陌生商品建档',to:p.name+' · '+code+' · 零售 '+retail+' · 进货 '+cost,time:new Date().toISOString()});
  missing='';resetScanEdit();save();renderScanner();renderFloor();focus('barcode');
  flash('已建档并计入未分配，缺少账面记录，保留未匹配');
}
function quickCreate(auto=false){
  if(auto)scanTalk();
  else document.querySelector('[data-scan-field="name"]')?.focus();
}
document.addEventListener('dragover',e=>{if(e.target.closest?.('#scanner'))e.preventDefault();});
document.addEventListener('drop',e=>{
  if(!e.target.closest?.('#scanner'))return;
  e.preventDefault();
  const file=e.dataTransfer?.files?.[0];
  if(file)scanPhoto(file);else scanTip('没收到图片文件，请点图片识别选图');
});
document.addEventListener('change',e=>{
 if(e.target.id==='ledger-cat'){ledgerCat=e.target.value;renderLedger()}
 if(e.target.id==='scan-photo')scanPhoto(e.target.files?.[0]);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='register')quickCreate();
 if(b.id==='scan-talk')scanTalk();
 if(b.id==='scan-photo-btn')$('scan-photo')?.click();
 if(b.id==='store-sku')storeSku();
 if(b.id==='prefs'){
 const d=panel('扫码设置','<label><input type="checkbox" id="autoVoice"> 陌生条码自动开启语音建档</label><p>使用浏览器语音服务，语音可能由浏览器服务商处理。</p>');$('autoVoice').checked=!!stock.autoVoice;$('autoVoice').onchange=e=>{stock.autoVoice=e.target.checked;save()}
 }
 if(b.id==='places'){
 const d=panel('商品货位对应','<p>已有实盘数量的货位请通过库存移动调整。</p>'+products.map((p,i)=>'<div class="entry">'+title(p)+'<select data-place="'+i+'"><option value="">选择货位</option>'+shelves.map(z=>opt(z,'',name(z))).join('')+'</select><span>'+p.locations.map(name).join('、')+'</span></div>').join(''));
 d.onchange=e=>{const p=products[e.target.dataset.place],z=e.target.value;if(!z)return;
 p.locations=Array.from(new Set([...countedLocations(p),z]));stock.catalog.find(o=>o.id===p.id).locations=p.locations;stock.logs.unshift({id:p.id,mode:'location',time:new Date().toISOString(),zone:z});save();renderInventory();d.close()}
 }
 if(b.dataset.restore){ledgerReview=ledgerBatches()[Number(b.dataset.restore)];renderLedger()}
 if(b.id==='link-import'){
 const d=panel('载入库存链接','<p>仅支持允许跨站读取的 HTTPS 表格直链。确认预览后才会同步到扫码和差异对账。</p><input id="remote" placeholder="粘贴京东导出文件链接"><button id="load-url">载入预览</button><p id="result"></p>');
 $('load-url').onclick=async()=>{try{const u=new URL($('remote').value);if(u.protocol!=='https:')throw Error();$('result').textContent='正在读取…';const res=await fetch(u,{credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error();const blob=await res.blob();d.close();loadLedger(new File([blob],'链接导入.xlsx'))}catch{if(d.open)$('result').textContent='链接需要登录或禁止读取，请下载后使用导入表格。'}}
 }
});
if(page==='floor'&&$('barcode'))focus('barcode');
