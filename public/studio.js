'use strict';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],v=id=>$(id).value.trim();
const esc=x=>String(x??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fa=x=>x==null||x===''||!Number.isFinite(Number(x))?'—':Number(x).toLocaleString('fa-IR',{maximumFractionDigits:2});
const date=x=>new Date(x).toLocaleString('fa-IR',{timeZone:'Asia/Tehran',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const number=x=>x===''?null:Number(x.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/٫/g,'.').replace(/[٬,]/g,''));
const rate=(c,i)=>!i||c==null?'—':fa(100*c/i)+'٪';
const format=o=>JSON.stringify(o,null,2),urlText=t=>'<bdi dir="ltr">'+esc(t)+'</bdi>';
const tag=(t,w=false)=>'<span class="tag '+(w?'warning':'')+'">'+esc(t)+'</span>';
const tiles=arr=>'<div class="quad">'+arr.map(([k,x])=>'<div class="tile"><span>'+esc(k)+'</span><b>'+esc(x)+'</b></div>').join('')+'</div>';
const table=(cols,rows,empty='هنوز داده‌ای ثبت نشده است.')=>rows.length?'<div class="table"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<div class="empty">'+esc(empty)+'</div>';
const list=arr=>'<ul>'+arr.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
const sleep=n=>new Promise(r=>setTimeout(r,n));
let state,tab='desk',scanBusy=false,deskTicket=0,displayed,seedConfig;
const tools=[
 ['silo','Silo','افزونهٔ مرورگر برای دیدن خروجی واقعی صفحه در نمایهٔ جداگانه.','scan','nauvalazhar/silo'],
 ['lychee','Lychee','اعتبارسنجی پیوندها به همراه نشانی و کد خطا.','scan','lycheeverse/lychee'],
 ['lhci','Lighthouse CI','آزمون موبایل و ثبت گزارش فنی در هر اجرا.','scan','GoogleChrome/lighthouse-ci'],
 ['vitals','Web Vitals','اندازه‌گیری مرورگر و دریافت کتابخانه برای سایت.','scan','GoogleChrome/web-vitals'],
 ['seo','SEOnaut','خزش، تشخیص خطاهای سایت و خروجی گرفتن از یافته‌ها.','crawl','StJudeWasHere/seonaut'],
 ['gsc','MCP for GSC','بررسی عبارت‌ها و ایندکس با مجوز خواندن گوگل.','google','AminForou/mcp-gsc'],
 ['schema','Next SEO','تولید کد JSON-LD برای انواع داده‌های ساختاریافته.','schema','garmeeh/next-seo'],
 ['seo-by-rank-math','Rank Math SEO','بهینه‌سازی نوشته‌ها در کارگاه اول.','wordpress','rankmath/seo-by-rank-math'],
 ['wordpress-seo','Yoast SEO','تحلیل محتوا و تنظیمات سئو در کارگاه دوم.','wordpress','Yoast/wordpress-seo'],
 ['google-site-kit','Site Kit by Google','فعال در کارگاه اول. آمار زنده به سایت عمومی و حساب مجاز نیاز دارد.','wordpress','google/site-kit-wp'],
 ['redirection','Redirection','مدیریت انتقال‌ها و خطاهای ۴۰۴ در کارگاه دوم.','wordpress','johngodley/redirection'],
 ['webp-uploads','Modern Image Formats','ساخت نسخه‌های بهینهٔ تصاویر در وردپرس.','wordpress','WordPress/performance/tree/trunk/plugins/webp-uploads']
];
function info(t=''){$('activity').textContent=t;$('activity').hidden=!t}
function fail(e){
 const s=e?.message||String(e||'');
 $('err').textContent=s;$('err').hidden=!s;
 if(s){info();$('err').scrollIntoView({block:'nearest'})}
}
async function api(action,payload={}){
 const response=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const r=await response.json();if(!response.ok||r.error&&r.status!=='error')throw Error(r.error||'عملیات انجام نشد.');return r
}
async function busy(el,action){
 if(el.disabled)return;
 fail();el.disabled=true;const txt=el.textContent;
 try{await action()}catch(e){fail(e)}finally{el.disabled=false}
}
function bind(id,fn){$(id).onclick=()=>busy($(id),fn)}
async function poll(action,payload,start){
 info(start);const {job}=await api(action,payload);
 for(;;){
  await sleep(1450);
  const j=await api('job',{job});
  if(j.status==='error')throw Error(j.error);
  if(j.status==='done'){info();return j.result}
  info((j.step==='در حال شروع'?start:j.step)+' …')
 }
}
const site=()=>new URL(v('target')).href;
function jump(s){
 if(!$(s)||$(s).tagName!=='SECTION')return;
 tab=s;
 all('main section').forEach(el=>el.hidden=el.id!==s);
 all('[data-tab]').forEach(n=>{n.classList.toggle('active',n.dataset.tab===s);if(n.dataset.tab===s)$('heading').textContent=n.textContent});
 fail();scrollTo(0,0);
 if(s==='desk')desk();
 if(s==='strategy')window.strategyStudio?.open();
 if(s==='growth')window.growth.open();
 if(s==='crawl')loadProjects().catch(e=>{$('projects').textContent='پس از آماده‌شدن سرویس، «خواندن وضعیت» را بزنید.'});
 if(s==='keywords')records();
 if(s==='tools')sync().then(showTools).catch(fail)
}
async function sync(){state=await api('state');return state}
function renderTargets(){
 $('sites').innerHTML=[...new Set([...state.sites,...(state.plannerSites||[]),...state.history.map(r=>r.target)])].map(s=>'<option value="'+esc(s)+'"></option>').join('');
 $('shortcuts').innerHTML=[...state.sites.slice(0,3),state.demo].map(s=>'<button data-site="'+esc(s)+'" class="'+(v('target')===s?'active':'')+'">'+esc(s===state.demo?'نمونهٔ محلی':new URL(s).hostname)+'</button>').join('');
}
function choose(s){
 $('target').value=s;renderTargets();fail();gExample();$('gresult').hidden=true;
 if(tab==='desk')desk();if(tab==='keywords')records();if(v('config')===seedConfig)schemaExample();
 if(tab==='strategy')window.strategyStudio?.open();
 if(tab==='growth')window.growth.open();
 if(displayed?.target!==s){displayed=null;$('analysis').innerHTML='<p class="empty">برای این نشانی، نوع بررسی را انتخاب کنید.</p>'}
}
function sampleTag(r){return r.target===state.demo?tag('نمونهٔ محلی',true):''}
function scoreBlock(r){
 const s=r.silo,h=r.lighthouse?.scores||{};
 return '<div class="row spread"><strong>'+urlText(r.target)+'</strong>'+sampleTag(r)+'</div>'+tiles([['سئوی فنی',fa(h.seo)],['عملکرد',fa(h.performance)],['دسترس‌پذیری',fa(h.accessibility)],['روش‌های پیشنهادی',fa(h['best-practices'])]])+
 '<small>امتیازهای آزمایشگاهی Lighthouse از ۱۰۰ هستند. هر امتیاز خالی یعنی این شاخص در این نوبت اندازه‌گیری نشد.</small>'+
 (s?'<div class="row space">'+tag('پاسخ '+fa(s.status),s.status!==200)+tag(fa(s.linkCount)+' لینک در صفحه')+(r.lychee?tag(fa(r.lychee.errors)+' خطا در '+fa(r.lychee.total)+' پیوند بررسی‌شده',!!r.lychee.errors):'')+'</div>':'')
}
async function desk(){
 const ticket=++deskTicket;const found=state.history.find(r=>r.target===v('target'));
 $('when').textContent=found?date(found.at):'';
 $('history').innerHTML=table(['صفحه','زمان تهران','کد پاسخ','سئوی فنی','نتیجه',''],state.history.map(h=>[h.target===state.demo?'نمونهٔ محلی':urlText(h.target),esc(date(h.at)),fa(h.code),fa(h.scores?.seo),h.errors?tag('ناقص',true):'تکمیل شد','<button class="plain" data-report="'+esc(h.id)+'">جزئیات</button>']));
 if(!found){$('recent').innerHTML='<div class="empty">برای این نشانی هنوز گزارشی ندارید. «بررسی کامل» را بزنید یا از «نمونهٔ محلی» برای دیدن یک آزمون ذخیره‌شده استفاده کنید.</div>';return}
 const r=await api('report',{id:found.id});if(ticket!==deskTicket)return;
 $('recent').innerHTML='<article class="box">'+scoreBlock(r)+'<button class="plain space" data-report="'+esc(r.id)+'">نمایش جزئیات و پیشنهادها ←</button></article>'
}
function analysis(r){
 displayed=r;
 const s=r.silo,l=r.lychee,h=r.lighthouse,vs=r.vitals||{},ms=k=>vs[k]==null?'—':fa(Math.round(vs[k]))+' ms';
 const labLcp=h?.audits.find(a=>a.id==='largest-contentful-paint');
 let html='<div class="box">'+scoreBlock(r)+'<small>'+date(r.at)+'</small><div class="row space"><button data-transfer="note">انتقال به کارهای روزانه</button>'+(s&&r.target!==state.demo?'<button data-rc-to="pages">بررسی ایندکس در RC6</button>':'')+(s?.meta?.title?'<button data-transfer="draft">استفاده از عنوان در وردپرس</button>':'')+'<button data-transfer="print">چاپ گزارش</button></div></div>';
 if(r.errors.length)html+='<div class="callout space"><b>بخش‌های ناتمام</b>'+list(r.errors)+'</div>';
 const advice=[...r.issues];
 if(labLcp?.detail)advice.unshift('عنصر اصلی صفحه در آزمون موبایل Lighthouse پس از '+labLcp.detail+' دیده شد. اندازهٔ تصویر اصلی، زمان پاسخ سرور و فایل‌های مانع نمایش را بررسی کنید.');
 if(advice.length)html+='<div class="box space"><h2>پیشنهادهای بررسی</h2>'+list(advice)+'</div>';
 if(s){
  html+='<div class="box space"><h2>صفحهٔ رندرشده با '+esc(s.engine||'Silo')+'</h2>'+table(['ویژگی','خروجی'],[
   ['عنوان',esc(s.meta.title)],['توضیحات',esc(s.meta.description)],['نشانی اصلی',urlText(s.meta.canonical||'—')],['دستور ربات‌ها',esc([s.crawl.robotsMeta,s.crawl.googlebotMeta,s.xRobots].filter(Boolean).join(' · ')||'دستور صریح دیده نشد')],['زبان و کلمه‌ها',esc(s.lang)+' · '+fa(s.words)],['دادهٔ ساختاریافته',esc(s.structured.join(' · ')||'—')],['تصویر با alt خالی یا ناموجود',fa(s.blankAlt)+' از '+fa(s.images)]])+
   '<details><summary>تیترها و اطلاعات شبکه‌های اجتماعی</summary>'+list(s.heads.map(a=>a.tag+' — '+a.text))+'<pre>'+esc(format(s.social))+'</pre></details></div>';
  html+='<div class="box space"><h2>Web Vitals</h2>'+tiles([['LCP',ms('LCP')],['INP',ms('INP')],['CLS',vs.CLS==null?'—':vs.CLS.toFixed(3)],['TTFB',ms('TTFB')]])+'<small>این داده‌ها از یک بازدید آزمایشی جدا از Lighthouse به دست آمده‌اند. خط تیره یعنی شاخص ثبت نشده است. INP به تعامل نیاز دارد. گزارش کاربران واقعی به نصب روی سایت و نمونهٔ کافی نیاز دارد.</small></div>'
 }
 if(l)html+='<div class="box space"><h2>لینک‌های داخلی با Lychee</h2><p>'+fa(l.total)+' بررسی، '+fa(l.ok)+' پاسخ موفق، '+fa(l.errors)+' خطا و '+fa(l.redirects)+' انتقال.</p>'+table(['پیوند','جزئیات'],l.details.map(a=>[urlText(a.url),esc(a.status)]),l.total?'خطای ثبت‌شده‌ای برای نمایش وجود ندارد.':'پیوند واجد شرایطی برای بررسی نبود.')+'</div>';
 if(h)html+='<div class="box space"><h2>جزئیات Lighthouse CI</h2><div class="row"><a href="/api/report-download?id='+esc(r.id)+'&amp;format=html" download>دریافت گزارش تعاملی HTML</a><a href="/api/report-download?id='+esc(r.id)+'" download>دریافت گزارش JSON</a></div>'+list(h.audits.map(a=>a.title+(a.detail?' · '+a.detail:'')))+'</div>';
 $('analysis').innerHTML=html;return r
}
async function scan(mode){
 if(scanBusy)return;const target=site();scanBusy=true;
 all('.run').forEach(b=>b.disabled=true);
 try{
  const result=await poll('scan',{site:target,mode},'بررسی دسترسی به صفحه');
  await sync();choose(result.target);jump('scan');analysis(result);
  $('analysis').scrollIntoView({block:'start'})
 }finally{scanBusy=false;all('.run').forEach(b=>b.disabled=false)}
}
function showTools(){
 const count=tools.filter(([k])=>state.tools[k]).length;
 $('tool-count').textContent=fa(count)+' از ۱۲ ابزار نصب‌شده';
 const titles={database:'پایگاه محلی',seonaut:'SEOnaut',rank:'کارگاه اول',yoast:'کارگاه دوم'};
 $('services').innerHTML='<div class="row">'+Object.entries(state.progress).map(([k,t])=>tag(titles[k]+' · '+t,t!=='آماده')).join('')+'</div>';
 $('toollist').innerHTML=tools.map(([k,n,desc,t,repo])=>'<article class="box"><div class="row spread"><h3 dir="ltr">'+esc(n)+'</h3>'+tag(state.tools[k]||'تأیید نشده',!state.tools[k])+'</div><p>'+esc(desc)+'</p><div class="row spread"><button data-jump="'+t+'">ورود به بخش</button><a href="https://github.com/'+repo+'" target="_blank" rel="noopener">مخزن ↗</a></div></article>').join('')
}
async function loadProjects(add=false){
 const rows=await api('crawl',add?{add:true,site:site()}:{});
 $('projects').innerHTML=table(['دامنه','صفحه‌های خزش‌شده','مشکلات','وضعیت آخرین خزش'],rows.map(p=>[urlText(p.url),fa(p.latest?.urls),fa(p.latest?.issues),!p.latest?'هنوز آغاز نشده':p.latest.finish==='NULL'?'در حال اجرا':esc(p.latest.finish)]));
}
async function native(mode,id){
 const win=window.open('about:blank','_blank');if(win){win.opener=null;win.document.title='در حال ورود';win.document.body.textContent='در حال ورود به محیط محلی…'}
 try{info('در حال ورود به پنل محلی…');const r=await api('native',{mode,id});info();if(win)win.location.replace(r.url);else location.href=r.url}
 catch(e){if(win)win.close();throw e}
}
function schemaExample(){
 const u=v('target'),origin=(()=>{try{return new URL(u).origin}catch{return 'https://example.com'}})();
 const kind=v('kind'),samples={
 ArticleJsonLd:{headline:'عنوان واقعی نوشته',datePublished:'2026-12-01',author:'نام نویسنده',url:u},
 OrganizationJsonLd:{name:'نام مجموعه',url:origin},ProductJsonLd:{name:'نام کالا',description:'توضیح کالا',offers:{price:1500000,priceCurrency:'IRR',availability:'https://schema.org/InStock',url:u}},
 LocalBusinessJsonLd:{type:'LocalBusiness',name:'نام کسب‌وکار',address:{streetAddress:'خیابان',addressLocality:'شهر',addressCountry:'IR'},url:u},
 FAQJsonLd:{questions:[{question:'پرسش واقعی کاربر',answer:'پاسخ قابل مشاهده در صفحه'}]},
 BreadcrumbJsonLd:{items:[{name:'خانه',item:origin+'/'},{name:'صفحه',item:u}]},
 CourseJsonLd:{name:'نام دوره',description:'توضیحات واقعی',provider:{name:'نام آموزشگاه',url:origin}},
 };
 seedConfig=format(samples[kind]||{name:'نام',url:u,description:'توضیحات'});$('config').value=seedConfig;$('markup').value=''
}
const toCSV=value=>{let s=String(value??'');if(/^[\t\r\n =+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
const cols=['site','query','at','period','last','market','device','impressions','clicks','position','leads','note'];
function exportCSV(){
 const file=['\uFEFF'+cols.join(','),...state.records.map(r=>cols.map(c=>toCSV(r[c])).join(','))].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file],{type:'text/csv;charset=utf-8'}));a.download='seo-records.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function csvRows(text){
 const raw=text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').trim(),lines=[];let record=[],s='',quote=false;
 const head=raw.split('\n')[0],sep=head.includes('\t')?'\t':head.includes(';')?';':',';
 for(let i=0;i<raw.length;i++){
  const c=raw[i];if(c==='"'){if(quote&&raw[i+1]==='"'){s+='"';i++}else quote=!quote}
  else if(!quote&&(c===sep||c==='\n')){record.push(s.trim());s='';if(c==='\n'){lines.push(record);record=[]}}
  else s+=c;
 }
 record.push(s.trim());lines.push(record);
 const headers=lines.shift();
 const ix=[/query|queries|عبارت|جستجو|پرس.?وجو|جست‌وجو/i,/click|کلیک/i,/impression|نمایش/i,/position|جایگاه|رتبه|موقعیت/i].map(re=>headers.findIndex(h=>re.test(h)));
 if(ix.includes(-1))throw Error('فایل CSV مربوط به عبارت‌های جست‌وجو را انتخاب کنید. ستون‌ها باید شامل Top queries، Clicks، Impressions و Position باشند.');
 return lines.filter(r=>r[ix[0]]).map(r=>{const [q,c,i,p]=ix.map(j=>r[j]);const clicks=number(c),impressions=number(i),position=number(p);
 if(![clicks,impressions].every(Number.isFinite)||position!==null&&!Number.isFinite(position))throw Error('مقادیر آماری CSV را بررسی کنید.');
 return {query:q,clicks,impressions,position}})
}
function records(){
 const data=state.records.filter(r=>r.site===v('target'));
 $('recents').innerHTML=table(['عبارت و زمان ثبت','بازه','کلیک / نمایش','نرخ کلیک','جایگاه','نتیجهٔ تجاری','یادداشت'],data.map(r=>[esc(r.query)+'<small>'+date(r.at)+'</small>',esc(r.last)+'<small>'+fa(r.period)+' روز · '+esc(r.market)+' · '+esc(r.device)+'</small>',fa(r.clicks)+' / '+fa(r.impressions),rate(r.clicks,r.impressions),fa(r.position),fa(r.leads),esc(r.note)+'<small>'+fa(r.checks.filter(Boolean).length)+' از ۴ بررسی</small>']));
 $('export').disabled=!state.records.length;trend();
}
function trend(){
 const target=v('target'),q=v('query'),device=v('device'),market=v('market'),period=Number(v('period'));
 const entries=state.records.filter(r=>r.site===target&&r.query===q&&r.device===device&&r.market===market&&r.period===period&&r.position!==null&&r.last)
  .sort((a,b)=>b.last.localeCompare(a.last));
 const last=entries[0],prior=entries.find(x=>x.last!==last?.last);
 const panel=$('trend');panel.replaceChildren();if(!last)return;
 const change=prior?prior.position-last.position:null;
 panel.innerHTML='<div class="callout space"><b>آخرین میانگین جایگاه ثبت‌شده برای این عبارت و صفحه</b>'+
  tiles([['تا تاریخ',last.last],['میانگین جایگاه',fa(last.position)],['بازهٔ قبلی',prior?fa(prior.position):'—'],['تغییر جایگاه',change===null?'—':change===0?'ثابت':fa(Math.abs(change))+(change>0?' بهتر':' ضعیف‌تر')]])+
  '<small>فقط دوره‌های هم‌طول با بازار و دستگاه یکسان مقایسه شده‌اند. میانگین جایگاه، حضور همیشگی در سه نتیجهٔ اول را نشان نمی‌دهد.</small></div>';
}
function googleArea(){
 $('g-status').textContent=state.credential?'فایل ثبت شده · اتصال را آزمایش کنید':'بدون مجوز زنده';
 const t=state.google.tools||[];$('gtool').innerHTML=t.map(x=>'<option>'+esc(x.name)+'</option>').join('');
 if(t.length){$('gtool').value='get_search_analytics';gExample()}
 else $('gargs').value='{}';
 $('imports').innerHTML=state.imports.map((o,i)=>'<option value="'+i+'">'+esc(o.site+' · '+o.range+' · '+date(o.at))+'</option>').join('')||'<option value="">هنوز گزارشی وارد نشده است</option>';
 googleTable();
}
function googleTable(){
 const rows=state.imports[Number(v('imports'))]?.rows||[];
 const headers=['عبارت','نمایش','کلیک','نرخ کلیک','جایگاه','ثبت روزانه'];
 $('gtable').innerHTML='<div class="space">'+table(headers,rows.map((r,i)=>[esc(r.query),fa(r.impressions),fa(r.clicks),rate(r.clicks,r.impressions),fa(r.position),'<button class="plain" data-query="'+i+'">انتخاب عبارت</button>']))+'</div><small>برای ثبت آمار یک صفحه، فیلتر همان صفحه را در سرچ کنسول اعمال کنید.</small>';
}
function transferQuery(index){
 const report=state.imports[Number(v('imports'))];
 const row=report?.rows?.[index];if(!row)return;
 if(['query','note','impressions','clicks','position','leads','last'].some(k=>v(k))||all('.checks input:checked').length){
  if(!confirm('فرم روزانه با اطلاعات این عبارت جایگزین شود؟ سوابق ذخیره‌شده باقی می‌مانند.'))return
 }
 $('record').reset();
 choose(siteOrigin(v('target'))===siteOrigin(report.site)?v('target'):new URL(report.site).href);
 $('query').value=row.query;
 $('numfields').oninput();jump('keywords');$('query').focus();
 info('عبارت وارد شد. نشانی صفحهٔ هدف و آمار مخصوص همان صفحه را بررسی کنید.')
}
function siteOrigin(s){try{return new URL(s).origin}catch{return ''}}
function gExample(){
 const selected=state.google.tools.find(t=>t.name===v('gtool'));if(!selected)return;
 const props=selected.schema.properties||{},args={};
 for(const [k,val] of Object.entries(props)){
  if(k==='site_url'){try{const domain=new URL(v('target')).hostname.replace(/^www\./,'');args[k]=domain==='127.0.0.1'?'':'sc-domain:'+domain}catch{args[k]=''}}
  else if(k==='page_url')args[k]=v('target');
  else if(k==='dimensions')args[k]='query';
  else if(k==='days')args[k]=28;
  else if(k==='row_limit')args[k]=25;
  else if(selected.schema.required?.includes(k))args[k]=val.type==='array'?[]:val.default??'';
 }
 $('gargs').value=format(args);
 $('gargs').title=Object.keys(props).join(', ')
}
function jsonText(id){try{return JSON.parse(v(id))}catch{throw Error('ساختار JSON معتبر نیست. علامت نقل‌قول و ویرگول‌ها را بررسی کنید.')}}
async function google(name,params={}){
 const answer=await poll('google',{name,params},'در حال اجرای MCP سرچ کنسول');
 $('gresult').hidden=false;$('gresult').textContent=typeof answer.result==='string'?answer.result:format(answer.result);$('gresult').scrollIntoView({block:'nearest'});
}
function initControls(){
 $('target').onchange=()=>{try{choose(site())}catch{fail('نشانی باید با http یا https شروع شود.')}};
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.tab||d.jump)jump(d.tab||d.jump);
  else if(d.site)choose(d.site);
  else if(d.query!==undefined)transferQuery(Number(d.query));
  else if(d.transfer&&displayed){
   if(d.transfer==='print'){window.print();return}
   if(d.transfer==='draft'){
    if(v('article-title')&&!confirm('عنوان قبلی در فرم پیش‌نویس جایگزین شود؟'))return;
    $('article-title').value=displayed.silo.meta.title.slice(0,220);$('draft-result').replaceChildren();jump('wordpress');$('article-text').focus();
    info('عنوان صفحه در فرم قرار گرفت. متن را بررسی و سپس پیش‌نویس محلی را ذخیره کنید.')
   }else{
    const r=displayed,lcp=r.lighthouse?.audits.find(a=>a.id==='largest-contentful-paint')?.detail;
    const note=['بررسی '+date(r.at),r.lighthouse?'سئوی فنی '+fa(r.lighthouse.scores.seo)+' از ۱۰۰':'',lcp?'LCP موبایل '+lcp:'',...r.issues].filter(Boolean).join(' · ');
    if(!$('note').value.includes(note))$('note').value=[v('note'),note].filter(Boolean).join('\n');
    jump('keywords');$('query').focus();info('یادداشت بررسی در فرم قرار گرفت. عبارت هدف را وارد کنید و پس از مرور فرم ذخیره کنید.')
   }
  }
  else if(d.scan)busy(b,()=>scan(d.scan));
  else if(d.report)busy(b,async()=>{const r=await api('report',{id:d.report});choose(r.target);jump('scan');analysis(r)});
  else if(d.open)busy(b,()=>native(d.open,d.doc?Number(d.doc):undefined));
  else if(d.gsc)busy(b,()=>google(d.gsc))
 });
 bind('silo',async()=>{await api('silo',{site:site()});info('صفحه در نمایهٔ مخصوص Silo باز شد. از منوی افزونه‌ها Silo را انتخاب کنید.')});
 bind('refresh',async()=>{await sync();await desk()});
 bind('tool-update',async()=>{await sync();showTools()});
 bind('reload-crawl',()=>loadProjects());
 bind('add-crawl',()=>loadProjects(true));
 $('kind').innerHTML=state.choices.sort().map(s=>'<option>'+esc(s)+'</option>').join('');
 $('kind').value='ArticleJsonLd';$('kind').onchange=schemaExample;schemaExample();
 bind('generate',async()=>{$('markup').value=(await api('schema',{kind:v('kind'),config:jsonText('config')})).text});
 bind('copy-schema',async()=>{if(!v('markup'))throw Error('ابتدا کد را بسازید.');await navigator.clipboard.writeText(v('markup'));$('copy-schema').textContent='کپی شد';setTimeout(()=>$('copy-schema').textContent='کپی کد',1800)});
 bind('draft',async()=>{
  const r=await poll('draft',{profile:v('profile'),title:v('article-title'),content:v('article-text')},'ساخت پیش‌نویس محلی وردپرس');
  $('draft-result').innerHTML='<button data-open="'+esc(r.profile)+'" data-doc="'+Number(r.id)+'">ویرایش پیش‌نویس '+fa(r.id)+' ↗</button>';
 });
 $('photo').onchange=()=>busy($('photo'),async()=>{
  const f=$('photo').files[0];if(!f)return;if(f.size>9*1024*1024)throw Error('حداکثر حجم ۹ مگابایت است.');
  const content=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=no;reader.readAsDataURL(f)});
  const r=await poll('media',{content},'واردکردن تصویر در وردپرس');
  $('sizes').innerHTML=table(['اندازه','عرض','ارتفاع','فرمت','حجم به بایت',''],r.files.map(a=>[esc(a.name),fa(a.width),fa(a.height),esc(a.type),fa(a.bytes),'<a href="/api/image?file='+encodeURIComponent(a.file)+'" download>دریافت تصویر</a>']),'نسخهٔ کوچک‌تر ساخته نشد. تصویر اصلی در کتابخانه ذخیره شد.');
  $('photo').value=''
 });
 $('credential').onchange=()=>busy($('credential'),async()=>{
  const f=$('credential').files[0];if(!f)return;
  if(f.size>50000)throw Error('فایل مجوز را بررسی کنید.');
  await api('credential',{credential:JSON.parse(await f.text())});$('credential').value='';await sync();googleArea();await google('list_properties')
 });
 $('csv').onchange=()=>busy($('csv'),async()=>{
  const f=$('csv').files[0];if(!f)return;if(f.size>4000000)throw Error('فایل حداکثر ۴ مگابایت باشد.');
  const rows=csvRows(await f.text());
  await api('import',{site:site(),range:v('range')||f.name,rows});await sync();googleArea();$('imports').value='0';googleTable();$('csv').value=''
 });
 $('imports').onchange=googleTable;$('gtool').onchange=gExample;bind('gcall',()=>google(v('gtool'),jsonText('gargs')));
 $('queries').innerHTML=[...new Set(state.records.map(r=>r.query))].map(q=>'<option value="'+esc(q)+'"></option>').join('');
 const metrics={impressions:'نمایش',clicks:'کلیک',position:'میانگین جایگاه',leads:'اقدام موفق صفحه'};
 $('numfields').innerHTML=Object.entries(metrics).map(([k,t])=>'<div><label for="'+k+'">'+t+'</label><input id="'+k+'" inputmode="decimal" placeholder="—"></div>').join('');
 $('numfields').oninput=()=>{$('rate').textContent='نرخ کلیک پیشنهادی برای ثبت  '+rate(number(v('clicks')),number(v('impressions')))};
 for(const name of ['query','market','device','period'])$(name).addEventListener('input',trend);
 $('record').onsubmit=ev=>{
  ev.preventDefault();busy(ev.submitter,async()=>{
   const p={site:site(),period:Number(v('period')),checks:all('.checks input').map(x=>x.checked)};
   for(const k of ['query','note','device','market','last'])p[k]=v(k);
   for(const k of Object.keys(metrics)){p[k]=number(v(k));if(Number.isNaN(p[k]))throw Error('مقدار '+metrics[k]+' باید عدد باشد.')}
   await api('record',p);await sync();records();renderTargets();info('نوبت جدید در پوشهٔ پروژه ذخیره شد.');$('recents').scrollIntoView({block:'nearest'})
  })
 };
 bind('export',exportCSV);
 bind('shut',async()=>{if(!confirm('برنامه و سرویس‌های محلی بسته شوند؟'))return;await api('stop');$('shell').hidden=true;$('locked').hidden=false;$('entry').textContent='فرمان توقف ارسال شد. برای اجرای دوباره، Start.cmd را باز کنید.'});
}
(async()=>{
 try{
  const view=new URLSearchParams(location.search).get('view');
  const initialView=view==='rc6'?'strategy':view==='growth'?'growth':'desk';
  const k=location.hash.slice(1);if(k){history.replaceState(null,'','/'+location.search);await api('login',{access:k})}
  await sync();$('target').value=initialView==='growth'?(state.plannerSites[0]||state.sites[0]||'https://example.com/'):state.history.find(r=>r.target!==state.demo&&!r.errors)?.target||state.demo;renderTargets();initControls();googleArea();showTools();jump(initialView);
  $('locked').hidden=true;$('shell').hidden=false;
 }catch(e){$('entry').textContent=e.message}
})();
