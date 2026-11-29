import {normalizeBOQ,verifyBOQ,extractGeMReferences,reviewEvidence} from "./index.mjs";
const csv='id,description,quantity,unit\n001,"Sterile gauze, 10 cm",12,pack\n002,Examination gloves,5,box';
const items=normalizeBOQ(csv);
console.log(JSON.stringify({items,validation:verifyBOQ(items,2),references:extractGeMReferences("Example GEM/2026/B/12345"),evidence:reviewEvidence([{id:"r1",text:"Sterile gauze"}],[])},null,2));
