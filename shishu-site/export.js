'use strict';
/* 按图片 Excel 导出：毛重及后面的列不要，只留货号和门店会员价 */
const exportHeaders='商品类型|条码/简码|品名|库存|门店零售价(元)|平均进货价|售卖方式|系统末级品类|店内末级品类|款号|门店会员价(元)'.split('|');
async function writeTable(items,archive){
 const zip=new JSZip(),xml='<?xml version="1.0" encoding="UTF-8"?>',ns='http://schemas.openxmlformats.org/',doc=ns+'officeDocument/2006/relationships',sheet=ns+'spreadsheetml/2006/main';
 const add=(path,s)=>zip.file(path,xml+s);
 const rel=(path,type,to)=>add(path,'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+doc+'/'+type+'" Target="'+to+'"/></Relationships>');
 const ct='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 add('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="'+ct+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+ct+'worksheet+xml"/></Types>');
 rel('_rels/.rels','officeDocument','xl/workbook.xml');rel('xl/_rels/workbook.xml.rels','worksheet','worksheets/sheet1.xml');
 add('xl/workbook.xml','<workbook xmlns="'+sheet+'" xmlns:r="'+doc+'"><sheets><sheet name="库存" sheetId="1" r:id="rId1"/></sheets></workbook>');
 const rows=[archive?['类型',...exportHeaders,'差异','差异金额','差异成本','账面库存','异常标注','备注']:exportHeaders];
 items.forEach(o=>{
 const [kind,title,cat,exp,qty,price,cost,h,mark,note]=o.r;
 /* 旧数据 source 是 32 列：只取保留列，毛重(9,10)及图片以后丢掉，货号(11)会员价(12)留下 */
 const kept=o.source?.length>exportHeaders.length?[0,1,2,3,4,5,6,7,8,11,12].map(k=>o.source[k]??''):o.source??[];
 const line=Array.from({length:exportHeaders.length},(_,k)=>kept[k]??'');if(archive)line.unshift(kind);
 const off=archive?1:0;/* 差异导出首列多了「类型」，后面所有列整体右移一位 */
 line[off]||='标品';line[off+1]=o.code;line[off+2]=title;line[off+3]=qty??'';/* 差异导出库存列为本轮实盘，未盘留空；常规导出为实际库存。 */line[off+4]=price??'';line[off+5]=cost??'';line[off+8]=cat||line[off+8];line[off+9]||=o.id||'';if(o.memberPrice!=null)line[off+10]=o.memberPrice;
 const diff=kind==='未处理'?null:(qty??0)-(exp??0);
 if(archive)line.push(diff??'待定',diff==null?'待定':+(price*diff).toFixed(2),diff==null?'待定':+(cost*diff).toFixed(2),exp??'—',mark==='特别标注'?'特别标注':'',note);
 rows.push(line)
 });
 const esc=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const col=j=>(j>=26?'A':'')+String.fromCharCode(65+j%26);
 add('xl/worksheets/sheet1.xml','<worksheet xmlns="'+sheet+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+col(j)+(i+1)+'" '+(typeof v==='number'?'><v>'+v+'</v>':'t="inlineStr"><is><t>'+esc(v)+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData></worksheet>');
 const a=document.createElement('a');a.href=URL.createObjectURL(await zip.generateAsync({type:'blob',compression:'DEFLATE'}));a.download=archive?'拾数盘点-差异明细.xlsx':'拾数盘点-库存.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
document.addEventListener('click',e=>{if(e.target.closest('[data-export]')){const archive=!!document.querySelector('#desktop');writeTable(archive?round.items:stock.rounds.at(-1).items.map(o=>{const p=Stock.products.find(p=>p.id===o.id);if(!p)return o;const r=[...o.r];r[4]=Stock.totals(stock,p).amount;return {...o,r}}),archive)}});
