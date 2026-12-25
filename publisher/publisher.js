(()=>{
 'use strict';
 if(location.protocol!=='https:'||!/^\/seo(?:\/|$)/.test(location.pathname)||/^\/seo\/(api|auth|login|sign-in)(\/|$)/.test(location.pathname)||document.querySelector('input[type=password]'))return;
 const host=document.createElement('div'),shadow=host.attachShadow({mode:'closed'});
 host.style.cssText='all:initial;position:fixed;bottom:14px;left:14px;z-index:2147483645';
 shadow.innerHTML='<style>details{direction:rtl;font:14px/1.9 Tahoma,Arial;background:#fff;color:#12333a;box-shadow:0 6px 40px #0234;max-width:min(460px,86vw);border:1px solid #bbd5d4;border-radius:14px;padding:12px 18px}button,summary{cursor:pointer;font:inherit;color:#066254;font-weight:700}button{border:1px solid;padding:7px 12px;border-radius:9px;margin:6px;background:white}button:disabled{opacity:.45}input{width:100%}pre{max-height:43vh;overflow:auto;white-space:pre-wrap;font:inherit}</style><details><summary>استودیوی سئو ‌ • ‌ ورود نوشته</summary>پس از ورود به پنل، فایل JSON استودیو را انتخاب و نوشته را مرور کنید.<input type=file accept=".json,application/json"><pre></pre><output></output><div><button disabled>ذخیرهٔ پیش‌نویس</button><button disabled>انتشار عمومی</button></div></details>';
 document.body.appendChild(host);
 const file=shadow.querySelector('input'),out=shadow.querySelector('output'),preview=shadow.querySelector('pre'),buttons=[...shadow.querySelectorAll('button')];
 const lock=on=>buttons.forEach(b=>b.disabled=on);
 let post,revision=0;
 file.onchange=async e=>{
  if(!e.isTrusted)return;
  const n=++revision;post=null;lock(true);preview.textContent='';out.textContent='';
  try{
   const f=file.files[0];if(!f||f.size>999999)throw Error();
   const raw=JSON.parse(await f.text());if(n!==revision)return;
   const candidate={};
   for(const k of ['contentType','slug','title','excerpt','seoTitle','metaDescription','content']){
    if(typeof raw[k]!=='string'||!raw[k].trim())throw Error();candidate[k]=raw[k]
   }
   if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw.slug)||!['ARTICLE','BLOG'].includes(raw.contentType))throw Error();
   const doc=JSON.parse(raw.content);
   if(doc.type!=='doc'||!doc.content.length)throw Error();
   const paragraphs=doc.content.map(b=>{
    if(!['heading','paragraph'].includes(b.type))throw Error();
    return b.content.map(t=>{
     if(t.type!=='text'||typeof t.text!=='string')throw Error();
     if(!t.marks)return t.text;
     const dest=new URL(t.marks[0].attrs.href);
     if(dest.origin!==location.origin||dest.username||dest.password||dest.search||t.marks.length!==1||t.marks[0].type!=='link')throw Error();
     return t.text+' ('+dest.pathname+')'
    }).join('')
   });
   preview.textContent=[raw.title,raw.contentType+' / '+raw.slug,raw.excerpt,raw.seoTitle,raw.metaDescription,...paragraphs].join('\n\n');
   post=candidate;lock(false)
  }catch{out.textContent='فایل مقاله معتبر نیست.'}
 };
 buttons.forEach((b,i)=>b.onclick=async e=>{
  if(!e.isTrusted||!post||b.disabled)return;
  const status=i?'PUBLISHED':'DRAFT';
  if(!confirm((i?'همین حالا برای عموم منتشر شود؟':'در پنل پیش‌نویس ساخته شود؟')+'\n'+post.title+'\n'+post.slug))return;
  lock(true);file.disabled=true;out.textContent='در انتظار پاسخ پنل مدیریت…';
  try{
   const res=await fetch('/seo/api/posts',{method:'POST',credentials:'same-origin',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({...post,status})});
   if(!res.ok)throw Error('پاسخ '+res.status+' دریافت شد. مجوز و تکراری نبودن نامک را بررسی کنید.');
   const result=await res.json();
   if(result.post?.slug!==post.slug||result.post.status!==status)throw Error();
   out.textContent=i?'انتشار تأیید شد.':'پیش‌نویس ذخیره شد. برای انتشار آن را در پنل باز کنید.';post=null
  }catch(error){out.textContent=error.message.startsWith('پاسخ')?error.message:'وضعیت ارسال نامشخص است. پیش از تلاش بعدی فهرست نوشته‌ها را بررسی کنید.'}
  finally{file.disabled=false}
 });
})();
