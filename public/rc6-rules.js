'use strict';
// Common rules for the local API, form previews and isolated tests.
const StrategyRules=(()=>{
 const known=n=>typeof n==='number'&&Number.isFinite(n);
 const allNumbers=(...ns)=>ns.every(known);
 const yes='بله',no='خیر',binary=['',yes,no];
 const types=['رشد','تحقیق','رفع مانع','نگهداری'];
 const fields={
  profile:[
   ['label','نام دوره یا شناسهٔ پروژه','required'],['market','بازار و پیشنهاد'],['owner','مسئول داده'],['start','تاریخ شروع','date'],['report','روز گزارش','date'],['due','موعد ارزیابی','date'],
   ['kpi','شاخص اصلی با جهت رشد'],['goal','هدف مثبت','positive'],['actual','مقدار واقعی','amount'],
   ['base','حاشیهٔ مبنا','signed'],['margin','حاشیهٔ دوره','signed'],['counter','برآورد بدون مداخله','signed'],['cost','هزینهٔ واقعی سئو','amount'],
   ['source','مرجع فروش'],['method','روش و مرجع مقایسه'],['approved','انتساب تأیید شده است؟',binary],['closed','فروش نهایی شده است؟',binary]
  ],
  needs:[
   ['id','شناسهٔ نیاز','id'],['query','عبارت محوری','required'],['supply','توان عرضه',binary],['evidence','مرجع یا شاهد تقاضا'],['date','تاریخ شاهد','date'],['target','مقصد یا شرط بازبینی'],
   ...['ارزش تجاری','احتمال تبدیل','امکان رقابت','تقاضا','تناسب','سهولت اجرا'].map((l,i)=>['s'+i,l,['','0','1','2','3','4','5']])
  ],
  cards:[
   ['id','شناسهٔ اقدام','id'],['title','اقدام منتخب','required'],['kind','نوع اقدام',types],['ref','شناسهٔ نیاز یا دلیل مستقل'],['owner','مسئول'],['week','هفته',Array.from({length:13},(_,i)=>String(i+1))],
   ['status','وضعیت',['برنامه','در جریان','انجام شد','متوقف','لغو']],['hours','ساعت برنامه','amount'],['cost','هزینهٔ برنامه به تومان','amount'],
   ['criterion','معیار پایان'],['proof','شاهد یا مانع'],['timeSpent','ساعت واقعی','amount'],['paid','هزینهٔ واقعی به تومان','amount']
  ],
  capacity:[['hours','سقف ساعت','amount'],['cost','سقف هزینه به تومان','amount']],
  pages:[
   ['id','شناسهٔ صفحه','id'],['url','نشانی نهایی','url'],['ref','شناسهٔ نیاز'],['intent','نیت و نوع صفحه'],['goal','هدف ایندکس',binary],['http','کد HTTP','http'],
   ['crawl','خزش مجاز',binary],['blocked','دستور noindex',binary],['canonical','مرجع سازگار',binary],['map','در نقشهٔ سایت',binary],['inbound','لینک داخلی ورودی',binary],
   ['indexed','ایندکس مشاهده‌شده',binary],['published','تاریخ انتشار واقعی','date'],['date','تاریخ بررسی','date'],['next','اقدام بعدی و مسئول']
  ],
  metrics:[
   ['id','شناسهٔ بازه','id'],['from','شروع','date'],['until','پایان','date'],['scope','دامنه و فیلترهای ثابت'],['status','وضعیت داده',['موقت','نهایی','ناقص']],['source','منبع و توضیح'],
   ['clicks','کلیک کل وب','count'],['views','نمایش کل وب','count'],['aiClicks','کلیک مولد','count'],['aiViews','نمایش مولد','count'],
   ['sessions','جلسات ارگانیک','count'],['conversions','جلسات دارای تبدیل','count']
  ],
  tests:[['status','وضعیت اجرا',['آزمون نشده','قبول','رد','مسدود']],['env','نسخه و محیط'],['owner','مسئول'],['date','تاریخ اجرا','date'],['source','مرجع مدرک'],['note','مشاهدهٔ واقعی','memo']]
 };
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&d<'9999-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const day=(d,n)=>validDate(d)?new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10):'';
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 function fresh(site,weights,id){
  return {version:'RC6',site,id,revision:0,weights:[...weights],profile:{label:new URL(site).hostname,report:today()},needs:[],cards:[],capacity:{},pages:[],metrics:[],tests:{}}
 }
 function validWeights(w){return Array.isArray(w)&&w.length===6&&w.every(n=>known(n)&&n>=0&&n<=100)&&Math.abs(w.reduce((a,b)=>a+b,0)-100)<0.00001}
 function opportunity(row,weights){
  const values=Array.from({length:6},(_,i)=>row['s'+i]);
  const invalid=!validWeights(weights)||values.some(v=>v!=null&&v!==''&&!/^[0-5]$/.test(String(v)));
  const complete=values.every(v=>v!=null&&v!=='');
  const scores=values.map(v=>v==null||v===''?null:Number(v));
  const score=invalid||!complete?null:Math.round((scores.reduce((t,v,i)=>t+v*weights[i],0)/5+Number.EPSILON)*100)/100;
  const [value,conversion,competition,demand,fit,ease]=scores;
  const documented=row.evidence&&validDate(row.date);
  let status='واجد بررسی';
  if(invalid||!row.id)status='اصلاح ورودی';
  else if(row.supply===no||[value,conversion,fit].includes(0))status='توقف تجاری';
  else if(demand===0&&documented)status='توقف تقاضا';
  else if(competition===0||ease===0)status='بازطراحی';
  else if(row.supply!==yes||!row.query||!documented||!complete)status='تحقیق';
  return {score,status,eligible:status==='واجد بررسی'};
 }
 function card(row,p){
  const cancel=row.status==='لغو',done=row.status==='انجام شد',i=Number(row.week);
  const due=Number.isInteger(i)&&i>=1&&i<=13?day(p.profile.start,Math.min(90,7*i)-1):'';
  const dateStatus=!due||done||cancel||!validDate(p.profile.report)?'':due<p.profile.report?'گذشته':due<day(p.profile.report,8)?'نزدیک':'باز';
  const need=p.needs.find(n=>n.id===row.ref);
  const issues=[];
  if(!cancel&&row.kind==='رشد'&&(!need||!opportunity(need,p.weights).eligible))issues.push('رشد به شناسهٔ یک فرصت واجد بررسی نیاز دارد.');
  if(!row.ref||!row.owner||!row.criterion||!row.title||!row.id)issues.push('عنوان، مسئول، وابستگی و معیار پایان را کامل کنید.');
  if(!due)issues.push('تاریخ شروع دوره و هفته را مشخص کنید.');
  if(!allNumbers(row.hours,row.cost))issues.push('ساعت و هزینهٔ برنامه را ثبت کنید.');
  if(done&&(!row.proof||!allNumbers(row.timeSpent,row.paid)))issues.push('برای اتمام کار، شاهد، ساعت و هزینهٔ واقعی لازم است.');
  return {due,dateStatus,issues,valid:!issues.length,active:!cancel&&!issues.length};
 }
 function weeks(p){
  const rows=p.cards.map(row=>({row,...card(row,p)}));
  const anyInvalid=rows.some(r=>!r.valid);
  return Array.from({length:13},(_,i)=>{
   const week=i+1,c=p.capacity[week]||{},selected=rows.filter(r=>r.active&&Number(r.row.week)===week);
   const hours=selected.reduce((sum,c)=>sum+c.row.hours,0),cost=selected.reduce((sum,c)=>sum+c.row.cost,0);
   const start=day(p.profile.start,i*7),finish=day(start,i===12?5:6);
   const hoursLeft=known(c.hours)?Math.round((c.hours-hours)*1e6)/1e6:null,costLeft=known(c.cost)?c.cost-cost:null;
   const status=!start?'تاریخ شروع':anyInvalid?'کارت ناقص':!allNumbers(hoursLeft,costLeft)?'سقف ناقص':Math.min(hoursLeft,costLeft)<0?'بیش از ظرفیت':'در ظرفیت';
   return {week,start,finish,hours,cost,hoursLeft,costLeft,status};
  })
 }
 function result(r){
  const raw=allNumbers(r.margin,r.base)?r.margin-r.base:null;
  const after=allNumbers(raw,r.cost)?raw-r.cost:null;
  const net=allNumbers(r.margin,r.counter,r.cost)&&r.method&&r.source&&r.approved===yes&&r.closed===yes?r.margin-r.counter-r.cost:null;
  const roi=known(net)&&r.cost>0?net*100/r.cost:null;
  const goal=allNumbers(r.actual,r.goal)&&r.goal>0?(r.actual>=r.goal?'محقق شد':'زیر هدف'):'داده ناکافی';
  const valid=[r.start,r.report,r.due].every(validDate)&&r.due>=r.start;
  const status=!valid?'تاریخ ناقص':r.report<r.due?'در جریان':
   !r.label||!r.market||!r.kpi||!r.owner||!allNumbers(r.base,net)||goal==='داده ناکافی'?'داده ناکافی':
   goal==='محقق شد'&&net>0?'موفق':'زیر هدف';
  return {raw,after,net,roi,goal,status,end:day(r.start,89)}
 }
 function page(r){
  if(!r.url||!r.id)return 'اصلاح شناسه یا نشانی';
  if(r.goal===no)return r.map===yes?'تعارض نقشه':'خارج از هدف';
  if(r.goal!==yes)return 'هدف نامعلوم';
  if(known(r.http)&&r.http!==200||r.crawl===no||r.blocked===yes||r.canonical===no)return 'مانع فنی';
  if(r.map===no||r.inbound===no)return 'بررسی کشف';
  if(r.http!==200||r.blocked!==no||[r.crawl,r.canonical,r.map,r.inbound].some(v=>v!==yes)||!validDate(r.date))return 'داده ناکافی';
  return r.indexed===yes?'همسو':'پیگیری ایندکس'
 }
 function follow(r){
  if(r.goal!==yes||r.indexed===yes||!validDate(r.published))return '';
  const n=validDate(r.date)?(Date.parse(r.date)-Date.parse(r.published))/86400000:-1;
  return day(r.published,[0,1,3,7,14].find(offset=>offset>n)??7*(Math.floor(n/7)+1))
 }
 function metric(r){
  const pair=allNumbers(r.aiClicks,r.aiViews),part=known(r.aiClicks)||known(r.aiViews);
  const ratio=(n,d)=>allNumbers(n,d)&&d>0&&n<=d?n*100/d:null;
  const status=!r.id||![r.from,r.until].every(validDate)||r.until<r.from||!r.source||!r.scope?'اصلاح بازه یا مرجع':
   !allNumbers(r.clicks,r.views,r.sessions,r.conversions)||r.status!=='نهایی'||part&&!pair?'داده ناکافی':
   r.clicks>r.views||r.conversions>r.sessions||pair&&(r.aiClicks>r.aiViews||r.aiClicks>r.clicks||r.aiViews>r.views)?'بررسی مقدار':'معتبر';
  return {status,ctr:ratio(r.clicks,r.views),ai:ratio(r.aiClicks,r.aiViews),cvr:ratio(r.conversions,r.sessions)}
 }
 function acceptance(r){
  return !r||r.status==='آزمون نشده'?'آزمون نشده':!r.env||!r.owner||!validDate(r.date)||!r.source||!r.note?'مدرک ناقص':r.status==='قبول'?'قبولی مستند':r.status
 }
 function validate(kind,data,origin){
  if(!Object.hasOwn(fields,kind)||!data||Array.isArray(data)||typeof data!=='object')throw Error('فرم انتخابی معتبر نیست.');
  const result={};
  for(const [name,label,type='text'] of fields[kind]){
   const value=data[name];
   const error=()=>{throw Error('مقدار «'+label+'» را بررسی کنید.')};
   if(['amount','signed','count','http','positive'].includes(type)){
    if(value==null||value===''){result[name]=null;continue}
    if(!known(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER||type!=='signed'&&value<0||type==='positive'&&value<=0||['count','http'].includes(type)&&!Number.isSafeInteger(value)||type==='http'&&(value<100||value>599))error();
    result[name]=value;continue;
   }
   if(value!=null&&typeof value!=='string')error();
   let s=(value||'').trim();
   if(s.length>(type==='memo'?1800:type==='id'?60:type==='url'?2048:400)||['required','id'].includes(type)&&!s)error();
   if(type==='date'&&s&&!validDate(s))error();
   if(Array.isArray(type)&&!type.includes(s))error();
   if(type==='url'){
    let u;try{u=new URL(s)}catch{error()}
    if(u.origin!==origin||u.username||u.password||!['https:','http:'].includes(u.protocol))throw Error('نشانی باید به همین سایت و پروتکل تعلق داشته باشد.');
    u.hash='';s=u.href;
   }
   result[name]=s
  }
  return result
 }
 return {fields,validDate,day,today,known,fresh,validWeights,opportunity,card,weeks,result,page,follow,metric,acceptance,validate}
})();
if(typeof module!=='undefined')module.exports=StrategyRules;
