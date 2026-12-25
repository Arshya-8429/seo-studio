'use strict';
const {fs,path,read,priv,write,launch,chrome,chromeFlags,cache,root,random}=require('../base.cjs');
const {clean,address}=require('./audit.cjs');
const crypto=require('node:crypto');
const conf=path.join(priv,'cms-drafts.json');
const configuredOrigin=process.env.SEO_STUDIO_CMS_ORIGIN?.trim();
const cmsOrigin=configuredOrigin?address(configuredOrigin):null;
if(cmsOrigin&&(cmsOrigin.protocol!=='https:'||cmsOrigin.pathname!=='/'||cmsOrigin.search))throw Error('SEO_STUDIO_CMS_ORIGIN must be an HTTPS origin.');
const publisherOrigin=cmsOrigin?.origin||'';
function required(x,n){if(typeof x!=='string'||!x.trim()||x.length>n)throw Error('فیلد خالی یا بیش از حد طولانی در مقاله وجود دارد.');return x.trim()}
const text=t=>({type:'text',text:t});
function convert(input,origin){
 const slug=required(input.slug,150);
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw Error('نامک انگلیسی، عدد و خط تیره پذیرفته می‌شود.');
 const body=required(input.body,100000).replace(/\r/g,'');
 const blocks=body.split(/\n\s*\n|\n(?=#{2,3} )/).map(x=>x.trim()).filter(Boolean).map(block=>{
  const head=block.match(/^(#{2,3})\s+/);
  if(/^# /.test(block))throw Error('عنوان اصلی را در فیلد عنوان بنویسید.');
  const raw=block.slice(head?.[0].length||0).replace(/\n/g,' '),content=[];
  let index=0;
  for(const match of raw.matchAll(/\[([^\]\n]+)\]\(([^)\s]+)\)/g)){
   if(match.index>index)content.push(text(raw.slice(index,match.index)));
   const href=address(match[2],origin);
   if(href.origin!==origin||href.search||/\/(seo|admin|logout|api)(\/|$)/i.test(href.pathname))throw Error('فقط پیوند متنی داخلی و عمومی سایت پذیرفته می‌شود.');
   content.push({...text(match[1]),marks:[{type:'link',attrs:{href:href.href}}]});index=match.index+match[0].length
  }
  if(index<raw.length)content.push(text(raw.slice(index)));
  return head?{type:'heading',attrs:{level:head[1].length},content}:{type:'paragraph',content}
 });
 if(!blocks.some(n=>n.type==='paragraph')||!blocks.some(n=>n.type==='heading'))throw Error('حداقل یک بند و یک میان‌تیتر با ## در ابتدای خط لازم است.');
 return {contentType:input.contentType==='BLOG'?'BLOG':'ARTICLE',slug,title:required(input.title,240),excerpt:required(input.excerpt,1000),seoTitle:required(input.seoTitle,240),metaDescription:required(input.metaDescription,600),content:JSON.stringify({type:'doc',content:blocks})}
}
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
function html(p){
 const blocks=JSON.parse(p.content).content.map(n=>{
  const tag=n.type==='heading'?'h'+n.attrs.level:'p';
  const inner=n.content.map(t=>t.marks?'<a href="'+esc(t.marks[0].attrs.href)+'">'+esc(t.text)+'</a>':esc(t.text)).join('');
  return '<'+tag+'>'+inner+'</'+tag+'>'
 });
 return '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>'+esc(p.seoTitle)+'</title><meta name="description" content="'+esc(p.metaDescription)+'"><style>body{margin:0;background:#f1f5f4;color:#142e34;font:17px/2.2 Tahoma,Arial,sans-serif}main{max-width:740px;background:white;margin:3vw auto;padding:clamp(20px,5vw,68px);border-top:6px solid #08786d;border-radius:20px}small,a{color:#076d62}h1{font-size:clamp(25px,4vw,36px);line-height:1.75}h2{font-size:22px;margin-top:38px;line-height:1.8}h3{font-size:18px}aside{background:#edf8f5;padding:16px 22px;border-radius:12px}a{text-underline-offset:5px}@media print{body{font-size:13px}main{padding:0}h2,h3{break-after:avoid}p{break-inside:avoid}}</style><main><small>پیش‌نویس برای بازبینی ‌ • ‌ استودیوی سئو</small><h1>'+esc(p.title)+'</h1><aside>'+esc(p.excerpt)+'</aside>'+blocks.join('\n')+'</main></html>'
}
function configure(token){
 if(token===''||token===null){write(conf,{});return}
 if(!/^[\x21-\x7e]{16,512}$/.test(token))throw Error('توکن ویژهٔ پیش‌نویس را بررسی کنید.');
 write(conf,{origin:publisherOrigin,token})
}
function savedToken(){
 const config=read(conf,{});
 return config.origin===publisherOrigin?config.token:null
}
const hasToken=()=>!!savedToken();
async function send(p,transport=fetch,token=savedToken()){
 if(!publisherOrigin||!token)throw Error('دامنه و مجوز ساخت پیش‌نویس پنل باید تنظیم شده باشند.');
 const body=JSON.stringify(p),id='studio-'+crypto.createHash('sha256').update(body).digest('hex');
 const res=await transport(publisherOrigin+'/seo/api/agent/drafts',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token,'Idempotency-Key':id},body,signal:AbortSignal.timeout(25000)});
 if(!res.ok)throw Error('پیش‌نویس تأیید نشد. پاسخ '+res.status+'، مجوز یا تکراری بودن نامک را بررسی کنید.');
 const data=await res.json();
 if(data?.draft?.status!=='DRAFT'||data.draft.slug!==p.slug)throw Error('وضعیت پیش‌نویس تأیید نشد. ابتدا پنل را بررسی کنید.');
 return {slug:p.slug,status:'DRAFT',created:!!data.created}
}
function publisher(p){
 // Only the reviewed document goes into the publisher profile. No Studio or CMS credentials.
 if(!publisherOrigin)throw Error('دامنهٔ پنل تنظیم نشده است.');
 const key=crypto.createHash('sha256').update(publisherOrigin).digest('hex').slice(0,20);
 const extension=path.join(cache,'publisher',key,'extension'),profile=path.join(cache,'publisher',key,'browser');
 fs.mkdirSync(profile,{recursive:true});
 fs.mkdirSync(extension,{recursive:true});
 const manifest=read(path.join(root,'publisher','manifest.json'));
 manifest.content_scripts[0].matches=[publisherOrigin+'/seo/*',publisherOrigin+'/seo'];
 write(path.join(extension,'manifest.json'),manifest);
 fs.copyFileSync(path.join(root,'publisher','publisher.js'),path.join(extension,'publisher.js'));
 const file=path.join(profile,'draft-'+p.slug+'.json');write(file,p);
 const c=launch(chrome,[...chromeFlags,'--user-data-dir='+profile,'--disable-extensions-except='+extension,'--load-extension='+extension,publisherOrigin+'/seo/'],root,'publisher');
 c.unref();return {file}
}
module.exports={publisherOrigin,convert,html,configure,hasToken,send,publisher};
