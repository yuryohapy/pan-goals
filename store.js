// 自分のパン帳の保存先。まずこの端末に保存し、本人だけが知る鍵の部屋にも写す(スマホを替えるとき用)
{
const KEY='pan2-book',ROOM='pan2-room',OUT='pan2-outbox',URL0=(window.PAN_DB||'').replace(/\/+$/,''),L=[];
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},keep=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const copy=x=>JSON.parse(JSON.stringify(x)),isO=x=>x&&typeof x==='object'&&!Array.isArray(x);
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=isO(b[k])?merge(o[k]||{},b[k]):b[k];return o};
let D=read(KEY,{}),out=read(OUT,[]),room=read(ROOM,null),R={},live=!room||!URL0,es=null,busy=false,making=false;
const key=()=>[...crypto.getRandomValues(new Uint8Array(32))].map(b=>'abcdefghijklmnopqrstuvwxyz012345'[b&31]).join('');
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
  if(busy||making||!room||!URL0)return;busy=true;  // 部屋を作り終わるまで送らない(順番が入れ替わると消えるため)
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
  get on(){return!!room},get room(){return room},key,
  // 自分用の部屋を作り、この端末の記録を送る。圏外なら次に開いたときにやり直す
  async create(){if(room||making)return!!room;making=true;const k=key(),all={};for(const p in D)all[enc(p)]=pack(D[p]);out=[];room=k;
    try{const r=await fetch(at(''),{method:'PUT',body:JSON.stringify(all)});if(!r.ok)throw 0}catch{room=null;making=false;out=[];keep(OUT,out);return false}
    keep(ROOM,k);keep(OUT,out);R=all;live=false;making=false;listen();send();return true},
  async join(t){const k=(String(t).match(/hikitsugi-([a-z0-9]{32})/)||[])[1];if(!k)return'読めませんでした。リンクを全部貼ってください。';const old=room;room=k;let d;
    try{const r=await fetch(at(''));if(!r.ok)throw 0;d=await r.json()}catch{room=old;return'つながりませんでした。通信を確認してください。'}
    if(!d?.['people~local']?.name){room=old;return'このパン帳は見つかりませんでした。'}
    keep('pan2-before',D);out=[];keep(OUT,out);keep(ROOM,k);R=d;live=true;rebuild();listen();return''},
  };
// フレンド：1人に1つ、9けたのIDの部屋。c=札、q=届いた申請、y=申請の返事、x=フレンドをやめた知らせ
if(URL0){const H={},hr=async id=>H[id]??=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pan-goals-id:'+id)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const tu=async(id,q)=>`${URL0}/rooms/${await hr(id)}/docs${q}.json`;let me='',cb,src,C={},W=null,no=0;
const open=async()=>{if(!me)return;const G=++no,u=await tu(me,'');if(G!==no)return;src?.close();src=new EventSource(u);
  const got=patch=>e=>{const m=JSON.parse(e.data);if(!m||G!==no)return;const ks=m.path.split('/').filter(Boolean),set=(ks,v)=>{if(!ks.length){C=v||{};return}let o=C=copy(C);ks.slice(0,-1).forEach(k=>o=isO(o[k])?o[k]:o[k]={});v===null?delete o[ks.at(-1)]:o[ks.at(-1)]=v};
    if(patch)for(const k in m.data)set([...ks,...k.split('/')],m.data[k]);else set(ks,m.data);cb?.(C)};
  src.addEventListener('put',got(false));src.addEventListener('patch',got(true))};
const T=window.PAN_TOMO={async get(id){const r=await fetch(await tu(id,'/c'));if(!r.ok)throw 0;return r.json()},
  async put(id,q,v){const r=await fetch(await tu(id,'/'+q),v===null?{method:'DELETE'}:{method:'PUT',body:JSON.stringify(v)});if(!r.ok)throw 0},
  // 前の招待リンクのグループに置いた自分の札を片付ける
  old(g,pid){fetch(`${URL0}/rooms/${g}/docs/${pid}.json`,{method:'DELETE'}).catch(()=>{})},
  start(id,f){if(me===id&&src)return;me=id;cb=f;C={};open()},card(c){W=c;push()}};
const push=async()=>{const w=W;if(!w||!me)return;try{await T.put(me,'c',w);if(W===w)W=null}catch{}};
setInterval(push,15000);const back=()=>{if(me&&!document.hidden){open();push()}};addEventListener('online',back);document.addEventListener('visibilitychange',back)}
if(URL0){listen();
  // 圏外でも、少し待ったら端末の記録で使えるようにする
  setTimeout(()=>{if(!live){live=true;tell()}},4000);
  setInterval(send,15000);addEventListener('online',()=>{listen();send()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){listen();send()}});}
navigator.storage?.persist?.().catch(()=>{});
}
