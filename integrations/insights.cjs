'use strict';
const {clean,norm,unique}=require('./audit.cjs');
const stop=new Set('را روی برای چه کدام یک با از در هنگام وقتی این و به است یا را می را قبل چگونه چطور چرا باید کنیم کنید ببینید تا های ای رو فروشگاهها بین کجا بعد پیش زیر خود'.split(' '));
function intent(s){
 return /قیمت|تعرفه|هزینه|رایگان|خرید/.test(s)?'هزینه و خرید':/فروشگاه|وردپرس|سایت/.test(s)?'فروشگاهی':/اپلیکیشن|اندروید|برنامه|دانلود/.test(s)?'ابزار و اپ':/چطور|چگونه|راهنما|قد |اندازه|کجاست|کمربند/.test(s)?'آموزشی':'بررسی محصول'
}
function phrases(pages){
 const grams=new Map();
 const common=new Map();
 for(const p of pages)for(const h of new Set(p.heads.map(norm)))common.set(h,(common.get(h)||0)+1);
 for(const p of pages){
  const found=new Set();
  for(const s of [p.title?.split('|')[0],...p.h1,...p.heads.filter(h=>common.get(norm(h))<4).slice(0,6)]){
   const toks=norm(s).split(' ');
   for(let i=0;i<toks.length;i++)for(let n=2;n<=4&&n+i<=toks.length;n++){
    const a=toks.slice(i,n+i);
    if(stop.has(a[0])||stop.has(a.at(-1))||a.some(x=>/[\d۰-۹]/.test(x))||a.filter(x=>x.length<2||stop.has(x)).length>1)continue;
    const k=a.join(' ');if(k.length>=7&&!/^(مجازی |درباره |همان |های |روی |مراحل |پیش |اول |خود |دو |بیشتر )| (هوش|آنلاین لباس با|مجازی با|بیشتر|کنیم|شود|باید|خود|بدانید|های|انجام|بعد|یکی|این|چند|دیگر|کاربرد)$/.test(k))found.add(k)
   }
  }
  for(const k of found)grams.set(k,(grams.get(k)||0)+1)
 }
 return [...grams].filter(([k,n])=>n>=2&&!/ را |^آنلاین |کنار هم|شود|دارید|شده|ببین|بگیرید|دارد|تغییر دهید|بررسی |اولین |گزینه |قرار |انتخاب کنید/.test(k)).sort((a,b)=>b[1]-a[1]||b[0].length-a[0].length).slice(0,24)
}
function research({audit,gsc,serp,market,seeds=[]}){
 const pages=(audit?.pages||[]).filter(p=>p.title&&p.code===200),rows=new Map();
 const add=(q,src,extra={})=>{
  const key=norm(q);if(!key)return;
  const r=rows.get(key)||{query:clean(q,125),sources:[],intent:intent(key)};
  r.sources=unique([...r.sources,src]);rows.set(key,Object.assign(r,extra))
 };
 seeds.forEach(q=>add(q,'انتخاب شما',{target:true}));
 for(const row of gsc?.queries||[])add(row.query,'سرچ کنسول',{clicks:row.clicks,impressions:row.impressions,position:row.position});
 if(serp){
  add(serp.keyword,'جست‌وجوی گوگل');
  serp.related.forEach(q=>add(q,'مرتبط گوگل'))
 }
 for(const [q,n] of phrases(pages))add(q,'تیترهای سایت',{occurrences:n});
 for(const r of market?.rows||[])add(r.keyword,'دادهٔ بازار',{volume:r.volume});
 const documents=pages.map(p=>({url:p.url,title:norm(p.title+' '+p.h1.join(' ')),text:norm(p.heads.join(' ')+' '+p.description)}));
 for(const [key,r] of rows){
  const evidence=(gsc?.queryPages||[]).filter(q=>norm(q.query)===key).sort((a,b)=>b.impressions-a.impressions);
  const words=unique(key.split(' ').filter(x=>!stop.has(x)&&x.length>1));
  let best=0,bestDoc;
  for(const d of documents){
   const points=words.reduce((sum,w)=>sum+((' '+d.title+' ').includes(' '+w+' ')?1:(' '+d.text+' ').includes(' '+w+' ')?0.4:0),0)/Math.max(words.length,1)+(d.title.includes(key)?1:0);
   if(points>=0.65&&points>best){best=points;bestDoc=d.url}
  }
  r.page=evidence[0]?.page||bestDoc||null;r.evidence=evidence;
  r.basis=evidence.length?'گزارش گوگل':bestDoc?'شباهت تیتر':'نیازمند بررسی';
  r.reason=r.position>3&&r.position<=15&&r.impressions>=2?'نزدیک به بالای صفحه':r.target?'هدف پروژه':r.position<=3?'پایش جایگاه':r.evidence.length>1?'چند صفحه':r.impressions?'دارای نمایش':r.volume!=null?'حجم ثبت‌شده':'ایده';
  r.order=(r.reason==='نزدیک به بالای صفحه'?80:0)+(r.target?50:0)+(r.impressions?Math.min(r.impressions,24)+8:0)+(r.volume!=null?6:0)+(r.sources.includes('مرتبط گوگل')?4:0);
 }
 return [...rows.values()].sort((a,b)=>b.order-a.order)
}
function plan({origin,audit,gsc,serp,previous,performance,focus},keywords){
 const pages=audit?.pages||[],recent=focus?.pages||[],opportunities=[],warnings=[...(audit?.alerts||[]),...(focus?.alerts||[])];
 const todo=[],push=(title,body,url)=>todo.push({title,body,url});
 const weak=pages.filter(p=>p.code===200&&p.title&&(p.directInbound??p.inbound)===0&&p.url!==origin+'/');
 const affected=new Map(pages.filter(p=>p.flags.length).map(p=>[p.url,p]));
 for(const p of recent)p.flags.length?affected.set(p.url,p):affected.delete(p.url);
 const changed=recent.filter(p=>p.title&&pages.some(x=>x.url===p.url&&x.title&&(x.title!==p.title||x.description!==p.description))).map(p=>p.url);
 const baseline=previous?.pages||[];
 if(!recent.length)for(const p of pages)if(p.title&&baseline.some(x=>x.url===p.url&&x.title&&(x.title!==p.title||x.description!==p.description)))changed.push(p.url);
 for(const p of gsc?.pages||[]){
  if(!p.page.startsWith(origin+'/')||p.impressions<2||p.position<3||p.position>20||p.clicks>0)continue;
  const t=pages.find(x=>x.url===p.page);
  opportunities.push({...p,title:t?.title,description:t?.description,weak:(t?.directInbound??t?.inbound)===0})
 }
 opportunities.sort((a,b)=>b.impressions-a.impressions);
 if(affected.size){const p=[...affected.values()][0];push('بازبینی خطای صفحه',p.flags.join('، ')+'؛ نتیجه را با دریافت دوباره تأیید کن.',p.url)}
 if(opportunities.length){
  const p=opportunities[0];
  push('بازبینی عنوان و توضیح',p.impressions+' نمایش بدون کلیک با میانگین جایگاه '+p.position+'. عنوان را با پرسش کاربر تطبیق بده و تاریخ تغییر را ثبت کن.',p.page)
 }
 const weakTarget=weak.find(t=>opportunities.some(p=>p.page===t.url))||weak[0];
 if(weakTarget)push('افزودن پیوند از مطلب مرتبط',weak.length+' صفحه در نمونه، خارج از صفحه‌بندی فهرست‌ها لینک ورودی ندارند. ابتدا «'+weakTarget.title+'» را بررسی کن.',weakTarget.url);
 if(performance?.score!=null&&performance.score<90)push('بررسی سرعت موبایل','در آزمون '+performance.date+' امتیاز عملکرد '+performance.score+' و زمان انسداد '+performance.tbt+' میلی‌ثانیه بود. اجرای جاوااسکریپت را بررسی و آزمون را تکرار کن.',origin+'/');
 const split=keywords.find(k=>k.evidence.length>1);
 if(split)push('مقایسهٔ صفحه‌های یک جست‌وجو','برای «'+split.query+'» بیش از یک نشانی ثبت شده است. هدف هر صفحه را بررسی کن. دادهٔ محدود برای ادغام کافی نیست.',split.page);
 if(serp)push('بررسی هدف جست‌وجو','عنوان‌ها و مسیر شروع کار را برای «'+serp.keyword+'» مقایسه کن.',keywords.find(k=>k.query===serp.keyword)?.page||origin+'/');
 if(!gsc)push('به‌روزرسانی داده‌های گوگل','گزارش ۲۸روزهٔ همین دامنه را وارد کن.',origin+'/');
 if(!audit?.pages?.length)push('بررسی فنی سایت','ابتدا نقشه و صفحه‌های سایت را بررسی کن.',origin+'/');
 return {todo,warnings,weak:weak.map(({url,title,listings})=>({url,title,listings})),changed,affected:[...affected.values()].map(({url,flags})=>({url,flags})),opportunities}
}
module.exports={research,plan};
