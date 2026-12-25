'use strict';
const {fs,path,rt,root,priv,data,read,write,run,random}=require('../base.cjs');
const {address,audit,norm,clean,unique}=require('./audit.cjs');
const {analyze,tag}=require('./results.cjs'),{research,plan}=require('./insights.cjs');
const editor=require('./editor.cjs'),market=require('./market.cjs');
const strategy=require('./strategy.cjs');
const hash=x=>require('crypto').createHash('sha256').update(x).digest('hex').slice(0,20);
const today=(offset=0)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now()+offset*86400000);
function folder(site,base=data){
 const origin=address(site).origin,dir=path.join(base,'growth',hash(origin));
 for(const key of ['','history','drafts','requests','exports'])fs.mkdirSync(path.join(dir,key),{recursive:true});
 return {origin,dir}
}
const json=(f,k)=>path.join(f.dir,k+'.json'),get=(f,k,fallback=null)=>read(json(f,k),fallback);
const save=(f,k,x)=>{write(json(f,k),x);return x};
function names(f,k){return fs.readdirSync(path.join(f.dir,k)).filter(x=>/^[a-z0-9-]+\.json$/.test(x)).map(x=>x.slice(0,-5)).sort().reverse()}
function checkReport(f,s){
 if(!s||address(s.site).origin!==f.origin||!s.total||![s.from,s.to].every(d=>/^\d{4}-\d\d-\d\d$/.test(d))||Date.parse(s.to)-Date.parse(s.from)!==27*86400000)throw Error('دامنه یا بازهٔ ۲۸روزهٔ گزارش نادرست است.');
 const rootHost=new URL(f.origin).hostname.replace(/^www\./,'');
 const metrics=r=>{
  if(![r.clicks,r.impressions,r.position].every(n=>Number.isFinite(n)&&n>=0)||r.clicks>r.impressions)throw Error('آمار نامعتبر است.');
  const m={clicks:r.clicks,impressions:r.impressions,position:r.position};
  if(r.page){const u=address(r.page);if(u.hostname!==rootHost&&!u.hostname.endsWith('.'+rootHost))throw Error('صفحه خارج از ملک گوگل است.');m.page=u.href}
  if(r.query)m.query=clean(r.query,125);
  return m
 };
 const total=metrics(s.total);total.ctr=total.impressions?Math.round(total.clicks*1000/total.impressions)/10:0;
 const rows=(type,keys)=>{if(!Array.isArray(s[type]||[]))throw Error('فهرست گوگل معتبر نیست.');return (s[type]||[]).slice(0,2000).map(metrics).filter(r=>keys.every(k=>r[k]))};
 const days=[];
 if(s.days!==undefined){
  if(!Array.isArray(s.days)||s.days.length>28)throw Error('فهرست روزهای گزارش معتبر نیست.');
  const seen=new Set();
  for(const entry of s.days){
   const day=entry?.date;
   if(typeof day!=='string'||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day<s.from||day>s.to||seen.has(day)){
    throw Error('تاریخ تکراری یا خارج از بازه در ردیف‌های روزانه وجود دارد.');
   }
   if(!Number.isSafeInteger(entry.clicks)||!Number.isSafeInteger(entry.impressions)||
      (entry.position===null&&entry.impressions!==0))throw Error('آمار روزانه نامعتبر است.');
   const {clicks,impressions}=metrics({...entry,position:entry.position===null?0:entry.position});
   seen.add(day);days.push({date:day,clicks,impressions,position:entry.position});
  }
  days.sort((a,b)=>a.date.localeCompare(b.date))
 }
 return {site:f.origin,property:clean(s.property,220),from:s.from,to:s.to,type:'web',source:clean(s.source,100),capturedAt:clean(s.capturedAt||new Date().toISOString(),42),total,queries:rows('queries',['query']),pages:rows('pages',['page']),queryPages:rows('queryPages',['query','page']),days}
}
function report(f,s){
 const r=checkReport(f,s),old=get(f,'gsc');
 if(old?.to>r.to)throw Error('گزارش قدیمی‌تر از دادهٔ موجود است.');
 if(!r.days.length&&old?.days?.length&&r.to===old.to&&r.property===old.property&&r.total.clicks===old.total.clicks&&r.total.impressions===old.total.impressions)r.days=old.days;
 save(f,'history/gsc-'+r.to,r);save(f,'gsc',r)
}
function googleReady(){
 const dir=path.join(priv,'google'),c=read(path.join(dir,'client.json'),null);
 return !!c&&(c.type==='service_account'||fs.existsSync(path.join(dir,'token.json')))
}
async function google(f,keyword){
 if(!googleReady())throw Error('ابتدا از بخش سرچ کنسول به گوگل متصل شوید.');
 const site=f.origin,domain='sc-domain:'+new URL(site).hostname.replace(/^www\./,'');
 let lastError;
 for(const property of [domain,site+'/']){
  const stdin=JSON.stringify({name:'studio_snapshot',keyword:clean(keyword,110),property,to:today(-3)});
  const res=await run(path.join(rt,'gsc/Scripts/python.exe'),[path.join(root,'gsc.py')],{stdin,timeout:95000});
  const data=JSON.parse(res.out);if(data.error){lastError=data.error;continue}
  report(f,{...data,site});return
 }
 throw Error(lastError||'دادهٔ گوگل قابل دریافت نیست.')
}
function snapshot(f){
 const audit=get(f,'audit'),focus=get(f,'focus');
 const ctx={origin:f.origin,audit,focus:focus&&focus.at>audit?.at?focus:null,previous:get(f,'previous'),gsc:get(f,'gsc'),serp:get(f,'serp'),market:get(f,'market'),seeds:get(f,'seeds',[]),performance:get(f,'performance')};
 const keywords=research(ctx),insights=plan(ctx,keywords);
 const prior=names(f,'history').find(n=>n.startsWith('gsc-')&&n.slice(4)<ctx.gsc?.to);
 insights.trend=prior?strategy.trend(ctx.gsc,get(f,'history/'+prior)):null;
 insights.rc6=strategy.follow(f.origin,today());
 return {ctx,keywords,insights}
}
function state(f){
 const {ctx,keywords,insights}=snapshot(f),{origin,audit:a,focus,performance,serp,gsc,market:m}=ctx;
 const drafts=names(f,'drafts').map(n=>get(f,'drafts/'+n)).map(({slug,title,updated})=>({slug,title,updated})).sort((a,b)=>b.updated.localeCompare(a.updated));
 const queue=names(f,'requests').map(n=>get(f,'requests/'+n)).filter(t=>t.status==='pending');
 if(serp){
  const url=keywords.find(k=>norm(k.query)===norm(serp.keyword))?.page||origin+'/';
  const pg=a?.pages.find(p=>p.url===url&&p.title);
  if(pg)serp.target={url,title:pg.title,tags:tag([pg.title,...pg.h1,...pg.heads].join(' '))};
 }
 const history=names(f,'history').filter(n=>n.startsWith('day-')).slice(0,30).map(n=>get(f,'history/'+n)).map(({date,covered,problems,to,clicks,impressions,mode})=>({date,covered,problems,to,clicks,impressions,mode}));
 const publisher=origin===editor.publisherOrigin;
 return {origin,audit:a&&{at:a.at,discovered:a.discovered,covered:a.covered,scheduled:a.scheduled},focus:focus&&{at:focus.at,count:focus.scheduled},serp,keywords,insights,performance,history,gsc,market:m&&{source:m.source,at:m.at,count:m.rows.length},connection:market.settings(),google:googleReady(),publisher,token:publisher&&editor.hasToken(),drafts,queue,day:today(),seeds:ctx.seeds}
}
const slugName=s=>{if(typeof s!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)||s.length>150||/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s))throw Error('نامک نامعتبر است.');return s};
const lookup=(f,slug)=>{const a=get(f,'drafts/'+slugName(slug));if(!a)throw Error('مقاله پیدا نشد.');return a};
function draft(f,raw,request=''){
 const p=editor.convert(raw,f.origin),slug=slugName(p.slug),old=get(f,'drafts/'+slug);
 if(old&&old.updated!==raw.updated)throw Error('نامک قبلاً ذخیره شده است. برای ویرایش ابتدا نسخهٔ فعلی را باز کنید.');
 if(get(f,'audit')?.pages.some(x=>x.url.endsWith('/'+slug+'/')))throw Error('این نامک پیش‌تر در سایت وجود دارد.');
 const {content,...meta}=p,file={...meta,body:raw.body,updated:new Date().toISOString(),source:clean(raw.source||'استودیو',100)};
 const req=request?get(f,'requests/'+slugName(request)):null;
 if(request&&req?.status!=='pending')throw Error('سفارش باز پیدا نشد.');
 if(old)save(f,'history/draft-'+hash(old.slug+old.updated),old);
 save(f,'drafts/'+slug,file);
 const dest=path.join(f.dir,'exports',slug);
 write(dest+'.json',p);write(dest+'.html',editor.html(p));write(dest+'.md','# '+p.title+'\n\n'+file.body+'\n');
 if(req)save(f,'requests/'+request,{...req,status:'draft',slug});
 return {draft:file,path:dest+'.json'}
}
function enqueue(f,b){
 const topic=clean(b.topic,150);if(topic.length<4)throw Error('موضوع دقیق مقاله را وارد کنید.');
 const id=hash(norm(topic)),key='requests/'+id,old=get(f,key);
 if(old&&old.status!=='cancelled')throw Error('این موضوع از قبل ثبت شده است.');
 return save(f,key,{id,site:f.origin,topic,brief:clean(b.brief,1100),status:'pending',created:new Date().toISOString()})
}
function storeAudit(f,a){
 const prev=get(f,'audit');
 if(!a.pages.some(p=>p.title))throw Error('هیچ صفحه‌ای قابل ارزیابی نبود. '+(a.alerts[0]||a.pages[0]?.flags?.[0]||''));
 if(prev?.discovered&&!a.discovered)throw Error('نقشهٔ سایت قابل خواندن نبود. گزارش قبلی حفظ شد.');
 if(prev)save(f,'previous',prev);
 save(f,'audit',a)
}
function storeSerp(f,s){
 if(s.site!==f.origin)throw Error('دامنه نادرست است.');
 save(f,'history/search-'+hash(s.keyword+s.checked),s);save(f,'serp',s)
}
function storeMarket(f,source,rows){
 const old=get(f,'market'),at=new Date().toISOString();
 if(old)save(f,'history/market-'+hash(old.at),old);
 save(f,'market',{source:clean(source,125),at,rows})
}
function dayRecord(f,mode,warning=''){
 const {ctx,insights,keywords}=snapshot(f),g=ctx.gsc,run=mode==='focused'?ctx.focus:ctx.audit;
 const date=today(),day={site:f.origin,date,at:new Date().toISOString(),mode,from:g?.from,to:g?.to,source:g?.source,clicks:g?.total.clicks,impressions:g?.total.impressions,covered:run?.pages.filter(p=>p.title).length||0,problems:insights.affected.length,warning,insights,targets:keywords.filter(k=>k.target),pending:names(f,'requests').map(n=>get(f,'requests/'+n)).filter(t=>t.status==='pending')};
 save(f,'history/day-'+date,day);return day
}
async function daily(f,full=false,step=()=>{}){
 const lock=path.join(f.dir,'daily.lock');
 if(fs.existsSync(lock)&&Date.now()-fs.statSync(lock).mtimeMs>7200000){try{process.kill(Number(fs.readFileSync(lock,'utf8')),0)}catch(e){if(e.code==='ESRCH')fs.unlinkSync(lock)}}
 try{fs.writeFileSync(lock,String(process.pid),{flag:'wx'})}catch{throw Error('این بررسی در حال اجراست.')}
 try{
  let warning='';
  const prev=get(f,'audit'),broad=full||!prev||Date.now()-Date.parse(prev.at)>6*86400000;
  if(googleReady()){
   step('دریافت آمار Google Search Console');
   try{await google(f,get(f,'seeds',[])[0])}catch{warning='به‌روزرسانی گوگل موفق نبود. تاریخ دادهٔ قبلی را در نظر بگیر.'}
  }else warning='اتصال API گوگل فعال نیست. تاریخ گزارش ذخیره‌شده را بررسی کن.';
  const {ctx,insights,keywords}=snapshot(f);
  const shortlist=unique([...keywords.filter(k=>k.target).map(k=>k.page),...insights.opportunities.map(p=>p.page),...(ctx.gsc?.pages||[]).slice(0,8).map(p=>p.page)]).filter(x=>x?.startsWith(f.origin+'/')).slice(0,11);
  const scan=await audit(f.origin,broad?[]:shortlist,broad?100:12,step);
  if(broad)storeAudit(f,scan);else save(f,'focus',scan);
  return dayRecord(f,broad?'full':'focused',warning)
 }finally{fs.unlinkSync(lock)}
}
async function task(b,step){
 const f=folder(b.site);
 switch(b.mode){
 case 'full':case 'daily':await daily(f,b.mode==='full',step);break;
 case 'gsc':await google(f,b.keyword);break;
 case 'analyze':{
  const raw=b.sample||get(f,'serp');storeSerp(f,await analyze(raw,f.origin,step));break
 }
 case 'results':case 'volume':{
  const m=await market.live(b.mode,b.terms,b.confirm);
  if(b.mode==='results')storeSerp(f,await analyze(m,f.origin,step));
  else storeMarket(f,m.source,m.rows);
  break
 }
 default:throw Error('عملیات ناشناخته است.')
 }
 return state(f)
}
async function action(b){
 const f=folder(b.site);
 switch(b.mode){
 case 'state':return state(f);
 case 'strategy':return strategy.propose(snapshot(f),today());
 case 'seeds':save(f,'seeds',unique(String(b.text||'').split(/[\n,،]/).map(s=>clean(s,100)).filter(Boolean)).slice(0,60));break;
 case 'import':report(f,b.data);break;
 case 'csv':storeMarket(f,b.source||'Keyword Planner CSV',market.importVolumes(b.text));break;
 case 'configure':market.configure(b);break;
 case 'order':enqueue(f,b);break;
 case 'cancel':{const k='requests/'+slugName(b.id),r=get(f,k);if(r?.status!=='pending')throw Error('سفارش باز پیدا نشد.');save(f,k,{...r,status:'cancelled'});break}
 case 'save':return draft(f,b.draft,b.request);
 case 'load':return lookup(f,b.slug);
 case 'export':{
  const {ctx,keywords,insights}=snapshot(f),file=path.join(f.dir,'exports','report-'+today()+'.json');
  write(file,{site:f.origin,date:today(),audit:ctx.audit,focus:ctx.focus,gsc:ctx.gsc,serp:ctx.serp,market:ctx.market,performance:ctx.performance,keywords,insights});return {file}
 }
 case 'token':case 'send':case 'publisher':{
  if(f.origin!==editor.publisherOrigin)throw Error('این دامنه به‌عنوان پنل انتشار تنظیم نشده است.');
  if(b.mode==='token'){editor.configure(b.token);break}
  const a=lookup(f,b.slug);
  if(a.updated!==b.updated||b.confirm!==true)throw Error('نسخهٔ فعلی را ذخیره و تأیید کنید.');
  const payload=editor.convert(a,f.origin);
  return b.mode==='send'?await editor.send(payload):editor.publisher(payload)
 }
 default:throw Error('درخواست ناشناخته است.')
 }
 return state(f)
}
module.exports={state,action,task,folder,save,get,report,storeAudit,storeSerp,draft,enqueue,dayRecord,daily,snapshot,today};
