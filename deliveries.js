// מסירות: מסך אישי, פרויקט ומתחתיו חשבונות. הנתונים: deliveries-store.js
(()=>{
"use strict";
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>iso(new Date());
const plus=(s,n)=>{const d=new Date(s+"T12:00");d.setDate(d.getDate()+n);return iso(d)};
const diff=s=>Math.round((new Date(s+"T12:00")-new Date(today()+"T12:00"))/864e5);
const fmt=s=>s?s.slice(8)+"."+s.slice(5,7)+"."+s.slice(2,4):"";
const plural=(n,one,many)=>n===1?one:n+" "+many;

let saved="ok",db={projects:[],items:[],snooze:{}},files={},cur=null,curP=null,tab="r",curR=null;
/* השמירה עצמה ב-deliveries-store.js */
const S=window.DeliveriesStore;
const store=()=>{S.save(db,files);status()};
S.onState=s=>{saved=s;status()};
S.onData=(d,f)=>{
 db=d;files=f;
 if(cur&&!D())cur=null;if(!P())first();
 /* שינוי ממחשב אחר לא מוחק שדה שבאמצע הקלדה */
 const a=document.activeElement;if(a&&a.dataset&&a.dataset.k&&a.type!=="checkbox"&&a.value!==String(own()?.[a.dataset.k]??"")){a.addEventListener("blur",()=>setTimeout(draw),{once:true});status();return}
 const id=a&&a.id;draw();if(id){const n=document.getElementById(id);n&&n!==document.activeElement&&n.focus()}
};
const blank=pid=>({id:uid(),pid,no:"",desc:"",date:"",sum:"",due:"",paid:false,del:"",type:"part",appr:"",rel:"",days:"",basis:"",pre:"",who:"",ini:"",iniDone:"",fin:"",finDone:"",remIni:14,remFin:30,note:"",files:[],rej:[]});
const D=()=>db.items.find(x=>x.id===cur),P=()=>db.projects.find(x=>x.id===curP),own=()=>D()||P();
const projOf=d=>db.projects.find(p=>p.id===d.pid),num=d=>d.no!==""&&isFinite(d.no)?+d.no:-1;
/* מהישן לחדש: לפי מספר, ואז לפי תאריך הגשה */
const parts=p=>db.items.filter(d=>d.pid===p.id).map((d,i)=>({d,i})).sort((x,y)=>num(x.d)-num(y.d)||((x.d.date||"9")<(y.d.date||"9")?-1:(x.d.date||"9")>(y.d.date||"9")?1:x.i-y.i)).map(x=>x.d);
const title=d=>"חשבון "+(d.no||"ללא מספר")+(d.desc?", "+d.desc:""),label=d=>(projOf(d).name||"ללא שם")+" / "+title(d);
function first(){const p=db.projects[0];curP=p?.id||null;cur=p&&parts(p).at(-1)?.id||null;tab=cur?"d":"p";curR=null}
const money=n=>Math.round(n).toLocaleString("en-US");
/* חשבונות מצטברים: התוספת היא ההפרש מהחשבון שלפניו */
function bills(p){let prev=0;return parts(p).map(d=>{const has=d.sum!=="",add=has?+d.sum-prev:null;if(has)prev=+d.sum;return{d,add}})}
const openR=d=>d.rej.filter(r=>!r.done);
/* הגדרות: ערך בחשבון גובר על הפרויקט. ריק = לא הוגדר, ואז לא מחשבים ולא מנחשים */
const DEL={all:"בכל חשבון",final:"בחשבון סופי",none:"ללא מסירה"},YN={yes:"כן",no:"לא"},REL={sub:"הגשת חשבון",appr:"אישור חשבון",ini:"מסירה ראשונית",fin:"מסירה סופית"},BAS={day:"מיום השחרור",month:"מסוף החודש"},UN="לא הוגדר";
const eff=(d,k)=>d[k]!==""?d[k]:projOf(d)[k];
function has(d){
 if(d.del)return d.del==="yes";
 const v=projOf(d).del;if(v)return v==="all"||v==="final"&&d.type==="final";
 return!!(d.pre||d.ini||d.iniDone||d.fin||d.finDone||d.rej.length);
}
function calc(d){
 const n=eff(d,"days"),b=eff(d,"basis"),r={sub:d.date,appr:d.appr,ini:has(d)&&d.iniDone,fin:has(d)&&d.finDone}[eff(d,"rel")];
 if(!r||n===""||!b)return"";
 if(b==="day")return plus(r,+n);
 const x=new Date(r+"T12:00");return plus(iso(new Date(x.getFullYear(),x.getMonth()+1,0,12)),+n);
}
const due=d=>d.due||calc(d);
const pend=d=>has(d)&&!d.finDone;
const stage=d=>pend(d)?(d.iniDone?"לקראת סופית":"לקראת ראשונית"):d.paid?"הושלם":!has(d)&&!d.date?"בהכנה":"לתשלום";
const next=d=>pend(d)?(d.iniDone?d.fin:d.ini):d.paid?"":due(d);

function reminders(all){
 const out=[],t=today(),add=(d,k,when,text,tb,r)=>out.push({key:d.id+"|"+k+"|"+when,d,when,text,tab:tb,r});
 for(const d of db.items){
  if(pend(d)&&!d.iniDone){
   if(!d.ini)add(d,"noIni","","חסר יעד ראשונית","d");
   else if(plus(d.ini,-(+d.remIni||0))<=t)add(d,"ini",d.ini,"מסירה ראשונית","d");
  }
  if(pend(d)&&d.iniDone){
   if(!d.fin)add(d,"noFin","","חסר יעד סופית","d");
   else if(plus(d.fin,-(+d.remFin||0))<=t)add(d,"fin",d.fin,"מסירה סופית"+(openR(d).length?", "+plural(openR(d).length,"ריג'קט אחד פתוח","ריג'קטים פתוחים"):""),"d");
  }
  for(const r of openR(d))if(r.due&&r.due<=t)add(d,"r"+r.id,r.due,"ריג'קט: "+r.text,"r",r.id);
  if(!d.paid&&due(d)&&due(d)<=t)add(d,"b",due(d),"תשלום","d");
 }
 return out.filter(x=>all||!(db.snooze[x.key]>t)).sort((a,b)=>(a.when||"9")<(b.when||"9")?-1:1);
}
const whenTxt=w=>{if(!w)return"<td><td>ללא יעד";const n=diff(w);return`<td class="n">${fmt(w)}<td class="n">${n<0?"איחור "+plural(-n,"יום","ימים"):n?"בעוד "+plural(n,"יום","ימים"):"היום"}`};

function status(){
 const n=db.items.reduce((a,d)=>a+openR(d).length,0),k=reminders().length;
 $("#s1").textContent=plural(n,"ריג'קט אחד פתוח","ריג'קטים פתוחים");
 $("#s2").textContent={ok:"נשמר",busy:"שומר",fail:"לא נשמר",denied:"אין הרשאה"}[saved];$("#s2").classList.toggle("late",saved==="fail"||saved==="denied");
 $("#bRem").textContent="תזכורות ("+k+")";
}
/* טלפון: יעדים, ריג'קטים פתוחים, והמסך המלא */
const phone=matchMedia("(max-width:640px)");let mv="soon",shot=null;phone.addEventListener("change",()=>draw());
const topic=d=>pend(d)?(d.iniDone?"מסירה סופית":"מסירה ראשונית"):"תשלום";
function drawMob(){
 $("#app").classList.toggle("mob",phone.matches&&mv!=="all");
 $("#mtabs").innerHTML=[["soon","יעדים"],["rej","ריג'קטים"],["all","פרויקטים"]].map(x=>`<button role="tab" data-v="${x[0]}" aria-selected="${x[0]===mv}">${x[1]}</button>`).join("");
 const at=$("#mob .grid")?.scrollTop||0;
 if(mv==="soon"){
  const l=db.items.filter(d=>pend(d)||stage(d)==="לתשלום").map(d=>({d,w:next(d)})).sort((a,b)=>(a.w||"9")<(b.w||"9")?-1:1);
  $("#mob").innerHTML=l.length?`<div class="grid in"><table><tbody>${l.map(({d,w})=>`<tr tabindex="0" data-g="${d.id}"><td><b>${esc(topic(d))}</b><br>${esc(label(d))}${openR(d).length?"<br>"+plural(openR(d).length,"ריג'קט אחד פתוח","ריג'קטים פתוחים"):""}<td class="n ${w&&w<today()?"late":""}">${w?fmt(w)+"<br>"+whenTxt(w).split('<td class="n">')[2]:"ללא יעד"}</tr>`).join("")}</tbody></table></div>`:"אין יעדים";
 }else if(mv==="rej"){
  const l=db.items.map(d=>({d,r:d.rej.filter(r=>!r.done||r.done===today())})).filter(x=>x.r.length);
  $("#mob").innerHTML=l.length?`<div class="grid in"><table><tbody>${l.map(({d,r})=>`<tr class="proj"><td colspan="3">${esc(label(d))}</tr>`+r.map(r=>`<tr class="${r.done?"done":""}"><td class="c"><input type="checkbox" data-mc="${r.id}" aria-label="בוצע" ${r.done?"checked":""}><td data-me="${r.id}">${esc(r.text)}${r.due&&!r.done?`<br><span class="${r.due<today()?"late":""}">${fmt(r.due)}</span>`:""}<td class="c"><button data-ms="${r.id}" ${shot===r.id?"disabled":""}>${shot===r.id?"שומר":"צילום"}</button>${r.files.length?"<br>"+plural(r.files.length,"קובץ אחד","קבצים"):""}</tr>`).join("")).join("")}</tbody></table></div>`:"אין ריג'קטים פתוחים";
 }
 const g=$("#mob .grid");if(g)g.scrollTop=at;
}
const byRej=id=>{for(const d of db.items){const r=d.rej.find(r=>r.id===id);if(r)return{d,r}}};
function mobTap(t){
 const v=t.closest("[data-v]"),c=t.closest("[data-mc]"),s=t.closest("[data-ms]"),e=t.closest("[data-me]"),g=t.closest("[data-g]");
 if(v){mv=v.dataset.v;draw()}
 else if(c){const x=byRej(c.dataset.mc);if(x)x.r.done=c.checked?today():"";store();draw()}
 else if(s){camFor=s.dataset.ms;$("#cam").click()}
 else if(e){const x=byRej(e.dataset.me);cur=x.d.id;curP=x.d.pid;curR=x.r.id;editR(x.r)}
 else if(g){const d=db.items.find(x=>x.id===g.dataset.g);cur=d.id;curP=d.pid;curR=null;tab="d";mv="all";draw()}
 else return false;
 return true;
}
function draw(){
 drawMob();
 $("#top").innerHTML='<table><thead><tr><th>פרויקט / חשבון<th>שלב<th>יעד<th>ריג\'קטים פתוחים<th class="hide">סכום מצטבר<th class="hide">תוספת<th class="hide">שולם</tr></thead><tbody>'+
 db.projects.map(p=>{const l=bills(p).reverse(),o=l.reduce((a,x)=>a+openR(x.d).length,0);
  return`<tr tabindex="0" data-p="${p.id}" class="proj ${!cur&&p.id===curP?"sel":""}"><td>${esc(p.name||"ללא שם")}${p.city?", "+esc(p.city):""}<td><td><td>${o}<td class="hide"><td class="hide"><td class="hide"></tr>`+
  l.map(({d,add})=>{const n=next(d);return`<tr tabindex="0" data-d="${d.id}" class="part ${d.id===cur?"sel":""}"><td>${esc(title(d))}<td>${stage(d)}<td class="n ${n&&n<today()?"late":""}">${n?fmt(n):stage(d)==="הושלם"?"":"ללא יעד"}<td>${d.rej.length?openR(d).length+"/"+d.rej.length:""}<td class="n hide">${d.sum===""?"":money(d.sum)}<td class="n hide ${add<0?"late":""}">${add===null?"":add<0?"נמוך מהקודם":money(add)}<td class="hide">${d.paid?"כן":""}</tr>`}).join("")}).join("")+"</tbody></table>";
 const d=D(),p=P(),g=$("#page"),T=d?[["d","שלבים"],["r","ריג'קטים"],["f","קבצים"]]:[["p","פרטי פרויקט"],["f","קבצים"]];
 if(!T.some(x=>x[0]===tab))tab=T[0][0];
 $("#tabs").innerHTML=p?T.map(x=>`<button role="tab" data-t="${x[0]}" aria-selected="${x[0]===tab}">${x[1]}</button>`).join(""):"";
 const I=(k,l,t="text",w="")=>`<label for="d_${k}">${l}</label><input id="d_${k}" class="${w}" data-k="${k}" type="${t}" ${t==="number"?'min="0"':""} ${k==="days"?`placeholder="${esc(d&&p.days!==""?p.days:UN)}"`:""} value="${esc((d||p)[k])}">`;
 const S=(k,l,o)=>`<label for="d_${k}">${l}</label><select id="d_${k}" data-k="${k}">${o.map(([v,x])=>`<option value="${esc(v)}" ${v===(d||p)[k]?"selected":""}>${esc(x)}</option>`).join("")}</select>`;
 const N=`<label for="d_note">הערות</label><textarea id="d_note" class="w" rows="3" data-k="note">${esc((d||p)?.note)}</textarea></div>`;
 if(!p)g.innerHTML="אין פרויקטים";
 else if(tab==="r"){
  if(!d.rej.some(r=>r.id===curR))curR=null;
  g.innerHTML=`<div class="row"><button data-a="newR">ריג'קט חדש</button><button data-a="editR" ${curR?"":"disabled"}>עריכה</button><button data-a="delR" ${curR?"":"disabled"}>מחיקה</button></div>
  <div class="grid in"><table><thead><tr><th>בוצע<th>מס'<th class="hide">נושא<th>תיאור<th>יעד<th>קבצים</tr></thead><tbody>${
  d.rej.map((r,i)=>`<tr tabindex="0" data-r="${r.id}" class="${r.id===curR?"sel":""} ${r.done?"done":""}"><td><input type="checkbox" data-c="${r.id}" aria-label="בוצע" ${r.done?"checked":""}><td>${i+1}<td class="hide">${esc(r.topic)}<td>${esc(r.text)}<td class="n ${!r.done&&r.due&&r.due<today()?"late":""}">${r.done?"בוצע "+fmt(r.done):fmt(r.due)}<td>${r.files.length||""}</tr>`).join("")}</tbody></table></div>`;
 }else if(tab==="d"){
  const q=p,inh=(k,m)=>["","לפי פרויקט: "+(q[k]!==""?m?m[q[k]]:q[k]:UN)];
  g.innerHTML=`<div class="form wide">${I("no","מספר חשבון")}${S("type","סוג חשבון",[["part","חלקי"],["final","סופי"]])}${S("pid","פרויקט",db.projects.map(x=>[x.id,x.name||"ללא שם"]))}
  ${I("desc","תיאור","text","w")}
  <div class="h">1. הגשה</div>${I("date","הגשה","date")}${I("appr","אישור חשבון","date")}${I("sum","סכום מצטבר","number")}
  <div class="h">2. מסירה</div>${S("del","מסירה",[inh("del",DEL),...Object.entries(YN)])}${d.del==="no"||d.del===""&&q.del&&!has(d)?"":`${I("pre","קדם מסירה","date")}${I("who","נוכחים")}
  ${I("ini","יעד ראשונית","date")}${I("iniDone","ביצוע ראשונית","date")}${I("remIni","תזכורת ראשונית (ימים)","number")}
  ${I("fin","יעד סופית","date")}${I("finDone","ביצוע סופית","date")}${I("remFin","תזכורת סופית (ימים)","number")}`}
  <div class="h">3. תשלום</div>${S("rel","שחרור תשלום",[inh("rel",REL),...Object.entries(REL)])}${I("days","ימי תשלום","number")}${S("basis","ספירת ימים",[inh("basis",BAS),...Object.entries(BAS)])}
  <span>יעד מחושב</span><b>${fmt(calc(d))||UN}</b>${I("due","יעד ידני","date")}<label for="d_paid">שולם</label><input type="checkbox" id="d_paid" data-k="paid" ${d.paid?"checked":""}>
  ${N}<div class="row"><button data-a="delD">מחיקת חשבון</button></div>`;
 }else if(tab==="p"){
  const l=bills(p),sum=f=>l.reduce((a,x)=>a+(f(x.d)?x.add||0:0),0),sub=sum(b=>b.date||b.paid),paid=sum(b=>b.paid);
  g.innerHTML=`<div>הוגש: ${money(sub)} ₪ | שולם: ${money(paid)} ₪ | יתרה: <b>${money(sub-paid)} ₪</b></div><div class="form wide">${I("name","שם פרויקט")}${I("city","עיר")}${I("client","מזמין")}${I("contr","קבלן ראשי")}<div class="h">הגדרות</div>${S("del","מסירה",[["",UN],...Object.entries(DEL)])}${S("rel","שחרור תשלום",[["",UN],...Object.entries(REL)])}${I("days","ימי תשלום","number")}${S("basis","ספירת ימים",[["",UN],...Object.entries(BAS)])}<div class="h"></div>${N}<div class="row"><button data-a="delP">מחיקת פרויקט</button></div>`;
 }else g.innerHTML=`<div class="row"><button data-a="addF">הוספת קובץ</button></div><div class="files in grid">${thumbs(own().files)}</div>`;
 status();fill();
}
const fill=()=>document.querySelectorAll("img[data-th]").forEach(async im=>{const i=im.dataset.th;delete im.dataset.th;try{im.src=await S.thumb(i)}catch(e){}});
const thumbs=l=>l.length?l.map(i=>{const f=files[i];return f?`<button type="button" class="f" data-f="${i}">${f.type.startsWith("image/")?`<img data-th="${i}" alt="">`:`<span>${esc((f.name.split(".").pop()||"").toUpperCase().slice(0,4))}</span>`}${esc(f.name)}</button>`:""}).join(""):"אין קבצים";

/* חלונות */
const dlg=$("#dlg"),dlg2=$("#dlg2");
function show(el,title,html){el.innerHTML=`<div class="bar"><span>${esc(title)}</span><button data-a="x" aria-label="סגירה">X</button></div><div class="body">${html}</div>`;if(!el.open)el.showModal()}
let yes=null;
function ask(q,label,f){yes=f;show(dlg2,"אישור",`<div>${esc(q)}</div><div class="end"><button data-a="yes">${esc(label)}</button><button data-a="x">ביטול</button></div>`)}
function tell(q){show(dlg2,"הודעה",`<div>${esc(q)}</div><div class="end"><button data-a="x">אישור</button></div>`)}
let selRem=0;
function showRem(){
 const l=reminders();selRem=Math.min(selRem,Math.max(0,l.length-1));
 show(dlg,"תזכורות",l.length?`<div class="grid in" style="max-height:50vh"><table><thead><tr><th>יעד<th>מצב<th>פרויקט<th>נושא</tr></thead><tbody>${l.map((x,i)=>`<tr tabindex="0" data-m="${i}" class="${i===selRem?"sel":""}">${whenTxt(x.when)}<td>${esc(label(x.d))}<td>${esc(x.text)}</tr>`).join("")}</tbody></table></div>
 <div class="end"><button data-a="goRem">פתיחה</button><button data-a="sn1">דחייה ליום</button><button data-a="sn7">דחייה לשבוע</button><button data-a="x">סגירה</button></div>`:`<div>אין תזכורות</div><div class="end"><button data-a="x">סגירה</button></div>`);
}
let draft=null,fresh=[];
function editR(r){draft=r?JSON.parse(JSON.stringify(r)):{id:uid(),topic:"",text:"",who:"",due:"",done:"",note:"",files:[]};fresh=[];drawR()}
function drawR(){
 const r=draft,I=(k,l,t="text",w="")=>`<label for="r_${k}">${l}</label><input id="r_${k}" class="${w}" data-rk="${k}" type="${t}" value="${esc(r[k])}">`;
 show(dlg,"ריג'קט",`<div class="form"><label for="r_text">תיאור</label><textarea id="r_text" class="w" rows="3" data-rk="text">${esc(r.text)}</textarea>${I("topic","נושא")}${I("who","אחראי")}${I("due","יעד","date")}${I("done","ביצוע","date")}<label for="r_note">הערות</label><textarea id="r_note" class="w" rows="2" data-rk="note">${esc(r.note)}</textarea></div>
 <fieldset><legend>קבצים</legend><div class="files in">${thumbs(r.files)}</div><div class="row" style="margin-top:6px"><button data-a="addF">הוספת קובץ</button></div></fieldset>
 <div class="end"><button data-a="ok">שמירה</button><button data-a="x">ביטול</button></div>`);fill();
}
let viewing=null;
async function view(i){const f=files[i];if(!f)return;viewing=i;show(dlg2,f.name,"<div>טוען</div>");
 let u;try{u=await S.load(i,f)}catch(e){if(viewing===i)tell("קובץ לא נטען: "+f.name);return}
 if(viewing!==i||!dlg2.open)return;
 show(dlg2,f.name,`${f.type.startsWith("image/")?`<img id="big" src="${u}" alt="${esc(f.name)}">`:f.type==="application/pdf"?`<iframe id="pdf" src="${u}" title="${esc(f.name)}"></iframe>`:`<div>אין תצוגה מקדימה</div>`}<div class="end"><a class="btn" style="text-decoration:none" href="${u}" download="${esc(f.name)}">הורדה</a><button data-a="delF">מחיקה</button><button data-a="x">סגירה</button></div>`)}

const read=f=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(f)});
async function shrink(f){
 const u=await read(f);if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size<4e5)return u;
 return new Promise(ok=>{const im=new Image;im.onerror=()=>ok(u);im.onload=()=>{const k=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*k;c.height=im.height*k;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);const j=c.toDataURL("image/jpeg",.82);ok(j.length<u.length?j:u)};im.src=u})}
let busyUp=0;
$("#pick").onchange=async e=>{
 const l=[...e.target.files];e.target.value="";const dr=dlg.open&&draft,d=own(),did=d&&d.id;busyUp++;
 for(const f of l){
  if(f.size>10e6){tell("קובץ מעל 10MB: "+f.name);continue}
  try{
   const data=await shrink(f),i=uid(),meta=await S.upload(i,f.name,data);
   if(dr){if(draft!==dr){S.drop([i]);continue}files[i]=meta;dr.files.push(i);fresh.push(i);drawR()}
   else{const o=db.items.find(x=>x.id===did)||db.projects.find(x=>x.id===did);if(!o){S.drop([i]);continue}files[i]=meta;o.files.push(i);store();draw()}
  }catch(x){tell("קובץ לא נשמר: "+f.name)}
 }
 busyUp--;
};
let camFor=null;
$("#cam").onchange=async e=>{
 const f=e.target.files[0],id=camFor;e.target.value="";if(!f||!id)return;
 if(f.size>10e6*3){tell("קובץ מעל 10MB: "+f.name);return}
 shot=id;busyUp++;draw();
 try{const data=await shrink(f),i=uid(),meta=await S.upload(i,"צילום "+fmt(today())+".jpg",data),x=byRej(id);if(x){files[i]=meta;x.r.files.push(i);store()}}catch(x){tell("קובץ לא נשמר")}
 shot=null;busyUp--;draw();
};
$("#pickB").onchange=async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;let b;
 try{b=JSON.parse(await f.text());if(b.docs){const r=S.open(b.docs);b={db:{v:3,...r.db},files:r.files}}if(b.db?.v!==3||!Array.isArray(b.db.items)||!Array.isArray(b.db.projects)||!b.files||b.db.items.some(d=>!b.db.projects.some(p=>p.id===d.pid)))throw 0}catch(x){tell("קובץ גיבוי שגוי");return}
 ask("החלפת כל הנתונים","טעינה",async()=>{
  busyUp++;const m={};
  try{for(const[i,x]of Object.entries(b.files))m[i]=x.data?await S.upload(i,x.name,x.data):x}catch(x){busyUp--;tell("הגיבוי לא נטען");return}
  busyUp--;db={projects:b.db.projects,items:b.db.items,snooze:b.db.snooze||{}};files=m;first();store();draw()});
};
window.addEventListener("beforeunload",e=>{if(busyUp||saved!=="ok")e.preventDefault()});
const dropFiles=l=>{l.forEach(i=>delete files[i]);S.drop(l)};
function wipe(l){dropFiles(l.flatMap(d=>[...d.files,...d.rej.flatMap(r=>r.files)]));db.items=db.items.filter(d=>!l.includes(d))}
const act={
 home(){DeliveriesSplash.go("admin.html","out")},field(){DeliveriesSplash.go("index.html?t="+encodeURIComponent(S.fieldKey),"out")},login(){S.login()},
 x(b){b.closest("dialog").close()},
 yes(){const f=yes;yes=null;dlg2.close();f&&f()},
 newP(){const p={id:uid(),name:"",city:"",client:"",contr:"",note:"",files:[],del:"",rel:"",days:"",basis:""};db.projects.push(p);curP=p.id;cur=null;tab="p";store();draw();$("#d_name").focus()},
newD(){const p=P();if(!p){tell("חסר פרויקט");return}const l=parts(p),d=blank(p.id);d.no=String(Math.max(l.length,...l.map(num))+1);db.items.push(d);cur=d.id;tab="d";store();draw();$("#d_date").focus()},
 delD(){const d=D();ask("מחיקת חשבון: "+label(d)+" (כולל ריג'קטים וקבצים)","מחיקה",async()=>{wipe([d]);cur=null;tab="p";await store();draw()})},
 delP(){const p=P(),l=parts(p);ask("מחיקת פרויקט: "+(p.name||"ללא שם")+" (כולל "+plural(l.length,"חשבון אחד","חשבונות")+" וקבצים)","מחיקה",async()=>{wipe(l);dropFiles(p.files);db.projects=db.projects.filter(x=>x!==p);first();await store();draw()})},
 newR(){editR()},editR(){editR(D().rej.find(r=>r.id===curR))},
 delR(){const d=D(),r=d.rej.find(r=>r.id===curR);ask("מחיקת ריג'קט: "+r.text,"מחיקה",async()=>{dropFiles(r.files);d.rej=d.rej.filter(x=>x!==r);await store();draw()})},
 async ok(){
  if(!draft.text.trim()){tell("חסר תיאור");return}
  const l=D().rej,i=l.findIndex(r=>r.id===draft.id),r=draft;
  if(i<0)l.push(r);else{dropFiles(l[i].files.filter(f=>!r.files.includes(f)));l[i]=r}
  curR=r.id;fresh=[];dlg.close();await store();draw()},
 addF(){$("#pick").click()},
 delF(){const i=viewing;ask("מחיקת קובץ: "+files[i].name,"מחיקה",async()=>{
  if(dlg.open&&draft){draft.files=draft.files.filter(x=>x!==i);drawR()}else{const d=own();d.files=d.files.filter(x=>x!==i);dropFiles([i]);await store();draw()}})},
 rem(){selRem=0;showRem()},
 goRem(){const x=reminders()[selRem];dlg.close();curP=x.d.pid;cur=x.d.id;tab=x.tab;curR=x.r||null;draw()},
 sn1(){snooze(1)},sn7(){snooze(7)},
async save(){
  let out;try{out=await S.all(files)}catch(e){tell("הגיבוי לא נשמר");return}
  const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify({db:{v:3,...db},files:out})],{type:"application/json"}));a.href=u;a.download="גיבוי מסירות "+today()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)},
 alerts(){const s=S.settings;show(dlg,"התראות",`<div class="form"><label for="al_on">פעיל</label><input type="checkbox" id="al_on" ${s.off?"":"checked"}><label for="al_at">שעה</label><input type="time" id="al_at" value="${esc(s.at)}"></div><div class="end"><button data-a="okAl">שמירה</button><button data-a="x">ביטול</button></div>`)},
 async okAl(){const at=$("#al_at").value;if(!at){tell("חסרה שעה");return}const off=!$("#al_on").checked;try{await S.setSettings({at,off});dlg.close()}catch(e){tell("לא נשמר")}},
 load(){$("#pickB").click()},
 print(){const p=P();if(!p)return;const l=D()?[D()]:parts(p);if(!l.length){tell("אין חשבונות");return}$("#print").innerHTML=l.map(d=>`<h2>${esc(label(d))}${p.city?", "+esc(p.city):""}</h2><p>שלב: ${stage(d)} | הגשה: ${fmt(d.date)||"-"} | קדם מסירה: ${fmt(d.pre)||"-"} | ${d.iniDone?"ביצוע ראשונית: "+fmt(d.iniDone):"יעד ראשונית: "+(fmt(d.ini)||"-")} | ${d.finDone?"ביצוע סופית: "+fmt(d.finDone):"יעד סופית: "+(fmt(d.fin)||"-")} | הדפסה: ${fmt(today())}</p><table><thead><tr><th>מס'<th>תיאור<th>אחראי<th>יעד<th>ביצוע<th>הערות</tr></thead><tbody>${d.rej.map((r,i)=>`<tr><td>${i+1}<td>${esc(r.text)}<td>${esc(r.who)}<td class="n">${fmt(r.due)}<td class="n">${fmt(r.done)}<td>${esc(r.note)}</tr>`).join("")}</tbody></table>`).join("");window.print()}
};
function snooze(n){const x=reminders()[selRem];db.snooze[x.key]=plus(today(),n);store();showRem()}
dlg2.addEventListener("close",()=>{viewing=null});
dlg.addEventListener("close",()=>{dropFiles(fresh);fresh=[];draft=null});
document.addEventListener("click",e=>{
 const t=e.target,c=t.closest("[data-c]");
 if(mobTap(t))return;
 if(c){const r=D().rej.find(r=>r.id===c.dataset.c);r.done=c.checked?today():"";curR=r.id;store();draw();return}
 const a=t.closest("[data-a]");if(a){act[a.dataset.a](a);return}
 const f=t.closest("[data-f]");if(f){view(f.dataset.f);return}
 const tb=t.closest("[data-t]");if(tb){tab=tb.dataset.t;draw();return}
 pickRow(t);
});
function pickRow(t){const r=t.closest("tr[data-p],tr[data-d],tr[data-r],tr[data-m]");if(!r)return;const s=r.dataset;
 const again=s.r&&s.r===curR;
 if(s.p){curP=s.p;cur=null;draw();$(`[data-p="${s.p}"]`).focus()}
 else if(s.d){if(s.d!==cur){cur=s.d;curR=null}curP=D().pid;draw();$(`[data-d="${s.d}"]`).focus()}
 else if(s.r){curR=s.r;if(again)act.editR();else{draw();$(`[data-r="${s.r}"]`).focus()}}
 else{selRem=+s.m;showRem();$(`[data-m="${s.m}"]`).focus()}}
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("tr[tabindex]")){e.preventDefault();mobTap(e.target)||pickRow(e.target)}});
document.addEventListener("input",e=>{const k=e.target.dataset.rk;if(k&&draft)draft[k]=e.target.value});
document.addEventListener("change",e=>{const k=e.target.dataset.k;if(!k)return;own()[k]=e.target.type==="checkbox"?e.target.checked:e.target.value;if(k==="pid")curP=e.target.value;store();const id=e.target.id,s=$("#page .form")?.scrollTop;const nx=document.activeElement?.id;draw();if($("#page .form"))$("#page .form").scrollTop=s;const f=document.getElementById(nx||id);f&&f.focus()});
/* כניסה: אותה כניסה של מסך הניהול */
S.start().then(async r=>{
 if(r!=="ok"){$("#gate").hidden=false;DeliveriesSplash.done();$("#gateText").textContent=r==="login"?"":r==="denied"?"אין הרשאה":"אין חיבור";$("#gate [data-a=login]").hidden=r!=="login";return}
 $("#app").hidden=false;$("#toField").hidden=!S.fieldKey;first();draw();await DeliveriesSplash.done();if(!phone.matches&&reminders().length)showRem();
});
})();
