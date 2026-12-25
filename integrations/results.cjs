'use strict';
const {reader,inspect,mapLimit,norm,clean,address,unique}=require('./audit.cjs');
const topics=[['امتحان روی عکس',/روی عکس|آپلود|بارگذاری|امتحان|روی خود|انتخاب عکس/],['هوش مصنوعی',/هوش مصنوعی/],['قیمت یا دسترسی رایگان',/رایگان|هزینه|قیمت|تعرفه/],['راهکار فروشگاه',/فروشگاه|وردپرس|افزونه|پلاگین/],['اپ یا مرورگر',/اپلیکیشن|اندروید|برنامه|chrome|کروم|ios/],['آموزش',/چگونه|چطور|آموزش|راهنما|مراحل/]];
const tag=s=>topics.filter(([,test])=>test.test(norm(s))).map(([label])=>label);
function sample(raw,site){
 if(!raw?.keyword||!Array.isArray(raw.results)||!raw.results.length)throw Error('کلمه و نتایج جست‌وجو لازم است.');
 if(raw.site&&address(raw.site).origin!==site)throw Error('دامنهٔ پرونده و سایت یکسان نیست.');
 const seen=new Set(),results=[];
 for(const item of raw.results.slice(0,40)){
  const url=address(item.url).href;if(seen.has(url))continue;seen.add(url);
  results.push({rank:Number(item.rank)||results.length+1,title:clean(item.title),url,page:Number(item.page)||null});
  if(results.length>=10)break
 }
 return {site,keyword:clean(raw.keyword,110),date:clean(raw.date,24),source:clean(raw.source),country:clean(raw.country),language:clean(raw.language),device:clean(raw.device),note:clean(raw.note,650),related:unique((raw.related||[]).slice(0,45).map(x=>clean(x,115))).filter(Boolean),results};
}
async function analyze(raw,origin,step=()=>{},get=reader()){
 const s=sample(raw,origin),domain=new URL(origin).hostname.replace(/^www\./,'');let count=0;
 const results=await mapLimit(s.results,3,async row=>{
  const p=await inspect(get,row.url),host=new URL(row.url).hostname.replace(/^www\./,'');
  const ok=!!p.title&&p.code===200&&p.words>25&&!/just a moment|access denied|robot check|captcha|attention required|checking your browser|بررسی مرورگر/i.test(p.title);
  const own=host===domain||host.endsWith('.'+domain);
  step('بررسی نتیجهٔ '+(++count)+' از '+s.results.length);
  return {...row,host,own,code:p.code,readable:ok,issue:ok?'':p.flags.join('، ')||'متن کافی در HTML نبود',titleTags:tag(row.title),tags:tag([row.title,...(ok?[p.title,...p.h1,...p.heads]:[])].join(' ')),...(ok?{pageTitle:p.title,h1:p.h1[0]||'',h2:p.heads.slice(0,12),words:p.words,schemas:p.schemas,links:p.internal.length}:{})};
 });
 const others=results.filter(p=>!p.own),counts=topics.map(([name])=>({name,titles:others.filter(p=>p.titleTags.includes(name)).length,withHeadings:others.filter(p=>p.tags.includes(name)).length}));
 return {...s,results,counts,readable:results.filter(x=>x.readable).length,checked:new Date().toISOString()};
}
module.exports={sample,analyze,tag};
