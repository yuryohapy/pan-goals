// 記録の保存先。まずこの端末に保存し、つないだ相手がいれば同じ内容を両方の端末に映す
{
const KEY='pan-goals-v1',ROOM='pan-room',OUT='pan-outbox',URL0=(window.PAN_DB||'').replace(/\/+$/,''),L=[];
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},keep=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const copy=x=>JSON.parse(JSON.stringify(x)),isO=x=>x&&typeof x==='object'&&!Array.isArray(x);
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=isO(b[k])?merge(o[k]||{},b[k]):b[k];return o};
let D=read(KEY,{}),out=read(OUT,[]),room=read(ROOM,null),R={},live=!room||!URL0,es=null,busy=false;
const list=p=>({docs:Object.keys(D).filter(k=>k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/')).sort().map(k=>({id:k.slice(p.length+1),exists:true,data:()=>D[k]})),metadata:{fromCache:!live}});
const tell=()=>L.forEach(([c,f])=>f(list(c)));
const enc=p=>p.replace(/\//g,'~'),dec=p=>p.replace(/~/g,'/');
// 目標の一覧は、空の配列が消えないように文字列で送る
const pack=v=>{const o=copy(v);if(o.goals){o.goalsJ=JSON.stringify(o.goals);delete o.goals}return o};
const unpack=v=>{const o=copy(v);if(o.goalsJ){try{o.goals=JSON.parse(o.goalsJ)}catch{}delete o.goalsJ}return o};
const flat=(o,p='',r={})=>{for(const k in o)isO(o[k])?flat(o[k],p+k+'/',r):r[p+k]=o[k];return r};
const at=q=>`${URL0}/rooms/${room}/docs${q}.json`;
const rebuild=()=>{const n={};for(const k in R)if(isO(R[k]))n[dec(k)]=unpack(R[k]);for(const[p,v]of out)n[p]=merge(n[p]||{},v);D=n;keep(KEY,D);tell()};
async function send(){
  if(busy||!room||!URL0)return;busy=true;
  try{while(out.length){const[p,v]=out[0],r=await fetch(at('/'+enc(p)),{method:'PATCH',body:JSON.stringify(flat(pack(v)))});if(!r.ok)throw r.status;R[enc(p)]=merge(R[enc(p)]||{},pack(v));out.shift();keep(OUT,out)}}catch{}
  busy=false;
}
const put=(p,v,whole)=>{const n={...D,[p]:whole?copy(v):merge(D[p]||{},copy(v))};keep(KEY,n);D=n;if(room&&URL0){out.push([p,copy(v)]);keep(OUT,out);send()}tell()};
function listen(){
  if(!room||!URL0)return;es?.close();es=new EventSource(at(''));
  const got=patch=>e=>{const m=JSON.parse(e.data);if(!m)return;const ks=m.path.split('/').filter(Boolean);
    const set=(ks,v)=>{if(!ks.length){R=v||{};return}let o=R=copy(R);ks.slice(0,-1).forEach(k=>o=isO(o[k])?o[k]:o[k]={});const k=ks.at(-1);v===null?delete o[k]:o[k]=v};
    if(patch)for(const k in m.data)set([...ks,...k.split('/')],m.data[k]);else set(ks,m.data);
    live=true;rebuild();send()};
  es.addEventListener('put',got(false));es.addEventListener('patch',got(true));
}
const db={doc:p=>({set:async v=>put(p,v,true),update:async v=>{if(!D[p])throw{code:'invalid_argument'};put(p,v)}}),collection:p=>({onSnapshot:f=>{L.push([p,f]);queueMicrotask(()=>f(list(p)))}})};
const user={id:async()=>'local',can:async()=>true,profiles:async()=>({})};
window.PAN_SHARED=false;window.claude={use:async n=>n==='db'?db:n==='user'?user:null};
if(URL0)window.PAN_LINK={
  get on(){return!!room},get text(){return`${location.origin}${location.pathname}#tunagu-${room}`},
  find:t=>(String(t).match(/[a-z0-9]{32}/)||[])[0],
  // 新しくつなぐ。この端末の記録をそのまま送る
  async create(){const k=[...crypto.getRandomValues(new Uint8Array(32))].map(b=>'abcdefghijklmnopqrstuvwxyz012345'[b&31]).join('');room=k;
    const all={};for(const p in D)all[enc(p)]=pack(D[p]);
    try{const r=await fetch(at(''),{method:'PUT',body:JSON.stringify(Object.keys(all).length?all:{_:{a:1}})});if(!r.ok)throw 0}catch{room=null;return false}
    out=[];keep(OUT,out);keep(ROOM,k);R=all;listen();return true},
  // 相手のパン帳につなぐ。この端末の記録は控えに回す
  async join(t){const k=this.find(t);if(!k)return'読めませんでした。送られてきた文字を全部貼ってください。';const old=room;room=k;let d;
    try{const r=await fetch(at(''));if(!r.ok)throw 0;d=await r.json()}catch{room=old;return'つながりませんでした。通信を確認してください。'}
    if(!d){room=old;return'このパン帳は見つかりませんでした。'}
    keep('pan-before-link',D);out=[];keep(OUT,out);keep(ROOM,k);R=d;live=true;rebuild();listen();return''},
  leave(){es?.close();es=null;room=null;out=[];keep(OUT,out);localStorage.removeItem(ROOM)}
};
if(URL0){listen();
  // 圏外でも、少し待ったら端末の記録で使えるようにする
  setTimeout(()=>{if(!live){live=true;tell()}},4000);
  setInterval(send,15000);addEventListener('online',()=>{listen();send()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){listen();send()}});}
navigator.storage?.persist?.().catch(()=>{});
}
