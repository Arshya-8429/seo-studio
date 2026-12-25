"""Local read-only bridge to the installed MCP Search Console package."""
from pathlib import Path
import asyncio, json, os, sys, webbrowser, subprocess, contextlib, inspect
base=Path(__file__).resolve().parent
folder=base/'private'/'google'
folder.mkdir(exist_ok=True,parents=True)
os.environ.update(GSC_CONFIG_DIR=str(folder),GSC_ALLOW_WRITE='false',GSC_ALLOW_DESTRUCTIVE='false',MCP_TRANSPORT='stdio')
for v in ('GSC_OAUTH_CLIENT_SECRETS','GSC_CREDENTIALS','GSC_CREDENTIALS_JSON','GSC_CREDENTIALS_PATH','GSC_OAUTH_CLIENT_SECRETS_FILE','GSC_SKIP_OAUTH'):
    os.environ.pop(v,None)
credential=folder/'client.json'
if credential.exists():
    kind=json.loads(credential.read_text('utf-8-sig'))
    if kind.get('type')=='service_account':
        os.environ['GSC_SKIP_OAUTH']='true'
        os.environ['GSC_CREDENTIALS_PATH']=str(credential)
    else:
        os.environ['GSC_OAUTH_CLIENT_SECRETS_FILE']=str(credential)
class Login:
    def open(self, url, *args, **kwargs):
        if not url.startswith('https://accounts.google.com/'):return False
        profile=Path(os.environ.get('SEO_STUDIO_BROWSER_CACHE',base/'.codex-work/cache/seo-studio'))/'google-browser'
        chrome=os.environ.get('SEO_STUDIO_CHROME',str(base/'runtime/chrome-win64/chrome.exe'))
        subprocess.Popen([chrome,'--user-data-dir='+str(profile),'--no-first-run','--disable-sync','--no-default-browser-check',url],stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        return True
webbrowser.register('studio-login',None,Login(),preferred=True)
import gsc_server as gsc
def snapshot(body):
    from datetime import date, timedelta
    import re
    if not credential.exists():
        return {'error':'مجوز گوگل موجود نیست.'}
    if kind.get('type')!='service_account' and not (folder/'token.json').exists():
        return {'error':'ورود اولیه را از زبانهٔ سرچ کنسول انجام دهید.'}
    prop=body.get('property','')
    if not re.fullmatch(r'(sc-domain:|https?://)[a-zA-Z0-9.-]+/?',prop):
        raise ValueError('property')
    until=date.fromisoformat(body['to'])
    first=until-timedelta(days=27)
    service=gsc.get_gsc_service()
    def rows(dimensions,term=None):
        data=dict(startDate=first.isoformat(),endDate=until.isoformat(),type='web',dataState='final',dimensions=dimensions,rowLimit=1000)
        if term:
            data['dimensionFilterGroups']=[{'filters':[{'dimension':'query','operator':'equals','expression':term}]}]
        result=service.searchanalytics().query(siteUrl=prop,body=data).execute()
        return [dict(zip(dimensions,r.get('keys',[])),clicks=int(r['clicks']),impressions=int(r['impressions']),position=round(r['position'],2),ctr=round(100*r['ctr'],2)) for r in result.get('rows',[])]
    totals=rows([])
    if not totals:
        return {'error':'گوگل برای این بازه داده‌ای نداد.'}
    term=body.get('keyword')
    return {'property':prop,'from':first.isoformat(),'to':until.isoformat(),'total':totals[0],'type':'web','source':'Google Search Console API','queries':rows(['query']),'pages':rows(['page']),'days':rows(['date']),'queryPages':[dict(r,query=term) for r in rows(['page'],term)] if term else []}
from importlib.metadata import version
allowed={'get_capabilities','list_properties','get_search_analytics','get_site_details','get_sitemaps','inspect_url_enhanced','batch_url_inspection','check_indexing_issues','get_performance_overview','get_advanced_search_analytics','compare_search_periods','get_ai_performance','get_search_by_page_query','diagnose_traffic_drop','list_sitemaps_enhanced','get_sitemap_details','get_creator_info'}
async def query(body):
    tools=[dict(name=t.name,schema=t.inputSchema) for t in await gsc.mcp.list_tools() if t.name in allowed]
    name=body.get('name')
    if name=='studio_snapshot':
        return snapshot(body)
    if name=='inventory':
        return dict(version=version('mcp-search-console'),tools=tools,scope=gsc.SCOPES)
    if name not in {t['name'] for t in tools}:return {'error':'این فرمان خواندنی در نسخهٔ نصب‌شده موجود نیست.'}
    if name!='get_capabilities' and not credential.exists():return {'error':'برای دریافت گزارش زنده، فایل مجوز گوگل را انتخاب کنید.'}
    params=body.get('params') or {}
    fn=getattr(gsc,name)
    inspect.signature(fn).bind(**params)
    value=await fn(**params)
    if isinstance(value,str):
        try:value=json.loads(value)
        except ValueError:pass
    return {'result':value}
if __name__=='__main__':
    try:
        body=json.load(sys.stdin)
        with contextlib.redirect_stdout(sys.stderr):r=asyncio.run(query(body))
        print(json.dumps(r,ensure_ascii=False,default=str))
    except Exception as exc:
        print(json.dumps({'error':'اتصال برقرار نشد. دسترسی، نام سایت و ورودی فرمان را بررسی کنید. '+type(exc).__name__},ensure_ascii=False))
