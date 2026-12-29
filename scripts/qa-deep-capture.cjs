const {chromium}=require('playwright');const fs=require('node:fs');const assert=require('node:assert/strict');
const base=process.env.KM_AUDIT_ORIGIN;const out='artifacts/visual-qa/deep-storefront-audit';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const report=[];
try{for(const width of [390,1440]){const c=await b.newContext({viewport:{width,height:900}});const p=await c.newPage();
await p.goto(base+'/?_vercel_share='+process.env.KM_PREVIEW_SHARE);
for(const path of ['/','/store/clothing','/store/shoes','/collections/tops','/collections/bottoms','/collections/shoes','/products/bone-box-tee','/products/concrete-chunky-low','/track-order','/bella','/lookbook','/account']){
const res=await p.goto(base+path);await p.waitForTimeout(300);
const state=await p.evaluate(()=>({title:document.title,h1:[...document.querySelectorAll('h1')].map(e=>e.textContent),overflow:document.documentElement.scrollWidth>innerWidth,images:[...document.images].filter(e=>e.getBoundingClientRect().width>0&&e.complete&&!e.naturalWidth).map(e=>e.getAttribute('src')),ctas:[...document.querySelectorAll('a,button,summary')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({text:(e.getAttribute('aria-label')||e.textContent).trim().slice(0,70),href:e.getAttribute('href')}))}));
report.push({width,path,status:res.status(),...state});
if(['/store/clothing','/store/shoes','/products/bone-box-tee','/products/concrete-chunky-low'].includes(path))await p.screenshot({path:out+'/'+path.replaceAll('/','-')+'-'+width+'.png',fullPage:true});
}
await c.close();console.log('CAPTURED',width);
}fs.writeFileSync(out+'/route-audit.json',JSON.stringify(report,null,2));console.log(report.map(r=>({width:r.width,path:r.path,status:r.status,overflow:r.overflow,broken:r.images.length,ctas:r.ctas.length})));
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
