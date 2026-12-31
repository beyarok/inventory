// יומן עבודה: מסך השטח (?t=קישור אישי) ומסך המשרד. השמירה ב-diary-store.js.
// יומן (k:'d') = יום אחד בפרויקט אחד של מנהל עבודה אחד. חריג (k:'x') שייך ליומן של אותו יום.
(() => {
const ST=window.DiaryStore;
const sv=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
const I={
leaf:sv('<path d="M5 21c.5-4.5 2.5-8 7-10"/><path d="M9 18c6.218 0 10.5-3.288 11-12V4h-4.014C9 4 7 7 7 11c0 1 0 3 2 7"/>'),
back:sv('<path d="M9 6l6 6-6 6"/>'),
chev:sv('<path d="M15 6l-6 6 6 6"/>'),
check:sv('<path d="M5 12l5 5L20 7"/>').replace('stroke-width="2"','stroke-width="3"'),
x:sv('<path d="M18 6L6 18M6 6l12 12"/>'),
plus:sv('<path d="M12 5v14M5 12h14"/>'),
clock:sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
box:sv('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>'),
truck:sv('<circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M5 17H3V6a1 1 0 0 1 1-1h9v12m-4 0h6m4 0h2v-6h-8m0-5h5l3 5"/>'),
dl:sv('<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 4v12"/>'),
list:sv('<path d="M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01"/>'),
users:sv('<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/>'),
pinI:sv('<path d="M12 21c-5-6-7-8.500-7-12a7 7 0 0 1 14 0c0 3.500-2 6-7 12z"/><circle cx="12" cy="9" r="2.500"/>'),
note:sv('<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5"/>'),
tool:sv('<path d="M7 10h3V7L6.500 3.500a6 6 0 0 1 8 8l6 6a2 2 0 0 1-3 3l-6-6a6 6 0 0 1-8-8L7 10z"/>'),
pen:sv('<path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4"/>'),
cam:sv('<path d="M5 7h2l2-3h6l2 3h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3"/>'),
print:sv('<path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 9V4h10v5M7 14h10v7H7z"/>'),
};

/* ===== עזרים ===== */
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12);};
let TODAY=iso(new Date());
const DOWL=['א','ב','ג','ד','ה','ו','ש'];
const dow=s=>pd(s).getDay();
const dayL=s=>'יום '+DOWL[dow(s)]+'׳';
const fdS=s=>{const d=pd(s);return d.getDate()+'.'+(d.getMonth()+1);};
const fdL=s=>{const d=pd(s);return pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.'+String(d.getFullYear()).slice(2);};
const nf=n=>String(Math.round(n*100)/100);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const num=v=>parseFloat(String(v).replace(',','.'))||0;
const tog=(arr,v)=>{const i=arr.indexOf(v);if(i<0)arr.push(v);else arr.splice(i,1);};
const UNITS=['יחידה','מטר','מ"ר','מ"ק'];
const EQUIP=['מיני מחפרון','בובקט','נורקר','מכבש 120'];   // לפי הטופס של החברה
const PRE=window.STORE_PREFIX||'inv:';
const token=new URLSearchParams(location.search).get('t')||'';
const desk=()=>!token;

/* ===== נתונים ===== */
const ui={form:'',view:'',oe:null,page:'diaries',df:{dir:'desc',proj:'',sel:[]},ferr:'',dconf:false,gate:'טוען…',deliveries:false};
let drafts=[];
let B={};                                      // רשומות שנכתבות עכשיו, לפני שמירה
const recs=()=>{const l=ST.all().filter(r=>!B[r.id]);return l.concat(Object.values(B).filter(r=>!r.del));};
const allD=()=>recs().filter(r=>r.k==='d'&&!r.empty);
const allX=()=>recs().filter(r=>r.k==='x');
const xOf=d=>allX().filter(x=>x.diary===d.id).sort((a,b)=>a.at-b.at);
const projName=id=>(ST.projects.find(p=>p.id===id)||{}).name||'';
const PN=r=>projName(r.project)||r.pname||'–';
const qtyOf=x=>num(x.q)?{q:num(x.q),unit:x.unit}:null;
const qtxt=x=>{const q=qtyOf(x);return q?nf(q.q)+' '+esc(q.unit):'';};
const saveD=()=>ST.saveDrafts(drafts).catch(e=>{console.error('draft',e);toast('השמירה בטלפון נכשלה');});
const curD=()=>desk()?ui.oe||undefined:drafts.find(d=>d.id===ui.form);
const online=()=>navigator.onLine!==false;
function newDiary(){return{k:'d',id:ST.uid(),date:TODAY,by:ST.me.id,byName:ST.me.name,at:Date.now(),project:'',acts:[{t:'',q:''}],workers:0,notes:'',subs:[],eq:[],photos:[],sigOn:false,sigName:'',sigTmp:'',sig:null};}
function newX(pid){return{k:'x',id:ST.uid(),date:TODAY,by:ST.me.id,byName:ST.me.name,at:Date.now(),project:pid||'',work:'',place:'',unit:'',q:'',genie:false,workers:0,mat:'',orderer:'',notes:'',photos:[],sigOn:false,sigName:'',sigTmp:'',sig:null};}
function toDraft(o){const d=Object.assign(o.k==='x'?newX(''):newDiary(),clone(o),{sentOnce:true,sigOn:!!o.sig,sigName:o.sig?o.sig.name:'',sigTmp:''});delete d.pending;if(d.k==='d'&&!d.acts.length)d.acts=[{t:'',q:''}];return d;}
const actsTxt=d=>d.acts.filter(a=>a.t).map(a=>a.t).join(' · ');
const sumTxt=d=>[...xOf(d).map(x=>x.work),actsTxt(d)].filter(Boolean).join(' · ');
const pend='<span class="chip warn">ממתין לשליחה</span>';

/* ===== תמונות ===== */
const pic=id=>{const s=ST.photo(id);return s?`<img src="${s}" alt="">`:`<span class="noph" data-ph="${id}"></span>`;};
async function fillPh(root){const el=[...root.querySelectorAll('[data-ph]')];if(!el.length)return;await ST.loadPhotos(el.map(e=>e.dataset.ph));el.forEach(e=>{const s=ST.photo(e.dataset.ph);if(s&&e.isConnected){const i=new Image();i.src=s;i.alt='';e.replaceWith(i);}});}
const thumbs=(d,edit)=>d.photos.length?`<div class="thumbs">${d.photos.map((p,i)=>edit?`<button data-a="y-del" data-k="photos" data-i="${i}" aria-label="הסרת תמונה">${pic(p)}<i>${I.x}</i></button>`:`<span>${pic(p)}</span>`).join('')}</div>`:'';
const dropLocal=ids=>{const used=new Set();recs().concat(drafts).forEach(r=>r.photos.forEach(p=>used.add(p)));ST.dropPhotos(ids.filter(i=>!used.has(i)));};
const shrink=(src,w,h)=>{const c=document.createElement('canvas'),s=Math.min(1,900/Math.max(w,h));c.width=Math.max(1,w*s);c.height=Math.max(1,h*s);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.6);};
async function addPhoto(d,data){try{d.photos.push(await ST.addPhoto(data));if(!desk())await saveD();return true;}catch(e){console.error('photo',e);toast('שמירת התמונה נכשלה');return false;}}

/* ===== מסך השטח ===== */
const xChips=x=>(x.pending?pend+' ':'')+(desk()&&!qtyOf(x)?'<span class="chip bad">חסרה כמות</span> ':'')+(x.photos.length?'':'<span class="chip mute">ללא תמונה</span> ')+(x.sig?'<span class="chip ok">חתום</span>':'<span class="chip mute">ללא חתימה</span>');
const xLines=d=>xOf(d).map(x=>`<button class="row tap sub" data-a="q-open" data-id="${d.id}"><div class="grow"><div class="s"><b>${esc(x.work)}</b>${qtxt(x)?' · '+qtxt(x):''}</div></div>${xChips(x)}</button>`).join('');
const sendTxt=d=>d.sentOnce?'שליחת עדכון':online()?'שליחה':'שמירה לשליחה';
function tabsHtml(){
  let dl=false;try{dl=localStorage.getItem(PRE+'deliveries:on')===token;}catch(e){/* */}
  return`<nav class="tabbar"><button data-a="tab" data-v="inv">${I.box}מלאי</button><button data-a="tab" data-v="fleet">${I.truck}צי</button>${dl?`<button data-a="tab" data-v="deliveries">${I.list}מסירות</button>`:''}<button class="on trial">${I.note}יומן עבודה - בהרצה</button></nav>`;
}
function fieldHtml(){
  const d=curD();
  if(d)return`<div class="phone"><div class="ptop"><button class="back" data-a="back">${I.back} חזרה</button><h1>${d.k==='x'?'עבודה חריגה':'יומן מלא'}</h1><span>${fdS(d.date)}</span></div><div class="pbody">${d.k==='x'?xForm(d):dForm(d)}</div>
    <div class="pbar">${ui.ferr?`<div class="err">${esc(ui.ferr)}</div>`:''}<button class="btn w" data-a="y-send">${sendTxt(d)}</button></div></div>`;
  const v=ui.view&&allD().find(x=>x.id===ui.view);
  if(v)return`<div class="phone"><div class="ptop"><button class="back" data-a="back">${I.back} חזרה</button><h1>${v.no?'יומן מס׳ '+v.no:'יומן'}</h1><span>${fdS(v.date)}</span></div><div class="pbody">${diaryView(v)}</div></div>`;
  const mine=allD().filter(x=>x.by===ST.me.id),td=mine.filter(x=>x.date===TODAY),prev=mine.filter(x=>x.date<TODAY).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  const wait=new Set(recs().filter(r=>r.pending&&!(r.k==='d'&&r.empty)).map(r=>r.k==='x'?r.diary:r.id)).size;
  const line=(a,id,n,s,tag)=>`<button class="row tap" data-a="${a}" data-id="${id}"><div class="grow"><div class="n">${n}</div><div class="s">${s}</div></div>${tag}</button>`;
  return`<div class="phone"><div class="ptop"><span class="leaf">${I.leaf}</span><h1>יומן עבודה - בהרצה</h1></div><div class="pbody">`+
    (ST.state==='denied'?'<div class="pend"><b>אין הרשאה</b></div>':'')+
    (wait?`<div class="pend">${I.clock}<b>ממתין לשליחה</b><span class="grow"></span><span>${wait===1?'יומן אחד':wait+' יומנים'}</span></div>`:'')+
    `<button class="big" data-a="x-new">${I.plus}<div class="grow"><div class="t">עבודה חריגה</div></div>${I.chev}</button><button class="btn line w" data-a="y-new">${I.note} יומן מלא</button>`+
    (drafts.length?`<div class="label">טיוטות</div><div class="list">${drafts.map(x=>line('open',x.id,x.k==='x'?esc(x.work)||'עבודה חריגה':'יומן מלא',(x.project?esc(PN(x)):'ללא פרויקט')+(x.date!==TODAY?' · '+fdS(x.date):''),'<span class="chip mute">טיוטה</span>')).join('')}</div>`:'')+
    (td.length?`<div class="label">היום</div>${td.map(x=>`<div class="list"><button class="row tap" data-a="q-open" data-id="${x.id}"><div class="grow"><div class="n">${esc(PN(x))}</div><div class="s">${x.no?'יומן מס׳ '+x.no:'יומן'}${actsTxt(x)?' · '+esc(actsTxt(x)):''}</div></div>${x.pending||xOf(x).some(y=>y.pending)?pend:'<span class="chip ok">נשלח</span>'}</button>${xLines(x)}</div>`).join('')}`:'')+
    `<div class="label">ימים קודמים</div><div class="list">${prev.map(x=>line('q-open',x.id,esc(PN(x)),dayL(x.date)+' · '+fdS(x.date)+' · '+esc(sumTxt(x)),x.pending||xOf(x).some(y=>y.pending)?pend:xOf(x).length?'<span class="chip warn">חריג</span>':'')).join('')||'<div class="empty">אין יומנים</div>'}</div></div>${tabsHtml()}</div>`;
}
const chk=(on,attrs,label)=>`<button class="check ${on?'on':''}" ${attrs}><span class="box">${on?I.check:''}</span><span class="grow">${label}</span></button>`;
function projSel(d){const l=ST.projects.filter(p=>!p.closed);if(d.project&&!l.some(p=>p.id===d.project))l.push({id:d.project,name:PN(d)});
  return`<select class="sel ${d.project?'':'empty'}" data-ch="y-proj" aria-label="פרויקט"><option value="">בחירת פרויקט</option>${l.map(p=>`<option value="${esc(p.id)}" ${p.id===d.project?'selected':''}>${esc(p.name)}</option>`).join('')}</select>`;}
const stepB=(k,i,q)=>`<span class="stp"><button data-a="y-step" data-k="${k}" data-i="${i}" data-v="-1" aria-label="הפחתה">−</button><span>${q}</span><button data-a="y-step" data-k="${k}" data-i="${i}" data-v="1" aria-label="הוספה">+</button></span>`;
const delB=(k,i)=>`<button class="x" data-a="y-del" data-k="${k}" data-i="${i}" aria-label="הסרה">${I.x}</button>`;
const photoBox=d=>`<div class="arow">${desk()?'':`<button class="btn line grow" data-a="c-open">${I.cam} צילום</button>`}<label class="btn line grow">${I.note} גלריה<input type="file" id="gal" accept="image/*" multiple hidden data-ch="y-photo"></label></div>${thumbs(d,true)}`;
function sigBox(d){return desk()?'':`<div class="list">${chk(d.sigOn,'data-a="y-sigon"','חתימת מפקח')}</div>
    ${d.sigOn?`<div class="dsec"><input class="inp" placeholder="שם המפקח" aria-label="שם המפקח" value="${esc(d.sigName)}" data-in="sigName">
      <canvas class="sigbox" id="sigc" aria-label="חתימה"></canvas><div class="arow"><button class="btn sm grow" data-a="y-sign">אישור חתימה</button><button class="btn quiet sm" data-a="y-sigclr">ניקוי</button></div></div>`:''}`;}
const dropB=d=>d.sentOnce||desk()?'':`<button class="btn red w" data-a="y-drop">מחיקת טיוטה</button>`;
function xForm(d){
  const dr=recs().find(x=>x.id===d.diary);
  if(!desk()&&(d.sig||(d.sentOnce&&dr&&dr.sig)))return`<div class="dsec ro"><b style="font-size:17px">${esc(PN(d))}</b>${xDetail(d)}</div>${thumbs(d,false)}
    ${d.sig?`<div class="signed"><img src="${d.sig.img}" alt=""><div><b>חתום</b><br>${esc(d.sig.name)}</div></div><button class="btn line w" data-a="y-unsign">ביטול חתימה</button>`:'<div class="signed"><b>היומן חתום</b></div>'}`;
  const f=(ic,l,k)=>`<div class="dsec"><div class="h">${ic} ${l}</div><textarea class="inp one" rows="1" aria-label="${l}" data-in="${k}">${esc(d[k])}</textarea></div>`;
  return`${desk()&&d.sig?'<div class="warnl">שמירת שינוי תבטל את חתימת המפקח</div>':''}${projSel(d)}
    ${f(I.tool,'תיאור','work')}${f(I.pinI,'מקום','place')}
    <div class="list">${chk(d.genie,'data-a="x-genie"','סומן בג׳יני')}</div>
    ${photoBox(d)}
    <div class="dsec"><div class="h">${I.list} כמות${d.genie?' <span class="small">לא חובה</span>':''}</div><div class="arow"><input class="inp" style="width:92px" inputmode="decimal" aria-label="כמות" value="${esc(d.q)}" data-in="q"><div class="pills">${UNITS.map(u=>`<button class="pill ${d.unit===u?'on':''}" data-a="x-unit" data-v="${esc(u)}">${esc(u)}</button>`).join('')}</div></div></div>
    <div class="dsec"><div class="arow"><div class="h grow">${I.users} פועלים</div>${stepB('workers','',d.workers)}</div></div>
    ${f(I.truck,'ציוד וחומרים','mat')}${f(I.pen,'הזמין','orderer')}
    <div class="dsec"><div class="h">${I.pen} הערות</div><textarea class="inp" rows="2" data-in="notes" aria-label="הערות">${esc(d.notes)}</textarea></div>${sigBox(d)}${dropB(d)}`;
}
function dForm(d){
  if(d.sig&&!desk())return`<div class="dsec ro"><b style="font-size:17px">${esc(PN(d))}</b>${xOf(d).map(x=>`<div><span class="chip warn">חריג</span> ${esc(x.work)}${qtxt(x)?' – '+qtxt(x):''}</div>`).join('')}${dDetail(d)}</div>
    ${thumbs(d,false)}<div class="signed"><img src="${d.sig.img}" alt=""><div><b>חתום</b><br>${esc(d.sig.name)}</div></div><button class="btn line w" data-a="y-unsign">ביטול חתימה</button>`;
  const sel=(k,i,arr,v)=>`<select class="inp" data-ch="y-item" data-k="${k}" data-i="${i}">${arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
  const ex=desk()?null:findDiary(d.project,d.by,d.date);const xs=ex?xOf(ex):[];
  return`${desk()&&d.sig?'<div class="warnl">שמירת שינוי תבטל את חתימת המפקח</div>':''}${projSel(d)}
    ${desk()?'':`<div class="dsec"><div class="h">${I.pinI} עבודות חריגות</div>${xs.length?`<div class="list">${xs.map(x=>`<div class="row"><div class="grow"><div class="s"><b>${esc(x.work)}</b>${qtxt(x)?' · '+qtxt(x):''}</div></div>${xChips(x)}</div>`).join('')}</div>`:''}<button class="linkb" data-a="x-new" data-id="${d.project}">+ עבודה חריגה</button></div>`}
    <div class="dsec"><div class="h">${I.tool} פעילות</div>${d.acts.map((a,i)=>`<div class="arow"><input class="inp" aria-label="פעילות" value="${esc(a.t)}" data-in="act" data-k="t" data-i="${i}"><input class="inp" style="width:84px;flex-shrink:0" placeholder="כמות" aria-label="כמות" value="${esc(a.q)}" data-in="act" data-k="q" data-i="${i}">${d.acts.length>1?delB('acts',i):''}</div>`).join('')}<button class="linkb" data-a="y-add" data-k="acts">+ פעילות</button></div>
    <div class="dsec"><div class="arow"><div class="h grow">${I.users} פועלים</div>${stepB('workers','',d.workers||0)}</div></div>
    <div class="dsec"><div class="h">${I.pen} הערות</div><textarea class="inp" rows="2" data-in="notes" aria-label="הערות">${esc(d.notes)}</textarea></div>
    <div class="dsec"><div class="h">${I.users} קבלני משנה</div>${d.subs.map((s,i)=>`<div class="arow"><input class="inp" aria-label="קבלן משנה" value="${esc(s.n)}" data-in="sub" data-i="${i}">${stepB('subs',i,s.q)}${delB('subs',i)}</div>`).join('')}<button class="linkb" data-a="y-add" data-k="subs">+ קבלן משנה</button></div>
    <div class="dsec"><div class="h">${I.truck} ציוד מכני</div>${d.eq.map((e,i)=>`<div class="act"><div class="arow">${sel('eq',i,EQUIP,e.n)}${delB('eq',i)}</div><div class="arow">${stepB('eq',i,e.q)}<button class="pill amber ${e.rent?'on':''}" data-a="y-rent" data-i="${i}">מושכר</button></div></div>`).join('')}<button class="linkb" data-a="y-add" data-k="eq">+ כלי</button></div>
    ${photoBox(d)}${sigBox(d)}${dropB(d)}`;
}
const eqTxt=a=>a.map(e=>esc(e.n)+(e.q>1?' × '+e.q:'')+(e.rent?' (מושכר)':'')).join(', ');
function xDetail(x){const L=(l,v)=>v?`<div><b>${l}:</b> ${v}</div>`:'';
  return`<div><b>${esc(x.work)}</b></div>`+L('מקום',esc(x.place))+L('כמות',qtxt(x))+L('סומן בג׳יני',x.genie?'כן':'')+L('פועלים',x.workers||'')+L('ציוד וחומרים',esc(x.mat))+L('הזמין',esc(x.orderer))+L('הערות',esc(x.notes));}
function dDetail(d){return d.acts.filter(a=>a.t).map(a=>`<div>${esc(a.t)}${a.q?' – '+esc(a.q):''}</div>`).join('')+(d.workers?`<div><b>פועלים:</b> ${d.workers}</div>`:'')+(d.notes?`<div><b>הערות:</b> ${esc(d.notes)}</div>`:'')+(d.subs.length?`<div><b>קבלני משנה:</b> ${d.subs.map(s=>esc(s.n)+' × '+s.q).join(', ')}</div>`:'')+(d.eq.length?`<div><b>ציוד:</b> ${eqTxt(d.eq)}</div>`:'');}

/* ===== צילום ברצף: המצלמה נשארת פתוחה עד "סיום", וכל תמונה נשמרת מיד ===== */
let camS=null;
function camClose(){if(camS)camS.getTracks().forEach(t=>t.stop());camS=null;const e=document.getElementById('cam');if(e)e.remove();}
async function camOpen(){
  const d=curD();if(document.getElementById('cam'))return;
  const el=document.createElement('div');el.id='cam';
  el.innerHTML='<video autoplay playsinline muted></video><div class="cth"></div><div class="cbar"><span class="cn">0</span><button class="shut" data-a="c-shot" aria-label="צילום"></button><button class="btn sm" data-a="back">סיום</button></div>';document.body.appendChild(el);
  layer(()=>{camClose();render();});
  try{const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280}},audio:false});if(!el.isConnected){st.getTracks().forEach(t=>t.stop());return;}camS=st;const v=el.querySelector('video');v.srcObject=st;await v.play().catch(()=>{});}
  catch(e){if(!el.isConnected)return;back();toast('המצלמה לא זמינה');const g=document.getElementById('gal');if(g&&curD()===d)g.click();}
}
let shots=Promise.resolve();
function camShot(){const el=document.getElementById('cam'),v=el&&el.querySelector('video'),d=curD();if(!d||!v||!v.videoWidth)return;const p=shrink(v,v.videoWidth,v.videoHeight);v.classList.remove('fl');void v.offsetWidth;v.classList.add('fl');
  shots=shots.then(async()=>{if(!await addPhoto(d,p)){return;}if(!el.isConnected){render();return;}const im=new Image();im.src=p;im.alt='';el.querySelector('.cth').prepend(im);el.querySelector('.cn').textContent=el.querySelectorAll('.cth img').length;});}
function initSig(){
  const c=document.getElementById('sigc'),d=curD();if(!c||!d)return;
  const r=c.getBoundingClientRect();c.width=r.width*2;c.height=r.height*2;const x=c.getContext('2d');
  if(d.sigTmp){const im=new Image();im.onload=()=>{x.setTransform(1,0,0,1,0,0);x.drawImage(im,0,0,c.width,c.height);x.setTransform(2,0,0,2,0,0);};im.src=d.sigTmp;}
  x.setTransform(2,0,0,2,0,0);x.lineWidth=2.4;x.lineCap='round';x.strokeStyle='#1d3c8a';let on=false,moved=false;
  const p=e=>{const b=c.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top];};
  c.onpointerdown=e=>{on=true;moved=false;c.setPointerCapture(e.pointerId);const[a,b]=p(e);x.beginPath();x.moveTo(a,b);};
  c.onpointermove=e=>{if(!on)return;const[a,b]=p(e);x.lineTo(a,b);x.stroke();moved=true;};
  c.onpointerup=c.onpointercancel=()=>{on=false;if(moved){d.sigTmp=c.toDataURL('image/png');ui.ferr='';document.querySelectorAll('.err').forEach(e=>e.remove());saveD();}};
}
async function readPhotos(files,d){for(const f of files){const url=URL.createObjectURL(f);try{const im=new Image();im.src=url;await im.decode();await addPhoto(d,shrink(im,im.naturalWidth,im.naturalHeight));}catch(e){toast('פתיחת התמונה נכשלה');}URL.revokeObjectURL(url);}if(curD()===d)render();}

/* ===== שליחה ===== */
const findDiary=(pid,by,date)=>recs().find(d=>d.k==='d'&&d.project===pid&&d.by===by&&d.date===date&&!d.sig);
const put=r=>{r=clone(r);delete r.pending;r.pname=projName(r.project)||r.pname||'';B[r.id]=r;return r;};
function diaryFor(x){let d=findDiary(x.project,x.by,x.date);if(!d)d={k:'d',id:ST.uid(),no:0,date:x.date,by:x.by,byName:x.byName,at:Date.now(),project:x.project,acts:[],workers:0,notes:'',subs:[],eq:[],photos:[],sig:null};else if(!d.empty)return d;return put(Object.assign({},d,{empty:false}));}
function markEmpty(id){const d=recs().find(x=>x.id===id);if(d&&!recs().some(x=>x.k==='x'&&x.diary===id)&&!d.acts.length&&!d.workers&&!d.notes&&!d.photos.length&&!d.subs.length&&!d.eq.length)put(Object.assign({},d,{empty:true}));}
function xErr(d){return!d.project?'חסר פרויקט':!d.work.trim()?'חסר תיאור':!d.place.trim()?'חסר מקום':(!d.genie||String(d.q).trim())&&!(num(d.q)>0)?'חסרה כמות':num(d.q)>0&&!d.unit?'חסרה יחידת מידה':'';}
function dErr(d){const c=d.acts.some(a=>a.t.trim())||d.notes.trim()||d.workers||d.photos.length||d.subs.length||d.eq.length;const ex=d.sentOnce&&recs().some(x=>x.k==='x'&&x.diary===d.id);
  return!d.project?'חסר פרויקט':d.acts.some(a=>!a.t.trim()&&a.q.trim())?'חסר תיאור פעילות':d.subs.some(s=>!s.n.trim())?'חסר קבלן משנה':!c&&!ex?'חסרה פעילות':'';}
const XK=['project','work','place','unit','q','genie','workers','mat','orderer','notes','photos'],DK=['project','acts','workers','notes','subs','eq','photos'];
const pick=(o,ks)=>{const r={};ks.forEach(k=>r[k]=o[k]);return clone(r);};
const same=(a,b,ks)=>JSON.stringify(pick(a,ks))===JSON.stringify(pick(b,ks));
function storeX(d){
  const old=recs().find(x=>x.id===d.id);const rec=Object.assign({k:'x',id:d.id,date:d.date,by:d.by,byName:d.byName,at:old?old.at:Date.now(),sig:d.sig,kind:old?old.kind:'',pname:d.pname||''},pick(d,XK));
  ['work','place','mat','orderer','notes'].forEach(k=>rec[k]=rec[k].trim());if(!num(rec.q))rec.q='';
  if(old&&old.sig&&(!rec.sig||(desk()&&!same(old,rec,XK))))rec.sig=null;
  const od=old&&recs().find(x=>x.id===old.diary);rec.diary=od&&od.project===rec.project?od.id:diaryFor(rec).id;
  if(od&&od.sig&&!same(old,rec,XK))put(Object.assign({},od,{sig:null}));
  put(rec);if(old&&old.diary!==rec.diary)markEmpty(old.diary);
}
function storeD(d){
  let old=recs().find(x=>x.id===d.id);const rec=Object.assign({k:'d',id:d.id,no:0,noP:'',date:d.date,by:d.by,byName:d.byName,at:old?old.at:Date.now(),sig:d.sig,pname:d.pname||'',empty:false},pick(d,DK));
  rec.acts=rec.acts.filter(a=>a.t.trim());rec.notes=rec.notes.trim();
  if(!old){const ex=findDiary(d.project,d.by,d.date);if(ex){old=ex;rec.id=ex.id;rec.at=ex.at;['acts','subs','eq','photos'].forEach(k=>rec[k]=clone(ex[k]).concat(rec[k]));rec.workers=Math.max(ex.workers||0,rec.workers);rec.notes=[ex.notes,rec.notes].filter(Boolean).join('\n');}}
  if(old&&old.sig&&(!rec.sig||(desk()&&!same(old,rec,DK))))rec.sig=null;
  if(old){rec.no=old.no;rec.noP=old.noP;}   // מספר חדש ניתן בשרת (diary-store.js)
  put(rec);if(old&&old.project!==rec.project)recs().filter(x=>x.k==='x'&&x.diary===rec.id).forEach(x=>put(Object.assign({},x,{project:rec.project})));
}
// מחזיר [נשמר בטלפון, האם הכל כבר בשרת]
function commit(){const l=Object.values(B).sort((a,b)=>(a.k==='x')-(b.k==='x'));B={};const kept=ST.save(l);
  const done=kept.then(()=>Promise.race([ST.flush(),new Promise(ok=>setTimeout(()=>ok(false),8000))]));done.catch(()=>{});return[kept,done];}
let sending=false;
async function send(){
  const d=curD();if(!d||sending)return;const err=d.k==='x'?xErr(d):dErr(d);if(err){ui.ferr=err;render();return;}
  if(d.sigOn&&!d.sig&&!ui.dconf&&!desk()){ui.dconf=true;ui.ferr='חסרה חתימה. לחיצה נוספת לשליחה ללא חתימה';render();return;}
  sending=true;
  try{
    if(d.k==='x')storeX(d);else storeD(d);
    const[kept,done]=commit();
    if(desk()){await kept;const ok=await done;ui.oe=null;ui.ferr='';closeDlg();toast(ok?'נשמר':'ממתין לשליחה');render();return;}
    // הטיוטה נמחקת רק אחרי שהרשומה נשמרה בטלפון
    await kept;drafts=drafts.filter(x=>x.id!==d.id);await saveD();back();
    if(!online())toast('נשמר. ממתין לשליחה');else done.then(ok=>toast(ok?'נשלח':'נשמר. ממתין לשליחה'));
  }catch(e){console.error('send',e);B={};ui.ferr='השמירה בטלפון נכשלה';render();}
  finally{sending=false;}
}

/* ===== מסך המשרד ===== */
const byDate=dir=>(x,y)=>(dir==='asc'?1:-1)*(x.date.localeCompare(y.date)||(x.no&&y.no?x.no-y.no:x.at-y.at));
const diaryRows=()=>allD().filter(d=>!ui.df.proj||d.project===ui.df.proj).sort(byDate(ui.df.dir));
const excRows=()=>allX().filter(x=>!ui.df.proj||x.project===ui.df.proj).sort(byDate(ui.df.dir));
const cbox=on=>`<span class="check ${on?'on':''}" style="display:inline-flex;width:auto;padding:0;border:0;background:none"><span class="box">${on?I.check:''}</span></span>`;
function projF(){const m=new Map(ST.projects.filter(p=>!p.closed).map(p=>[p.id,p.name]));recs().forEach(r=>{if(!m.has(r.project))m.set(r.project,PN(r));});
  return`<select data-ch="q-proj" aria-label="פרויקט"><option value="">כל הפרויקטים</option>${[...m].map(([id,n])=>`<option value="${esc(id)}" ${id===ui.df.proj?'selected':''}>${esc(n)}</option>`).join('')}</select>`;}
const thDate=()=>`<th><button class="srt" data-a="q-dir" aria-label="מיון לפי תאריך">תאריך ${ui.df.dir==='asc'?'↑':'↓'}</button></th>`;
const PAGES={
  diaries(){
    const f=ui.df,rs=diaryRows(),ids=rs.map(d=>d.id);f.sel=f.sel.filter(x=>ids.includes(x));const all=ids.length&&f.sel.length===ids.length;
    return`<h1>יומני עבודה</h1><div class="fbar">${projF()}<span class="grow"></span>
        <button class="btn sm" data-a="q-print" ${f.sel.length?'':'disabled style="opacity:.45"'}>${I.print} הדפסה${f.sel.length?' ('+f.sel.length+')':''}</button></div>
      <div class="panel"><table class="t"><thead><tr><th><button data-a="q-all" aria-label="סימון הכל">${cbox(all)}</button></th>${thDate()}<th>פרויקט</th><th>מס׳</th><th>עבודות</th><th>מנהל עבודה</th><th>מצב</th></tr></thead><tbody>
      ${rs.map(d=>{const xs=xOf(d),sg=xs.filter(x=>x.sig).length,ml=xs.filter(x=>!qtyOf(x)).length;return`<tr class="click" data-a="q-open" data-id="${d.id}"><td><button data-a="q-sel" data-id="${d.id}" aria-label="סימון">${cbox(f.sel.includes(d.id))}</button></td><td style="white-space:nowrap">${dayL(d.date)} ${fdS(d.date)}</td><td><b>${esc(PN(d))}</b></td><td>${d.no||''}</td>
        <td class="wrap">${xs.map(x=>`<div><span class="chip warn">חריג</span> ${esc(x.work)}${qtxt(x)?' · '+qtxt(x):''}</div>`).join('')}${esc(actsTxt(d))}</td><td>${esc(d.byName)}</td><td>${ml?'<span class="chip bad">חסרה כמות</span> ':''}${d.sig?'<span class="chip ok">יומן חתום</span>':xs.length?`<span class="chip ${sg===xs.length?'ok':'mute'}">${sg}/${xs.length} חתומים</span>`:''}</td></tr>`;}).join('')||'<tr><td colspan="7" class="empty">אין יומנים</td></tr>'}</tbody></table></div>`;
  },
  exc(){
    const rs=excRows();
    return`<h1>עבודות חריגות</h1><div class="fbar">${projF()}<span class="grow"></span>${rs.length?`<button class="btn sm" data-a="v-print">${I.print} הדפסה</button>`:''}</div>
      <div class="panel"><table class="t"><thead><tr>${thDate()}<th>פרויקט</th><th>תיאור</th><th>כמות</th><th>ציוד וחומרים</th><th>הזמין</th><th>מצב</th></tr></thead><tbody>
      ${rs.map(x=>`<tr class="click" data-a="e-open" data-k="x" data-id="${x.id}"><td style="white-space:nowrap">${dayL(x.date)} ${fdS(x.date)}</td><td><b>${esc(PN(x))}</b></td><td class="wrap">${esc(x.work)}<div class="s2">${esc(x.place)}</div></td><td>${qtxt(x)||'–'}</td><td class="wrap">${esc(x.mat)}</td><td>${esc(x.orderer)}</td><td>${xChips(x)}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">אין חריגים</td></tr>'}</tbody></table></div>`;
  }
};
function deskHtml(){
  const v=ui.view&&allD().find(x=>x.id===ui.view);
  const nav=[['diaries','יומנים',I.note],['exc','חריגים',I.list]].map(([k,l,ic])=>`<button class="${ui.page===k?'on':''}" data-a="o-go" data-v="${k}">${ic}${l}</button>`).join('');
  return`<div class="desk"><div class="side"><div class="brand">${I.leaf} אומנויות בירוק</div>
    <div class="sys"><button data-a="sys" data-v="inv">מלאי</button><button data-a="sys" data-v="fleet">צי</button>${ui.deliveries?'<button data-a="sys" data-v="deliveries">מסירות</button>':''}<button class="on">יומן עבודה</button></div>
    <div class="nav top">${nav}</div><div class="who">${esc(ST.me.name)}</div></div><div class="main">${v?`<button class="btn quiet sm" data-a="back">${I.back} חזרה</button>${diaryView(v)}`:ST.loaded?PAGES[ui.page]():ST.state==='denied'?'אין הרשאה':'טוען…'}</div></div>`;
}

/* ===== הטופס המודפס, לפי היומן הקיים של החברה ===== */
function diaryHtml(d){
  const xs=xOf(d),wr=[...(d.workers?[{q:d.workers,t:''}]:[]),...xs.map((x,i)=>({q:x.workers,t:'שורה '+(i+1)})).filter(z=>z.q)],n=(k,fn)=>Array.from({length:k},(_,i)=>fn(i)).join('');
  let pn=0;const ph=[];
  const xr=xs.map((x,i)=>{const a=pn+1;pn+=x.photos.length;if(x.photos.length)ph.push({t:`שורה ${i+1}: ${esc(x.work)}`,a,p:x.photos});
    const bits=[['מקום',esc(x.place)],['כמות',qtxt(x)],['סומן בג׳יני',x.genie?'כן':''],['פועלים',x.workers||''],['ציוד וחומרים',esc(x.mat)],['הזמין',esc(x.orderer)],['הערות',esc(x.notes)],['תמונות',x.photos.length?(x.photos.length>1?a+'–'+pn:a):'']].filter(b=>b[1]!=='');
    return`<tr><td>${i+1}</td><td><span class="bx">חריג</span> <b>${esc(x.work)}</b><div class="bits">${bits.map(b=>`<span><b>${b[0]}:</b> ${b[1]}</span>`).join(' ')}</div></td><td class="sg">${x.sig?`<img src="${x.sig.img}" alt=""><div>${esc(x.sig.name)}</div>`:''}</td></tr>`;}).join('');
  if(d.photos.length)ph.push({t:'כללי',a:pn+1,p:d.photos});
  const ar=d.acts.map((a,i)=>`<tr><td>${xs.length+i+1}</td><td>${esc(a.t)}${a.q?' – '+esc(a.q):''}</td><td></td></tr>`).join('')+(d.notes?`<tr><td></td><td><b>הערות:</b> <span style="white-space:pre-wrap">${esc(d.notes)}</span></td><td></td></tr>`:'');
  const used=xs.length*2+d.acts.length+(d.notes?1:0),q={};
  [d.eq].forEach(l=>l.forEach(e=>{const z=q[e.n]=q[e.n]||{q:0,r:false};z.q=Math.max(z.q,e.q);z.r=z.r||e.rent;}));
  const cols=[...EQUIP,...Object.keys(q).filter(k=>!EQUIP.includes(k))];while(cols.length<7)cols.push('');
  const head=`<div class="ln"><span class="f" style="flex:3"><b>תיאור הפעילות בפרויקט \\ מקטע \\ מגרש:</b><u>${esc(PN(d))}</u></span><span class="f"><b>יומן עבודה מספר:</b><u>${d.no||''}</u></span></div>`;
  return`<div class="dpage"><img class="lg" src="../icons/logo-form.png" alt="אומנויות בירוק"><h1>יומן עבודה - יומי</h1>${head}
    <div class="ln"><span class="f"><b>תאריך:</b><u>${fdL(d.date)}</u></span><span class="f"><b>יום בשבוע:</b><u>${DOWL[dow(d.date)]}׳</u></span><span class="f"><b>מזג אוויר:</b><u></u></span></div>
    <table class="main-t"><thead><tr><th style="width:5%">מס'</th><th>פעילות \\ משימה</th><th style="width:29%">הערות וחתימת המפקח</th></tr></thead><tbody>${xr}${ar}${n(Math.max(0,12-used),i=>`<tr class="bl"><td></td><td></td><td></td></tr>`)}</tbody></table>
    <div class="two"><div><h2>פועלים ב'יומית' (רג'י)</h2><table><tr><th style="width:10%">מס'</th><th>מקצוע</th><th style="width:16%">כמות</th><th>הערות</th></tr>${n(Math.max(wr.length,2),i=>{const z=wr[i];return`<tr><td>${i+1}</td><td>${z?'פועל':''}</td><td>${z?z.q:''}</td><td>${z?z.t:''}</td></tr>`;})}</table></div>
      <div><h2>פועלים לקבלני משנה</h2><table><tr><th style="width:10%">מס'</th><th>קבלן משנה</th><th style="width:16%">כמות</th><th>הערות</th></tr>${n(Math.max(d.subs.length,2),i=>{const s=d.subs[i];return`<tr><td>${i+1}</td><td>${s?esc(s.n):''}</td><td>${s?s.q:''}</td><td></td></tr>`;})}</table></div></div>
    <h2>ציוד מכאני הנדסי</h2><table class="eqt"><tr><th>סוג</th>${cols.map(k=>`<td>${esc(k)}</td>`).join('')}</tr><tr><th>כמות</th>${cols.map(k=>`<td>${q[k]?q[k].q:''}</td>`).join('')}</tr><tr><th>הערות</th>${cols.map(k=>`<td>${q[k]&&q[k].r?'מושכר':''}</td>`).join('')}</tr></table>
    <h2>אישור ליומן עבודה יומי (חתימות)</h2><div class="ln sgl"><span class="f"><b>מנהל העבודה:</b><u>${esc(d.byName)}</u></span><span class="f"><b>חתימה:</b><u></u></span><span class="f"><b>המפקח:</b><u>${d.sig?esc(d.sig.name):''}</u></span><span class="f"><b>חתימה:</b><u>${d.sig?`<img src="${d.sig.img}" alt="">`:''}</u></span></div></div>`+
    (ph.length?`<div class="dpage phs"><h1>תמונות</h1><div class="ln"><span class="f" style="flex:2"><b>פרויקט:</b><u>${esc(PN(d))}</u></span><span class="f"><b>תאריך:</b><u>${fdL(d.date)}</u></span><span class="f"><b>יומן עבודה מספר:</b><u>${d.no||''}</u></span></div>${ph.map(g=>`<h2>${g.t}</h2><div class="pg">${g.p.map((p,i)=>`<figure>${pic(p)}<figcaption>תמונה ${g.a+i}</figcaption></figure>`).join('')}</div>`).join('')}</div>`:'');
}
/* הדפסה: השוליים בנויים בתוך הדף, בכל עמוד, והטופס נמתח לגובה A4. לא תלוי בהגדרת השוליים בדפדפן */
const PAGE_H=287,EDGE=10;
async function printHtml(html){
  const el=document.getElementById('print');el.innerHTML=html;
  el.querySelectorAll('.dpage').forEach(p=>{const t=document.createElement('table');t.className='pw';t.innerHTML='<thead><tr><td></td></tr></thead><tbody><tr><td></td></tr></tbody><tfoot><tr><td></td></tr></tfoot>';t.tBodies[0].rows[0].cells[0].append(...p.childNodes);p.append(t);});
  await Promise.all([document.fonts.ready,...[...el.querySelectorAll('img')].map(i=>i.decode().catch(()=>{}))]);
  el.classList.add('fit');const mm=el.getBoundingClientRect().width/210,max=(PAGE_H-2*EDGE)*mm;
  el.querySelectorAll('.dpage').forEach(p=>{const c=p.querySelector('.pw').tBodies[0].rows[0].cells[0],free=()=>max-c.getBoundingClientRect().height;
    if(p.classList.contains('phs')){const g=[...p.querySelectorAll('.pg')],n=p.querySelectorAll('figure').length,one=n<3;if(one)g.forEach(x=>x.style.gridTemplateColumns='1fr');
      const rows=g.reduce((a,x)=>a+Math.ceil(x.children.length/(one?1:2)),0),im=[...p.querySelectorAll('figure img')];im.forEach(x=>x.style.maxHeight='0');const h=Math.max(65*mm,Math.min(120*mm,free()/rows-2));im.forEach(x=>x.style.maxHeight=h+'px');return;}
    let bl=[...p.querySelectorAll('.bl')];while(bl.length&&free()<0)bl.pop().remove();
    if(bl.length){const add=free()/bl.length;if(add>0){const h=bl.map(r=>r.getBoundingClientRect().height+add-.5);bl.forEach((r,i)=>[...r.cells].forEach(x=>x.style.height=h[i]+'px'));}}});
  el.classList.remove('fit');window.print();
}
async function printDiaries(list){
  const bad=await ST.loadPhotos(list.flatMap(d=>[...d.photos,...xOf(d).flatMap(x=>x.photos)]));
  if(bad){toast('טעינת התמונות נכשלה');return;}
  return printHtml(list.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.no-b.no).map(diaryHtml).join(''));
}
// רשימת החריגים להדפסה, לפי הסינון במסך
function printSum(){const f=ui.df,rows=excRows().sort(byDate('asc')),[a,b]=[rows[0].date,rows[rows.length-1].date];
  printHtml(`<div class="dpage"><img class="lg" src="../icons/logo-form.png" alt="אומנויות בירוק"><h1>עבודות חריגות</h1><div class="ln"><span class="f" style="flex:2"><b>פרויקט:</b><u>${f.proj?esc(projName(f.proj)):'כל הפרויקטים'}</u></span><span class="f"><b>תקופה:</b><u>${fdL(a)} – ${fdL(b)}</u></span></div>
    <table><thead><tr><th>תאריך</th>${f.proj?'':'<th>פרויקט</th>'}<th>יומן</th><th>תיאור</th><th>מקום</th><th>כמות</th><th>פועלים</th><th>ציוד וחומרים</th><th>הזמין</th><th>חתימת מפקח</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${fdL(x.date)}</td>${f.proj?'':`<td>${esc(PN(x))}</td>`}<td>${(recs().find(d=>d.id===x.diary)||{}).no||''}</td><td>${esc(x.work)}</td><td>${esc(x.place)}</td><td>${qtxt(x)}</td><td>${x.workers||''}</td><td class="sm">${esc(x.mat)}</td><td>${esc(x.orderer)}</td><td>${x.sig?esc(x.sig.name):''}</td></tr>`).join('')}</tbody></table></div>`);}

/* ===== חלונות ===== */
function toast(t){document.querySelectorAll('.toast').forEach(e=>e.remove());const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.textContent=t;document.body.appendChild(el);setTimeout(()=>el.remove(),3200);}
const D=()=>document.getElementById('dlg');
function dlg(h,wide){D().innerHTML=`<div class="dlgwrap" data-a="d-bg"><div class="dlg ${wide?'wide':''}">${h}</div></div>`;fillPh(D());}
function closeDlg(){D().innerHTML='';}
// יומן אחד כמסך בתוכנה. הטופס המודפס נוצר רק בכפתור "הדפסה"
function viewDiary(id){if(!allD().some(x=>x.id===id))return;ui.view=id;layer(()=>{ui.view='';render(true);});render(true);}
const bigs=d=>d.photos.length?`<div class="bigs">${d.photos.map(p=>`<button data-a="pic" data-id="${p}" aria-label="תמונה">${pic(p)}</button>`).join('')}</div>`:'';
const sigView=o=>o.sig?`<div class="signed"><img src="${o.sig.img}" alt=""><div><b>חתום</b><br>${esc(o.sig.name)}</div></div>`:'';
const phOf=d=>[...xOf(d).flatMap(x=>x.photos),...d.photos];   // אותו סדר כמו במספור בטופס המודפס
function diaryView(d){
  const xs=xOf(d),det=dDetail(d),ed=(id,t)=>desk()?`<button class="btn line sm" data-a="e-open" data-id="${id}">${I.pen} ${t}</button>`:'',rm=(id,t)=>`<button class="btn red sm" data-a="rm" data-id="${id}">${t}</button>`;
  return`<div class="dv"><div class="dvh"><h2>${esc(PN(d))}</h2>${d.pending||xs.some(x=>x.pending)?pend:''}<span class="grow"></span><button class="btn sm" data-a="q-print1" data-id="${d.id}">${I.print} הדפסה</button>${desk()&&phOf(d).length?`<button class="btn line sm" data-a="dl" data-id="${d.id}">${I.dl} הורדת תמונות</button>`:''}${ed(d.id,'עריכת יומן')}${rm(d.id,'מחיקת יומן')}</div>
    <div class="dsec dvi"><div><b>תאריך:</b> ${dayL(d.date)} ${fdL(d.date)}</div><div><b>מנהל עבודה:</b> ${esc(d.byName)}</div>${d.no?`<div><b>יומן מס׳</b> ${d.no}</div>`:''}</div>
    ${xs.map(x=>`<div class="dsec ro"><div class="arow"><span class="chip warn">חריג</span><span class="grow"></span>${xChips(x)}${ed(x.id,'עריכת חריג')}${rm(x.id,'מחיקת חריג')}</div>${xDetail(x)}${bigs(x)}${sigView(x)}</div>`).join('')}
    ${det||d.photos.length||d.sig?`<div class="dsec ro"><div class="h">${I.tool} פעילות</div>${det}${bigs(d)}${sigView(d)}</div>`:''}</div>`;
}
// מחיקה: הרשומה מסומנת כמחוקה ונשמרת בשרת, עם העותק הקודם. מחיקת יומן כוללת את החריגים שלו
async function remove(id){
  const r=recs().find(x=>x.id===id);if(!r||(!desk()&&r.by!==ST.me.id))return;
  if(!confirm(r.k==='x'?'למחוק את החריג?':'למחוק את היומן?'))return;
  if(r.k==='x'){put(Object.assign({},r,{del:true}));markEmpty(r.diary);}
  else[r,...xOf(r)].forEach(x=>put(Object.assign({},x,{del:true})));
  try{const[kept,done]=commit();await kept;if(ui.view&&!allD().some(x=>x.id===ui.view))back();else render();toast(await done?'נמחק':'נמחק. ממתין לשליחה');}
  catch(e){console.error('delete',e);B={};toast('המחיקה נכשלה');render();}
}
/* הורדת תמונות: אחת כקובץ תמונה, כמה כקובץ ZIP */
const crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;};
function zip(files){
  const parts=[],cent=[],enc=new TextEncoder();let off=0,cs=0;
  for(const f of files){
    const nm=enc.encode(f.name),c=crc(f.data),sz=f.data.length,h=new DataView(new ArrayBuffer(30)),d=new DataView(new ArrayBuffer(46));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,c,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x0800,true);d.setUint16(14,0x21,true);d.setUint32(16,c,true);d.setUint32(20,sz,true);d.setUint32(24,sz,true);d.setUint16(28,nm.length,true);d.setUint32(42,off,true);
    parts.push(h.buffer,nm,f.data);cent.push(d.buffer,nm);off+=30+nm.length+sz;cs+=46+nm.length;
  }
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cent,e.buffer],{type:'application/zip'});
}
async function savePhotos(d,ids){
  if(await ST.loadPhotos(ids)){toast('טעינת התמונות נכשלה');return;}
  const all=phOf(d),base=(PN(d)+' '+fdL(d.date)+(d.no?' יומן '+d.no:'')).replace(/[\\/:*?"<>|\n\r\t]/g,' ').slice(0,100);
  const files=ids.map(id=>({name:base+' תמונה '+(all.indexOf(id)+1)+'.jpg',data:Uint8Array.from(atob(ST.photo(id).split(',')[1]),c=>c.charCodeAt(0))}));
  const one=files.length===1,a=document.createElement('a');a.href=URL.createObjectURL(one?new Blob([files[0].data],{type:'image/jpeg'}):zip(files));a.download=one?files[0].name:base+' תמונות.zip';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function editDlg(){const d=ui.oe;if(!d)return;const old=document.querySelector('.dlg.ed'),top=old?old.scrollTop:0;
  dlg(`<h3>${d.k==='x'?'עריכת חריג':'עריכת יומן'} <span class="small">${esc(d.byName)} · ${fdS(d.date)}</span></h3>${d.k==='x'?xForm(d):dForm(d)}${ui.ferr?`<div class="err">${esc(ui.ferr)}</div>`:''}<div class="drow stick"><button class="btn sm" data-a="y-send">שמירה</button><button class="btn quiet sm" data-a="e-close">ביטול</button></div>`,true);
  const el=document.querySelector('.dlg');el.classList.add('ed');el.closest('.dlgwrap').dataset.a='';el.scrollTop=top;}

/* ===== ניווט: כפתור "חזרה" שבמסך וכפתור החזרה של הטלפון עושים אותו דבר ===== */
const L=[];
function layer(close){L.push(close);history.pushState({n:L.length},'');}
function back(){if(L.length)history.back();}
window.addEventListener('popstate',()=>{const f=L.pop();if(f)f();});
function openForm(id){const inForm=!!ui.form;ui.form=id;ui.ferr='';ui.dconf=false;if(!inForm)layer(leaveForm);render(true);}
// יציאה מטופס: טיוטה שלא השתנה בה כלום לא נשמרת
function tidy(d){const o=recs().find(x=>x.id===d.id),e=o||(d.k==='x'?newX(d.project):Object.assign(newDiary(),{project:d.project})),ks=d.k==='x'?XK:DK;
  const clean=x=>{const c=clone(x);if(c.acts)c.acts=c.acts.filter(a=>a.t||a.q);return c;};
  if(same(clean(d),clean(e),ks)&&JSON.stringify(d.sig||null)===JSON.stringify(e.sig||null)&&!(d.sigOn&&!d.sig)){drafts=drafts.filter(x=>x!==d);saveD();}}
function leaveForm(){const d=curD();if(d)tidy(d);ui.form='';ui.ferr='';render(true);}
const start=d=>{const c=curD();if(c)tidy(c);drafts.unshift(d);saveD();openForm(d.id);};
const go=(url)=>{location.href=url;};

const ACT={
  back(){back();},
  tab(el){const v=el.dataset.v,t=encodeURIComponent(token);if(v==='deliveries')return go('deliveries.html?f=1&k='+t);try{localStorage.setItem(PRE+'tab:'+token,JSON.stringify(v));}catch(e){/* */}go('index.html?t='+t);},
  sys(el){const v=el.dataset.v;if(v==='deliveries')return go('deliveries.html');try{localStorage.setItem(PRE+'admin:sys',v);}catch(e){/* */}go('admin.html'+(v==='fleet'?'?go=fleet':''));},
  home(){go(token?'index.html?t='+encodeURIComponent(token):'admin.html');},
  login(){ST.login().catch(e=>{console.error('login',e);toast('הכניסה נכשלה');});},
  retry(){location.reload();},
  'y-new'(){start(newDiary());},
  'x-new'(el){const last=recs().filter(x=>x.by===ST.me.id&&x.date===TODAY).sort((a,b)=>a.at-b.at).pop();start(newX(el.dataset.id||(last&&last.project)));},
  open(el){openForm(el.dataset.id);},
  'y-add'(el){const d=curD(),k=el.dataset.k;d[k].push(k==='acts'?{t:'',q:''}:k==='subs'?{n:'',q:1}:{n:EQUIP[0],q:1,rent:false});render();},
  'y-del'(el){const d=curD(),k=el.dataset.k,r=d[k].splice(+el.dataset.i,1);if(k==='photos'&&!desk())dropLocal(r);render();},
  'y-rent'(el){const a=curD().eq[+el.dataset.i];a.rent=!a.rent;render();},
  'y-step'(el){const d=curD(),v=+el.dataset.v;if(el.dataset.k==='workers')d.workers=Math.max(0,(d.workers||0)+v);else{const a=d[el.dataset.k][+el.dataset.i];a.q=Math.max(1,a.q+v);}render();},
  'x-unit'(el){const d=curD();d.unit=d.unit===el.dataset.v?'':el.dataset.v;ui.ferr='';render();},
  'x-genie'(){const d=curD();d.genie=!d.genie;ui.ferr='';render();},
  'c-open'(){camOpen();},
  'c-shot'(){camShot();},
  'y-sigon'(){const d=curD();d.sigOn=!d.sigOn;ui.ferr='';ui.dconf=false;render();},
  'y-sigclr'(){curD().sigTmp='';render();},
  'y-sign'(){const d=curD();ui.ferr=(d.k==='x'?xErr(d):dErr(d))||(!d.sigName.trim()?'חסר שם המפקח':!d.sigTmp?'חסרה חתימה':'');
    if(!ui.ferr){d.sig={name:d.sigName.trim(),img:d.sigTmp};ui.dconf=false;}render();},
  'y-unsign'(){const d=curD();d.sig=null;d.sigTmp='';render();},
  'y-drop'(){if(!confirm('למחוק את הטיוטה?'))return;const d=curD();drafts=drafts.filter(x=>x!==d);saveD();dropLocal(d.photos);back();},
  'y-send'(){send();},
  'o-go'(el){ui.view='';L.length=0;ui.page=el.dataset.v;render(true);},
  pic(el){const s=ST.photo(el.dataset.id);if(!s)return;ui.pic=el.dataset.id;dlg(`<div class="drow"><button class="btn quiet sm" data-a="d-close">${I.back} חזרה</button>${desk()?`<button class="btn sm" data-a="dl1">${I.dl} הורדה</button>`:''}</div><img class="full" src="${s}" alt="">`,true);if(!desk())layer(closeDlg);},
  'e-open'(el){const o=recs().find(x=>x.id===el.dataset.id);if(!o)return;ui.oe=toDraft(o);ui.ferr='';render();},
  'e-close'(){ui.oe=null;ui.ferr='';closeDlg();render();},
  'q-dir'(){const f=ui.df;f.dir=f.dir==='asc'?'desc':'asc';render();},
  'q-sel'(el){tog(ui.df.sel,el.dataset.id);render();},
  'q-all'(){const f=ui.df,ids=diaryRows().map(d=>d.id);f.sel=f.sel.length===ids.length?[]:ids;render();},
  'q-open'(el){viewDiary(el.dataset.id);},
  'q-print'(){const s=ui.df.sel;if(s.length)printDiaries(allD().filter(d=>s.includes(d.id)));},
  dl(el){const d=allD().find(x=>x.id===el.dataset.id);if(d)savePhotos(d,phOf(d));},
  dl1(){const d=allD().find(x=>x.id===ui.view);if(d)savePhotos(d,[ui.pic]);},
  rm(el){remove(el.dataset.id);},
  'q-print1'(el){printDiaries(allD().filter(d=>d.id===el.dataset.id));},
  'v-print'(){printSum();},
  'd-close'(){if(desk()){closeDlg();render();}else back();},
  'd-bg'(el,ev){if(ev.target===el)ACT['d-close']();}
};
const CH={
  'y-proj'(el){curD().project=el.value;ui.ferr='';render();},
  'y-item'(el){curD()[el.dataset.k][+el.dataset.i].n=el.value;},
  'y-photo'(el){readPhotos([...el.files],curD());},
  'q-proj'(el){ui.df.proj=el.value;render();}
};
const keep=()=>{if(!desk()&&ST.me)saveD();};
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const f=ACT[el.dataset.a];if(!f)return;f(el,ev);if(curD())keep();});
document.addEventListener('change',ev=>{const f=CH[ev.target.dataset.ch];if(!f)return;f(ev.target);if(curD())keep();});
// הקלדה נשמרת תוך כדי, בלי לצייר מחדש
document.addEventListener('input',ev=>{const el=ev.target,k=el.dataset.in,d=k&&curD();if(!d)return;if(k==='act')d.acts[+el.dataset.i][el.dataset.k]=el.value;else if(k==='sub')d.subs[+el.dataset.i].n=el.value;else d[k]=el.value;keep();});

function render(top){
  TODAY=iso(new Date());
  const app=document.getElementById('app');
  if(ui.gate){app.innerHTML=`<div class="gate"><div>${esc(ui.gate)}</div>${ui.gate==='טוען…'?'':`${ui.gate==='כניסה למשרד'?'<button class="btn" data-a="login">כניסה</button>':ui.gate==='אין חיבור'?'<button class="btn" data-a="retry">ניסיון נוסף</button>':''}<button class="btn quiet" data-a="home">חזרה</button>`}</div>`;return;}
  const sel=desk()?'.main':'.pbody',old=document.querySelector(sel),y=old&&!top?old.scrollTop:0;
  app.innerHTML=desk()?deskHtml():fieldHtml();
  const now=document.querySelector(sel);if(now)now.scrollTop=y;
  if(desk()&&ui.oe)editDlg();
  initSig();fillPh(app);
}
// שינוי שמגיע מהרשת לא נוגע בטופס פתוח
ST.onChange=()=>{
  if(ui.gate)return;
  const s=document.querySelector('.pbar [data-a="y-send"]'),a=document.activeElement;
  if(s&&curD()&&!desk()){s.textContent=sendTxt(curD());return;}
  if(ui.oe||(a&&a.matches('select,input,textarea')))return;
  render();
};
(async()=>{
  render();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  let r;try{r=await ST.start();}catch(e){console.error('diary',e);r='offline';}
  if(r!=='ok'){ui.gate={login:'כניסה למשרד',denied:'אין הרשאה',offline:'אין חיבור'}[r];render();return;}
  if(!desk())drafts=await ST.drafts().catch(()=>[]);
  ui.gate='';render();
  if(desk()){const E=window.ENGINE.st;try{const s=await E.fb.getDoc(E.fb.doc(E.db,'deliveries','_settings'));if(s.exists()&&s.data().owner===ST.me.id){ui.deliveries=true;ST.onChange();}}catch(e){/* */}}
})();
})();
