'use strict';
const {fs,path,data,root,random,read,write}=require('./base.cjs');
const R=require('./public/rc6-rules.js');
const {web}=require('./engines.cjs');
const {createHash}=require('node:crypto');
const bundle=path.join(root,'strategy-rc6'),db=path.join(data,'rc6');
const catalog=read(path.join(bundle,'catalog.json'));
const files={md:'SEO-Master-Strategy-FA-v1.0-RC6.md',html:'SEO-Master-Strategy-FA-v1.0-RC6.html',xlsx:'SEO-Planner-FA-RC6.xlsx',zip:'SEO-Strategy-FA-RC6.zip'};
const mime={md:'text/markdown; charset=utf-8',html:'application/octet-stream',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',zip:'application/zip'};
const idPattern=/^[a-f0-9]{24}$/;
const siteDir=site=>path.join(db,createHash('sha256').update(site).digest('hex'));
function asset(u,res){
 const type=u.pathname==='/api/rc6/read'?'read':u.searchParams.get('type');
 if(type==='read'){
  // Keep the downloadable document byte-identical. Only the embedded reader corrects the search typo.
  const source=fs.readFileSync(path.join(bundle,files.html),'utf8');
  const html=source.replace(".replace(/s/g,'')",".replace(/\\s/g,'')").replace('</head>','<meta name="referrer" content="no-referrer"><style>@font-face{font-family:StudioFa;src:url(/font400.woff2)}body,button,input{font-family:StudioFa,Tahoma,sans-serif}</style></head>');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src 'self' data:; img-src data:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'");
  res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)
 }
 if(!Object.hasOwn(files,type))throw Error('این فایل در بستهٔ استراتژی موجود نیست.');
 res.setHeader('Content-Disposition','attachment; filename="'+files[type]+'"');
 res.setHeader('Content-Type',mime[type]);res.end(fs.readFileSync(path.join(bundle,files[type])))
}
function sites(){
 if(!fs.existsSync(db))return [];
 return fs.readdirSync(db).filter(k=>/^[a-f0-9]{64}$/.test(k)).flatMap(k=>{
  const root=path.join(db,k);
  try{const item=fs.readdirSync(root).find(n=>/^[a-f0-9]{24}\.json$/.test(n));return item?[read(path.join(root,item)).site+'/']:[]}catch{return []}
 })
}
function versions(folder){
 if(!fs.existsSync(folder))return [];
 return fs.readdirSync(folder).filter(n=>/^[a-f0-9]{24}\.json$/.test(n)).map(n=>{
  const p=read(path.join(folder,n));return {id:p.id,label:p.profile.label,start:p.profile.start,updated:p.updated}
 }).sort((a,b)=>b.updated.localeCompare(a.updated));
}
function change(p,b){
 const {kind,key,values}=b;
 if(kind==='weights'){
  if(!R.validWeights(values))throw Error('شش وزن معتبر لازم است. جمع آن‌ها باید ۱۰۰ درصد باشد.');
  if(p.needs.length)throw Error('برای تغییر وزن پس از ثبت فرصت، یک دورهٔ تازه بسازید.');
  p.weights=values;return
 }
 const row=R.validate(kind,values,p.site);
 if(kind==='profile'){p.profile=row;return}
 if(kind==='capacity'){
  if(!/^(?:[1-9]|1[0-3])$/.test(String(key)))throw Error('هفته معتبر نیست.');
  p.capacity[Number(key)]=row;return
 }
 if(kind==='tests'){
  if(!catalog.checks.some(c=>c[0]===key))throw Error('آزمون انتخاب‌شده وجود ندارد.');
  p.tests[key]=row;return
 }
 const list=p[kind];
 if(!Array.isArray(list))throw Error('ردیف نامعتبر است.');
 const ix=list.findIndex(v=>v.id===row.id);
 if(key!=null&&(key!==row.id||ix<0))throw Error('شناسهٔ ردیف قابل تغییر نیست.');
 if(key==null&&ix>=0)throw Error('این شناسه از قبل استفاده شده است. ردیف موجود را ویرایش یا شناسهٔ دیگری وارد کنید.');
 if(kind==='pages'&&list.some(r=>r.id!==row.id&&r.url===row.url))throw Error('این نشانی قبلاً ثبت شده است. همان ردیف را ویرایش کنید.');
 if(kind==='cards'&&row.status==='انجام شد'){
  const c=R.card(row,p);if(!c.valid)throw Error(c.issues.join(' '));
 }
 if(ix<0)list.push(row);else list[ix]=row
}
function request(b,save=false){
 const u=web(String(b.site||''));
 const site=u.origin,folder=siteDir(site),periods=versions(folder);
 const id=b.id||(b.fresh?null:periods[0]?.id)||random().slice(0,24);
 if(!idPattern.test(id)||typeof id!=='string')throw Error('شناسهٔ دوره معتبر نیست.');
 const file=path.join(folder,id+'.json');
 const previous=read(file);
 if(!previous&&(!save&&b.id||save&&b.revision!==0))throw Error('دوره برای این سایت موجود نیست. آن را دوباره باز کنید.');
 const plan=previous||R.fresh(site,catalog.weights,id);
 if(plan.site!==site||plan.id!==id)throw Error('دوره با سایت انتخاب‌شده هم‌خوان نیست.');
 if(save){
  if(!b.id||plan.revision!==b.revision)throw Error('این دوره در پنجرهٔ دیگری تغییر کرده است. قبل از ذخیره، دوره را دوباره باز کنید.');
  change(plan,b);
  plan.revision++;plan.updated=new Date().toISOString();
  fs.mkdirSync(folder,{recursive:true});write(file,plan);
 }
 return {periods:save?versions(folder):periods,plan,...(!save?{catalog}:{})}
}
function seed(site,rows){
 const {plan}=request({site,fresh:true});
 for(const {kind,values} of rows)change(plan,{kind,values});
 plan.revision=1;plan.updated=new Date().toISOString();
 const dir=siteDir(plan.site);
 fs.mkdirSync(dir,{recursive:true});
 write(path.join(dir,plan.id+'.json'),plan);
 return {id:plan.id,site:plan.site,needs:plan.needs.length,pages:plan.pages.length,metrics:plan.metrics.length}
}
module.exports={request,sites,asset,seed};
