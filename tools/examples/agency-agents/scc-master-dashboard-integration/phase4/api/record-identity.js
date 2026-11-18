function identity(x){const raw=String(x.url||'').trim();const m=raw.match(/^https:\/\/(?:app\.notion\.com|www\.notion\.so|notion\.so)\/(?:[^?#]*?)([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/?(?:[?#].*)?$/i);return m?'notion:'+m[1].replace(/-/g,'').toLowerCase():raw?'url:'+raw:'text:'+JSON.stringify([x.name||'',x.extra||'']);}
module.exports=identity;
