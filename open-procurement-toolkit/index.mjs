export function parseCSV(input) {
  if (typeof input !== "string") throw new TypeError("CSV must be text");
  const s=input.replace(/^\uFEFF/,""); const rows=[]; let row=[], field="", state="start";
  const endField=()=>{row.push(field);field="";state="start";};
  const endRow=()=>{endField();if(row.some(v=>v.trim()!==""))rows.push(row);row=[];};
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(state==="quoted"){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else state="closed";}else field+=c;continue;}
    if(c===","){endField();continue;}
    if(c==="\n"||c==="\r"){if(c==="\r"&&s[i+1]==="\n")i++;endRow();continue;}
    if(state==="closed")throw new Error("Unexpected character after closing quote");
    if(c==='"'){if(state!=="start")throw new Error("Unexpected quote");state="quoted";continue;}
    field+=c;state="plain";
  }
  if(state==="quoted")throw new Error("Unclosed quoted field");
  if(row.length||field||state==="closed")endRow();
  if(!rows.length)throw new Error("Missing CSV header");
  const keys=rows.shift().map(x=>x.trim().toLowerCase());
  if(keys.some(k=>!k)||new Set(keys).size!==keys.length)throw new Error("Blank or duplicate header");
  return rows.map((r,i)=>{if(r.length!==keys.length)throw new Error("Column mismatch at data row "+(i+1));return Object.fromEntries(keys.map((k,j)=>[k,r[j].trim()]));});
}

export function normalizeBOQ(csv, mapping={id:"id",description:"description",quantity:"quantity",unit:"unit"}) {
  const rows=parseCSV(csv);
  const value=(r,key)=>typeof mapping[key]==="string"?r[mapping[key].trim().toLowerCase()]??"":"";
  return rows.map((r,i)=>{const raw=value(r,"quantity");const n=/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw)?Number(raw):null;return {id:value(r,"id"),description:value(r,"description"),quantity:Number.isFinite(n)?n:null,unit:value(r,"unit"),sourceRow:i+1};});
}

export function verifyBOQ(items, expectedCount) {
  if(!Array.isArray(items))throw new TypeError("Items must be an array");
  if(expectedCount!==undefined&&(!Number.isSafeInteger(expectedCount)||expectedCount<1))throw new TypeError("Expected count must be a positive integer");
  const issues=[],seen=new Set();
  if(!items.length)issues.push({code:"EMPTY_BOQ"});
  if(expectedCount===undefined)issues.push({code:"COUNT_UNVERIFIED"});
  else if(items.length!==expectedCount)issues.push({code:"COUNT_MISMATCH",expected:expectedCount,actual:items.length});
  for(const [i,item] of items.entries()){
    const row=i+1;
    if(typeof item.id!=="string"||!item.id.trim())issues.push({code:"MISSING_ID",row});
    else {const id=item.id.trim();if(seen.has(id))issues.push({code:"DUPLICATE_ID",row,id});seen.add(id);}
    if(typeof item.description!=="string"||!item.description.trim())issues.push({code:"MISSING_DESCRIPTION",row});
    if(typeof item.quantity!=="number"||!Number.isFinite(item.quantity)||item.quantity<=0)issues.push({code:"INVALID_QUANTITY",row});
    if(typeof item.unit!=="string"||!item.unit.trim())issues.push({code:"MISSING_UNIT",row});
  }
  return {status:issues.length?"review_required":"structurally_valid",count:items.length,issues};
}

export function extractGeMReferences(text) {
  if(typeof text!=="string")throw new TypeError("Expected extracted document text");
  return [...text.matchAll(/\bGEM\/(\d{4})\/B\/(\d+)\b/gi)].map(m=>({id:m[0].toUpperCase(),offset:m.index}));
}

export function reviewEvidence(requirements,evidence) {
  if(!Array.isArray(requirements)||!Array.isArray(evidence))throw new TypeError("Expected arrays");
  const ids=new Set();
  return requirements.map(r=>{
    if(typeof r.id!=="string"||!r.id.trim()||ids.has(r.id)||typeof r.text!=="string"||!r.text.trim())throw new Error("Requirements need unique IDs and nonempty text");
    ids.add(r.id);
    const matches=evidence.filter(e=>e.requirementId===r.id&&typeof e.source==="string"&&e.source.trim()&&typeof e.locator==="string"&&e.locator.trim()&&typeof e.quote==="string"&&e.quote.trim());
    return {requirementId:r.id,requirement:r.text,status:matches.length?"evidence_available_for_review":"missing_evidence",evidence:matches.map(e=>({source:e.source,locator:e.locator,quote:e.quote}))};
  });
}
