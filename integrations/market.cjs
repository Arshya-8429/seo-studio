'use strict';
const csv=require('papaparse');
const {norm,clean,address,unique}=require('./audit.cjs');
const {fs,path,priv,write,read}=require('../base.cjs');
const config=path.join(priv,'market.json');
const digits=x=>String(x??'').replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[,\u066c\s]/g,'');
function volume(x){
 const s=digits(x);
 if(!s||s==='—'||s==='-'||/^n\/a$/i.test(s))return null;
 if(/^\d{1,12}$/.test(s))return +s;
 if(/^\d+(\.\d+)?[kmb]?[–-]\d+(\.\d+)?[kmb]?$/i.test(s))return s;
 return null;
}
function importVolumes(text){
 if(typeof text!=='string'||text.length>3000000)throw Error('فایل حجم جست‌وجو بزرگ است.');
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
 const key=/^(keyword|query|term|کلمه کلیدی|عبارت|کلیدواژه|کلمه)$/i,vol=/^(avg monthly searches|average monthly searches|monthly searches|search volume|volume|میانگین جستجوهای ماهانه|میانگین جستجوهای ماهیانه|حجم جستجو|حجم جست و جو|میانگین جست و جوهای ماهانه)$/;
 const head=lines.slice(0,12).findIndex(l=>l.split(/[\t,;]/).some(c=>key.test(norm(c))));
 if(head<0)throw Error('ستون Keyword یا کلمه کلیدی پیدا نشد.');
 const rows=csv.parse(lines.slice(head).join('\n'),{skipEmptyLines:'greedy',delimitersToGuess:['\t',',',';']}).data;
 const headers=rows.shift().map(norm),q=headers.findIndex(x=>key.test(x)),v=headers.findIndex(x=>vol.test(x));
 if(q<0||v<0)throw Error('ستون‌های Keyword و Avg. monthly searches لازم‌اند.');
 const data=new Map();
 for(const r of rows.slice(0,15000)){
  const keyword=clean(r[q],100),n=volume(r[v]);
  if(r.length===headers.length&&norm(keyword)&&n!==null)data.set(norm(keyword),{keyword,volume:n})
 }
 if(!data.size)throw Error('ردیف قابل استفاده با عدد یا بازهٔ جست‌وجو پیدا نشد.');
 return [...data.values()]
}
function settings(){
 const c=read(config,{});
 return {connected:!!(c.login&&c.password&&c.location),location:c.location||null,language:c.language||'fa'};
}
function configure(b){
 if(b.clear===true){write(config,{});return settings()}
 const location=Number(digits(b.location)),language=clean(b.language||'fa',12);
 if(!/^[a-z]{2,3}(-[a-zA-Z]{2,5})?$/.test(language)||!Number.isSafeInteger(location)||location<=0||!b.login||!b.password||b.login.includes(':'))throw Error('نام ورود، رمز API، زبان و کد مکانی پشتیبانی‌شدهٔ DataForSEO لازم است.');
 write(config,{login:clean(b.login,200),password:String(b.password).slice(0,300),location,language});return settings()
}
async function live(kind,keywords,confirm,transport=fetch,c=read(config,{})){
 if(confirm!==true)throw Error('اجرای پولی تأیید نشده است.');
 if(!c.login||!c.password||!c.location)throw Error('اتصال سرویس بازار تنظیم نشده است.');
 const list=unique(keywords.map(s=>clean(s,90)).filter(Boolean)).slice(0,100);
 if(!list.length||!['results','volume'].includes(kind))throw Error('عبارت معتبر لازم است.');
 const serp=kind==='results',endpoint=serp?'serp/google/organic/live/advanced':'keywords_data/google_ads/search_volume/live';
 const data={location_code:c.location,language_code:c.language,...(serp?{keyword:list[0],device:'desktop',depth:10}:{keywords:list})};
 const response=await transport('https://api.dataforseo.com/v3/'+endpoint,{method:'POST',redirect:'error',headers:{Authorization:'Basic '+Buffer.from(c.login+':'+c.password).toString('base64'),'Content-Type':'application/json'},body:JSON.stringify([data]),signal:AbortSignal.timeout(110000)});
 if(!response.ok)throw Error('پاسخ سرویس بازار '+response.status);
 const raw=await response.json(),t=raw.tasks?.[0];
 if(raw.status_code!==20000||t?.status_code!==20000||!t.result?.length)throw Error('داده‌ای دریافت نشد. کد سرویس '+(Number(t?.status_code||raw.status_code)||0)+'، مکان و زبان را بررسی کنید.');
 const source='DataForSEO · '+c.language+' · '+c.location;
 if(!serp){
  const rows=t.result.map(r=>({keyword:clean(r.keyword,120),volume:volume(r.search_volume)})).filter(r=>r.keyword&&r.volume!==null);
  if(!rows.length)throw Error('برای این بازار عدد قابل استناد برنگشت.');
  return {source,rows}
 }
 const items=t.result[0].items||[];
 return {keyword:list[0],source,date:new Date().toISOString().slice(0,10),language:c.language,country:String(c.location),device:'desktop',results:items.filter(i=>i.type==='organic'&&i.url).slice(0,10).map(i=>({title:i.title,rank:i.rank_group,url:i.url})),related:items.filter(i=>i.type==='related_searches').flatMap(i=>i.items||[]).filter(s=>typeof s==='string')};
}
module.exports={configure,settings,importVolumes,live,volume};
