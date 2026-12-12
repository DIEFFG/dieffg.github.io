{const n=document.getElementById("nav"),a=document.createElement("a");a.href="index.html";a.textContent="Home";if(document.body.dataset.page==="index"){a.className="active";a.setAttribute("aria-current","page")}n.prepend(a)}

/* Paste your Apps Script web app URL (ending in /exec) between the quotes. */
const API_URL = "https://script.google.com/macros/s/AKfycbxf_o2IgG95J1dbsCg0mMjsfE3E6zgbNK1Yb1YDwhPOiya2bZq5f77nel37MOz5jcbY/exec";

const B = [
["1TTCF","First Battalion","Belmont North Secondary|Diego Martin Central Secondary|Diego Martin North Secondary|Morvant Laventille Secondary|Mucurapo West Secondary|Providence Girls College|St Anthony's College|St Francis Boys College|St James Secondary|Success Laventille Secondary|Tranquility Secondary|Trinity College (Moka)|Woodbrook Secondary"],
["2TTCF","Second Battalion","ASJA Boys' College|ASJA Girls' College|Carapichaima East Secondary|Carapichaima West Secondary|Chaguanas North Secondary|Chaguanas South Secondary|Couva East Secondary|Couva West Secondary|Cunupia Secondary|Presentation College Chaguanas|Vishnu Boys' High College|Waterloo Secondary"],
["3TTCF","Third Battalion","Bishops High School|Goodwood Secondary|Mason Hall Secondary|Pentecostal Light & Life High School|Scarborough Secondary|Signal Hill Secondary|Speyside High School"],
["4TTCF","Fourth Battalion","Brazil High School|Holy Cross College|Malabar Secondary|North-Eastern College|Coryal Secondary School"],
["5TTCF","Fifth Battalion","Aranguez North Secondary|Barataria North Secondary|Barataria South Secondary|El Dorado West Secondary|Five Rivers Secondary|Malick Secondary|Mt Hope Secondary|San Juan North Secondary|St Augustine Secondary|St George's College|St Joseph Secondary|Tunapuna Secondary"],
["6TTCF","Sixth Battalion","Marabella North Secondary|Marabella South Secondary|Pleasantville Secondary|Presentation College, San Fernando|San Fernando Central Secondary|San Fernando East Secondary|San Fernando West Secondary|St. Benedict's College|Point Fortin East Secondary|Siparia West Secondary|Barrackpore Secondary|St. Stephen's College|Tableland High School"],
["7TTCF","Seventh Battalion (Navy & Air)","Bon Air High School|Holy Faith Convent (Couva)|Manzanilla Secondary|East Mucurapo Secondary|Roxborough High School|Arima Central Secondary|Bishops/Trinity College (East)|Fatima College|Fyzabad Anglican Secondary|Miracle Ministries High School|Preysal High School|Queen's Royal College|St Mary's College"],
["SSB","Service Support Battalion","Cunupia Secondary School|Russell Latapy High School|El Dorado East Secondary"]];
let units = B.flatMap(b => b[2].split("|").map((s,i) => ({school:s, platoon:i+1, code:b[0]})));
let news = [
{date:"May 2025",title:"115th Anniversary Parade",body:"Her Excellency the President inspected the parade at Queen's Royal College and presented the Cadet Force Medal to seven adults."},
{date:"May 2024",title:"114 Years of Excellence",body:"The Force held its Annual Inspection Parade at Skinner Park, San Fernando."}];
let faqs = null;
let events = [
{date:"December 2026",title:"Inter-Platoon Public Speaking Competition",body:"Date and venue to be confirmed."}];

let team = [
["Commandant","Command","Leads the Trinidad and Tobago Cadet Force and sets its direction."],
["Deputy Commandant","Command","Supports the Commandant in leading the Force."],
["Force Adjutant","Administration","Coordinates administration across the Force and its battalions."],
["Training Officer","Training","Oversees the training programme and star examinations."],
["Quartermaster","Logistics","Manages uniforms, equipment and stores."],
["Force Sergeant Major","Discipline","Upholds standards of drill, dress and discipline."]
].map(([role,department,bio]) => ({name:"Name to be confirmed",role,department,bio,photo:""}));

let gallery = [
["Annual Parade","Parades"],["Annual Camp","Camps"],["Drill Competition","Drill"],
["Public Speaking","Competitions"],["Orienteering","Field Training"]
].map(([title,category]) => ({title,category,caption:"",date:"",image:""}));

const $ = s => document.querySelector(s);
const has = id => !!document.getElementById(id);
const PAGE = document.body.dataset.page;
const ASK = new URLSearchParams(location.search);
/* Which page each section lives on. */
const HOME = {about:"about",leadership:"about",history:"about",units:"battalions",activities:"activities",standings:"activities",gallery:"gallery",news:"news",calendar:"news",join:"join",parents:"join",downloads:"join",faq:"join"};
const to = id => HOME[id] ? HOME[id]+".html#"+id : "#"+id;
const el = (t,txt,c) => { const e=document.createElement(t); if(txt!=null)e.textContent=txt; if(c)e.className=c; return e; };
let picked = ASK.get("bn") || "";
let wanted = ASK.get("school") || "";
function drawUnits(){
  if(!has("results"))return;
  const q=$("#q").value.trim().toLowerCase();
  const list=units.filter(u=>(!picked||u.code===picked)&&u.school.toLowerCase().includes(q));
  $("#count").textContent=list.length+(list.length===1?" unit found":" units found")+(picked?" in "+B.find(b=>b[0]===picked)[1]+" "+picked:"");
  $("#results").replaceChildren(...list.map(u=>{
    const li=el("li"),d=el("div"),btn=el("button","Enquire");
    d.append(el("strong",u.school),el("small",((B.find(b=>b[0]===u.code)||[])[1]||"")+" "+u.code));
    btn.type="button"; btn.onclick=()=>{ location.href="join.html?school="+encodeURIComponent(u.school)+"#join"; };
    li.append(d,btn); return li;
  }));
}
function drawTeam(){
  if(!has("team"))return;
  $("#team").replaceChildren(...team.map(m=>{
    const c=el("article",null,"member"),who=el("div",null,"who"),av=el("div",null,"avatar"),d=el("div");
    const initials=m.role.split(/\s+/).map(w=>w[0]).join("");
    av.textContent=initials;
    if(m.photo){const img=el("img");img.alt=m.name;img.onerror=()=>av.textContent=initials;img.src=m.photo;av.replaceChildren(img);}
    d.append(el("span",m.department,"tag"),el("strong",m.name),el("small",m.role));
    who.append(av,d); c.append(who,el("p",m.bio)); return c;
  }));
}
let cat="All",view=[],at=0;
const MAIL="ttcfpublicaffairs@mns.gov.tt";
const thumb=(url,w)=>url.replace(/(drive\.google\.com\/thumbnail\?id=[^&]+&sz=)w\d+/,"$1w"+w);
const removal=text=>"mailto:"+MAIL+"?subject="+encodeURIComponent("Photo removal request")+"&body="+encodeURIComponent(text);
/* Photos that share a title form one album. The Sheet sends the newest first. */
function albumsOf(photos){
  const found=new Map();
  photos.forEach(g=>{
    const key=g.title.trim().toLowerCase();
    if(!found.has(key))found.set(key,{id:key.replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||key,title:g.title.trim(),all:[]});
    found.get(key).all.push(g);
  });
  return [...found.values()].map(a=>{
    const photos=a.all.filter(g=>g.image);
    return {...a,photos,cover:photos.find(g=>g.featured)||photos[0],date:(a.all.find(g=>g.date)||{}).date||"",cats:[...new Set(a.all.map(g=>g.category).filter(Boolean))]};
  });
}
const counted=n=>n+(n===1?" photo":" photos");
function shot({image,width,tag,title,line,alt,open}){
  const b=el("button",null,"shot"),info=el("span",null,"info"),mark=el("span","Photo coming soon","mark");
  b.type="button";b.append(mark);
  if(tag)info.append(el("span",tag,"tag"));
  if(title)info.append(el("b",title));
  if(line)info.append(el("small",line));
  if(image){
    const img=el("img");img.alt=alt;img.loading="lazy";img.referrerPolicy="no-referrer";
    img.onerror=()=>{img.remove();mark.textContent="Photo unavailable";};
    img.src=thumb(image,width);mark.textContent="";b.append(img);b.onclick=open;
  }else b.disabled=true;
  if(info.childNodes.length)b.append(info);
  return b;
}
const openId=()=>{if(!location.hash.startsWith("#album="))return "";try{return decodeURIComponent(location.hash.slice(7));}catch(e){return "";}};
function go(hash){
  history.pushState(null,"",hash);drawGallery();
  $("#gallery").scrollIntoView();
}
let jumped=false;
function drawGallery(){
  if(!has("shots"))return;
  const albums=albumsOf(gallery),current=albums.find(a=>a.id===openId()&&a.photos.length);
  const best=gallery.filter(g=>g.featured&&g.image).slice(0,6);
  $("#featured").hidden=!!current||!best.length;
  $("#best").replaceChildren(...best.map((g,i)=>shot({image:g.image,width:i?600:1000,title:g.title,line:g.caption,alt:g.caption||g.title,open:()=>openPhoto(i,best)})));
  $("#chips").hidden=!!current;$("#albumBar").hidden=!current;
  $("#shots").classList.toggle("albums",!current);
  if(current){
    $("#aTitle").textContent=current.title;
    $("#aMeta").textContent=[current.date,counted(current.photos.length)].filter(Boolean).join(", ");
    $("#aCopy").textContent="Copy album link";
    $("#shots").replaceChildren(...current.photos.map((g,i)=>shot({image:g.image,width:600,line:g.caption,alt:g.caption||current.title+", photo "+(i+1),open:()=>openPhoto(i,current.photos)})));
    if(!jumped){jumped=true;setTimeout(()=>$("#gallery").scrollIntoView(),400);}
    return;
  }
  const cats=["All",...new Set(albums.flatMap(a=>a.cats))];
  if(!cats.includes(cat))cat="All";
  $("#chips").replaceChildren(...cats.map(c=>{
    const b=el("button",c);b.type="button";b.setAttribute("aria-pressed",c===cat);
    b.onclick=()=>{cat=c;drawGallery();[...$("#chips").children].find(x=>x.textContent===c).focus();};return b;
  }));
  $("#shots").replaceChildren(...albums.filter(a=>cat==="All"||a.cats.includes(cat)).map(a=>shot({
    image:a.cover&&a.cover.image,width:600,tag:a.cats[0],title:a.title,alt:"",
    line:[a.date,a.photos.length?counted(a.photos.length):""].filter(Boolean).join(", "),
    open:()=>{jumped=true;go("#album="+encodeURIComponent(a.id));$("#aBack").focus({preventScroll:true});}})));
}
if(has("viewer")){
$("#aBack").onclick=()=>go("#gallery");
$("#aCopy").onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);$("#aCopy").textContent="Link copied";}
  catch(e){$("#aCopy").textContent="Copy it from the address bar";}
};
addEventListener("popstate",drawGallery);addEventListener("hashchange",drawGallery);
}
function openPhoto(i,list){
  if(list)view=list;
  at=(i+view.length)%view.length;const g=view[at],v=$("#viewer");
  $("#vImg").referrerPolicy="no-referrer";$("#vImg").src=g.image;$("#vImg").alt=g.caption||g.title;
  $("#vTitle").textContent=g.title;$("#vText").textContent=[g.category,g.date,g.caption,view.length>1?(at+1)+" of "+view.length:""].filter(Boolean).join(" · ");
  $("#vRemove").href=removal("Please remove this photo.\nAlbum: "+g.title+"\nPhoto: "+g.image+"\n\nReason (optional):");
  $("#vPrev").hidden=$("#vNext").hidden=view.length<2;
  if(!v.open)v.showModal();
}
if(has("viewer")){
let touch=null;
$("#viewer").addEventListener("touchstart",e=>{touch=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
$("#viewer").addEventListener("touchend",e=>{
  if(!touch||view.length<2)return;
  const x=e.changedTouches[0].clientX-touch[0],y=e.changedTouches[0].clientY-touch[1];touch=null;
  if(Math.abs(x)>50&&Math.abs(x)>Math.abs(y))openPhoto(at+(x<0?1:-1));
},{passive:true});
$("#removal").href=removal("Please remove a photo from the website.\nAlbum:\nDescribe the photo:\n");
$("#vPrev").onclick=()=>openPhoto(at-1);
$("#vNext").onclick=()=>openPhoto(at+1);
$("#vClose").onclick=()=>$("#viewer").close();
$("#viewer").onclick=e=>{if(e.target===$("#viewer"))$("#viewer").close();};
$("#viewer").onkeydown=e=>{if(view.length>1&&e.key==="ArrowLeft")openPhoto(at-1);if(view.length>1&&e.key==="ArrowRight")openPhoto(at+1);};
}
/* ---------- Announcements, countdown, calendar, results, downloads ---------- */
let notices=[],results=[],downloads=[];
const MONTHS="January February March April May June July August September October November December".split(" ");
const todayIso=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Port_of_Spain",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const utc=iso=>{const [y,m,d]=iso.split("-").map(Number);return Date.UTC(y,m-1,d);};
const longDate=iso=>new Date(utc(iso)).toLocaleDateString("en-GB",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"});
function clock(text){
  const m=/(\d{1,2})(?:[:.]?(\d{2}))?\s*([ap])\.?\s*m\b/i.exec(text||"")||/\b(\d{1,2})[:.](\d{2})(?!\d)/.exec(text||"")||/\b(\d{1,2})(\d{2})(?!\d)/.exec(text||"");
  if(!m)return null;
  let h=+m[1];const min=+(m[2]||0);
  if(m[3])h=h%12+(m[3].toLowerCase()==="p"?12:0);
  return h<24&&min<60?{h,min}:null;
}
function addToCalendar(ev){
  const esc=t=>String(t||"").replace(/[\;,]/g,"\\$&").replace(/\r?\n/g,"\\n");
  const stamp=ms=>new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g,"");
  const day=utc(ev.iso),t=clock(ev.time);
  /* Trinidad and Tobago is UTC-4 all year. Timed events are given two hours. */
  const from=t?day+((t.h+4)*60+t.min)*60000:day;
  const when=t?["DTSTART:"+stamp(from),"DTEND:"+stamp(from+7200000)]:["DTSTART;VALUE=DATE:"+stamp(day).slice(0,8),"DTEND;VALUE=DATE:"+stamp(day+86400000).slice(0,8)];
  const text=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//TTCF//Website//EN","BEGIN:VEVENT","UID:"+ev.iso+"-"+encodeURIComponent(ev.title)+"@ttcf","DTSTAMP:"+stamp(Date.now()),...when,
    "SUMMARY:"+esc(ev.title),"LOCATION:"+esc(ev.venue),"DESCRIPTION:"+esc([ev.time,ev.body].filter(Boolean).join(" - ")),"END:VEVENT","END:VCALENDAR"].join("\r\n");
  const a=el("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/calendar"}));a.download="TTCF "+ev.title.replace(/[^\w ]+/g,"").trim()+".ics";
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
const calButton=ev=>{const b=el("button","Add to calendar","soft");b.type="button";b.onclick=()=>addToCalendar(ev);return b;};
function eventCard(ev){
  const r=el("div",null,"event"),d=el("div");d.append(el("span",ev.date||"Date to be confirmed","tag"),el("h3",ev.title));
  [["Time",ev.time],["Venue",ev.venue],["Battalion",ev.battalion==="All"?"":ev.battalion],["Activity",ev.activity]].forEach(([k,v])=>{if(v){const p=el("p",null,"when");p.append(el("strong",k+": "),v);d.append(p);}});
  if(ev.body)d.append(el("p",ev.body));
  if(ev.iso&&ev.iso>=todayIso())d.append(calButton(ev));
  r.append(d);return r;
}
const startsAt=e=>{const t=clock(e.time);return t?t.h*60+t.min:1440};
const inOrder=(a,b)=>(a.iso||"9999").localeCompare(b.iso||"9999")||startsAt(a)-startsAt(b);
/* Trinidad and Tobago is UTC-4. An event with no readable time lasts the whole day. */
const finished=e=>!!clock(e.time)&&Date.now()>=utc(e.iso)+(startsAt(e)+240+120)*60000;
const upcoming=()=>events.filter(e=>!e.iso||e.iso>=todayIso()).sort(inOrder);
function drawEvents(){
  if(has("eventList")){
    const list=upcoming().slice(0,+$("#eventList").dataset.limit||5);
    $("#eventList").replaceChildren(...(list.length?list.map(eventCard):[el("p","No upcoming events have been announced.")]));
  }
  drawNext();
}
function drawNext(){
  if(!has("next"))return;
  /* on any one day, an event marked All (the whole Force) comes before battalion events, whatever its time */
  const left=upcoming().filter(e=>e.iso&&!finished(e)),forceWide=e=>[e.battalion,e.activity].some(v=>/^\s*all\s*$/i.test(v||"")),
    next=left.find(e=>e.iso===left[0].iso&&forceWide(e))||left[0];
  $("#next").hidden=!next;
  let more=$("#nMore");
  if(!more){more=el("a");more.id="nMore";$("#nWhen").after(more);}
  more.hidden=true;
  if(next){
    const days=Math.round((utc(next.iso)-utc(todayIso()))/86400000),others=left.filter(e=>e.iso===next.iso).length-1;
    $("#nDays").textContent=days===0?"Today":days;$("#nUnit").textContent=days===0?"":days===1?"day to go":"days to go";
    $("#nTitle").textContent=next.title;
    $("#nWhen").textContent=[longDate(next.iso),next.time,next.venue].filter(Boolean).join(" · ");
    if(others>0){more.hidden=false;more.textContent="+"+others+" more "+(days===0?"today":"that day");more.href="news.html?day="+next.iso+"#calendar";}
    $("#nAdd").onclick=()=>addToCalendar(next);
  }
}
if(has("next"))setInterval(drawNext,60000);
let month=null,chosen="",moved=false;
{const day=new URLSearchParams(location.search).get("day")||"";if(/^\d{4}-\d\d-\d\d$/.test(day)){chosen=day;month=day.slice(0,7);moved=true;}}
function drawCalendar(){
  if(!has("cGrid"))return;
  const today=todayIso();
  if(!moved){const next=upcoming().find(e=>e.iso);month=(next?next.iso:today).slice(0,7);}
  const bn=$("#cBn"),act=$("#cAct"),keepB=bn.value,keepA=act.value;
  bn.replaceChildren(new Option("All battalions",""),...B.map(b=>new Option(b[1]+" "+b[0],b[0])));bn.value=keepB;
  const acts=[...new Set(events.map(e=>e.activity).filter(Boolean))].sort();
  act.replaceChildren(new Option("All activities",""),...acts.map(a=>new Option(a)));act.value=acts.includes(keepA)?keepA:"";
  const shown=events.filter(e=>e.iso&&(!bn.value||!e.battalion||/^all$/i.test(e.battalion)||e.battalion.toUpperCase()===bn.value)&&(!act.value||e.activity===act.value));
  const [y,m]=month.split("-").map(Number),first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),length=new Date(Date.UTC(y,m,0)).getUTCDate();
  $("#cTitle").textContent=MONTHS[m-1]+" "+y;
  const cells=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>el("div",d,"dow"));
  for(let i=0;i<first;i++)cells.push(el("div",null,"day empty"));
  for(let n=1;n<=length;n++){
    const iso=month+"-"+String(n).padStart(2,"0"),on=shown.filter(e=>e.iso===iso).sort(inOrder);
    const c=el(on.length?"button":"div",null,"day"+(on.length?" has":"")+(iso===today?" today":""));
    c.append(el("b",n));
    if(on.length){
      c.type="button";c.setAttribute("aria-pressed",iso===chosen);c.setAttribute("aria-label",longDate(iso)+": "+on.map(e=>e.title).join(", "));
      on.slice(0,2).forEach(e=>c.append(el("span",e.title)));
      if(on.length>2)c.append(el("small","+"+(on.length-2)+" more"));
      c.onclick=()=>{chosen=chosen===iso?"":iso;drawCalendar();const again=$('#cGrid [aria-label^="'+longDate(iso)+'"]');if(again)again.focus({preventScroll:true});};
    }
    cells.push(c);
  }
  $("#cGrid").replaceChildren(...cells);
  const list=shown.filter(e=>chosen?e.iso===chosen:e.iso.startsWith(month)).sort(inOrder);
  $("#cList").replaceChildren(el("h3",chosen?longDate(chosen):"Events in "+MONTHS[m-1]),...(list.length?list.map(eventCard):[el("p","No events match.")]));
}
function step(n){const [y,m]=month.split("-").map(Number),d=new Date(Date.UTC(y,m-1+n,1));month=d.toISOString().slice(0,7);moved=true;chosen="";drawCalendar();}
if(has("cGrid")){
$("#cPrev").onclick=()=>step(-1);$("#cNext").onclick=()=>step(1);
$("#cToday").onclick=()=>{month=todayIso().slice(0,7);moved=true;chosen="";drawCalendar();};
$("#cBn").onchange=$("#cAct").onchange=()=>{chosen="";drawCalendar();};
}
function drawNotices(){
  let gone=[];try{gone=JSON.parse(sessionStorage.getItem("ttcf-notices"))||[]}catch(e){}
  $("#notices").replaceChildren(...notices.filter(n=>!gone.includes(n.message)).map(n=>{
    const row=el("div",null,"notice"),w=el("div",null,"wrap"),p=el("p",n.message),x=el("button","×"),url=safe(n.link);
    if(url){const a=el("a","Read more");link(a,url);p.append(" ",a);}
    x.type="button";x.setAttribute("aria-label","Dismiss announcement");
    x.onclick=()=>{gone.push(n.message);try{sessionStorage.setItem("ttcf-notices",JSON.stringify(gone))}catch(e){}row.remove();};
    w.append(p,x);row.append(w);return row;
  }));
}
/* Sections with nothing published stay hidden, along with their menu links. */
function reveal(id,on){if(has(id))$("#"+id).hidden=!on;document.querySelectorAll('[data-for="'+id+'"]').forEach(a=>a.hidden=!on);}
function drawResults(){
  reveal("standings",results.length);if(!results.length||!has("rBody"))return;
  const year=$("#rYear"),comp=$("#rComp"),keepY=year.value,keepC=comp.value;
  const years=[...new Set(results.map(r=>r.year))].sort().reverse();
  year.replaceChildren(...years.map(y=>new Option(y)));year.value=years.includes(keepY)?keepY:years[0];
  const comps=[...new Set(results.filter(r=>r.year===year.value).map(r=>r.competition))];
  comp.replaceChildren(...comps.map(c=>new Option(c)));comp.value=comps.includes(keepC)?keepC:comps[0];
  const rank=r=>parseInt(r.position,10)||9999;
  $("#rBody").replaceChildren(...results.filter(r=>r.year===year.value&&r.competition===comp.value).sort((a,b)=>rank(a)-rank(b)).map(r=>{
    const tr=el("tr",null,rank(r)<=3?"top3":""),who=el("td");who.append(el("strong",r.name));if(r.battalion)who.append(el("small",r.battalion));
    tr.append(el("td",r.position||"-"),who,el("td",r.score));return tr;
  }));
}
if(has("rBody"))$("#rYear").onchange=$("#rComp").onchange=drawResults;
function drawDownloads(){
  const ok=downloads.filter(d=>/^https?:\/\//i.test(d.url));
  reveal("downloads",ok.length);
  if(!has("files"))return;
  $("#files").replaceChildren(...[...new Set(ok.map(d=>d.category))].map(c=>{
    const box=el("div"),ul=el("ul");box.append(el("h3",c),ul);
    ok.filter(d=>d.category===c).forEach(d=>{const li=el("li"),a=el("a",d.title);link(a,d.url);li.append(a);if(d.description)li.append(el("small",d.description));ul.append(li);});
    return box;
  }));
}

function drawFaqs(){
  if(!faqs||!has("faqList"))return; // the questions written in the page stay until the Sheet sends some
  $("#faqList").replaceChildren(...faqs.map(f=>{const d=el("details");d.append(el("summary",f.question),el("p",f.answer));return d;}));
}
/* Home page panels use your gallery photos once there are some; featured ones first. */
function drawPhotos(){
  const pics=gallery.filter(g=>/^https:/i.test(g.image||"")).sort((a,b)=>!!b.featured-!!a.featured).map(g=>g.image);
  if(!pics.length)return;
  document.querySelectorAll(".tile .pic,[data-pic]").forEach((n,i)=>{
    const u=pics[i%pics.length].replace(/sz=w\d+/,"sz=w1000").replace(/["\\\n]/g,encodeURIComponent);
    n.style.backgroundImage='url("'+u+'")';n.classList.add("has-photo");
  });
}
function drawAll(){
  drawPhotos();
  drawFaqs();
  drawGallery();
  drawTeam();
  if(has("bns")){
  const one=B.find(b=>b[0]===picked);
  if(!one)picked="";
  $("#units h2").replaceChildren(el("span",one?one[1]+" "+one[0]:"Our battalions"));
  const badge=(code,cls)=>{const i=el("img",null,cls);i.alt="";i.onerror=()=>i.remove();i.src="logo-"+code+".png";return i};
  if(one)$("#units h2").append(badge(one[0],"titlelogo"));
  $("#units .lead").textContent=one?"Schools in this battalion. Search below to find yours.":"Choose a battalion, or search for your school.";
  $("#units").classList.toggle("one",!!one);
  $("#bns").replaceChildren(...B.filter(b=>!one||b===one).map(b=>{
    const card=el(one?"div":"a",null,"bn"),d=el("span"),n=units.filter(u=>u.code===b[0]).length;
    if(!one)card.href="battalions.html?bn="+b[0]+"#units";
    const title=el("b",b[1]+" ");title.append(el("em",b[0]));
    d.append(title,el("small",n+" school platoons"));
    card.append(d);
    if(!one)card.append(badge(b[0],"bnlogo"));
    return card;
  }));
  }
  if(has("school")){
    const sel=$("#school"),keep=sel.value;
    sel.replaceChildren(new Option("Select (optional)",""),new Option("My school is not listed"),...[...new Set(units.map(u=>u.school))].sort().map(s=>new Option(s)));
    sel.value=keep;
    if(wanted&&units.some(u=>u.school===wanted)){sel.value=wanted;wanted="";}
  }
  if(has("nUnits"))$("#nUnits").textContent=units.length;
  if(has("newsList"))$("#newsList").replaceChildren(...news.slice(0,+$("#newsList").dataset.limit||news.length).map(n=>{const c=el("article",null,"card");c.append(el("span",n.date,"tag"),el("h3",n.title),el("p",n.body));return c;}));
  drawEvents();drawCalendar();drawNotices();drawResults();drawDownloads();drawHistory();
  drawUnits();
}
if(has("q"))$("#q").oninput=drawUnits;
/* Add ?check to the end of the website address to see the Google Sheet connection report. */
function report(lines){
  console.info(lines.join("\n"));
  if(!new URLSearchParams(location.search).has("check"))return;
  const box=el("div",null,"checkbox");box.setAttribute("role","status");
  box.append(el("strong","Connection check"),...lines.map(t=>el("p",t)));
  document.body.append(box);
}
let story=[],chiefs=[];
function drawHistory(){
  if(!has("history"))return;
  const sec=document.getElementById("history"),lead=sec.querySelector(".lead");
  const intro=story.filter(x=>!x.year&&!x.heading&&x.text),chapters=story.filter(x=>x.year||x.heading);
  if(intro.length){lead.textContent=intro.map(x=>x.text).join("\n\n");lead.style.whiteSpace="pre-line";}
  let box=document.getElementById("story");
  if(!box){box=el("div");box.id="story";lead.after(box);}
  box.replaceChildren(...chapters.map(x=>{
    const a=el("article",null,"chapter"),d=el("div");
    if(x.year)d.append(el("span",x.year,"tag"));
    if(x.heading)d.append(el("h3",x.heading));
    if(x.text)d.append(el("p",x.text));
    a.append(d);
    const url=safe(x.image);
    if(/^https?:/i.test(url)){const i=el("img");i.src=url;i.alt=x.heading||x.year;i.loading="lazy";i.referrerPolicy="no-referrer";i.onerror=()=>i.remove();a.append(i);}
    return a;
  }));
  if(!chiefs.length)return;
  const past=chiefs.filter(c=>!c.current),now=chiefs.filter(c=>c.current);
  if(past.length)sec.querySelector(".hist").replaceChildren(...past.map(c=>{
    const li=el("li"),name=el("span",c.name);
    if(c.appointment)name.append(el("small",c.appointment));
    li.append(el("b",c.years),name);return li;
  }));
  sec.querySelectorAll(".now.added").forEach(n=>n.remove());
  const first=sec.querySelector(".now");
  first.hidden=!now.length;
  let last=first;
  now.forEach((c,i)=>{
    const p=i?el("p",null,"now added"):first;
    p.replaceChildren(...(c.years?[el("span",c.years,"tag")," "]:[]),el("strong",c.name),c.appointment?", "+c.appointment:"");
    if(i){last.after(p);last=p;}
  });
}
function apply(d){
  const count=k=>(d[k]||[]).length;
  if(count("news"))news=d.news; if(count("events"))events=d.events; if(count("faqs"))faqs=d.faqs;
  notices=d.notices||[];results=d.results||[];downloads=d.downloads||[];
  story=d.history||[];chiefs=d.commandants||[];
  if(count("slides"))setSlides(d.slides); if(count("units"))units=d.units;
  if(count("team"))team=d.team; if(count("gallery"))gallery=d.gallery;
  heroVideo(d.hero_video||"");
  drawAll();
}
let jumpedTo=false;
function jump(){ // sections that start hidden need scrolling to once they appear
  const t=!jumpedTo&&/^#[\w-]+$/.test(location.hash)&&document.getElementById(location.hash.slice(1));
  if(t&&!t.hidden){jumpedTo=true;t.scrollIntoView();}
}
async function loadSheet(){
  if(!API_URL)return report(["No web app address is set in API_URL."]);
  let text;
  try{text=await(await fetch(API_URL+"?action=content&fresh="+Date.now(),{cache:"no-store"})).text();}
  catch(e){return report(["Could not reach the web app.","In Apps Script, check the deployment: Execute as Me, Who has access Anyone.","Also check your internet connection."]);}
  let d;
  try{d=JSON.parse(text);}
  catch(e){return report(["The web app sent a web page instead of data.","Usually access is not set to Anyone, the script has an error, or the address is wrong."]);}
  if(!d.ok)return report(["The web app replied with an error: "+(d.error||"unknown")]);
  const count=k=>(d[k]||[]).length;
  apply(d);
  try{sessionStorage.setItem("ttcf-content",text)}catch(e){}
  jump();
  const lines=["Connected to the web app."];
  if(!(d.version>=12))lines.push("The deployment is running OLD code. Use Deploy, Manage deployments, Edit, New version, Deploy.");
  ["history","commandants","news","events","notices","slides","results","downloads","faqs","team","units","gallery"].forEach(k=>lines.push(k+": "+count(k)+" rows received"));
  lines.push("hero video: "+(d.hero_video?"set ("+d.hero_video.slice(0,60)+")":"not set"));
  report(lines);
}

let slides=[],cur=0,timer,vid=null,vidSrc="";
const safe=u=>{u=String(u||"");if(/^#[\w-]+$/.test(u))return to(u.slice(1));return /^(https?:\/\/|mailto:)|^[\w-]+\.html([?#][\w%=&.-]*)?$/i.test(u)?u:"";};
const link=(a,u)=>{a.href=u;if(/^https?:/i.test(u)){a.target="_blank";a.rel="noopener";}};
function show(i){
  cur=i;slides.forEach((s,k)=>s.classList.toggle("on",k===i));[...$("#dots").children].forEach((d,k)=>d.classList.toggle("on",k===i));
  const image=slides[i].dataset.image||"";
  $(".hero").classList.toggle("photo",!!image);
  if(image)$("#heroBg").style.backgroundImage='url("'+image.replace(/["\\\n]/g,encodeURIComponent)+'")';
}
let paused=false;
const run=()=>{clearInterval(timer);timer=setInterval(()=>show((cur+1)%slides.length),7000);};
if(has("pause"))$("#pause").onclick=()=>{paused=!paused;if(paused)clearInterval(timer);else run();syncVideo();$("#pause").textContent=(paused?"Play ":"Pause ")+(vid?"motion":"slideshow");};
function startSlides(){
  clearInterval(timer);slides=[...document.querySelectorAll(".slide")];
  $("#dots").replaceChildren(...slides.map((_,i)=>{const b=el("button");b.setAttribute("aria-label","Slide "+(i+1));b.onclick=()=>{clearInterval(timer);show(i)};return b;}));
  $("#dots").hidden=slides.length<2;
  show(0);
  const moving=slides.length>1&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
  $("#pause").hidden=!(moving||vid);
  $("#pause").textContent=(paused?"Play ":"Pause ")+(vid?"motion":"slideshow");
  if(moving&&!paused)run();
}
function setSlides(list){
  if(!has("dots"))return;
  $(".slides").replaceChildren(...list.map(x=>{
    const d=el("div",null,"slide"),h=el("h1"),[first,...rest]=x.headline.split("|");
    h.append(first.trim());if(rest.length)h.append(el("em",rest.join(" ").trim()));
    d.append(h);if(x.text)d.append(el("p",x.text));
    let url=safe(x.link);
    if(/volunteer/i.test(x.label)&&url.startsWith("join.html"))url="join.html?type=Adult%20volunteer#join";
    if(x.label&&url){const acts=el("div",null,"acts"),a=el("a",x.label,"btn");link(a,url);if(/volunteer/i.test(x.label))a.dataset.type="Adult volunteer";acts.append(a);d.append(acts);}
    if(/^https?:/i.test(x.image))d.dataset.image=x.image;
    return d;
  }));
  startSlides();
}
if(has("dots"))startSlides();

const setTheme=t=>{document.documentElement.dataset.theme=t;try{localStorage.setItem("ttcf-theme",t)}catch(e){}};
let saved;try{saved=localStorage.getItem("ttcf-theme")}catch(e){}
setTheme(saved||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));
$("#theme").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
$("#menu").onclick=()=>$("#menu").setAttribute("aria-expanded",$("#nav").classList.toggle("open"));

if(has("form")){
const form=$("#form");
function guard(){const a=+form.age.value,m=!a||a<18;document.querySelectorAll(".guard").forEach(l=>{l.hidden=!m;l.querySelector("input").required=m&&!!a;});}
form.age.oninput=guard;
document.addEventListener("click",e=>{const a=e.target.closest("[data-type]");if(a)$("#type").value=a.dataset.type;});
form.onsubmit=async e=>{
  e.preventDefault();guard();
  const msg=$("#msg");
  if(!form.checkValidity()){msg.textContent="Please complete the highlighted fields.";form.reportValidity();return;}
  if(form.type.value==="Adult volunteer"&&+form.age.value<18){msg.textContent="Adult volunteers must be 18 or older.";return;}
  if(!API_URL){msg.textContent="Preview mode: the form works, but nothing is sent until the Google Sheet is connected.";return;}
  const btn=form.querySelector("[type=submit]");btn.disabled=true;msg.textContent="Sending…";
  try{
    const r=await(await fetch(API_URL,{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form)))})).json();
    if(!r.ok)throw new Error(r.error);
    form.reset();guard();msg.textContent="Thank you. Your enquiry has been received.";
  }catch(err){msg.textContent="Sorry, your enquiry was not sent. "+(err.message||"Please try again.");}
  btn.disabled=false;
};
if([...form.type.options].some(o=>o.value===ASK.get("type")))form.type.value=ASK.get("type");
}
$("#yr").textContent=new Date().getFullYear();

/* ---- interactions ---- */
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const mouse=matchMedia("(hover: hover) and (pointer: fine)").matches;
const header=$("header"),topBtn=$("#top");

// dropdown menus
const drops=[...document.querySelectorAll(".drop")];
const setDrop=(d,on)=>{d.classList.toggle("open",on);d.querySelector("button").setAttribute("aria-expanded",on);};
const closeDrops=keep=>drops.forEach(d=>{if(d!==keep)setDrop(d,false)});
drops.forEach(d=>{
  let wait;
  const wide=()=>mouse&&innerWidth>1280;
  d.querySelector("button").onclick=e=>{const on=wide()&&e.detail?true:!d.classList.contains("open");closeDrops(d);setDrop(d,on);};
  d.onmouseenter=()=>{if(wide()){clearTimeout(wait);closeDrops(d);setDrop(d,true);}};
  d.onmouseleave=()=>{if(wide())wait=setTimeout(()=>setDrop(d,false),180);};
  d.addEventListener("focusout",e=>{if(e.relatedTarget&&!d.contains(e.relatedTarget))setDrop(d,false);});
});
const closeNav=()=>{closeDrops();$("#nav").classList.remove("open");$("#menu").setAttribute("aria-expanded",false);};
document.addEventListener("click",e=>{
  if(e.target.closest("nav a"))closeNav();
  else if(!e.target.closest(".drop"))closeDrops();
});
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;
  const d=drops.find(x=>x.classList.contains("open"));
  if(d&&d.contains(document.activeElement))d.querySelector("button").focus();
  closeNav();
});

// sticky header, progress bar, active section, back to top
let queued=false;
function onScroll(){
  queued=false;
  const y=scrollY,max=document.documentElement.scrollHeight-innerHeight,p=max>0?Math.min(y/max,1):0;
  if(y>140)header.classList.add("scrolled");else if(y<60)header.classList.remove("scrolled");
  $("#progress").style.transform="scaleX("+p+")";
  topBtn.style.setProperty("--p",p*100+"%");
  topBtn.classList.toggle("show",y>600);
}
addEventListener("scroll",()=>{if(!queued){queued=true;requestAnimationFrame(onScroll);}},{passive:true});
onScroll();
topBtn.onclick=()=>{scrollTo({top:0,behavior:calm?"auto":"smooth"});$(".brand").focus({preventScroll:true});};

// scroll reveals
if(!calm&&"IntersectionObserver" in window){
  const io=new IntersectionObserver(list=>list.forEach(x=>{
    if(!x.isIntersecting)return;
    const t=x.target;io.unobserve(t);t.classList.add("in");
    setTimeout(()=>t.classList.remove("reveal","in"),1000);
  }),{rootMargin:"0px 0px -60px 0px"});
  document.querySelectorAll("section .eyebrow,section h1.page,section h2,.lead,section .grid,.bento,.team,.hist,.sub,.now,.chips,.gallery,.bns,.finder,.time,#eventList,#faqList,#form,.stats .wrap").forEach(n=>{n.classList.add("reveal");io.observe(n);});
}

// cursor spotlight, tilt cards, magnetic buttons (mouse only)
if(mouse){
  let tilted=null,pulled=null;
  document.addEventListener("pointermove",e=>{
    const spot=e.target.closest(".card,.act,.member,.bn,.finder,#form,.shot");
    if(spot){const r=spot.getBoundingClientRect();spot.classList.add("spot");spot.style.setProperty("--mx",e.clientX-r.left+"px");spot.style.setProperty("--my",e.clientY-r.top+"px");}
    if(calm)return;
    const card=e.target.closest(".card,.act,.shot:not(:disabled)");
    if(tilted&&tilted!==card)tilted.style.transform="";
    tilted=card;
    if(card){const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
      card.style.transform="perspective(800px) rotateX("+(-y*8).toFixed(2)+"deg) rotateY("+(x*8).toFixed(2)+"deg) translateY(-4px)";}
    const btn=e.target.closest(".btn");
    if(pulled&&pulled!==btn)pulled.style.translate="";
    pulled=btn;
    if(btn){const r=btn.getBoundingClientRect();btn.style.translate=((e.clientX-r.left-r.width/2)*.22).toFixed(1)+"px "+((e.clientY-r.top-r.height/2)*.35).toFixed(1)+"px";}
  },{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>{if(tilted)tilted.style.transform="";if(pulled)pulled.style.translate="";});
}

/* ---- start ---- */
if(has("q")&&ASK.get("q"))$("#q").value=ASK.get("q");
drawAll();
try{const kept=JSON.parse(sessionStorage.getItem("ttcf-content"));if(kept&&kept.ok){apply(kept);jump();}}catch(e){}
loadSheet();

/* Background video behind the home banner. The Sheet's Settings tab holds a file name (uploaded beside index.html),
   a link ending in .mp4 or .webm, or a YouTube link. Silent, looping, and skipped for reduced motion or data saver. */
function syncVideo(){
  if(!vid)return;
  if(vid.tagName==="VIDEO"){if(paused)vid.pause();else vid.play().catch(()=>{});}
  else try{vid.contentWindow.postMessage(JSON.stringify({event:"command",func:paused?"pauseVideo":"playVideo",args:""}),"*");}catch(e){}
  const b=$("#pause");if(b&&!b.hidden)b.textContent=(paused?"Play ":"Pause ")+"motion";
}
function heroVideo(raw){
  if(!has("heroBg"))return;
  raw=String(raw||"").trim();
  if(raw===vidSrc)return;
  vidSrc=raw;
  const hero=document.querySelector(".hero");
  document.getElementById("heroVid")?.remove();vid=null;hero.classList.remove("vid");
  if(!raw||matchMedia("(prefers-reduced-motion: reduce)").matches||(navigator.connection&&navigator.connection.saveData)){startSlides();return;}
  const box=el("div");box.id="heroVid";box.setAttribute("aria-hidden","true");
  let node;
  const yt=/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i.exec(raw);
  if(yt){
    node=el("iframe");node.tabIndex=-1;node.allow="autoplay";node.setAttribute("loading","eager");
    node.src="https://www.youtube-nocookie.com/embed/"+yt[1]+"?autoplay=1&mute=1&controls=0&loop=1&playlist="+yt[1]+"&playsinline=1&modestbranding=1&rel=0&disablekb=1&enablejsapi=1";
    node.onload=()=>setTimeout(()=>hero.classList.add("vid"),1500);
  }else if(/^[\w][\w .\-]*\.(mp4|webm)$/i.test(raw)||/^https:\/\/[^\s"'<>]+\.(mp4|webm)(\?[^\s"'<>]*)?$/i.test(raw)){
    node=el("video");node.muted=true;node.defaultMuted=true;node.loop=true;node.autoplay=true;node.playsInline=true;node.preload="auto";node.disablePictureInPicture=true;
    node.setAttribute("muted","");node.setAttribute("playsinline","");
    node.src=/^https:/i.test(raw)?raw:encodeURI(raw);
    node.onplaying=()=>hero.classList.add("vid");
    node.onerror=()=>{box.remove();if(vid===node)vid=null;hero.classList.remove("vid");startSlides();console.warn("Hero video could not be loaded: "+raw);};
  }else{console.warn('"Hero video" must be a file name ending in .mp4 or .webm, a link ending in .mp4 or .webm, or a YouTube link.');startSlides();return;}
  box.append(node);hero.prepend(box);vid=node;startSlides();
  if(node.tagName==="VIDEO"){
    node.play().catch(()=>{});
    new IntersectionObserver(es=>{if(!paused&&vid===node)es[0].isIntersecting?node.play().catch(()=>{}):node.pause();}).observe(hero);
  }
  if(paused)syncVideo();
}
