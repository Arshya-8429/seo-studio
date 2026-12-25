'use strict';
const {fs,path,rt,priv,data,logs,tmp,DB,WP,CRAWL,url,write,read,key,redact,run,launch,delay,open,wait,wp,php,phpIni,dbpath,dbExe,sql,cli}=require('./base.cjs');
const dbdir=path.join(priv,'studio-db'),seoFolder=path.join(rt,'seonaut');
const modules={rank:['seo-by-rank-math','google-site-kit','webp-uploads'],yoast:['wordpress-seo','redirection','webp-uploads']};
const names={rank:'کارگاه رنک مث',yoast:'کارگاه یوست'};
const children=new Map();
function makeFiles(){
 const slash=p=>p.replaceAll('\\','/');
 const phpdir=slash(path.dirname(php));
 const config=[
  '[PHP]','extension_dir="'+phpdir+'/ext"','date.timezone=Asia/Tehran','memory_limit=384M','max_execution_time=150',
  'upload_max_filesize=32M','post_max_size=35M','display_errors=Off','log_errors=On','expose_php=Off',
  'error_log="'+slash(logs)+'/php-error.log"','upload_tmp_dir="'+slash(tmp)+'"','sys_temp_dir="'+slash(tmp)+'"',
  'session.save_path="'+slash(tmp)+'"','curl.cainfo="'+phpdir+'/cacert.pem"','openssl.cafile="'+phpdir+'/cacert.pem"',
  ...['openssl','curl','fileinfo','mbstring','exif','gd','mysqli','pdo_mysql','intl','sodium','zip'].map(x=>'extension='+x)
 ].join('\n');
 if(fs.existsSync(php))write(phpIni,config);
 write(path.join(priv,'seonaut'),'[server]\nhost = "127.0.0.1"\nport = '+CRAWL+'\nurl = "'+url(CRAWL)+'"\n[database]\nserver = "127.0.0.1"\nport = '+DB+'\nuser = "studio_seo"\npassword = "'+key.seo+'"\ndatabase = "studio_seo"\n[crawler]\nagent = "Mozilla/5.0 (compatible; SEOnautBot/1.0; +https://seonaut.org/bot)"\n[UI]\nlanguage = "en"\ntheme = "light"\n');
}
function track(name,c){children.set(name,c);c.on('exit',()=>{if(children.get(name)===c)children.delete(name)});return c}
async function database(){
 if(await open(DB)){await sql('SELECT 1;');return}
 if(!fs.existsSync(path.join(dbdir,'mysql'))){
  fs.mkdirSync(dbdir,{recursive:true});
  await run(dbExe('mariadb-install-db'),['--datadir='+dbdir,'--port='+DB,'--password='+key.root],{cwd:dbpath,timeout:480000});
 }
 const args=['--no-defaults','--basedir='+dbpath,'--datadir='+dbdir,'--bind-address=127.0.0.1','--port='+DB,'--character-set-server=utf8mb4','--collation-server=utf8mb4_unicode_ci','--max-allowed-packet=48M','--innodb-buffer-pool-size=64M','--innodb-log-file-size=24M','--tmpdir='+tmp,'--max-connections=30','--console','--skip-name-resolve'];
 const c=track('db',launch(dbExe('mariadbd'),args,dbpath,'db'));
 await wait(DB,c,120000);await sql('SELECT 1;');
}
async function dbSetup(){
 await database();
 for(const [db,pwd] of [['studio_seo',key.seo],['studio_wp',key.wp]]){
  await sql("CREATE DATABASE IF NOT EXISTS "+db+" DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;\nCREATE USER IF NOT EXISTS '"+db+"'@'127.0.0.1' IDENTIFIED BY '"+pwd+"';\nGRANT ALL ON "+db+".* TO '"+db+"'@'127.0.0.1';\n");
 }
}
async function setupWP(p){
 if(!Object.hasOwn(WP,p))throw Error('profile');
 const simple=['--skip-plugins','--skip-themes'];
 const command=(a,o)=>cli(p,[...simple,...a],o);
 console.log('Preparing '+p);
 const init=await run(php,['-c',phpIni,path.join(__dirname,'install.php')],{cwd:wp,timeout:600000,env:{STUDIO_PROFILE:p,STUDIO_URL:url(WP[p])}});
 console.log(init.out.slice(-90));
 await command(['option','update','blog_public','0']);
 await command(['option','update','timezone_string','Asia/Tehran']);
 if(fs.existsSync(path.join(wp,'wp-content/languages/fa_IR.mo')))await command(['option','update','WPLANG','fa_IR']);
 for(const slug of modules[p]){
  const r=await command(['plugin','activate',slug]);
  console.log(p,r.out.trim().slice(-110));
 }
 const result=await cli(p,['plugin','list','--format=json','--fields=name,status,version','--skip-update-check']);
 const listing=JSON.parse(result.out.slice(result.out.indexOf('[{')).trim()).filter(row=>row.status==='active');
 console.log(p,listing.map(v=>v.name+'@'+v.version).join(', '));
 if(!modules[p].every(n=>listing.some(row=>row.name===n)))throw Error('افزونه‌ای در وردپرس فعال نشد.');
 write(path.join(data,p+'-plugins.json'),listing);
}
async function startWP(p){
 if(!Object.hasOwn(WP,p))throw Error('profile');
 if(await open(WP[p]))return;
 const c=track(p,launch(php,['-c',phpIni,'-S','127.0.0.1:'+WP[p],'-t',wp,path.join(__dirname,'router.php')],wp,p,{STUDIO_PROFILE:p,STUDIO_URL:url(WP[p])}));
 await wait(WP[p],c);
}
async function startSeo(){
 if(await open(CRAWL))return;
 const c=track('seonaut',launch(path.join(seoFolder,'seonaut.exe'),['-c',path.join(priv,'seonaut')],seoFolder,'seonaut'));
 await wait(CRAWL,c,420000);
 const ver=(await sql('SELECT version,dirty FROM studio_seo.schema_migrations;')).out.trim();
 if(ver!=='75\t0')throw Error('SEOnaut migration '+ver);
}
async function stop(){
 for(const [n,c] of children)if(n!=='db'&&c.exitCode===null)c.kill();
 if(children.has('db')&&await open(DB)){await sql('SHUTDOWN;').catch(()=>{});for(let n=0;n<60&&await open(DB);n++)await delay(200)}
}
async function wpSession(p){
 const base=url(WP[p]);
 const form=new URLSearchParams({log:'studio',pwd:key.login,'wp-submit':'Log In',redirect_to:base+'/wp-admin/',testcookie:'1'});
 const res=await fetch(base+'/wp-login.php',{method:'POST',body:form,headers:{cookie:'wordpress_test_cookie=WP%20Cookie%20check'},redirect:'manual',signal:AbortSignal.timeout(200000)});
 const cookies=res.headers.getSetCookie().filter(c=>c.startsWith('wordpress')&&!c.includes('deleted'));
 if(!cookies.some(c=>c.startsWith('wordpress_logged_in_')))throw Error('ورود به کارگاه وردپرس ناموفق بود. گزارش سرویس را بررسی کنید.');
 return cookies;
}
async function crawlSession(){
 const session=async action=>{
  const r=await fetch(url(CRAWL)+'/'+action,{method:'POST',body:new URLSearchParams({email:'studio@seo-studio.example',password:key.scan}),redirect:'manual',signal:AbortSignal.timeout(15000)});
  return r.headers.getSetCookie().find(s=>s.startsWith('SESSION_ID=')&&!s.startsWith('SESSION_ID=;'));
 };
 const cookie=await session('signin')||await session('signup');
 if(!cookie)throw Error('ورود به SEOnaut ناموفق بود.');
 return cookie;
}
async function register(site){
 const existing=await projects();
 const wanted=new URL(site).origin+'/';
 if(existing.find(p=>p.url.replace(/\/$/,'')===wanted.slice(0,-1)))return;
 const session=await crawlSession();
 const res=await fetch(url(CRAWL)+'/project/add',{method:'POST',body:new URLSearchParams({url:wanted,crawl_sitemap:'1'}),headers:{cookie:session.split(';')[0]},redirect:'manual'});
 if(res.status!==303&&res.status!==302)throw Error('ثبت نشانی در SEOnaut انجام نشد.');
}
async function projects(){
 const r=await sql('SELECT id,url FROM studio_seo.projects WHERE user_id=(SELECT id FROM studio_seo.users WHERE email="studio@seo-studio.example" LIMIT 1);');
 return r.out.trim().split('\n').filter(Boolean).map(row=>{const [id,u]=row.trim().split('\t');return {id:Number(id),url:u}});
}
module.exports={makeFiles,database,dbSetup,setupWP,startWP,startSeo,stop,wpSession,crawlSession,projects,register,children,modules};
if(require.main===module){
 (async()=>{try{
  makeFiles();await dbSetup();
  for(const p of ['rank','yoast'])if(process.argv.includes(p)||process.argv.includes('wp')){await setupWP(p);await startWP(p);await wpSession(p);console.log(p,'local sign-in OK')}
  if(process.argv.includes('seo')){await startSeo();await crawlSession();console.log('SEOnaut signed in')}
 }finally{await stop()}})().catch(e=>{console.error(redact(e.stack));process.exitCode=1});
}
