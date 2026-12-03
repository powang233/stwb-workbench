import fs from 'node:fs';
const rows=fs.readFileSync('benchmarks/gold-corpus/samples.jsonl','utf8').trim().split(/\r?\n/u).filter(Boolean).map(JSON.parse);
const tags=new Map();for(const row of rows)for(const tag of row.tags||[])tags.set(tag,(tags.get(tag)||0)+1);
const requirements={
  'optional-omitted':1,'optional-extra':1,'reordered':2,'nested':3,
  'placeholder':3,'protected-integrity':2,'mixed-language':3,
  'duplicate':2,'parameter-negative':2,'resource-path':3,
  'command-only':2,'comment':2,'plain-text':2
};
const failures=[];for(const [tag,min] of Object.entries(requirements)){const actual=tags.get(tag)||0;if(actual<min)failures.push(`${tag}: ${actual} < ${min}`)}
const classes={};for(const row of rows)classes[row.expected]=(classes[row.expected]||0)+1;
for(const klass of ['TEXT','COMMAND','RESOURCE','ENTITY','COMMENT','AMBIGUOUS'])if(!classes[klass])failures.push(`missing class ${klass}`);
const report={schema:'stwb.gold-coverage.v1',ok:failures.length===0,samples:rows.length,documents:new Set(rows.map(x=>`${x.project}:${x.documentId}`)).size,requirements,classes,tags:Object.fromEntries([...tags].sort()),failures};
fs.mkdirSync('verify-results',{recursive:true});fs.writeFileSync('verify-results/gold-coverage.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(failures.length)process.exit(1);