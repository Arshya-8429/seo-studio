'use strict';
window.strategyStudio=(()=>{
 const R=StrategyRules, panel=document.getElementById('rc-panel');
 const titles={profile:'نتیجه',needs:'فرصت‌ها',cards:'اقدام‌ها',capacity:'ظرفیت هفتگی',pages:'صفحات',metrics:'سنجش',tests:'پذیرش',library:'راهنما و فایل‌ها'};
 const nouns={needs:'فرصت',cards:'اقدام',pages:'صفحه',metrics:'بازه'};
 const periodsBySite=new Map(),drafts=new Map();
 let plan,lib,versions=[],view='profile',editing=null,ticket=0,transfer=null,pending=false,filter='',checkState='',message='';
 const link=(anchor,title)=>'<a target="_blank" rel="noopener" href="/api/rc6/read#'+encodeURIComponent(anchor)+'">'+esc(title)+' ↗</a>';
 const btn=(title,act,key='',cn='')=>'<button type="button" class="'+cn+'" data-rc="'+act+'" data-arg="'+esc(key)+'">'+esc(title)+'</button>';
 const percent=n=>R.known(n)?fa(n)+'٪':'—';
 const dt=d=>d?'<bdi dir="ltr">'+esc(d)+'</bdi>':'—';
 const badge=t=>tag(t,!['واجد بررسی','قبولی مستند','در ظرفیت','همسو','معتبر','موفق','محقق شد','انجام شد','باز'].includes(t));
 const summary=(heading,desc,action='')=>'<div class="row spread rc-heading"><div><h2>'+esc(heading)+'</h2><small>'+desc+'</small></div>'+action+'</div>';
 const hint=text=>'<div class="rc-hint">'+text+'</div>';
 const asText=s=>String(s??'').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[\s‌ـَُِٔ]/g,'');
 const selected=()=>siteOrigin(v('target'));
 const countPassed=()=>lib.checks.filter(t=>R.acceptance(plan.tests[t[0]])==='قبولی مستند').length;
 const scope=()=>plan.site+'|'+plan.id+'|'+editing.kind+'|'+(editing.key??'new');
 const initialNames={needs:'N',cards:'T',pages:'P',metrics:'M'};
 const validGrade=n=>R.opportunity(n,plan.weights);
 function nextId(kind){
  let i=1,id;
  do{id=initialNames[kind]+'-'+String(i++).padStart(3,'0')}while(plan[kind].some(n=>n.id===id));return id
 }
 function answerError(e){
  const n=$('rc-error');
  if(!n){fail(e);return}n.textContent=e.message||String(e);n.hidden=false;n.scrollIntoView({block:'nearest'});
 }
 async function open(force=false,id='',fresh=false){
  if(pending&&!force)return;
  const origin=selected(),x=++ticket;
  if(plan?.site===origin&&!force&&!transfer)return;
  const plans=periodsBySite.get(origin);
  panel.innerHTML='<div class="box space">در حال باز کردن برنامهٔ سایت…</div>';
  $('rc-origin').textContent=origin||'نشانی سایت را انتخاب کنید.';
  if(!origin||origin.includes('127.0.0.1:')){
   plan=null;transfer=null;
   panel.innerHTML='<p class="empty space">برای استفاده از برنامه، یکی از سایت‌ها را از بالای صفحه انتخاب کنید. فایل‌ها از همین‌جا هم در دسترس‌اند.</p>';return
  }
  try{
   const res=!id&&!fresh&&!force&&plans?plans:await api('rc6/load',{site:origin,id:id||undefined,fresh});
   if(x!==ticket)return;
   plan=res.plan;lib=res.catalog;versions=res.periods;periodsBySite.set(origin,res);
   view='profile';editing=null;filter='';checkState='';message='';
   if(transfer){
    const t=transfer;transfer=null;
    if(t.origin===origin){
     if(t.kind==='pages')return fromScan(t.report);
     if(t.kind==='needs')return edit('needs',null,{query:t.query,target:t.url});
    }
   }
   render()
  }catch(e){if(x===ticket){plan=null;transfer=null;panel.innerHTML='<p class="empty space">'+esc(e.message)+'</p>'}}
 }
 function render(){
  const p=plan,profile=p.profile;
  $('rc-origin').innerHTML=urlText(p.site)+' · '+(p.revision?'ذخیرهٔ محلی '+esc(date(p.updated)):'هنوز ذخیره نشده');
  const choices=(p.revision?[]:[{id:p.id,label:'دورهٔ تازه'}]).concat(versions);
  panel.innerHTML='<div class="rc-period row spread"><div class="row"><label for="rc-period">دوره</label><select id="rc-period">'+choices.map(t=>'<option value="'+esc(t.id)+'" '+(t.id===p.id?'selected':'')+'>'+esc(t.label+(t.start?' · '+t.start:''))+'</option>').join('')+'</select></div><div class="row">'+(p.revision?btn('دورهٔ جدید','new')+btn('خروجی دوره','export'):'')+btn('بازخوانی','refresh','','plain')+'</div></div>'+
   '<div class="rc-tabs" role="group" aria-label="برنامهٔ استراتژی">'+Object.entries(titles).map(([k,t])=>btn(t,'view',k,k===view?'rc-active':'')).join('')+'</div>'+
   '<div id="rc-error" role="alert" hidden></div>'+(message?'<div class="rc-msg" role="status">'+esc(message)+'</div>':'')+'<div id="rc-body"></div>';
  $('rc-period').onchange=e=>open(true,e.target.value);
  const screens={profile:overview,needs:opportunities,cards:actions,capacity:calendar,pages:pages,metrics:metrics,tests:acceptance,library:library};
  $('rc-body').innerHTML=editing?editorHtml():screens[view]();
  if(editing)preview();
  if($('rc-search')){
   $('rc-search').oninput=e=>{filter=e.target.value;filterList()};
   if($('rc-status'))$('rc-status').onchange=e=>{checkState=e.target.value;filterList()};
   filterList()
  }
  if($('rc-form')){
   $('rc-form').oninput=()=>{drafts.set(scope(),Object.fromEntries(new FormData($('rc-form'))));preview()};
   $('rc-form').onsubmit=e=>{e.preventDefault();save().catch(answerError)}
  }
 }
 function overview(){
  const p=plan,r=R.result(p.profile);
  const qualified=p.needs.filter(n=>validGrade(n).eligible).length,active=p.cards.filter(t=>R.card(t,p).active),completed=active.filter(t=>t.status==='انجام شد').length;
  const problems=p.cards.filter(t=>!R.card(t,p).valid).length;
  const days=p.profile.start&&p.profile.report?Math.max(0,Math.min(90,(Date.parse(p.profile.report)-Date.parse(p.profile.start))/86400000+1)):0;
  let html='<div class="rc-intro"><div><div class="row"><h2>'+esc(p.profile.label)+'</h2>'+(p.revision?badge(r.status):tag('دورهٔ تازه'))+'</div><p>'+(p.profile.start?'از '+dt(p.profile.start)+' تا '+dt(r.end)+(p.profile.report?' · روز '+fa(days)+' از ۹۰':''):'برای شروع، بازار، شاخص اصلی و تاریخ شروع را مشخص کنید.')+'</p><progress value="'+days+'" max="90" aria-label="روزهای دوره"></progress></div>'+btn(p.revision?'ویرایش مشخصات و بازده':'تنظیم دوره','edit','profile','primary')+'</div>';
  html+='<div class="quad space rc-stats">'+[
   ['فرصت واجد بررسی',fa(qualified)+' از '+fa(p.needs.length),'needs'],['اقدام تکمیل‌شده',fa(completed)+' از '+fa(active.length),'cards'],
   ['هفتهٔ بیش از ظرفیت',problems?'کارت ناقص':R.weeks(p).some(w=>w.status==='در ظرفیت'||w.status==='بیش از ظرفیت')?fa(R.weeks(p).filter(w=>w.status==='بیش از ظرفیت').length):'—','capacity'],
   ['قبولی مستند',fa(countPassed())+' از ۶۶','tests']
  ].map(([label,num,k])=>'<button type="button" class="tile" data-rc="view" data-arg="'+k+'"><span>'+label+'</span><b>'+num+'</b></button>').join('')+'</div>';
  const links=[['فرصت‌ها را بسنجید','به هر نیاز شش نمره بدهید و شاهد تقاضا را ثبت کنید.','needs'],['هفته را ببندید','سقف زمان و هزینه را با اقدام‌های منتخب مقایسه کنید.','capacity'],['صفحه را بررسی کنید','اطلاعات فنی را از یک بررسی ذخیره‌شده بگیرید.','pages']];
  if(!p.revision)html+='<div class="trio quick space">'+links.map(([name,desc,key])=>'<button data-rc="view" data-arg="'+key+'"><b>'+name+'</b><span>'+desc+'</span></button>').join('')+'</div>';
  if(problems)html+='<div class="callout space">'+fa(problems)+' اقدام ناقص است. کنترل ظرفیت تا تکمیل کارت‌ها معلق می‌ماند. '+btn('دیدن اقدام‌ها','view','cards','plain')+'</div>';
  return html+'<div class="box space">'+summary('سنجش نتیجه',esc(p.profile.kpi||'شاخص اصلی هنوز تعیین نشده است.')+' · هدف '+fa(p.profile.goal)+' · مقدار واقعی '+fa(p.profile.actual),badge(r.goal))+financial(r)+
   '<small>ارقام به تومان‌اند. بدون مرجع فروش، تأیید روش مقایسه و نهایی‌شدن فروش، اثر تعدیل‌شده محاسبه نمی‌شود. '+link('case','مثال سند')+'</small></div>'
 }
 function financial(r){return tiles([['تغییر خام حاشیه',fa(r.raw)],['تغییر خام پس از هزینه',fa(r.after)],['اثر خالص تعدیل‌شده',fa(r.net)],['بازده تعدیل‌شده',percent(r.roi)]])}
 function listPage(kind,heading,description,cols,rows,extra=''){
  return '<div class="box">'+summary(heading,description,btn('افزودن '+nouns[kind],'edit',kind,'primary'))+extra+table(cols,rows,'هنوز '+nouns[kind]+'ی برای این دوره ثبت نشده است.')+'</div>'
 }
 const pencil=(kind,key)=>btn('ویرایش','row-'+kind,key,'plain');
 function opportunities(){
  const list=plan.needs.map(n=>({...n,...validGrade(n)})).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||(a.eligible?b.score-a.score:0));
  return listPage('needs','اولویت فرصت‌ها','فقط نیازهای واجد بررسی بر اساس نمره مرتب می‌شوند. '+link('keywords','شرایط ورود'),
   ['شناسه و عبارت','شاهد','نمره از ۱۰۰','وضعیت','اقدام بعدی',''],list.map(n=>['<b>'+esc(n.query)+'</b><small>'+esc(n.id)+'</small>',esc(n.evidence||'—')+'<small>'+dt(n.date)+'</small>',fa(n.score),badge(n.status),n.eligible?btn('ثبت اقدام رشد','grow',n.id):btn('ثبت تحقیق','research',n.id),pencil('needs',n.id)]),
   '<div class="rc-weights">'+lib.criteria.map((s,i)=>'<span>'+esc(s)+' <b>'+fa(plan.weights[i])+'٪</b></span>').join('')+(plan.needs.length?'':btn('تغییر وزن','edit','weights','plain'))+'</div>')
 }
 function actions(){
  const data=plan.cards.map(c=>({...c,...R.card(c,plan)})).sort((a,b)=>Number(a.week)-Number(b.week));
  return listPage('cards','اقدام‌های دوره','برای رشد، شناسهٔ یک فرصت واجد بررسی لازم است. برای تحقیق، رفع مانع و نگهداری، دلیل مستقل بنویسید. '+link('editorial-calendar','قاعدهٔ انتخاب'),
   ['کار و مسئول','هفته و موعد','زمان و هزینهٔ برنامه','وضعیت','کنترل کارت',''],data.map(c=>['<b>'+esc(c.title)+'</b><small>'+esc(c.id+' · '+c.kind+' · '+c.owner)+'</small>',fa(c.week)+'<small>'+dt(c.due)+' '+esc(c.dateStatus)+'</small>',fa(c.hours)+' ساعت<small>'+fa(c.cost)+' تومان</small>',esc(c.status),c.valid?badge('معتبر'):badge('اصلاح')+'<small>'+esc(c.issues.join(' '))+'</small>',pencil('cards',c.id)]))
 }
 function calendar(){
  const rows=R.weeks(plan);
  return '<div class="box">'+summary('ظرفیت ۱۳ هفته','۱۲ هفتهٔ کامل و ۶ روز پایانی از تاریخ شروع. ارقام پولی به تومان‌اند. '+link('strategy','برنامهٔ ۹۰روزه'),btn('ثبت اقدام','edit','cards'))+
   (plan.profile.start?'':hint('برای محاسبهٔ تاریخ‌ها '+btn('تاریخ شروع دوره را ثبت کنید','edit','profile','plain')))+
   table(['هفته و تاریخ','تمرکز و خروجی','ساعت مصرفی / سقف','هزینهٔ برنامه / سقف','وضعیت',''],rows.map((w,i)=>{
    const limit=plan.capacity[w.week]||{},text=lib.weeks[i];
    return ['<b>'+fa(w.week)+'</b><small>'+dt(w.start)+' تا '+dt(w.finish)+'</small>',esc(text[0])+'<small>'+esc(text[1])+'</small>',fa(w.hours)+' / '+fa(limit.hours)+'<small>مانده '+fa(w.hoursLeft)+'</small>',fa(w.cost)+' / '+fa(limit.cost)+'<small>مانده '+fa(w.costLeft)+'</small>',badge(w.status),btn('تعیین سقف','week',w.week,'plain')]
   }))+'<small>فقط کارت‌های معتبر و لغونشده در مصرف برنامه منظور شده‌اند. با وجود کارت ناقص، تصمیم ظرفیت معلق است.</small></div>'
 }
 function pages(){
  const latest=state.history.find(s=>siteOrigin(s.target)===plan.site&&s.code);
  return listPage('pages','فهرست صفحات','پیگیری از تاریخ انتشار واقعی در روزهای ۱، ۳، ۷، ۱۴ و سپس هفتگی محاسبه می‌شود. '+link('index-followup','پیگیری ایندکس'),
   ['مقصد','آخرین کنترل','تطبیق اولیه','موعد بعدی','اقدام و مسئول',''],plan.pages.map(p=>[urlText(p.url)+'<small>'+esc(p.id)+'</small>',dt(p.date),badge(R.page(p)),dt(R.follow(p)),esc(p.next),pencil('pages',p.id)]),
   latest?hint(btn('خواندن آخرین بررسی','scan',latest.id,'plain')+urlText(latest.target)+' · '+esc(date(latest.at))):'')
 }
 function metrics(){
  return listPage('metrics','سنجش عملکرد','کلیک و نمایش مولد زیرمجموعهٔ کل وب هستند. اگر منبع ندارید، هر دو را خالی بگذارید. '+link('keyword-performance','روش مقایسه'),
   ['بازه و محدوده','نرخ کلیک کل','نرخ کلیک مولد','نرخ تبدیل','اعتبار داده',''],plan.metrics.map(r=>{
    const v=R.metric(r);
    return [esc(r.id+' · '+r.scope)+'<small>'+dt(r.from)+' تا '+dt(r.until)+'</small>',percent(v.ctr),percent(v.ai),percent(v.cvr),badge(v.status),pencil('metrics',r.id)]
   }))
 }
 function searchBox(label){
  return '<label class="rc-find">جست‌وجو<input id="rc-search" type="search" value="'+esc(filter)+'" placeholder="'+esc(label)+'"></label>'
 }
 function acceptance(){
  const options=['همه','آزمون نشده','مدرک ناقص','قبولی مستند','رد','مسدود'];
  return '<div class="box">'+summary('پذیرش پایلوت','قبولی فقط با نسخه و محیط، نام مسئول، تاریخ، مرجع و مشاهدهٔ واقعی مستند می‌شود. '+link('pilot','معیارهای پذیرش'),tag(fa(countPassed())+' قبولی مستند از ۶۶'))+
   '<div class="line">'+searchBox('مثلاً A05 یا ایندکس')+'<label>وضعیت<select id="rc-status">'+options.map(t=>'<option '+(checkState===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div><div id="rc-list" class="space"></div></div>'
 }
 function library(){
  return '<div class="box">'+summary('راهنما و فایل‌های RC6','ویرایش ششم · ۲۲ دسامبر ۲۰۲۶ · راهنمای فارسی و نسخهٔ قابل چاپ',link('start','باز کردن راهنما'))+
   '<div class="rc-resources">'+[['md','سند اصلی Markdown'],['zip','بستهٔ کامل ZIP'],['xlsx','الگوی اکسل با ۸ برگه'],['html','نسخهٔ مستقل HTML']].map(([type,title])=>'<a href="/api/rc6/file?type='+type+'" download>'+title+' ↓</a>').join('')+'</div>'+
   '<p>این‌ها فایل‌های اصلی تحویل‌شده‌اند. ثبت‌های شما در استودیو، جدا از الگوی اکسل نگهداری می‌شوند. «خروجی دوره» نسخهٔ JSON داده‌های ذخیره‌شده را می‌دهد.</p>'+
   '<details><summary>۱۱ گام استفاده از کاربرگ</summary>'+table(['مرحله','برگه و محدوده','روش کار','کنترل پایان'],lib.steps.map(a=>a.map(esc)))+'</details>'+
   '<details><summary>مسئولیت‌های ۲۰ ماژول</summary>'+table(['ماژول','تصمیم دستی','وظیفهٔ سامانه','پایش'],lib.modules.map(a=>a.map(esc)))+'</details>'+
   searchBox('جست‌وجوی بخش‌های سند، مثل بودجه، رقبا یا ایندکس')+'<div id="rc-list" class="space"></div></div>'
 }
 function filterList(){
  const q=asText(filter);
  if(view==='library'){
   const t=lib.topics.filter(x=>asText(x.label+' '+x.anchor).includes(q));
   $('rc-list').innerHTML=t.length?'<div class="rc-chapters">'+t.map(s=>link(s.anchor,s.label)).join('')+'</div>':'بخشی پیدا نشد.';return
  }
  const tests=lib.checks.filter(row=>asText(row.join(' ')).includes(q)&&(!checkState||checkState==='همه'||R.acceptance(plan.tests[row[0]])===checkState));
  $('rc-list').innerHTML='<small>'+fa(tests.length)+' سناریو</small>'+table(['شناسه','موقعیت و انتظار','نتیجه',''],tests.map(([id,text,want])=>[link(id,id),'<b>'+esc(text)+'</b><small>'+esc(want)+'</small>',badge(R.acceptance(plan.tests[id])),btn('ثبت نتیجه','test',id)]),'سناریویی با این مشخصات پیدا نشد.')
 }
 function input(def,obj,lock=false){
  const [name,label,type='text']=def,key='rc-field-'+name;
  const val=obj[name]??'';
  const attr=' name="'+name+'" id="'+key+'"';
  const numeric=['count','signed','positive','amount','http'].includes(type);
  const required=['id','url','required'].includes(type);
  let body;
  if(Array.isArray(type)){
   body='<select'+attr+'>'+type.map(x=>'<option value="'+esc(x)+'" '+(String(val)===x?'selected':'')+'>'+esc(x===''?'نامعلوم':/^\d+$/.test(x)?fa(x):x)+'</option>').join('')+'</select>';
  }else if(type==='memo'){
   body='<textarea rows="4" maxlength="1800"'+attr+'>'+esc(val)+'</textarea>'
  }else {
   const hints=name==='query'?' list="rc-terms"':name==='ref'?' list="rc-need-ids"':'';
   body='<input'+attr+' type="'+(['url','date'].includes(type)?type:'text')+'" value="'+esc(val)+'"'+(type==='url'||type==='date'?' dir="ltr"':'')+(numeric?' inputmode="decimal" placeholder="—"':'')+(required?' required':'')+(lock?' readonly':'')+hints+' maxlength="'+(type==='id'?60:type==='url'?2048:400)+'">';
  }
  return '<div class="rc-control"><label for="'+key+'">'+esc(label)+(required?' *':'')+'</label>'+body+'</div>'
 }
 function edit(kind,key=null,seed={}){
  if(kind==='weights'){view='needs'}else view=kind;
  const record=key==null?null:['tests','capacity'].includes(kind)?plan[kind][key]:plan[kind].find(t=>t.id===key);
  const defaults=kind==='profile'?plan.profile:kind==='weights'?Object.fromEntries(plan.weights.map((t,i)=>['w'+i,t])):
    record||{...(nouns[kind]?{id:nextId(kind)}:{}),...seed};
  editing={kind,key,defaults,seeded:Object.keys(seed).length>0};
  message='';render();$('rc-body').scrollIntoView({block:'nearest'});
 }
 function editorHtml(){
  const {kind,key,defaults,seeded}=editing;
  const item=drafts.get(scope())||defaults;
  const defs=kind==='weights'?lib.criteria.map((s,i)=>['w'+i,s+' ٪','amount']):R.fields[kind];
  const draw=(a,b)=>'<div class="rc-grid">'+defs.slice(a,b).map(d=>input(d,item,d[0]==='id'&&key!=null)).join('')+'</div>';
  const items=state.records.filter(r=>siteOrigin(r.site)===plan.site).map(r=>r.query);
  if(plan.site===siteOrigin(state.sites[0]))items.push(...state.archive.queries.map(q=>q.query));
  for(const entry of state.imports.filter(i=>i.site===plan.site))items.push(...entry.rows.map(r=>r.query));
  const options=[...new Set(items)].slice(0,600).map(q=>'<option value="'+esc(q)+'"></option>').join('');
  const ids=plan.needs.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.query)+' · '+esc(validGrade(n).status)+'</option>').join('');
  let title=({profile:'مشخصات دوره و نتیجه',capacity:'سقف منابع هفتهٔ '+fa(key),tests:'ثبت نتیجهٔ '+key,weights:'وزن معیارها'})[kind]||((key?'ویرایش ':'ثبت ')+nouns[kind]);
  let body='';
  if(kind==='profile'){
   body='<p>تاریخ‌ها میلادی و مبالغ به تومان‌اند. مبنای مقایسه را برای یک سایت و یک بازار مشخص نگه دارید.</p>'+draw(0,9)+
   '<details '+(item.margin!=null||item.base!=null?'open':'')+'><summary>حاشیهٔ فروش، هزینه و شواهد انتساب</summary>'+draw(9)+'</details>';
  }else if(kind==='needs'){
   body=draw(0,6)+'<h3 class="space">امتیازهای صفر تا پنج</h3><small>صفر یعنی نبود قطعی. بدون شواهد کافی گزینهٔ «نامعلوم» را نگه دارید. '+link('keywords','راهنمای امتیازدهی')+'</small>'+draw(6)
  }else if(kind==='tests'){
   const test=lib.checks.find(a=>a[0]===key);
   body=hint('<b>'+esc(test[1])+'</b><p>'+esc(test[2])+'</p>'+link(key,'مشاهدهٔ سناریو در سند'))+draw(0)
  }else if(kind==='pages'){
   body=hint((seeded?'پاسخ HTTP و داده‌های قابل مشاهده از گزارش فنی وارد شده‌اند. ':'')+'بررسی صفحه به‌تنهایی وضعیت ایندکس، مجاز بودن خزش Googlebot و وجود در نقشه را تعیین نمی‌کند.')+draw(0)
  }else if(kind==='capacity'){
   body=hint(esc(lib.weeks[Number(key)-1].join(' · ')))+draw(0)
  }else body=draw(0);
  return '<form id="rc-form" class="box" autocomplete="off">'+summary(title,'فقط در پروندهٔ '+urlText(plan.site)+' ذخیره می‌شود.',btn('بازگشت','back','','plain'))+
   '<datalist id="rc-terms">'+options+'</datalist><datalist id="rc-need-ids">'+ids+'</datalist>'+body+
   '<div id="rc-preview" class="rc-hint space" aria-live="polite"></div><div class="row"><button id="rc-submit" type="submit" class="primary">ذخیره در دوره</button>'+btn('انصراف','discard')+'</div></form>'
 }
 function collect(){
  const {kind}=editing,values=Object.fromEntries(new FormData($('rc-form')));
  if(kind==='weights')return plan.weights.map((_,i)=>number(values['w'+i]));
  for(const [k,l,t] of R.fields[kind]){
   if(['amount','positive','signed','count','http'].includes(t)){
    const x=number(values[k].trim());if(x!==null&&!R.known(x))throw Error(l+' باید عدد باشد.');values[k]=x
   }else values[k]=values[k].trim()
  }
  return R.validate(kind,values,plan.site)
 }
 function preview(){
  const {kind}=editing,target=$('rc-preview');
  try{
   const r=collect();let html='';
   if(kind==='needs'){
    const a=validGrade(r);html='امتیاز خام <b>'+fa(a.score)+' از ۱۰۰</b> '+badge(a.status);
   }else if(kind==='cards'){
    const a=R.card(r,plan);html='موعد '+dt(a.due)+' · '+badge(a.valid?'معتبر':'اصلاح')+' '+esc(a.issues.join(' '));
   }else if(kind==='capacity'){
    const a=R.weeks({...plan,capacity:{...plan.capacity,[editing.key]:r}})[Number(editing.key)-1];
    html=badge(a.status)+' ماندهٔ برنامه '+fa(a.hoursLeft)+' ساعت و '+fa(a.costLeft)+' تومان';
   }else if(kind==='pages'){
    html=badge(R.page(r))+' موعد بررسی بعدی '+dt(R.follow(r));
   }else if(kind==='tests'){
    html=badge(R.acceptance(r))+' نتیجه به صورت دستی و بر اساس شواهد شما ثبت می‌شود.';
   }else if(kind==='metrics'){
    const a=R.metric(r);html=badge(a.status)+' نرخ کلیک '+percent(a.ctr)+' · کلیک مولد '+percent(a.ai)+' · تبدیل '+percent(a.cvr);
   }else if(kind==='profile'){
    const a=R.result(r);html='روز ۹۰ برابر با '+dt(a.end)+' · '+badge(a.status)+financial(a);
   }else if(kind==='weights')html='جمع وزن‌ها '+percent(r.reduce((a,b)=>a+(b||0),0))+' '+badge(R.validWeights(r)?'معتبر':'اصلاح وزن');
   target.innerHTML=html
  }catch(e){target.textContent=e.message}
 }
 async function save(){
  if(pending)return;
  if(plan.site!==selected())throw Error('سایت انتخاب‌شده تغییر کرده است. ابتدا همان سایت را باز کنید.');
  const values=collect(),{kind,key}=editing,group=scope(),prior=plan;
  pending=true;$('rc-submit').disabled=true;$('rc-error').hidden=true;
  try{
   const result=await api('rc6/save',{site:prior.site,id:prior.id,revision:prior.revision,kind,key,values});
   drafts.delete(group);
   plan=result.plan;versions=result.periods;periodsBySite.set(plan.site,{...result,catalog:lib});
   if(!state.plannerSites.includes(plan.site+'/'))state.plannerSites.push(plan.site+'/');
   renderTargets();editing=null;message='تغییرات این دوره روی همین رایانه ذخیره شد.';
   if(plan.site===selected()){render();if(tab==='strategy')$('rc-body').scrollIntoView({block:'start'})}
  }finally{
   pending=false;
   if($('rc-submit'))$('rc-submit').disabled=false;
   if(plan.site!==selected()&&tab==='strategy')open()
  }
 }
 function fromScan(r){
  const u=new URL(r.silo?.url||r.target);u.hash='';
  if(u.origin!==plan.site||!r.silo)throw Error('مقصد نهایی با دامنهٔ این پرونده یکسان نیست. مقصد نهایی را از بالای صفحه انتخاب کنید.');
  const row=plan.pages.find(x=>x.url===u.href);
  const s=r.silo;
  const seed={...(row||{}),url:u.href,http:s.status,date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date(r.at))};
  const tags=[s.xRobots,s.crawl?.robotsMeta,s.crawl?.googlebotMeta].filter(Boolean).join(' ');
  if(/\b(noindex|none)\b/i.test(tags))seed.blocked='بله';
  else if(tags&&/\b(index|all)\b/i.test(tags))seed.blocked='خیر';
  if(s.meta.canonical){
   try{const c=new URL(s.meta.canonical,s.url);if(c.href===u.href&&s.meta.canonicalCount===1)seed.canonical='بله'}catch{}
  }
  edit('pages',row?.id||null,seed)
 }
 function exportPlan(){
  const output={...plan,summary:R.result(plan.profile),weeks:R.weeks(plan),opportunities:plan.needs.map(r=>({id:r.id,...validGrade(r)})),tasks:plan.cards.map(r=>({id:r.id,...R.card(r,plan)})),acceptance:lib.checks.map(([id,title,expected])=>({id,title,expected,result:R.acceptance(plan.tests[id])})),pageStatus:plan.pages.map(p=>({id:p.id,status:R.page(p),next:R.follow(p)})),performance:plan.metrics.map(m=>({id:m.id,...R.metric(m)}))};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([format(output)],{type:'application/json;charset=utf-8'}));a.download='RC6-'+new URL(plan.site).hostname+'-'+plan.id.slice(0,8)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 async function click(b){
  if(pending)return;
  $('rc-error').hidden=true;
  const act=b.dataset.rc,arg=b.dataset.arg;
  message='';
  if(act==='export')return exportPlan();
  if(act==='refresh')return open(true,plan.revision?plan.id:'');
  if(act==='new')return open(true,'',true);
  if(act==='edit')return edit(arg);
  if(act.startsWith('row-'))return edit(act.slice(4),arg);
  if(act==='week')return edit('capacity',arg);
  if(act==='test')return edit('tests',arg);
  if(act==='grow'||act==='research'){
   const n=plan.needs.find(x=>x.id===arg);
   return edit('cards',null,{ref:arg,kind:act==='grow'?'رشد':'تحقیق',title:(act==='grow'?'بهبود مقصد برای «':'بررسی شواهد «')+n.query+'»'})
  }
  if(act==='scan'){
   const id=plan.id,report=await api('report',{id:arg});
   if(plan?.id===id&&view==='pages'&&!editing)return fromScan(report);
   return
  }
  if(act==='discard'&&editing)drafts.delete(scope());
  if(act==='view'){view=arg;filter='';checkState=''}
  editing=null;render();
  if(!$('rc-body').getBoundingClientRect().top||$('rc-body').getBoundingClientRect().top<0)$('rc-body').scrollIntoView({block:'start'})
 }
 panel.addEventListener('click',e=>{const b=e.target.closest('button[data-rc]');if(b)click(b).catch(answerError)});
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-rc-to]');if(!b||pending)return;
  const kind=b.dataset.rcTo;
  if(kind==='needs'&&!v('query'))return fail('ابتدا عبارت هدف را وارد کنید.');
  transfer={kind,origin:selected(),url:v('target'),report:displayed,query:v('query')};jump('strategy')
 });
 return {open}
})();
