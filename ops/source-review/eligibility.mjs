// GeM draws each left cell followed by its complete right cell. Read the
// original cell runs, including wrapped values, and require a known format.
const money=/(?:(?:₹|INR|Rs\.?)\s*)?(?:\d+|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d?(?:,\d{2})+,\d{3})(?:\.\d{1,2})?/i;
const rupees=new RegExp('^'+money.source+'$','i');
const percentage=/^(?:100(?:\.0+)?|[0-9]{1,2}(?:\.\d{1,4})?)\s*%$/;
const yesNo=/^(?:yes|no)$/i;
const raRule=/^(?:H\s*-?\s*1\s*[-‐‑–—:]?\s*Highest Priced Bid Elimination|50\s*%\s+Lowest Priced Technically Qualified Bidders)$/i;
const explicitFields=[
 ['bid_value',/^(?:Estimated Bid Value|Buyer Published Bid Value|Published Bid Value)(?: \(INR\)| INR)?$/i,rupees],
 ['emd_rate',/^(?:EMD|Earnest Money Deposit|Bid Security) (?:Percentage|Rate)(?: \(%\)| \(% of Estimated Bid Value\)| of Estimated Bid Value)?$/i,percentage],
 ['emd_required',/^(?:EMD|Earnest Money Deposit) Required$/i,yesNo],
 ['pac',/^(?:PAC(?: Bid| Required| Bid Enabled| Applicable)|Proprietary Article Certificate(?: Required| Applicable| Enabled)?)$/i,yesNo],
 ['pac',/^(?:Procurement Mode|Procurement Type|Bid Type|Type of Bid)$/i,/^(?:PAC(?: Bid)?|Non[- ]PAC(?: Bid)?|Proprietary Article Certificate(?: Bid)?)$/i],
 ['ra_rule',/^RA Qualification Rule$/i,raRule],
 ['ra_elimination',/^RA Qualification Rule$/i,raRule],
 ['ra_elimination',/^(?:RA|Reverse Auction) Elimination Rule$/i,/^(?:H\s*-?\s*1(?: Elimination)?|50\s*%\s+Elimination(?: Rule)?)$/i],
 ['ranking',/^(?:(?:Award|Price|Financial|Bid) Ranking(?: Basis| Rule)?|Basis of Award)$/i,/^(?:L\s*-?\s*1(?:\s*[-:]\s*Lowest (?:Priced|Evaluated)(?: Bid| Bidder)?)?|H\s*-?\s*1(?:\s*[-:]\s*Highest (?:Priced|Evaluated)(?: Bid| Bidder)?)?)$/i],
];
const headerLabel=s=>norm(s.replace(/[^A-Za-z0-9() /%–-]/g,' ').replace(/\s*\/\s*/g,' '));
const fields=[
 ['bidder',/Minimum Average Annual Turnover of the bidder/i,/^[\d,.]+\s*(?:Lakh|Lac|Crore|INR|Rupees)/i],
 ['oem',/OEM Average (?:Annual )?Turnover/i,/^[\d,.]+\s*(?:Lakh|Lac|Crore|INR|Rupees)/i],
 ['turnover_method',/Turnover eligibility criteria/i,/^(?:GeM verified turnover|To be verified by the buyer)/i],
 ['mse',/MSE Relaxation for Years of Experience/i,/^(?:No|Yes(?:\s*\|?\s*(?:Complete|Partial).*)?)$/i],
 ['startup',/Startup Relaxation for Years of Experience/i,/^(?:No|Yes(?:\s*\|?\s*(?:Complete|Partial).*)?)$/i],
 ['ra',/Bid to RA enabled/i,/^(?:Yes|No)$/i],
 ['evaluation',/Evaluation Method/i,/^(?:item|group|schedule|total)(?:\b|wise\b).*evaluation$/i],
 ['emd',/EMD Amount/i,rupees],
 ['epbg',/ePBG Percentage/i,/^\d+(?:\.\d+)?\s*%?$/i],
 ['mii',/MII Purchase Preference/i,/^(Yes|No)$/i],
 ['category',/Item Category/i,/^.{2,4000}$/s],
 ['total',/Total Quantity/i,/^\d[\d,]*(?:\.\d+)?$/]
];
const norm=s=>s.normalize('NFKC').replace(/\s+/g,' ').trim();
export function readBidFields(tokens,page,onConflict=()=>{}){
 const clean=tokens.filter(t=>t.str?.trim() && Number.isFinite(t.transform?.[4])&&t.transform[5]>30);
 const legacyAnchor=/\/\s*(?:Bid End Date\/Time|Evaluation Method|Bid to RA enabled|Total Quantity|EMD Amount)\s*$/i;
 const establishedAnchor=/^(?:Bid End Date Time|Evaluation Method|Bid to RA enabled|Total Quantity|EMD Amount)$/i;
 const found={}, conflict=new Set();
 const anchor=clean.findIndex(t=>legacyAnchor.test(t.str));
 let first=anchor<0?null:clean.slice(anchor+1,anchor+5).find(t=>t.transform[4]>clean[anchor].transform[4]+12 && /[a-z\d]/i.test(t.str) && !t.str.match(/[\u0900-\u097f]/));
 if(!first)for(let i=0;i<clean.length;i++){
  const left=clean[i],label=headerLabel(left.str);
  const exact=explicitFields.filter(([,re])=>re.test(label));
  if(left.transform[4]>=225 || !exact.length && !establishedAnchor.test(label))continue;
  const adjacent=clean[i+1];
  if(!adjacent || adjacent.transform[4]<230 || adjacent.transform[4]>345 || Math.abs(adjacent.transform[5]-left.transform[5])>8)continue;
  if(exact.length){
   const chunks=[];
   for(let j=i+1;j<Math.min(i+5,clean.length);j++){
    const t=clean[j];
    if(t.transform[4]<adjacent.transform[4]-5 || Math.abs(t.transform[5]-adjacent.transform[5])>8)break;
    chunks.push(t.str.trim());
   }
   if(!exact.some(([, ,valid])=>valid.test(chunks.join(' '))))continue;
  }
  first=adjacent;
  break;
 }
 if(!first)return found;
 const right=first.transform[4];if(right<230||right>345)return found;
 let left=[],value=[];
 function finish(){
  const label=headerLabel(left.map(t=>t.str).join(' '));
  // Footer overlays and the first-page bid number are drawn after the table.
  const base=value[0]?.transform[5];
  const cell=[];
  for(const t of value){
   if(base!==undefined && Math.abs(t.transform[5]-base)>140 || (cell.length && t.transform[5]>cell.at(-1).transform[5]+5))break;
   cell.push(t);
  }
  const quote=cell.map(t=>t.str.trim()).join(' ').trim();
  for(const [key,re,valid] of [...fields,...explicitFields]){
   const match=label.match(re);if(!match||!valid.test(quote)||quote.length>4000)continue;
   // Include the scope (experience alone vs experience and turnover).
   if(explicitFields.some(([k,rx])=>k===key&&rx===re) &&
      !left.some(t=>Math.abs(t.transform[5]-base)<=12))continue;
   const section=label.slice(match.index).trim();
   const value=key==='pac'?(/^(?:no$|non[- ])/i.test(quote)?'No':'Yes'):
    key==='ranking'?(/^[lL]/.test(quote)?'L1':'H1'):
    key==='ra_elimination'?(/^[hH]/.test(quote)?'H1 elimination':'50% lowest-priced shortlist'):quote;
   if(found[key] && norm(found[key].value).toLowerCase()!==norm(value).toLowerCase())conflict.add(key);
   else found[key]??={value,page,quote,section};
  }
 }
 for(const token of clean){
  if(token.transform[4]<right-5){if(value.length){finish();left=[];value=[];}left.push(token);}
  else value.push(token);
 }
 finish();
 for(const key of conflict){delete found[key];onConflict(key);}
 if(conflict.has('ra')||found.ra?.value.toLowerCase()==='no'){
  delete found.ra_rule;
  delete found.ra_elimination;
 }
 return found;
}
