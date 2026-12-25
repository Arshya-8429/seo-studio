'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),net=require('node:net');
const {spawn}=require('node:child_process');
const root=__dirname,rt=path.join(root,'runtime'),priv=path.join(root,'private'),data=path.join(root,'data'),work=path.resolve(root,'.codex-work');
const tmp=path.join(work,'tmp/seo-studio'),ca=path.join(work,'cache'),cache=path.join(ca,'seo-studio'),home=path.join(cache,'home');
const state=path.join(data,'reports'),logs=path.join(tmp,'logs');
const bundledChrome=path.join(rt,'chrome-win64/chrome.exe'),ext=path.join(rt,'silo/dist');
const PORT=Number(process.env.SEO_STUDIO_PORT??48940),DB=48941,WP={rank:48942,yoast:48943},CRAWL=48944;
if(!Number.isInteger(PORT)||PORT<1024||PORT>65535)throw Error('SEO_STUDIO_PORT must be an integer from 1024 to 65535.');
const url=p=>'http://127.0.0.1:'+p;
const env={TEMP:path.dirname(tmp),TMP:path.dirname(tmp),TMPDIR:path.dirname(tmp),HOME:home,USERPROFILE:home,APPDATA:path.join(home,'AppData/Roaming'),LOCALAPPDATA:path.join(home,'AppData/Local'),XDG_CONFIG_HOME:path.join(home,'.config'),XDG_CACHE_HOME:ca,XDG_DATA_HOME:path.join(home,'.local'),PIP_CACHE_DIR:path.join(ca,'pip'),UV_CACHE_DIR:path.join(ca,'uv'),npm_config_cache:path.join(ca,'npm'),NODE_COMPILE_CACHE:path.join(ca,'node-compile-cache'),WP_CLI_CACHE_DIR:path.join(cache,'wp-cli'),PLAYWRIGHT_BROWSERS_PATH:path.join(ca,'playwright'),PYTHONDONTWRITEBYTECODE:'1',PYTHONUTF8:'1',GSC_ALLOW_WRITE:'false',GSC_ALLOW_DESTRUCTIVE:'false',WP_CLI_DISABLE_AUTO_CHECK_UPDATE:'true',NEXT_TELEMETRY_DISABLED:'1'};
Object.assign(process.env,env);
const chrome=process.env.SEO_STUDIO_CHROME||(
 fs.existsSync(bundledChrome)?bundledChrome:require('playwright-core').chromium.executablePath()
);
Object.assign(process.env,{SEO_STUDIO_CHROME:chrome,SEO_STUDIO_BROWSER_CACHE:cache});
process.env.PATH=path.dirname(process.execPath)+path.delimiter+process.env.PATH;
for(const p of [home,tmp,priv,data,state,logs,env.APPDATA,env.LOCALAPPDATA,env.XDG_DATA_HOME,env.XDG_CONFIG_HOME,path.join(data,'downloads')])fs.mkdirSync(p,{recursive:true});
const random=()=>crypto.randomBytes(28).toString('hex');
function write(f,obj){const n=f+'.'+random().slice(0,8)+'.tmp';fs.writeFileSync(n,typeof obj==='string'?obj:JSON.stringify(obj,null,2),{mode:0o600});fs.renameSync(n,f)}
function read(f,fallback){if(!fs.existsSync(f))return fallback;return JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))}
const keyfile=path.join(priv,'local.json');
if(!fs.existsSync(keyfile))write(keyfile,{root:random(),wp:random(),seo:random(),login:random(),scan:random(),salt:Array.from({length:8},random),access:random()});
const key=read(keyfile);
function redact(s){let r=String(s);for(const v of Object.values(key).flat())r=r.replaceAll(v,'[private]');return r}
function run(file,args=[],opts={}){
 return new Promise((resolve,reject)=>{
  const c=spawn(file,args,{cwd:opts.cwd||root,env:{...process.env,...opts.env},stdio:['pipe','pipe','pipe'],windowsHide:true,shell:false});
  let error='',out='',expired=false;
  const timer=setTimeout(()=>{expired=true;c.kill()},opts.timeout||360000);
  c.on('error',e=>{clearTimeout(timer);reject(e)});
  c.stdout.setEncoding('utf8');c.stderr.setEncoding('utf8');
  c.stdout.on('data',t=>{out+=t;if(out.length>20000000)c.kill()});c.stderr.on('data',t=>{error=(error+t).slice(-20000)});
  c.stdin.on('error',()=>{});c.stdin.end(opts.stdin||'');
  c.on('close',code=>{clearTimeout(timer);const result={code,out,error};
   if((opts.accept||[0]).includes(code)&&!expired)resolve(result);else reject(new Error(expired?'زمان اجرای ابزار به پایان رسید.':redact((error+'\n'+out).trim().slice(-1100)||('خطا هنگام اجرای '+path.basename(file)+' ('+code+')'))))
  });
 })
}
function launch(file,args,cwd,name,more={}){
 const fd=fs.openSync(path.join(logs,name+'.log'),'a');
 try{
  const c=spawn(file,args,{cwd,env:{...process.env,...more},stdio:['ignore',fd,fd],windowsHide:true,shell:false});
  c.on('error',e=>console.error(name,redact(e.message)));return c;
 }finally{fs.closeSync(fd)}
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function open(port){return new Promise(res=>{const s=net.connect(port,'127.0.0.1');const end=v=>{s.destroy();res(v)};s.setTimeout(800);s.once('timeout',()=>end(false));s.once('error',()=>end(false));s.once('connect',()=>end(true))})}
async function wait(port,child,max=20000){const t=Date.now();while(!await open(port)){if(Date.now()-t>max||child?.exitCode!=null)throw Error('سرویس محلی در درگاه '+port+' آماده نشد.');await delay(250)}}
const wp=path.join(rt,'wordpress'),php=path.join(rt,'php/php.exe');
const dbpath=path.join(rt,'database'),dbExe=(name)=>path.join(dbpath,'bin',name+'.exe');
const phpIni=path.join(rt,'php/php.ini');
const sql=(statement,conf='root')=>run(dbExe('mariadb'),['--no-defaults','--host=127.0.0.1','--port='+DB,'--user='+conf,'--default-character-set=utf8mb4','--batch','--skip-column-names'],{env:{MYSQL_PWD:conf==='root'?key.root:key.seo},stdin:statement});
const cli=(profile,args,opts={})=>run(php,['-c',phpIni,path.join(rt,'wp-cli.phar'),'--path='+wp,'--no-color',...args],{cwd:wp,...opts,env:{STUDIO_PROFILE:profile,STUDIO_URL:url(WP[profile]),...opts.env}});
const chromeFlags=['--disable-background-networking','--disable-sync','--no-default-browser-check','--no-first-run','--disable-crash-reporter','--disable-breakpad','--disable-component-update','--crash-dumps-dir='+path.join(cache,'crashes')];
module.exports={fs,path,root,rt,priv,data,work,tmp,cache,home,state,logs,chrome,ext,PORT,DB,WP,CRAWL,url,random,write,read,key,redact,run,launch,delay,open,wait,wp,php,phpIni,dbpath,dbExe,sql,cli,chromeFlags};
