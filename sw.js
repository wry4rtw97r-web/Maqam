const C='maqam-v8.3',VC='maqam-vendor-essentia-2.1b6';
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==VC).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==location.origin&&!/fonts\.(googleapis|gstatic)\.com/.test(u.host))return;
// ٦٫٩: مكتبة إسنشيا ثابتة (لا تتغيّر مع إصدار التطبيق): من الذاكرة أولاً، وتُحفظ بعد أول استعمال في ذاكرة مستقلة لا تُمسح عند التحديث
if(/\/vendor\/essentia\//.test(u.pathname)){e.respondWith(caches.open(VC).then(c=>c.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone()).catch(()=>{});return r}))));return}
// ٧٫٦: ملف الصوت البشري ثابت داخل الإصدار: من ذاكرة الإصدار أولاً فلا يُنزَّل عند كل فتح (ويُجدَّد مع رقم الإصدار)
if(/\/voice\//.test(u.pathname)){e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone()).catch(()=>{});return r}))));return}
e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok&&!/\/audio\/test\.txt$/.test(u.pathname)){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{})}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});
