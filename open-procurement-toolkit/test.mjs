import * as api from "./index.mjs";

function runTests(api){
  let count=0;
  const eq=(a,b)=>{count++;if(JSON.stringify(a)!==JSON.stringify(b))throw new Error("Mismatch: "+JSON.stringify(a)+" != "+JSON.stringify(b));};
  const throws=(f)=>{count++;let caught=false;try{f();}catch{caught=true;}if(!caught)throw new Error("Expected exception");};
  eq(api.parseCSV('\uFEFFid,description\r\n1,"A, B"\r\n2,"line 1\nline 2"\r\n3,"a ""quote"""'),[{id:"1",description:"A, B"},{id:"2",description:"line 1\nline 2"},{id:"3",description:'a "quote"'}]);
  throws(()=>api.parseCSV('id,id\n1,2'));
  throws(()=>api.parseCSV('id,desc\n1'));
  throws(()=>api.parseCSV('id,desc\n1,"abc'));
  throws(()=>api.parseCSV('id,desc\n1,"abc"x'));
  eq(api.parseCSV('id,desc\n1,\n\n'),[{id:"1",desc:""}]);
  const items=api.normalizeBOQ("Serial,Name,Qty,UOM\n001,Gauze,12,pack",{id:"serial",description:"name",quantity:"qty",unit:"uom"});
  eq(items,[{id:"001",description:"Gauze",quantity:12,unit:"pack",sourceRow:1}]);
  eq(api.verifyBOQ(items,1).status,"structurally_valid");
  eq(api.verifyBOQ(items).issues[0].code,"COUNT_UNVERIFIED");
  eq(api.verifyBOQ(items,2).issues[0].code,"COUNT_MISMATCH");
  eq(api.verifyBOQ([...items,...items],2).issues[0].code,"DUPLICATE_ID");
  eq(api.verifyBOQ(api.normalizeBOQ("id,description,quantity,unit\n1,Gauze,0,pack"),1).issues[0].code,"INVALID_QUANTITY");
  eq(api.normalizeBOQ("id,description,quantity,unit\n1,Gauze,0x10,pack")[0].quantity,null);
  eq(api.verifyBOQ([],1).status,"review_required");
  throws(()=>api.verifyBOQ(items,0));
  eq(api.extractGeMReferences("Ref: gem/2026/b/12345."),[{id:"GEM/2026/B/12345",offset:5}]);
  const req=[{id:"r1",text:"Sterile"}];
  eq(api.reviewEvidence(req,[])[0].status,"missing_evidence");
  eq(api.reviewEvidence(req,[{requirementId:"r1",source:"catalogue",locator:"p. 2",quote:"Sterile"}])[0].status,"evidence_available_for_review");
  eq(api.reviewEvidence(req,[{requirementId:"r1",source:"catalogue",quote:"Sterile"}])[0].status,"missing_evidence");
  throws(()=>api.reviewEvidence([...req,...req],[]));
  return count;
}
console.log(`${runTests(api)} assertions passed`);
