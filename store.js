// 記録の保存先。今はこの端末の中だけに保存する
{
const KEY='pan-goals-v1',L=[];let D={};
try{D=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}
const copy=x=>JSON.parse(JSON.stringify(x));
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?merge(o[k]||{},b[k]):b[k];return o};
const list=p=>({docs:Object.keys(D).filter(k=>k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/')).sort().map(k=>({id:k.slice(p.length+1),exists:true,data:()=>D[k]})),metadata:{fromCache:false}});
const put=(p,v)=>{const n={...D,[p]:copy(v)};localStorage.setItem(KEY,JSON.stringify(n));D=n;L.forEach(([c,f])=>f(list(c)))};
const db={doc:p=>({set:async v=>put(p,v),update:async v=>{if(!D[p])throw{code:'invalid_argument'};put(p,merge(D[p],v))}}),collection:p=>({onSnapshot:f=>{L.push([p,f]);queueMicrotask(()=>f(list(p)))}})};
const user={id:async()=>'local',can:async()=>true,profiles:async()=>({})};
window.PAN_SHARED=false;
window.claude={use:async n=>n==='db'?db:n==='user'?user:null};
navigator.storage?.persist?.().catch(()=>{});
}
