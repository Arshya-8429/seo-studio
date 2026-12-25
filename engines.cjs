'use strict';
const {fs,path,rt,root,priv,data,cache,tmp,state,chrome,ext,random,write,read,run,launch,delay,PORT,WP,url}=require('./base.cjs');
const dns=require('node:dns/promises'),net=require('node:net');
const {chromium}=require('playwright-core'),robots=require('robots-parser');
const react=require('react'),render=require('react-dom/server').renderToStaticMarkup,seo=require('next-seo');
const lychee=path.join(rt,'lychee/lychee-x86_64-pc-windows-msvc/lychee.exe');
const lhci=path.join(root,'node_modules/@lhci/cli/src/cli.js');
const vitals=path.join(root,'node_modules/web-vitals/dist/web-vitals.iife.js');
const {chromeFlags}=require('./base.cjs');
const demo=url(PORT)+'/sample/';
const allow=u=>[url(WP.rank),url(WP.yoast)].includes(u.origin)||u.origin===url(PORT)&&u.pathname.startsWith('/sample/');
const refuse=new net.BlockList();
for(const [ip,cidr] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.168.0.0',16],['198.18.0.0',15],['224.0.0.0',3]])refuse.addSubnet(ip,cidr);
for(const [ip,n] of [['::',128],['::1',128],['fc00::',7],['fe80::',10],['ff00::',8]])refuse.addSubnet(ip,n,'ipv6');
function web(raw,internal=false){
 let u;try{u=new URL(String(raw).trim())}catch{throw Error('نشانی کامل صفحه را با https وارد کنید.')}
 if(u.username||u.password||raw.length>2048||(!['http:','https:'].includes(u.protocol)))throw Error('نشانی وب نامعتبر است.');
 if(!(internal&&allow(u))&&(u.port||!u.hostname.includes('.')||/(\.local|\.localhost|\.internal)$/i.test(u.hostname)||net.isIP(u.hostname)))throw Error('فقط دامنهٔ عمومی وب یا نمونهٔ محلی برنامه قابل استفاده است.');
 u.hash='';return u;
}
async function publicUrl(raw){
 const u=web(raw,true);if(allow(u))return u;
 const addrs=await dns.lookup(u.hostname,{all:true});
 if(!addrs.length||addrs.some(x=>refuse.check(x.address,x.family===6?'ipv6':'ipv4')))throw Error('نشانی شبکهٔ خصوصی مجاز نیست.');
 return u
}
async function crawlPolicy(u){
 if(allow(u))return null;
 const address=u.origin+'/robots.txt';
 let r,location=address;
 for(let n=0;n<5;n++){
  r=await fetch(location,{redirect:'manual',signal:AbortSignal.timeout(14000),headers:{'user-agent':'SEOStudio/1.0'}});
  if(![301,302,303,307,308].includes(r.status)||!r.headers.get('location'))break;
  const next=await publicUrl(new URL(r.headers.get('location'),location).href);
  if(allow(next)||next.hostname.replace(/^www\./,'')!==u.hostname.replace(/^www\./,'')||next.protocol==='http:'&&new URL(location).protocol==='https:')throw Error('مقصد انتقال robots.txt را بررسی کنید.');
  location=next.href;
 }
 if(r.status===404||r.status===410)return null;
 if(!r.ok||r.status===429)throw Error('دریافت قوانین robots.txt ناموفق بود، کد '+r.status);
 const rule=robots(address,(await r.text()).slice(0,512000));
 if(rule.isAllowed(u.href,'SEOStudio')===false)throw Error('robots.txt اجازهٔ بررسی این مسیر را نمی‌دهد.');
 return rule;
}
async function inspect(target){
 const local=allow(target),folder=path.join(cache,'scanner');
 const hasSilo=fs.existsSync(path.join(ext,'manifest.json'));
 const extensionArgs=hasSilo?['--disable-extensions-except='+ext,'--load-extension='+ext]:[];
 const context=await chromium.launchPersistentContext(folder,{
  executablePath:chrome,headless:true,channel:'chromium',acceptDownloads:false,locale:'fa-IR',
  viewport:{width:412,height:860},isMobile:true,hasTouch:true,deviceScaleFactor:1.75,
  args:[...chromeFlags,...extensionArgs,'--disable-notifications','--no-default-browser-check']
 });
 try{
  const sw=hasSilo?(context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:15000})):null;
  if(sw&&!sw.url().startsWith('chrome-extension://'))throw Error('Silo در نمایهٔ بررسی باز نشد.');
  const p=context.pages()[0]||await context.newPage();
  const checked=new Map();
  await context.route('**/*',async r=>{
   try{
    const req=r.request(),raw=req.url();
    if(/^(data|chrome-extension|blob):/.test(raw))return r.continue();
    if(!['GET','HEAD','OPTIONS'].includes(req.method()))return r.abort();
    const u=new URL(raw);
    if(local&&!allow(u))return r.abort();
    if(!local){
     if(allow(u))return r.abort();
     if(!checked.has(u.origin))checked.set(u.origin,publicUrl(u.origin));
     await checked.get(u.origin);
    }
    await r.continue()
   }catch{await r.abort().catch(()=>{})}
  });
  const vs={};
  await p.exposeFunction('studioMeasure',({name,value})=>{if(['LCP','INP','CLS','FCP','TTFB'].includes(name)&&Number.isFinite(value))vs[name]=value});
  await p.addInitScript({content:fs.readFileSync(vitals,'utf8')+'\n;if(window===top)for(const m of ["onLCP","onCLS","onINP","onFCP","onTTFB"])webVitals[m](({name,value})=>window.studioMeasure({name,value}),{reportAllChanges:true});'});
  const response=await p.goto(target.href,{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForLoadState('load',{timeout:11000}).catch(()=>{});
  await p.bringToFront();await delay(1450);
  let snapshot=sw?null:await p.evaluate(()=>{
   const query=s=>[...document.querySelectorAll(s)];
   const content=name=>document.querySelector('meta[name="'+name+'"]')?.content||'';
   const canonical=query('link[rel~="canonical"]'),images=query('img'),links=query('a[href]');
   const descriptions=query('meta[property^="og:"],meta[name^="twitter:"]').slice(0,40);
   return {
    meta:{title:document.title,description:content('description'),canonical:canonical[0]?.href||'',canonicalCount:canonical.length},
    social:Object.fromEntries(descriptions.map(el=>[el.getAttribute('property')||el.name,el.content])),
    headings:query('h1,h2,h3,h4,h5,h6').slice(0,80).map(el=>({tag:el.tagName.toLowerCase(),text:el.textContent.trim().slice(0,240)})),
    headingErrors:{h1Count:query('h1').length},
    images:{total:images.length,missingAlt:images.filter(el=>!el.getAttribute('alt')?.trim()).length},
    links:{total:links.length,allUrls:links.slice(0,500).map(el=>({href:el.href}))},
    crawlability:{robotsMeta:content('robots'),googlebotMeta:content('googlebot')},
    jsonLd:query('script[type="application/ld+json"]').slice(0,30).map(el=>el.textContent.slice(0,128000)),
    lang:document.documentElement.lang,viewport:content('viewport'),
    wordCount:(document.body?.innerText||'').trim().match(/\S+/g)?.length||0
   }
  });
  for(let i=0;sw&&i<5&&!snapshot;i++){
   snapshot=await sw.evaluate(async at=>{
    const tabs=await chrome.tabs.query({});
    const tab=tabs.find(t=>t.url===at);
    return tab?chrome.tabs.sendMessage(tab.id,{type:'SCAN_SEO'}).catch(()=>null):null;
   },p.url());
   if(!snapshot)await delay(600)
  }
  if(!snapshot?.meta)throw Error('اسکن Silo نتیجه نداد. صفحه و مجوز افزونه را بررسی کنید.');
  const headers=response?await response.allHeaders():{};
  const final=new URL(p.url());
  const links=snapshot.links.allUrls.map(a=>a.href).filter(v=>{try{const u=new URL(v);return u.origin===final.origin&&!u.username&&!u.password&&!u.search&&!/wp-admin|wp-login|logout|remove_item|delete|add-to-cart/i.test(u.pathname)}catch{return false}});
  const structured=snapshot.jsonLd.slice(0,30).map(s=>{try{const v=JSON.parse(s);return (v['@graph']||[v]).map(o=>o['@type']||'JSON-LD').join(' · ').slice(0,200)}catch{return 'خطا در ساختار JSON'}});
  const result={engine:sw?'Silo':'Chromium',status:response?.status(),url:final.href,meta:snapshot.meta,social:snapshot.social,heads:snapshot.headings.slice(0,80),h1:snapshot.headingErrors.h1Count,images:snapshot.images.total,blankAlt:snapshot.images.missingAlt,linkCount:snapshot.links.total,internal:links,crawl:snapshot.crawlability,xRobots:headers['x-robots-tag']||'',lang:snapshot.lang,structured,viewport:snapshot.viewport,words:snapshot.wordCount};
  await p.goto('about:blank').catch(()=>{});await delay(300);
  return {silo:result,vitals:vs};
 }finally{await context.close()}
}
async function checkLinks(u,links,folder,policy){
 const dest=path.join(folder,'links.json'),list=path.join(folder,'destinations.txt');
 const values=[...new Set(links.map(str=>{try{const a=web(str,true);return a.origin===u.origin&&!a.search&&policy?.isAllowed(a.href,'SEOStudio')!==false?a.href:''}catch{return ''}}).filter(Boolean))].slice(0,35);
 if(!values.length)return {total:0,errors:0,ok:0,redirects:0,details:[]};
 write(list,values.join('\n')+'\n');
 const args=['--no-progress','--format','json','--max-retries','0','--timeout','10','--max-concurrency','3','--max-redirects','0','--output',dest];
 if(!allow(u))args.push('--exclude-all-private');
 await run(lychee,[...args,list],{cwd:folder,timeout:140000,accept:[0,2]});
 const stats=read(dest);
 const details=Object.values(stats.error_map||{}).flat().map(x=>({url:x.url||x.uri,status:x.status?.text||x.status?.code||x.status?.type||'نیازمند بررسی'}));
 return {total:stats.total,errors:stats.errors,ok:stats.successful,excluded:stats.excludes,redirects:stats.redirects||0,details}
}
async function lighthouse(target,folder){
 const options={ci:{collect:{url:[target.href],numberOfRuns:1,chromePath:chrome,settings:{chromeFlags:'--disable-background-networking --disable-extensions --no-first-run --disable-sync --disable-crash-reporter',maxWaitForLoad:35000,onlyCategories:['performance','seo','accessibility','best-practices']}}}};
 const cfg=path.join(folder,'lighthouserc.json');write(cfg,options);
 await run(process.execPath,[lhci,'collect','--config='+cfg],{cwd:folder,env:{CHROME_PATH:chrome},timeout:600000});
 const ldir=path.join(folder,'.lighthouseci');
 const f=fs.readdirSync(ldir).find(n=>/^lhr-.*\.json$/.test(n));
 if(!f)throw Error('گزارش Lighthouse CI دریافت نشد.');
 const report=read(path.join(ldir,f));
 if(report.runtimeError)throw Error(report.runtimeError.message);
 const scores=Object.fromEntries(Object.entries(report.categories).map(([k,v])=>[k,v.score==null?null:Math.round(100*v.score)]));
 const audits=Object.values(report.audits).filter(a=>typeof a.score==='number'&&a.score<.9&&a.scoreDisplayMode!=='informative').map(a=>({id:a.id,title:a.title,score:a.score,detail:a.displayValue||''})).slice(0,40);
 return {scores,audits,version:report.lighthouseVersion,at:report.fetchTime};
}
function issues(r){
 const a=[],s=r.silo;
 if(s){
  if(s.status!==200)a.push('کد پاسخ '+s.status+' را در صفحهٔ مقصد بررسی کنید.');
  if(/\b(noindex|none)\b/i.test([s.crawl.robotsMeta,s.crawl.googlebotMeta,s.xRobots].join(' ')))a.push('این صفحه دستور عدم ایندکس دارد. بررسی کنید آیا عمدی است.');
  if(!s.meta.title)a.push('عنوان صفحه خالی است.');
  if(!s.meta.description)a.push('برای این صفحه توضیح اختصاصی بنویسید.');
  if(!s.meta.canonical||s.meta.canonicalCount>1)a.push('نشانی اصلی صفحه تعیین نشده یا چند بار تعریف شده است.');
  if(!s.h1)a.push('صفحه یک تیتر اصلی روشن لازم دارد.');
  if(s.blankAlt)a.push('متن جایگزین '+s.blankAlt+' تصویر را بررسی کنید. برای تصاویر تزیینی مقدار خالی مناسب است.');
  if(s.structured.some(v=>v.includes('خطا')))a.push('ساختار JSON-LD نیاز به اصلاح دارد.');
 }
 if(r.lychee?.errors)a.push('پیوندهای گزارش‌شده را بازبینی کنید. محدودیت دسترسی و انتقال را از خطای ۴۰۴ جدا کنید.');
 if(r.vitals?.LCP>2500)a.push('بارگذاری عنصر اصلی در این آزمون بیش از ۲٫۵ ثانیه طول کشید.');
 return a;
}
async function scan(raw,mode='all',progress=()=>{}){
 const target=await publicUrl(raw);
 const policy=await crawlPolicy(target);
 const id=Date.now()+'-'+random().slice(0,6),folder=path.join(state,id);fs.mkdirSync(folder);
 const r={id,at:new Date().toISOString(),target:target.href,mode,errors:[]};
 if(mode!=='lighthouse'){
  progress('بررسی صفحه با مرورگر و Web Vitals');
  try{Object.assign(r,await inspect(target))}catch(e){r.errors.push('Chromium / Web Vitals · '+e.message.slice(0,450))}
  if(r.silo&&fs.existsSync(lychee)){
   progress('کنترل پیوندهای داخلی با Lychee');
   try{
    const final=await publicUrl(r.silo.url);
    if(!allow(target)&&allow(final))throw Error('انتقال به شبکهٔ محلی مجاز نیست.');
    r.lychee=await checkLinks(final,r.silo.internal,folder,final.origin===target.origin?policy:await crawlPolicy(final));
   }catch(e){r.errors.push('Lychee · '+e.message.slice(0,400))}
  }
 }
 if(mode!=='quick'){
  progress('اجرای آزمون موبایل Lighthouse CI');
  try{r.lighthouse=await lighthouse(target,folder)}catch(e){r.errors.push('Lighthouse CI · '+e.message.slice(-600))}
 }
 r.issues=issues(r);write(path.join(folder,'summary.json'),r);return r;
}
function history(){
 return fs.readdirSync(state).filter(v=>/^\d{13}-[0-9a-f]{6}$/.test(v)).sort().reverse().flatMap(id=>{
  const r=read(path.join(state,id,'summary.json'));return r?[{id,at:r.at,target:r.target,mode:r.mode,scores:r.lighthouse?.scores,code:r.silo?.status,alerts:r.issues.length,errors:r.errors.length}]:[]
 }).slice(0,200)
}
function schema({kind,config}){
 const choices=Object.keys(seo).filter(k=>k.endsWith('JsonLd')&&k!=='JsonLdScript');
 if(!choices.includes(kind)||typeof config!=='object'||!config||Array.isArray(config)||JSON.stringify(config).length>60000||config.dangerouslySetInnerHTML)throw Error('نوع یا اطلاعات اسکیما معتبر نیست.');
 const raw=render(react.createElement(seo[kind],config));
 const parts=[...raw.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
 if(!parts.length)throw Error('اطلاعات لازم برای این نوع ساختار را وارد کنید.');
 return parts.map(m=>'<script type="application/ld+json">\n'+JSON.stringify(JSON.parse(m[1]),null,2).replaceAll('<','\\u003c').replaceAll('>','\\u003e')+'\n</script>').join('\n')
}
function launchSilo(raw){
 if(!fs.existsSync(path.join(ext,'manifest.json')))throw Error('ابتدا افزونهٔ اختیاری Silo را آماده کنید.');
 const address=web(raw,true).href;
 const args=[...chromeFlags,'--user-data-dir='+path.join(cache,'silo-browser'),'--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-default-apps',address];
 const p=launch(chrome,args,root,'silo-browser');p.unref();
}
module.exports={lychee,lhci,vitals,demo,web,publicUrl,inspect,lighthouse,checkLinks,history,scan,schema,launchSilo,choices:Object.keys(seo).filter(k=>k.endsWith('JsonLd'))};
