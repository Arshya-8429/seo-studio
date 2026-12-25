'use strict';
const R=require('../public/rc6-rules.js'),rc=require('../rc6.cjs');
const {norm,clean}=require('./audit.cjs');
const yes=b=>b===undefined?'':b?'بله':'خیر';
function propose(snapshot,date){
 const {ctx,keywords,insights}=snapshot,{origin,audit:a,gsc:g}=ctx;
 if(!a?.pages.length)throw Error('ابتدا یک بررسی کامل برای این سایت لازم است.');
 const rows=[],put=(kind,values)=>rows.push({kind,values});
 put('profile',{label:'پایش '+new URL(origin).hostname+' · '+date,start:date,report:date,due:R.day(date,89),market:g?'جست‌وجوی وب، همهٔ کشورها و دستگاه‌ها':'',kpi:'کلیک جست‌وجوی وب برای عبارت‌های هدف',method:'مقایسهٔ بازه‌های ۲۸روزهٔ هم‌دامنه. اعداد فروش و بازده فقط با منبع مالی ثبت شود.'});
 const byUrl=new Map(),targets=keywords.filter(r=>r.target);
 for(const r of keywords.filter(r=>!r.target&&r.impressions&&r.position<=15&&r.clicks===0&&r.impressions>=2).slice(0,6))if(r.page)targets.push(r);
 for(const [i,t] of targets.entries()){
  const id='N'+(i+1),found=t.impressions!=null;
  const evidence=found?'Search Console · '+g.from+' تا '+g.to+' · '+t.impressions+' نمایش، '+t.clicks+' کلیک، جایگاه '+t.position:t.volume!=null?clean('بازار · '+t.volume+' · '+ctx.market?.source,295):'';
  put('needs',{id,query:t.query,target:clean(t.page,400),date:found?g.to:t.volume!=null?ctx.market.at.slice(0,10):'',evidence});
  if(t.page&&!byUrl.has(t.page))byUrl.set(t.page,id);
 }
 for(const [i,t] of insights.todo.slice(0,5).entries()){
  put('cards',{id:'T'+(i+1),title:t.title,kind:'تحقیق',ref:byUrl.get(t.url)||clean(t.url,390),week:String(1+Math.floor(i/3)),status:'برنامه',criterion:clean(t.body+' نتیجه و تاریخ بررسی در گزارش همین صفحه ثبت شود.',395)});
 }
 for(const [j,p] of a.pages.entries()){
  if(!p.url.startsWith(origin+'/'))continue;
  const target=targets.find(r=>r.page===p.url);
  put('pages',{id:'P'+(j+1),url:p.url,ref:byUrl.get(p.url)||'',intent:target?.intent||'',goal:p.inMap?'بله':'',http:p.code||null,crawl:yes(p.googlebot),blocked:yes(p.noindex),canonical:p.title?yes(p.canonical===p.url):'',map:yes(p.inMap),inbound:yes(p.inbound==null?undefined:p.inbound>0),date:a.at.slice(0,10),next:clean(insights.todo.find(t=>t.url===p.url)?.title||((p.inbound===0)?'بازبینی مسیر ورود و صفحه‌بندی':'') ,350)});
 }
 if(g)put('metrics',{id:'M1',from:g.from,until:g.to,scope:clean(g.property+' · وب، همهٔ کشورها و دستگاه‌ها',398),status:'ناقص',source:clean(g.source+' · فقط دادهٔ جست‌وجو. درآمد و تبدیل ثبت نشده است.',400),clicks:g.total.clicks,views:g.total.impressions});
 return rc.seed(origin,rows)
}
function follow(origin,date){
 const {plan:p,periods}=rc.request({site:origin});
 if(!periods.length)return null;
 const completed=p.cards.filter(t=>t.status==='انجام شد').length;
 const cards=p.cards.filter(t=>!['انجام شد','لغو'].includes(t.status)).map(t=>{
  const c=R.card(t,{...p,profile:{...p.profile,report:date}});
  return {id:t.id,title:t.title,owner:t.owner,status:t.status,due:c.due||'',dateStatus:c.dateStatus,issues:c.issues}
 }).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 return {id:p.id,label:p.profile.label,completed,cards,goals:p.needs.map(n=>n.query),pages:p.pages.length,week:R.weeks(p).find(x=>x.start&&x.start<=date&&x.finish>=date)||null}
}
function trend(now,prior){
 if(!now||!prior||prior.property!==now.property||prior.to>=now.to||prior.type!==now.type)return null;
 const queries=now.queries.map(q=>{
  const before=prior.queries.find(t=>norm(t.query)===norm(q.query));
  if(!before)return null;
  return {query:q.query,clicks:q.clicks-before.clicks,impressions:q.impressions-before.impressions,improvement:Math.round((before.position-q.position)*100)/100}
 }).filter(Boolean);
 return {previous:prior.to,current:now.to,overlap:prior.to>=now.from,clicks:now.total.clicks-prior.total.clicks,impressions:now.total.impressions-prior.total.impressions,queries}
}
module.exports={propose,follow,trend};
