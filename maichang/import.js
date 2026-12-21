/* 数据只含原始账面和顺序事件。实盘、异常及导出均从事件重算。 */
const Stock=(()=>{
const now=()=>new Date().toISOString()
const fmt=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'原表未记录'
const assert=(ok,t)=>{if(!ok)throw Error(t)}
const round=v=>Math.round((v+Number.EPSILON)*100)/100
const val=v=>v==null?'':String(v).trim()
const str=(v,len=512)=>typeof v==='string'&&v.length<=len
const num=x=>Number.isFinite(x)&&Math.abs(x)<=1e9
const amount=x=>num(x)&&Number.isInteger(x)&&x>=0
const fresh=(name,src,items,demo=false)=>({type:'shishu-v1',name,src,items,demo,log:[],created:now()})
function validate(s){
 assert(s?.type==='shishu-v1'&&str(s.name,120)&&s.name.trim()&&str(s.src)&&Array.isArray(s.items)&&s.items.length>0&&s.items.length<=30000&&Array.isArray(s.log)&&s.log.length<=300000,'无法识别备份，或数据量超出单次上限。')
 let ids=new Set()
 for(const i of s.items){
 assert(i&&str(i.id,120)&&i.id.trim()&&str(i.n)&&i.n&&str(i.spec)&&str(i.cat)&&str(i.note,1500)&&num(i.b)&&[i.price,i.cost].every(a=>a===null||num(a))&&(!i.color||/^#[a-f0-9]{6}$/i.test(i.color)),'商品信息不完整，请检查原文件。')
 assert(!ids.has(i.id),'条码 '+i.id+' 重复，请在原表核对后再导入。');ids.add(i.id)
 }
 for(const e of s.log)assert(e&&str(e.id,120)&&e.id.trim()&&(amount(e.q)||e.q===null)&&str(e.kind,32)&&(!e.t||str(e.t,64))&&(!e.memo||str(e.memo,512)),'存在无效的录入记录。')
 let obj=fresh(s.name,s.src,s.items,!!s.demo);obj.log=s.log
 return obj
}
function cell(z,r,c){
 if(!c)return ''
 const ce=z.getRow(r).getCell(c);let v=ce.value
 if(typeof v==='object'&&v){if(v.richText)return v.richText.map(t=>t.text).join('').trim();if(v.text)return val(v.text);v=v.result}
 return val(v)
}
function columns(z){
 if(!z)return
 for(let r=1;r<=Math.min(z.rowCount,12);r++){
 const h={};z.getRow(r).eachCell((c,j)=>{let n=cell(z,r,j).replace(/[\s（）()]/g,'');if(n)h[n]=j})
 const find=(...a)=>a.map(k=>h[k]).find(Boolean)
 const id=find('条码/简码','条码','商品条码'),n=find('商品名称','品名','商品名'),b=find('库存','账面数量','账面库存','账面数')
 if(id&&n&&b)return {r,id,n,b,brand:find('商品品牌','品牌'),price:find('售价','门店零售价元','门店零售价','零售价','零售价元'),cost:find('平均进货价','进货价','进货价元'),cat:find('品类','店内末级品类','分类'),cat2:find('系统末级品类'),note:find('备注'),spec:find('规格'),sku:find('款号','货号')}
 }
}
async function readExcel(buf,filename,XL){
 let wb=new XL.Workbook()
 try{await wb.xlsx.load(buf)}catch{throw Error('无法读取该文件，请检查是否为未加密的 .xlsx 工作簿。')}
 const z=wb.getWorksheet('账面库存')||wb.getWorksheet('导出商品详情')||wb.worksheets.find(a=>columns(a))
 const f=columns(z)
 assert(f,'表头需要条码、品名、账面数量。支持京东商品详情和原卖场盘点表。')
 assert(z.rowCount<=30012,'单次最多 30,000 个条码。')
 let items=[]
 for(let r=f.r+1;r<=z.rowCount;r++){
 const get=k=>cell(z,r,f[k])
 let id=get('id'),n=get('n'),b=get('b')
 if(!id&&!n&&!b)continue
 assert(id&&n&&b&&num(+b),'第 '+r+' 行缺少有效的条码、品名或库存。')
 const rawId=z.getRow(r).getCell(f.id)
 assert(!(typeof rawId.value==='number'&&id.length>15)&&!/^\d+(\.\d+)?e[+-]?\d+$/i.test(id),'第 '+r+' 行条码可能丢失精度，请改为文本后再导入。')
 if(typeof rawId.value==='number'&&/^0{2,}$/.test(rawId.numFmt||''))id=id.padStart(rawId.numFmt.length,'0')
 const money=k=>get(k)&&num(+get(k))?+get(k):null
 let note=get('note')
 if(!note&&(+b<0||!Number.isInteger(+b)||+b>=999))note='账面数量待核'
 if(!note&&id.length<12)note='短码待核'
 items.push({id,n,brand:get('brand'),b:+b,price:money('price'),cost:money('cost'),cat:get('cat')||get('cat2')||'未分类',sku:get('sku'),spec:get('spec'),note})
 }
 const s=fresh(filename.replace(/\.xlsx$/i,'').slice(0,80),filename,items)
 if(wb.getWorksheet('盘点总览')&&cell(wb.getWorksheet('盘点总览'),4,3).includes('演示数据'))s.demo=true
 let scans=wb.getWorksheet('扫码录入')
 if(scans){
 let header=0;for(let r=1;r<=Math.min(12,scans.rowCount);r++)if(cell(scans,r,1)==='条码'){header=r;break}
 assert(header,'扫码表第一列应为条码。')
 const qty=cell(scans,header,2)
 assert(!qty||qty==='累计次数','扫码表无法按逐件扫描识别，请先核实数量列。')
 for(let r=header+1;r<=scans.rowCount;r++){
 const id=cell(scans,r,1);if(id)s.log.push({id,q:1,kind:'原表扫码',t:null,memo:'扫码录入第 '+r+' 行'})
 }
 }
 const saved=wb.getWorksheet('扫码记录')
 if(!scans&&saved&&cell(saved,1,1)==='拾数盘点 · 扫码记录'){
 for(let r=4;r<=saved.rowCount;r++){let id=cell(saved,r,3);if(id){let q=cell(saved,r,7);s.log.push({id,kind:'报表恢复',q:q===''?null:+q,t:null,memo:cell(saved,r,2)+' '+cell(saved,r,5)})}}
 }
 return validate(s)
}
return {fmt,now,validate,readExcel,round}
})()
if(typeof module!=='undefined')module.exports=Stock
