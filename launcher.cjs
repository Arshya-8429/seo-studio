'use strict';
const {fs,path,root,cache,chrome,key,logs,PORT,url,open,delay,read,write,chromeFlags,data}=require('./base.cjs');
const {spawn}=require('node:child_process');
async function isReady(){
 try{const r=await fetch(url(PORT)+'/ready',{signal:AbortSignal.timeout(2000)});const meta=await r.json();return meta.studio===true&&meta.initialized!==false}catch{return false}
}
async function start(show=true){
 if(!await isReady()){
  if(!await open(PORT)){
   const log=fs.openSync(path.join(logs,'studio.log'),'a');
   const p=spawn(process.execPath,[path.join(root,'studio.cjs')],{cwd:root,windowsHide:true,detached:true,env:process.env,stdio:['ignore',log,log]});
   p.unref();fs.closeSync(log)
  }
  for(let i=0;i<180&&!await isReady();i++)await delay(600);
  if(!await isReady())throw Error('Studio did not start. See '+path.join(logs,'studio.log'));
 }
 if(show){
  if(!fs.existsSync(chrome))throw Error('Chromium is missing. Run Install.ps1 from this checkout.');
  const profile=path.join(cache,'app-window');
  const pref=path.join(profile,'Default','Preferences');
  if(!fs.existsSync(pref)){
   fs.mkdirSync(path.dirname(pref),{recursive:true});write(pref,{download:{default_directory:path.join(data,'downloads'),prompt_for_download:false},browser:{check_default_browser:false},credentials_enable_service:false,profile:{password_manager_enabled:false}})
  }
  const entry=process.argv.includes('--growth')?'/?view=growth':process.argv.includes('--strategy')?'/?view=rc6':'/';
  const p=spawn(chrome,[...chromeFlags,'--user-data-dir='+profile,'--disable-default-apps','--disable-extensions','--window-size=1380,925','--app='+url(PORT)+entry+'#'+key.access],{cwd:root,detached:true,stdio:'ignore',windowsHide:false});
  p.unref()
 }
 console.log('SEO Studio is running locally on 127.0.0.1:'+PORT);
}
if(require.main===module)start(!process.argv.includes('--no-window')).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={start,isReady};
