'use strict';
const dns=require('node:dns/promises'),https=require('node:https'),http=require('node:http');
const ip=require('ipaddr.js'),html=require('cheerio'),robots=require('robots-parser');
const clean=(s,n=280)=>String(s??'').replace(/\s+/g,' ').trim().slice(0,n);
const norm=s=>clean(s).normalize('NFKC').toLowerCase().replace(/ك/g,'ک').replace(/[يى]/g,'ی').replace(/[ًٌٍَُِّـ]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const unique=arr=>[...new Set(arr)];
const text=($,el,n)=>clean($(el).clone().find('br').replaceWith(' ').end().text(),n);
function address(raw,origin){
 const u=new URL(String(raw),origin);
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||!u.hostname.includes('.')||ip.isValid(u.hostname)||/\.(local|internal|localhost|test|invalid)\.?$/i.test(u.hostname)||u.href.length>2048)throw Error('دامنهٔ عمومی وب لازم است.');
 u.hash='';return u
}
function safePath(u){
 return !/(?:^|\/)(?:admin|wp-admin|wp-login\.php|logout|signout|delete|register|account|cart|checkout|seo\/api)(?:\/|$)/i.test(u.pathname)&&![...u.searchParams.keys()].some(k=>/token|secret|password|nonce|remove|delete|logout|add.to.cart|^key$/i.test(k))
}
// Validate each redirect and use the exact public address that was checked.
async function get(u){
 const ips=await dns.lookup(u.hostname,{all:true});
 if(!ips.length||ips.some(a=>ip.process(a.address).range()!=='unicast'))throw Error('نشانی غیرعمومی است.');
 const peer=ips.find(a=>a.family===4)||ips[0];
 return new Promise((resolve,reject)=>{
  const req=(u.protocol==='https:'?https:http).get(u,{agent:false,family:peer.family,autoSelectFamily:false,
   lookup:(h,opts,cb)=>cb(null,peer.address,peer.family),signal:AbortSignal.timeout(24000),
   headers:{'user-agent':'SEOStudio/1.1 (+local site audit)','accept':'text/html,application/xhtml+xml,text/plain,application/xml,text/xml;q=0.9','accept-encoding':'identity'}},r=>{
   const chunks=[];let size=0;
   r.on('error',reject);r.on('data',buf=>{size+=buf.length;if(size>2600000){r.destroy(Error('حجم بیش از حد مجاز'));return}chunks.push(buf)});
   r.on('end',()=>resolve({code:r.statusCode,headers:r.headers,body:Buffer.concat(chunks).toString('utf8')}));
  });req.on('error',reject)
 })
}
function reader(){
 const rules=new Map(),paused=new Set();
 async function policy(u){
  let target=address('/robots.txt',u);
  for(let n=0;n<5;n++){
   let r;try{r=await get(target)}catch(e){if(!['AbortError','TimeoutError'].includes(e.name)&&!['ETIMEDOUT','ECONNRESET'].includes(e.code))throw e;r=await get(target)}
   if([404,410].includes(r.code))return null;
   if([301,302,307,308].includes(r.code)&&r.headers.location){
    const dest=address(r.headers.location,target);
    if(dest.hostname.replace(/^www\./,'')!==u.hostname.replace(/^www\./,'')||dest.protocol!=='https:')throw Error('انتقال robots.txt بررسی شود.');
    target=dest;continue
   }
   if(r.code!==200||/^\s*<(?:!doctype|html)/i.test(r.body))throw Error('دسترسی به robots.txt ممکن نبود ('+r.code+')');
   return robots(u.origin+'/robots.txt',r.body.slice(0,512000));
  }
  throw Error('انتقال مکرر robots.txt')
 }
 return async function read(raw,siteOnly){
  let u=address(raw);
  for(let n=0;n<5;n++){
   if(!safePath(u)||siteOnly&&u.origin!==siteOnly||paused.has(u.origin))throw Error('خارج از محدودهٔ بررسی');
   if(!rules.has(u.origin))rules.set(u.origin,policy(u));
   const rule=await rules.get(u.origin);
   if(rule?.isAllowed(u.href,'SEOStudio')===false)throw Error('محدودیت robots.txt');
   const r=await get(u);
   if([401,403,429].includes(r.code))paused.add(u.origin);
   if([301,302,303,307,308].includes(r.code)&&r.headers.location){
    const next=address(r.headers.location,u);
    if(u.protocol==='https:'&&next.protocol!=='https:')throw Error('انتقال ناامن');
    u=next;continue
   }
   return {...r,final:u.href,googlebot:rule?.isAllowed(u.href,'Googlebot')!==false}
  }
  throw Error('انتقال مکرر')
 }
}
function parse(raw,r){
 const url=r.final,base=new URL(url),$=html.load(r.body);
 const schemas=new Set();
 function findType(o){
  if(!o||typeof o!=='object')return;
  if(Array.isArray(o))return o.forEach(findType);
  if(o['@type'])schemas.add(clean(o['@type'],50));
  if(o['@graph'])findType(o['@graph'])
 }
 let invalidSchema=0;
 $('script[type="application/ld+json"]').each((_,e)=>{try{findType(JSON.parse($(e).text()))}catch{invalidSchema++}});
 const title=clean($('title').first().text()),description=clean($('meta[name="description" i]').first().attr('content'),500);
 const h1=$('h1').map((_,el)=>text($,el)).get(),heads=$('h2').map((_,el)=>text($,el,170)).get().slice(0,24);
 const canon=$('link[rel~="canonical" i]');let canonical='';
 try{if(canon.attr('href'))canonical=new URL(canon.attr('href'),base).href}catch{}
 const noindex=/\b(noindex|none)\b/i.test([r.headers['x-robots-tag'],...$('meta[name="robots" i],meta[name="googlebot" i]').map((_,e)=>$(e).attr('content')).get()].join(' '));
 const internal=new Set(),pagination=new Set();
 $('a[href]').each((_,e)=>{try{
  const u=new URL($(e).attr('href'),base);u.hash='';
  if(u.origin!==base.origin||u.username||u.password||u.href===url||!safePath(u))return;
  if(!u.search)internal.add(u.href);
  else if(u.pathname.replace(/\/$/,'')===base.pathname.replace(/\/$/,'')&&/^\?page=[1-9]\d{0,2}$/.test(u.search))pagination.add(u.href)
 }catch{}});
 const missing=$('img:not([alt])').length,empty=$('img[alt=""]').length;
 $('header,footer,nav,script,style,noscript,svg').remove();
 const body=$('main').length?$('main'):$('body');body.find('h1,h2,h3,p,li,div,section,br').append(' ');
 const content=clean(body.text(),110000);
 const flags=[];
 if(r.code!==200)flags.push('پاسخ '+r.code);
 if(raw!==url)flags.push('انتقال');
 if(!r.googlebot)flags.push('منع خزش گوگل');
 if(noindex)flags.push('noindex');
 if(!title)flags.push('بدون عنوان');
 if(h1.length!==1)flags.push('تعداد H1 برابر '+h1.length);
 if(!description)flags.push('بدون توضیحات');
 if(!canonical||canon.length!==1||canonical!==url)flags.push('بررسی canonical');
 if(invalidSchema)flags.push('JSON-LD نامعتبر');
 if(missing)flags.push('تصویر بدون alt');
 return {url:raw,final:url,code:r.code,title,description,h1,heads,canonical,schemas:[...schemas].slice(0,20),missing,empty,noindex,googlebot:r.googlebot,words:content?content.split(' ').length:0,internal:[...internal].slice(0,260),pagination:[...pagination].slice(0,10),flags}
}
const message=e=>clean(e.name==='AbortError'||e.name==='TimeoutError'?'پایان مهلت اتصال':e.cause?.code||e.code||e.message,105);
async function inspect(read,url,origin){
 try{
  const r=await read(url,origin);
  if(r.code!==200||!/html/i.test(r.headers['content-type']||''))return {url,final:r.final,code:r.code,flags:[r.code===200?'صفحهٔ HTML نیست':'پاسخ '+r.code]};
  return parse(url,r)
 }catch(e){return {url,flags:[message(e)],error:message(e)}}
}
async function mapLimit(arr,limit,fn){
 const out=[];let i=0;
 await Promise.all(Array.from({length:Math.min(arr.length,limit)},async()=>{while(i<arr.length){const n=i++;out[n]=await fn(arr[n],n)}}));
 return out
}
async function pagination(read,origin,valid,step=()=>{}){
 const queue=unique(valid.flatMap(p=>p.pagination||[])),seen=new Set(),extra=[];
 while(queue.length&&seen.size<12){
  const url=queue.shift();if(seen.has(url))continue;seen.add(url);
  step('بررسی پیوندهای صفحه‌بندی '+seen.size);
  const x=await inspect(read,url,origin);extra.push({url,code:x.code,error:x.error,internal:x.internal||[]});
  queue.push(...(x.pagination||[]));await new Promise(r=>setTimeout(r,300));
 }
 for(const p of valid){
  p.directInbound=valid.filter(t=>t.internal.includes(p.url)).length;
  p.listings=extra.filter(t=>t.internal.includes(p.url)).map(t=>t.url);
  p.inbound=p.directInbound+p.listings.length
 }
 return extra
}
async function audit(origin,targets,limit,step=()=>{}){
 const read=reader(),urls=[],todo=[origin+'/sitemap.xml'],seen=new Set(),alerts=[];
 while(todo.length&&seen.size<6&&urls.length<3000){
  const next=todo.shift();if(seen.has(next))continue;seen.add(next);
  try{
   const r=await read(next,origin);if(r.code!==200)throw Error('نقشهٔ سایت با پاسخ '+r.code);
   const $=html.load(r.body,{xmlMode:true});const list=$('loc');
   if(!list.length)throw Error('نشانی در نقشه پیدا نشد.');
   list.each((_,el)=>{try{const u=address($(el).text(),origin);if(u.origin!==origin||u.search||!safePath(u))return;
    if($(el).parent().is('sitemap'))todo.push(u.href);else if($(el).parent().is('url'))urls.push(u.href)
   }catch{}})
  }catch(e){alerts.push(message(e))}
 }
 const map=unique(urls),queue=unique([origin+'/',...targets,...map]).slice(0,limit);
 let complete=0;
 const pages=await mapLimit(queue,2,async url=>{
  const pg=await inspect(read,url,origin);pg.inMap=map.includes(url);
  step('بررسی سلامت صفحه‌ها '+(++complete)+' از '+queue.length);
  await new Promise(resolve=>setTimeout(resolve,300));return pg
 });
 const valid=pages.filter(t=>t.title&&t.code===200);
 const listings=await pagination(read,origin,valid,step);
 if(listings.some(t=>t.code!==200))alerts.push('بخشی از صفحه‌بندی فهرست‌ها خوانده نشد.');
 for(const p of valid){
  if(valid.filter(t=>norm(t.title)===norm(p.title)).length>1)p.flags.push('عنوان تکراری');
  if(p.description&&valid.filter(t=>norm(t.description)===norm(p.description)).length>1)p.flags.push('توضیح تکراری');
 }
 return {at:new Date().toISOString(),origin,discovered:map.length,scheduled:queue.length,covered:map.filter(x=>pages.some(p=>p.url===x&&p.title)).length,alerts,pages,listings};
}
module.exports={clean,norm,unique,address,reader,parse,inspect,mapLimit,audit,message,pagination};
