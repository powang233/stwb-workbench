const [major]=process.versions.node.split(".").map(Number);
const failures=[];
if(major<20||major>=25)failures.push(`Node ${process.version} 不在支持范围 >=20 <25`);
if(typeof TextEncoder!=="function")failures.push("缺少 TextEncoder");
if(typeof structuredClone!=="function")failures.push("缺少 structuredClone");
if(typeof crypto!=="object")failures.push("缺少全局 crypto");
if(failures.length){console.error(failures.join("\n"));process.exit(1)}
console.log(JSON.stringify({ok:true,node:process.version,platform:process.platform,arch:process.arch},null,2));
