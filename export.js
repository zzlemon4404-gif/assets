'use strict';
const exportHeaders='商品类型|条码/简码|商品名称|库存|门店零售价(元)|平均进货价|售卖方式|系统末级品类|店内末级品类|毛重|毛重|货号|门店会员价(元)|图片|商品品牌|生产日期|保质期（天）|产地|销售单位|规格|规格|长（mm）|宽（mm）|高（mm）|便利go零售价|美团零售价|是否参与积分|上架状态|商品档案来源|本月是否已盘点|最近盘点时间|供应商'.split('|');
async function writeTable(items,archive){
 const zip=new JSZip(),xml='<?xml version="1.0" encoding="UTF-8"?>',ns='http://schemas.openxmlformats.org/',doc=ns+'officeDocument/2006/relationships',sheet=ns+'spreadsheetml/2006/main';
 const add=(path,s)=>zip.file(path,xml+s);
 const rel=(path,type,to)=>add(path,'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+doc+'/'+type+'" Target="'+to+'"/></Relationships>');
 const ct='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 add('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="'+ct+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+ct+'worksheet+xml"/></Types>');
 rel('_rels/.rels','officeDocument','xl/workbook.xml');rel('xl/_rels/workbook.xml.rels','worksheet','worksheets/sheet1.xml');
 add('xl/workbook.xml','<workbook xmlns="'+sheet+'" xmlns:r="'+doc+'"><sheets><sheet name="库存" sheetId="1" r:id="rId1"/></sheets></workbook>');
 const rows=[archive?[...exportHeaders,'差异','差异金额','差异成本','账面库存','标记','备注','状态']:exportHeaders];
 items.forEach(o=>{
 const [kind,title,cat,exp,qty,price,cost,h,mark,note]=o.r,line=Array.from({length:32},(_,k)=>o.source?.[k]??'');
 line[0]||='标品';line[1]=o.code;line[2]=title;line[3]=qty??'';/* 库存列用账面库存，未盘留空 */line[4]=price??'';line[5]=cost??'';line[8]||=cat;line[11]||=o.id||'';
 const diff=['相符','盘盈','盘亏'].includes(kind)?qty-exp:null;
 if(archive)line.push(diff??'待定',diff==null?'待定':+(price*diff).toFixed(2),diff==null?'待定':+(cost*diff).toFixed(2),qty??'未盘',mark,note,kind==='相符'?'无需审核':o.done?'已审核':'待审核');
 rows.push(line)
 });
 const esc=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const col=j=>(j>=26?'A':'')+String.fromCharCode(65+j%26);
 add('xl/worksheets/sheet1.xml','<worksheet xmlns="'+sheet+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+col(j)+(i+1)+'" '+(typeof v==='number'?'><v>'+v+'</v>':'t="inlineStr"><is><t>'+esc(v)+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData></worksheet>');
 const a=document.createElement('a');a.href=URL.createObjectURL(await zip.generateAsync({type:'blob',compression:'DEFLATE'}));a.download=archive?'拾数盘点-差异明细.xlsx':'拾数盘点-库存.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
document.addEventListener('click',e=>{if(e.target.closest('[data-export]')){const archive=!!document.querySelector('#desktop');writeTable(archive?round.items:stock.rounds.at(-1).items,archive)}});
