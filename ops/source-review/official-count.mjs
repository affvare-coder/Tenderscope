// Independent record check on the original GeM CSV bytes. The product parser
// can discard a row, so its output array is never the official denominator.
export function officialScheduleCount(bytes) {
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/^\uFEFF/,'');
 const field=/(?:"((?:[^"]|"")*)"|([^"\r\n,]*))(,|\r\n|\r|\n|$)/gy;
 let offset=0, cells=[], columns=null, numberIndex=-1, titleIndex=-1, quantityIndex=-1, count=0;
 while(offset<text.length) {
  field.lastIndex=offset;
  const match=field.exec(text);
  if(!match || field.lastIndex<=offset)return null;
  offset=field.lastIndex;
  cells.push((match[1]??match[2]).replaceAll('""','"').trim());
  if(match[3]===',')continue;
  // A blank physical line is harmless. A CSV record made of empty
  // fields still has to pass the schedule row checks.
  if(cells.length!==1 || cells[0] || match[1]!==undefined){
   if(!columns){
    columns=cells.map(v=>{
     const name=v.toLowerCase().replace(/[^a-z0-9]/g,'');
     return name==='serialno'||name==='srno'?'itemnumber':name;
    });
    const required=['itemnumber','itemtitle','itemquantity'];
    if(required.some(name=>columns.indexOf(name)<0||columns.indexOf(name)!==columns.lastIndexOf(name)))return null;
    [numberIndex,titleIndex,quantityIndex]=required.map(name=>columns.indexOf(name));
   }else{
    if(cells.length!==columns.length || cells[numberIndex]!==String(count+1)
      || !cells[titleIndex] || !cells[quantityIndex])return null;
    count++;
   }
  }
  cells=[];
 }
 return count>0 && !cells.length?count:null;
}
