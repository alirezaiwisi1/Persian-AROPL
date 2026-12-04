/* ===== تنظیمات / Config ===== */
// رویدادهای پیش‌فرض را اینجا اضافه کنید. c: 'g' میلادی | 's' شمسی | 'l' قمری ، m ماه ، d روز ، y سال (۰ = هر سال)
// Default events. c: 'g' Gregorian | 's' Solar Hijri | 'l' lunar, m month, d day, y year (0 = every year)
const DEFAULT_EVENTS=[
  // {id:1,t:'نمونه / Example',c:'g',m:1,d:1,y:0},
];
const LUNAR_NUM=[5,6,3,4,2,1,10,11,12,8,7,9]; // شمارهٔ ماه قمری برای هر ماه میلادی (ژانویه..دسامبر) / lunar month number per Gregorian month
const LUNAR_OFFSET=578; // سال قمری = سال میلادی − این عدد / lunar year = Gregorian year − this
const LUNAR_AR=['جمادى الأول','جمادى الآخر','ربيع الأول','ربيع الثاني','صفر','محرم الحرام','شوال','ذو القعدة','ذو الحجة','شعبان','رجب','رمضان'];
const LUNAR_LA=['Jumada al-Awwal','Jumada al-Akhira','Rabi al-Awwal','Rabi al-Thani','Safar','Muharram al-Haram','Shawwal','Dhu al-Qadah','Dhu al-Hijjah','Shaban','Rajab','Ramadan'];

const I18N={
fa:{mev:'رویدادهای ماه',go:'تبدیل',and:'و',n:'تقویم دولت عدل الهی',sd:'تاریخ خورشیدی',gd:'تاریخ میلادی',ld:'تاریخ قمری',age:'سن (فاصله تا امروز)',agef:'فاصله تا این تاریخ',sub:'تبدیل تاریخ هجری شمسی، میلادی و قمری',now:'امروز',conv:'تبدیل تاریخ',s:'هجری شمسی',g:'میلادی',l:'قمری',d:'روز',m:'ماه',y:'سال',on:'رویدادهای این روز',none:'برای این روز رویدادی ثبت نشده است.',ev:'رویدادها',evs:'رویدادهای خود را اضافه کنید؛ در تقویم دانلودی هم می‌آیند.',t:'عنوان رویداد',cal:'تقویم تاریخ',every:'هر سال',add:'افزودن رویداد',del:'حذف',empty:'هنوز رویدادی اضافه نشده است. عنوان و تاریخ را وارد کنید.',dl:'ساخت و دانلود تقویم',dls:'یک سال کامل را به‌صورت فایل تقویم (ICS) بسازید و در گوشی یا رایانه وارد کنید.',dlev:'رویدادهای من',dllab:'تاریخ شمسی و قمری هر روز',btn:'دانلود تقویم',bad:'تاریخ معتبر نیست.',yr:'سال تقویم'},
en:{mev:'Events of',go:'Convert',and:'and',n:'Calendar Divine Just State',sd:'Solar date',gd:'Gregorian date',ld:'Lunar date',age:'Age (time since this date)',agef:'Time until this date',sub:'Convert between Solar Hijri, Gregorian and lunar dates',now:'Today',conv:'Convert a date',s:'Solar Hijri',g:'Gregorian',l:'Lunar',d:'Day',m:'Month',y:'Year',on:'Events on this day',none:'No events on this day.',ev:'Events',evs:'Add your own events; they are included in the downloaded calendar.',t:'Event title',cal:'Date calendar',every:'Every year',add:'Add event',del:'Delete',empty:'No events yet. Enter a title and a date.',dl:'Create and download a calendar',dls:'Build a full-year calendar file (ICS) to import into your phone or computer.',dlev:'My events',dllab:'Solar and lunar date on every day',btn:'Download calendar',bad:'This date is not valid.',yr:'Calendar year'},
ar:{go:'تحويل',and:'و',n:'تقويم Divine Just State',sd:'التاريخ الشمسي',gd:'التاريخ الميلادي',ld:'التاريخ القمري',age:'العمر (المدة منذ هذا التاريخ)',agef:'المدة حتى هذا التاريخ',sub:'التحويل بين التاريخ الهجري الشمسي والميلادي والقمري',now:'اليوم',conv:'تحويل تاريخ',s:'هجري شمسي',g:'ميلادي',l:'قمري',d:'اليوم',m:'الشهر',y:'السنة',on:'أحداث هذا اليوم',none:'لا توجد أحداث لهذا اليوم.',ev:'الأحداث',evs:'أضف أحداثك؛ ستظهر في التقويم الذي تنزّله.',t:'عنوان الحدث',cal:'تقويم التاريخ',every:'كل سنة',add:'إضافة حدث',del:'حذف',empty:'لا توجد أحداث بعد. أدخل عنوانًا وتاريخًا.',dl:'إنشاء التقويم وتنزيله',dls:'أنشئ ملف تقويم (ICS) لسنة كاملة لاستيراده في هاتفك أو حاسوبك.',dlev:'أحداثي',dllab:'التاريخ الشمسي والقمري لكل يوم',btn:'تنزيل التقويم',bad:'التاريخ غير صالح.',yr:'سنة التقويم'},
tr:{go:'Çevir',and:'ve',n:'Takvim Divine Just State',sd:'Şemsî tarih',gd:'Miladî tarih',ld:'Kameri tarih',age:'Yaş (bu tarihten beri)',agef:'Bu tarihe kalan süre',sub:'Hicrî şemsî, miladî ve kameri tarihler arasında çevirin',now:'Bugün',conv:'Tarih çevir',s:'Hicrî şemsî',g:'Miladî',l:'Kameri',d:'Gün',m:'Ay',y:'Yıl',on:'Bu günün etkinlikleri',none:'Bu gün için etkinlik yok.',ev:'Etkinlikler',evs:'Kendi etkinliklerinizi ekleyin; indirilen takvime dahil edilir.',t:'Etkinlik başlığı',cal:'Tarih takvimi',every:'Her yıl',add:'Etkinlik ekle',del:'Sil',empty:'Henüz etkinlik yok. Başlık ve tarih girin.',dl:'Takvim oluştur ve indir',dls:'Telefonunuza veya bilgisayarınıza aktarmak için tam yıllık takvim dosyası (ICS) oluşturun.',dlev:'Etkinliklerim',dllab:'Her güne şemsî ve kameri tarih',btn:'Takvimi indir',bad:'Geçersiz tarih.',yr:'Takvim yılı'},
fr:{go:'Convertir',and:'et',n:'Calendrier Divine Just State',sd:'Date solaire',gd:'Date grégorienne',ld:'Date lunaire',age:'Âge (depuis cette date)',agef:'Durée avant cette date',sub:'Convertissez entre dates hégiriennes solaires, grégoriennes et lunaires',now:'Aujourd’hui',conv:'Convertir une date',s:'Hégirien solaire',g:'Grégorien',l:'Lunaire',d:'Jour',m:'Mois',y:'Année',on:'Événements de ce jour',none:'Aucun événement ce jour.',ev:'Événements',evs:'Ajoutez vos événements ; ils sont inclus dans le calendrier téléchargé.',t:'Titre de l’événement',cal:'Calendrier de la date',every:'Chaque année',add:'Ajouter l’événement',del:'Supprimer',empty:'Aucun événement pour l’instant. Saisissez un titre et une date.',dl:'Créer et télécharger un calendrier',dls:'Générez un calendrier annuel (ICS) à importer sur votre téléphone ou ordinateur.',dlev:'Mes événements',dllab:'Date solaire et lunaire de chaque jour',btn:'Télécharger le calendrier',bad:'Date invalide.',yr:'Année du calendrier'}
};
const LANGS={fa:'فارسی',en:'English',ar:'العربية',tr:'Türkçe',fr:'Français'};
const RTL=['fa','ar','ur','he','ps','sd','ug','ckb','yi','dv'], ARABIC_SCRIPT=['fa','ar','ur','ps','sd','ug','ckb'];

/* ===== CORE: تبدیل تاریخ (الگوریتم جلالی) ===== */
const div=(a,b)=>Math.trunc(a/b),mod=(a,b)=>a-Math.trunc(a/b)*b;
const BRK=[-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
function jalCal(jy,noLeap){
  let bl=BRK.length,gy=jy+621,leapJ=-14,jp=BRK[0],jm,jump=0,leap,leapG,march,n,i;
  if(jy<jp||jy>=BRK[bl-1])throw new Error('range');
  for(i=1;i<bl;i++){jm=BRK[i];jump=jm-jp;if(jy<jm)break;leapJ+=div(jump,33)*8+div(mod(jump,33),4);jp=jm}
  n=jy-jp;leapJ+=div(n,33)*8+div(mod(n,33)+3,4);
  if(mod(jump,33)===4&&jump-n===4)leapJ+=1;
  leapG=div(gy,4)-div((div(gy,100)+1)*3,4)-150;march=20+leapJ-leapG;
  if(noLeap)return{gy,march};
  if(jump-n<6)n=n-jump+div(jump+4,33)*33;
  leap=mod(mod(n+1,33)-1,4);if(leap===-1)leap=4;
  return{leap,gy,march};
}
function g2d(gy,gm,gd){let d=div((gy+div(gm-8,6)+100100)*1461,4)+div(153*mod(gm+9,12)+2,5)+gd-34840408;return d-div(div(gy+100100+div(gm-8,6),100)*3,4)+752}
function d2g(jdn){let j=4*jdn+139361631;j+=div(div(4*jdn+183187720,146097)*3,4)*4-3908;const i=div(mod(j,1461),4)*5+308,gd=div(mod(i,153),5)+1,gm=mod(div(i,153),12)+1;return{gy:div(j,1461)-100100+div(8-gm,6),gm,gd}}
function j2d(jy,jm,jd){const r=jalCal(jy,true);return g2d(r.gy,3,r.march)+(jm-1)*31-div(jm,7)*(jm-7)+jd-1}
function d2j(jdn){
  const gy=d2g(jdn).gy;let jy=gy-621;const r=jalCal(jy,false),f=g2d(gy,3,r.march);let k=jdn-f,jm,jd;
  if(k>=0){if(k<=185)return{jy,jm:1+div(k,31),jd:mod(k,31)+1};k-=186}
  else{jy-=1;k+=179;if(r.leap===1)k+=1}
  return{jy,jm:7+div(k,30),jd:mod(k,30)+1};
}
const toJ=g=>{const r=d2j(g2d(g.y,g.m,g.d));return{y:r.jy,m:r.jm,d:r.jd}};
const fromJ=j=>{const r=d2g(j2d(j.y,j.m,j.d));return{y:r.gy,m:r.gm,d:r.gd}};
const jdim=(y,m)=>m<7?31:m<12?30:j2d(y+1,1,1)-j2d(y,12,1);
const gdim=(y,m)=>m==2?((y%4==0&&(y%100!=0||y%400==0))?29:28):[4,6,9,11].includes(m)?30:31;
const toL=g=>({y:g.y-LUNAR_OFFSET,m:g.m,d:g.d}); // قمری: ماه از جدول، روز = روز میلادی
/* ===== END CORE ===== */

const $=s=>document.querySelector(s);
let UI='en',LOC='en',mode='g',G,EV=[],MS=null,MSK=null;
const nowG=()=>{const n=new Date();return{y:n.getFullYear(),m:n.getMonth()+1,d:n.getDate()}};
const T=k=>((I18N[UI]||{})[k]??I18N.en[k]);
const nf=(n,loc=LOC,w=1)=>new Intl.NumberFormat(loc,{useGrouping:false,minimumIntegerDigits:w}).format(n);
const num=n=>nf(n);
const dt=g=>{const t=new Date(0);t.setUTCFullYear(g.y,g.m-1,g.d);t.setUTCHours(12);return t};
const fmt=(o,c,loc=LOC)=>new Intl.DateTimeFormat(loc+'-u-ca-'+c,Object.assign({timeZone:'UTC'},o));
const lname=(m,loc=LOC)=>(ARABIC_SCRIPT.includes(loc.slice(0,2))?LUNAR_AR:LUNAR_LA)[m-1];
const nm=(c,m,y,loc=LOC)=>c=='l'?lname(m,loc):fmt({month:'long'},c=='s'?'persian':'gregory',loc).format(dt(c=='s'?fromJ({y:y||1405,m,d:15}):{y:y||2026,m,d:15}));
const ds=(c,g)=>{const v=c=='s'?toJ(g):c=='l'?toL(g):g;return `<bdi>${num(v.d)} ${nm(c,v.m,v.y)} ${num(v.y)}</bdi>`};

const pad=n=>String(n).padStart(2,'0');
function ageOf(a,b){
  let fut=false;if(a.y*372+a.m*31+a.d>b.y*372+b.m*31+b.d){[a,b]=[b,a];fut=true}
  let tm=(b.y-a.y)*12+b.m-a.m;if(b.d<a.d)tm--;
  const ay=a.y+Math.floor((a.m-1+tm)/12),am=(a.m-1+tm)%12+1,anc={y:ay,m:am,d:Math.min(a.d,gdim(ay,am))};
  return{y:Math.floor(tm/12),m:tm%12,d:Math.round((dt(b)-dt(anc))/864e5),days:Math.round((dt(b)-dt(a))/864e5),fut};
}
function ageText(a){
  const r=ageOf(a,nowG()),u=(n,unit)=>new Intl.NumberFormat(LOC,{style:'unit',unit,unitDisplay:'long'}).format(n);
  const parts=[[r.y,'year'],[r.m,'month'],[r.d,'day']].filter(x=>x[0]>0).map(x=>u(x[0],x[1]));
  if(!parts.length)parts.push(u(0,'day'));
  let t=new Intl.ListFormat(LOC,{type:'unit',style:'long'}).format(parts);
  if(r.y||r.m)t+=' ('+u(r.days,'day')+')';
  return{label:T(r.fut?'agef':'age'),t};
}
function box(g){
  const NAT=LOC.slice(0,2)=='fa',sL=NAT?'fa':LOC,gL=NAT?'en-US':LOC,lL=NAT?'ar':LOC,lD=NAT?'ar-u-nu-arab':LOC;
  const J=toJ(g),Lu=toL(g),D=dt(g),wk=l=>fmt({weekday:'long'},'gregory',l).format(D);
  const sT=`${wk(sL)} - ${nf(J.d,sL)} ${nm('s',J.m,J.y,sL)} ${nf(J.y,sL)}`;
  const gT=`${wk(gL)} - ${fmt({day:'2-digit',month:'long',year:'numeric'},'gregory',gL).format(D)}`;
  const lT=`${wk(lL)} - ${nf(Lu.d,lD)} ${nm('l',Lu.m,Lu.y,lL)} ${nf(Lu.y,lD)}`;
  const sN=`${nf(J.y,sL)}/${nf(J.m,sL,2)}/${nf(J.d,sL,2)}`,gN=`${g.y}-${pad(g.m)}-${pad(g.d)}`,lN=`${nf(Lu.y,lD)}/${nf(LUNAR_NUM[Lu.m-1],lD,2)}/${nf(Lu.d,lD,2)}`;
  const sec=(h,n,t)=>`<div class="cal-rs"><h4>${T(h)}</h4><bdi dir="ltr" class="cal-nn">${n}</bdi><div class="cal-tt"><bdi>${t}</bdi></div></div>`;
  const a=ageText(g);
  const hT=`${wk(sL)} ${nf(Lu.d,sL)} ${nm('l',Lu.m,Lu.y,sL)} ${nf(Lu.y,sL)}`;
  return `<h3 class="cal-rt">${T('n')}</h3><div class="cal-ra"><bdi>${hT}</bdi></div><hr>${sec('sd',sN,sT)}${sec('gd',gN,gT)}${sec('ld',lN,lT)}<div class="cal-age">${a.label}: <bdi>${a.t}</bdi></div>`;
}
const cur=()=>mode=='g'?G:mode=='s'?toJ(G):toL(G);
const opts=(n,sel,label)=>Array.from({length:n},(_,i)=>`<option value="${i+1}"${i+1==sel?' selected':''}>${label(i+1)}</option>`).join('');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function detect(){
  let s;try{s=localStorage.getItem('djs-lang')}catch(e){}
  if(LANGS[s])return{ui:s,loc:s};
  const l=(navigator.languages&&navigator.languages[0])||navigator.language||'en',b=l.slice(0,2).toLowerCase();
  return LANGS[b]?{ui:b,loc:b}:{ui:'en',loc:/^[a-z]{2,3}(-[A-Za-z0-9-]+)?$/.test(l)?l:'en'};
}
function ld(){try{const s=localStorage.getItem('djs-events');if(s)return JSON.parse(s)}catch(e){}return DEFAULT_EVENTS.slice()}
function sv(){try{localStorage.setItem('djs-events',JSON.stringify(EV))}catch(e){}}
function hit(e,g){const v=e.c=='s'?toJ(g):e.c=='l'?toL(g):g;return e.m==v.m&&e.d==v.d&&(!e.y||e.y==v.y)}

function fields(){
  const v=cur(),max=mode=='s'?jdim(v.y,v.m):gdim(G.y,G.m);
  $('#fd').innerHTML=opts(max,v.d,num);
  $('#fm').innerHTML=opts(12,v.m,i=>nm(mode,i,v.y));
  $('#fy').value=v.y;
}
function apply(){
  let y=+$('#fy').value,m=+$('#fm').value,d=+$('#fd').value;
  try{
    if(!Number.isInteger(y))throw 0;
    let g;
    if(mode=='s')g=fromJ({y,m,d:Math.min(d,jdim(y,m))});
    else{if(mode=='l')y+=LUNAR_OFFSET;g={y,m,d:Math.min(d,gdim(y,m))}}
    if(g.y<700||g.y>3700)throw 0;
    G=g;$('#err').textContent='';
  }catch(e){$('#err').textContent=T('bad')}
  render();
}
function evMonths(){const c=$('#ec').value;$('#em').innerHTML=opts(12,1,i=>nm(c,i))}

function render(){
  const PG=$('#cal');PG.lang=LOC;PG.dir=RTL.includes(LOC.slice(0,2))?'rtl':'ltr';
  document.title=T('n')+' | دین صلح و نور احمدی';
  $('#ecl').textContent=T('cal');
  document.querySelectorAll('[data-i]').forEach(el=>el.textContent=T(el.dataset.i));
  const td=nowG();
  clockNums();
  $('#tabs').innerHTML=['s','g','l'].map(c=>`<button class="cal-btn cal-small ${mode==c?'cal-btn-gold':'cal-btn-outline'}" data-m="${c}" aria-pressed="${mode==c}">${T(c)}</button>`).join('');
  fields();
  const ec=$('#ec').value||'g';
  $('#ec').innerHTML=['s','g','l'].map(c=>`<option value="${c}"${c==ec?' selected':''}>${T(c)}</option>`).join('');
  const em=$('#em').value;evMonths();if(em)$('#em').value=em;
  $('#res').innerHTML=box(G);
  const k=G.y+'-'+G.m+'-'+G.d;
  if(MSK!==k){MSK=k;const J=toJ(G);MS={y:J.y,m:J.m}}
  $('#ms').innerHTML=opts(12,MS.m,i=>nm('s',i,MS.y));
  $('#mTitle').textContent=T('mev')+' '+nm('s',MS.m,MS.y);
  const items=[];
  for(let d=1;d<=jdim(MS.y,MS.m);d++){const g=fromJ({y:MS.y,m:MS.m,d});EV.filter(e=>hit(e,g)).forEach(e=>items.push(`<li><span>${esc(e.t)}</span><small><bdi>${num(d)} ${nm('s',MS.m,MS.y)}</bdi></small></li>`))}
  $('#mList').innerHTML=items.length?items.join(''):`<li class="cal-muted">${T('none')}</li>`;
  const today=EV.filter(e=>hit(e,G));
  $('#onList').innerHTML=today.length?today.map(e=>`<li>${esc(e.t)}</li>`).join(''):`<li class="cal-muted">${T('none')}</li>`;
  $('#evList').innerHTML=EV.length?EV.map(e=>`<li><span>${esc(e.t)}<small><bdi>${num(e.d)} ${nm(e.c,e.m,e.y)}${e.y?' '+num(e.y):''}</bdi> ${e.y?'':'· '+T('every')} (${T(e.c)})</small></span><button class="cal-x" data-del="${e.id}">${T('del')}</button></li>`).join(''):`<li class="cal-muted">${T('empty')}</li>`;
  if(!$('#dy').value)$('#dy').value=G.y;
}

/* ===== ساخت و دانلود تقویم (ICS) ===== */
function makeICS(yr){
  const useEv=$('#dev').checked,useLab=$('#dlab').checked,p=n=>String(n).padStart(2,'0');
  const ds=g=>''+g.y+p(g.m)+p(g.d),ics=s=>String(s).replace(/[\\;,]/g,'\\$&').replace(/\n/g,'\\n');
  const stamp=new Date().toISOString().replace(/[-:]|\.\d+/g,''),out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Divine Just State//Calendar//EN','CALSCALE:GREGORIAN','X-WR-CALNAME:'+ics(T('n'))];
  let k=0;
  for(let m=1;m<=12;m++)for(let d=1;d<=gdim(yr,m);d++){
    const g={y:yr,m,d},n=new Date(dt(g).getTime()+864e5),nx=ds({y:n.getUTCFullYear(),m:n.getUTCMonth()+1,d:n.getUTCDate()});
    const add=s=>out.push('BEGIN:VEVENT','UID:'+ds(g)+'-'+(k++)+'@divinejuststate','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+ds(g),'DTEND;VALUE=DATE:'+nx,'SUMMARY:'+ics(s),'TRANSP:TRANSPARENT','END:VEVENT');
    if(useLab){const J=toJ(g),Lu=toL(g);add(`${num(J.d)} ${nm('s',J.m,J.y)} ${num(J.y)} | ${num(Lu.d)} ${nm('l',Lu.m)} ${num(Lu.y)}`)}
    if(useEv)EV.filter(e=>hit(e,g)).forEach(e=>add(e.t));
  }
  out.push('END:VCALENDAR');
  return out.map(l=>l.length>25?l.match(/[\s\S]{1,25}/gu).join('\r\n '):l).join('\r\n')+'\r\n';
}

/* ===== ساعت آنالوگ و دیجیتال (بر اساس ساعت دستگاه کاربر) ===== */
const rm=matchMedia('(prefers-reduced-motion:reduce)');
let ck='',today0=nowG();
(function buildDial(){
  let h='';
  for(let i=0;i<60;i++)h+=`<i class="cal-tick${i%5?'':' cal-major'}" style="transform:rotate(${i*6}deg)"></i>`;
  for(let i=1;i<=12;i++){const a=i*Math.PI/6;h+=`<span class="cal-number" data-n="${i}" style="left:${(50+34.5*Math.sin(a)).toFixed(2)}%;top:${(50-34.5*Math.cos(a)).toFixed(2)}%"></span>`}
  $('#clock').insertAdjacentHTML('afterbegin',h);
})();
const clockNums=()=>document.querySelectorAll('.cal-number').forEach(e=>e.textContent=e.dataset.n);
function tick(){
  const n=new Date(),s=n.getSeconds()+(rm.matches?0:n.getMilliseconds()/1000),m=n.getMinutes()+s/60,h=n.getHours()%12+m/60;
  $('#hs').style.transform=`rotate(${s*6}deg)`;$('#hm').style.transform=`rotate(${m*6}deg)`;$('#hh').style.transform=`rotate(${h*30}deg)`;
  const hr=n.getHours(),k=n.getSeconds()+'|'+n.getMinutes()+'|'+hr+'|'+LOC;
  if(k!==ck){
    ck=k;
    $('#digital').innerHTML=`${hr%12||12}:${String(n.getMinutes()).padStart(2,'0')}<small>:${String(n.getSeconds()).padStart(2,'0')} ${hr<12?'AM':'PM'}</small>`;
    const t=nowG();
    if(t.d!==today0.d||t.m!==today0.m||t.y!==today0.y){ // عوض شدن روز: اگر باکس تاریخ امروز را نشان می‌داد، به‌روز شود
      if(G.y==today0.y&&G.m==today0.m&&G.d==today0.d)G=t;
      today0=t;render();
    }
  }
  requestAnimationFrame(tick);
}
const showRes=()=>$('#res').scrollIntoView({behavior:rm.matches?'auto':'smooth',block:'start'});
const goRes=()=>{apply();if(!$('#err').textContent)showRes()};

/* ===== رویدادها ===== */
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.m){mode=b.dataset.m;render()}
  else if(b.id=='go')goRes();
  else if(b.id=='now'){G=nowG();$('#err').textContent='';render();showRes()}
  else if(b.dataset.del){EV=EV.filter(x=>x.id!=b.dataset.del);sv();render()}
  else if(b.id=='add'){
    const t=$('#et').value.trim(),d=+$('#ed').value,y=+$('#ey').value||0,c=$('#ec').value,m=+$('#em').value;
    if(!t||!(d>=1&&d<=31))return $('#et').focus();
    EV.push({id:Date.now(),t,c,m,d,y});sv();$('#et').value='';$('#ey').value='';render();
  }else if(b.id=='dlbtn'){
    const yr=+$('#dy').value;if(!(yr>=700&&yr<=3700))return $('#dy').focus();
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([makeICS(yr)],{type:'text/calendar;charset=utf-8'}));
    a.download='divine-just-state-'+yr+'.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
});
$('#fy').addEventListener('keydown',e=>{if(e.key=='Enter')goRes()});
$('#ec').addEventListener('change',evMonths);
$('#ms').addEventListener('change',e=>{MS.m=+e.target.value;render()});
$('#lang').addEventListener('change',e=>{UI=LOC=e.target.value;try{localStorage.setItem('djs-lang',UI)}catch(x){}render()});

(function init(){
  const d=detect();UI=d.ui;LOC=d.loc;G=nowG();EV=ld();
  $('#lang').innerHTML=Object.entries(LANGS).map(([k,v])=>`<option value="${k}"${k==UI?' selected':''}>${v}</option>`).join('');
  render();requestAnimationFrame(tick);
})();
