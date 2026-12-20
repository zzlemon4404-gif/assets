'use strict';

function inventoryHeader(rows){
  for(const [header,row] of rows.slice(0,25).entries()){
    const codeCol=row.findIndex(value=>['条码/简码','商品条码','条码'].includes(value));
    // 两列并存时始终选账面列，不能让列顺序改变对账基准。
    const headers=row.map(value=>String(value??'').split(/[（(]/)[0].trim());
    const book=['账面库存','账面库存数量','账面库存数','账面数量','账面数','账面','京东原库存','应有'];
    const general=['库存','现有库存','总库存数量','总库存数','总库存','库存数量'];
    const legacy=['实际库存数量','实际库存数','实际库存'];
    const qtyCol=[book,general,legacy].map(group=>headers.findIndex(value=>group.includes(value))).find(i=>i>=0)??-1;
    if(codeCol>=0&&qtyCol>=0)return {header,codeCol,qtyCol};
  }
  throw Error('表格需要有「条码」和「库存」两列，库存导入后记账面库存。');
}

async function readInventorySheet(file){
  if(!file.name.toLowerCase().endsWith('.xlsx')){
    const text=(await file.text()).replace(/^\uFEFF/,'').trim();
    const delimiter=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';
    return text.split(/\r?\n/).map(row=>row.split(new RegExp(delimiter+'(?=(?:[^"]*"[^"]*")*[^"]*$)')).map(cell=>cell.trim().replace(/^"|"$/g,'').replace(/""/g,'"')));
  }
  const zip=await JSZip.loadAsync(await file.arrayBuffer());
  let budget=16*1024*1024;
  async function xmlEntry(entry){
    budget-=entry._data.uncompressedSize;
    if(budget<0)throw Error('表格内容过大，请仅保留本次需要导入的库存明细。');
    const doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml');
    if(doc.getElementsByTagName('parsererror').length)throw Error('无法读取工作表，请重新保存 Excel 文件。');
    return doc;
  }
  const sharedEntry=zip.file('xl/sharedStrings.xml');
  const strings=sharedEntry?Array.from((await xmlEntry(sharedEntry)).getElementsByTagNameNS('*','si'),node=>node.textContent):[];
  const sheets=zip.file(/^xl\/worksheets\/sheet\d+\.xml$/);
  for(const sheet of sheets){
    const doc=await xmlEntry(sheet);
    const rows=Array.from(doc.getElementsByTagNameNS('*','row'),row=>{
      const values=[];
      for(const cell of row.getElementsByTagNameNS('*','c')){
        const letters=/^[A-Z]+/.exec(cell.getAttribute('r')||'')?.[0];
        if(!letters)continue;
        const col=[...letters].reduce((n,ch)=>26*n+ch.charCodeAt(0)-64,0)-1;
        if(col>255)continue;
        const type=cell.getAttribute('t'),raw=cell.getElementsByTagNameNS('*','v')[0]?.textContent??'';
        values[col]=type==='s'?strings[Number(raw)]?.trim():type==='inlineStr'?cell.textContent.trim():raw.trim();
      }
      return values;
    });
    try{inventoryHeader(rows);return rows;}catch{/* Continue to the next worksheet. */}
  }
  throw Error('工作簿中找不到包含「条码」和「库存」的工作表。');
}
