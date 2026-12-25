'use strict';
const label='صفحهٔ نمونهٔ محلی';
module.exports=function sample(req,res){
 const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 if(pathname==='/sample/gone'){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('مقصد آزمایشی حذف شده است');return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
 res.end('<!doctype html><html dir="rtl" lang="fa"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="نمونهٔ محلی برای ارزیابی اتصال ابزارهای سئوی استودیو. این داده‌ها مربوط به هیچ سایت واقعی نیستند."><title>'+label+'</title><link rel="canonical" href="http://127.0.0.1:48940'+pathname+'"><style>body{font:18px/2 Tahoma;margin:8%;color:#0a3f36}a{display:block;color:#1547a7}</style></head><body><main><h1>'+label+'</h1><p>این صفحه فقط برای کنترل عملکرد ابزارها ساخته شده است. پیوند دوم به‌عمد به صفحهٔ ۴۰۴ می‌رسد تا بتوانید گزارش پیوند معیوب را مشاهده کنید.</p><a href="/sample/ok">پیوند سالم</a><a href="/sample/gone">پیوند معیوب آزمایشی</a></main></body></html>');
};
