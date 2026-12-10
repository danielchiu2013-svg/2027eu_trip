const CACHE='2027eu-app-v78';
const scope=self.registration.scope;
const page=new URL('index.html',scope).href;
const data=new URL('trip-data.js',scope).href;
const assets=['manifest.webmanifest','icon.svg'];
const optionalIcons=['winter-travel-icon-180.png','winter-travel-icon-192.png','winter-travel-icon-512.png','trip-overview-map.png'];
const absolute=p=>new URL(p,scope).href;
async function fresh(url){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),20000);
 try{
  const response=await fetch(url,{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('HTTP '+response.status);
  const body=await response.blob();
  return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
 }finally{clearTimeout(timer)}
}
let syncing;
async function sync(){
 if(syncing)return syncing;
 syncing=(async()=>{
  const c=await caches.open(CACHE);
  const [oldPage,oldData,newPage,newData]=await Promise.all([c.match(page),c.match(data),fresh(page),fresh(data)]);
  const [a,b,x,y]=await Promise.all([oldPage?.text(),oldData?.text(),newPage.clone().text(),newData.clone().text()]);
  if(!x.includes('TRIP_DATA')||!y.includes('TRIP_DATA'))throw Error('invalid shell');
  await Promise.all([c.put(page,newPage),c.put(data,newData)]);
  return {ok:true,changed:!!oldPage&&!!oldData&&(a!==x||b!==y)};
 })().finally(()=>{syncing=null});
 return syncing;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{await sync();const c=await caches.open(CACHE);await c.addAll(assets.map(absolute));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('2027eu-app-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('message',e=>{if(e.data?.type==='CHECK_TRIP_UPDATE'&&e.ports[0])e.waitUntil(sync().then(r=>e.ports[0].postMessage(r)).catch(()=>e.ports[0].postMessage({ok:false,changed:false})))});
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(scope))return;
 if(req.mode==='navigate'&&(u.pathname===new URL(scope).pathname||u.pathname===new URL(page).pathname)){
  e.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   const cached=await cache.match(page);
   if(cached)return cached;
   try{await sync();return await cache.match(page)||Response.error()}catch{return Response.error()}
  })());return;
 }
 if(u.pathname===new URL(data).pathname){
  e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(data)||await fresh(data)})());return;
 }
 if([...assets,...optionalIcons].some(a=>u.pathname===new URL(a,scope).pathname)){
  e.respondWith((async()=>{const c=await caches.open(CACHE);try{const r=await fresh(req.url);await c.put(req,r.clone());return r}catch{return await c.match(req)||Response.error()}})());
 }
});
