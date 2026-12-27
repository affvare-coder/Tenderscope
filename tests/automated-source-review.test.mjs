import test from 'node:test';
import assert from 'node:assert/strict';
import {officialScheduleCount} from '../ops/source-review/official-count.mjs';
import {readBidFields} from '../ops/source-review/eligibility.mjs';
const header='Item Number,Item Title,Item Description,Item Quantity,Unit of Measure\r\n';
const source=s=>new TextEncoder().encode(header+s);
test('count original CSV records with quoted breaks, rejecting gaps and broken records',()=>{
 assert.equal(officialScheduleCount(source('1,"Drug, pack","first\nsecond",12,each\r\n2,Drug,Description,1,piece')),2);
 for(const s of ['1,Drug,D,1,each\n3,Drug,D,1,each','1,"Drug,D,1,each','1,Drug,D,1,each\n1,Drug,D,1,each'])
  assert.equal(officialScheduleCount(source(s)),null);
});
test('withholds the schedule count for ambiguous headers or incomplete item rows', () => {
  const files = [
    'Item Number,Serial No,Item Title,Item Quantity\n1,99,Drug,2',
    'Item Number,Item Title,Item-Title,Item Quantity\n1,Drug,Other,2',
    'Item Number,Item Title,Item Quantity,Item-Quantity\n1,Drug,2,99',
    header + '1,Drug,D,2,each\n,,,,\n2,Syringe,D,3,each',
    header + '1," ",D,2,each',
    header + '1,Drug,D,,each',
  ];
  for (const file of files) assert.equal(officialScheduleCount(new TextEncoder().encode(file)), null, file);
  assert.equal(officialScheduleCount(source('1,Drug,D,2,each\r\n\r\n2,Syringe,D,3,each')), 2);
  assert.equal(officialScheduleCount(new TextEncoder().encode(
    'Item Quantity,Sr. No.,Item Title\r\n2,1,Drug')), 1);
});
test('commercial fields retain their source page and restrict affirmative flags to explicit wording',()=>{
 const token=(str,x,y)=>({str,transform:[0,0,0,0,x,y]});
 const facts=readBidFields([token('/Bid to RA enabled',130,630),token('No',276,630),
  token('/Evaluation Method',101,580),token('Total value wise evaluation',276,580)],2);
 assert.equal(facts.ra.quote,'No');assert.equal(facts.evaluation.page,2);assert.equal(facts.emd,undefined);
});

import {compareSchedule,compareSchedulePages,printedQuantityConversion} from '../ops/source-review/schedule-pdf.mjs';
const columns=['Item Number','Item Title','Item Description','Item Quantity','Unit of Measure','Consignee ID','Delivery Period (In number of days)'];
const glyph=(str,x,y,width=str.length*5)=>({str,transform:[1,0,0,1,x,y],width});
test('native technical schedule preserves split words and rejects quantity or missing text',()=>{
 const records=[columns,['1','ECG Electrodes','ECG Electrodes','2','Nos','Receiver A','15']];
 const header=['TECH SPECS: EQUIPMENT','Ser No','Items','Qty','A/U'].map((v,i)=>glyph(v,i*30,150));
 const body=[glyph('1',10,120),glyph('ECG E',60,120,25),glyph('lectrodes',85.1,120),glyph('2',240,120),glyph('Nos',290,120)];
 const result=compareSchedule([...header,...body],records);
 assert.equal(result[0].specification,'ECG Electrodes');
 assert.equal(result[0].delivery_days,'15');
 assert.equal(compareSchedule([...header,...body.slice(0,-1)],records),null);
 assert.equal(compareSchedule([...header,...body],[columns,[...records[1].slice(0,3),'3',...records[1].slice(4)]]),null);
});
test('printed CSV specification keeps buyer decimal points and flags conflicts',()=>{
 const longHeader=['Item','Number','Item Title','Item Description','Item','Quantity','Unit of','Measure','Consignee ID','Delivery Period (In','number of days)'];
 const positions=[8,8,60,155,255,255,305,305,360,420,420];
 const header=longHeader.map((v,i)=>glyph(v,positions[i],150));
 const row=['1','Film','Size 6.5x8.5','1','Nos','A','15'];
 const body=row.map((v,i)=>glyph(v,[8,60,155,255,305,360,420][i],120));
 const csv=[...row];csv[2]='Size 65x85';
 const result=compareSchedule([...header,...body],[columns,csv]);
 assert.equal(result[0].specification,'Size 6.5x8.5');
 assert.match(result[0].question,/different wording/);
 assert.equal(compareSchedule([...header,...body],[columns,row])[0].question,null);
});
test('centred PDF column headings can have left-aligned data cells',()=>{
 const heading=['Item','Number','Item Title','Item Description','Item','Quantity','Unit of','Measure','Consignee ID','Delivery Period (In','number of days)'];
 const labels=[51,42,153,313,460,450,511,507,578,690,695];
 const row=['1','Buyer item','Exact wording','10','Nos','Receiver A','20'];
 const tokens=heading.map((s,i)=>glyph(s,labels[i],570)).concat(row.map((s,i)=>glyph(s,[42,91,270,446,505,560,728][i],547)));
 const result=compareSchedule(tokens,[columns,row]);assert.equal(result[0].specification,'Exact wording');
});

test('printed quantity conversion requires an explicit unit and equivalent total',()=>{
 assert.deepEqual(printedQuantityConversion('02','Packet of 10 Burs','20','burs'),{
  buyer_quantity:'02',buyer_unit:'Packet of 10 Burs',csv_quantity:'20',csv_unit:'burs',units_per_pack:10,
 });
 assert.equal(printedQuantityConversion('75','Doz','900','No')?.units_per_pack,12);
 for(const args of [
  ['10','Packet','2000','No'],['2','Packet of 10','20','Nos'],
  ['2','Packet of 10 Burs','20','Nos'],['2','Pack of 10 pcs','21','pcs'],
  ['2','Pack of 10 or 20 pieces','20','pcs'],['2','Pack of 10 pcs each','20','pcs'],
  ['2','Pack of 10 mg','20','mg'],['7 5','Doz','900','No'],['2.5','Doz','30','No'],
  ['0','Doz','0','No'],['-2','Doz','24','No'],['1','Pack of 99999999999999999 pcs','99999999999999999','No'],
 ]){
  assert.equal(printedQuantityConversion(...args),null,args.join(' '));
 }
});

test('identified pack arithmetic stays provisional in a printed schedule',()=>{
 const headings=['Item','Number','Item Title','Item Description','Item','Quantity','Unit of','Measure','Consignee ID','Delivery Period (In','number of days)'];
 const positions=[8,8,60,155,255,255,305,305,430,510,510];
 const header=headings.map((v,i)=>glyph(v,positions[i],150));
 const buyer=['1','Diamond Burs','Straight burs','02','Packet of 10 Burs','A','15'];
 const csv=['1','Diamond Burs','Straight burs','20','burs','A','15'];
 const at=[8,60,155,255,305,430,510];
 const compare=(r,c=csv)=>compareSchedule([...header,...r.map((v,i)=>glyph(v,at[i],120))],[columns,c]);
 const [row]=compare(buyer);
 assert.equal(row.quantity,20);
 assert.equal(row.unit,'burs');
 assert.equal(row.specification,'Straight burs');
 assert.equal(row.quantity_conversion.units_per_pack,10);
 assert.match(row.question,/confirm the required pack and order unit/);
 assert.equal(compare([...buyer.slice(0,4),'Packet',...buyer.slice(5)]),null);
 const anotherName=[...buyer];anotherName[1]='Tapered Burs';
 assert.equal(compare(anotherName),null);
 const anotherConsignee=[...buyer];anotherConsignee[5]='B';
 assert.equal(compare(anotherConsignee),null);
 const differentWording=[...buyer];differentWording[2]='Straight burs with long shank';
 assert.match(compare(differentWording)[0].question,/different wording.*confirm the required pack and order unit/);
});

test('two-page recognized schedules bind each row to its actual PDF page',()=>{
 const header=['TECH SPECS: EQUIPMENT','Ser No','Items','Qty','A/U'].map((v,i)=>glyph(v,i*35,150));
 const make=(i,name,qty,y=120)=>[glyph(i,10,y),glyph(name,60,y),glyph(qty,240,y),glyph('Nos',290,y)];
 const records=[columns,['1','ECG Electrodes','ECG Electrodes','2','Nos','Receiver A','15'],['2','Gloves','Gloves','4','Nos','Receiver A','15'],['3','Masks','Masks','5','Nos','Receiver A','15']];
 const first=[...header,...make('1','ECG Electrodes','2'),...make('2','Gloves','4',90)];
 const next=[...header,...make('3','Masks','5')];
 const out=compareSchedulePages([first,next],records);
 assert.deepEqual(out.map(r=>[r.n,r.page,r.specification]),[['1',1,'ECG Electrodes'],['2',1,'Gloves'],['3',2,'Masks']]);
 assert.equal(compareSchedulePages([first],records),null,'missing page must block');
 assert.equal(compareSchedulePages([first,[...header,...make('2','Masks','5')]],records),null,'repeated ordinal must block');
 assert.equal(compareSchedulePages([first,next.slice(header.length)],records),null,'missing header must block');
 assert.equal(compareSchedulePages([first,[...header,...make('3','Masks','6')]],records),null,'quantity conflict must block');
 assert.equal(compareSchedulePages([first,next,next],records),null,'extra page must block');
 assert.equal(compareSchedule(first,records),null,'one-page method cannot certify a partial multi-page schedule');
});

test('Bareilly lancets keep the CSV units when a buyer packet has no printed size',()=>{
 const labels=['Item','Number','Item Title','Item Description','Item','Quantity','Unit of','Measure','Consignee ID','Delivery Period (In','number of days)'];
 const header=labels.map((v,i)=>glyph(v,[8,8,60,155,255,255,305,305,430,510,510][i],150));
 const csv=['84','Lancet','Lancet','2000','Nos','A','15'];
 const row=['84','Lancet','Lancet','10','Packet','A','15'];
 const buyer=row.map((v,i)=>glyph(v,[8,60,155,255,305,430,510][i],120));
 const compare=(tokens)=>compareSchedule([...header,...tokens],[columns,csv],{firstOrdinal:84});
 assert.equal(compare(buyer),null);
 const explicit=buyer.map((token,i)=>i===4?glyph('Packet of 200 Pieces',305,120):token);
 assert.equal(compare(explicit)?.[0].quantity_conversion.units_per_pack,200);
});
