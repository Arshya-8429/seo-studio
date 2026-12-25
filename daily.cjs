'use strict';
const {fs,path,root,read,redact}=require('./base.cjs');
const app=require('./integrations/growth.cjs');
const [site,cmd='daily',file,request]=process.argv.slice(2);
function input(file){
 const p=fs.realpathSync(file),relative=path.relative(root,p);
 if(relative.startsWith('..')||path.isAbsolute(relative)||!p.endsWith('.json')||fs.statSync(p).size>5000000)throw Error('ورودی JSON باید در همین پروژه باشد.');
 return read(p)
}
(async()=>{
 if(!site)throw Error('Run-Daily.cmd https://example.com daily');
 const f=app.folder(site);
 if(cmd==='gsc'){app.report(f,input(file));console.log('گزارش گوگل ثبت شد.');return}
 if(cmd==='article'){console.log(app.draft(f,input(file),request).path);return}
 if(cmd==='sample'){await app.task({site,mode:'analyze',sample:input(file)},console.log);console.log('بررسی رقبا ذخیره شد.');return}
 if(cmd==='pending'){console.log(JSON.stringify(app.state(f).queue,null,2));return}
 if(!['daily','full','report'].includes(cmd))throw Error('فرمان نامعتبر');
 const summary=cmd==='report'?app.dayRecord(f,app.get(f,'history/day-'+app.today())?.mode||'saved'):await app.daily(f,cmd==='full',console.log);
 console.log(JSON.stringify({site:f.origin,date:summary.date,mode:summary.mode,covered:summary.covered,through:summary.to,warning:summary.warning,work:summary.insights.todo.slice(0,3),pending:summary.pending,report:path.join(f.dir,'history','day-'+summary.date+'.json')},null,2))
})().catch(e=>{console.error(redact(e.message));process.exitCode=1});
