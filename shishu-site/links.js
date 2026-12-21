'use strict';
function defaultArea(cat){const t=String(cat||'');return /鞋/.test(t)?'shoes':/服装|男装|女装|童装|裤|裙|紧身衣/.test(t)?'apparel':/包/.test(t)?'bags':'racket'}
function groupOf(value){
 const t=String(value||'');
 /* 只归到账面已有的品类，认不出留空待选，不编新品类 */
 return autoCategoryByName(t)||stockCategories().find(c=>c===t)||stockCategories().find(c=>t.includes(c))||''
}
function parseImport(matrix,header,codeCol,qtyCol,name){
 const heads=matrix[header].map(h=>String(h||'').split(/[（(]/)[0].trim());
 const values={},catalog=[],seen=new Set(),errors=[];
 matrix.slice(header+1).forEach((row,i)=>{
  if(!row.some(v=>String(v??'').trim()))return;
  const val=(...names)=>names.map(h=>String(row[heads.indexOf(h)]??'').trim()).find(Boolean);
  const code=String(row[codeCol]??'').trim(),raw=String(row[qtyCol]??'').trim(),actual=Number(raw);
  const prior=Stock.match(code),title=val('商品名称','品名','商品名')||prior?.name;
  const retail=Number(val('门店零售价','零售价','销售价')??prior?.retail),cost=Number(val('平均进货价','进货价')??prior?.cost);
  const memberRaw=val('门店会员价','会员价');const memberPrice=memberRaw==null||memberRaw===''?(prior?.memberPrice??null):Number(memberRaw);
  const error=!/^[a-zA-Z0-9._-]{4,40}$/.test(code)||/^9{3,}$/.test(code)?'条码不全或占位码':seen.has(code)?'条码重复':!raw||!Number.isSafeInteger(actual)||actual<0||actual===999?'库存缺失、负数或 999 占位':!title?'缺少品名':![retail,cost].every(v=>Number.isFinite(v)&&v>=0)?'请核对零售价和进货价':'';
  if(error){errors.push('第 '+(header+i+2)+' 行 · '+code+' · '+error);return}
  seen.add(code);
  /* 品类跟着账面库存分：店内末级品类原样存入，没有退系统末级/品类列；账面空着就空着，显示未填品类，不按品名猜、不编其他 */
  const storeCategory=val('店内末级品类');
  const category=(storeCategory||val('系统末级品类','品类')||'').trim();
  const id=prior?.id||'SKU-'+code;
  values[id]=actual;
  /* 毛重及后面的列不要（图片等不存），只留货号和门店会员价 */
  const source=exportHeaders.map(h=>row[heads.indexOf(h.split(/[（(]/)[0])]??'');
  catalog.push({name:title,code,category,categoryPath:categoryLevels(category),retail,cost,memberPrice:Number.isFinite(memberPrice)&&memberPrice>=0?memberPrice:null,style:val('款号','货号')||'',ledgerNote:val('备注')||'',id,expected:actual,actual,locations:prior?.locations||[defaultArea(category)],source})
 });
 if(!catalog.length&&!errors.length)errors.push('未找到商品');
 return {values,catalog,errors,name}
}
function panel(label,html){
 const d=document.createElement('dialog');d.className='aux';d.innerHTML='<div class="dialog-head"><h2>'+label+'</h2><button type="button">关闭</button></div>'+html;document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();return d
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
  if(retailM)f.retail=retailM[1];else if(price)f.retail=price;
  if(costM)f.cost=costM[1];
  f.category=groupOf((title||str)+' '+(f.name||''));
  syncScanFields();markScanDirty();
  scanTip('已填到右边，请核对后点保存');
  return true;
}
function scanTalk(){
  const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Rec){scanTip('当前浏览器不支持语音识别，请用输入法听写或在右边填写');return;}
  const rec=new Rec();rec.lang='zh-CN';rec.interimResults=false;
  rec.onresult=e=>{const text=e.results?.[0]?.[0]?.transcript||'';if(text)parseScanWords(text);else scanTip('没听清，请再说一次');};
  rec.onerror=()=>scanTip('语音不可用，请用输入法听写或在右边填写');
  try{rec.start();scanTip('正在听…说品牌、品名、价格');}
  catch{scanTip('语音启动失败，请用输入法听写或在右边填写');}
}
let scanPhotoObjectUrl='';
function setScanPreview(url,isObject=false){
  if(scanPhotoObjectUrl&&scanPhotoObjectUrl!==url)URL.revokeObjectURL(scanPhotoObjectUrl);
  scanPhotoObjectUrl=isObject?url:'';
  window.__scanPhotoPreview=url||'';
  const preview=$('scan-photo-preview');
  if(preview){if(url){preview.src=url;preview.hidden=false;}else preview.hidden=true;}
}
async function detectScanImage(source){
  let text='',code='';
  try{
    if('TextDetector' in window){
      const hits=await new TextDetector().detect(source);
      text=hits.map(h=>h.rawValue).filter(Boolean).join(' ');
    }
  }catch{text='';}
  try{
    if('BarcodeDetector' in window){
      const hits=await new BarcodeDetector().detect(source);
      code=hits[0]?.rawValue?.trim()||'';
    }
  }catch{code='';}
  return {text,code,supported:('TextDetector' in window)||('BarcodeDetector' in window)};
}
function applyScanPhotoResult({text,code,supported}){
  if(text)parseScanWords(text);
  if(code&&code!==missing&&!draft){
    beginScan(code);
    if(text){parseScanWords(text);scanTip('已识别条码和标签文字，请核对右边信息后保存');}
    else if(missing)scanTip('已识别条码，但没识别出标签文字，请对照照片在右边填写');
    else scanTip('已识别条码，请核对右边信息后保存');
    return;
  }
  if(text&&code)scanTip('已识别标签文字和条码，请核对右边信息后保存');
  else if(text)scanTip('已填到右边，请核对后保存');
  else if(code)scanTip('已识别条码，请核对右边信息后保存');
  else scanTip(supported?'这张图没识别出条码和标签文字，请对照照片在右边填写':'当前浏览器不支持图片识别，请对照照片在右边填写');
}
async function scanPhoto(file){
  if(!file)return;
  if(file.type&&!file.type.startsWith('image/')){scanTip('拖进来的不是图片，请拖标签照片进来');return;}
  setScanPreview(URL.createObjectURL(file),true);
  scanTip('已收到图片，正在自动识别…');
  let bitmap=null;
  try{bitmap=await createImageBitmap(file);}catch{bitmap=null;}
  if(!bitmap){scanTip('这张图片打不开，请换一张，或对照预览在右边填写');return;}
  try{applyScanPhotoResult(await detectScanImage(bitmap));}
  finally{bitmap.close?.();}
}
async function scanPhotoUrl(url){
  if(!/^(https?:|data:image\/|blob:)/i.test(url)){scanTip('没收到图片，请把标签照片拖进来');return;}
  setScanPreview(url);
  scanTip('已收到网页图片，正在自动识别…');
  try{
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok)throw new Error('fetch failed');
    const blob=await res.blob();
    if(blob.type&&!blob.type.startsWith('image/'))throw new Error('not image');
    await scanPhoto(blob);
    return;
  }catch{/* 网站不让跨站读原图时，再试直接加载图片识别 */}
  try{
    const img=new Image();
    img.crossOrigin='anonymous';
    img.src=url;
    await img.decode();
    const result=await detectScanImage(img);
    if(result.text||result.code){applyScanPhotoResult(result);return;}
    throw new Error('unreadable');
  }catch{
    setScanPreview(url);
    scanTip('网页图片原图读不到，已显示预览：请对照预览在右边填写，或把图片另存、截图后拖进来自动识别');
  }
}
function storeSku(){
  const code=missing,f=ensureScanEdit();
  if($('unknown-name'))f.name=$('unknown-name').value;
  if($('unknown-category'))f.category=$('unknown-category').value;
  if($('unknown-retail'))f.retail=$('unknown-retail').value;
  if($('unknown-cost'))f.cost=$('unknown-cost').value;
  if(!/^[a-zA-Z0-9._-]{1,40}$/.test(code))return flash('请核对条码',true);
  const n=Stock.quantity($('missing-qty')?.value);
  const retail=Number(f.retail),cost=f.cost===''?null:Number(f.cost);
  if(!n||!String(f.name).trim()||f.retail===''||!Number.isFinite(retail)||retail<0||(cost!==null&&(!Number.isFinite(cost)||cost<0))){
    scanTip('请核对品名、件数和零售价（进货价可不填）');return;
  }
  const id='SKU-'+code;
  const pendingMeta=stock.pending.find(u=>u.code===code)||{};
  const chosenCategory=f.category||pendingMeta.category||autoCategoryByName(f.name)||'';
  if(!chosenCategory){scanTip('请先选品类（从账面品类里选），补完名字品类价格才是新补录');$('unknown-category')?.focus();return;}
  const p={id,code,brand:String(f.brand).trim(),scanName:String(f.name).trim(),style:'',
    name:[f.brand,f.name].map(v=>String(v||'').trim()).filter(Boolean).join(' '),
    retail,cost,expected:null,category:chosenCategory,locations:[defaultArea(chosenCategory)]};
  const prev=stock.pending.find(u=>u.code===code)?.qty||0;
  if(n>99999){scanTip('件数超出范围，请核对');return;}
  stock.pending=stock.pending.filter(u=>u.code!==code);
  products.push(p);stock.catalog.push(p);
  stock.productCategories??={};stock.productCategories[id]=p.category;if(pendingMeta.note){stock.productNotes??={};stock.productNotes[id]=pendingMeta.note;}
  if(stock.ledger)Stock.recordRoundScan(stock,id,n);else Stock.recordUnassigned(stock,id,n,'scan');
  stock.logs.unshift({id,mode:'note',from:'陌生商品建档',to:p.name+' · '+code+' · 零售 '+retail+' · 进货 '+(cost??'未填'),time:new Date().toISOString()});
  for(const row of stock.scanRows??[])if(row.code===code&&row.unknown){row.name=p.name;row.category=p.category;row.note=pendingMeta.note||row.note||'';row.unknown=false;row.book=null;}
  missing='';resetScanEdit();save();renderScanner();renderFloor();focus('barcode');
  flash('已补录为真实商品「'+p.name+'」，标签新补录，已计入本轮，差异页按陌生商品列出');
}
function quickCreate(auto=false){
  if(auto)scanTalk();
  else document.querySelector('[data-scan-field="name"]')?.focus();
}
/* 图片拖到扫码台（或第一页）松手自动识别：认文件，也认微信/网页拖来的图片链接 */
function scanDropHost(e){
  if(page!=='scan')return null;
  return e.target.closest?.('#scanner')||e.target.closest?.('#scan')||null;
}
function isImageDrag(e){
  const types=[...(e.dataTransfer?.types||[])];
  return types.includes('Files')||types.includes('text/uri-list')||types.includes('text/html');
}
function clearScanDropMark(){
  $('scanner')?.classList.remove('scan-drop-active');
  $('stage')?.classList.remove('scan-drop-active');
}
function markScanDrop(e){
  clearScanDropMark();
  const host=scannerOpen?$('scanner'):$('stage');
  host?.classList.add('scan-drop-active');
  if(scannerOpen)scanTip('松手自动识别这张图片');
}
function ensureScannerForPhoto(){
  if(page!=='scan')return false;
  if(!$('scanner').childElementCount)renderScanner();
  $('scanner').scrollIntoView({block:'nearest',behavior:'smooth'});
  return true;
}
function droppedImage(dt){
  const files=[...(dt?.files||[])];
  const file=files.find(f=>f.type.startsWith('image/'))||files[0];
  if(file)return {file};
  for(const item of dt?.items||[]){
    if(item.kind==='file'&&item.type.startsWith('image/')){
      const f=item.getAsFile();
      if(f)return {file:f};
    }
  }
  const uri=(dt?.getData('text/uri-list')||'').split(/\r?\n/).map(v=>v.trim()).find(v=>v&&!v.startsWith('#'));
  if(uri)return {url:uri};
  const html=dt?.getData('text/html')||'';
  const src=html.match(/<img[^>]+src\s*=\s*["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g,'&');
  if(src)return {url:src};
  const plain=(dt?.getData('text/plain')||'').trim();
  if(/^https?:\/\/\S+$/i.test(plain))return {url:plain};
  return {};
}
document.addEventListener('dragenter',e=>{
  if(!scanDropHost(e)||!isImageDrag(e))return;
  e.preventDefault();markScanDrop(e);
});
document.addEventListener('dragover',e=>{
  if(!scanDropHost(e)||!isImageDrag(e))return;
  e.preventDefault();
  if(e.dataTransfer)e.dataTransfer.dropEffect='copy';
  markScanDrop(e);
});
document.addEventListener('dragleave',e=>{
  if(!e.relatedTarget||!scanDropHost({target:e.relatedTarget}))clearScanDropMark();
});
document.addEventListener('dragend',clearScanDropMark);
document.addEventListener('drop',e=>{
  if(!scanDropHost(e))return;
  e.preventDefault();
  clearScanDropMark();
  if(!ensureScannerForPhoto())return;
  const {file,url}=droppedImage(e.dataTransfer);
  if(file)scanPhoto(file);
  else if(url)scanPhotoUrl(url);
  else scanTip('没收到图片，请把标签照片拖到扫码台松手');
});
document.addEventListener('paste',e=>{
  if(page!=='scan')return;
  const file=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith('image/'));
  if(!file)return;
  e.preventDefault();
  if(ensureScannerForPhoto())scanPhoto(file);
});
document.addEventListener('change',e=>{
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
 const d=panel('商品货位对应','<p>已有账面库存的货位请通过移动调整。</p>'+products.map((p,i)=>'<div class="entry">'+title(p)+'<select data-place="'+i+'"><option value="">选择货位</option>'+shelves.map(z=>opt(z,'',name(z))).join('')+'</select><span>'+p.locations.map(name).join('、')+'</span></div>').join(''));
 d.onchange=e=>{const p=products[e.target.dataset.place],z=e.target.value;if(!z)return;
 p.locations=Array.from(new Set([...countedLocations(p),z]));stock.catalog.find(o=>o.id===p.id).locations=p.locations;stock.logs.unshift({id:p.id,mode:'location',time:new Date().toISOString(),zone:z});save();renderInventory();d.close()}
 }
 if(b.dataset.restore){if(typeof ledgerEditable==='function'&&!ledgerEditable()){flash('当前是仅查看，切到「可更改」后再改。',true);return}ledgerReview=ledgerBatches()[Number(b.dataset.restore)];renderLedger()}
 if(b.id==='link-import'){
 if(typeof ledgerEditable==='function'&&!ledgerEditable()){flash('当前是仅查看，切到「可更改」后再改。',true);return}
 const d=panel('载入表格链接','<p>京东链接不做自动登录，Excel 导入是主路。仅支持允许跨站读取的 HTTPS 表格直链；导入数量直接记账面库存，差异页对比实际库存。</p><input id="remote" placeholder="粘贴京东导出文件链接"><button id="load-url">载入预览</button><p id="result"></p>');
 $('load-url').onclick=async()=>{try{const u=new URL($('remote').value);if(u.protocol!=='https:')throw Error();$('result').textContent='正在读取…';const res=await fetch(u,{credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error();const blob=await res.blob();d.close();loadLedger(new File([blob],'链接导入.xlsx'))}catch{if(d.open)$('result').textContent='链接需要登录或禁止读取，请下载后使用导入表格。'}}
 }
});
if(page==='scan'&&$('barcode'))focus('barcode');
