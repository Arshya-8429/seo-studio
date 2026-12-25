'use strict';
window.growth=(()=>{
 let data,section='today',opened=0,edit=null,dirty=false,request='',filter='',term='',writing='',brief='';
 const tabs={today:'برنامهٔ امروز',words:'تحقیق کلمات',results:'رقبای گوگل',writer:'مقاله و انتشار',sources:'اتصال داده‌ها'};
 const host=()=>$('growth'),publisherEnabled=()=>data.publisher===true;
 const btn=(act,text,val='',cls='')=>'<button type="button" class="'+cls+'" data-growth="'+act+'" data-gv="'+esc(val)+'">'+esc(text)+'</button>';
 const file=(id,label,ext='.json')=>'<label class="file">'+esc(label)+'<input type="file" id="gr-'+id+'" accept="'+ext+'"></label>';
 const link=(url,txt)=>{try{const u=new URL(url);if(!/^https?:$/.test(u.protocol))return '—';return '<a target="_blank" rel="noopener noreferrer" href="'+esc(u.href)+'">'+esc(txt||u.pathname)+' ↗</a>'}catch{return '—'}};
 const field=(id,label,value='',attrs='')=>'<label for="gr-'+id+'">'+label+'</label><input id="gr-'+id+'" value="'+esc(value)+'" '+attrs+'>';
 const area=(id,label,value='',n=3)=>'<label for="gr-'+id+'">'+label+'</label><textarea id="gr-'+id+'" rows="'+n+'">'+esc(value)+'</textarea>';
 const readableDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))?new Date(s).toLocaleDateString('fa-IR-u-ca-gregory',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}):s;
 const val=id=>v('gr-'+id),empty=s=>'<p class="empty">'+esc(s)+'</p>',small=s=>'<small>'+esc(s)+'</small>';
 const box=(title,s)=>'<div class="box">'+(title?'<h2>'+esc(title)+'</h2>':'')+s+'</div>';
 const row=s=>'<div class="row">'+s+'</div>';
 const requestApi=(mode,params={})=>api('growth',{site:data.origin,mode,...params});
 const go=(s,l,cls='')=>btn('tab',l||tabs[s],s,cls);
 function weeklySearch(report){
  if(!report?.days?.length)return '';
  const found=new Map(report.days.map(day=>[day.date,day]));
  const first=Date.parse(report.from),dayMs=86400000;
  const weeks=Array.from({length:4},(_,week)=>{
   const days=Array.from({length:7},(_,i)=>new Date(first+(week*7+i)*dayMs).toISOString().slice(0,10));
   const rows=days.map(day=>found.get(day)).filter(Boolean);
   return {from:days[0],to:days[6],covered:rows.length,clicks:rows.reduce((n,r)=>n+r.clicks,0),
           impressions:rows.reduce((n,r)=>n+r.impressions,0)};
  }).reverse();
  const maxClicks=Math.max(1,...weeks.map(w=>w.clicks)),maxImpressions=Math.max(1,...weeks.map(w=>w.impressions));
  const measure=(label,value,max,kind,available)=>'<div class="gr-measure"><span>'+label+'</span>'+
   (available?'<meter class="'+kind+'" min="0" max="'+max+'" value="'+value+'" aria-label="'+label+'"></meter>':'<span>—</span>')+
   '<b>'+fa(available?value:null)+'</b></div>';
  return box('کلیک و نمایش به تفکیک هفته',small('دوره‌های هفت‌روزهٔ بدون هم‌پوشانی. هر شاخص مقیاس خودش را دارد.')+
   '<div class="gr-weeks">'+weeks.map(w=>'<div class="gr-week"><b>'+esc(readableDate(w.from)+' تا '+readableDate(w.to))+'</b>'+
   (w.covered<7?small(fa(w.covered)+' از ۷ روز گزارش دارد'):'')+
   measure('کلیک',w.clicks,maxClicks,'gr-clicks',w.covered>0)+
   measure('نمایش',w.impressions,maxImpressions,'gr-impressions',w.covered>0)+'</div>').join('')+'</div>'+
   '<details><summary>'+fa(report.days.length)+' روز قابل مشاهده</summary>'+
   table(['تاریخ','کلیک','نمایش','جایگاه'],report.days.slice().reverse().map(d=>[esc(readableDate(d.date)),fa(d.clicks),fa(d.impressions),fa(d.position)]))+'</details>')
 }
 function summary(){
  const {audit:a,focus,performance:p,insights:i,gsc:g,serp:s,history:h}=data;
  const stats=tiles([['کلیک در گوگل',fa(g?.total.clicks)],['نمایش در گوگل',fa(g?.total.impressions)],['نرخ کلیک',g?fa(g.total.ctr)+'٪':'—'],['میانگین جایگاه',fa(g?.total.position)]]);
  const actions=i.todo.slice(0,3).map((t,j)=>'<div class="gr-next"><b>'+fa(j+1)+'</b><div><h3>'+esc(t.title)+'</h3><p>'+esc(t.body)+'</p>'+link(t.url,new URL(t.url).pathname==='/'?'صفحهٔ اصلی':'باز کردن صفحه')+'</div></div>').join('');
  const work='<div class="gr-work">'+box('اولویت‌های امروز',actions||'مورد فوری از داده‌های فعلی استخراج نشد.')+box('سلامت سایت',
    (a?'<strong class="gr-score">'+fa(a.covered)+' <small>از '+fa(a.discovered)+' صفحهٔ نقشه</small></strong>'+small('بررسی کامل در '+date(a.at))+(focus?small('پایش اخیر '+fa(focus.count)+' نشانی در '+date(focus.at)):''):'<p>بررسی کامل را اجرا کنید.</p>')+
    (p?'<div class="gr-line">سئوی فنی موبایل <b>'+fa(p.seo)+' / ۱۰۰</b></div><div class="gr-line">عملکرد موبایل <b>'+fa(p.score)+' / ۱۰۰</b></div>'+small('Lighthouse خانه، '+p.date+'، یک اجرای آزمایشگاهی'):'')+
    '<div class="gr-line">صفحهٔ نیازمند بررسی <b>'+fa(i.affected.length)+'</b></div><div class="gr-line">نیازمند پیوند از متن مرتبط <b>'+fa(i.weak.length)+'</b></div>'+
    row(btn('run','بررسی کامل','full')+btn('export','ذخیرهٔ گزارش')) )+'</div>';
  const main='<div class="row spread"><div><b>عملکرد جست‌وجو</b>'+(g?small(readableDate(g.from)+' تا '+readableDate(g.to)+' ‌ · ‌ '+g.source):small('گزارش گوگل را از اتصال داده‌ها وارد کنید.'))+'</div>'+tag(data.google?'مجوز محلی گوگل':g?'گزارش ذخیره‌شده':'بدون گزارش',!data.google)+'</div>'+stats+work;
  const warnings=[...i.warnings,...i.affected.map(p=>p.url+' — '+p.flags.join('، '))];
  const rc=i.rc6,t=i.trend;
  const tracking=box('استراتژی ۹۰روزهٔ RC6',(rc?'<h3>'+esc(rc.label)+'</h3>'+small(fa(rc.pages)+' صفحه، '+fa(rc.goals.length)+' عبارت، '+fa(rc.completed)+' اقدام تکمیل‌شده')+
   (rc.cards.length?table(['اقدام باز','مسئول','موعد','وضعیت'],rc.cards.map(c=>[esc(c.title),esc(c.owner||'—'),urlText(c.due||'—'),tag(c.dateStatus||c.status,c.dateStatus==='گذشته')+small(c.issues.join('، '))])):small('هنوز کار باز در دوره ثبت نشده است. اولویت‌های بالا پیشنهادهای پایش روزانه‌اند.')):small('صفحه‌ها، کلمات و آمار پایه را برای بازبینی وارد یک دورهٔ تازه کنید.'))+
   row('<button data-jump="strategy">باز کردن RC6</button>'+btn('period','ساخت دوره از این گزارش')));
  const delta=t?box('تغییر نسبت به گزارش قبل',small('پایان بازهٔ قبل '+t.previous+' و بازهٔ جاری '+t.current+(t.overlap?'، دو بازه هم‌پوشانی دارند.':''))+table(['عبارت','تغییر کلیک','تغییر نمایش','بهبود جایگاه'],t.queries.slice(0,30).map(q=>[esc(q.query),fa(q.clicks),fa(q.impressions),fa(q.improvement)]))):'';
  return main+weeklySearch(g)+(warnings.length?box('موارد نیازمند بررسی',list(warnings)):'')+tracking+delta+
   box('نمایش بدون کلیک',small('صفحه‌های همین سایت با حداقل ۲ نمایش و میانگین جایگاه ۳ تا ۲۰. تعداد کم نمایش برای نتیجه‌گیری قطعی کافی نیست.')+
   table(['صفحه','نمایش','جایگاه','لینک داخلی'],i.opportunities.map(p=>[link(p.page,p.title||new URL(p.page).pathname),fa(p.impressions),fa(p.position),p.weak?tag('بررسی شود',true):'—'])))+
   (i.weak.length?box('پیوندهای داخلی',small('در HTML نمونه، خارج از صفحه‌بندی فهرست‌ها پیوندی به این مقصدها دیده نشد.')+table(['مقصد پیشنهادی','ورودی از فهرست'],i.weak.map(p=>[link(p.url,p.title),p.listings?.length?p.listings.map(u=>link(u,'صفحهٔ '+fa(new URL(u).searchParams.get('page')))).join('، '):'دیده نشد']))):'')+
   (i.changed.length?box('عنوان یا توضیح تغییر کرده',listLinks(i.changed.map(url=>({url})))):'')+
   (i.todo.length>3?box('گام‌های بعد',i.todo.slice(3).map(t=>'<p><b>'+link(t.url,t.title)+'</b> ‌ '+esc(t.body)+'</p>').join('')):'')+
   box('سابقهٔ روزانه',small('در هر روز آخرین اجرای همان تاریخ نگهداری می‌شود. آمار کلیک و نمایش مربوط به بازهٔ ۲۸روزه است.')+table(['روز','نوع بررسی','خوانده‌شده','مشکل فنی','پایان بازهٔ گوگل','کلیک','نمایش'],h.map(x=>[esc(x.date),x.mode==='focused'?'هدفمند':x.mode==='full'?'کامل':'ذخیره‌شده',fa(x.covered),fa(x.problems),esc(x.to||'—'),fa(x.clicks),fa(x.impressions)])))
 }
 function listLinks(rows){return '<ul>'+rows.map(r=>'<li>'+link(r.url,r.title)+'</li>').join('')+'</ul>'}
 function match(s){return String(s).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\s‌]+/g,' ').toLowerCase().trim()}
 function wordRows(){
  const rows=data.keywords.map((r,j)=>({...r,j})).filter(r=>match(r.query).includes(match(term))&&(!filter||filter==='هدف'&&r.target||r.sources.includes(filter)));
  return small(fa(rows.length)+' عبارت ‌ · ‌ آمار گوگل برای کل دامنه است. ستون حجم فقط از دادهٔ بازار می‌آید.')+
   table(['عبارت و منبع','نمایش','کلیک','جایگاه','حجم ماهانه','صفحه و اقدام'],rows.slice(0,180).map(r=>[
    '<b>'+esc(r.query)+'</b>'+small(r.sources.join('، '))+tag(r.reason),fa(r.impressions),fa(r.clicks),fa(r.position),typeof r.volume==='number'?fa(r.volume):urlText(r.volume||'—'),
    (r.page?link(r.page,r.basis):esc(r.basis))+small(r.intent)+(r.evidence?.length?'<details><summary>تفکیک صفحه</summary>'+r.evidence.map(p=>link(p.page)+small(fa(p.impressions)+' نمایش، '+fa(p.clicks)+' کلیک، جایگاه '+fa(p.position))).join('')+'</details>':'')+row(btn('rc','RC6',r.j,'plain')+btn('idea','مقاله',r.j,'plain'))]))+(rows.length>180?small('۱۸۰ مورد نخست نمایش داده می‌شود. برای بقیه جست‌وجو کنید.'):'')
 }
 function words(){
  return box('کلمات هدف و فرصت‌ها','<div class="pair"><div>'+field('term','جست‌وجو در عبارت‌ها',term)+'</div><div><label for="gr-filter">منبع یا گروه</label><select id="gr-filter">'+['','هدف','سرچ کنسول','مرتبط گوگل','تیترهای سایت','دادهٔ بازار','پیشنهاد تحریریه'].map(s=>'<option value="'+s+'" '+(filter===s?'selected':'')+'>'+(s||'همهٔ عبارت‌ها')+'</option>').join('')+'</select></div></div>'+
    '<details><summary>افزودن عبارت‌های هدف</summary>'+area('seeds','هر خط یک عبارت',data.seeds.join('\n'))+btn('seeds','به‌روزرسانی کلمات')+'</details>'+
    (data.market?small(data.market.source+' ‌ · ‌ '+fa(data.market.count)+' عبارت ‌ · ‌ '+date(data.market.at)):row(tag('حجم جست‌وجو وارد نشده',true)+go('sources','ورود حجم ماهانه')))+
    '<div id="gr-rows">'+wordRows()+'</div>')
 }
 function results(){
  const s=data.serp;
  const search=box('مقایسهٔ نتایج عادی گوگل',field('keyword','عبارت برای جست‌وجوی جدید',s?.keyword||data.seeds[0]||'')+
   row(data.connection.connected?btn('paid','دریافت از DataForSEO','results','primary'):go('sources','اتصال سرویس جست‌وجو')+'' )+
   row(file('results','ورود نمونهٔ گوگل')+(s?btn('run','تحلیل دوبارهٔ همین نشانی‌ها','analyze'):'') )+
   '<details><summary>قالب JSON نمونه</summary><pre dir="ltr">'+esc(JSON.stringify({keyword:'عبارت',date:data.day,source:'Google',results:[{rank:1,title:'عنوان',url:'https://example.com/'}],related:[]},null,2))+'</pre></details>');
  if(!s)return search+empty('برای تحلیل تا ۱۰ نتیجه، نمونه وارد کنید یا از سرویس جست‌وجو استفاده کنید.');
  const observed=s.results.filter(r=>r.own);
  return box('«'+s.keyword+'»',small(s.source+' ‌ · ‌ '+readableDate(s.date)+' ‌ · ‌ '+s.country+' ‌ · ‌ '+s.device)+'<p>'+esc(s.note)+'</p>'+
   row(tag(fa(s.results.length)+' نتیجه')+tag(fa(s.readable)+' صفحهٔ قابل تحلیل')+tag(observed.length?'سایت در نمونه دیده شد':'سایت در این نمونه دیده نشد',!observed.length))+
   (s.target?'<p>صفحهٔ مقایسه ‌ '+link(s.target.url,s.target.title)+'</p>':'')+
   table(['موضوع','عنوان رقیب','عنوان یا تیترهای رقیب','تیترهای صفحهٔ خودی'],s.counts.map(c=>[esc(c.name),fa(c.titles),fa(c.withHeadings),!s.target?'—':s.target.tags.includes(c.name)?tag('دارد'):tag('یافت نشد',true)]))+
   small('موضوع‌ها با تطبیق واژه‌های عنوان نتایج و تیترهای خوانده‌شده تشخیص داده می‌شوند. شمارش، مربوط به رقباست.'))+
   box('صفحه‌های مقایسه‌شده',table(['ترتیب','عنوان و دامنه','موضوع‌ها','متن و ساختار'],s.results.map(r=>[fa(r.rank)+(r.page?small('صفحهٔ '+fa(r.page)):''),link(r.url,r.title||r.host)+small(r.host)+(r.own?tag('سایت شما'):''),esc(r.tags.join('، ')||'—'),r.readable?'<details><summary>'+fa(r.words)+' واژه، '+fa(r.h2.length)+' تیتر نمونه</summary>'+esc(r.h1)+list(r.h2)+small(r.schemas.join('، '))+'</details>':tag('فقط عنوان',true)+small(r.issue)]))+
    (s.related.length?'<h3>جست‌وجوهای مرتبط</h3>'+row(s.related.map(x=>btn('related',x,x)).join('')):''))+search
 }
 function sources(){
  const {connection:c,gsc:g,market:m}=data;
  return box('گوگل و وضعیت اتصال',row(tag(data.google?'خواندن خودکار آماده است':'اتصال پایدار فعال نیست',!data.google)+btn('run','دریافت ۲۸ روز نهایی','gsc')+'<button data-jump="google">تنظیمات سرچ کنسول</button>'+file('gsc','ورود گزارش JSON'))+
   (g?'<p>'+esc(g.property)+' ‌ · ‌ '+esc(g.from)+' تا '+esc(g.to)+'</p>'+small(g.source+' · '+fa(g.queries.length)+' عبارت، '+fa(g.pages.length)+' صفحه. جمع ردیف‌ها ممکن است با کل متفاوت باشد.'):'')+
   small('فایل گزارش استودیو باید شامل site، from، to، total، queries و pages باشد. فایل‌های CSV سرچ کنسول از بخش سرچ کنسول در دسترس‌اند.'))+
   box('حجم جست‌وجو',small('ستون Keyword و Avg. monthly searches یا Search volume را از Keyword Planner وارد کنید. بازه‌ها به شکل بازه باقی می‌مانند. آخرین ورود جای جدول بازار فعال را می‌گیرد.')+
    field('scope','منبع، بازار و دورهٔ داده','Keyword Planner')+row(file('csv','انتخاب فایل حجم جست‌وجو','.csv,.tsv,.txt')+tag(m?fa(m.count)+' ردیف بازار':'بدون داده',!m))+
    (c.connected?area('terms','عبارت برای دریافت پولی، هر خط یک عبارت تا ۱۰۰ مورد',data.keywords.filter(k=>k.target).map(x=>x.query).join('\n'),4)+btn('paid','دریافت حجم با تأیید هزینه','volume'):'') )+
   box('سرویس اختیاری DataForSEO',row(tag(c.connected?'متصل به تنظیمات محلی':'تنظیم نشده',!c.connected)+link('https://docs.dataforseo.com/v3/serp/google/organic/live/advanced/','راهنمای سرویس'))+
    small('این اتصال در سطح نصب استودیو ذخیره می‌شود. حساب و کد مکانی پشتیبانی‌شدهٔ همان سرویس لازم است. پولی است و اجرای روزانه از آن استفاده نمی‌کند.')+
    '<div class="pair"><div>'+field('login','نام ورود API','','autocomplete="off" dir="ltr"')+field('password','رمز API','','type="password" dir="ltr" autocomplete="new-password"')+'</div><div>'+field('location','کد عددی مکان',c.location??'','dir="ltr"')+field('language','کد زبان',c.language,'dir="ltr"')+'</div></div>'+
    row(btn('configure','ذخیرهٔ اتصال')+(c.connected?btn('disconnect','حذف اتصال'):'')))+
   (publisherEnabled()?box('پیش‌نویس پنل مدیریت',small('توکن ویژهٔ agent/drafts فقط امکان ساخت پیش‌نویس دارد. برای انتشار عمومی از بخش مقاله وارد پنل شوید. مجوزها در پوشهٔ خصوصی همین نصب ذخیره می‌شوند.')+field('token','توکن اختصاصی پیش‌نویس','','type="password" dir="ltr" autocomplete="new-password"')+row(btn('token','ذخیرهٔ مجوز')+(data.token?btn('remove-token','حذف مجوز'):''))):'')
 }
 function writer(){
  const queue=data.queue.map(r=>'<div class="gr-line"><div><b>'+esc(r.topic)+'</b>'+small(r.brief)+'</div>'+row(btn('respond','نوشتن',r.id)+btn('cancel','لغو',r.id))+'</div>').join('');
  const shelf=box('پیش‌نویس‌های محلی',data.drafts.map(d=>'<div class="gr-line"><div><b>'+esc(d.title)+'</b>'+small(date(d.updated))+'</div>'+btn('edit','خواندن و ویرایش',d.slug,'primary')+'</div>').join('')+row(btn('new','مقالهٔ تازه')+file('source','ورود متن مقاله'))+small('برای ورود مقاله، فایل منبع استودیو شامل متن Markdown و مشخصات مقاله را انتخاب کنید.'));
  const order=box('سفارش مقاله به Codex',small('سفارش در صف همین سایت ثبت می‌شود. برای نگارش، صف را در گفت‌وگوی Codex باز کنید.')+
   field('topic','موضوع یا عبارت جست‌وجو',writing)+area('brief','مخاطب و خواستهٔ شما',brief,2)+row(btn('order','ثبت در صف نگارش','','primary')+tag(fa(data.queue.length)+' سفارش باز'))+queue);
  if(!edit)return shelf+order;
  const a=edit;
  return box('ویرایش پیش‌نویس',row(btn('close','بازگشت به فهرست')+btn('save','ذخیرهٔ محلی','','primary')+tag(a.updated?'نسخهٔ محلی':'پیش‌نویس تازه'))+
   '<div id="gr-editor">'+field('title','عنوان مقاله',a.title)+
   '<div class="pair"><div>'+field('slug','نامک',a.slug,'dir="ltr"'+(a.updated?' readonly':''))+'</div><div><label for="gr-type">نوع محتوا</label><select id="gr-type"><option value="ARTICLE">مقاله</option><option value="BLOG" '+(a.contentType==='BLOG'?'selected':'')+'>وبلاگ</option></select></div></div>'+
   area('excerpt','خلاصه',a.excerpt,2)+field('seoTitle','عنوان سئو',a.seoTitle)+area('description','توضیحات متا',a.metaDescription,2)+
   area('body','متن با میان‌تیترهای ## و لینک‌های داخلی Markdown',a.body,15)+'</div>'+
   '<div id="gr-count"></div>'+row(btn('save','ذخیره و آماده‌سازی فایل‌ها','','primary')+btn('preview','پیش‌نمایش متن'))+
   '<div id="gr-preview" hidden></div>'+small(a.source||'') )+
   (publisherEnabled()?box('انتقال به پنل مدیریت',small('پس از ذخیره، پنل را باز کنید و در مرورگر مخصوص وارد حساب مجاز شوید. از ابزار «استودیوی سئو» در گوشهٔ پایین، فایل JSON را انتخاب کنید. پیش از ارسال متن و نامک را بازبینی کنید. فقط یکی از دو روش را برای ایجاد یک نوشته استفاده کنید.')+
    row(btn('publisher','باز کردن ناشر سایت')+(data.token?btn('send','ارسال پیش‌نویس با مجوز'):tag('بدون توکن پیش‌نویس',true))) ):'')
 }
 function editorValue(){
  return {slug:val('slug'),title:val('title'),body:val('body'),excerpt:val('excerpt'),seoTitle:val('seoTitle'),metaDescription:val('description'),contentType:val('type'),updated:edit?.updated,source:edit?.source}
 }
 function count(){
  const a=editorValue();
  $('gr-count').textContent=[fa(a.body.split(/\s+/).filter(x=>x&&!x.startsWith('#')).length)+' واژه',fa((a.body.match(/^## /gm)||[]).length)+' بخش',fa(a.seoTitle.length)+' نویسه در عنوان سئو',fa(a.metaDescription.length)+' نویسه در توضیح',dirty?'تغییرات ذخیره نشده':''].filter(Boolean).join(' ‌ · ‌ ')
 }
 function preview(){
  const p=$('gr-preview'),a=editorValue();
  p.hidden=false;p.innerHTML='<h2>'+esc(a.title)+'</h2><p><b>'+esc(a.excerpt)+'</b></p>'+a.body.split(/\n\s*\n/).map(x=>{
   const h=x.startsWith('##')?'h3':'p';
   return '<'+h+'>'+esc(x.replace(/^#{2,3} /,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1'))+'</'+h+'>'
  }).join('');p.scrollIntoView({block:'start'})
 }
 function paint(){
  host().innerHTML='<div class="gr-tabs">'+Object.entries(tabs).map(([k,label])=>go(k,label,k===section?'active':'')).join('')+'</div>'+
    '<div class="row spread gr-line"><b dir="ltr">'+esc(new URL(data.origin).hostname)+'</b>'+row(btn('refresh','تازه‌سازی')+btn('run','اجرای پایش روزانه','daily','primary'))+'</div>'+
    '<div id="gr-status" hidden role="status"></div><div class="gr-body">'+({today:summary,words,results,writer,sources})[section]()+'</div>';
  if(section==='writer'&&edit)count()
 }
 function status(s,file){
  const n=$('gr-status');if(!n)return;
  n.hidden=false;n.innerHTML=esc(s)+(file?'<input dir="ltr" readonly aria-label="مسیر خروجی" value="'+esc(file)+'">':'');if(file)n.querySelector('input').onclick=e=>e.target.select();n.scrollIntoView({block:'nearest'})
 }
 function clear(){edit=null;dirty=false;request=''}
 function change(name){section=name;paint();host().scrollIntoView({block:'start'})}
 async function open(){
  const n=++opened;
  try{
   const url=site(),same=data?.origin===new URL(url).origin;
   if(!same){
    if(dirty&&!confirm('تغییرات مقاله ذخیره نشده است. سایت عوض شود؟')){$('target').value=data.origin+'/';return}
    clear();section='today';filter=term=writing=brief='';host().textContent='در حال خواندن گزارش سایت…'
   }
   const result=await api('growth',{site:url,mode:'state'});
   if(n!==opened||new URL(site()).origin!==result.origin)return;
   data=result;paint()
  }catch(e){if(n===opened){host().innerHTML=empty('برای تحلیل رشد یک دامنهٔ عمومی انتخاب کنید.');fail(e)}}
 }
 async function perform(el){
  const action=el.dataset.growth,k=el.dataset.gv,siteKey=data.origin;
  const update=async(mode,params={},msg='تغییرات ذخیره شد.')=>{
   const d=await requestApi(mode,params);if(data.origin!==siteKey)return;data=d;paint();status(msg)
  };
  if(action==='tab'){change(k);return}
  if(action==='refresh')return open();
  if(action==='period'){
   if(!confirm('یک دورهٔ ۹۰روزهٔ جدید بر اساس همین گزارش ساخته شود؟ دوره‌های قبلی باقی می‌مانند.'))return;
   const r=await requestApi('strategy');if(r.site!==data.origin)return;
   await open();jump('strategy');return window.strategyStudio.open(true,r.id)
  }
  if(action==='run'||action==='paid'){
   let mode=k,params={};
   if(action==='paid'){
    const terms=k==='results'?[val('keyword')]:val('terms').split('\n').map(s=>s.trim()).filter(Boolean);
    if(!terms[0]||terms.length>100)throw Error('بین یک و ۱۰۰ عبارت وارد کنید.');
    if(!confirm('درخواست برای '+fa(terms.length)+' عبارت به حساب پولی DataForSEO ارسال و هزینه از اعتبار API کم می‌شود. ادامه می‌دهید؟'))return;
    params={confirm:true,terms}
   }
   if(k==='gsc')params.keyword=data.seeds[0];
   const r=await poll('growth/run',{site:siteKey,mode,...params},'اجرای تحلیل');
   if(r.origin===data.origin){data=r;paint();status('بررسی ذخیره شد. داده‌های گوگل را با تاریخ درج‌شده بخوانید.')}return
  }
  if(action==='seeds')return update('seeds',{text:val('seeds')});
  if(action==='configure')return update('configure',{login:val('login'),password:val('password'),language:val('language'),location:val('location')});
  if(action==='disconnect'&&confirm('اطلاعات اتصال بازار از استودیو حذف شود؟'))return update('configure',{clear:true});
  if(action==='token'){if(!val('token'))throw Error('توکن وارد نشده است.');return update('token',{token:val('token')})}
  if(action==='remove-token'&&confirm('توکن از استودیو حذف شود؟'))return update('token',{token:null});
  if(action==='export'){const r=await requestApi('export');return status('گزارش در این مسیر ذخیره شد.',r.file)}
  if(['idea','related'].includes(action)){if(dirty&&!confirm('تغییرات ذخیره‌نشده کنار گذاشته شود؟'))return;clear();writing=action==='idea'?data.keywords[Number(k)].query:k;change('writer');$('gr-topic').focus();return}
  if(action==='rc'){
   const r=data.keywords[Number(k)];
   if(v('query')&&v('query')!==r.query&&!confirm('عبارت فرم روزانه جایگزین شود؟'))return;
   const dest=r.page?.startsWith(data.origin+'/')?r.page:data.origin+'/';
   $('target').value=dest;renderTargets();gExample();$('query').value=r.query;displayed=null;
   document.querySelector('[data-rc-to="needs"]').click();return
  }
  if(action==='order'){
   const d=await requestApi('order',{topic:val('topic'),brief:val('brief')});
   if(d.origin!==data.origin)return;data=d;writing=brief='';paint();return status('موضوع در صف محلی ذخیره شد.')
  }
  if(action==='cancel'&&confirm('این سفارش از صف باز خارج شود؟'))return update('cancel',{id:k});
  if(['new','edit','respond','close'].includes(action)){
   if(dirty&&!confirm('تغییرات ذخیره‌نشدهٔ مقاله کنار گذاشته شود؟'))return;
   clear();
   if(action==='edit')edit=await requestApi('load',{slug:k});
   if(action==='new')edit={};
   if(action==='respond'){request=k;edit={title:data.queue.find(x=>x.id===k).topic}}
   change('writer');return
  }
  if(action==='preview')return preview();
  if(action==='save'){
   const r=await requestApi('save',{draft:editorValue(),request});
   if(siteKey!==data.origin)return;edit=r.draft;dirty=false;request='';await open();status('پیش‌نویس محلی و فایل‌های HTML، Markdown و JSON ذخیره شدند.',r.path);return
  }
  if(['send','publisher'].includes(action)){
   if(dirty||!edit?.updated)throw Error('ابتدا پیش‌نویس فعلی را در استودیو ذخیره کنید.');
   if(action==='send'&&!confirm('این پیش‌نویس به پنل مدیریت ارسال شود؟\n'+edit.title))return;
   const r=await requestApi(action,{slug:edit.slug,updated:edit.updated,confirm:true});
   return status(action==='send'?'ساخت پیش‌نویس در پنل تأیید شد.':'مسیر فایل را انتخاب و کپی کنید. پس از ورود به پنل، آن را در ابزار استودیو باز کنید.',r.file)
  }
 }
 document.addEventListener('click',e=>{const el=e.target.closest('[data-growth]');if(el)busy(el,()=>perform(el))});
 document.addEventListener('input',e=>{
  if(e.target.closest('#gr-editor')){dirty=true;edit=editorValue();count();$('gr-preview').hidden=true}
  if(e.target.id==='gr-term'){term=e.target.value;$('gr-rows').innerHTML=wordRows()}
  if(e.target.id==='gr-topic')writing=e.target.value;
  if(e.target.id==='gr-brief')brief=e.target.value;
 });
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 document.addEventListener('change',async e=>{
  const el=e.target;if(el.id==='gr-filter'){filter=el.value;$('gr-rows').innerHTML=wordRows();return}
  if(!el.id.startsWith('gr-')||el.type!=='file'||!el.files.length)return;
  const file=el.files[0],origin=data.origin;el.value='';
  await busy(el,async()=>{
   if(file.size>3000000)throw Error('حداکثر حجم ورودی ۳ مگابایت است.');
   const bytes=new Uint8Array(await file.arrayBuffer());if(origin!==data.origin)return;
   const text=new TextDecoder(bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8').decode(bytes);
   let d;
   if(el.id==='gr-csv')d=await requestApi('csv',{text,source:val('scope')});
   else{
    let raw;try{raw=JSON.parse(text)}catch{throw Error('JSON معتبر نیست.')}
    if(el.id==='gr-gsc')d=await requestApi('import',{data:raw.gsc||raw});
    if(el.id==='gr-results')d=await poll('growth/run',{site:origin,mode:'analyze',sample:raw.serp||raw},'خواندن نتایج');
    if(el.id==='gr-source'){if(!raw?.body||typeof raw.body!=='string')throw Error('فایل منبع با فیلد body لازم است.');edit=raw;dirty=true;paint();return}
   }
   if(d?.origin===data.origin){data=d;paint();status('اطلاعات وارد شد.')}
  })
 });
 return {open}
})();
