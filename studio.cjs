'use strict';
const http=require('node:http');
const {fs,path,root,rt,priv,data,cache,tmp,state,logs,PORT,DB,WP,CRAWL,url,random,write,read,key,redact,run,launch,delay,open,cli,sql,chrome,ext}=require('./base.cjs');
const services=require('./services.cjs'),eng=require('./engines.cjs'),sample=require('./sample.cjs');
const rc6=require('./rc6.cjs');
const growth=require('./integrations/growth.cjs');
const BASE=url(PORT),publicPath=path.join(root,'public'),workspace=path.join(data,'workspace.json');
const uploads=path.join(rt,'wordpress/wp-content/uploads/rank');
const allowedImage=f=>/^\d{4}\/\d{2}\/studio-[a-f0-9]{9}(?:-\d+)*(?:-scaled)?(?:-\d+x\d+)?\.(?:avif|webp|png|jpe?g)$/.test(f);
const google=path.join(priv,'google'),account=path.join(google,'client.json'),python=path.join(rt,'gsc/Scripts/python.exe');
fs.mkdirSync(google,{recursive:true});
const safe=s=>String(s??'').trim();
const allowedSites=['https://example.com/'];
const time=()=>new Date().toISOString();
let store=read(workspace,{sites:allowedSites,records:[],imports:[]});
function save(){write(workspace,store)}
if(!fs.existsSync(workspace))save();
const jobs=new Map(),session=random();
const progress={database:'نصب نشده',rank:'نصب نشده',yoast:'نصب نشده',seonaut:'نصب نشده'};
const clockwork=async()=>{
 if(!fs.existsSync(path.join(rt,'database/bin/mariadbd.exe')))return;
 try{await services.database();progress.database='آماده'}catch(e){progress.database=redact(e.message);return}
 await Promise.all(['rank','yoast','seonaut'].map(async p=>{
  if(p==='seonaut'&&!fs.existsSync(path.join(rt,'seonaut/seonaut.exe')))return;
  if(p!=='seonaut'&&!fs.existsSync(path.join(data,p+'-plugins.json')))return;
  try{if(p==='seonaut')await services.startSeo();else await services.startWP(p);progress[p]='آماده'}
  catch(e){progress[p]=redact(e.message)}
 }))
};
function getReport(id){
 if(!/^\d{13}-[0-9a-f]{6}$/.test(id))throw Error('شناسهٔ گزارش اشتباه است.');
 const r=read(path.join(state,id,'summary.json'));
 if(!r)throw Error('این گزارش پیدا نشد.');
 return r;
}
function json(res,obj,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
function msg(res,error,status=400){json(res,{error:redact(String(error)).slice(0,1200)},status)}
async function body(req){
 let n=0,buf=[];for await(const b of req){n+=b.length;if(n>14*1024*1024)throw Error('حجم فایل از حد مجاز بیشتر است.');buf.push(b)}
 return JSON.parse(Buffer.concat(buf).toString('utf8')||'{}');
}
function auth(req){return (req.headers.cookie||'').split(/;\s*/).includes('studio_session='+session)}
function job(kind,fn){
 for(const [id,p] of jobs)if(kind===p.kind&&p.status==='running')throw Error('یک کار از همین نوع در حال اجراست. کمی صبر کنید.');
 const id=random().slice(0,14),j={kind,status:'running',at:time(),step:'در حال شروع'};jobs.set(id,j);
 Promise.resolve().then(()=>fn(s=>j.step=s)).then(result=>Object.assign(j,{result,status:'done'})).catch(e=>Object.assign(j,{status:'error',error:redact(e.message).slice(0,900)})).finally(()=>{setTimeout(()=>jobs.delete(id),3600000).unref()});
 return {job:id};
}
const admin={
 rank:['rank','admin.php?page=rank-math'],yoast:['yoast','admin.php?page=wpseo_dashboard'],
 kit:['rank','admin.php?page=googlesitekit-dashboard'],redirect:['yoast','tools.php?page=redirection.php'],
 images:['rank','options-media.php'],library:['rank','upload.php'],rankHome:['rank','index.php'],yoastHome:['yoast','index.php']
};
async function native(req,res,mode,doc){
 if(mode==='seonaut'){
  const cookie=await services.crawlSession();
  res.setHeader('Set-Cookie',cookie+'; SameSite=Lax');
  return {url:url(CRAWL)+'/'};
 }
 if(!Object.hasOwn(admin,mode))throw Error('ابزار یافت نشد.');
 const [p,dest]=admin[mode];const cookies=await services.wpSession(p);
 res.setHeader('Set-Cookie',cookies.map(k=>k+'; SameSite=Lax'));
 const suffix=Number.isSafeInteger(doc)&&doc>0?'post.php?post='+doc+'&action=edit':dest;
 return {url:url(WP[p])+'/wp-admin/'+suffix}
}
function validWP(p){if(!Object.hasOwn(WP,p))throw Error('کارگاه نامعتبر است.')}
const htmlEscape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function draft(b){
 validWP(b.profile);const title=safe(b.title),content=safe(b.content);
 if(!title||!content||title.length>220||content.length>100000)throw Error('عنوان و متن پیش‌نویس را بررسی کنید.');
 const html=content.split(/\n\s*\n/).map(x=>'<p>'+htmlEscape(x).replaceAll('\n','<br>')+'</p>').join('\n');
 const result=await cli(b.profile,['post','create','-','--post_type=post','--post_status=draft','--user=studio','--post_title='+title,'--porcelain'],{stdin:html,timeout:180000});
 const id=Number(result.out.trim().split('\n').pop());
 if(!Number.isSafeInteger(id)||id<1)throw Error('شناسهٔ پیش‌نویس دریافت نشد.');
 return {id,profile:b.profile}
}
async function media(b){
 const bytes=Buffer.from(b.content||'','base64');
 const type=bytes.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':null;
 if(!type||bytes.length>9*1024*1024)throw Error('یک JPEG یا PNG معتبر تا ۹ مگابایت انتخاب کنید.');
 const f=path.join(tmp,'studio-'+random().slice(0,9)+'.'+type);fs.writeFileSync(f,bytes);
 const result=await cli('rank',['media','import',f,'--user=studio','--porcelain'],{timeout:180000});
 const id=Number(result.out.trim().split('\n').pop());
 if(!id)throw Error('شناسهٔ تصویر دریافت نشد.');
 const {out}=await cli('rank',['post','meta','get',String(id),'_wp_attachment_metadata','--format=json']);
 const meta=JSON.parse(out.trim());
 const folder=path.posix.dirname(meta.file.replaceAll('\\','/'));
 const files=Object.entries(meta.sizes||{}).map(([name,v])=>({name,type:v['mime-type'],file:folder+'/'+v.file,width:v.width,height:v.height,bytes:v.filesize}));
 for(const ext of ['webp','avif']){
  const file=meta.file.replaceAll('\\','/').replace(/\.[^.]+$/,'.'+ext);
  if(allowedImage(file)&&fs.existsSync(path.join(uploads,file)))files.unshift({name:'اندازهٔ کامل',type:'image/'+ext,file,width:meta.width,height:meta.height,bytes:fs.statSync(path.join(uploads,file)).size})
 }
 return {id,files:files.filter(x=>allowedImage(x.file))}
}
function client(b){
 const c=b.credential;
 if(!c||typeof c!=='object')throw Error('فایل JSON معتبر انتخاب کنید.');
 const desktop=c.installed;
 if(desktop){
  if(typeof desktop.client_id!=='string'||!desktop.client_id.endsWith('.apps.googleusercontent.com')||!desktop.client_secret||!['https://accounts.google.com/o/oauth2/auth','https://accounts.google.com/o/oauth2/v2/auth'].includes(desktop.auth_uri)||desktop.token_uri!=='https://oauth2.googleapis.com/token')throw Error('فایل باید از نوع OAuth Desktop گوگل باشد.');
 }else if(c.type!=='service_account'||!c.client_email?.endsWith('.gserviceaccount.com')||!c.private_key||c.token_uri!=='https://oauth2.googleapis.com/token')throw Error('فایل کلید حساب سرویس یا OAuth دسکتاپ گوگل پذیرفته می‌شود.');
 if(fs.existsSync(account)&&fs.readFileSync(account,'utf8')!==JSON.stringify(c,null,2))throw Error('یک مجوز دیگر در پوشهٔ خصوصی این نصب وجود دارد. برای حفظ حساب فعلی، جایگزینی خودکار انجام نشد.');
 write(account,c);return {saved:true}
}
async function callGsc(b){
 const inventory=read(path.join(data,'gsc-tools.json'),{tools:[]});
 if(!inventory.tools?.some(t=>t.name===b.name))throw Error('ابزار گوگل معتبر نیست.');
 if(!fs.existsSync(account)&&b.name!=='get_capabilities')throw Error('فایل اتصال گوگل هنوز ثبت نشده است.');
 const r=await run(python,['-u','gsc.py'],{stdin:JSON.stringify({name:b.name,params:b.params||{}}),timeout:300000});
 const v=JSON.parse(r.out.trim().split('\n').pop());
 if(v.error)throw Error(v.error);return v;
}
async function projects(){
 const list=await services.projects();const rows=(await sql('SELECT c.project_id,c.id,c.total_urls,c.total_issues,c.start,c.end FROM studio_seo.crawls c INNER JOIN (SELECT project_id, MAX(id) id FROM studio_seo.crawls GROUP BY project_id) x ON c.id=x.id;')).out;
 for(const row of rows.trim().split('\n')){
  const [id,runId,urls,issues,start,finish]=row.split('\t');const p=list.find(v=>v.id===Number(id));
  if(p)p.latest={runId,urls:Number(urls),issues:Number(issues),start,finish}
 }
 return list;
}
function inventory(){
 const pkg=read(path.join(root,'package.json')).dependencies,meta=read(path.join(data,'gsc-tools.json'),{});
 const wpVersions=['rank','yoast'].flatMap(p=>read(path.join(data,p+'-plugins.json'),[]));
 return {
  silo:read(path.join(ext,'manifest.json'),{}).version,lychee:fs.existsSync(eng.lychee)?'0.24.2':null,
  lhci:pkg['@lhci/cli'],schema:pkg['next-seo'],vitals:pkg['web-vitals'],
  gsc:meta.version,seo:fs.existsSync(path.join(rt,'seonaut/seonaut.exe'))?'a67387f':null,
  ...Object.fromEntries(wpVersions.filter(p=>p.status==='active').map(p=>[p.name,p.version]))
 }
}
let stopping=false,initialized=false;
async function stop(){
 if(stopping)return;stopping=true;server.close();await services.stop().catch(e=>console.log(redact(e.message)));process.exit(0)
}
async function route(req,res){
 const u=new URL(req.url,BASE),p=u.pathname;
 res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
 if(req.headers.host!=='127.0.0.1:'+PORT)return msg(res,'میزبان نامعتبر',403);
 if(p.startsWith('/sample/'))return sample(req,res);
 if(req.method==='GET'&&p==='/ready')return json(res,{studio:true,initialized});
 if(p==='/api/login'&&req.method==='POST'&&req.headers.origin===BASE&&req.headers['content-type']==='application/json'){
  const b=await body(req);
  if(!b.access||b.access!==key.access)return msg(res,'لطفاً برنامه را از Start.cmd باز کنید.',401);
  res.setHeader('Set-Cookie','studio_session='+session+'; HttpOnly; SameSite=Strict; Path=/api/');
  return json(res,{ok:true})
 }
 if(req.method==='GET'&&p==='/favicon.ico'){res.writeHead(204);return res.end()}
 const assets={'/':'index.html','/studio.css':'studio.css','/studio.js':'studio.js','/font400.woff2':'font400.woff2','/font700.woff2':'font700.woff2','/font800.woff2':'font800.woff2'};
 for(const name of ['rc6-rules.js','rc6-ui.js','rc6.css','growth.js','growth.css'])assets['/'+name]=name;
 if(Object.hasOwn(assets,p)&&req.method==='GET'){
  const file=assets[p];
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; frame-ancestors 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; object-src 'none'; form-action 'none'");
  res.setHeader('Content-Type',({'.css':'text/css','.js':'application/javascript','.html':'text/html','.woff2':'font/woff2'})[path.extname(file)]+'; charset=utf-8');
  return res.end(fs.readFileSync(path.join(publicPath,file)))
 }
 if(!auth(req))return msg(res,'برای ورود برنامه را از Start.cmd باز کنید.',401);
 if(req.method==='GET'&&['/api/rc6/read','/api/rc6/file'].includes(p))return rc6.asset(u,res);
 if(req.method==='GET'&&p==='/api/guide'){
  const html=fs.readFileSync(path.join(publicPath,'guide.html'),'utf8');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'none'; font-src data: 'self'; img-src data: 'self'; frame-ancestors 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; object-src 'none'; form-action 'none'");
  return res.end(html);
 }
 if(req.method==='GET'&&p==='/api/image'){
  const f=u.searchParams.get('file');
  if(!allowedImage(f)||!fs.existsSync(path.join(uploads,f)))return msg(res,'تصویر موجود نیست.',404);
  res.setHeader('Content-Disposition','attachment; filename="'+path.basename(f)+'"');
  res.setHeader('Content-Type','application/octet-stream');return res.end(fs.readFileSync(path.join(uploads,f)))
 }
 if(req.method==='GET'&&p==='/api/report-download'){
  getReport(u.searchParams.get('id'));
  const d=path.join(state,u.searchParams.get('id'),'.lighthouseci');
  const type=u.searchParams.get('format')==='html'?'html':'json';
  const f=fs.readdirSync(d).find(s=>s.startsWith('lhr-')&&s.endsWith('.'+type));
  if(!f)throw Error('این گزارش فایل Lighthouse ندارد.');
  res.setHeader('Content-Disposition','attachment; filename="lighthouse-'+u.searchParams.get('id')+'.'+type+'"');
  res.setHeader('Content-Type',type==='html'?'application/octet-stream':'application/json');return res.end(fs.readFileSync(path.join(d,f)))
 }
 if(req.method==='GET'&&p==='/api/metrics-script'){
  res.setHeader('Content-Disposition','attachment; filename="web-vitals.iife.js"');
  res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(eng.vitals))
 }
 if(req.method!=='POST'||req.headers.origin!==BASE||req.headers['content-type']!=='application/json')return msg(res,'درخواست مجاز نیست.',403);
 const b=await body(req);let answer={ok:true};
 switch(p){
 case '/api/growth':answer=await growth.action(b);break;
 case '/api/growth/run':answer=job('growth',step=>growth.task(b,step));break;
 case '/api/state':answer={...store,plannerSites:rc6.sites(),history:eng.history(),tools:inventory(),progress,choices:eng.choices,google:read(path.join(data,'gsc-tools.json'),{tools:[]}),credential:fs.existsSync(account),demo:eng.demo};break;
 case '/api/rc6/load':answer=rc6.request(b);break;
 case '/api/rc6/save':answer=rc6.request(b,true);break;
 case '/api/record':{
  const site=eng.web(b.site,true).href,q=safe(b.query).slice(0,200);
  if(!q)throw Error('عبارت جست‌وجو را وارد کنید.');
  const val=(v,rank=false)=>{if(v===null||v===''||v===undefined)return null;const n=Number(v);if(!Number.isFinite(n)||n<0||(!rank&&!Number.isSafeInteger(n))||(rank&&n<1))throw Error('دادهٔ عددی معتبر نیست.');return n};
  const item={site,query:q,at:time(),clicks:val(b.clicks),impressions:val(b.impressions),position:val(b.position,true),leads:val(b.leads),note:safe(b.note).slice(0,2400),device:safe(b.device),market:safe(b.market).slice(0,100),last:safe(b.last).slice(0,10),period:b.period===7?7:28,checks:(b.checks||[]).slice(0,4).map(Boolean)};
  if(item.clicks!==null&&item.impressions!==null&&item.clicks>item.impressions)throw Error('کلیک و نمایش را با هم بررسی کنید.');
  if(item.position&&item.impressions===0)throw Error('بدون نمایش، جایگاه را خالی بگذارید.');
  store.records.unshift(item);if(site!==eng.demo&&!store.sites.includes(site))store.sites.push(site);save();answer=item;break
 }
 case '/api/import':{
  if(!Array.isArray(b.rows)||!b.rows.length||b.rows.length>2500)throw Error('فایل باید بین ۱ تا ۲۵۰۰ ردیف داشته باشد.');
  const rows=b.rows.map(r=>({query:safe(r.query).slice(0,512),clicks:Number(r.clicks),impressions:Number(r.impressions),position:r.position==null?null:Number(r.position)}));
  if(rows.some(r=>!r.query||![r.clicks,r.impressions].every(x=>Number.isSafeInteger(x)&&x>=0)||r.position!==null&&(!Number.isFinite(r.position)||r.position<1)))throw Error('ساختار گزارش عبارت‌ها معتبر نیست.');
  store.imports.unshift({at:time(),site:eng.web(b.site,true).origin,range:safe(b.range).slice(0,80),rows});save();break;
 }
 case '/api/scan':answer=job('scan',step=>eng.scan(safe(b.site),['quick','lighthouse'].includes(b.mode)?b.mode:'all',step));break;
 case '/api/job':answer=jobs.get(b.job);if(!answer)throw Error('کار موردنظر پیدا نشد.');break;
 case '/api/report':answer=getReport(b.id);break;
 case '/api/schema':answer={text:eng.schema(b)};break;
 case '/api/native':answer=await native(req,res,b.mode,b.id);break;
 case '/api/silo':await eng.publicUrl(safe(b.site));eng.launchSilo(safe(b.site));break;
 case '/api/crawl':if(b.add){const v=await eng.publicUrl(safe(b.site));if(v.hostname==='127.0.0.1')throw Error('دامنهٔ عمومی را انتخاب کنید.');await services.register(v.href)}answer=await projects();break;
 case '/api/draft':answer=job('wordpress',()=>draft(b));break;
 case '/api/media':answer=job('wordpress',()=>media(b));break;
 case '/api/google':answer=job('google',()=>callGsc(b));break;
 case '/api/credential':answer=client(b);break;
 case '/api/stop':if([...jobs.values()].some(j=>j.status==='running'))throw Error('قبل از خروج، منتظر پایان بررسی بمانید.');setTimeout(stop,400);break;
 default:return msg(res,'یافت نشد.',404);
 }
 json(res,answer)
}
const server=http.createServer((req,res)=>route(req,res).catch(e=>{if(!res.headersSent)msg(res,e.message);else res.end()}));
server.listen(PORT,'127.0.0.1',()=>{console.log('SEO Studio '+BASE);clockwork().catch(e=>console.log(redact(e.message))).finally(()=>{initialized=true})});
process.on('SIGINT',stop);process.on('SIGTERM',stop);
