document.addEventListener('contextmenu',function(e){if(e.target.tagName!=='INPUT'&&e.target.tagName!=='TEXTAREA')e.preventDefault();});
document.addEventListener('dragstart',function(e){e.preventDefault();});
const WA_NUMBER='201060121682';
const SB_URL='https://lbqgugoogcokmokdbyqx.supabase.co';
const SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxicWd1Z29vZ2Nva21va2RieXF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyNTY4MzEsImV4cCI6MjExMTgzMjgzMX0.-nrfx9d1TfE791si4eEamNhMmemyd1t6DRVM65723Hc';
let sbPlans=[],sbPayments=[],selectedPlan=null;
async function sbGet(table){
  try{
    const r=await fetch(SB_URL+'/rest/v1/'+table,{headers:{'apikey':SB_KEY}});
    if(!r.ok)throw new Error('HTTP '+r.status);
    return await r.json();
  }catch(e){
    console.error('sbGet('+table+') failed:',e);
    return [];
  }
}




const CATS=[{id:'all',name:'الكل',name_en:'All'}]; // filled from the catalog

const TOOLS=[]; // filled from the catalog

const PAYMENTS=[
  {id:'vodafone_cash',name:'Vodafone Cash',icon:'&#9742;',logo:'img/pay/vodafone_cash.png'},
  {id:'instapay',name:'instapay',icon:'&#9875;',logo:'img/pay/instapay.png'},
  {id:'mobaynes',name:'Binance',icon:'&#11044;',logo:'img/pay/mobaynes.png'}
];

let selectedTool=null,selectedPay=null,activeCat='all',senderVal='',proofFile=null,proofUrl='',sending=false;
let toolAccountType='';
// ---------- what each plan needs from the customer (order_needs table): the answers go with the order ----------
let NEEDS={},toolData={};
const DATA_FIELDS={
  user:{ar:'اسم المستخدم (Username)',en:'Username',ph:'username',ok:/^[^<>\n]{2,80}$/,bad:['اكتب اليوزر نيم','Enter the username']},
  email:{ar:'الإيميل',en:'Email',ph:'name@gmail.com',type:'email',ok:/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/,bad:['اكتب إيميل صحيح','Enter a valid email']},
  semail:{ar:'الإيميل أو السيريال المسجّل على الأداة',en:'Email or serial registered on the tool',ph:'name@gmail.com',ok:/^[^\s<>]{4,120}$/,bad:['اكتب الإيميل أو السيريال','Enter the email or the serial']},
  pass:{ar:'الباسورد',en:'Password',ph:'••••••••',ok:/^[^\n]{4,80}$/,bad:['الباسورد 4 حروف أو أكتر','Password: 4 characters or more'],secret:1},
  serial:{ar:'السيريال (SN)',en:'Serial number (SN)',ph:'SN',ok:/^[A-Za-z0-9-]{4,40}$/,bad:['اكتب السيريال بحروف إنجليزي وأرقام','Enter the serial number'],tight:1},
  imei:{ar:'الـ IMEI أو السيريال',en:'IMEI or serial number',ph:'35xxxxxxxxxxxxx',ok:/^[A-Za-z0-9]{8,20}$/,bad:['اكتب الـ IMEI أو السيريال صح','Enter a valid IMEI or serial'],tight:1},
  uvid:{ar:'UltraViewer ID',en:'UltraViewer ID',ph:'12 345 678',mode:'numeric',ok:/^\d{6,12}$/,bad:['الـ ID أرقام بس','The ID is digits only'],tight:1},
  uvpass:{ar:'باسورد UltraViewer',en:'UltraViewer password',ph:'1234',ok:/^[^\s<>]{2,40}$/,bad:['اكتب باسورد UltraViewer','Enter the UltraViewer password'],secret:1},
  phone:{ar:'رقم الواتساب',en:'WhatsApp number',ph:'01xxxxxxxxx',mode:'tel',ok:/^\+?\d{8,15}$/,bad:['اكتب رقم واتساب صحيح','Enter a valid WhatsApp number'],tight:1},
  login:{ar:'اليوزر أو الإيميل',en:'Username or email',ph:'username'},
  lock:{ar:'كود القفل (Lock Code)',en:'Lock code',ph:'Lock code'},
  player:{ar:'الـ ID بتاعك في اللعبة',en:'Your player ID',ph:'123456789'},
  link:{ar:'اللينك',en:'Link',ph:'https://'},
  tg:{ar:'يوزر أو رقم تليجرام',en:'Telegram username or number',ph:'@username'},
  country:{ar:'البلد',en:'Country',ph:'Egypt'},
  domain:{ar:'الدومين',en:'Domain name',ph:'example.com'},
  qty:{ar:'الكمية',en:'Quantity',ph:'1',mode:'numeric',ok:/^[1-9]\d{0,5}$/,bad:['اكتب رقم','Enter a number']},
  imei1:{ar:'IMEI 1',en:'IMEI 1',ph:'35…',tight:1},imei2:{ar:'IMEI 2',en:'IMEI 2',ph:'35…',tight:1},
  note:{ar:'ملاحظات',en:'Notes',ph:''}
};
// a field we do not know is shown with the supplier's own name for it
const dataField=k=>{const f=DATA_FIELDS[k]||{ar:window.svcTr&&window.svcTr.f[k]||k,en:k,ph:'',secret:/pass/i.test(k)};if(!f.ok){f.ok=/^[^<>\n]{1,300}$/;f.bad=['اكتب البيان ده','Fill this in'];}return f;};
const NEED_UNLOCK={need:['user','email'],account:'ask'};
async function loadNeeds(){try{const r=await fetch(ACCOUNT_SB_URL+'/rest/v1/order_needs?select=plan_id,need,account',{headers:{apikey:ACCOUNT_SB_KEY}});if(r.ok)(await r.json()).forEach(n=>{NEEDS[n.plan_id]={need:n.need.filter(k=>DATA_FIELDS[k]),account:n.account};});}catch(e){}}
function planNeed(plan,tool){
  plan=plan||selectedPlan;tool=tool||selectedTool;if(!plan||!tool)return null;
  if(plan.svc)return plan.need;
  if(NEEDS[plan.id])return NEEDS[plan.id];
  // the list could not be read: the Unlock Tool activations ask anyway
  return tool.id==='unlocktool'&&!/ساع|hour/i.test((plan.duration_ar||'')+' '+(plan.duration_en||''))?NEED_UNLOCK:null;
}
const dataClean=(k,v)=>{v=String(v||'').trim();return dataField(k).tight?v.replace(/\s/g,''):v;};
const dataOk=(k,v)=>dataField(k).ok.test(dataClean(k,v));
const dataName=(k,ar)=>dataField(k)[ar?'ar':'en'];
const dataSkip=(n,k)=>!!(n.opt&&n.opt.includes(k))&&!String(toolData[k]||'').trim();   // optional and left empty
// only what this plan asks for; passwords are left out of anything that is sent as text
function needData(){const n=planNeed(),o={};if(n)n.need.forEach(k=>{if(dataOk(k,toolData[k]))o[k]=dataClean(k,toolData[k]);});return o;}
function dataLines(){const o=needData();return (toolAccountType?'🔑 *نوع الحساب:* '+(toolAccountType==='new'?'حساب جديد':'تجديد')+'\n':'')+Object.keys(o).filter(k=>!dataField(k).secret).map(k=>'🧩 *'+dataName(k,true)+':* '+o[k]+'\n').join('');}
// what to tell the customer above the fields
function dataHint(n,type,ar){
  const T=(a,e)=>ar?a:e,has=k=>n.need.includes(k);
  if(has('uvid'))return T('الأداة بتتوصل على جهازك عن بُعد. افتح برنامج UltraViewer على الكمبيوتر واكتب الـ ID والباسورد اللي ظاهرين فيه، وسيبه مفتوح لحد ما نوصّلك: الباسورد بيتغير لو قفلته.','The tool is connected on your computer remotely. Open UltraViewer, copy its ID and password here, and keep it open until we connect: the password changes when you close it.');
  if(n.svc&&has('pass'))return T('اكتب بيانات حسابك على الأداة. لو بتعمل حساب جديد، اختار باسورد جديد مش باسورد إيميلك. الباسورد بيتمسح من عندنا بعد التسليم.','Write your account details on the tool. For a new account choose a new password, not your email password. We erase it after delivery.');
  if(n.svc&&has('player'))return T('اكتب الـ ID من جوه اللعبة وراجعه كويس: الشحن بينزل عليه ومش بيرجع.','Copy your ID from inside the game and check it: the top-up goes to it and cannot be taken back.');
  if(n.svc&&!n.need.some(k=>['user','email','semail','login','serial','imei','phone'].includes(k)))return T('اكتب البيانات دي وراجعها كويس: التنفيذ بيتم عليها.','Fill these in and check them: the service is done on them.');
  if(n.account==='new')return T('اختار بيانات حسابك الجديد على الأداة. الباسورد يكون جديد، مش باسورد إيميلك أو أي موقع تاني، وبيتمسح من عندنا بعد التسليم.','Choose the details of your new tool account. Use a new password, not your email password. We erase it after delivery.');
  if(type==='new')return T('سجّل حساب جديد على موقع الأداة الأول، وبعدها اكتب هنا نفس البيانات اللي سجّلت بيها.','Register on the tool website first, then write the same details here.');
  if(has('serial')&&has('email'))return T('اكتب سيريال البوكس زي ما البرنامج بيعرضه بالظبط، والإيميل المسجّل على الأداة.','Write the box serial exactly as the software shows it, and the email registered on the tool.');
  if(has('serial'))return T('اكتب السيريال من الجهاز نفسه وراجعه كويس: التنفيذ بيتم على الرقم ده. هتلاقيه في إعدادات الجهاز أو على العلبة.','Copy the serial number from the device and check it: the service is done on this number. It is in the device settings or on the box.');
  if(has('imei'))return T('اكتب الرقم من الجهاز نفسه وراجعه كويس. اطلب \u2066*#06#\u2069 والـ IMEI هيظهرلك، أو هات السيريال من الإعدادات.','Copy the number from the device and check it. Dial *#06# to see the IMEI, or find the serial number in the settings.');
  if(has('phone'))return T('التفعيل بيتم معاك على واتساب، فاكتب رقم شغال عليه.','The activation is done with you on WhatsApp, so write a number that uses it.');
  return T('اكتب البيانات زي ما هي مسجّلة على الأداة بالظبط، لأن التفعيل بينزل عليها.','Write the details exactly as registered on the tool: the activation goes to that account.');
}
function dataForm(ar){
  const n=planNeed(),reg=TOOL_LINKS[selectedTool.id]&&TOOL_LINKS[selectedTool.id].register,isNew=toolAccountType==='new';
  return '<div class="account-renew-form data-form"><p>'+dataHint(n,toolAccountType,ar)+'</p>'
    +(reg&&(isNew||n.account==='have')?'<a class="ac-register-btn" href="'+atob(reg)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">👤 '+(isNew?(ar?'سجّل على موقع الأداة':'Register on the tool website'):(ar?'ما عندكش حساب؟ سجّل من هنا':'No account? Register here'))+'</a>':'')
    +n.need.map((k,i)=>{const f=dataField(k);return '<div class="ac-field"><label class="field-label" for="df_'+i+'">'+_esc(dataName(k,ar))+(n.opt&&n.opt.includes(k)?' <small>'+(ar?'(اختياري)':'(optional)')+'</small>':'')+'</label><input id="df_'+i+'" data-k="'+_esc(k)+'" type="'+(f.type||'text')+'" class="field-input" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false"'+(f.mode?' inputmode="'+f.mode+'"':'')+' maxlength="300" placeholder="'+f.ph+'" value="'+accountEsc(toolData[k]||'')+'" oninput="toolData[this.dataset.k]=this.value;this.parentNode.querySelector(\'.field-err\').textContent=\'\'" onclick="event.stopPropagation()"><small class="field-err"></small></div>';}).join('')
    +'<div class="sel-confirm">'+ringHtml("event.stopPropagation();if(dataCheck())ringThen(this,'confirmAccountStep')",ar?'تأكيد البيانات':'Confirm details','','&#10003;')+'</div></div>';
}
let discountCode='',discountAmount=0,discountValid=false,discountChecking=false;
let activeOffer=null;
// account balance: a signed-in customer can pay all or part of the order from it (the server takes it under a row lock)
let useBal=false,myBal=null,myBalLoading=false;
function loadMyBalance(force){
  if(!accountSession||!accountSession.user_id||myBalLoading||(myBal!=null&&!force))return;
  myBalLoading=true;
  accountToken().then(function(t){return accountRest('customer_profiles?user_id=eq.'+encodeURIComponent(accountSession.user_id)+'&select=balance',t);})
    .then(function(r){myBal=Number(r&&r[0]&&r[0].balance)||0;})
    .catch(function(){myBal=0;})
    .finally(function(){myBalLoading=false;if(selectedTool&&(stage==='pay'||stage==='details')&&!orderSuccess)renderModal();});
}
// how much of the order the balance pays, and whether it pays all of it
function balUse(){if(!useBal||!accountSession||!(myBal>0))return 0;return Math.min(myBal,getDiscountedPrice());}
function balFull(){const p=getDiscountedPrice();return !!(useBal&&accountSession&&p>0&&myBal!=null&&myBal>=p);}
function balPay(){return {id:'balance',name:currentLang==='ar'?'رصيد الحساب':'Account balance'};}
function toggleBal(){useBal=!useBal;if(!useBal&&selectedPay&&selectedPay.id==='balance')selectedPay=null;resetOrderState();renderModal();}
// ---------- an order placed for someone else from a signed-in device ----------
// It is sent without the account, so it never shows in "my account"; paying from the balance is always one's own order.
let forCustomer=false;try{forCustomer=sessionStorage.getItem('alalmie_for_customer')==='1';}catch(e){}
function asCustomer(){return forCustomer&&!!accountSession&&!(balUse()>0);}
function setForCustomer(on,btn){
  forCustomer=on;try{sessionStorage.setItem('alalmie_for_customer',on?'1':'0');}catch(e){}
  const w=btn.closest('.who-for');w.querySelectorAll('button').forEach((b,i)=>{const x=(i===1)===on;b.classList.toggle('on',x);b.setAttribute('aria-pressed',x);});w.querySelector('p').hidden=!on;
}
function whoBlock(ar){
  if(!accountSession||balUse()>0)return '';
  const b=(on,ic,t,s)=>'<button type="button" class="'+(forCustomer===on?'on':'')+'" aria-pressed="'+(forCustomer===on)+'" onclick="event.stopPropagation();setForCustomer('+on+',this)"><b>'+ic+' '+t+'</b><small>'+s+'</small></button>';
  return '<div class="who-for" role="group" aria-label="'+(ar?'الطلب ده لمين؟':'Who is this order for?')+'"><span>'+(ar?'الطلب ده لمين؟':'Who is this order for?')+'</span><div>'
    +b(false,'👤',ar?'ليا':'Me',ar?'يتسجل في حسابي':'Saved in my account')+b(true,'👥',ar?'لزبون':'A customer',ar?'من غير حسابي':'Not in my account')
    +'</div><p'+(forCustomer?'':' hidden')+'>'+(ar?'مش هيظهر في «حسابي». بعد التأكيد ادّي الزبون رقم الطلب عشان يتابع بيه.':'It will not show in your account. Give the customer the order number to track it.')+'</p></div>';
}
function balCard(ar){
  if(!accountSession||!(getDiscountedPrice()>0))return '';
  if(myBal==null){loadMyBalance();return `<div class="bal-card bal-wait">${ar?'💰 جاري تحميل رصيدك...':'💰 Loading your balance...'}</div>`;}
  if(!(myBal>0))return '';
  const cur=ar?' ج.م':' EGP',u=balUse(),rest=Math.max(0,getDiscountedPrice()-u);
  const note=useBal?(balFull()?(ar?'رصيدك مكفي للطلب كله — مش محتاج تحوّل أي حاجة.':'Your balance covers the whole order — no transfer needed.'):(ar?'هيتخصم '+fmtEgp(u)+cur+' من رصيدك، والباقي '+fmtEgp(rest)+cur+' تدفعه بطريقة من دول.':fmtEgp(u)+cur+' from your balance; pay the remaining '+fmtEgp(rest)+cur+' with one of these methods.')):'';
  return `<div class="bal-card${useBal?' on':''}"><div class="bal-top"><span>💰 ${ar?'رصيد حسابك':'Your balance'}</span><b>${fmtEgp(myBal)}${cur}</b></div><button type="button" class="bal-btn" onclick="event.stopPropagation();toggleBal()">${useBal?(ar?'✓ هيتخصم من رصيدك — إلغاء':'✓ Paying from balance — cancel'):(ar?'خصم من رصيد الحساب':'Pay from account balance')}</button>${note?`<div class="bal-note">${note}</div>`:''}</div>`;
}
// true when the offer was picked from the duration list (normal flow, plan step stays);
// false when it came from the offers page / banner (short flow without the plan step)
let offerViaPlan=false;
function offerFlow(){return !!activeOffer&&!offerViaPlan;}
// the live offer on one plan, if any (two live offers on one plan -> the cheaper one)
function planOffer(p){
  if(!p||typeof OFFERS==='undefined'||!OFFERS.length)return null;
  const now=new Date();let best=null;
  OFFERS.forEach(o=>{if(o.plan_id!==p.id||(o.expires_at&&new Date(o.expires_at)<=now))return;if(!best||Number(o.offer_price)<Number(best.offer_price))best=o;});
  return best;
}
// live offers, one per plan (the cheaper one when a plan has two)
function liveOffersByPlan(){
  if(typeof OFFERS==='undefined')return [];
  const seen={},out=[];
  OFFERS.forEach(o=>{if(seen[o.plan_id])return;const b=planOffer({id:o.plan_id});if(b){seen[o.plan_id]=1;out.push(b);}});
  return out;
}
function hasRegisterLink(id){return !!(TOOL_LINKS[id]&&TOOL_LINKS[id].register);}
function needsAccountStage(){return !!planNeed();}
async function applyDiscount(){
  const ar=currentLang==='ar';
  const code=discountCode.trim().toUpperCase();
  if(!code){toast(ar?'اكتب كود الخصم':'Enter discount code');return;}
  discountChecking=true;renderModal();
  try{
    const r=await fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/check_discount',{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_code:code})});
    if(!r.ok)throw new Error('check '+r.status);
    const dc=await r.json();
    if(!dc||!dc.ok){
      discountValid=false;discountAmount=0;discountChecking=false;renderModal();
      toast(dc&&dc.reason==='expired'?(ar?'الكود منتهي':'Code expired'):dc&&dc.reason==='used'?(ar?'الكود استُخدم الحد الأقصى':'Code usage limit reached'):(ar?'الكود مش صحيح أو منتهي':'Invalid or expired code'));return;
    }
    discountAmount=Number(dc.amount)||0;
    discountValid=true;discountChecking=false;renderModal();
    toast(ar?'تم تطبيق الخصم ✓':'Discount applied ✓');
  }catch(e){discountChecking=false;renderModal();toast(ar?'مشكلة في التحقق من الكود':'Error checking code');}
}
function removeDiscount(){discountCode='';discountAmount=0;discountValid=false;renderModal();}
function discountHtml(ar){return `<div class="discount-card">${discountValid?`<div class="discount-applied"><div class="da-top"><span class="da-icon">🎟️</span><span class="da-text">${ar?'كود الخصم':'Discount code'}: <b>${accountEsc(discountCode)}</b></span><button type="button" class="discount-rm" onclick="event.stopPropagation();removeDiscount()">✕</button></div><div class="da-row"><span>${ar?'خصم':'Discount'}</span><span class="da-minus">-${fmtEgp(discountAmount)} ${ar?'ج.م':'EGP'}</span></div><div class="da-row da-total"><span>${ar?'الإجمالي':'Total'}</span><span>${fmtEgp(getDiscountedPrice())} ${ar?'ج.م':'EGP'}</span></div>`:`<div class="dc-input-wrap"><span class="dc-icon">🎟️</span><input type="text" class="dc-input" value="${(discountCode||'').replace(/"/g,'&quot;')}" placeholder="${ar?'عندك كود خصم؟':'Have a discount code?'}" oninput="discountCode=this.value" onclick="event.stopPropagation()" dir="ltr"><button type="button" class="dc-btn${discountChecking?' dc-loading':''}" onclick="event.stopPropagation();applyDiscount()" ${discountChecking?'disabled':''}>${discountChecking?'…':(ar?'تطبيق':'Apply')}</button></div>`}</div>`;}
function getDiscountedPrice(){
  if(!selectedPlan||!selectedPlan.price)return 0;
  const p=activeOffer?Number(activeOffer.offer_price):Number(selectedPlan.price);
  return discountValid&&discountAmount>0?Math.max(0,p-discountAmount):p;
}
function getDisplayPrice(){
  if(!selectedPlan)return null;
  return activeOffer?Number(activeOffer.offer_price):Number(selectedPlan.price);
}

// بيانات الدفع لكل طريقة — املا الأرقام/العناوين الحقيقية هنا
const PAY_INFO_EN={
  vodafone_cash:'📱 Number: 01060121682\nName: يوسف ع ع ع ع',
  instapay:'📱 Number: 01060121682\nName: يوسف ع ع ع ع',
  mobaynes:'🆔 Binance ID: 1101700094\n👤 Username: Youssef_alalmie'
};
const PAY_HINT={
  vodafone_cash:'⚠️ اكتب الرقم اللي حولت منه',
  instapay:'⚠️ اكتب اسم اليوزر نيم اللي حولت منه',
  mobaynes:'⚠️ اكتب اسم اليوزر نيم اللي حولت منه'
};
const RENT_POLICY={
  ar:{title:'تنبيه هام جداً: سياسة تأجير الأدوات',body:'نحن نوفر لك الأداة (Tool) لتوفير تكلفتها الباهظة عليك، لكننا لسنا مسؤولين عن نجاح العملية على الهاتف. أنت "الفني" وأنت المسؤول عن تشخيص العطل وطريقة الحل.'},
  en:{title:'Important notice: Tool rental policy',body:'We provide the tool so you don\'t have to pay its high cost, but we are not responsible for the success of the operation on the phone. You are the technician and you are responsible for diagnosing the fault and the solution.'}
};
const PAY_COPY={vodafone_cash:'01060121682',instapay:'01060121682',mobaynes:'1101700094'};
const PAY_INFO={
  vodafone_cash:'📱 الرقم: 01060121682\nالاسم: يوسف ع ع ع ع',
  instapay:'📱 الرقم: 01060121682\nالاسم: يوسف ع ع ع ع',
  mobaynes:'🆔 Binance ID: 1101700094\n👤 Username: Youssef_alalmie'
};

let _toastTimer=null;
function toast(msg,variant){
  const t=document.getElementById('toast');
  const good=variant===true||/✓/.test(msg);
  t.textContent=msg;
  t.className='toast';
  if(good)t.classList.add('ok');
  else if(typeof variant==='string')t.classList.add(variant);
  t.classList.add('on');
  clearTimeout(_toastTimer);
  _toastTimer=setTimeout(()=>t.classList.remove('on'),2800);
  if(!good&&typeof playError==='function')playError();
}

// a category tab with no tools in it is not shown ("all" always is)
function _catHasTools(c){
  if(c.id==='all'||!TOOLS.length)return true;
  if(c.id==='unlock')return TOOLS.some(t=>hasHourPlan(t.name));
  return TOOLS.some(t=>t.cat===c.id);
}
function _catsShown(){
  const L=CATS.filter(_catHasTools);
  if(!L.some(c=>c.id===activeCat))activeCat='all';
  return L;
}
function renderCats(){
  document.getElementById('catTabs').innerHTML=_catsShown().map(c=>
    `<div class="cat-tab${c.id===activeCat?' active':''}" onclick="setCat('${c.id}')">${c.name}</div>`
  ).join('');
}
function setCat(id){activeCat=id;if(currentLang==='en'&&typeof renderCatsLang==='function')renderCatsLang();else renderCats();filterTools()}

const HOUR_RE=/ساعة|ساعه|ساعات|يوم|أيام|ايام|hour|day/i;
const isShort=p=>p.svc?p.rent:HOUR_RE.test((p.duration_ar||'')+' '+(p.duration_en||''));
function hasHourPlan(name){
  return getPlansAllRaw(name).some(isShort);
}

function _toolMatches(t,q,nq){
  if(t.name.toLowerCase().includes(q))return true;
  if(nq.length<2)return false;
  if(_botNorm(t.name).includes(nq)||(BOT_TOOL_AR[t.id]||[]).some(a=>_botNorm(a).includes(nq))||(!t.sup&&_botToolPos(nq,t)>=0))return true;
  if(t.sup&&nq.length>2&&svcAr(t).includes(nq))return true;
  if(nq.length<3||/^\d+$/.test(nq))return false;
  return getPlansAllRaw(t.name).some(p=>(p._n=p._n||_botNorm([p.duration_ar,p.duration_en,p.short_ar,p.short_en,p.note_ar,p.svc?p.note_en:''].filter(Boolean).join(' '))).includes(nq));
}
// Arabic names people search with, for the supplier's tools
const SVC_AR=[[/pubg/i,'ببجي بابجي شدات'],[/free fire/i,'فري فاير جواهر'],[/ludo/i,'لودو يلا لودو'],[/jawaker/i,'جواكر'],[/minecraft/i,'ماين كرافت ماينكرافت'],[/roblox/i,'روبلوكس'],[/itunes/i,'ايتونز ابل كارت كروت'],[/google play/i,'جوجل بلاي كارت كروت'],[/playstation/i,'بلايستيشن بلاي ستيشن سوني'],[/steam/i,'ستيم'],[/razer/i,'ريزر جولد'],[/netflix/i,'نتفليكس نتفلكس'],[/shahid/i,'شاهد'],[/watch it/i,'واتش ات'],[/disney/i,'ديزني'],[/youtube/i,'يوتيوب'],[/tiktok/i,'تيك توك عملات'],[/telegram/i,'تليجرام تلجرام نجوم بريميوم'],[/windows/i,'ويندوز'],[/office/i,'اوفيس'],[/kaspersky|avast/i,'انتي فيرس كاسبر'],[/vpn/i,'في بي ان'],[/capcut/i,'كاب كت'],[/chat\.?gpt/i,'شات جي بي تي'],[/gemini/i,'جيميناي'],[/adobe/i,'ادوبي فوتوشوب'],[/starlink/i,'ستارلينك'],[/imei|apple check|gsx|status/i,'فحص ايمي سيريال'],[/xiaomi|\bmi\b/i,'شاومي'],[/samsung/i,'سامسونج'],[/apple/i,'ابل ايفون'],[/huawei/i,'هواوي'],[/honor/i,'هونر'],[/octoplus/i,'اوكتوبلس'],[/hydra/i,'هيدرا'],[/infinity/i,'انفينتي'],[/griffin/i,'جريفين'],[/halabtech|firmware|files/i,'فلاشات فيرموير حلب تك'],[/schematic|zxw|dzkj|borneo/i,'مخططات سكيماتك']];
const svcAr=t=>t._ar=t._ar||_botNorm(SVC_AR.filter(x=>x[0].test(t.name)).map(x=>x[1]).join(' ')+' '+((svcSec(t.cat)||[])[1]||''));
function getFiltered(){
  const q=document.getElementById('searchInput').value.trim().toLowerCase(),nq=q?_botNorm(q):'';
  return TOOLS.filter(t=>{
    if(activeCat==='unlock'){
      if(!hasHourPlan(t.name))return false;
    }else if(activeCat!=='all'&&t.cat!==activeCat)return false;
    if(q&&!_toolMatches(t,q,nq))return false;
    return true;
  });
}

let currentLang = localStorage.getItem('alalmie_lang') || 'ar';
let OFFERS=[],_offersLoaded=false; // up here because the kept copy of the tools is drawn while this file is still being read
let sbPlansByTool={},sbLoaded=false;
// preview: ?anim=1 (electric pulse), 2 (bounce), 3 (flip), 4 (cascade)
const ANIM=new URLSearchParams(location.search).get('anim')||'1';
let justAnim=null;
let pendingOrderId=null,codeVal='';
let accountSession=null;
// ---- data from the admin panel (Supabase) ----
function _nk(n){return String(n||'').trim().toLowerCase().replace(/\s+/g,' ');}
function _js(v){return _esc(JSON.stringify(String(v??'')));} // a value inside onclick="f(...)"
function _esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
// ---- catalog: categories, tools, plans and logos all come from the admin panel (Supabase catalog_* tables) ----
const CATALOG_CACHE='alalmie_catalog_v1';
const CATALOG_Q=[ // keep in sync with the early request in index.html
  'catalog_categories?select=key,name_ar,name_en,sort_order,active&active=eq.true&order=sort_order',
  'catalog_tools?select=id,key,name,category_key,logo_url,logo_text,logo_bg,sort_order,active&active=eq.true&order=sort_order',
  'catalog_plans?select=id,tool_id,duration_ar,duration_en,short_ar,short_en,note_ar,note_en,price,usd,usd_unit,sort_order,active&active=eq.true&order=sort_order'
];
let _catalogReadyRes;const catalogReady=new Promise(r=>_catalogReadyRes=r); // resolves once tools are on screen (or loading gave up)
// plans used for a tool's "from" price: per-unit plans (usd_unit set, e.g. Credits) only when there is nothing else
function _fromPlans(plans){
  const priced=plans.filter(p=>p.price!=null);
  const whole=priced.filter(p=>!p.usdUnit);
  return whole.length?whole:priced;
}
function toolIcHtml(t){
  if(t.logo)return `<img class="tool-ic" src="${_esc(t.logo)}" alt="${_esc(t.name)}" loading="lazy" decoding="async">`;
  if(t.logoText)return `<div class="tool-ic-emoji" style="background:${_esc(t.logoBg||'#7C4DFF')};color:#fff;font-weight:800;font-size:15px;display:flex;align-items:center;justify-content:center">${_esc(t.logoText)}</div>`;
  if(t.sup)return `<div class="tool-ic-emoji tool-mono" style="--h:${(svcSec(t.cat)||[])[3]||262}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SVC_IC[t.cat]||SVC_IC.activation}"/></svg><span dir="ltr">${_esc(svcMono(t.name))}</span></div>`;
  return `<div class="tool-ic-emoji">&#9881;</div>`;
}
function svcMono(n){
  const w=n.replace(/\([^)]*\)/g,' ').replace(/[^A-Za-z0-9.\u0600-\u06ff ]+/g,' ').trim().split(/\s+/).filter(x=>!/^(tools?|the|pro|and|online|service|services)$/i.test(x));
  const a=w[0]||n;return /^[A-Z0-9.]{2,4}$/.test(a)?a:w.length>1?(a[0]+w[1][0]).toUpperCase():a.slice(0,2).toUpperCase();
}
function applyCatalog(data){
  const byOrder=(a,b)=>(a.sort_order||0)-(b.sort_order||0);
  CATS.length=0;CATS.push({id:'all',name:'الكل',name_en:'All'});
  (data.cats||[]).filter(c=>c.active!==false).sort(byOrder)
    .forEach(c=>CATS.push({id:c.key,name:c.name_ar,name_en:c.name_en||''}));
  const toolById={};TOOLS.length=0;
  (data.tools||[]).filter(t=>t.active!==false).sort(byOrder).forEach(t=>{
    toolById[t.id]=t;
    TOOLS.push({id:t.key,name:t.name,cat:t.category_key,logo:t.logo_url||'',logoText:t.logo_text||'',logoBg:t.logo_bg||''});
  });
  sbPlansByTool={};
  (data.plans||[]).filter(p=>p.active!==false).sort(byOrder).forEach(p=>{
    const t=toolById[p.tool_id];if(!t)return;
    const k=_nk(t.name);
    (sbPlansByTool[k]=sbPlansByTool[k]||[]).push({
      id:p.id,duration_ar:p.duration_ar,duration_en:p.duration_en||p.duration_ar,
      short_ar:p.short_ar||undefined,short_en:p.short_en||undefined,
      note_ar:p.note_ar||undefined,note_en:p.note_en||undefined,
      price:p.price!=null?Number(p.price):null,       // empty price = price on WhatsApp
      usd:p.usd!=null?Number(p.usd):null,
      usdUnit:p.usd_unit||undefined,sort_order:p.sort_order
    });
  });
  _catData=data;mergeServices();
  if(activeCat!=='all'&&!CATS.some(c=>c.id===activeCat))activeCat='all';
}
// ---- the supplier's services (orders database, store_services): more plans for the tools above, and more tools in their own sections ----
const SVC_SECS=[['activation','تفعيلات','Activation',262],['box','بوكسات ودونجل','Boxes & dongles',28],['auth','Auth وكريديت','Auth & credits',190],['samsung','سامسونج','Samsung',215],['xiaomi','شاومي','Xiaomi',20],['frp','FRP','FRP',340],['imei','فحص IMEI وفك حسابات','IMEI check & accounts',170],['schematic','مخططات','Schematics',200],['files','ملفات وفيرموير','Files & firmware',45],['apple','آبل','Apple',220],['soft','ويندوز وبرامج','Windows & software',205],['games','شحن ألعاب','Game top-up',130],['gift','كروت هدايا','Gift cards',320],['watch','اشتراكات','Subscriptions',0],['web','سيرفرات ومواقع','Servers & sites',245]];
const SVC_CACHE='alalmie_services_v1';
let SVC=[],_catData=null;
const svcSec=id=>SVC_SECS.find(x=>x[0]===id);
// pictures of the supplier's tools: logos/t/<name>.webp; a name after ":" uses the picture before it, a number after "." is the picture's main colour (hue)
const SVC_LOGO=(()=>{const m={};'053llm_tool.254 adam_tool.206 adobe_creative_cloud.4 ah_xiaomi_tool.38 alseery_unlocker.12 ameer_tool.199 android_auth_tool_aat.114 android_master_tool.198 android_multi_tool_amt.20 android_root_tool_art.147 android_win_tool_awt.123 anonyshu_tool apaunlock.25 apizu_tool.34 apple_check:apple_gsx_check,apple_id_gmail arab_frp_tool.189 arepa_tool.36 ares_pro_tool.160 artemis_unlock_tool auth_flash_pro_aft_pro.259 avast_vpn.28 avengers_box.355 bd_xiaomi_auth_tool.39 bmt_pro_tool.1 capcut_pro cdma_yemen.223 celltool_samsung_kg.24 cerberus_tool_pro cf_tools.212 chat_gpt_subscription cheetah_tool.44 cp_tool.44 dc_unlocker_products_on_infinity deep_unlocker_tool.194 demir_auth_tool device_savior_tool.37 dhru_fusion dinosaur_tool.123 disney_plus.191 dr_fone.216 dzkj_phones_repair_hardware.11 e_gsm_tool.40 eagle_frp_tool.214 easy_auth_tool.353:easy_realme_tool easy_jtag.198 emt_tool.49 evo_tool.204 f_key_tool.188 falcon_frp_tool.220 falcon_multi_tool.2 fast_frp_tool.225 fast_unlocker_pro.202 fastcronjob.244 fck_tool.353 fcl_schematic_wxj_wuxi_nji.358 fd_tool_pro.49 fenix_utility_pro.45 filewale_files.24 flame_auth_tool.263 flex_unlock_tool.201 free_fire_diamonds.45:free_fire_server_global galaxy_multi_tool.19 gapro_tool.350 gawansmirt_unlocker_pro.45 general_unlocker_pro.50 ghost_auth_tool.16 givemerom_files global_auth_tool.18 global_frp_tool_gft.24 global_unlocker_pro.199 golden_unlocker.192 google_ai_gemini.216 google_play_germany.45 google_play_ksa.45 google_play_turkey.45 google_play_uae.4 google_play_uk.45 google_play_usa.218 griffin_unlocker.14 gsm_future_tool.41 gsm_help_tool.169 gsm_oro_kg_tool.40 gsmcode_pro_tools.219 guerra_tool_moto.181 halabtech.232:halabtech_files hcu_dc_phoenix.5 hello_aio_tool.198 hello_firmware_files.215 hunter_unlocker.138 hw_key_tool.155 hxru_oppo_realme_and_oneplus.20 hxru_xiaomi.21 hydra_tool.206 hyper_auth_tool.44 imfc.12 infinity_cm2_dongle.195:infinity_cm2_online,infinity_team_support_renew infinix_tecno_itel_mdm.214 itunes_austria.350 itunes_belgium.51 itunes_canada.5 itunes_finland.214 itunes_france.357 itunes_germany.0 itunes_ireland.28 itunes_italy.355 itunes_ksa.143 itunes_netherlands.355 itunes_spain.44 itunes_turkey.356 itunes_uae.2 itunes_uk.349 itunes_usa jawaker.44 jc_programmer_tool.205 kaspersky_antivirus.171 key_tool.199:unlocker_pro kg_killer_tool.17 kg_pro_tool.201 knox_vanguard.39 knoxwizard.240 lanrui_gzlanrui_hardware_tool.45 lazy_loader.34 lika_tool.356 lords_of_the_fallen.4 ludo_club.44 maant_maintenance_tool.199 md_next.198 mdm_fix_tool.0 mesallah_hardware_tool.206 mg_unlock_pro.164 mg_unlocker.204 mg_unlocker_pro_samsung_kg_bypass.205 mh_unlocker_pro.357 mi_bypass_tool.22 minecraft.104:minecraft_minecoin miui_tool.19 mobile1tech_support_hardware.131 mobilesea_tool.42 moto_key_tool_credits.191 moto_m_tool mr_auth_tool.101 multi_frp_tool.264 multi_unlock_mdm.222 muslim_odin mworker_moto_key_credits.171 nck_box_dongle.181:nck_online_digital netflix_premium.357 nextg_auth_tool nexus_frp_tool.192 nice_unlocker_tool.101 nooox_tool nord_vpn_global.227 nova_fix_tool.44 octoplus_box_dongle.194 octoplus_frp.194 octoplus_full.194 octoplus_huawei.194 octoplus_lg.194 octoplus_samsung.199 office_mac.197:office_windows,office_365 online_frp_tool_oft.22 oplusprologin.5 orion_by_estech_schematic.190 oumsegsm_tool.15 p_ndonymus_tool:pandonymus_pro panda_tool.10 phoenix_service_tool.282 phone_micro_db.207 php_script_by_your_domain.217 pixel_pro_tool.200 pixel_service_tool.45 playstation.214 power_tool_auth.40 pragma_fix_schematics.17 pubg_mobile.206:pubg_mobile_global pubg_mobile_turkey.207 pubg_vietnam.207 pulsar_unlock.170 pure_unlocker_pro.217 q_unlocker_tool.252 qcdma_tool.133 rapid_flash_tool.12 razer_gold_global.124 razer_gold_turkey.356 razer_gold_usa.124 rdpower_tools.358 realme_flash_tool.46:realme_pro_tool,realme_unlock_file_network_11_pro_c33_c3 refoxteam_schematic.177 rft_loader.197 roblox.227 robytech_tool.26 rootmagisk_com_packages.47 rtc_tool.151 s_tool_pro.255 s_tool_xiaomi.201 sam_token_tool.217 samfirmtool_a_i_o.193 samsung_frp_by_imei.231:samsung_sim_unlocker scorpion_tool_pro shahid_tv.163 shell_mdm_tool sky_auth_tool.218 smart_tool_pro.199 soft_5g_tool.39 soul_auth_tool.18 srk_frp_tool.359 srs_auth_tool.357 starlink steam_usa.202 support_arabunlock.198 surfshark_vpn.180 t_tool_pro.35 t_unlock.351 telegram_premium.196:telegram_stars tera_tool.178 the_magic_tool_motorola_unlock.43 tiktok_coins.348 tira_unlocker.203 tmt_pro_tool.21 tojo360.36 tool_emmc_ufs.182 tr_tools_pro.179 tuna_pro_tool.217 turbo_schematics.200 twitch_gift_cards.265 typhon_auth_tool.201 uat_pro_tool.77 ufed.21 uft_tool.195 umt_tool.222 uni_android_tool.78 usb_redirector.236 venom_auth_tool w2r_solutions_schematic.201 watch_it_disney_yango.43 windows_10.206 windows_11.206 windows_old.206 windows_server.206:windows_server_license wireguard_vpn.359 world_link_gsm_tool worldwide_auth_xiaomi.25:sk_xiaomi_auth,mi_24_7_tool,repair_fix_xiaomi_auth_tool,xiaomi_dual_cpid_critical_data_calculate,xyno_mi_flash,xiaomi_account_remove,xiaomi_check xiaomi_avatar_auth_tool.252 xiaomi_best_tool.21 xiaomi_fire_tool_xft.225 xiaomi_flasher_pro.136 xiaomi_king_tool.104 xiaomi_repair_tool_xrt.13 xiaomi_speed_tool.12 xinzhizao_schematics.199 xmi_tool.21 yalla_ludo_diamonds.276:yalla_ludo_gold ycs_drawing_bitmap_schematic.4 youtube_premium.348 z3x.358 z3x_pandora_credits_new_account.208 z3x_samstool_online.358 zhizhen_schematics.50 zxw.221'.split(' ').forEach(x=>{const [n,a]=x.split(':'),f=n.split('.');m[f[0]]=f;(a?a.split(','):[]).forEach(k=>m[k]=f);});return m;})();
const svcLogo=k=>{const f=SVC_LOGO[k.replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40).replace(/_$/,'')];return f?{logo:'logos/t/'+f[0]+'.webp',hue:+f[1]||0}:{logo:''};};
// no picture found: the section's drawing with the tool's letters (drawings: Tabler Icons, MIT)
const SVC_IC={activation:'m16.555 3.843l3.602 3.602a2.877 2.877 0 0 1 0 4.069l-2.643 2.643a2.877 2.877 0 0 1-4.069 0l-.301-.301l-6.558 6.558a2 2 0 0 1-1.239.578L5.172 21H4a1 1 0 0 1-.993-.883L3 20v-1.172a2 2 0 0 1 .467-1.284l.119-.13L4 17h2v-2h2v-2l2.144-2.144l-.301-.301a2.877 2.877 0 0 1 0-4.069l2.643-2.643a2.877 2.877 0 0 1 4.069 0M15 9h.01',box:'M10 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0m2-2V5.5M7 10v3l5 3m0-1.5l5-2V10m-1 0h2V8h-2zM6 9a1 1 0 1 0 2 0a1 1 0 1 0-2 0m4-3.5h4L12 3z',auth:'M12 3a12 12 0 0 0 8.5 3A12 12 0 0 1 12 21A12 12 0 0 1 3.5 6A12 12 0 0 0 12 3M11 11a1 1 0 1 0 2 0a1 1 0 1 0-2 0m1 1v2.5',samsung:'M5 13a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM11 16a1 1 0 1 0 2 0a1 1 0 1 0-2 0m-3-5V6a4 4 0 0 1 8 0',xiaomi:'M5 13a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM11 16a1 1 0 1 0 2 0a1 1 0 1 0-2 0m-3-5V6a4 4 0 0 1 8 0',frp:'M4 8V6a2 2 0 0 1 2-2h2M4 16v2a2 2 0 0 0 2 2h2m8-16h2a2 2 0 0 1 2 2v2m-4 12h2a2 2 0 0 0 2-2v-2M8 12a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1zm2-1V9a2 2 0 1 1 4 0v2',imei:'M12 21H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6m-3 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0m5.2 2.2L22 22M11 4h2m-1 13v.01',schematic:'M5 6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM9 9h6v6H9zm-6 1h2m-2 4h2m5-11v2m4-2v2m7 5h-2m2 4h-2m-5 7v-2m-4 2v-2',files:'M6 20.735A2 2 0 0 1 5 19V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2h-1M11 17a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-2a2 2 0 0 1 2-2m0-12h-1m3 2h-1m-1 2h-1m3 2h-1m-1 2h-1m3 2h-1',soft:'M19 18a3.5 3.5 0 0 0 0-7h-1A5 4.5 0 0 0 7 9a4.6 4.4 0 0 0-2.1 8.4M12 13v9m-3-3l3 3l3-3',games:'M12 5h3.5a5 5 0 0 1 0 10H10l-4.015 4.227a2.3 2.3 0 0 1-3.923-2.035l1.634-8.173A5 5 0 0 1 8.6 5zm14 15l4.07 4.284a2.3 2.3 0 0 0 3.925-2.023l-1.6-8.232M8 9v2m-1-1h2m5 0h2',gift:'M3 9a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zm9-1v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7m2.5-4a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5a2.5 2.5 0 0 1 0 5',web:'M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm0 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm4-7v.01M7 16v.01M11 8h6m-6 8h6',watch:'M3 9a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zm9-1v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7m2.5-4a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5a2.5 2.5 0 0 1 0 5',apple:'M8.286 7.008C5.07 7.008 4 10.238 4 12.928C4 16.157 6.143 21 8.286 21c1.165-.05 1.799-.538 3.214-.538c1.406 0 1.607.538 3.214.538S19 17.771 19 15.619c-.03-.011-2.649-.434-2.679-3.23c-.02-2.335 2.589-3.179 2.679-3.228c-1.096-1.606-3.162-2.113-3.75-2.153c-1.535-.12-3.032 1.077-3.75 1.077c-.729 0-2.036-1.077-3.214-1.077M12 4a2 2 0 0 0 2-2a2 2 0 0 0-2 2'};
// "0" instant, "1-15m", "24h", "3-7d"
function svcTime(t,ar){
  if(!t)return '';
  if(t==='0')return ar?'⚡ فوري':'⚡ Instant';
  const u=t.slice(-1),n=t.slice(0,-1),w={m:['دقيقة','min'],h:['ساعة','h'],d:['يوم','days']}[u];
  return '⏱ '+(n?'\u2066'+n+'\u2069 '+w[ar?0:1]:(ar?'دقايق':'Minutes'));
}
// the owner's own dollar rate, read from the plans that have both prices
function svcRate(){
  const v=[];Object.values(sbPlansByTool).forEach(l=>l.forEach(p=>{if(!p.svc&&p.price>0&&p.usd>0&&!p.usdUnit)v.push(p.price/p.usd);}));
  v.sort((a,b)=>a-b);return v[v.length>>1]||56;
}
const svcUsd=(p,rate)=>{const v=p/rate;return v<.5?Math.ceil(v*100)/100:Math.ceil(v*2-.02)/2;};
// what the supplier wrote is only ever text: the characters HTML and code need are swapped for look-alikes
const svcText=v=>typeof v==='string'?v.replace(/[<>"'`\\]/g,c=>({'<':'‹','>':'›','"':'″','\\':'/'}[c]||'’')):v;
const svcTrans=(t,n)=>window.svcTr?window.svcTr(t,n||''):{t,n};
const svcEnglish=t=>window.svcTr?window.svcTr.en(t):t;
function mergeServices(){
  if(!SVC.length)return;
  const rate=svcRate(),byName={},ids=new Set(TOOLS.map(t=>t.id));TOOLS.forEach(t=>byName[_nk(t.name)]=t);
  // new sections sit before the general ones (services, other)
  let at=CATS.findIndex(c=>c.id==='service'||c.id==='other');if(at<0)at=CATS.length;
  SVC_SECS.forEach(x=>{if(!CATS.some(c=>c.id===x[0]))CATS.splice(at++,0,{id:x[0],name:x[1],name_en:x[2]});});
  SVC.forEach(([name,sec,list])=>{
    const k=_nk(name);let t=byName[k];
    if(!t){
      let id='s_'+(k.replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')||'x'+list[0][0]);while(ids.has(id))id+='_';ids.add(id);
      t=byName[k]={id,name,cat:sec,...svcLogo(k),logoText:'',logoBg:'',sup:1};TOOLS.push(t);
    }
    const out=sbPlansByTool[k]=sbPlansByTool[k]||[],timed=!/^(gift|games|imei|watch|soft|files|web)$/.test(sec);
    list.forEach(([id,ar,en,note,price,many,min,max,time,fields],i)=>{
      const opt=fields.filter(f=>f[0]==='?').map(f=>f.slice(1).replace(/^=/,'')),need=fields.map(f=>f.replace(/^\??=?/,''));
      const tr=svcTrans(ar,note);   // svc-ar.js: Arabic to show; raw = the supplier's own words, for the order
      out.push({id:'s'+id,svc:id,raw:ar,duration_ar:tr.t,duration_en:svcEnglish(en||ar),note_ar:tr.n||undefined,note_en:svcEnglish(note)||undefined,price,usd:svcUsd(price,rate),many:!!many,min,max,qty:min,time,
        rent:timed&&(/^إيجار/.test(ar)||HOUR_RE.test(ar.replace(/ضمان[^·]*/g,''))),need:need.length?{need,opt,svc:1}:null,sort_order:1000+i});
    });
  });
}
const svcRead=text=>JSON.parse(text,(k,v)=>svcText(v));
let _svcWas=null; // the services text that is on screen now
function applySvc(list){SVC=typeof list==='string'?svcRead(list):svcRead(JSON.stringify(list));if(!_catData)return;applyCatalog(_catData);renderCatsAny();filterTools();if(typeof renderHero==='function')renderHero();applyOfferBadges();}
async function loadServices(){
  await catalogReady;
  try{
    // index.html starts this request before app.js has even downloaded (window.__svcReq)
    let now=null;try{now=window.__svcReq?await window.__svcReq:null;}catch(e){}
    if(!now){const r=await fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/store_services',{headers:{apikey:ACCOUNT_SB_KEY}});if(r.ok)now=await r.text();}
    if(now&&now!==_svcWas&&(now!=='[]'||SVC.length)){applySvc(now);_svcWas=now;try{localStorage.setItem(SVC_CACHE,now);}catch(e){}}
  }catch(e){}
  openWanted();
}
function renderCatsAny(){
  if(currentLang==='en'&&typeof renderCatsLang==='function')renderCatsLang();else renderCats();
}
async function loadCatalog(){
  // show the last copy instantly (also covers a failed request), then refresh from the server
  let cachedStr='';
  try{
    cachedStr=localStorage.getItem(CATALOG_CACHE)||'';
    const c=cachedStr?JSON.parse(cachedStr):null;
    if(c&&c.tools&&c.tools.length){
      try{const s=localStorage.getItem(SVC_CACHE);if(s){SVC=svcRead(s);_svcWas=s;}}catch(e){SVC=[];}
      applyCatalog(c);sbLoaded=true;renderCatsAny();filterTools();_catalogReadyRes();}
    else cachedStr='';
  }catch(e){console.warn('kept catalog',e);cachedStr='';}
  // index.html starts this request before app.js has even downloaded (window.__catalogReq)
  let res=null;
  try{res=window.__catalogReq?await window.__catalogReq:null;}catch(e){res=null;}
  if(!res||!res[1]||!res[1].length){
    res=await Promise.all(CATALOG_Q.map(q=>sbGet(q)));
  }
  const [cats,tools,plans]=res;
  let changed=!cachedStr;
  if(tools.length){
    const freshStr=JSON.stringify({cats,tools,plans});
    if(freshStr!==cachedStr){
      changed=true;
      applyCatalog({cats,tools,plans});
      try{localStorage.setItem(CATALOG_CACHE,freshStr);}catch(e){}
    }
  }
  sbLoaded=true;
  if(changed){renderCatsAny();filterTools();} // nothing new from the admin = no second redraw
  _catalogReadyRes();
  // ?tool=<key> or #tool=<key> opens that tool directly
  const dev=+(new URLSearchParams(location.search).get('device')||0);
  if(dev&&!loadCatalog._devOpened){loadCatalog._devOpened=1;mdMode('dev');_fdEnsure().then(function(F){if(F&&F.some(function(x){return x.ids.indexOf(dev)>=0;}))setTimeout(function(){openDevice(dev);},250);});}
  openWanted();
}
function openWanted(){
  const want=new URLSearchParams(location.search).get('tool')||(/^#tool=(.+)/.exec(location.hash)||[])[1]||'';
  if(want&&!loadCatalog._opened&&TOOLS.some(t=>t.id===want)){loadCatalog._opened=1;setTimeout(()=>selectTool(want),250);}
}

function fmtEgp(v){v=Number(v);return Number.isInteger(v)?v.toLocaleString('en-US'):v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
// rental tab shows only short plans (hours/days); every other tab shows all plans
function getPlans(name){
  const all=getPlansAll(name);
  if(activeCat==='unlock')return all.filter(isShort);
  return all;
}
// order plans from shortest to longest duration (lifetime / unknown go last)
function durHours(p){
  const s=((p.duration_en||'')+' | '+(p.raw||p.duration_ar||'')).toLowerCase();
  if(/lifetime|مدى الحياة/.test(s))return 1e9;
  const m=s.match(/(\d+(?:\.\d+)?)/);
  let n=m?parseFloat(m[1]):1;
  if(/سنتين/.test(s))n=2;
  if(/hour|ساع/.test(s))return n;
  if(/day|يوم|أيام|ايام/.test(s))return n*24;
  if(/month|شهر|شهور/.test(s))return n*730;
  if(/year|سن/.test(s))return n*8760;
  return 1e8;
}
function sortPlansByDur(list){
  return list.map((p,i)=>({p,i})).sort((a,b)=>(durHours(a.p)-durHours(b.p))||(a.i-b.i)).map(x=>x.p);
}
function getPlansAll(name){
  return sortPlansByDur(getPlansAllRaw(name));
}
function getPlansAllRaw(name){
  return sbPlansByTool[_nk(name)]||[];
}

// USD text for a plan/offer: "$5" (or "0.14 سينت" for per-unit plans), '' when no USD price
function usdTxt(v,unit){
  if(v==null||v===''||!isFinite(Number(v)))return '';
  const n=String(+Number(v).toFixed(2));
  return (unit&&!/دولار|\$|usd/i.test(unit))?n+' '+unit:'$'+n;
}
function priceLabel(p,stacked=false){
  const ar=currentLang==='ar';
  if(p.price==null)return ar?'بالواتساب':'WhatsApp';
  const fmt=v=>Number.isInteger(v)?String(v):v.toFixed(2);
  if(ar){
    const egp=fmtEgp(p.price)+' جنيه';
    if(p.usd==null)return egp;
    const usd=fmt(p.usd)+' '+(p.usdUnit||'دولار');
    return stacked?egp+'<br>'+usd:egp+' | '+usd;
  }
  const egp='EGP '+fmtEgp(p.price);
  if(p.usd==null)return egp;
  const usd='$'+fmt(p.usd);
  return stacked?egp+'<br>'+usd:egp+' · '+usd;
}

// steps inside the floating box: 1) durations, 2) payment methods, 3) details + continue
// ---- staged tool panel: plan -> payment -> details (username/phone + swipe confirm) ----
let stage='plan';
let slideDir=0;
let cascadeNext=false;
let closeTimer=null;
const ringMem={};
// the download-style button: shrinks, ring fills, check appears, then the next step opens
// ---- "correct" ding on confirm buttons (plays the moment the button is tapped) ----
// To use your own sound file: put the mp3 next to index.html and set CONFIRM_SOUND_URL='correct.mp3'
const CONFIRM_SOUND_URL='';
let _audioCtx=null,_confirmAudio=null;
function playError(){
  try{
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC)return;
    _audioCtx=_audioCtx||new AC(); if(_audioCtx.state==='suspended')_audioCtx.resume();
    const t=_audioCtx.currentTime;
    [[240,0],[170,0.16]].forEach(function(n){
      const o=_audioCtx.createOscillator(),g=_audioCtx.createGain();
      o.type='square'; o.frequency.value=n[0];
      g.gain.setValueAtTime(0.0001,t+n[1]);
      g.gain.exponentialRampToValueAtTime(0.18,t+n[1]+0.015);
      g.gain.exponentialRampToValueAtTime(0.0001,t+n[1]+0.22);
      o.connect(g); g.connect(_audioCtx.destination);
      o.start(t+n[1]); o.stop(t+n[1]+0.25);
    });
  }catch(e){}
}
function playCorrect(){
  try{
    if(CONFIRM_SOUND_URL){
      if(!_confirmAudio){_confirmAudio=new Audio(CONFIRM_SOUND_URL);_confirmAudio.preload='auto';}
      _confirmAudio.currentTime=0; _confirmAudio.play().catch(function(){}); return;
    }
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC)return;
    _audioCtx=_audioCtx||new AC(); if(_audioCtx.state==='suspended')_audioCtx.resume();
    const t=_audioCtx.currentTime;
    [[880,0],[1318.5,0.11]].forEach(function(n){
      const o=_audioCtx.createOscillator(),g=_audioCtx.createGain();
      o.type='sine'; o.frequency.value=n[0];
      g.gain.setValueAtTime(0.0001,t+n[1]);
      g.gain.exponentialRampToValueAtTime(0.35,t+n[1]+0.015);
      g.gain.exponentialRampToValueAtTime(0.0001,t+n[1]+0.45);
      o.connect(g); g.connect(_audioCtx.destination);
      o.start(t+n[1]); o.stop(t+n[1]+0.5);
    });
  }catch(e){}
}
function ringThen(btn,fnName){
  if(btn.dataset.state&&btn.dataset.state!=='idle')return;
  if(fnName==='confirmPlanStep'||fnName==='confirmPayStep')playCorrect();
  const bar=btn.querySelector('.bar');
  btn.dataset.state='loading';
  bar.style.transition='none';bar.style.strokeDashoffset='81.7';
  void bar.getBoundingClientRect();
  bar.style.transition='stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1)';
  bar.style.strokeDashoffset='0';
  setTimeout(function(){btn.dataset.state='done';},1250);
  setTimeout(function(){ if(typeof window[fnName]==='function') window[fnName](); },1600);
}
// the purple ring slides from the previous choice to the new one
function placeRings(){
  document.querySelectorAll('#tmBody .sel-host').forEach(function(host){
    const key=host.dataset.group;
    const ring=host.querySelector('.sel-ring');
    const target=host.querySelector('[data-sel="1"]');
    if(!ring)return;
    if(!target){ ring.classList.remove('has'); ring.style.width='0px'; ring.style.height='0px'; delete ringMem[key]; return; }
    ring.classList.add('has');
    const pos={x:target.offsetLeft,y:target.offsetTop,w:target.offsetWidth,h:target.offsetHeight};
    const prev=ringMem[key];
    const apply=function(p){ring.style.left=p.x+'px';ring.style.top=p.y+'px';ring.style.width=p.w+'px';ring.style.height=p.h+'px';};
    if(prev&&(prev.x!==pos.x||prev.y!==pos.y||prev.w!==pos.w||prev.h!==pos.h)){
      ring.style.transition='none'; apply(prev); void ring.offsetWidth;
      ring.style.transition='';
      ring.classList.remove('move'); void ring.offsetWidth; ring.classList.add('move');
      apply(pos);
    }else{
      ring.style.transition='none'; apply(pos); void ring.offsetWidth; ring.style.transition='';
    }
    ringMem[key]=pos;
  });
}
// ---- quantity (credits, top-ups...): the server gives the price of the whole quantity ----
let planFind='',_qtyT=0,_qtyN=0,qtyWait=false;
const qtyMax=p=>p.max||10000;
function qtyBox(ar){
  const p=selectedPlan;
  return '<div class="qty-box"><span class="qty-l">'+(ar?'الكمية':'Quantity')+(p.min>1?'<small>'+(ar?'أقل كمية ':'at least ')+p.min+'</small>':'')+'</span><span class="qty-c"><button type="button" onclick="event.stopPropagation();qtyStep(-1)" aria-label="'+(ar?'أقل':'Less')+'">−</button><input id="qtyIn" type="text" inputmode="numeric" dir="ltr" value="'+p.qty+'" aria-label="'+(ar?'الكمية':'Quantity')+'" oninput="qtySet(this.value,1)" onblur="qtySet(this.value)" onclick="event.stopPropagation();this.select()"><button type="button" onclick="event.stopPropagation();qtyStep(1)" aria-label="'+(ar?'أكتر':'More')+'">+</button></span><b class="qty-p" id="qtyP">'+qtyPrice(ar)+'</b></div>';
}
const qtyPrice=ar=>fmtEgp(selectedPlan.price)+(ar?' ج.م':' EGP')+'<small dir="ltr">$'+selectedPlan.usd+'</small>';
function qtyStep(d){qtySet((selectedPlan.qty||1)+d);}
function qtySet(v,typing){
  const p=selectedPlan;if(!p||!p.many)return;
  let n=parseInt(String(v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,''),10)||0;
  if(typing&&(n<p.min||n>qtyMax(p))){clearTimeout(_qtyT);qtyBusy(true);return;}       // still writing
  n=Math.min(qtyMax(p),Math.max(p.min,n));
  const i=document.getElementById('qtyIn');if(i&&!typing)i.value=n;
  if(n===p.qty&&!qtyWait)return;
  p.qty=n;qtyBusy(true);clearTimeout(_qtyT);const my=++_qtyN;
  _qtyT=setTimeout(async()=>{
    let price=null;
    try{const r=await fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/service_price?p_id='+p.svc+'&p_qty='+n,{headers:{apikey:ACCOUNT_SB_KEY}});if(r.ok)price=Number(await r.json());}catch(e){}
    if(my!==_qtyN||selectedPlan!==p)return;
    if(!(price>0)){toast(currentLang==='ar'?'ما قدرناش نجيب السعر، جرّب تاني':'Could not get the price, try again');return;}
    const base=getPlansAllRaw(selectedTool.name).find(x=>x.id===p.id)||p;
    p.price=price;p.usd=svcUsd(price,svcRate());p.duration_ar=base.duration_ar+(n>1?' × '+n:'');p.duration_en=base.duration_en+(n>1?' × '+n:'');if(base.raw)p.raw=base.raw+(n>1?' × '+n:'');
    const b=document.getElementById('qtyP');if(b)b.innerHTML=qtyPrice(currentLang==='ar');qtyBusy(false);
  },typing?450:250);
}
function qtyBusy(on){qtyWait=on;const b=document.getElementById('planNext'),p=document.getElementById('qtyP');if(b)b.disabled=on;if(p)p.classList.toggle('wait',on);}
function findPlan(el){
  planFind=el.value;const q=_botNorm(planFind).split(' ').filter(Boolean);
  document.querySelectorAll('#tmBody .ip-btn').forEach(b=>{const t=_botNorm(b.querySelector('.ip-d').textContent+' '+((b.querySelector('.ip-n')||{}).textContent||'')+' '+(b.dataset.q||''));b.hidden=!q.every(x=>t.includes(x));});
}
function buildPanel(){
  const ar=currentLang==='ar';
  const plans=getPlans(selectedTool.name);
  // the warning shows on the first step only (duration; offer orders start at account/payment)
  const policy=`<details class="policy-box"><summary class="policy-t">${RENT_POLICY[ar?'ar':'en'].title}</summary><div class="policy-b">${RENT_POLICY[ar?'ar':'en'].body}</div></details>`;
  let inline='', payBlock='';
  if(stage==='plan'){
    if(plans.length){
      const _ofp=plans.filter(p=>planOffer(p)),_ordered=_ofp.concat(plans.filter(p=>!planOffer(p)));
      const rows=plans.some(p=>p.svc)&&(plans.length>9||plans.some(p=>(ar?p.duration_ar:p.duration_en).length>30));     // long titles read better as rows
      if(rows&&plans.length>12)inline=`<input class="ip-find" type="search" placeholder="${ar?'دوّر في '+plans.length+' خدمة…':'Search '+plans.length+' services…'}" oninput="findPlan(this)" onclick="event.stopPropagation()" value="${accountEsc(planFind)}">`;
      inline+=`<div class="inline-plans sel-host${rows?' ip-rows':''}" data-group="plan">${_ordered.map(p=>{
        const on=selectedPlan&&selectedPlan.id===p.id;
        const of=planOffer(p);
        const cur=ar?'ج.م':'EGP';
        const unit=(p.usdUnit&&!/دولار|\$|usd/i.test(p.usdUnit))?p.usdUnit:'$';
        let pl,ob='';
        if(p.price==null){pl=`<span class="ip-eg">${ar?'السعر بالواتساب':'Price on WhatsApp'}</span>`;}
        else{
          const usd=of&&of.offer_usd!=null?Number(of.offer_usd):p.usd;
          pl=(of?`<span class="ip-old">${fmtEgp(p.price)} ${cur}</span>`:'')
            +`<span class="ip-eg">${fmtEgp(of?of.offer_price:p.price)} ${cur}</span>`
            +(usd!=null?`<small class="ip-usd">${usd} ${unit}</small>`:'');
        }
        if(of){
          const op=Number(of.offer_price)||0,pp=Number(p.price)||0,dc=pp>0?Math.round((1-op/pp)*100):0;
          ob=`<span class="ip-off">🔥 ${dc>0?'<bdi dir="ltr">-'+dc+'%</bdi>':(ar?'عرض':'Offer')}</span>`;
          if(of.expires_at)pl+=`<span class="ip-ends" data-end="${new Date(of.expires_at).getTime()}">${ar?'ينتهي بعد ':'Ends in '}${nxLeft(new Date(of.expires_at)-Date.now(),ar)}</span>`;
        }
        return `<button class="ip-btn${of?' ip-has-offer':''}"${on?' data-sel="1"':''} ${p.raw?` data-q="${accountEsc(p.raw+' '+(p.note_en||''))}"`:''} onclick="event.stopPropagation();selectPlanOpt('${p.id}')">${ob}<span class="ip-d">${_esc(ar?(p.short_ar||p.duration_ar):(p.short_en||p.duration_en))}</span>${pl}${(ar?p.note_ar:p.note_en)?`<span class="ip-n">${_esc(ar?p.note_ar:p.note_en)}</span>`:''}${p.time?`<span class="ip-t">${svcTime(p.time,ar)}${p.many&&p.min>1?' · '+(ar?'أقل كمية ':'min ')+p.min:''}</span>`:''}</button>`;
      }).join('')}<span class="sel-ring"></span></div>`;
    }
    if(plans.length)payBlock=(selectedPlan&&selectedPlan.many?qtyBox(ar):'')+`<div class="sel-confirm"><button type="button" class="nx-cta"${selectedPlan?'':' disabled'} id="planNext" onclick="event.stopPropagation();confirmPlanStep()">${ar?'التالي ←':'Next →'}</button></div>`;
  }
  if(stage==='pay'){
    const _bc=balCard(ar);
    if(balFull()){
      payBlock=_bc+`<div class="sel-confirm"><button type="button" class="nx-cta" onclick="event.stopPropagation();confirmPayStep()">${ar?'التالي ←':'Next →'}</button></div>`;
    }else{
    payBlock=_bc+`<div class="inline-pay-t">${ar?'طريقة الدفع':'Payment method'}</div>
        <div class="inline-pay sel-host" data-group="pay">${PAYMENTS.map(pm=>{
          const on=selectedPay&&selectedPay.id===pm.id;
          return `<div class="pay-opt"${on?' data-sel="1"':''} onclick="event.stopPropagation();selectPay('${pm.id}')"><div class="pay-ic">${pm.logo?'<img class="pay-img" src="'+pm.logo+'" alt="">':pm.icon}</div><div class="pay-nm">${pm.name}</div></div>`;
        }).join('')}<span class="sel-ring"></span></div>`;
    payBlock+=`<div class="sel-confirm"><button type="button" class="nx-cta"${selectedPay&&selectedPay.id!=='balance'?'':' disabled'} onclick="event.stopPropagation();confirmPayStep()">${ar?'التالي ←':'Next →'}</button></div>`;
    }
  }
  if(stage==='account'){
    if(planNeed().account==='ask'&&!toolAccountType){
      payBlock=`<div class="account-choice"><button class="ac-btn ac-new" onclick="event.stopPropagation();chooseAccountType('new')"><span class="ac-icon">🆕</span><span class="ac-label">${ar?'أول مرة (حساب جديد)':'First time (new account)'}</span></button><button class="ac-btn ac-renew" onclick="event.stopPropagation();chooseAccountType('renew')"><span class="ac-icon">🔄</span><span class="ac-label">${ar?'تجديد (عندي حساب)':'Renewal (I have an account)'}</span></button></div>`;
    }else payBlock=dataForm(ar);
  }
  if(stage==='details'){
    if(orderSuccess){
      payBlock=`<div class="order-done${odShut()?' od-shut':''}"><div class="od-ic">✓</div><b id="odHead">${odHead(ar)}</b><div class="od-no">${ar?'رقم الطلب للتتبع':'Order number to track'}: <b dir="ltr">${accountEsc(orderSuccess.ref||'')}</b> <button type="button" class="copy-id-btn" onclick="event.stopPropagation();navigator.clipboard.writeText('${accountEsc(orderSuccess.ref||'')}').then(()=>{this.textContent='✓';setTimeout(()=>this.textContent='📋',1200)}).catch(()=>toast('${ar?'مش قادر ينسخ':'Cannot copy'}'))" title="${ar?'نسخ رقم الطلب':'Copy order number'}">📋</button></div>${orderSuccess.bal>0?`<p class="od-note od-bal">${orderSuccess.paid?(ar?'💰 اتدفع من رصيدك '+fmtEgp(orderSuccess.bal)+' ج.م — طلبك اتأكد ومستني التنفيذ.':'💰 Paid '+fmtEgp(orderSuccess.bal)+' EGP from your balance — order confirmed.'):(ar?'💰 اتخصم '+fmtEgp(orderSuccess.bal)+' ج.م من رصيدك، وباقي المبلغ هيتأكد بعد مراجعة التحويل.':'💰 '+fmtEgp(orderSuccess.bal)+' EGP taken from your balance; the rest is confirmed after the transfer is checked.')}</p>`:''}${odCan()?`<div class="od-live" id="odLive">${odLive(ar)}</div>`:''}${orderSuccess.cust?`<p class="od-note">${orderSuccess.view?(ar?'👥 الطلب لزبون: ابعتله رابط الطلب، وبيانات التفعيل هتظهرله فيه أول ما تجهز.':'👥 For a customer: send them the order link. The activation details appear there once ready.'):(ar?'👥 الطلب لزبون: ادّيله رقم الطلب، يتابع بيه من «تتبع طلب من غير حساب».':'👥 For a customer: give them this order number to track it without an account.')}</p>`:odCan()?'':`<p class="od-note">${ar?'احفظ رقم الطلب ده. تقدر تتابع طلبك من "تتبع الطلب" برقم الطلب.':'Save this order number. You can track your order with it.'}</p>`}<div class="od-acts">${orderSuccess.view?`${orderSuccess.cust?'':`<button type="button" class="od-st" onclick="event.stopPropagation();closeTool();goOpen('${orderSuccess.view}')">🔑 ${ar?'افتح صفحة طلبك':'Open your order page'}</button>`}<button type="button" class="${orderSuccess.cust?'od-st':'od-lk'}" data-copy="${accountEsc(goLink(orderSuccess.view))}" onclick="goCopy(this,event)">🔗 ${orderSuccess.cust?(ar?'انسخ رابط الطلب لزبونك':'Copy the order link for your customer'):(ar?'انسخ رابط الطلب':'Copy the order link')}</button>`:orderSuccess.cust?'':`<button type="button" class="od-st" onclick="event.stopPropagation();openOrderStatus('${accountEsc(orderSuccess.ref||'')}')">📦 ${ar?'حالة الطلب':'Order status'}</button>`}${orderSuccess.tg?`<a class="od-tg2" href="${accountEsc(orderSuccess.tg)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">✈️ ${ar?'تابع على Telegram':'Follow on Telegram'}</a>`:accountSession?`<a class="od-tg2" href="https://t.me/AlalmieStorebot?start=st${encodeURIComponent(orderSuccess.ref||'')}" target="_blank" rel="noopener" onclick="event.stopPropagation()">✈️ ${ar?'تتبع على Telegram':'Track on Telegram'}</a>`:''}<a class="od-wa" href="${orderSuccess.link}" target="_blank" rel="noopener" onclick="event.stopPropagation()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.2-.7-2.7-1.1-4.4-3.9-4.6-4.1-.1-.2-1.1-1.5-1.1-2.8 0-1.3.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.6-.1 1.2z"/></svg>${ar?'واتساب':'WhatsApp'}</a></div>${orderSuccess.tg?`<p class="od-note">${ar?'اربط Telegram وهيوصلك تأكيد الدفع ومراحل التنفيذ وبيانات التفعيل أول بأول.':'Link Telegram to get payment confirmation, progress and activation details.'}</p>`:''}</div>`;
    }else if(emailVerifyMode){
      const durTxt=selectedPlan?(ar?(selectedPlan.duration_ar||selectedPlan.duration_en):(selectedPlan.duration_en||selectedPlan.duration_ar)):'—';
      const chipsHtml=`<div class="os-chips"><span class="os-chip">🛠️ <b>${accountEsc(selectedTool.name)}</b></span><span class="os-chip">⏱️ <b>${accountEsc(durTxt)}</b></span><span class="os-chip">💳 <b>${accountEsc(selectedPay.name)}</b></span></div>`;
      let evBody='';
      if(!otpSent){
        evBody=`<div class="ev-desc">${ar?'اكتب الإيميل بتاعك وهنبعتلك كود تأكيد':'Enter your email and we will send you a verification code'}</div>
          <div class="ev-field"><label class="field-label">${ar?'البريد الإلكتروني':'Email'}</label><input type="email" class="field-input" value="${accountEsc(otpEmail)}" placeholder="example@gmail.com" oninput="otpEmailChanged(this.value)" onclick="event.stopPropagation()" dir="ltr" inputmode="email" autocomplete="email"></div>
          <button type="button" class="ev-btn${otpSending?' ev-loading':''}" onclick="event.stopPropagation();sendOrderOtp()" ${otpSending?'disabled':''}>${otpSending?(ar?'جاري الإرسال...':'Sending...'):(ar?'ابعتلي الكود':'Send code')}</button>`;
      }else{
        evBody=`<div class="ev-desc">${ar?'تم إرسال كود مكون من 6 أرقام على':'A 6-digit code was sent to'} <b dir="ltr">${accountEsc(otpEmail)}</b></div>
          <div class="ev-field"><label class="field-label">${ar?'كود التأكيد':'Verification code'}</label><input type="text" class="field-input ev-code-input" value="${accountEsc(otpCodeInput)}" placeholder="000000" oninput="otpCodeChanged(this.value)" onclick="event.stopPropagation()" dir="ltr" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>
          <button type="button" class="ev-btn ev-btn-confirm${otpVerifying?' ev-loading':''}" onclick="event.stopPropagation();verifyOrderOtp()" ${otpVerifying?'disabled':''}>${otpVerifying?(ar?'جاري التحقق...':'Verifying...'):(ar?'تأكيد الكود':'Verify code')}</button>
          <button type="button" class="ev-resend" onclick="event.stopPropagation();otpSent=false;renderModal()">${ar?'تغيير الإيميل أو إعادة إرسال':'Change email or resend'}</button>`;
      }
      payBlock=`${chipsHtml}<div class="ev-card"><div class="ev-title">${ar?'تأكيد الطلب':'Confirm order'}</div>${evBody}</div>`;
    }else if(!pendingOrderId&&(balFull()||selectedPay.id==='balance')){
      const cur=ar?' ج.م':' EGP',full=balFull(),tot=getDiscountedPrice();
      const durTxt=selectedPlan?(ar?(selectedPlan.duration_ar||selectedPlan.duration_en):(selectedPlan.duration_en||selectedPlan.duration_ar)):'—';
      const chipsHtml=`<div class="os-chips"><span class="os-chip">🛠️ <b>${accountEsc(selectedTool.name)}</b></span><span class="os-chip">⏱️ <b>${accountEsc(durTxt)}</b></span><span class="os-chip">💰 <b>${ar?'رصيد الحساب':'Account balance'}</b></span></div>`;
      payBlock=chipsHtml+(full?`<div class="pay-card bal-pay"><div class="pay-card-header"><span class="pay-method">💰 ${ar?'الدفع من الرصيد':'Pay from balance'}</span><span class="pay-amount">${fmtEgp(tot)}${cur}</span></div><div class="pay-card-body"><div class="info-row"><span class="info-label">${ar?'رصيدك دلوقتي':'Current balance'}</span><span class="info-value">${fmtEgp(myBal)}${cur}</span></div><div class="info-row"><span class="info-label">${ar?'هيتخصم':'Will be deducted'}</span><span class="info-value bal-minus">-${fmtEgp(tot)}${cur}</span></div><div class="info-row amt-row"><span class="info-label">${ar?'رصيدك بعد الطلب':'Balance after'}</span><span class="info-value amt-val">${fmtEgp(Math.max(0,myBal-tot))}${cur}</span></div></div></div>${discountHtml(ar)}
        <button type="button" class="order-cta" data-act="continueOrder"><span class="oc-label">${ar?'تأكيد الطلب من الرصيد':'Confirm, pay from balance'}</span><span class="oc-ic" aria-hidden="true">✓</span></button>`
        :`<div class="pay-info">${ar?'رصيدك مبقاش مكفي للطلب كله. ارجع واختار طريقة دفع للباقي.':'Your balance no longer covers the whole order. Go back and choose a payment method for the rest.'}</div>`);
    }else if(!pendingOrderId){
      const info=(ar?PAY_INFO:PAY_INFO_EN)[selectedPay.id];
      const durTxt=selectedPlan?(ar?(selectedPlan.duration_ar||selectedPlan.duration_en):(selectedPlan.duration_en||selectedPlan.duration_ar)):'—';
      const priceTxt=selectedPlan?(activeOffer?fmtEgp(activeOffer.offer_price)+(ar?' ج.م':' EGP')+(activeOffer.offer_usd!=null?' | '+Number(activeOffer.offer_usd)+' $':''):priceLabel(selectedPlan)):'—';
      const _bu=balUse();
      const amtNum=selectedPlan&&selectedPlan.price!=null?fmtEgp(Math.max(0,getDiscountedPrice()-_bu)):'';
      const balRow=_bu>0?`<div class="info-row bal-row"><span class="info-label">${ar?'💰 من رصيدك':'💰 From your balance'}</span><span class="info-value bal-minus">-${fmtEgp(_bu)} ${ar?'ج.م':'EGP'}</span></div>`:'';
      const phoneBlock=orderEmailBlock(ar);
      const senderPlaceholder=selectedPay.id==='vodafone_cash'?(ar?'رقم التليفون المحوّل منه':'Phone you sent from'):(ar?'اليوزرنيم المحوّل منه':'Username you sent from');
      const chipsHtml=`<div class="os-chips"><span class="os-chip">🛠️ <b>${accountEsc(selectedTool.name)}</b></span><span class="os-chip">⏱️ <b>${accountEsc(durTxt)}</b></span><span class="os-chip">💳 <b>${accountEsc(selectedPay.name)}</b></span></div>`;
      const proofHtml=`<label class="upload-area" for="proofInput"><div class="upload-ic">📎</div><div class="upload-text"><b>${ar?'ارفع صورة التحويل':'Upload proof'}</b>${ar?'بيسرّع التأكيد':'Speeds up confirmation'}</div></label><input type="file" id="proofInput" accept="image/jpeg,image/png,image/webp" hidden onchange="onProofPick(this)" onclick="event.stopPropagation()"><div class="proof-prev${proofUrl?' on':''}" id="proofPrev"><img id="proofImg" alt="" src="${proofUrl}"><button type="button" class="proof-rm" aria-label="${ar?'إزالة الصورة':'Remove image'}" onclick="event.stopPropagation();clearProof(true)">×</button></div>`;
      const copyIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>';
      const infoLines=info?info.split('\n').map((l,idx)=>{const m=l.match(/^.+?[:：]\s*(.+)$/);const val=m?m[1]:l;const lbl=m?l.replace(m[1],'').replace(/[:：]\s*$/,''):'';const isCopyable=idx===0;return `<div class="info-row">${lbl?`<span class="info-label">${accountEsc(lbl)}</span>`:''}<span class="info-value">${accountEsc(val)}</span>${isCopyable?`<button type="button" class="copy-ic" onclick="event.stopPropagation();copyPay('${selectedPay.id}',this)" title="${ar?'نسخ':'Copy'}">${copyIcon}</button>`:''}</div>`;}).join(''):'';
      const amtRow=amtNum?`<div class="info-row amt-row"><span class="info-label">${_bu>0?(ar?'الباقي المطلوب':'Remaining'):(ar?'المبلغ المطلوب':'Amount')}</span><span class="info-value amt-val">${amtNum} ${ar?'ج.م':'EGP'}</span><button type="button" class="copy-ic" onclick="event.stopPropagation();copyAmount(this)" title="${ar?'نسخ':'Copy'}">${copyIcon}</button></div>`:'';
      payBlock=`${chipsHtml}<div class="pay-card"><div class="pay-card-header"><span class="pay-method">${accountEsc(selectedPay.name)}</span>${amtNum?`<span class="pay-amount">${amtNum} ${ar?'ج.م':'EGP'}</span>`:''}</div><div class="pay-card-body">${infoLines}${balRow}${amtRow}
        <div class="sender-field"><label class="field-label">${senderPlaceholder}</label><input type="text" class="field-input" value="${senderVal.replace(/"/g,'&quot;')}" placeholder="${selectedPay.id==='vodafone_cash'?'01xxxxxxxxx':'username'}" oninput="senderChanged(this.value)" onclick="event.stopPropagation()" dir="auto"></div>
        <div class="proof-section">${proofHtml}</div></div></div>
        ${discountHtml(ar)}${phoneBlock}${whoBlock(ar)}
        <button type="button" class="order-cta" data-act="continueOrder"><span class="oc-label">${ar?'تأكيد الطلب':'Confirm order'}</span><span class="oc-ic" aria-hidden="true">✓</span></button>`;
    }else{
      payBlock=`<div class="pay-info">${ar?'تم تسجيل طلبك ✓ رقم الطلب: ':'Order saved ✓ Order no: '}${pendingOrderId.slice(0,8).toUpperCase()}<br>${ar?'هيوصلك الكود على الواتساب، اكتبه هنا عشان نأكد الطلب':'You will get a code on WhatsApp, enter it here to confirm'}</div>
        <button class="copy-btn" onclick="event.stopPropagation();openWaForCode()">📲 ${ar?'تابع على الواتساب عشان تاخد الكود':'Open WhatsApp to get the code'}</button>
        <input type="text" class="sender-input" inputmode="numeric" maxlength="6" value="${codeVal}" placeholder="${ar?'اكتب الكود':'Enter the code'}" oninput="codeVal=this.value" onclick="event.stopPropagation()" dir="ltr">
        <button type="button" class="order-cta" data-act="verifyCode"><span class="oc-label">${ar?'تأكيد الكود':'Confirm code'}</span><span class="oc-ic" aria-hidden="true">✓</span></button>`;
    }
  }
  return {policy,inline,payBlock};
}
function goNextStep(){
  if(stage==='plan'&&selectedPlan) confirmPlanStep();
  else if(stage==='account') confirmAccountStep();
  else if(stage==='pay'&&selectedPay) confirmPayStep();
}
function updateFlow(stepIdx){
  const top=document.getElementById('flowTop');
  const hasAcc=needsAccountStage()||stage==='account';
  const one=selectedTool&&selectedTool.sup?(currentLang==='ar'?'الخدمة':'Service'):(currentLang==='ar'?'المدة':'Duration');
  let _lb;
  if(offerFlow()){
    _lb=hasAcc
      ?(currentLang==='ar'?['البيانات','الدفع','التأكيد']:['Details','Payment','Confirm'])
      :(currentLang==='ar'?['الدفع','التأكيد']:['Payment','Confirm']);
  }else{
    _lb=hasAcc
      ?(currentLang==='ar'?[one,'البيانات','الدفع','التأكيد']:[one,'Details','Payment','Confirm'])
      :(currentLang==='ar'?[one,'الدفع','التأكيد']:[one,'Payment','Confirm']);
  }
  const prev=Number(top.dataset.idx);top.dataset.idx=stepIdx;
  top.innerHTML='<div class="nx-steps">'+_lb.map((n,i)=>
    `<div class="nx-step${i===stepIdx?' on':i<stepIdx?' done':''}"><span class="nx-dot">${i<stepIdx?'✓':i+1}</span>${n}</div>`
    +(i<_lb.length-1?`<div class="nx-line${i<stepIdx?' done':''}${i<stepIdx&&i>=prev?' grow':''}"><i></i></div>`:'')).join('')+'</div>';
}
// "1ي 22س 55د" / "1d 22h 55m" — time left on an offer
function nxLeft(ms,ar){
  if(ms<=0)return ar?'انتهى':'ended';
  const m=Math.floor(ms/6e4),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60,sx=Math.floor(ms/1000)%60;
  if(ar)return d?`${d}ي ${h}س ${mm}د`:h?`${h}س ${mm}د ${sx}ث`:`${mm}د ${sx}ث`;
  return d?`${d}d ${h}h ${mm}m`:h?`${h}h ${mm}m ${sx}s`:`${mm}m ${sx}s`;
}
function clearRingMem(){ for(const k in ringMem)delete ringMem[k]; }
function confirmPlanStep(){ if(!selectedPlan||(selectedPlan.many&&qtyWait))return; if(stage==='plan')pushTm(); stage=needsAccountStage()?'account':'pay'; slideDir=1; clearRingMem(); renderModal(); }
function confirmPayStep(){loadSuccessSound(); if(balFull())selectedPay=balPay(); else if(selectedPay&&selectedPay.id==='balance')selectedPay=null; if(!selectedPay)return; if(stage==='pay')pushTm(); stage='details'; slideDir=1; clearRingMem(); renderModal(); }
function chooseAccountType(type){
  toolAccountType=type;
  slideDir=1; renderModal();
}
// marks what is wrong or missing; true when everything is there
function dataCheck(){
  const ar=currentLang==='ar';
  let bad=null;
  const n=planNeed();n.need.forEach((k,i)=>{if(dataSkip(n,k)||dataOk(k,toolData[k]))return;const el=document.getElementById('df_'+i);if(!el)return;el.parentNode.querySelector('.field-err').textContent=dataField(k).bad[ar?0:1];bad=bad||el;});
  if(bad)bad.focus();
  return !bad;
}
function confirmAccountStep(){
  if(!dataCheck())return;
  pushTm(); stage='pay'; slideDir=1; clearRingMem(); renderModal();
}
// ---- phone Back button: steps back through the popup (details -> pay -> plan -> close) ----
let tmDepth=0,tmSilent=false,tmFromPop=false;
function pushTm(){ try{ history.pushState({tm:1},''); tmDepth++; }catch(e){} }
window.addEventListener('popstate',function(e){
  if(layerPop(e))return; // menus / screens / account steps handled first
  if(tmSilent){ tmSilent=false; tmDepth=0; if(!selectedTool&&location.hash.startsWith('#tool='))history.replaceState(history.state,'',location.pathname+location.search); return; }
  if(!selectedTool){ tmDepth=0; return; }
  tmDepth=Math.max(0,tmDepth-1);
  if(stage==='details'||stage==='pay'||stage==='account'){ goBackStage(); }
  else { tmFromPop=true; closeTool(); tmFromPop=false; }
});
// arrow button inside the popup: go through history so the phone Back stays in sync
function goBack(){
  if(tmDepth>1){ history.back(); } else goBackStage();
}
function senderChanged(v){senderVal=v;}
function maskEmail(e){const p=String(e||'').split('@');if(p.length<2)return '';return p[0].slice(0,2)+'***@'+p[1];}
function orderEmailBlock(ar){
  // Email verification disabled — backend actions (send_order_code / verify_order_code) not deployed yet
  return '';
}
async function sendOrderCode(){
  const ar=currentLang==='ar';
  const email=(orderEmail||'').trim().toLowerCase();
  if(!accountSession&&!MAIL_RE.test(email))return toast(ar?'اكتب بريد إلكتروني صحيح':'Enter a valid email');
  try{
    const token=accountSession?await accountToken():null;
    const payload=accountSession?{action:'send_order_code'}:{action:'send_order_code',email};
    const r=await fetch(STOREFRONT_API,{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(payload)});
    const data=await r.json().catch(()=>({}));
    if(!r.ok){console.error('sendOrderCode error:',r.status,data);throw new Error(accountErrText(data.error||data.msg||data.message));}
    orderEmailSent=true;
    toast(ar?'اتبعت الكود على الإيميل ✓':'Code sent ✓');
    renderModal();
  }catch(e){console.error('sendOrderCode caught:',e);toast(e.message);}
}
async function verifyOrderCode(){
  const ar=currentLang==='ar';
  const code=(orderCodeVal||'').trim();
  if(!/^\d{8}$/.test(code))return toast(ar?'اكتب الكود (8 أرقام)':'Enter the 8-digit code');
  try{
    const token=accountSession?await accountToken():null;
    const payload={action:'verify_order_code',code};
    if(!accountSession)payload.email=(orderEmail||'').trim().toLowerCase();
    const d=await accountFunction(payload,token);
    orderEmailToken=d.order_token||'';
    orderEmailVerified=true;orderEmailSent=false;
    toast(ar?'تم تأكيد البريد ✓':'Email confirmed ✓');
    renderModal();
  }catch(e){toast(e.message);}
}
function goBackStage(){orderSuccess=null;
  if(emailVerifyMode){ resetOtpState(); slideDir=-1; renderModal(); return; }
  if(stage==='details'){ stage='pay'; resetOrderState(); resetOtpState(); clearProof(); slideDir=-1; }
  else if(stage==='pay'){ if(offerFlow()&&!needsAccountStage()){closeTool();return;} stage=needsAccountStage()?'account':'plan'; slideDir=-1; }
  else if(stage==='account'){ if(offerFlow()){closeTool();return;} stage='plan'; toolAccountType=''; slideDir=-1; }
  clearRingMem(); renderModal();
}

// ---- order flow (saved in Supabase, confirmed with a code sent on WhatsApp) ----
function openWaForCode(){
  const id8=pendingOrderId.slice(0,8).toUpperCase();
  const _oprice=activeOffer?fmtEgp(activeOffer.offer_price):fmtEgp(selectedPlan.price);
  const _ousd=activeOffer&&activeOffer.offer_usd!=null?activeOffer.offer_usd:selectedPlan.usd;
  const msg=`* طلب جديد — رقم ${id8}*
_______________
🛠️ *الأداة:* ${selectedTool.name}
⏱️ *المدة:* ${selectedPlan.duration_ar||selectedPlan.duration_en}
💰 *السعر:* ${_oprice} ج.م${_ousd!=null?' | '+_ousd+' دولار':''}${activeOffer?' (عرض)':''}
💳 *الدفع:* ${selectedPay.name}
🔁 *المحوّل منه:* ${senderVal.trim()}
${dataLines()}${discountValid&&discountAmount>0?'🎟️ *كود خصم:* '+discountCode+' (-'+fmtEgp(discountAmount)+' ج.م)\n💰 *الإجمالي بعد الخصم:* '+fmtEgp(getDiscountedPrice())+' ج.م':''}
_______________
ابعتلي الكود من فضلك عشان أأكد الطلب`;
  window.open('https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(msg),'_blank');
}

function sbHeaders(){
  return {'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json','Prefer':'return=minimal'};
}

function latinDigits(v){return String(v||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));}
function egPhone(v){
  const d=latinDigits(v).replace(/[^\d]/g,'').replace(/^0020|^20(?=1\d{9}$)/,'');
  return /^1\d{9}$/.test(d)?'0'+d:d;
}
// what is saved with the order: a wallet number in one form, anything else as typed
function cleanSender(){return selectedPay&&selectedPay.id==='vodafone_cash'?egPhone(senderVal):latinDigits(senderVal).trim();}
function validSender(){
  const v=cleanSender();
  if(selectedPay.id==='vodafone_cash')return /^01[0125][0-9]{8}$/.test(v);
  return v.length>=3;
}

function newId(){
  if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16);});
}

const PROOF_TYPES=['image/jpeg','image/png','image/webp'];
async function onProofPick(inp){
  const ar=currentLang==='ar';
  const f=inp.files&&inp.files[0];
  if(!f)return;
  if(!PROOF_TYPES.includes(f.type))return toast(ar?'الصيغ المسموحة: JPG أو PNG أو WEBP':'Allowed formats: JPG, PNG or WEBP');
  if(f.size>5*1024*1024)return toast(ar?'الصورة لازم تكون أقل من 5 ميجا':'Image must be under 5 MB');
  try{const bmp=await createImageBitmap(f);bmp.close();}
  catch(e){inp.value='';return toast(ar?'الملف ده مش صورة صالحة':'This file is not a valid image');}
  let hash='';
  try{const dig=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());hash=[...new Uint8Array(dig)].map(b=>b.toString(16).padStart(2,'0')).join('');}
  catch(e){}
  clearProof();
  proofHash=hash;proofFile=f;proofUrl=URL.createObjectURL(f);
  const img=document.getElementById('proofImg'),box=document.getElementById('proofPrev');
  if(img)img.src=proofUrl;
  if(box)box.classList.add('on');
}
function clearProof(updateUi){
  if(proofUrl)URL.revokeObjectURL(proofUrl);
  proofFile=null;proofUrl='';proofHash='';
  if(updateUi){
    const box=document.getElementById('proofPrev'),inp=document.getElementById('proofInput');
    if(box)box.classList.remove('on');
    if(inp)inp.value='';
  }
}

// continue order: validate, then open WhatsApp with every detail the customer picked
// ---- success sound (Super Mario) played when the order is confirmed, then WhatsApp opens ----
// The sound is stored as text on purpose: download managers (IDM) grab every .mp3 a page asks for and save it on the
// customer's computer. It is asked for only when the customer reaches the payment step, never on ordinary taps.
const SUCCESS_SND_URL='sounds/success.txt';
let _successLoad=null;
function _getCtx(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;_audioCtx=_audioCtx||new AC();return _audioCtx;}
// phones block sound until the first touch: waking the audio engine is enough, nothing is loaded or played here
function unlockAudio(){try{const ctx=_getCtx();if(ctx&&ctx.state==='suspended')ctx.resume();}catch(e){}}
['pointerdown','touchstart','click'].forEach(function(ev){document.addEventListener(ev,unlockAudio,{capture:true,passive:true});});
function loadSuccessSound(){
  if(_successLoad)return _successLoad;
  const ctx=_getCtx();if(!ctx)return Promise.resolve(null);
  _successLoad=fetch(SUCCESS_SND_URL).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.text();}).then(function(t){
    const s=atob(t.trim()),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
    return new Promise(function(ok,no){const p=ctx.decodeAudioData(b.buffer,ok,no);if(p&&p.catch)p.catch(no);});
  }).catch(function(){_successLoad=null;return null;});
  return _successLoad;
}
function playSuccess(){
  return new Promise(function(resolve){
    let done=false; const fin=function(){ if(!done){done=true;resolve();} };
    setTimeout(fin,3600); // never keep the customer waiting more than this
    const ctx=_getCtx(); if(!ctx)return fin();
    if(ctx.state==='suspended')ctx.resume();
    loadSuccessSound().then(function(buf){
      if(done||!buf)return fin();
      const src=ctx.createBufferSource(); src.buffer=buf; src.connect(ctx.destination); src.onended=fin; src.start(0);
    }).catch(fin);
  });
}
// shake + red border on the input when it is empty / wrong
function shakeField(){
  const el=document.querySelector('#tmBody .sender-input');
  if(!el)return;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  try{el.focus({preventScroll:true});}catch(e){}
  clearTimeout(el._shT); el._shT=setTimeout(()=>el.classList.remove('shake'),1400);
}
let orderSuccess=null;
// ---------- the success screen waits for the delivery ----------
// While the customer stays on it, it follows the order and shows a loading sign. Once the order is delivered the sign goes
// and the details take its place. A guest's order is read with its private link, a signed-in customer's from the account.
let odO=null,odTimer=0,odSince=0;
const odCan=()=>!!(orderSuccess&&(orderSuccess.view||(accountSession&&!orderSuccess.cust)));
const odShut=()=>!!odO&&(odO.status==='cancelled'||odO.status==='refunded');
const odHead=ar=>odShut()?(ar?'الطلب اتقفل':'Order closed'):odO&&odO.status==='completed'?(ar?'طلبك جاهز 🎉':'Your order is ready 🎉'):(ar?'تم تسجيل طلبك':'Order placed');
function odLive(ar){
  const T=(a,e)=>ar?a:e,o=odO||{status:orderSuccess.paid?'paid':'pending'},st=o.status;
  if(st==='cancelled'||st==='refunded')return ordTrack(o,ar);
  if(st==='completed')return ordDelivery(o,ar)||'<b class="od-lt">'+T('طلبك اتنفّذ ✓','Your order is done ✓')+'</b>';
  return '<div class="od-load" role="status"><i class="od-spin"></i><b class="od-lt">'+(st==='pending'?T('مستنيين تأكيد الدفع','Waiting for the payment to be confirmed'):T('الدفع اتأكد، وطلبك بيتجهّز','Payment confirmed, preparing your order'))+'</b>'
    +'<small>'+T('خليك هنا، وبيانات الخدمة هتظهر لوحدها أول ما الطلب يتسلّم.','Stay here: the details appear by themselves once the order is delivered.')+'<br>'
    +(orderSuccess.view?T('ولو خرجت، هتلاقيها في صفحة طلبك.','If you leave, you will find them on your order page.'):T('ولو خرجت، هتلاقيها في «حسابي».','If you leave, you will find them in "My account".'))+'</small></div>'+ordTrack(o,ar);
}
async function odPoll(){
  clearTimeout(odTimer);const s=orderSuccess;if(!s||!odCan())return;
  if(!document.hidden){
    try{
      let o;
      if(s.view)o=await orderByLink(s.view);
      else{const q='orders?order_id=eq.'+encodeURIComponent(s.ref)+'&select=order_id,status,delivery,close_reason';let r;try{r=await accountRest(q,accountSession.access_token);}catch(x){const t=await accountToken();if(!t)throw x;r=await accountRest(q,t);}o=r[0];}
      if(orderSuccess!==s)return;
      if(o&&JSON.stringify([o.status,o.delivery,o.close_reason])!==JSON.stringify(odO&&[odO.status,odO.delivery,odO.close_reason])){
        const was=odO?odO.status:s.paid?'paid':'pending',ar=currentLang==='ar',box=document.getElementById('odLive'),h=document.getElementById('odHead');odO=o;
        if(box)box.innerHTML=odLive(ar);if(h){h.textContent=odHead(ar);h.parentElement.classList.toggle('od-shut',odShut());}
        if(o.status==='completed'&&was!=='completed'){playSuccess();if(box)box.scrollIntoView({behavior:'smooth',block:'center'});}
      }
    }catch(e){if(orderSuccess!==s)return;}
  }
  if(!odO||['pending','paid','processing'].includes(odO.status))odTimer=setTimeout(odPoll,Date.now()-odSince<6e5?5000:15000);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&orderSuccess&&(!odO||odO.status!=='completed'))odPoll();});
let transferRef='',proofHash='',orderEmail='',orderEmailSent=false,orderEmailVerified=false,orderEmailToken='',orderCodeVal='';
let emailVerifyMode=false,otpEmail='',otpSent=false,otpCodeInput='',otpSending=false,otpVerifying=false;
function resetOtpState(){emailVerifyMode=false;otpEmail='';otpSent=false;otpCodeInput='';otpSending=false;otpVerifying=false;}
function otpEmailChanged(v){otpEmail=v;}
function otpCodeChanged(v){otpCodeInput=v;}

async function sendOrderOtp(){
  const ar=currentLang==='ar';
  const em=(otpEmail||'').trim().toLowerCase();
  if(!MAIL_RE.test(em))return toast(ar?'اكتب بريد إلكتروني صحيح':'Enter a valid email');
  if(otpSending)return;
  otpSending=true;renderModal();
  try{
    const r=await fetch(SB_URL+'/functions/v1/order-email-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'send',email:em})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){
      if(d.error==='wait_before_resending'||d.error==='hourly_limit')throw new Error(ar?'استنى شوية قبل ما تبعت تاني':'Wait before resending');
      if(d.error==='email_send_failed')throw new Error(ar?'تعذر إرسال الإيميل. حاول مرة أخرى':'Could not send email. Try again');
      throw new Error(ar?'تعذر إرسال الكود. حاول مرة أخرى':'Could not send code. Try again');
    }
    otpSent=true;
    toast(ar?'تم إرسال الكود على الإيميل ✓':'Code sent to your email ✓');
  }catch(e){toast(e.message);}
  finally{otpSending=false;renderModal();}
}

async function verifyOrderOtp(){
  const ar=currentLang==='ar';
  const em=(otpEmail||'').trim().toLowerCase();
  const c=(otpCodeInput||'').trim();
  if(!/^\d{6}$/.test(c))return toast(ar?'اكتب الكود (6 أرقام)':'Enter the 6-digit code');
  if(otpVerifying)return;
  otpVerifying=true;renderModal();
  try{
    const r=await fetch(SB_URL+'/functions/v1/order-email-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'verify',email:em,code:c})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){
      if(d.error==='too_many_attempts')throw new Error(ar?'محاولات كتير. اطلب كود جديد':'Too many attempts. Request a new code');
      throw new Error(ar?'الكود غلط أو منتهي. حاول تاني':'Invalid or expired code. Try again');
    }
    await saveOrderAfterOtp();
  }catch(e){toast(e.message);otpVerifying=false;renderModal();}
}

async function saveOrderAfterOtp(){
  const ar=currentLang==='ar';
  if(sending)return;sending=true;
  orderEmail=otpEmail.trim().toLowerCase();
  try{
    const _full=balFull(),_cust=asCustomer();
    let proof='';if(proofFile&&!_full){try{proof=await uploadProof(proofFile);}catch(e){console.error('proof upload failed',e);toast(ar?'الصورة ما اترفعتش، ابعتها في الشات':'The picture did not upload, please send it in the chat');}}
    const saved=await saveStoreOrder(proof);
    const _bused=Number(saved.order.balance_used||0);
    // discount use is counted by the server (storefront-api) when the order is saved
    const now=new Date();
    const _oprice=activeOffer?fmtEgp(activeOffer.offer_price):fmtEgp(selectedPlan.price);
    const _ousd=activeOffer&&activeOffer.offer_usd!=null?activeOffer.offer_usd:selectedPlan.usd;
    const _view=goSave(saved);
    const msg=`* طلب جديد — العالمي Store*
_______________
🧾 *رقم الطلب:* ${saved.order.order_id}
🛠️ *الأداة:* ${selectedTool.name}
⏱️ *المدة:* ${selectedPlan.duration_ar||selectedPlan.duration_en}
💰 *السعر:* ${_oprice} ج.م${_ousd!=null?' | '+_ousd+' دولار':''}${activeOffer?' (عرض)':''}
💳 *الدفع:* ${_full?'رصيد الحساب':selectedPay.name}
${_full?'':'🔁 *المحوّل منه:* '+cleanSender()+'\n'}${_bused>0?'💰 *من الرصيد:* '+fmtEgp(_bused)+' ج.م'+(_full?'':' — *الباقي:* '+fmtEgp(Math.max(0,Number(saved.order.price||0)-_bused))+' ج.م')+'\n':''}${otpEmail.trim()?'📧 *الإيميل:* '+otpEmail.trim().toLowerCase()+'\n':''}${_cust?'👥 *طلب لزبون*\n':accountSession?.username?'👤 *الحساب:* '+accountSession.username+'\n':''}${dataLines()}${discountValid&&discountAmount>0?'🎟️ *كود خصم:* '+discountCode+' (-'+fmtEgp(discountAmount)+' ج.م)\n💰 *الإجمالي بعد الخصم:* '+fmtEgp(getDiscountedPrice())+' ج.م\n':''}${proof?'🧾 *صورة التحويل:*\n'+proof+'\n':''}_______________
📅 *التاريخ:* ${now.toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
⏰ *الوقت:* ${now.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})}

${_view&&!_cust?'🔑 *صفحة الطلب:* '+goLink(_view)+'\n\n':''}${_full?'✅ *دفعت من رصيد حسابي*':'✅ *أنا حولت وعايز أكمل الطلب*'}`;
    const link='https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(msg);
    playSuccess();
    orderSuccess={id:String(saved.order.order_id).slice(0,8).toUpperCase(),ref:String(saved.order.order_id),link,tg:/^https:\/\/t\.me\//.test(saved.tg_url||'')?saved.tg_url:'',bal:_bused,cust:_cust,view:_view,paid:saved.order.status==='paid'};
    if(accountSession&&!_cust)accWatch(true);
    odO=null;odSince=Date.now();clearTimeout(odTimer);odTimer=setTimeout(odPoll,2500);
    if(_bused>0){myBal=null;useBal=false;}
    emailVerifyMode=false;
    renderModal();
    toast(ar?'تم تسجيل طلبك رقم '+orderSuccess.ref+' ✓':'Order '+orderSuccess.ref+' saved ✓');
  }catch(e){
    // the balance was expected to cover the order but the server saw less (it changed meanwhile): say so and reload it
    if(useBal){toast(balFull()&&/invalid|تعذر|Could not/i.test(e.message||'')?accountErrText('balance_changed'):(e.message||'حصلت مشكلة في تسجيل الطلب'));myBal=null;loadMyBalance(true);}
    else toast(e.message||'حصلت مشكلة في تسجيل الطلب');
  }
  finally{sending=false;otpVerifying=false;}
}

async function continueOrder(){
  const _full=balFull();
  if(!selectedTool||!selectedPlan||!selectedPay)return toast(accountText('اختار كل الخيارات الأول','Choose all the options first'));
  if(!_full&&selectedPay.id==='balance')return toast(currentLang==='ar'?'رصيدك مبقاش مكفي، ارجع واختار طريقة دفع للباقي':'Balance is not enough; choose a payment method for the rest');
  if(!_full&&!validSender()){shakeField();return toast(selectedPay.id==='vodafone_cash'?accountText('اكتب رقم المحفظة اللي حولت منه (11 رقم يبدأ بـ 01)','Enter the wallet number you sent from (11 digits, starts with 01)'):accountText('اكتب اسم اليوزر نيم الصحيح','Enter the correct username'));}
  if(sending)return;
  // signed-in customers are already verified by their login: no email code, save the order directly
  if(accountSession){otpEmail=asCustomer()?'':accountSession.email||'';emailVerifyMode=false;toast(currentLang==='ar'?'⏳ جاري تسجيل الطلب...':'⏳ Saving your order...');return saveOrderAfterOtp();}
  otpEmail=accountSession?.email||otpEmail||'';
  emailVerifyMode=true;
  otpSent=false;otpCodeInput='';
  slideDir=1;renderModal();
  if(accountSession?.email&&MAIL_RE.test(otpEmail))sendOrderOtp();
}

// shrink the screenshot, upload it to Supabase Storage (bucket "proofs") and return its public link
async function uploadProof(file){
  const blob=await shrinkImage(file);
  // long random name: the link works for whoever has it, but can't be guessed
  const rnd=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const name=Date.now()+'-'+rnd+'.jpg';
  const r=await fetch(SB_URL+'/storage/v1/object/proofs/'+name,{method:'POST',
    headers:{'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'image/jpeg','x-upsert':'false'},body:blob});
  if(!r.ok)throw new Error('upload '+r.status+' '+await r.text().catch(()=>''));
  return SB_URL+'/storage/v1/object/public/proofs/'+name;
}
function shrinkImage(file){
  return new Promise((resolve,reject)=>{
    const img=new Image(),u=URL.createObjectURL(file);
    img.onload=()=>{
      const max=1280,k=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas');
      c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(u);
      c.toBlob(b=>b?resolve(b):reject(new Error('compress')),'image/jpeg',0.82);
    };
    img.onerror=()=>{URL.revokeObjectURL(u);reject(new Error('bad image'));};
    img.src=u;
  });
}

async function startConfirm(){return continueOrder();}
async function verifyCode(){return toast('Order confirmation is saved automatically.');}
// go back one step: payment -> durations ; details -> payment methods

// direct-download buttons per tool (link is not shown anywhere on the page)
const TOOL_DL={umt:'aHR0cHM6Ly9oYWFmZWRrLm9ubGluZS9kbF83ZGYwM2M0MzJmZmM4Yjc0L0hhYWZlZGstQTEyLXYxNy1QYXMtSGFhZmVkay56aXA/dj0xNzA5MA=='};
function downloadTool(id){
  const enc=TOOL_DL[id];
  if(!enc)return;
  const a=document.createElement('a');
  a.href=atob(enc);
  a.download='';
  a.rel='noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
// two link buttons inside SK.UNLOCKER: register (right) and download (left)
const TOOL_LINKS={
  mobiledit:{download:'aHR0cHM6Ly9tZWdhLm56L2ZpbGUvMTd4V1FKNksjWUNQaEdaVXVBVWtfWFVOQ09BX1Qzc3A1STQzRV9fVGpRWUNkOVRwaWkyTQ=='},
  unlocktool:{register:'aHR0cHM6Ly91bmxvY2t0b29sLm5ldC9yZWdpc3Rlci8=',download:'aHR0cHM6Ly9maWxlLnVubG9ja3Rvb2wubmV0Lw=='},
  skulocker:{register:'aHR0cHM6Ly9zLWstdW5sb2NrZXIuY29tL2xvZ2luL3JlZ2lzdGVyLnBocA==',download:'aHR0cHM6Ly9zLWstdW5sb2NrZXIuY29tL2Rvd25sb2Fkcy5waHA='}
};
function openToolLink(id,key){
  const l=TOOL_LINKS[id]&&TOOL_LINKS[id][key];
  if(l)window.open(atob(l),'_blank','noopener');
}
function ringHtml(onclickJs,label,variant,icon){
  return `<button class="ring-dl" type="button" data-state="idle" onclick="${onclickJs}"><span class="dl-label"><span>${icon||'&#8595;'}</span>${label}</span><svg class="dl-ring" viewBox="0 0 32 32" aria-hidden="true"><circle class="track" cx="16" cy="16" r="13"/><circle class="bar" cx="16" cy="16" r="13"/></svg><svg class="dl-check" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg></button>`;
}
function getLinkUrl(id,key){
  if(key==='dl'){const b=TOOL_DL[id];return b?atob(b):'';}
  const l=TOOL_LINKS[id]&&TOOL_LINKS[id][key];
  return l?atob(l):'';
}
// the button shrinks into a ring, the ring fills, then the check appears and the link opens
function ringRun(btn,id,key){
  if(btn.dataset.state&&btn.dataset.state!=='idle')return;
  const url=getLinkUrl(id,key);
  const bar=btn.querySelector('.bar');
  btn.dataset.state='loading';
  bar.style.transition='none';bar.style.strokeDashoffset='81.7';
  void bar.getBoundingClientRect();
  bar.style.transition='stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1)';
  bar.style.strokeDashoffset='0';
  setTimeout(function(){
    btn.dataset.state='done';
    if(url)goExternal(url);
  },1250);
  setTimeout(function(){
    btn.dataset.state='idle';
    bar.style.transition='none';bar.style.strokeDashoffset='81.7';
  },3200);
}
function renderModal(){
  if(!selectedTool)return;
  const icHtml=toolIcHtml(selectedTool);
  const pnl=buildPanel();
  const dlBtn=(TOOL_DL[selectedTool.id])
    ?ringHtml(`event.stopPropagation();ringRun(this,'${selectedTool.id}','dl')`,currentLang==='ar'?'تحميل الأداة':'Download tool'):'';
  const ar0=currentLang==='ar';
  const lkDefs=[['register','👤 '+(ar0?'إنشاء حساب':'Create account'),'dl-reg'],['download','⬇️ '+(selectedTool.id==='mobiledit'?(ar0?'التحميل':'Download'):(ar0?'تحميل الأداة':'Download tool')),'dl-get']];
  const isUT=selectedTool.id==='unlocktool';
  const lkOrder=lkDefs;
  const lkBtns=(TOOL_LINKS[selectedTool.id])
    ?lkOrder.filter(d=>TOOL_LINKS[selectedTool.id][d[0]]).map(d=>d[0]==='download'
        ?ringHtml(`event.stopPropagation();ringRun(this,'${selectedTool.id}','download')`,d[1].replace(/^\S+\s/,''),'',"&#8595;")
        :ringHtml(`event.stopPropagation();ringRun(this,'${selectedTool.id}','register')`,d[1].replace(/^\S+\s/,''),'alt','&#43;')).join(''):'';
  const lk=lkBtns?`<div class="dl-row">${lkBtns}</div>`:'';
  const hasAcc=needsAccountStage()||stage==='account';
  let stepIdx;
  if(offerFlow()){stepIdx=stage==='account'?0:stage==='pay'?(hasAcc?1:0):(hasAcc?2:1);}
  else{stepIdx=stage==='plan'?0:stage==='account'?1:stage==='pay'?(hasAcc?2:1):hasAcc?3:2;}
  updateFlow(stepIdx);
  const durTxt=selectedPlan?(ar0?(selectedPlan.duration_ar||selectedPlan.duration_en):(selectedPlan.duration_en||selectedPlan.duration_ar)):'';
  const durTxt0=durTxt;
  const displayP=getDisplayPrice();
  const priceTxt=displayP!=null?fmtEgp(displayP)+(ar0?' جنيه':' EGP'):'';
  const usdHead=selectedPlan&&displayP!=null?usdTxt(activeOffer&&activeOffer.offer_usd!=null?activeOffer.offer_usd:selectedPlan.usd,selectedPlan.usdUnit):'';
  const _arN=['٠','١','٢','٣','٤'];
  let _sn;
  if(offerFlow()){_sn=hasAcc?{account:1,pay:2,details:3}:{pay:1,details:2};}
  else{_sn=hasAcc?{plan:1,account:2,pay:3,details:4}:{plan:1,pay:2,details:3};}
  const sn=_sn[stage]||1;
  const stTitle=stage==='plan'?(selectedTool.sup?(ar0?'اختار الخدمة':'Choose a service'):ar0?'اختار المدة':'Choose duration'):stage==='account'?(planNeed()&&planNeed().account==='ask'&&!toolAccountType?(ar0?'جديد ولا تجديد؟':'New or renewal?'):(ar0?'بيانات مطلوبة للتنفيذ':'Details we need')):stage==='pay'?(ar0?'طريقة الدفع':'Payment method'):(selectedPay&&selectedPay.id==='balance'?(ar0?'أكّد الطلب':'Confirm order'):(ar0?'حوّل وأكّد الطلب':'Transfer and confirm'));
  const offerTag=activeOffer?`<span class="tm-offer-tag">${ar0?'🔥 عرض':'🔥 Offer'}</span>`:'';
  const sub=stage==='plan'?'':`<div class="tm-sub">${offerTag}<span>⏱ ${durTxt0}</span>${priceTxt?`<span>${priceTxt}</span>`:''}${usdHead?`<span class="tm-usd" dir="ltr">${usdHead}</span>`:''}${stage==='details'&&selectedPay?`<span>${selectedPay.name}</span>`:''}</div>`;
  const toolBar=`<div class="tm-tool">${icHtml}<div class="tm-tool-info"><div class="tool-nm">${selectedTool.name}</div>${sub}</div><button type="button" class="nx-x" onclick="event.stopPropagation();closeTool()" aria-label="${ar0?'إغلاق':'Close'}">&times;</button></div>`;
  const head=document.getElementById('tmHead');
  if(head)head.innerHTML=toolBar;
  const backBtn=(stepIdx>0&&!orderSuccess)?`<button type="button" class="nx-back" onclick="event.stopPropagation();goBack()">${ar0?'→ رجوع':'← Back'}</button>`:'';
  document.getElementById('tmBody').dataset.stage=stage;
  document.getElementById('tmBody').innerHTML=
    `${head?'':toolBar}${stage==='plan'?dlBtn+lk:''}${stepIdx===0&&(!selectedTool.sup||hasHourPlan(selectedTool.name))?pnl.policy:''}<div class="stage-title">${stTitle}</div>${pnl.inline}${pnl.payBlock}${backBtn}`;
  const tb=document.getElementById('tmBody');
  tb.classList.remove('slide-fwd','slide-back');
  const playCascade=cascadeNext||slideDir!==0;
  cascadeNext=false;
  tb.classList.remove('cascade');
  if(playCascade){
    let hi=0;
    tb.querySelectorAll('.tm-tool,.dl-row,#tmBody > .ring-dl,.policy-box,.stage-title,.inline-pay-t,.sel-confirm,.pay-info,.account-choice,.account-new-info,.account-renew-form').forEach(el=>{el.style.setProperty('--i',hi++);});
    tb.querySelectorAll('.ip-btn,.inline-pay .pay-opt').forEach((el,i)=>{el.style.setProperty('--i',i);});
    void tb.offsetWidth; tb.classList.add('cascade');
  }
  if(slideDir){ void tb.offsetWidth; tb.classList.add(slideDir>0?'slide-fwd':'slide-back'); slideDir=0; }
  placeRings();
}

function filterToolsBase(){
  const list=getFiltered();
  const grid=document.getElementById('toolsGrid');
  const nr=document.getElementById('noResults');
  const cnt=document.getElementById('toolsCount');
  if(!TOOLS.length&&!sbLoaded)return; // still loading: the grey cards stay
  if(!list.length){grid.innerHTML='';nr.style.display='';cnt.textContent='';return}
  nr.style.display='none';
  cnt.textContent=currentLang==='en'?list.length+' tools':list.length+' أداة';
  const ar=currentLang==='ar';
  const own=list.filter(t=>!t.sup),q=document.getElementById('searchInput').value.trim();
  if(activeCat==='all'&&!q&&own.length<list.length){
    const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length,few=cols>3?cols:6;      // one full row; on a phone two rows (or three of two)
    toolsLeft=[];_view='';
    fillGrid(grid,own.map(toolCard).concat(...SVC_SECS.map(([id,a,e,hue])=>{
      const l=list.filter(t=>t.sup&&t.cat===id);if(!l.length)return [];
      const c=CATS.find(x=>x.id===id),n=TOOLS.filter(t=>t.cat===id).length;
      return [`<div class="svc-h" style="--h:${hue}"><h3>${_esc(ar?(c&&c.name||a):(c&&c.name_en||e))}</h3><button type="button" onclick="openSection('${id}')">${ar?'عرض الكل ('+n+') ←':'See all ('+n+') →'}</button></div>`].concat(l.slice(0,few).map(toolCard));
    })));
  }else{
    const all=own.length?own.concat(list.filter(t=>t.sup)):list,view=activeCat+'|'+q+'|'+currentLang;
    if(view!==_view)_shown=TOOLS_PAGE; // the same list drawn again keeps the pages already opened
    _view=view;toolsLeft=all.slice(_shown);
    fillGrid(grid,all.slice(0,_shown).map(toolCard));
    toolsMore(grid);
  }
}
let _view='',_shown=48;
// draws the grid by touching only what changed: a card that is already there stays as it is, so its
// picture is not loaded again and nothing blinks. items: one html string for each card or heading
function fillGrid(grid,items){
  const want=new Set(items),old=new Map();
  [...grid.children].forEach(n=>{if(n._h&&want.has(n._h)&&!old.has(n._h))old.set(n._h,n);else n.remove();});
  let at=grid.firstElementChild,run=[];
  const kept=old.size>0,put=()=>{
    if(!run.length)return;
    const tp=document.createElement('template');tp.innerHTML=run.join('');const kids=[...tp.content.children];
    kids.forEach((n,i)=>{n._h=run[i];if(kept)n.style.animation='none';});
    grid.insertBefore(tp.content,at);tintToolCards(kids);run=[];
  };
  items.forEach(h=>{const n=old.get(h);if(!n){run.push(h);return;}put();old.delete(h);if(n===at)at=at.nextElementSibling;else grid.insertBefore(n,at);});
  put();
}
const TOOLS_PAGE=48;let toolsLeft=[],_moreObs=null;
function openSection(id){setCat(id);const w=document.getElementById('catTabs'),a=w.querySelector('.active');if(a)a.scrollIntoView({block:'nearest',inline:'center'});scrollTo({top:w.getBoundingClientRect().top+scrollY-70,behavior:'smooth'});}
// the rest of a long list is added when its end comes into view
function toolsMore(grid){
  _moreObs&&_moreObs.disconnect();
  if(!toolsLeft.length)return;
  const b=document.createElement('button');b.type='button';b.className='tools-more';b.textContent=currentLang==='ar'?'عرض باقي الأدوات ('+toolsLeft.length+')':'Show the rest ('+toolsLeft.length+')';
  const go=()=>{if(!b.isConnected)return;_moreObs&&_moreObs.disconnect();b.remove();_shown+=TOOLS_PAGE;filterToolsBase();applyOfferBadges();};
  b.onclick=go;grid.appendChild(b);
  if('IntersectionObserver' in window){_moreObs=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting))go();},{rootMargin:'500px'});_moreObs.observe(b);}
}
function toolCard(t){
  const ar=currentLang==='ar';
  const icHtml=toolIcHtml(t);
  const plans=getPlans(t.name);
  const priced=_fromPlans(plans);
  const isSel=selectedTool&&selectedTool.id===t.id;
  let priceHtml='';
  if(priced.length){
    const min=Math.min(...priced.map(p=>Number(p.price)));
    const single=priced.length===1;
    priceHtml=`<div class="tool-price">${ar?(single?'':'من ')+fmtEgp(min)+' ج.م':(single?'EGP ':'from EGP ')+fmtEgp(min)}</div>`;
    const mp=priced.find(p=>Number(p.price)===min),u=mp?usdTxt(mp.usd,mp.usdUnit):'';
    if(u)priceHtml+=`<div class="tool-usd" dir="ltr">${u}</div>`;
  }else if(sbLoaded){
    priceHtml=`<div class="tool-price tool-price-no">${ar?'السعر على الواتساب':'Price on WhatsApp'}</div>`;
  }
  const headClick='';
  const hue=t.sup?` style="--tc:hsl(${t.hue?t.hue+' 85%':((svcSec(t.cat)||[])[3]||262)+' 75%'} 58%)"`:'';
  const cardClick=isSel?` onclick="event.stopPropagation()"`:` onclick="selectTool('${t.id}')"`;
  const ob=toolOfferBadge(t);
  return `<div id="tc_${t.id}" class="tool-card${isSel?' selected':''}${ob?' has-offer':''}"${hue}${cardClick}>${ob}
    <div class="tool-head"${headClick}>
    ${icHtml}
    <div class="tool-nm">${t.name}</div>
    ${priceHtml}
    </div>
  </div>`;
}
// best live discount on a tool -> small badge in the card corner
function toolOfferBadge(t){
  if(typeof OFFERS==='undefined'||!OFFERS.length)return '';
  const now=new Date();let best=0;
  OFFERS.forEach(o=>{const tt=o.plan&&o.plan.tool;if(!tt||(tt.key!==t.id&&tt.name!==t.name))return;if(o.expires_at&&new Date(o.expires_at)<=now)return;
    const op=Number(o.offer_price)||0,pp=Number(o.plan.price)||0;if(pp>0&&op<pp)best=Math.max(best,Math.round((1-op/pp)*100));});
  return best>0?'<span class="tc-badge">-'+best+'%</span>':'';
}
// offers arrive after the grid: add the badges in place (no re-render)
function applyOfferBadges(){
  TOOLS.forEach(t=>{
    const card=document.getElementById('tc_'+t.id);if(!card||card.querySelector('.tc-badge'))return;
    const ob=toolOfferBadge(t);if(!ob)return;
    card.insertAdjacentHTML('afterbegin',ob);card.classList.add('has-offer');card._h=toolCard(t); // the next drawing finds it as it is
  });
}
// glow colour taken from the tool's own logo (its most common saturated hue)
const _tintCache={};
function logoHue(src){
  if(_tintCache[src]!==undefined)return Promise.resolve(_tintCache[src]);
  return new Promise(res=>{
    const im=new Image();im.crossOrigin='anonymous';
    im.onload=()=>{try{
      const c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d');x.drawImage(im,0,0,24,24);
      const d=x.getImageData(0,0,24,24).data,bins=new Array(12).fill(0),sum=new Array(12).fill(0);
      for(let i=0;i<d.length;i+=4){
        const r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255,a=d[i+3]/255;if(a<.5)continue;
        const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,ch=mx-mn;if(ch<.18||l<.12||l>.92)continue;
        let h=mx===r?((g-b)/ch)%6:mx===g?(b-r)/ch+2:(r-g)/ch+4;h=(h*60+360)%360;
        const k=Math.floor(h/30)%12,w=ch*a;bins[k]+=w;sum[k]+=h*w;
      }
      let bk=-1,bv=0;bins.forEach((v,k)=>{if(v>bv){bv=v;bk=k;}});
      _tintCache[src]=bv>6?Math.round(sum[bk]/bins[bk]):null; // too little colour (black / grey / white logos) -> brand purple
    }catch(e){_tintCache[src]=null;}res(_tintCache[src]);};
    im.onerror=()=>{_tintCache[src]=null;res(null);};
    im.src=src;
  });
}
function tintToolCards(cards){
  cards.forEach(card=>{
    const img=card.querySelector('img.tool-ic');if(!img||/logos\/t\//.test(img.src))return; // the colours of logos/t are known already (SVC_LOGO)
    const go=()=>logoHue(img.src).then(h=>{if(h!=null)card.style.setProperty('--tc','hsl('+h+' 85% 58%)');});
    if(img.complete&&img.naturalWidth)go();else img.addEventListener('load',go,{once:true}); // a picture far down the page is not fetched just for its colour
  });
}


// ---- expanding search (tap the icon -> it grows into a field) ----
function openSearch(){
  const w=document.getElementById('searchWrap'),i=document.getElementById('searchInput');
  w.classList.add('open');
  setTimeout(function(){try{i.focus();}catch(e){}},120);
}
function closeSearch(clear){
  const w=document.getElementById('searchWrap'),i=document.getElementById('searchInput');
  if(clear&&i.value){i.value='';mdInput(true);}
  w.classList.remove('open'); i.blur();
}
function searchBlur(){
  const i=document.getElementById('searchInput');
  setTimeout(function(){ if(!i.value.trim()&&document.activeElement!==i&&!(document.activeElement&&document.activeElement.classList.contains('search-x')))closeSearch(false); },150);
}
function filterTools(){
  filterToolsBase();
  try{renderHero();}catch(e){}
  if(selectedTool)renderModal();
}

function toggleTool(id){
  if(selectedTool&&selectedTool.id===id){closeTool(id);return}
  selectTool(id);
}

// slow, soft scroll with ease-in-out (no fast jump)
function easeScrollTo(targetY,duration){
  const startY=window.scrollY, dist=targetY-startY;
  const t0=performance.now();
  function step(now){
    const p=Math.min(1,(now-t0)/duration);
    const e=p<0.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
    window.scrollTo(0,startY+dist*e);
    if(p<1)requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function openOrderStatus(ref){
  closeTool();
  if(accountSession){
    openAccountHistory();
    let n=0;const find=()=>{const rows=[...document.querySelectorAll('.acp-ord')];const row=rows.find(r=>r.textContent.indexOf(ref)>=0);
      if(row){row.classList.add('open');setTimeout(()=>row.scrollIntoView({behavior:'smooth',block:'center'}),120);return;}
      if(n++<30)setTimeout(find,250);};
    setTimeout(find,400);return;
  }
  openAccount();accountMode='track';renderAccount();
  setTimeout(()=>{const i=document.getElementById('trkRef');if(!i)return;i.value=ref;const f=i.closest('form');if(f&&f.requestSubmit)f.requestSubmit();},150);
}
function closeTool(){
  if(tmDepth>0&&!tmFromPop){ const d=tmDepth; tmDepth=0; tmSilent=true; try{ history.go(-d); }catch(e){ tmSilent=false; } }
  const tm=document.getElementById('toolModal');
  const box=tm.querySelector('.tm-box');
  // the box shrinks back into the tool card it came from
  const card=selectedTool&&document.getElementById('tc_'+selectedTool.id);
  if(card&&card.offsetParent){
    const c=card.getBoundingClientRect(), bb=box.getBoundingClientRect();
    box.style.setProperty('--ox',(c.left+c.width/2-(bb.left+bb.width/2))+'px');
    box.style.setProperty('--oy',(c.top+c.height/2-(bb.top+bb.height/2))+'px');
  }else{box.style.setProperty('--ox','0px');box.style.setProperty('--oy','0px');}
  box.classList.remove('open-zoom','close-zoom');
  void box.offsetWidth;
  box.classList.add('close-zoom');
  tm.classList.add('closing');
  clearTimeout(closeTimer);
  closeTimer=setTimeout(()=>{tm.style.display='none';tm.classList.remove('closing');box.classList.remove('close-zoom');filterTools();},320);
  {const sb=document.getElementById('summaryBox');if(sb)sb.style.display='none';}
  selectedTool=null;selectedPlan=null;selectedPay=null;senderVal='';clearProof();pendingOrderId=null;codeVal='';orderSuccess=null;transferRef='';proofHash='';orderEmail='';orderEmailSent=false;orderEmailVerified=false;orderEmailToken='';orderCodeVal='';toolAccountType='';toolData={};discountCode='';discountAmount=0;discountValid=false;discountChecking=false;activeOffer=null;offerViaPlan=false;
  document.body.style.overflow='';
  if(location.hash.startsWith('#tool='))history.replaceState(null,'',location.pathname+location.search);
}

function selectTool(id){
  if(selectedTool&&selectedTool.id===id)return;
  selectedTool=TOOLS.find(t=>t.id===id);stage='plan';useBal=false;myBal=null;planFind='';qtyWait=false;
  if(history.replaceState)history.replaceState(null,'','#tool='+id);for(const k in ringMem)delete ringMem[k];selectedPlan=null;selectedPay=null;senderVal='';clearProof();pendingOrderId=null;codeVal='';orderSuccess=null;transferRef='';proofHash='';orderEmail='';orderEmailSent=false;orderEmailVerified=false;orderEmailToken='';orderCodeVal='';toolAccountType='';toolData={};discountCode='';discountAmount=0;discountValid=false;discountChecking=false;activeOffer=null;offerViaPlan=false;
  document.getElementById('durSec').style.display='none';
  document.getElementById('paySec').style.display='none';
  document.getElementById('summaryBox').style.display='none';
  document.getElementById('plansGrid').innerHTML='';
  clearTimeout(closeTimer);
  const tm=document.getElementById('toolModal');
  const box=tm.querySelector('.tm-box');
  box.classList.remove('close-zoom');
  tm.classList.remove('closing');
  tm.style.display='flex';
  // the panel grows out of the tool card that was tapped
  const card=document.getElementById('tc_'+id);
  box.classList.remove('open-zoom');
  if(card&&card.offsetParent){
    const c=card.getBoundingClientRect(), bb=box.getBoundingClientRect();
    box.style.setProperty('--ox',(c.left+c.width/2-(bb.left+bb.width/2))+'px');
    box.style.setProperty('--oy',(c.top+c.height/2-(bb.top+bb.height/2))+'px');
    void box.offsetWidth; box.classList.add('open-zoom');
    setTimeout(()=>box.classList.remove('open-zoom'),500);
  }else{box.style.setProperty('--ox','0px');box.style.setProperty('--oy','0px');}
  document.body.style.overflow='hidden';
  pushTm();
  cascadeNext=true;
  renderModal();
  setTimeout(filterToolsBase,600);
}

function resetOrderState(){ pendingOrderId=null; codeVal=''; resetOtpState(); }
function selectPlanOpt(pid){
  const next=getPlans(selectedTool.name).find(p=>p.id===pid)||null;
  if(next&&(!selectedPlan||selectedPlan.id!==next.id)) resetOrderState();
  selectedPlan=next&&next.svc?{...next}:next;           // a copy: the quantity changes its price
  activeOffer=planOffer(next);offerViaPlan=!!activeOffer;
  renderModal();
  checkReady();
}

function renderPayments(){
  document.getElementById('payRow').innerHTML=PAYMENTS.map(p=>
    `<div class="pay-opt" id="po_${p.id}" onclick="selectPay('${p.id}')">
      <div class="pay-ic">${p.logo?'<img class="pay-img" src="'+p.logo+'" alt="">':p.icon}</div>
      <div class="pay-nm">${p.name}</div>
    </div>`
  ).join('');
}

function copyAmount(btn){
  const v=String(Math.max(0,getDiscountedPrice()-balUse())||'');if(!v)return;
  const done=()=>{toast(currentLang==='ar'?'اتنسخ المبلغ ✓':'Amount copied ✓');};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(done,()=>fallbackCopy(v,done));else fallbackCopy(v,done);
}
function copyPay(id,btn){
  const txt=PAY_COPY[id]||'';
  const done=()=>{
    if(btn&&btn.classList.contains('cm')){
      btn.dataset.state='copied';
      clearTimeout(btn._cmT);
      btn._cmT=setTimeout(()=>{btn.dataset.state='idle';},1800);
    }else toast(currentLang==='ar'?'اتنسخ الرقم ✓':'Number copied ✓');
  };
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(done,()=>fallbackCopy(txt,done));
  }else fallbackCopy(txt,done);
}
function fallbackCopy(txt,done){
  const ta=document.createElement('textarea');
  ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';
  document.body.appendChild(ta);ta.select();
  try{document.execCommand('copy');done()}catch(e){}
  ta.remove();
}

function selectPay(id){
  const next=PAYMENTS.find(p=>p.id===id)||null;
  if(next&&(!selectedPay||selectedPay.id!==next.id)) resetOrderState();
  selectedPay=next;
  renderModal();
  checkReady();
}

function checkReady(){
  // The order flow now lives entirely inside the tool modal (plan -> pay -> details + swipe).
  // The old page-level summary box is legacy: showing it caused a stale summary to stay on the
  // page after the modal closed (state reset to null) and its swipe then failed with
  // "اختار كل الخيارات الأول". Keep it hidden always.
  const box=document.getElementById('summaryBox');
  if(box) box.style.display='none';
}

// swipe-to-confirm: drag the knob to the end to send the order
let swDrag=null;
function swReset(root){
  root.classList.remove('ok');
  const k=root.querySelector('.sw-knob');
  k.style.transform='translateX(0)';k.innerHTML='&#10148;';
  root.querySelector('.sw-fill').style.width='0';
}
document.addEventListener('pointerdown',function(e){
  const knob=e.target.closest&&e.target.closest('.sw-knob');if(!knob)return;
  const root=knob.closest('.swipe-cta');if(!root||root.classList.contains('ok'))return;
  const maxX=root.clientWidth-knob.offsetWidth-10;
  swDrag={root,knob,startX:e.clientX,x:0,maxX};
  root.classList.add('dragging');
  if(knob.setPointerCapture)knob.setPointerCapture(e.pointerId);
  e.preventDefault();
});
document.addEventListener('pointermove',function(e){
  if(!swDrag)return;
  let x=e.clientX-swDrag.startX;
  x=Math.max(0,Math.min(swDrag.maxX,x));
  swDrag.x=x;
  swDrag.knob.style.transform='translateX('+x+'px)';
  swDrag.root.querySelector('.sw-fill').style.width=(x+swDrag.knob.offsetWidth+5)+'px';
});
function swEnd(){
  if(!swDrag)return;
  const d=swDrag;swDrag=null;
  d.root.classList.remove('dragging');
  if(d.x>=d.maxX*0.85){
    d.root.classList.add('ok');
    d.knob.style.transform='translateX('+d.maxX+'px)';
    d.knob.innerHTML='&#10003;';
    d.root.querySelector('.sw-fill').style.width='100%';
    const act=d.root.dataset.act||'completeOrder';
    setTimeout(function(){ if(typeof window[act]==='function') window[act](); },250);
    setTimeout(function(){swReset(d.root);},1800);
  }else{
    d.knob.style.transform='translateX(0)';
    d.root.querySelector('.sw-fill').style.width='0';
  }
}
document.addEventListener('pointerup',swEnd);
document.addEventListener('pointercancel',swEnd);
// order button (replaced the swipe): one tap runs data-act; locked until the action finishes so a double tap can't send twice
document.addEventListener('click',function(e){
  const b=e.target.closest&&e.target.closest('.order-cta[data-act]');if(!b)return;
  e.preventDefault();e.stopPropagation();
  if(b.dataset.busy)return;
  const fn=window[b.dataset.act];if(typeof fn!=='function')return;
  b.dataset.busy='1';b.classList.add('busy');b.setAttribute('aria-busy','true');
  const done=function(){delete b.dataset.busy;b.classList.remove('busy');b.removeAttribute('aria-busy');};
  if(navigator.vibrate)try{navigator.vibrate(10);}catch(_){}
  Promise.resolve().then(function(){return fn();}).catch(function(err){console.warn(err);}).then(function(){setTimeout(done,400);});
},true);
async function completeOrder(){return continueOrder();}
renderCats();filterTools();loadCatalog();loadOffers().then(()=>{renderOffersBanner();applyOfferBadges();if(window.updateNavOffersCount)updateNavOffersCount();});

// offers banner above the tools (approved design): 🔥 title + "nearest offer ends in …" + "up to X%" pill,
// then a sliding row of offer chips; a chip opens that offer's order directly (offerOrder)
const OF_H='alalmie_offers_h'; // the banner's height, so index.html can keep its place next time
function renderOffersBanner(){
  const wrap=document.getElementById('offersBanner');
  if(!wrap)return;
  const ar=currentLang==='ar';
  const L=liveOffersByPlan().map(o=>{const pp=Number(o.plan.price)||0,op=Number(o.offer_price)||0;return {o,d:pp>0&&op<pp?Math.round((1-op/pp)*100):0};});
  clearInterval(renderOffersBanner._t);
  wrap.style.minHeight='';
  if(!L.length){wrap.style.display='none';wrap.innerHTML='';try{if(_offersLoaded)localStorage.setItem(OF_H,'0');}catch(e){}return;}
  L.sort((a,b)=>b.d-a.d);
  const n=L.length,max=Math.max(...L.map(x=>x.d));
  const title=ar
    ?(n===1?'عرض واحد شغال':n===2?'عرضين شغالين':n<=10?n+' عروض شغالة':n+' عرض شغال')
    :(n===1?'1 live offer':n+' live offers');
  const cur=ar?'ج.م':'EGP';
  const chip=(x,dup)=>{const o=x.o,t=o.plan.tool;
    const logo=t.logo_url?'<img src="'+_esc(t.logo_url)+'" alt="" loading="lazy">':'<i class="logo-txt" style="background:'+_esc(t.logo_bg||'#7C4DFF')+'">'+_esc(t.logo_text||t.name.slice(0,3))+'</i>';
    const dur=ar?(o.plan.duration_ar||''):(o.plan.duration_en||o.plan.duration_ar||'');
    return '<button type="button" class="of-chip'+(dup?' dup" tabindex="-1" aria-hidden="true"':'"')+' onclick="offerOrder('+_js(t.key)+','+_js(o.plan_id)+')">'
      +logo+'<span class="ci"><b>'+_esc(t.name)+'</b><span>'+_esc(dur)+'</span></span>'
      +'<span class="cp"><s>'+fmtEgp(o.plan.price)+'</s><b>'+fmtEgp(o.offer_price)+' '+cur+'</b>'+(function(u){return u?'<em dir="ltr">'+u+'</em>':'';})(usdTxt(o.offer_usd!=null?o.offer_usd:o.plan.usd,o.plan.usd_unit))+'</span>'
      +(x.d?'<span class="cd"><bdi dir="ltr">-'+x.d+'%</bdi></span>':'')+'</button>';};
  wrap.style.display='';
  wrap.innerHTML='<i class="of-ring" aria-hidden="true"><i></i></i><div class="of-head"><span class="of-fire" aria-hidden="true">🔥</span>'
    +'<div class="of-t"><b>'+title+'</b><small class="of-ends"></small></div>'
    +(max?'<button type="button" class="of-max" onclick="openOffers()">'+(ar?'خصم لحد ':'Up to ')+'<bdi dir="ltr">'+max+'%</bdi>'+(ar?'':' off')+'</button>':'')+'</div>'
    +'<div class="of-rail'+(n>1?' loop':'')+'"><div class="of-track" style="--of-dur:'+Math.max(18,n*5)+'s">'
    +L.map(x=>chip(x)).join('')+(n>1?L.map(x=>chip(x,1)).join(''):'')+'</div></div>';
  const ends=L.map(x=>x.o.expires_at&&new Date(x.o.expires_at).getTime()).filter(Boolean);
  const tick=()=>{const e=wrap.querySelector('.of-ends');if(!e)return;const now=Date.now(),left=ends.filter(v=>v>now);
    e.innerHTML=left.length?(ar?'أقرب عرض بيخلص بعد ':'Nearest offer ends in ')+'<em>'+nxLeft(Math.min(...left)-now,ar)+'</em>':(ar?'لفترة محدودة':'Limited time');
    document.querySelectorAll('.ip-ends[data-end]').forEach(s=>{s.textContent=(ar?'ينتهي بعد ':'Ends in ')+nxLeft(Number(s.dataset.end)-now,ar);});};
  tick();renderOffersBanner._t=setInterval(tick,1000);
  try{if(wrap.offsetHeight)localStorage.setItem(OF_H,wrap.offsetHeight);}catch(e){}
}
// touch: hold the chip row still while a finger is on it
document.addEventListener('pointerdown',e=>{const r=e.target.closest&&e.target.closest('.of-rail');if(r){r.classList.add('hold');clearTimeout(r._h);}});
document.addEventListener('pointerup',()=>{document.querySelectorAll('.of-rail.hold').forEach(r=>{clearTimeout(r._h);r._h=setTimeout(()=>r.classList.remove('hold'),1200);});});

// hero above the mode switch (approved design): headline, line, and 3 facts (tool count, payments, WhatsApp)
function renderHero(){
  const h=document.getElementById('hero');if(!h)return;
  const ar=currentLang==='ar',n=(typeof TOOLS!=='undefined'&&TOOLS.length)||0;
  h.innerHTML=ar
    ?'<h2 class="hero-t">فعّل أداتك <em>في دقايق</em></h2><p>أدوات السوفت وير — أنلوك، FRP، سكيماتك وتفعيلات</p>'
      +'<div class="trust">'+(n?'<span><b>'+n+'</b> أداة</span>':'')+'<span>دفع Vodafone Cash · InstaPay · Binance</span><span>تأكيد الطلب على واتساب</span></div>'
    :'<h2 class="hero-t">Activate your tool <em>in minutes</em></h2><p>Software tools — unlock, FRP, schematics and activations</p>'
      +'<div class="trust">'+(n?'<span><b>'+n+'</b> tools</span>':'')+'<span>Pay with Vodafone Cash · InstaPay · Binance</span><span>Order confirmed on WhatsApp</span></div>';
}

// === LANGUAGE TOGGLE ===


const i18n = {
  ar: {
    siteTitle: 'العالمي',
    storeSuffix: 'Store',
    subtitle: 'أدوات السوفت وير — تفعيل فوري',
    searchPlaceholder: 'ابحث عن أداة...',
    step1: '&#9655; ١. اختار الأداة',
    step2: '&#9655; ٢. اختار المدة والسعر',
    sumPrice: 'السعر',
    step3: '&#9655; ٣. طريقة الدفع',
    durPlaceholder: 'مثال: يوم / أسبوع / شهر / 3 شهور / سنة',
    durHint: 'اكتب المدة اللي تناسبك وهنبعتلك السعر على الواتساب',
    noResults: 'مفيش نتائج — جرب كلمة تانية',
    ctaBtn: 'اسحب لإتمام الطلب عبر واتساب',
    sumTool: 'الأداة',
    sumDur: 'المدة',
    sumPay: 'الدفع',
    footer: '&copy; العالمي Store &mdash; جميع الحقوق محفوظة',
    visits: 'عدد زيارات الموقع:',
    toastError: 'اختار كل الخيارات الأول',
    waContact: 'تواصل معنا',
    waGroup: 'جروب الواتساب',
    installTitle: 'ثبت التطبيق',
    installDesc: 'أضف الموقع للشاشة الرئيسية للوصول السريع',
    installBtn: 'تثبيت',
    cats: {all:'الكل',unlock:'إيجار',frp:'FRP',schematic:'مخططات',samsung:'سامسونج',xiaomi:'شاومي',apple:'آبل',activation:'تفعيلات',service:'خدمات',other:'أخرى'}
  },
  en: {
    siteTitle: 'Alalmie',
    storeSuffix: 'Store',
    subtitle: 'Software Tools — Instant Activation',
    searchPlaceholder: 'Search for a tool...',
    step1: '&#9655; 1. Choose your tool',
    step2: '&#9655; 2. Choose duration & price',
    sumPrice: 'Price',
    step3: '&#9655; 3. Payment method',
    durPlaceholder: 'e.g. 1 day / 1 week / 1 month / 3 months / 1 year',
    durHint: 'Enter your preferred duration and we will send you the price on WhatsApp',
    noResults: 'No results — try another keyword',
    ctaBtn: 'Swipe to complete order via WhatsApp',
    sumTool: 'Tool',
    sumDur: 'Duration',
    sumPay: 'Payment',
    footer: '&copy; Alalmie Store &mdash; All rights reserved',
    visits: 'Site visits:',
    toastError: 'Please select all options first',
    waContact: 'Contact Us',
    waGroup: 'WhatsApp Group',
    installTitle: 'Install App',
    installDesc: 'Add to home screen for quick access',
    installBtn: 'Install',
    cats: {all:'All',unlock:'Rental',frp:'FRP',schematic:'Schematics',samsung:'Samsung',xiaomi:'Xiaomi',apple:'Apple',activation:'Activation',service:'Services',other:'Other'}
  }
};

function T(key){ return i18n[currentLang][key] || key; }

function applyLang(){
  const d = document;
  if(typeof sbPlansByTool!=='undefined') filterTools();
  const root = d.documentElement;
  root.lang = currentLang === 'ar' ? 'ar' : 'en';
  root.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  
  d.getElementById('langBtn').textContent = currentLang === 'ar' ? 'EN' : 'عربي';
  
  // Header
  const h1 = d.querySelector('.header h1');
  if(h1) h1.innerHTML = T('siteTitle') + ' <span>' + T('storeSuffix') + '</span>';
  const sub = d.querySelector('.header p');
  if(sub) sub.textContent = T('subtitle');
  
  // Search
  const si = d.getElementById('searchInput');
    if(si&&_sdReady) sdApplyLang();
  const navLabels={social:currentLang==='ar'?'التواصل':'Social',offers:currentLang==='ar'?'العروض':'Offers',contact:currentLang==='ar'?'تواصل':'Contact',history:currentLang==='ar'?'السجل':'History',help:currentLang==='ar'?'مساعدة':'Help',tools:currentLang==='ar'?'الأدوات':'Tools',account:currentLang==='ar'?'حسابي':'Account'};
  d.querySelectorAll('.store-bottom-nav [data-nav-label]').forEach(el=>{el.textContent=navLabels[el.dataset.navLabel]||el.textContent;el.closest('.store-nav-item')?.setAttribute('aria-label',navLabels[el.dataset.navLabel]||el.textContent);});
  const contactNav=d.querySelector('.store-nav-contact');if(contactNav)contactNav.setAttribute('aria-label',currentLang==='ar'?'تواصل معنا على واتساب':'Contact us on WhatsApp');
  d.querySelectorAll('.store-bottom-nav [data-social-label]').forEach(el=>{const L={group:['مجموعة المتجر','Store group'],facebook:['فيسبوك','Facebook'],share:['ادعي أصحابك','Invite friends']}[el.dataset.socialLabel];if(!L)return;const s=el.querySelector('svg');el.textContent=currentLang==='ar'?L[0]:L[1];if(s)el.prepend(s);});
  d.querySelectorAll('[data-fab-label]').forEach(el=>{const L={contact:['تواصل معنا','Contact us'],group:['جروب الواتساب','WhatsApp group'],facebook:['فيسبوك','Facebook'],share:['ادعي أصحابك','Invite friends']}[el.dataset.fabLabel];if(L)el.textContent=currentLang==='ar'?L[0]:L[1];});
  d.title=currentLang==='ar'?'العالمي Store — أدوات السوفت وير':'Alalmie Store — software tools';
  const _sm=d.getElementById('swUpdateMsg'),_sb=d.getElementById('swUpdateBtn');if(_sm)_sm.textContent=currentLang==='ar'?'تحديث جديد متاح':'New update available';if(_sb)_sb.textContent=currentLang==='ar'?'تحديث':'Update';
  const bottomNav=d.querySelector('.store-bottom-nav');if(bottomNav)bottomNav.setAttribute('aria-label',currentLang==='ar'?'التنقل الرئيسي':'Main navigation');
  
  // Steps
  const step1 = d.querySelector('#toolSec .sec-t');
  if(step1) step1.innerHTML = T('step1');
  
  const durSec = d.getElementById('durSec');
  if(durSec){
    const st = durSec.querySelector('.sec-t');
    if(st) st.innerHTML = T('step2');
  }
  const paySec = d.getElementById('paySec');
  if(paySec){
    const st = paySec.querySelector('.sec-t');
    if(st) st.innerHTML = T('step3');
  }
  
  // Duration
  const di = d.getElementById('durInput');
  if(di) di.placeholder = T('durPlaceholder');
  const dh = d.querySelector('.dur-hint');
  if(dh) dh.textContent = T('durHint');
  
  // No results
  const nr = d.getElementById('noResults');
  if(nr) nr.textContent = T('noResults');
  
  // CTA
  d.querySelectorAll('.swipe-cta[data-act="completeOrder"] .sw-label').forEach(function(c){c.innerHTML=T('ctaBtn');});
  
  // Summary labels
  const sumLabels = d.querySelectorAll('.sum-l');
  if(sumLabels[0]) sumLabels[0].textContent = T('sumTool');
  if(sumLabels[1]) sumLabels[1].textContent = T('sumDur');
  if(sumLabels[2]) sumLabels[2].textContent = T('sumPrice');
  if(sumLabels[3]) sumLabels[3].textContent = T('sumPay');

  // Step 2 title
  const st2 = d.getElementById('step2Title');
  if(st2) st2.innerHTML = T('step2');
  
  // Footer
  const ft = d.querySelector('.footer p');
  if(ft) ft.innerHTML = T('footer');
  
  // Visit counter
  const vc = d.getElementById('visitCounter');
  if(vc){
    const count = localStorage.getItem('alalmie_visits') || '0';
    vc.innerHTML = T('visits') + ' <span>' + count + '</span>';
  }
  
  // WA FAB items
  const waItems = d.querySelectorAll('.wa-fab-item');
  if(waItems[0]){
    const spans = waItems[0].childNodes;
    for(let n of spans) if(n.nodeType===3 && n.textContent.trim()) n.textContent = '\n      ' + T('waContact') + '\n    ';
  }
  if(waItems[1]){
    const spans = waItems[1].childNodes;
    for(let n of spans) if(n.nodeType===3 && n.textContent.trim()) n.textContent = '\n      ' + T('waGroup') + '\n    ';
  }
  
  if(waItems[2]){
    for(let n of waItems[2].childNodes) if(n.nodeType===3 && n.textContent.trim()) n.textContent = '\n      ' + (currentLang==='ar'?'فيسبوك':'Facebook') + '\n    ';
  }
  // Install banner
  const ibT = d.getElementById('ibTitle');
  if(ibT) ibT.textContent = T('installTitle');
  const ibD = d.getElementById('ibDesc');
  if(ibD) ibD.textContent = T('installDesc');
  const ibB = d.getElementById('ibBtn');
  if(ibB) ibB.textContent = T('installBtn');
  
  // Category tabs
  renderCatsLang();
  if(typeof renderAccountButton==='function')renderAccountButton();
}

function renderCatsLang(){
  const catNames = T('cats');
  document.getElementById('catTabs').innerHTML = _catsShown().map(c=>
    '<div class="cat-tab'+(c.id===activeCat?' active':'')+'" onclick="setCat(\''+c.id+'\')">'+(currentLang==='en'?(c.name_en||catNames[c.id]||c.name):(c.name||catNames[c.id]))+'</div>'
  ).join('');
}

function toggleLang(){
  // keep the page position and the open tool exactly as they are
  const y=window.scrollY;
  const openId=selectedTool?selectedTool.id:null;
  currentLang = currentLang === 'ar' ? 'en' : 'ar';
  localStorage.setItem('alalmie_lang', currentLang);
  applyLang();
  renderOffersBanner();
  const hd=document.querySelector('.header');
  if(hd){
    hd.classList.remove('zap');
    void hd.offsetWidth;
    hd.classList.add('zap');
    setTimeout(()=>hd.classList.remove('zap'),900);
  }
  if(openId){
    const card=document.getElementById('tc_'+openId);
    if(card)card.classList.add('selected');
  }
  window.scrollTo(0,y);
}

// === LOGO INTRO: plays, holds 5s, then replays ===
(function(){
  const logo=document.querySelector('.logo-svg');
  if(!logo)return;
  function playLogo(){
    logo.classList.remove('play');
    void logo.getBoundingClientRect();
    logo.classList.add('play');
  }
  playLogo();
  // animation ~1.6s + 5s hold
  setInterval(playLogo,6600);
})();


// keep the sticky search/categories bar right under the header
(function(){
  const hdr=document.querySelector('.header');
  function setHdr(){ if(hdr) document.documentElement.style.setProperty('--hdr-h',hdr.offsetHeight+'px'); }
  setHdr();
  window.addEventListener('resize',setHdr);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(setHdr);
})();

// the saved language was read at start-up but never applied: the page opened in Arabic with some English parts.
// Here only direction + title; the full applyLang() runs at the end of
// this file, once every variable it touches exists.
if(currentLang!=='ar'){
  document.documentElement.lang='en';document.documentElement.dir='ltr';
  const _h1=document.querySelector('.header h1');if(_h1)_h1.innerHTML=T('siteTitle')+' <span>'+T('storeSuffix')+'</span>';
  const _lb=document.getElementById('langBtn');if(_lb)_lb.textContent='عربي';
}

// === SERVICE WORKER (needed for install prompt) ===
let _pendingSW=null;
function swDoUpdate(){
  if(_pendingSW)_pendingSW.postMessage({type:'SKIP_WAITING'});
  document.getElementById('swUpdateBanner').classList.remove('on');
}
function swDismissUpdate(){document.getElementById('swUpdateBanner').classList.remove('on');}
if('serviceWorker' in navigator){
  let had=!!navigator.serviceWorker.controller;
  window.addEventListener('load',function(){
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(function(reg){
      reg.addEventListener('updatefound',function(){
        const nw=reg.installing;
        if(!nw)return;
        nw.addEventListener('statechange',function(){
          if(nw.state==='installed'&&navigator.serviceWorker.controller){
            _pendingSW=nw;
            const b=document.getElementById('swUpdateBanner');
            document.getElementById('swUpdateMsg').textContent=currentLang==='ar'?'تحديث جديد متاح':'New update available';
            document.getElementById('swUpdateBtn').textContent=currentLang==='ar'?'تحديث':'Update';
            b.classList.add('on');
          }
        });
      });
    }).catch(function(){});
    navigator.serviceWorker.addEventListener('controllerchange',function(){if(had)location.reload();had=true;}); // only a new version reloads, not the first visit
  });
}

// === PWA INSTALL ===
let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', function(e){
  e.preventDefault();
  deferredPrompt = e;
  if(!isInstallDismissed() && !isStandalone()) showInstallSoon();
});
function isStandalone(){
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function installApp(){
  if(deferredPrompt){
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function(r){
      document.getElementById('installBanner').style.display = 'none';
      deferredPrompt = null;
    });
  } else {
    // Fallback: show manual instructions
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if(isIOS){
      alert(currentLang==='ar' ? 
        'اضغط على زر المشاركة (السهم لفوق) ثم اختر "إضافة إلى الشاشة الرئيسية"' :
        'Tap the Share button then select "Add to Home Screen"');
    } else {
      alert(currentLang==='ar' ?
        'افتح قائمة المتصفح (النقاط الثلاثة) ثم اختر "إضافة إلى الشاشة الرئيسية"' :
        'Open browser menu (three dots) then select "Add to Home Screen"');
    }
  }
}

function dismissInstall(){
  document.getElementById('installBanner').style.display = 'none';
  localStorage.setItem('alalmie_install_dismissed', Date.now().toString());
}

function isInstallDismissed(){
  const ts = localStorage.getItem('alalmie_install_dismissed');
  if(!ts) return false;
  return (Date.now() - Number(ts)) < 86400000;
}

// install banner: shown once the visitor has engaged (scrolled or tapped a few times, then 4s idle),
// never on first paint and never over an open order sheet (it used to cover the tools after 3s)
let _instEng=0,_instShown=false;
function showInstallSoon(){
  if(_instShown||isInstallDismissed()||isStandalone())return;
  if(_instEng<3)return;
  clearTimeout(showInstallSoon._t);
  showInstallSoon._t=setTimeout(async function(){
    if(_instShown||isInstallDismissed()||isStandalone())return;
    const m=document.getElementById('toolModal');
    if(m&&m.style.display==='flex'){_instEng=2;return;}
    try{if(navigator.getInstalledRelatedApps){const apps=await navigator.getInstalledRelatedApps();if(apps&&apps.length)return;}}catch(e){}
    _instShown=true;document.getElementById('installBanner').style.display='flex';
  },4000);
}
['scroll','pointerdown'].forEach(function(ev){addEventListener(ev,function(){_instEng++;showInstallSoon();},{passive:true});});

// Customer accounts and order history
const ACCOUNT_SB_URL='https://qlcywjjelhjykidecsbo.supabase.co';
const ACCOUNT_SB_KEY='sb_publishable_VgARueC39cf49KljvmP0GA_IvJpy46x';
const STOREFRONT_API=ACCOUNT_SB_URL+'/functions/v1/storefront-api';
loadNeeds();loadServices();
let accountPendingRegistration=null;
try{accountPendingRegistration=JSON.parse(sessionStorage.getItem('alalmie_pending_email_registration')||'null');}catch{}
let goT='',goNext='',goO=null,goErr='',goTimer=0; // a guest's order page (goOpen)
let accountMode=accountPendingRegistration?'register':'home',accountOtpReady=false,accountEmail=accountPendingRegistration?.email||'';
async function saveStoreOrder(proofUrl=''){
  const token=accountSession&&!asCustomer()?await accountToken():null;
  const _orderPrice=activeOffer?Number(activeOffer.offer_price):Number(selectedPlan?.price)||0;
  const _finalPrice=discountValid&&discountAmount>0?Math.max(0,_orderPrice-discountAmount):_orderPrice;
  const _bf=balFull(),_bu=balUse()>0;
  return await accountFunction({action:'create_order',use_balance:_bu,balance_full:_bf,plan_id:selectedPlan?.svc?null:selectedPlan?.id||null,...(selectedPlan?.svc?{service_id:selectedPlan.svc,qty:selectedPlan.many?selectedPlan.qty:null}:{}),offer_id:activeOffer?.id||null,discount_code:discountValid&&discountCode?discountCode.trim().toUpperCase():'',tool:selectedTool.name,plan:selectedPlan?.raw||selectedPlan?.short_ar||selectedPlan?.duration_ar||selectedPlan?.duration_en||'custom',duration:selectedPlan?.raw||selectedPlan?.duration_ar||selectedPlan?.duration_en||document.getElementById('durInput')?.value.trim()||'غير محدد',price:_finalPrice,payment_method:_bf?'رصيد الحساب':selectedPay.name,sender:_bf?'':cleanSender(),proof_url:_bf?'':proofUrl,transfer_ref:transferRef.trim(),proof_hash:proofHash||null,order_token:orderEmailToken||null,order_email:accountSession?null:((orderEmail||'').trim().toLowerCase()||null),tool_account_type:toolAccountType||null,tool_account_username:needData().user||null,tool_account_email:needData().email||null,tool_data:planNeed()?needData():null,is_offer:!!activeOffer,offer_id:activeOffer?activeOffer.id:null,discount_code:discountValid?discountCode.trim().toUpperCase():null,discount_amount:discountValid?discountAmount:null},token);
}
const accountText=(ar,en)=>currentLang==='ar'?ar:en;
function accountEsc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function accountErrText(code){const ar=currentLang==='ar';const m={invalid_phone:ar?'أدخل بريدًا إلكترونيًا صحيحًا.':'Enter a valid email address.',invalid_username:ar?'اسم المستخدم يجب أن يكون من 3 إلى 32 حرفًا أو رقمًا أو _.':'Username must be 3 to 32 letters, numbers, or underscores.',profile_check_failed:ar?'تعذر التحقق من الحساب. حاول لاحقًا.':'Could not check the account. Try again later.',profile_creation_failed:ar?'تم تأكيد البريد لكن تعذر إكمال الحساب. حاول مرة أخرى.':'Email verified, but the profile could not be created. Please retry.',email_not_verified:ar?'أكد البريد الإلكتروني أولًا.':'Confirm your email address first.',username_exists:ar?'اسم المستخدم مستخدم بالفعل. اختر اسمًا آخر.':'That username is already in use. Choose another.',email_exists:ar?'هذا البريد مرتبط بحساب بالفعل.':'This email is already linked to an account.',profile_exists:ar?'الحساب موجود بالفعل. سجّل الدخول.':'This profile already exists. Please sign in.',account_exists:ar?'اسم المستخدم أو البريد الإلكتروني مستخدم بالفعل.':'Username or email is already registered.',invalid_credentials:ar?'اسم المستخدم أو كلمة المرور غير صحيحين.':'Incorrect username or password.',invalid_registration:ar?'راجع اسم المستخدم والبريد وكلمة المرور (٨ أحرف على الأقل).':'Check the username, email, and password (at least 8 characters).',invalid_or_expired_code:ar?'الكود غير صحيح أو انتهت صلاحيته.':'The code is invalid or expired.',wait_before_resending:ar?'انتظر دقيقة قبل إرسال رمز آخر.':'Wait a minute before requesting another code.',daily_limit:ar?'وصلت للحد اليومي لإرسال الرموز.':'Daily email-code limit reached.',order_save_failed:ar?'تعذر حفظ الطلب.':'Could not save the order.',order_rate_limit:ar?'انتظر قليلًا قبل إنشاء طلب جديد.':'Please wait before creating another order.',balance_changed:ar?'رصيدك اتغير، راجع المبلغ وجرب تاني.':'Your balance changed. Check the amount and try again.',maintenance:ar?'المتجر بيتحدث دلوقتي، جرب بعد دقايق.':'The store is updating. Try again in a few minutes.',plan_required:ar?'اختار الباقة الأول.':'Choose a plan first.',price_changed:ar?'سعر الخدمة اتغيّر دلوقتي. ارجع واختارها تاني عشان تشوف السعر الجديد. لو كنت حوّلت، ابعتلنا على الواتساب.':'The price has just changed. Go back and choose it again to see the new price. If you already transferred, message us on WhatsApp.',plan_unavailable:ar?'الباقة دي مش متاحة دلوقتي، حدّث الصفحة واختار تاني.':'This plan is no longer available. Refresh and choose again.',offer_expired:ar?'العرض ده انتهى، حدّث الصفحة.':'This offer has ended. Refresh the page.',discount_invalid:ar?'كود الخصم مش صحيح أو منتهي أو خلص.':'Discount code is invalid, expired or used up.',catalog_unavailable:ar?'تعذر التحقق من السعر، حاول تاني.':'Could not verify the price. Try again.',invalid_session:ar?'انتهت الجلسة. سجّل الدخول مجددًا.':'Session expired. Please sign in again.',invalid_remote:ar?'راجع رقم البرنامج (6 لـ 12 رقم) والباسورد.':'Check the program ID (6–12 digits) and the password.',verification_required:ar?'لازم تأكّد الطلب الأول.':'Please verify the request first.',telegram_send_failed:ar?'تعذر تجهيز رابط Telegram. جرّب الإيميل.':'Could not prepare the Telegram link. Try email.',invalid_init_data:ar?'اقفل المتجر وافتحه تاني من زرار البوت، وجرّب.':'Close the store, open it again from the bot button and retry.'};return m[code]||(ar?'تعذر إتمام العملية. حاول مرة أخرى.':'Could not complete the request. Please try again.');}
function accountError(message){const el=document.getElementById('accountError');if(el){el.textContent=message||'';el.className='account-error';}}
function renderAccountButton(){const b=document.getElementById('accountBtn');if(!b)return;b.textContent=accountSession?.username?'👤 '+accountEsc(accountSession.username):accountText('👤 حسابي','👤 My account');}
function showAccountMode(mode){if(mode!=='order')goClose();accountMode=mode;accountOtpReady=false;accountDraft=null;resetCooldown();accountEmail=accountPendingRegistration?.email||accountEmail||'';renderAccount();}
function openAccount(){if(goNext){goT=goNext;goNext='';}else goClose();document.getElementById('accountOverlay').classList.add('on');document.body.style.overflow='hidden';document.body.classList.add('account-open');document.getElementById('accountOverlay').scrollTop=0;if(goT)accountMode='order';else if(!accountSession&&!accountPendingRegistration&&!accountOtpReady)accountMode='home';renderAccount();}
function closeAccount(){goClose();document.getElementById('accountOverlay').classList.remove('on');document.body.style.overflow='';document.body.classList.remove('account-open');}
function openOffersFromNav(){closeAccount();openOffers();}

function toggleStoreSocial(){document.getElementById('storeSocialMenu')?.classList.toggle('open');}
function closeStoreSocial(){document.getElementById('storeSocialMenu')?.classList.remove('open');}
function openAccountFromNav(){accDot(false);closeStoreSocial();closeOffers();openAccount();}
// ---- CHATBOT ----
const chatMsgs=[];
let botLang='';
let botOrder=null;
const BOT_KB=[
  {kw:['مرحبا','اهلا','هلا','سلام','هاي','hi','hello','hey','مساء الخير','صباح الخير','ازيك','عامل ايه'],
   ar:'أهلاً بيك في العالمي Store! 👋\nأنا مساعد المتجر. اسألني عن أي حاجة تخص أدوات السوفت وير، الطلبات، الأسعار، الدفع، أو أي خدمة عندنا.\n\nاختار سؤال من الأسفل أو اكتب سؤالك.',
   en:'Welcome to Alalmie Store! 👋\nI\'m the store assistant. Ask me about software tools, orders, prices, payments, or any service.\n\nPick a question below or type yours.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة','طرق الدفع','تتبع طلب'],qr_en:['How to order?','Available tools','Payment methods','Track order']},
  {kw:['ايه المتجر','ايه الموقع','بتبيعوا ايه','يعني ايه العالمي','what is this','what do you sell','about store','about the store','ايه ده'],
   ar:'العالمي Store هو متجر متخصص في أدوات السوفت وير للموبايل 📱\n\nبنوفرلك أدوات الأنلوك، FRP، السكيماتك، التفعيلات، وخدمات تانية كتير — بأسعار أقل بكتير من الشراء المباشر.\n\nالأدوات بتتأجر بالساعة أو اليوم أو الشهر أو السنة حسب احتياجك.',
   en:'Alalmie Store specializes in mobile software tools 📱\n\nWe offer unlock tools, FRP, schematics, activations, and more — at prices much lower than buying directly.\n\nTools can be rented by the hour, day, month, or year.',
   qr_ar:['الأدوات المتاحة','إزاي أطلب؟','طرق الدفع'],qr_en:['Available tools','How to order?','Payment methods']},
  {kw:['ازاي اطلب','عايز اطلب','خطوات الطلب','طريقة الطلب','بطلب ازاي','how to order','order steps','how do i order','i want to order','place order'],
   ar:'خطوات الطلب سهلة جداً 🛒\n\n1️⃣ اختار الأداة اللي عايزها\n2️⃣ اختار المدة (ساعة / يوم / شهر / سنة)\n3️⃣ اختار طريقة الدفع\n4️⃣ حوّل المبلغ المطلوب\n5️⃣ اكتب الرقم أو اليوزر اللي حولت منه\n6️⃣ ارفع صورة التحويل (اختياري لكن بتسرّع التأكيد)\n7️⃣ اكتب إيميلك وأكد بالكود\n8️⃣ الطلب بيتسجل وتقدر تتابعه برقم الطلب\n\nجرّب دلوقتي! اضغط على أي أداة في الصفحة الرئيسية.',
   en:'Ordering is very easy 🛒\n\n1️⃣ Choose your tool\n2️⃣ Choose duration (hour / day / month / year)\n3️⃣ Choose payment method\n4️⃣ Transfer the amount\n5️⃣ Enter the number or username you sent from\n6️⃣ Upload transfer screenshot (optional but speeds up confirmation)\n7️⃣ Enter your email and confirm with code\n8️⃣ Order is saved and you can track it\n\nTry now! Tap any tool on the main page.',
   qr_ar:['طرق الدفع','الأدوات المتاحة','سياسة الإيجار'],qr_en:['Payment methods','Available tools','Rental policy']},
  {kw:['ابعت الفلوس','احول فين','احول علي','الدفع ازاي','المحفظه','محفظه','رقم التحويل','ادفع فين','بحول','pay you','send money','طرق الدفع','ادفع ازاي','وسائل الدفع','payment methods','how to pay','payment options','ادفع بايه'],
   ar:'طرق الدفع المتاحة 💳\n\n1️⃣ Vodafone Cash\n📱 الرقم: 01060121682\nالاسم: يوسف ع ع ع ع\n\n2️⃣ InstaPay\n📱 الرقم: 01060121682\nالاسم: يوسف ع ع ع ع\n\n3️⃣ Binance\n🆔 ID: 1101700094\n👤 Username: Youssef_alalmie\n\nحوّل المبلغ واكتب الرقم أو اليوزر اللي حولت منه.',
   en:'Available payment methods 💳\n\n1️⃣ Vodafone Cash\n📱 Number: 01060121682\nName: يوسف ع ع ع ع\n\n2️⃣ InstaPay\n📱 Number: 01060121682\nName: يوسف ع ع ع ع\n\n3️⃣ Binance\n🆔 ID: 1101700094\n👤 Username: Youssef_alalmie\n\nTransfer the amount and enter the number or username you sent from.',
   qr_ar:['إزاي أطلب؟','تتبع طلب','تواصل معانا'],qr_en:['How to order?','Track order','Contact us']},
  {kw:['فودافون','فودا فون','vodafone','فودافون كاش','vodafone cash'],
   ar:'Vodafone Cash 📱\n\nالرقم: 01060121682\nالاسم: يوسف ع ع ع ع\n\n⚠️ بعد التحويل، اكتب رقم التليفون اللي حولت منه.',
   en:'Vodafone Cash 📱\n\nNumber: 01060121682\nName: يوسف ع ع ع ع\n\n⚠️ After transfer, enter the phone number you sent from.',
   qr_ar:['إزاي أطلب؟','طرق الدفع'],qr_en:['How to order?','Payment methods']},
  {kw:['انستا باي','انستاباي','instapay','insta pay'],
   ar:'InstaPay 📱\n\nالرقم: 01060121682\nالاسم: يوسف ع ع ع ع\n\n⚠️ بعد التحويل، اكتب اليوزر نيم اللي حولت منه.',
   en:'InstaPay 📱\n\nNumber: 01060121682\nName: يوسف ع ع ع ع\n\n⚠️ After transfer, enter the username you sent from.',
   qr_ar:['إزاي أطلب؟','طرق الدفع'],qr_en:['How to order?','Payment methods']},
  {kw:['بايننس','بينانس','binance','بايناس','كريبتو','crypto','usdt'],
   ar:'Binance 💰\n\n🆔 Binance ID: 1101700094\n👤 Username: Youssef_alalmie\n\n⚠️ بعد التحويل، اكتب اليوزر نيم اللي حولت منه.',
   en:'Binance 💰\n\n🆔 Binance ID: 1101700094\n👤 Username: Youssef_alalmie\n\n⚠️ After transfer, enter the username you sent from.',
   qr_ar:['إزاي أطلب؟','طرق الدفع'],qr_en:['How to order?','Payment methods']},
  {kw:['تتبع طلب','تتبع الطلب','فين طلبي','حالة الطلب','اتابع طلبي','track order','order status','where is my order','my order'],
   ar:'تتبع طلبك 📦\n\n👤 لو عندك حساب:\nادخل حسابك ← "طلباتي" وهتلاقي كل طلباتك وحالتها.\n\n🔍 بدون حساب:\nمن زرار "حسابي" ← "تتبع الطلب"، اكتب رقم الطلب اللي ظهر لك بعد الدفع.\n\n📊 حالات الطلب:\nقيد الانتظار ← مدفوع ← قيد التنفيذ ← مكتمل',
   en:'Track your order 📦\n\n👤 With an account:\nSign in → "My orders" to see all orders and status.\n\n🔍 Without an account:\nFrom "My account" → "Track order", enter the order number shown after payment.\n\n📊 Order statuses:\nWaiting → Paid → In progress → Completed',
   qr_ar:['إزاي أسجل حساب؟','تواصل معانا'],qr_en:['How to register?','Contact us']},
  {kw:['حولت','محدش رد','اتاخر','اتأخر','لسه متاكدش','مستني','بقالي','i paid','paid and','no reply','delayed','امتى يتأكد','الطلب لسه','طلبي لسه','قيد الانتظار','pending','waiting','when confirmed','order confirmation','how long','بياخد وقت'],
   ar:'الطلب بيتراجع بعد ما نستلم التحويل ⏳\n\nلو رفعت صورة التحويل بيكون أسرع بكتير.\nلو مضى وقت طويل بدون تغيير، تواصل معانا على واتساب وابعت رقم الطلب.',
   en:'Orders are reviewed after we receive the transfer ⏳\n\nUploading the transfer screenshot makes it much faster.\nIf it takes too long, contact us on WhatsApp with your order number.',
   qr_ar:['تواصل معانا','تتبع طلب'],qr_en:['Contact us','Track order']},
  {kw:['الكود','هيوصلني','فين الكود','اخد الكود','receive code','get code','access code','where is code','my code','الاكواد'],
   ar:'الكود بيظهر في حسابك 🔑\n\nتحت "أكواد مشترياتي" بعد ما الطلب يتجهز (حالة "مكتمل").\n\nلو مش مسجل حساب، تواصل معانا على واتساب برقم الطلب وهنبعتهولك.',
   en:'The code appears in your account 🔑\n\nUnder "My access codes" once the order is completed.\n\nIf you don\'t have an account, contact us on WhatsApp with your order number.',
   qr_ar:['إزاي أسجل حساب؟','تواصل معانا'],qr_en:['How to register?','Contact us']},
  {kw:['اكونت','اعمل حساب','حساب عندكم','make an account','تسجيل حساب','اعمل حساب','انشاء حساب','سجل حساب','register','create account','sign up','signup','ازاي اسجل'],
   ar:'تسجيل حساب جديد 👤\n\n1. اضغط "حسابي" من القائمة السفلية\n2. اختار "أنشئ حسابًا"\n3. اكتب بريدك الإلكتروني\n4. اختار اسم مستخدم (أحرف إنجليزي صغيرة وأرقام و _)\n5. اختار كلمة مرور (8 أحرف على الأقل)\n6. هنبعتلك كود تأكيد على الإيميل\n7. اكتب الكود وحسابك يتفعّل\n\nبالحساب تقدر تتابع طلباتك وتشوف أكواد مشترياتك.',
   en:'Create a new account 👤\n\n1. Tap "My account" from the bottom nav\n2. Choose "Create one"\n3. Enter your email\n4. Choose a username (lowercase letters, numbers, _)\n5. Choose a password (8+ characters)\n6. We\'ll send a verification code to your email\n7. Enter the code to activate\n\nWith an account you can track orders and see your access codes.',
   qr_ar:['إزاي أطلب؟','نسيت كلمة المرور'],qr_en:['How to order?','Forgot password']},
  {kw:['تسجيل دخول','ادخل حسابي','login','sign in','signin','log in'],
   ar:'تسجيل الدخول 🔐\n\nاضغط "حسابي" من القائمة السفلية، واكتب اسم المستخدم أو البريد الإلكتروني وكلمة المرور.\n\nتقدر تفعّل "تذكرني" على جهازك الشخصي فقط.',
   en:'Sign in 🔐\n\nTap "My account" from the bottom nav, enter your username or email and password.\n\nYou can enable "Remember me" on your personal device only.',
   qr_ar:['نسيت كلمة المرور','إزاي أسجل حساب؟'],qr_en:['Forgot password','How to register?']},
  {kw:['نسيت كلمة المرور','نسيت الباسورد','استعادة','forgot password','reset password','recover','lost password'],
   ar:'نسيت كلمة المرور؟ 🔄\n\n1. من شاشة تسجيل الدخول اضغط "نسيت كلمة المرور؟"\n2. اكتب بريدك الإلكتروني\n3. هنبعتلك كود على الإيميل\n4. اكتب الكود واختر كلمة مرور جديدة',
   en:'Forgot password? 🔄\n\n1. On the sign-in screen tap "Forgot password?"\n2. Enter your email\n3. We\'ll send a code to your email\n4. Enter the code and choose a new password',
   qr_ar:['تسجيل دخول','تواصل معانا'],qr_en:['Sign in','Contact us']},
  {kw:['صورة التحويل','ارفع صورة','اثبات الدفع','upload proof','transfer screenshot','proof','بروف'],
   ar:'صورة التحويل 📸\n\nرفع صورة التحويل اختياري لكنه بيسرّع تأكيد طلبك بشكل كبير.\n\n📋 الصيغ المسموحة: JPG, PNG, WEBP\n📋 الحجم الأقصى: 5 ميجا\n\nلو ما رفعتش صورة، تقدر تبعتها على الواتساب.',
   en:'Transfer screenshot 📸\n\nUploading proof is optional but speeds up confirmation.\n\n📋 Allowed: JPG, PNG, WEBP\n📋 Max size: 5 MB\n\nIf you don\'t upload it, you can send it via WhatsApp.',
   qr_ar:['إزاي أطلب؟','طرق الدفع'],qr_en:['How to order?','Payment methods']},
  {kw:['استرجاع','رد فلوس','ريفاند','refund','return','money back','فلوسي','ترجيع'],
   ar:'سياسة الاسترجاع 💰\n\nتواصل معانا على واتساب برقم الطلب، وهنراجع حالة الطلب ونرد عليك.\n\nواتساب: 01060121682',
   en:'Refund policy 💰\n\nContact us on WhatsApp with your order number, and we\'ll review and reply.\n\nWhatsApp: 01060121682',
   qr_ar:['تواصل معانا','تتبع طلب'],qr_en:['Contact us','Track order']},
  {kw:['ضمان','مضمون','مضمونه','guarantee','warranty','سياسة','الايجار','تنبيه','مسؤولية','rental policy','policy','responsibility','terms','شروط'],
   ar:'⚠️ سياسة تأجير الأدوات (مهم جداً)\n\nإحنا بنوفرلك الأداة (Tool) عشان نوفر عليك تكلفتها الباهظة.\n\nلكن إحنا مش مسؤولين عن نجاح العملية على الهاتف.\n\nأنت "الفني" وأنت المسؤول عن تشخيص العطل وطريقة الحل.',
   en:'⚠️ Tool Rental Policy (Important)\n\nWe provide the tool so you don\'t have to pay its high cost.\n\nBut we are NOT responsible for the success of the operation on the phone.\n\nYou are the technician and you are responsible for diagnosing the fault and the solution.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة'],qr_en:['How to order?','Available tools']},
  {kw:['عروض','خصم','تخفيض','offers','offer','discount','sale','خصومات'],
   ar:'العروض والخصومات 🔥\n\nتقدر تشوف كل العروض الحالية من زرار "العروض" في القائمة السفلية.\n\nكمان ممكن يكون عندك كود خصم — تقدر تكتبه في خطوة الدفع قبل التأكيد وهيخصم من السعر مباشرة.\n\nتابعنا على واتساب وفيسبوك عشان تعرف العروض أول بأول.',
   en:'Offers & Discounts 🔥\n\nCheck current offers from the "Offers" button in the bottom nav.\n\nYou can also enter a discount code during payment to get a price reduction.\n\nFollow us on WhatsApp and Facebook for the latest offers.',
   qr_ar:['إزاي أطلب؟','تواصل معانا'],qr_en:['How to order?','Contact us']},
  {kw:['كود خصم','كوبون','promo','coupon','discount code'],
   ar:'كود الخصم 🎟️\n\nلو عندك كود خصم، اكتبه في خانة "عندك كود خصم؟" في خطوة الدفع.\nاضغط "تطبيق" وهيخصم المبلغ من السعر مباشرة.\n\nالكود لازم يكون ساري ومش منتهي.',
   en:'Discount Code 🎟️\n\nIf you have a discount code, enter it in "Have a discount code?" during payment.\nTap "Apply" and it reduces the price.\n\nThe code must be valid and not expired.',
   qr_ar:['العروض','إزاي أطلب؟'],qr_en:['Offers','How to order?']},
  {kw:['تثبيت','تنزيل التطبيق','ثبت','install','download app','add to home','تطبيق'],
   ar:'تثبيت التطبيق 📲\n\nالموقع ممكن تثبته كتطبيق على موبايلك:\n\n📱 أندرويد: قائمة المتصفح (3 نقاط) ← "إضافة إلى الشاشة الرئيسية"\n🍎 آيفون: زرار المشاركة ← "إضافة إلى الشاشة الرئيسية"\n\nأو اضغط على بانر التثبيت لو ظهر لك.',
   en:'Install the App 📲\n\nYou can install this site as an app:\n\n📱 Android: Browser menu (3 dots) → "Add to Home Screen"\n🍎 iPhone: Share button → "Add to Home Screen"\n\nOr tap the install banner if it appears.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة'],qr_en:['How to order?','Available tools']},
  {kw:['اللغة','غير اللغة','انجليزي','عربي','language','change language','english','arabic'],
   ar:'تغيير اللغة 🌍\n\nاضغط على زرار "EN" في أعلى يسار الصفحة للتبديل للإنجليزي.\nاو "عربي" للرجوع للعربي.',
   en:'Change Language 🌍\n\nTap "عربي" at the top left to switch to Arabic.\nOr "EN" to switch to English.',
   qr_ar:['إزاي أطلب؟'],qr_en:['How to order?']},
  {kw:['واتس','الواتس','رقمكم','نمرتكم','اكلم حد','خدمه العملاء','customer service','talk to','تواصل','واتساب','رقم التليفون','كلمكم','contact','whatsapp','phone number','reach you','call','اتصل'],
   ar:'تواصل معانا 📞\n\n📱 واتساب: 01060121682\n\nاضغط على الرقم فوق يفتحلك الواتساب مباشرة.\nأو اضغط 📋 عشان تنسخه.',
   en:'Contact Us 📞\n\n📱 WhatsApp: 01060121682\n\nTap the number above to open WhatsApp directly.\nOr tap 📋 to copy it.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة'],qr_en:['How to order?','Available tools']},
  {kw:['جروب','المجموعة','group','جروب واتساب','whatsapp group'],
   ar:'جروب الواتساب 👥\n\nانضم لمجموعة المتجر على واتساب عشان تعرف العروض والأخبار أول بأول.\n\nاضغط على أيقونة التواصل (أعلى القائمة السفلية) واختار "مجموعة المتجر".',
   en:'WhatsApp Group 👥\n\nJoin the store group on WhatsApp for offers and news.\n\nTap the social icon (top of bottom nav) and choose "Store Group".',
   qr_ar:['تواصل معانا','العروض'],qr_en:['Contact us','Offers']},
  {kw:['فيسبوك','فيس بوك','facebook','fb','الصفحة'],
   ar:'صفحتنا على فيسبوك 📘\n\nتابعنا على فيسبوك عشان تعرف العروض والمحتوى الجديد.\n\nاضغط على أيقونة التواصل (أعلى القائمة السفلية) واختار "فيسبوك".',
   en:'Our Facebook Page 📘\n\nFollow us on Facebook for offers and new content.\n\nTap the social icon (top of bottom nav) and choose "Facebook".',
   qr_ar:['تواصل معانا','العروض'],qr_en:['Contact us','Offers']},
  {kw:['الاسعار','سعر','كام','بكام','تمن','prices','pricing','how much','cost'],
   ar:'_prices_',en:'_prices_',qr_ar:['إزاي أطلب؟','طرق الدفع'],qr_en:['How to order?','Payment methods']},
  {kw:['الادوات','الادوات المتاحة','ايه الادوات','tools','available tools','what tools','list tools','ادواتكم','عندكم ايه'],
   ar:'_tools_',en:'_tools_',qr_ar:['إزاي أطلب؟','طرق الدفع'],qr_en:['How to order?','Payment methods']},
  {kw:['الاقسام','التصنيفات','categories','sections'],
   ar:'أقسام المتجر 📂\n\nالكل — إيجار — FRP — مخططات — سامسونج — شاومي — آبل — تفعيلات — خدمات — أخرى\n\nاضغط على أي قسم في الصفحة الرئيسية لتصفية الأدوات.',
   en:'Store Categories 📂\n\nAll — Rental — FRP — Schematics — Samsung — Xiaomi — Apple — Activation — Services — Other\n\nTap any category on the main page to filter tools.',
   qr_ar:['الأدوات المتاحة','إزاي أطلب؟'],qr_en:['Available tools','How to order?']},
  {kw:['unlock tool','انلوك تول','unlocktool','انلوك'],
   ar:'UnlockTool 🔓\n\nأداة أنلوك شهيرة لفك قفل الموبايلات.\nمتاحة بالساعة واليوم والشهر والسنة.\n\nلو اخترت مدة يوم أو أكتر، هيسألك لو حساب جديد أو تجديد:\n• حساب جديد: سجّل في موقع الأداة الأول\n• تجديد: اكتب اليوزر والإيميل بتاعك على الأداة\n\nالأداة ليها زراير تحميل وتسجيل مباشر في صفحة الطلب.',
   en:'UnlockTool 🔓\n\nPopular unlock tool for phones.\nAvailable by hour, day, month, and year.\n\nFor daily or longer plans, you\'ll choose new account or renewal:\n• New: Register on the tool website first\n• Renewal: Enter your tool username and email\n\nDownload and register buttons are on the order page.',
   qr_ar:['إزاي أطلب؟','طرق الدفع'],qr_en:['How to order?','Payment methods']},
  {kw:['sk','skulocker','sk unlocker','اس كي'],
   ar:'SK.UNLOCKER 🔑\n\nأداة أنلوك متميزة.\nالأداة ليها زراير تسجيل وتحميل مباشر في صفحة الطلب.\n\nاختارها من الصفحة الرئيسية وشوف الأسعار والمدد المتاحة.',
   en:'SK.UNLOCKER 🔑\n\nA premium unlock tool.\nRegister and download buttons are on the order page.\n\nSelect it from the main page to see prices and durations.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة'],qr_en:['How to order?','Available tools']},
  {kw:['mobiledit','موبايل اديت'],
   ar:'MOBILedit 📲\n\nأداة لنقل البيانات والتعامل مع الموبايلات.\nالأداة ليها زرار تحميل مباشر في صفحة الطلب.\n\nاختارها من الصفحة الرئيسية وشوف الأسعار.',
   en:'MOBILedit 📲\n\nA tool for data transfer and phone management.\nDownload button is on the order page.\n\nSelect it from the main page to see prices.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة'],qr_en:['How to order?','Available tools']},
  {kw:['حساب جديد','تجديد','new account','renewal','renew','جديد ولا تجديد'],
   ar:'نوع الحساب (لبعض الأدوات) 🔄\n\nبعض الأدوات زي UnlockTool بتسأل:\n\n🆕 حساب جديد: سجّل حساب في موقع الأداة الأول، وبعدين ارجع كمّل الطلب.\n🔄 تجديد: لو عندك حساب، اكتب اليوزر نيم والإيميل بتاعك على الأداة.\n\nده بيظهر بس لما تختار مدة يوم أو أكتر.',
   en:'Account Type (for some tools) 🔄\n\nSome tools like UnlockTool ask:\n\n🆕 New account: Register on the tool website first, then come back.\n🔄 Renewal: If you have an account, enter your tool username and email.\n\nThis only appears for daily or longer plans.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة'],qr_en:['How to order?','Available tools']},
  {kw:['ايكلود','اي كلاود','ايكلاود','icloud','i cloud','hello screen','شاشه هالو','هالو','تخطي ايكلود','ايكلاود باي باس'],ar:'_icloud_',en:'_icloud_',qr_ar:[],qr_en:[]},
  {kw:['انت مين','مين انت','انتا مين','اسمك ايه','اسمك','انت بوت','انت روبوت','مين معايا','بكلم مين','انت حقيقي','who are you','your name','are you a bot','are you human'],
   ar:'أنا مساعد العالمي Store 🤖\nبساعدك تعرف أسعار الأدوات والعروض، وأشوفلك جهازك مدعوم ولا لأ، وأمشي معاك في خطوات الطلب والدفع.\nلو محتاج حد من فريق المتجر، كلّمنا على واتساب: 01060121682',
   en:'I\'m the Alalmie Store assistant 🤖\nI can tell you tool prices and offers, check if your phone is supported, and walk you through ordering and payment.\nTo reach the store team, WhatsApp: 01060121682',
   qr_ar:['الأدوات المتاحة','العروض','🔍 بدور على أداة لجهازي'],qr_en:['Available tools','Offers','🔍 Find a tool for my phone']},
  {kw:['تمام','ماشي','اوك','اوكي','حاضر','طيب','okay'],
   ar:'تمام 👌 لو عندك أي سؤال تاني أنا هنا.',en:'Great 👌 I\'m here if you need anything else.',
   qr_ar:['إزاي أطلب؟','العروض','الأدوات المتاحة'],qr_en:['How to order?','Offers','Available tools']},
  {kw:['شكرا','شكراً','تسلم','مشكور','thanks','thank you','thx'],
   ar:'العفو! 😊 لو عندك أي سؤال تاني أنا هنا.',
   en:'You\'re welcome! 😊 If you have any other questions, I\'m here.',
   qr_ar:['إزاي أطلب؟','الأدوات المتاحة','تواصل معانا'],qr_en:['How to order?','Available tools','Contact us']},
  {kw:['بتشتغلو','بتشتغلوا','شغالين','فاتحين','متاحين','امتي','امتى','24 ساعه','are you open','مواعيد','ساعات العمل','مفتوح','بتفتحوا','working hours','open','business hours'],
   ar:'المتجر متاح أونلاين 24/7 🕐\n\nتقدر تتصفح وتطلب في أي وقت.\nتأكيد الطلبات بيتم في أقرب وقت بعد استلام التحويل.\n\nللتواصل السريع: واتساب 01060121682',
   en:'The store is available online 24/7 🕐\n\nYou can browse and order anytime.\nOrders are confirmed ASAP after receiving the transfer.\n\nQuick contact: WhatsApp 01060121682',
   qr_ar:['إزاي أطلب؟','تواصل معانا'],qr_en:['How to order?','Contact us']},
  {kw:['رقم الطلب','نسيت رقم','order number','lost order','ضاع رقم','مش فاكر'],
   ar:'رقم الطلب 🔢\n\nرقم الطلب بيظهر لك بعد ما تأكد الطلب مباشرة.\n\n📋 احفظه عشان تقدر تتابع طلبك.\n\nلو نسيت الرقم ومعاك حساب، هتلاقي كل طلباتك في "حسابي" ← "طلباتي".\n\nلو مش مسجل، تواصل معانا على واتساب وابعت الإيميل اللي طلبت بيه.',
   en:'Order Number 🔢\n\nThe order number appears right after you confirm the order.\n\n📋 Save it to track your order.\n\nIf you forgot it and have an account, find all orders in "My account" → "My orders".\n\nIf not registered, contact us on WhatsApp with the email you used.',
   qr_ar:['تتبع طلب','تواصل معانا'],qr_en:['Track order','Contact us']},
  {kw:['schematics','سكيماتك','مخططات','مخطط'],
   ar:'أدوات السكيماتك (المخططات) 📐\n\nبنوفر أدوات مخططات الموبايل لتشخيص الأعطال وتتبع المسارات.\n\nاختار قسم "مخططات" في الصفحة الرئيسية لتصفية الأدوات.',
   en:'Schematics Tools 📐\n\nWe offer mobile schematic tools for diagnosis and circuit tracing.\n\nSelect "Schematics" category on the main page to filter tools.',
   qr_ar:['الأدوات المتاحة','إزاي أطلب؟'],qr_en:['Available tools','How to order?']},
  {kw:['حساب جوجل','اكونت جوجل','قفل جوجل','تخطي جوجل','جوجل','google account','frp','اف ار بي','جوجل لوك','google lock','factory reset'],
   ar:'أدوات FRP 🔒\n\nبنوفر أدوات لإزالة قفل جوجل (FRP) من الموبايلات.\n\nاختار قسم "FRP" في الصفحة الرئيسية لتصفية الأدوات.',
   en:'FRP Tools 🔒\n\nWe offer tools to remove Google lock (FRP) from phones.\n\nSelect "FRP" on the main page to filter tools.',
   qr_ar:['الأدوات المتاحة','إزاي أطلب؟'],qr_en:['Available tools','How to order?']},
  {kw:['البحث','ابحث','ادور','search','find','بدور على'],
   ar:'البحث عن أداة 🔍\n\nاضغط على أيقونة البحث (العدسة) في أعلى الصفحة واكتب اسم الأداة.\nكمان تقدر تصفّي بالأقسام (FRP، مخططات، سامسونج، إلخ).',
   en:'Search for a tool 🔍\n\nTap the search icon at the top and type the tool name.\nYou can also filter by categories.',
   qr_ar:['الأدوات المتاحة','الاقسام'],qr_en:['Available tools','Categories']},
  {kw:['دولار','dollar','usd','عملة','currency'],
   ar:'بعض الأدوات ليها سعر بالدولار (USDT) كمان بجانب الجنيه المصري.\n\nتقدر تدفع بالدولار عن طريق Binance.\n\nالسعر بالجنيه والدولار بيظهر لما تختار الأداة والمدة.',
   en:'Some tools show prices in both EGP and USD.\n\nYou can pay in USD via Binance.\n\nBoth prices appear when you select the tool and duration.',
   qr_ar:['طرق الدفع','إزاي أطلب؟'],qr_en:['Payment methods','How to order?']}
];
// the owner's own tools always come first in TOOLS, so an index in this list is the same index there
function _botOwn(){return TOOLS.filter(function(t){return !t.sup;});}
function _botPlansRaw(n){var a=getPlansAllRaw(n),o=a.filter(function(p){return !p.svc;});return o.length?o:a;}
function _botPlans(n){return sortPlansByDur(_botPlansRaw(n));}
function _botToolsList(){
  const ar=(botLang||currentLang)==='ar';
  if(!TOOLS.length)return ar?'الأدوات بتتحمل... جرب تاني بعد ثانية.':'Tools are loading... try again.';
  const list=_botOwn().map(function(t,i){return(i+1)+'. '+t.name;}).join('\n');
  return(ar?'الأدوات المتاحة حالياً 🛠️\n\n':'Available tools 🛠️\n\n')+list+'\n\n'+(TOOLS.length>_botOwn().length?(ar?'وكمان '+(TOOLS.length-_botOwn().length)+' أداة وخدمة تانية (تفعيلات، بوكسات، فحص IMEI، شحن ألعاب، كروت هدايا). اكتب اسم الأداة أو دوّر عليها في الصفحة الرئيسية.\n\n':'Plus '+(TOOLS.length-_botOwn().length)+' more tools and services. Type a name or search on the main page.\n\n'):'')+(ar?'اضغط على أي أداة في الصفحة الرئيسية عشان تشوف الأسعار والمدد.':'Tap any tool on the main page to see prices and durations.');
}
var BOT_USD_RATE=56;
// USD as written in the catalog; only when it is missing, EGP / 56 rounded to the nearest half dollar
function _botUsd(usd,egp,ar,unit){var v=(usd!=null&&usd!=='')?Number(usd):(egp!=null&&egp!==''?Math.round(Number(egp)/BOT_USD_RATE*2)/2:null);if(v==null||!isFinite(v)||v<=0)return '';return unit&&ar?v+' '+unit:'\u2066$'+v+'\u2069';}
function _botEgpUsd(egp,usd,ar,unit){var u=_botUsd(usd,egp,ar,unit);return fmtEgp(egp)+(ar?' ج.م':' EGP')+(u?' · '+u:'');}
function _botPricesList(){
  const ar=(botLang||currentLang)==='ar';
  if(!TOOLS.length)return ar?'الأدوات بتتحمل...':'Tools are loading...';
  var txt=ar?'أسعار الأدوات 💰\n':'Tool prices 💰\n';
  for(var i=0;i<_botOwn().length;i++){
    var t=TOOLS[i],plans=_botPlansRaw(t.name),priced=_fromPlans(plans);
    if(priced.length){var mp=priced.reduce(function(a,b){return Number(b.price)<Number(a.price)?b:a;});txt+='\n• '+t.name+': '+(ar?'من ':'from ')+_botEgpUsd(mp.price,mp.usd,ar,mp.usdUnit);}
    else txt+='\n• '+t.name+': '+(ar?'السعر على الواتساب':'Price on WhatsApp');
  }
  txt+='\n\n'+(ar?'اضغط على الأداة في الصفحة الرئيسية لتفاصيل كل المدد والأسعار.':'Tap a tool on the main page for full price details.');
  return txt;
}
// Arabic / spoken names for tools (already normalized like _normAr: ا ه ي, no hamza)
var BOT_TOOL_AR={
  umt:['حافظ','هافظ','هافيدك','هافيدك a12','حافظ a12','يو ام تي','haafedk','hafedk'],
  unlocktool:['انلوك تول','يونلوك تول','انلوكتول','انلوك','انلك تول','unlock tool','unlocktool'],
  chimera:['كيميرا','كيمرا','شيميرا','كميرا تول','chimera'],
  skulocker:['اس كي','سك انلوكر','اس كي انلوكر','sk unlocker','sk','sk tablet'],
  mobiledit:['موبايل ايديت','موبيل ايديت','موبيلايديت'],
  hydra:['اوكسجين','اكسجين','هيدرا','oxygen'],
  sigma:['سيجما','سجما'],
  an_tool:['ايه ان تول','اي ان تول','an tool'],
  dft:['دي اف تي','دفت'],
  eft_pro:['اي اف تي','ايفت','eft'],
  pandora:['باندورا','بندورا'],
  honor_frp:['هونر','هونور','honor','honor frp','honor frp key'],
  apple_id:['ابل اي دي','ابل ايدي','اكونت ابل','حساب ابل','apple id'],
  tsm:['تسم','تي اس ام','تسم تول','tsm'],
  borneo_2:['بورنيو','برنيو'],
  check_imei_sn:['فحص ايمي','فحص سيريال','check imei']
};
// one normalized form for matching: no diacritics/tatweel, Arabic digits -> Latin, "بكاااام" -> "بكام"
function _botNorm(s){
  s=String(s||'').toLowerCase().replace(/[\u064B-\u0652\u0640\u2066-\u2069]/g,'')
    .replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}).replace(/[۰-۹]/g,function(d){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);})
    .replace(/[؟?!.,،:؛"'()«»]/g,' ');
  s=_normAr(s).replace(/([\u0621-\u064A])\1{2,}/g,'$1').replace(/([a-z])\1{2,}/g,'$1$1');
  return s.replace(/\s+/g,' ').trim();
}
// edit distance <= 1 (one missing, extra or wrong letter)
function _botLev1(a,b){
  if(a===b)return true;var la=a.length,lb=b.length;if(Math.abs(la-lb)>1)return false;
  var i=0,j=0,e=0;while(i<la&&j<lb){if(a[i]===b[j]){i++;j++;continue;}if(++e>1)return false;if(la>lb)i++;else if(lb>la)j++;else{i++;j++;}}
  return e+(la-i)+(lb-j)<=1;
}
// position of the tool in the text, or -1
function _botToolPos(norm,t){
  var w=' '+norm+' ',w2=' '+norm.replace(/(^| )ال(?=\S{3})/g,'$1')+' ';
  var cands=[_botNorm(t.name),t.id.toLowerCase()].concat((BOT_TOOL_AR[t.id]||[]).map(_botNorm));
  var best=-1;
  cands.forEach(function(c){if(!c)return;[w,w2].forEach(function(x){var k=x.indexOf(' '+c+' ');if(k>=0&&(best<0||k<best))best=k;});});
  if(best>=0)return best;
  // typo tolerance on names of 5+ letters: single words and two words written together ("unlok tool")
  var words=norm.split(' '),flat=cands.map(function(c){return c.replace(/ /g,'');}).filter(function(c){return c.length>=5;});
  for(var i=0;i<words.length;i++){
    var one=words[i].replace(/^ال(?=\S{4})/,''),two=i+1<words.length?one+words[i+1]:'';
    for(var j=0;j<flat.length;j++){if((one.length>=4&&_botLev1(one,flat[j]))||(two&&_botLev1(two,flat[j])))return norm.split(' ').slice(0,i).join(' ').length;}
  }
  return -1;
}
function _botToolHit(norm,t){return _botToolPos(_botNorm(norm),t)>=0;}
// tools mentioned in the text, in the order they were written
function _botToolsIn(norm){
  var out=[];_botOwn().forEach(function(t,i){var k=_botToolPos(norm,t);if(k>=0)out.push({i:i,k:k});});
  if(!out.length)TOOLS.forEach(function(t,i){if(!t.sup)return;var n=_botNorm(t.name),k=n.replace(/ /g,'').length>=5?(' '+norm+' ').indexOf(' '+n+' '):-1;if(k>=0)out.push({i:i,k:k});});
  return out.sort(function(a,b){return a.k-b.k;}).map(function(x){return x.i;});
}
// duration asked for, in hours ("سنه" -> 8760, "3 شهور" -> 2160)
function _botDurH(n){
  var m=/(\d+(?:\.\d+)?)? ?(ساعه|ساعات|hour|hours|يوم|ايام|day|days|اسبوع|week|شهر|شهور|اشهر|month|months|سنه|سنين|سنوات|year|years)(?=\s|$)/.exec(n);
  if(/سنتين/.test(n))return 2*8640;
  if(/شهرين/.test(n))return 2*720;
  if(!m)return 0;var q=m[1]?Number(m[1]):1,u=m[2];
  return q*(/ساع|hour/.test(u)?1:/يوم|ايام|day/.test(u)?24:/اسبوع|week/.test(u)?168:/شهر|شهور|اشهر|month/.test(u)?720:8640);
}
function _botPlanH(p){return _botDurH(_botNorm((p.raw||p.duration_ar||'')+' '+(p.duration_en||'')));}
function _botMinPlan(t){
  var pr=_fromPlans(_botPlansRaw(t.name));
  return pr.length?pr.reduce(function(a,b){return Number(b.price)<Number(a.price)?b:a;}):null;
}
function _botDurTxt(p,ar){return ar?(p.duration_ar||p.duration_en):(p.duration_en||p.duration_ar);}
function _botPlanLine(p,ar){
  var price=p.price!=null?_botEgpUsd(p.price,p.usd,ar,p.usdUnit):(ar?'بالواتساب':'WhatsApp'),o=planOffer(p);
  if(o&&p.price!=null)price='🔥 '+fmtEgp(o.offer_price)+(ar?' ج.م بدل ':' EGP instead of ')+fmtEgp(p.price)+(ar?' (عرض)':' (offer)');
  return '• '+_botDurTxt(p,ar)+': '+price;
}
function _botOrderBtn(t,ar){return '<button type="button" class="bot-link" onclick="_botOrderTool('+_js(t.id)+')">🛒 '+(ar?'اطلب ':'Order ')+_esc(t.name)+'</button>';}
function _botOrderTool(id){
  var ar=(botLang||currentLang)==='ar',idx=TOOLS.findIndex(function(t){return t.id===id;});if(idx<0)return;
  if(TOOLS[idx].sup)return selectTool(id);
  chatMsgs.push({role:'user',text:'🛒 '+(ar?'اطلب ':'Order ')+TOOLS[idx].name,time:new Date()});
  botFinder=null;_botStartOrder();var r=_botPickTool(idx);
  chatMsgs.push({role:'bot',text:r.text||'',html:r.html||'',time:new Date(),qr:r});_chatRender();
}
function _botCard(txt,btns){return '<div class="bot-fb"><p>'+_botLinkify(accountEsc(txt).replace(/\n/g,'<br>'))+'</p>'+(btns||'')+'</div>';}
function _botToolPrice(norm,idx){
  var ar=(botLang||currentLang)==='ar';
  if(idx==null){var f=_botToolsIn(_botNorm(norm));if(!f.length)return null;idx=f[0];}
  var t=TOOLS[idx],plans=_botPlans(t.name);
  if(!plans.length)return{html:_botCard(ar?t.name+' — السعر على الواتساب. تواصل معانا.':t.name+' — Price on WhatsApp. Contact us.',_botWaBtn(ar))};
  var want=_botDurH(norm),hit=want?plans.filter(function(p){return _botPlanH(p)===want;}):[];
  var txt=ar?'أسعار '+t.name+' 💰\n':'Prices for '+t.name+' 💰\n';
  if(hit.length)txt=(ar?'✅ اللي سألت عليه:\n':'✅ What you asked for:\n')+hit.map(function(p){return _botPlanLine(p,ar);}).join('\n')+'\n\n'+(ar?'كل مدد '+t.name+':\n':'All '+t.name+' plans:\n');
  else if(want)txt=(ar?'المدة دي مش متاحة لـ '+t.name+'، دي المدد المتاحة 👇\n':'That duration isn\'t available for '+t.name+'. Available plans 👇\n');
  txt+=plans.slice(0,12).map(function(p){return _botPlanLine(p,ar);}).join('\n')+(plans.length>12?'\n'+(ar?'و'+(plans.length-12)+' كمان، افتح الأداة تشوفهم كلهم.':'and '+(plans.length-12)+' more: open the tool to see them all.'):'');
  if(t.id==='unlocktool')txt+='\n\n'+(ar?'ℹ️ في الاشتراكات من شهر وأكتر هيسألك: حساب جديد ولا تجديد.':'ℹ️ For a month or longer you\'ll be asked: new account or renewal.');
  return{html:_botCard(txt,_botOrderBtn(t,ar)),qr_ar:['إزاي أطلب؟','طرق الدفع','🔍 بدور على أداة لجهازي'],qr_en:['How to order?','Payment methods','🔍 Find a tool for my phone']};
}
function _botCatName(k,ar){var c=CATS.find(function(x){return x.id===k;});return c?(ar?c.name:(c.name_en||c.name)):k;}
// "الفرق بين انلوك وكيميرا" / "انهي ارخص انلوك ولا تسم": real prices side by side, no invented features
function _botCompare(idxs,ar){
  var rows=idxs.slice(0,3).map(function(i){var t=TOOLS[i],m=_botMinPlan(t),pl=_botPlansRaw(t.name);return{t:t,m:m,n:pl.length,off:pl.filter(function(p){return planOffer(p);}).length};});
  var txt=(ar?'مقارنة سريعة ⚖️\n':'Quick comparison ⚖️\n');
  rows.forEach(function(r){
    txt+='\n▪️ '+r.t.name+' ('+_botCatName(r.t.cat,ar)+')\n';
    txt+=r.m?'   '+(ar?'يبدأ من ':'From ')+_botEgpUsd(r.m.price,r.m.usd,ar,r.m.usdUnit)+' — '+_botDurTxt(r.m,ar)+'\n':'   '+(ar?'السعر على الواتساب':'Price on WhatsApp')+'\n';
    txt+='   '+r.n+(ar?' مدد متاحة':' plans')+(r.off?(ar?' · فيها عرض 🔥':' · has an offer 🔥'):'')+'\n';
  });
  var pr=rows.filter(function(r){return r.m;}).sort(function(a,b){return Number(a.m.price)-Number(b.m.price);});
  if(pr.length>1)txt+='\n💡 '+(ar?'الأرخص في البداية: ':'Cheapest to start: ')+pr[0].t.name;
  txt+='\n\n'+(ar?'الفرق الحقيقي في الأجهزة والوظايف اللي كل أداة بتدعمها. اكتبلي موديل جهازك وأقولك أنهي أداة تنفع له.':'The real difference is which devices and functions each tool supports. Type your phone model and I\'ll tell you which tool fits.');
  return{html:_botCard(txt,rows.map(function(r){return _botOrderBtn(r.t,ar);}).join('')),qr_ar:['🔍 بدور على أداة لجهازي','العروض'],qr_en:['🔍 Find a tool for my phone','Offers']};
}
var BOT_CAT_WORDS={frp:/frp|اف ار بي|جوجل|google/,schematic:/مخطط|سكيماتك|schematic/,apple:/ايفون|ايكلود|ابل|iphone|icloud|apple/,activation:/تفعيل|activation/};
// "ارخص اداة" / "اداة رخيصة للfrp"
function _botCheapest(norm,ar){
  var cat=null;Object.keys(BOT_CAT_WORDS).forEach(function(k){if(!cat&&BOT_CAT_WORDS[k].test(norm)&&_botOwn().some(function(t){return t.cat===k;}))cat=k;});
  var rows=_botOwn().filter(function(t){return t.id!=='alalmie_services'&&(!cat||t.cat===cat);}).map(function(t){return{t:t,m:_botMinPlan(t)};}).filter(function(r){return r.m;})
    .sort(function(a,b){return Number(a.m.price)-Number(b.m.price);}).slice(0,5);
  if(!rows.length)return null;
  var txt=(ar?'الأرخص':'Cheapest')+(cat?(ar?' في قسم ':' in ')+_botCatName(cat,ar):(ar?' عندنا':''))+' 💸\n';
  rows.forEach(function(r,i){txt+='\n'+(i+1)+'. '+r.t.name+': '+(ar?'من ':'from ')+_botEgpUsd(r.m.price,r.m.usd,ar,r.m.usdUnit)+' — '+_botDurTxt(r.m,ar);});
  txt+='\n\n'+(ar?'الأرخص مش دايماً الأنسب لجهازك؛ اكتبلي الموديل وأقولك أنهي أداة بتدعمه.':'Cheapest isn\'t always right for your phone; type the model and I\'ll tell you which tool supports it.');
  return{html:_botCard(txt,_botOrderBtn(rows[0].t,ar)),qr_ar:['🔍 بدور على أداة لجهازي','العروض','الأسعار'],qr_en:['🔍 Find a tool for my phone','Offers','Prices']};
}
var BOT_CMP_RE=/فرق|احسن|افضل|ارخص|اغلي|مقارنه|قارن|(^| )(ولا|او|vs|versus|or)( |$)|difference|better|cheaper|compare/;
var BOT_CHEAP_RE=/ارخص|اقل سعر|رخيص|cheap|lowest price/;
function _botSmart(norm){
  var ar=(botLang||currentLang)==='ar';
  if(/جدد|تجديد|renew/.test(norm))return null; // renewal answer lives in the knowledge base
  var tl=_botToolsIn(norm);
  if(tl.length>=2&&BOT_CMP_RE.test(norm))return _botCompare(tl,ar);
  if(!tl.length&&BOT_CHEAP_RE.test(norm))return _botCheapest(norm,ar);
  if(tl.length)return _botToolPrice(norm,tl[0]);
  return null;
}
// ---- AI assistant (Edge Function bot-chat) for questions the built-in bot can't answer.
// Until the owner saves the API key the function answers {fallback:true} and the built-in bot stays as is.
var BOT_AI=true,_botAiOff=false;
function _botAiHistory(){
  var out=[];
  chatMsgs.forEach(function(m){
    if(m.role==='user'){if(m.text&&!/^_.*_$/.test(m.text)&&!/^(عربي|English) /.test(m.text))out.push({role:'user',text:String(m.text).slice(0,500)});}
    else if(m.ai)out.push({role:'assistant',text:m.ai});
  });
  return out.slice(-10);
}
function _botAiBtns(btns,ar){
  return (btns||[]).map(function(b){
    if(b.type==='order'){var t=TOOLS.find(function(x){return x.id===b.tool;});return t?_botOrderBtn(t,ar):'';}
    if(b.type==='whatsapp')return _botWaBtn(ar);
    var q={offers:['العروض','Offers'],payment:['طرق الدفع','Payment methods'],finder:['🔍 بدور على أداة لجهازي','🔍 Find a tool for my phone']}[b.type];
    return q?'<button type="button" class="bot-link" onclick="chatQuick(\''+q[ar?0:1]+'\')">'+q[ar?0:1]+'</button>':'';
  }).join('');
}
function _botAi(text){
  var ar=(botLang||currentLang)==='ar',ctl=new AbortController(),tm=setTimeout(function(){ctl.abort();},15000);
  var none=function(){_botLogMiss(text);return _botFallback();};
  return fetch(SB_URL+'/functions/v1/bot-chat',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json',apikey:SB_KEY},
    body:JSON.stringify({lang:ar?'ar':'en',messages:_botAiHistory()})})
  .then(function(r){return r.ok?r.json():null;})
  .then(function(d){
    clearTimeout(tm);
    if(d&&d.reason==='no_key')_botAiOff=true;
    if(!d||!d.reply)return none();
    var msg=chatMsgs[chatMsgs.length-1];if(msg&&msg.role==='bot')msg.ai=d.reply;
    _botLogMiss(text,'bot_ai');
    return{html:_botCard(d.reply,_botAiBtns(d.buttons,ar)),qr_ar:['إزاي أطلب؟','العروض','تواصل معانا'],qr_en:['How to order?','Offers','Contact us']};
  })
  .catch(function(){clearTimeout(tm);return none();});
}
// typed questions the bot could not answer (bot_unanswered) or the AI answered (bot_ai), so the store can teach it
var BOT_LOG_MISS=true;
function _botLogMiss(text,kind){
  if(!BOT_LOG_MISS)return;
  try{fetch(SB_URL+'/rest/v1/finder_searches',{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json',Prefer:'return=minimal'},
    body:JSON.stringify({lang:(botLang||currentLang)==='en'?'en':'ar',query:String(text||'').trim().slice(0,200)||'-',problem:kind||'bot_unanswered',matched_count:0})}).catch(function(){});}catch(e){}
}
function _normAr(s){return s.replace(/[أإآ]/g,'ا').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ة/g,'ه').replace(/ى/g,'ي');}
function botMatch(input){
  var norm=_botNorm(input);
  if(!norm)return null;
  var sm=_botSmart(norm);if(sm)return sm;
  var best=null,bestScore=0;
  for(var i=0;i<BOT_KB.length;i++){
    var entry=BOT_KB[i],score=0;
    for(var j=0;j<entry.kw.length;j++){var k=_normAr(entry.kw[j].toLowerCase());if(norm.indexOf(k)!==-1)score+=k.split(/\s+/).length+1;}
    if(score>bestScore){bestScore=score;best=entry;}
  }
  if(best&&bestScore>0){
    var ar=(botLang||currentLang)==='ar',text=ar?best.ar:best.en;
    if(text==='_tools_')text=_botToolsList();
    else if(text==='_prices_')text=_botPricesList();
    else if(text==='_icloud_')return _botIcloud(ar);
    return{text:text,qr_ar:best.qr_ar,qr_en:best.qr_en};
  }
  return null;
}
function _botIcloud(ar){
  var t=TOOLS.find(function(x){return x.id==='umt';}),m=t&&_botMinPlan(t);
  var txt=ar?'تخطي iCloud (شاشة Hello) للآيفون والآيباد 🍏\nمتاح على أداة Haafedk A12 للموديلات المدعومة، وكل موديل ليه نسخ iOS متجربة.\n'+'\nاكتبلي موديل الجهاز (زي iPhone 11 أو iPad 7) وأقولك مدعوم ولا لأ.\n⚠️ قبل الطلب اتأكد إن نسخة الـ iOS عندك ضمن النسخ المتجربة.'
    :'iCloud bypass (Hello screen) for iPhone and iPad 🍏\nAvailable on Haafedk A12 for supported models; each model has tested iOS versions.\n'+'\nType the model (e.g. iPhone 11 or iPad 7) and I\'ll tell you if it\'s supported.\n⚠️ Before ordering, check your iOS version is among the tested ones.';
  return{html:_botCard(txt,t?_botOrderBtn(t,ar):''),qr_ar:['🔍 بدور على أداة لجهازي','العروض'],qr_en:['🔍 Find a tool for my phone','Offers']};
}
function _botWelcome(){
  var ar=(botLang||currentLang)==='ar';
  return{text:ar?'أهلاً بيك في العالمي Store! 👋\nأنا مساعد المتجر. اسألني عن أي حاجة تخص الأدوات، الأسعار، الطلبات، الدفع، أو أي خدمة.\n\nاختار سؤال من الأسفل أو اكتب سؤالك.':'Welcome to Alalmie Store! 👋\nI\'m the store assistant. Ask me about tools, prices, orders, payments, or any service.\n\nPick a question below or type yours.',
    qr_ar:['إزاي أطلب؟','الأدوات المتاحة','طرق الدفع','تتبع طلب','العروض','تواصل معانا'],
    qr_en:['How to order?','Available tools','Payment methods','Track order','Offers','Contact us']};
}
function _botFallback(){
  var ar=(botLang||currentLang)==='ar';
  return{html:'<div class="bot-fb"><p>'+(ar?'مش متأكد إني فهمت 🤔<br>اكتبها بطريقة تانية، أو كلّم فريق المتجر على واتساب وهيكمل معاك.':'Not sure I got that 🤔<br>Try rewording it, or message the store team on WhatsApp.')+'</p>'+_botWaBtn(ar)+'</div>',
    qr_ar:['🔍 بدور على أداة لجهازي','تتبع طلب','العروض','الأدوات المتاحة'],
    qr_en:['🔍 Find a tool for my phone','Track order','Offers','Available tools']};
}
// WhatsApp hand-off that carries what the customer asked
function _botWaBtn(ar,label){
  var qs=chatMsgs.filter(function(m){return m.role==='user';}).slice(-2).map(function(m){return m.text;});
  var msg=(ar?'السلام عليكم، كنت بسأل المساعد في الموقع:':'Hello, I was asking the store assistant:')+(qs.length?'\n« '+qs.join(' »\n« ')+' »':'');
  return '<a class="bot-wa" href="'+accountEsc(customerSupportUrl(msg))+'" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2Z" fill="currentColor"/></svg>'+(label||(ar?'كلّمنا على واتساب':'Message us on WhatsApp'))+'</a>';
}
let botAwaitRef=false;
function _botAsync(promise){
  var ar=(botLang||currentLang)==='ar';
  var msg={role:'bot',text:ar?'⏳ لحظة...':'⏳ One moment...',time:new Date()};
  chatMsgs.push(msg);_chatRender();
  Promise.resolve(promise).then(function(r){msg.text=r.text||'';msg.html=r.html||'';msg.qr=r;_chatRender();})
    .catch(function(e){console.error(e);msg.text='';msg.html='<div class="bot-fb"><p>'+(ar?'حصلت مشكلة في الاتصال، جرب تاني 😕':'Connection problem, try again 😕')+'</p>'+_botWaBtn(ar)+'</div>';_chatRender();});
}
function _botExtra(text){
  var ar=(botLang||currentLang)==='ar';
  var m=/\b(ORD-?[A-Z0-9]{4,14})\b/i.exec(text);
  if(m){botAwaitRef=false;var ref=m[1].toUpperCase();if(!/^ORD-/.test(ref))ref='ORD-'+ref.slice(3);return _botTrack(ref);}
  if(botAwaitRef&&/^[A-Z0-9]{4,10}$/i.test(text.trim())){botAwaitRef=false;return _botTrack('ORD-'+text.trim().toUpperCase());}
  botAwaitRef=false;
  var n=_normAr(text.toLowerCase().replace(/[؟?!.,،:؛]/g,'').trim());
  if(/طلباتي|طلبي فين|فين طلبي|طلبي وصل|تتبع|حاله الطلب|حاله طلبي|اتابع طلبي|my orders|track|order status|where is my order/.test(n))return _botTrackIntent(ar);
  if(/كود خصم|كوبون|coupon|promo code|discount code/.test(n))return null; // handled by the knowledge base
  if(/عروض|العرض|عرض|خصم|خصومات|تخفيض|اوفر|offer|discount|sale|deal/.test(n))return _botOffers(ar);
  return null;
}
function _botTrackIntent(ar){
  if(accountSession)return _botMyOrders(ar);
  botAwaitRef=true;
  return{html:'<div class="bot-fb"><p>'+(ar?'📦 ابعتلي <b>رقم الطلب</b> اللي ظهرلك بعد الدفع وأنا أقولك حالته.<br><small>مثال: ORD-6E01</small>':'📦 Send me the <b>order number</b> you got after paying and I\'ll tell you its status.<br><small>e.g. ORD-6E01</small>')+'</p>'
    +'<button type="button" class="bot-link" onclick="closeHelp();openAccount();showAccountMode(\'login\')">'+(ar?'👤 أو سجّل دخولك وشوف كل طلباتك':'👤 Or sign in to see all your orders')+'</button></div>',
    qr_ar:['العروض','الأدوات المتاحة'],qr_en:['Offers','Available tools']};
}
async function _botTrackFetch(ref){
  var call=function(id){return fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/track_by_order',{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Authorization':'Bearer '+ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_order_id:id})}).then(function(r){if(!r.ok)throw new Error('track '+r.status);return r.json();});};
  var d=await call(ref);
  if((!d||(Array.isArray(d)&&!d.length))&&ref!==ref.toLowerCase()){var d2=await call(ref.toLowerCase());if(d2&&(!Array.isArray(d2)||d2.length))d=d2;}
  return Array.isArray(d)?d[0]:d;
}
async function _botTrack(ref){
  var ar=(botLang||currentLang)==='ar';
  var o=await _botTrackFetch(ref);
  if(!o)return{html:'<div class="bot-fb"><p>'+(ar?'ما لقيتش طلب بالرقم <bdi dir="ltr">'+accountEsc(ref)+'</bdi> 🤔<br>اتأكد من الرقم وابعته تاني.':'No order found with <bdi dir="ltr">'+accountEsc(ref)+'</bdi> 🤔<br>Check the number and send it again.')+'</p>'+_botWaBtn(ar)+'</div>',qr_ar:['العروض','الأدوات المتاحة'],qr_en:['Offers','Available tools']};
  return{html:'<div class="bot-card"><div class="bot-card-h">📦 '+(ar?'طلب':'Order')+' <bdi dir="ltr">'+accountEsc(o.order_id||ref)+'</bdi></div>'+trackResultHtml(o,ar)+_botWaBtn(ar,ar?'استفسار عن الطلب على واتساب':'Ask about this order on WhatsApp')+'</div>',
    qr_ar:['العروض','القائمة الرئيسية'],qr_en:['Offers','Main menu']};
}
async function _botMyOrders(ar){
  var token=await accountToken();
  if(!token){accountSession=null;return _botTrackIntent(ar);}
  var orders=await accountRest('orders?customer_id=eq.'+encodeURIComponent(accountSession.user_id)+'&select=*&order=created_at.desc&limit=5',token);
  if(!orders.length)return{html:'<div class="bot-fb"><p>'+(ar?'لسه ما عندكش طلبات على الحساب ده.':'No orders on this account yet.')+'</p></div>',qr_ar:['🛒 ابدأ طلب جديد','العروض'],qr_en:['Start new order','Offers']};
  return{html:'<div class="bot-card"><div class="bot-card-h">🧾 '+(ar?'آخر طلباتك':'Your latest orders')+'</div><div class="acp-list">'+orders.map(function(o){return customerOrderMarkup(o,ar);}).join('')+'</div>'
    +'<button type="button" class="bot-link" onclick="closeHelp();openAccount()">'+(ar?'كل طلباتي في حسابي ›':'All my orders in my account ›')+'</button></div>',
    qr_ar:['العروض','القائمة الرئيسية'],qr_en:['Offers','Main menu']};
}
async function _botOffers(ar){
  if(!_offersLoaded)await loadOffers();
  var list=liveOffersByPlan().map(function(o){var pp=Number(o.plan.price)||0,op=Number(o.offer_price)||0;return{o:o,d:pp>op&&pp>0?Math.round((1-op/pp)*100):0};}).sort(function(a,b){return b.d-a.d;});
  if(!list.length)return{html:'<div class="bot-fb"><p>'+(ar?'مفيش عروض شغالة دلوقتي 🙏<br>تابعنا وهتلاقي العروض الجديدة هنا أول بأول.':'No live offers right now 🙏<br>Check back soon.')+'</p></div>',qr_ar:['الأدوات المتاحة','الأسعار'],qr_en:['Available tools','Prices']};
  var rows=list.slice(0,6).map(function(x){var o=x.o,p=o.plan,t=p.tool||{},pp=Number(p.price)||0,op=Number(o.offer_price)||0;
    var logo=t.logo_url?'<img src="'+_esc(t.logo_url)+'" alt="" loading="lazy">':'<i style="background:'+_esc(t.logo_bg||'#7C4DFF')+'">'+_esc(t.logo_text||String(t.name||'').slice(0,2))+'</i>';
    return '<div class="bot-off"><span class="og-logo">'+logo+'</span><div class="bot-off-m"><b>'+_esc(t.name||'')+'</b><small>'+_esc((ar?p.duration_ar:p.duration_en)||p.duration_ar||'')+'</small></div>'
      +'<div class="bot-off-p">'+(pp>op?'<s>'+pp.toLocaleString()+'</s>':'')+'<b>'+op.toLocaleString()+'<small>'+(ar?' ج.م':' EGP')+'</small></b>'+(function(u){return u?'<em>'+u+'</em>':'';})(_botUsd(o.offer_usd,op,ar))+'</div>'
      +(x.d?'<span class="og-disc">-'+x.d+'%</span>':'')
      +'<button type="button" class="og-btn" onclick="_botOfferOrder('+_js(t.key)+','+_js(o.plan_id)+')">'+(ar?'اطلب':'Order')+'</button></div>';}).join('');
  return{html:'<div class="bot-card"><div class="bot-card-h">🔥 '+(ar?'العروض الشغالة دلوقتي':'Live offers now')+'</div>'+rows
    +(list.length>6||true?'<button type="button" class="bot-link" onclick="closeHelp();openOffers()">'+(ar?'كل العروض ›':'All offers ›')+'</button>':'')+'</div>',
    qr_ar:['تتبع طلب','القائمة الرئيسية'],qr_en:['Track order','Main menu']};
}
function _botOfferOrder(key,planId){closeHelp();setTimeout(function(){offerOrder(key,planId);},120);}

function _botCopy(t,el){navigator.clipboard.writeText(t).then(function(){el.textContent='✓';setTimeout(function(){el.textContent='📋';},1200);}).catch(function(){});}
function _botLinkify(html){
  html=html.replace(/(01[0-9]{9})/g,function(m){return'<a href="https://wa.me/2'+m+'" target="_blank" rel="noopener" class="bot-wa-link">'+m+'</a><button class="bot-copy-btn" type="button" onclick="_botCopy(\''+m+'\',this)">📋</button>';});
  html=html.replace(/Binance ID[:\s]*(\d{7,})/g,function(f,id){return'Binance ID: <span class="bot-val">'+id+'</span><button class="bot-copy-btn" type="button" onclick="_botCopy(\''+id+'\',this)">📋</button>';});
  html=html.replace(/Username[:\s]*([A-Za-z0-9_]{3,})/g,function(f,u){return'Username: <span class="bot-val">'+u+'</span><button class="bot-copy-btn" type="button" onclick="_botCopy(\''+u+'\',this)">📋</button>';});
  return html;
}
function _chatRender(){
  var body=document.getElementById('chatBody'),chips=document.getElementById('chatChips'),ar=(botLang||currentLang)==='ar';
  // the chat follows its own language, even inside a page in the other one
  body.dir=chips.dir=ar?'rtl':'ltr';var ci=document.getElementById('chatInput');if(ci)ci.dir=ar?'rtl':'ltr';
  body.innerHTML=chatMsgs.map(function(m){
    var cls=m.role==='bot'?'chat-msg chat-msg-bot':'chat-msg chat-msg-user';
    var time=m.time.toLocaleTimeString(ar?'ar-EG-u-nu-latn':'en-US',{hour:'2-digit',minute:'2-digit'});
    var txt=m.text;
    if(m.html)return '<div class="'+cls+' chat-msg-wide">'+m.html+'<span class="chat-time">'+time+'</span></div>';
    if(txt==='_langpicker_'){
      return '<div class="'+cls+' chat-msg-wide bl-wrap"><div class="bl"><b>أهلاً بيك في العالمي Store 👋</b><small>Welcome to Alalmie Store</small><p>اختار لغة المحادثة · Choose your language</p><div class="bl-row"><button type="button" class="bl-btn" onclick="chatQuick(\'عربي 🇪🇬\')"><span>🇪🇬</span><b>عربي</b></button><button type="button" class="bl-btn" onclick="chatQuick(\'English 🇬🇧\')"><span>🇬🇧</span><b>English</b></button></div></div><span class="chat-time">'+time+'</span></div>';
    }
    if(txt==='_welcome_ar_'||txt==='_welcome_en_'){
      return '<div class="'+cls+' chat-msg-wide bm-wrap">'+_botMenuHtml(ar)+'<span class="chat-time">'+time+'</span></div>';
    }
    if(txt==='_bot_tools_pick_'){return '<div class="'+cls+'">'+_botToolsPickHtml(ar)+'<span class="chat-time">'+time+'</span></div>';}
    if(txt==='_bot_plans_pick_'){return '<div class="'+cls+'">'+_botPlansPickHtml(ar)+'<span class="chat-time">'+time+'</span></div>';}
    if(txt==='_bot_pay_pick_'){return '<div class="'+cls+'">'+_botPayPickHtml(ar)+'<span class="chat-time">'+time+'</span></div>';}
    if(txt==='_bot_account_pick_'){return '<div class="'+cls+'">'+_botAccountPickHtml(ar)+'<span class="chat-time">'+time+'</span></div>';}
    if(txt==='_bot_order_summary_'){return '<div class="'+cls+'">'+_botOrderSummaryHtml(ar)+'<span class="chat-time">'+time+'</span></div>';}
    if(txt==='_bot_order_done_'){return '<div class="'+cls+'">'+_botOrderDoneHtml(ar)+'<span class="chat-time">'+time+'</span></div>';}
    return'<div class="'+cls+'">'+_botLinkify(accountEsc(txt).replace(/\n/g,'<br>'))+'<span class="chat-time">'+time+'</span></div>';
  }).join('');
  var last=null;for(var i=chatMsgs.length-1;i>=0;i--){if(chatMsgs[i].role==='bot'){last=chatMsgs[i];break;}}
  if(last&&last.qr&&!/^(_welcome_(ar|en)_|_langpicker_)$/.test(last.text)){var qrs=ar?last.qr.qr_ar:last.qr.qr_en;chips.innerHTML=(qrs||[]).map(function(q){return'<button class="chat-chip" type="button" onclick="chatQuick(this.textContent)">'+accountEsc(q)+'</button>';}).join('');}
  else chips.innerHTML='';
  setTimeout(function(){body.scrollTop=body.scrollHeight;},50);
}
function botSend(e){
  if(e)e.preventDefault();
  var inp=document.getElementById('chatInput'),text=inp.value.trim();
  if(!text)return;
  inp.value='';var viaChip=_botViaChip;
  chatMsgs.push({role:'user',text:text,time:new Date()});
  _chatRender();
  var body=document.getElementById('chatBody');
  var typ=document.createElement('div');typ.className='chat-typing chat-msg-bot';typ.id='chatTyping';typ.innerHTML='<span></span><span></span><span></span>';body.appendChild(typ);body.scrollTop=body.scrollHeight;
  if(!botLang&&!/^\s*(عربي|عربى|english|انجليزي|انجلش|eng)\b/i.test(text.replace(/[^\w\u0600-\u06FF\s]/g,''))&&text.replace(/[^\w\u0600-\u06FF\s]/g,'').trim().length>=2){botLang=/[\u0621-\u064A]/.test(text)?'ar':'en';_updateBotUI();}
  setTimeout(function(){
    var el=document.getElementById('chatTyping');if(el)el.remove();
    var result;
    if(botLang&&!(botOrder&&botOrder.step!=='done')){var ex=_botExtra(text);if(ex){if(typeof ex.then==='function')_botAsync(ex);else{chatMsgs.push({role:'bot',text:ex.text||'',html:ex.html||'',time:new Date(),qr:ex});_chatRender();}return;}}
    if(!botLang){
      var norm=text.replace(/[^\w؀-ۿ\s]/g,'').trim().toLowerCase();
      if(/عربي|عربى/.test(norm)){botLang='ar';result=_botWelcomeAfterLang();_updateBotUI();}
      else if(/english|انجليزي|انجلش|eng/.test(norm)){botLang='en';result=_botWelcomeAfterLang();_updateBotUI();}
      else{result={text:'اضغط "عربي 🇪🇬" أو "English 🇬🇧" الأول 😊\nPlease pick "عربي 🇪🇬" or "English 🇬🇧" first.',qr_ar:['عربي 🇪🇬','English 🇬🇧'],qr_en:['عربي 🇪🇬','English 🇬🇧']};}
    }else if(botOrder&&botOrder.step!=='done'){
      if(botOrder.step==='tool'){var op=_fdParse(text);if(op.modelish){botOrder=null;_fdReply(_fdAnswer(text,op,false),text);return;}}
      result=_botHandleOrderInput(text);
      if(!result)result=_botFallback();
      if(botOrder&&(botOrder.step==='sending_otp'||botOrder.step==='verifying_otp'||botOrder.step==='saving')){
        chatMsgs.push({role:'bot',text:result.text,time:new Date(),qr:result});
        _chatRender();
        var asyncFn=botOrder.step==='sending_otp'?_botSendOtp:botOrder.step==='verifying_otp'?_botVerifyOtp:_botSaveOrder;
        asyncFn().then(function(r){
          chatMsgs[chatMsgs.length-1].text=r.text;chatMsgs[chatMsgs.length-1].qr=r;
          _chatRender();
        });
        return;
      }
    }else{
      var fr=_fdHandle(text),bn=_botNorm(text);
      if(!fr&&!botFinder&&!_fdParse(text).modelish&&_botToolsIn(bn).length&&!/جدد|تجديد|renew/.test(bn)){var sm=_botSmart(bn);if(sm){chatMsgs.push({role:'bot',text:'',html:sm.html||'',time:new Date(),qr:sm});_chatRender();return;}}
      if(!fr&&!botFinder){var fp=_fdParse(text);if(fp.modelish||(fp.brand&&(fp.problem||fp.q.length)))fr=_fdAnswer(text,fp,false);}
      if(fr&&typeof fr.then==='function'){_fdReply(fr,text);return;}
      var normCheck=_normAr(text.toLowerCase().replace(/[؟?!.,،:؛]/g,'').trim());
      if(fr){result=fr;}
      else if(/عايز اطلب|عاوز اطلب|عاوز افعل|عايز افعل|عاوز اشتري|عايز اشتري|ابدا طلب|اطلب|طلب جديد|افعل|اشتري|اشترك|start.*order|new order|place order|order now|i want to order/.test(normCheck)){
        result=_botStartOrder();
      }else if(/القايمه|main menu|الرييسيه/.test(normCheck)){
        botOrder=null;result=_botWelcomeAfterLang();
      }else{
        result=botMatch(text);
        if(!result&&BOT_AI&&!viaChip&&!_botAiOff){_botAsync(_botAi(text));return;}
        if(!result){result=_botFallback();if(!viaChip)_botLogMiss(text);}
      }
    }
    chatMsgs.push({role:'bot',text:result.text||'',html:result.html||'',time:new Date(),qr:result});
    _chatRender();
  },400+Math.random()*400);
}
var _botViaChip=false;
function chatQuick(text){document.getElementById('chatInput').value=text;_botViaChip=true;try{botSend();}finally{_botViaChip=false;}}
function _botLangPicker(){
  return{text:'_langpicker_',qr_ar:['عربي 🇪🇬','English 🇬🇧'],qr_en:['عربي 🇪🇬','English 🇬🇧']};
}
function _botWelcomeAfterLang(){
  botFinder=null;
  if(botLang==='en')return{text:'_welcome_en_',
    qr_ar:['🔍 Find a tool for my phone','How to order?','Available tools','Payment methods','Track order','Offers','Contact us'],
    qr_en:['🔍 Find a tool for my phone','How to order?','Available tools','Payment methods','Track order','Offers','Contact us']};
  return{text:'_welcome_ar_',
    qr_ar:['🔍 بدور على أداة لجهازي','إزاي أطلب؟','الأدوات المتاحة','طرق الدفع','تتبع طلب','العروض','تواصل معانا'],
    qr_en:['How to order?','Available tools','Payment methods','Track order','Offers','Contact us']};
}
const BM_IC={
  cart:'<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
  tag:'<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  box:'<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  card:'<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  doc:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  user:'<circle cx="9" cy="8" r="4"/><path d="M2 20c1.2-3.5 3.8-5.5 7-5.5s5.8 2 7 5.5M19 8v6M16 11h6"/>',
  chat:'<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/>',
  phone:'<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 5.5h4"/><circle cx="12" cy="13" r="2.6"/><path d="m14 15 2 2"/>'
};
function _bmIc(k){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+BM_IC[k]+'</svg>';}
function _botMenuHtml(ar){
  const q=(lab)=>' onclick="chatQuick(\''+lab.replace(/'/g,"\\'")+'\')"';
  const L=ar?{order:'ابدأ طلب جديد',offers:'العروض',track:'تتبع طلب',tools:'الأدوات المتاحة',pay:'طرق الدفع',policy:'سياسة الإيجار',reg:'تسجيل حساب',contact:'تواصل معانا',fd:'🔍 بدور على أداة لجهازي'}
            :{order:'Start new order',offers:'Offers',track:'Track order',tools:'Available tools',pay:'Payment methods',policy:'Rental policy',reg:'Register',contact:'Contact us',fd:'🔍 Find a tool for my phone'};
  const short=ar?{order:'طلب جديد',offers:'العروض',track:'تتبع طلب',tools:'الأدوات'}:{order:'New order',offers:'Offers',track:'Track',tools:'Tools'};
  const n=typeof liveOffersByPlan==='function'?liveOffersByPlan().length:0;
  const tile=(k,ic,c)=>'<button type="button" class="bm-tile" style="--c:'+c+'"'+q(L[k])+'><span class="bm-ic">'+_bmIc(ic)+(k==='offers'&&n?'<em>'+n+'</em>':'')+'</span><b>'+short[k]+'</b></button>';
  const row=(k,ic,c,sub)=>'<button type="button" class="bm-row" style="--c:'+c+'"'+q(L[k])+'><span class="bm-ic">'+_bmIc(ic)+'</span><span class="bm-rt"><b>'+L[k]+'</b><small>'+sub+'</small></span><i>›</i></button>';
  return '<div class="bm">'
    +'<div class="bm-hi"><button type="button" class="bm-lang" onclick="_botSetLang(\''+(ar?'en':'ar')+'\')">🌐 '+(ar?'English':'عربي')+'</button><b>'+(ar?'أهلاً بيك 👋':'Hi there 👋')+'</b><small>'+(ar?'أنا مساعد العالمي Store. اختار من تحت أو اكتب سؤالك.':'I\'m the Alalmie Store assistant. Pick below or type your question.')+'</small></div>'
    +'<button type="button" class="bm-finder"'+q(L.fd)+'><span class="bm-ic">'+_bmIc('phone')+'</span><span class="bm-rt"><b>'+(ar?'جهازك مدعوم ولا لأ؟':'Is your phone supported?')+'</b><small>'+(ar?'اكتب الموديل والمشكلة، وأقولك الأداة والطريقة':'Type the model and problem; I\'ll show the tool and method')+'</small></span><i>›</i></button>'
    +'<div class="bm-quick">'+tile('order','cart','#8b5cf6')+tile('offers','tag','#ef4444')+tile('track','box','#f59e0b')+tile('tools','grid','#3b82f6')+'</div>'
    +'<div class="bm-list">'
    +row('pay','card','#10b981',ar?'فودافون كاش، إنستاباي، Binance':'Vodafone Cash, InstaPay, Binance')
    +row('policy','doc','#94a3b8',ar?'الشروط ومسؤولية الاستخدام':'Terms and usage responsibility')
    +row('reg','user','#a78bfa',ar?'تابع طلباتك وأكوادك':'Follow your orders and codes')
    +row('contact','chat','#22c55e',ar?'رقم الواتساب بتاعنا':'Our WhatsApp number')
    +'</div></div>';
}
function _botSetLang(l){botLang=l;_updateBotUI();_chatRender();}
function _updateBotUI(){
  var ar=(botLang||currentLang)==='ar';
  document.getElementById('chatInput').placeholder=ar?'اكتب سؤالك...':'Type your question...';
  var online=document.querySelector('.chat-online');if(online)online.textContent=ar?'متصل':'Online';
}
// ---- BOT ORDER FLOW ----
function _botStartOrder(){
  botOrder={step:'tool',tool:null,plan:null,pay:null,sender:'',email:'',otpCode:'',accountType:'',data:{}};
  var ar=(botLang||currentLang)==='ar';
  return{text:'_bot_tools_pick_',qr_ar:['إلغاء الطلب'],qr_en:['Cancel order']};
}
function _botPickTool(idx){
  var t=TOOLS[idx];if(!t)return null;
  botOrder.tool=t;botOrder.step='plan';
  return{text:'_bot_plans_pick_',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
}
function _botPickPlan(idx){
  var plans=_botPlans(botOrder.tool.name);
  var p=plans[idx];if(!p)return null;
  botOrder.plan=p;
  botOrder.data={};botOrder.accountType='';
  if(planNeed(p,botOrder.tool))return _botNeedStart();

  botOrder.step='pay';
  return{text:'_bot_pay_pick_',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
}
function _botNeedStart(){
  if(planNeed(botOrder.plan,botOrder.tool).account==='ask'){botOrder.step='account';return{text:'_bot_account_pick_',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
  return _botAskData();
}
function _botPickAccount(type){botOrder.accountType=type;return _botAskData();}
// one question for each thing the plan needs
function _botAskData(){
  var ar=(botLang||currentLang)==='ar',n=planNeed(botOrder.plan,botOrder.tool),k=n.need.find(function(x){return !botOrder.data[x];}),qr={qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
  if(!k){botOrder.step='pay';return Object.assign({text:'_bot_pay_pick_'},qr);}
  botOrder.step='account_details';botOrder.ask=k;
  return Object.assign({text:(k===n.need[0]?dataHint(n,botOrder.accountType,ar)+'\n\n':'')+(ar?'اكتبلي ':'Type: ')+dataName(k,ar)+' 👇'},qr);
}
function _botPickPay(idx){
  var pm=PAYMENTS[idx];if(!pm)return null;
  botOrder.pay=pm;botOrder.step='sender';
  var ar=(botLang||currentLang)==='ar';
  var info=ar?PAY_INFO[pm.id]:PAY_INFO_EN[pm.id];
  if(pm.id==='vodafone_cash')return{text:ar?'حوّل على الرقم ده 👇\n\n'+info+'\n\n✅ وبعد التحويل اكتبلي رقم التليفون اللي حولت منه 📱\n(11 رقم يبدأ بـ 01)':'Transfer to this number 👇\n\n'+info+'\n\n✅ After transfer, type the phone number you sent from 📱\n(11 digits starting with 01)',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
  return{text:ar?'حوّل على البيانات دي 👇\n\n'+info+'\n\n✅ وبعد التحويل اكتبلي اسم اليوزر نيم أو الرقم اللي حولت منه 💳':'Transfer to these details 👇\n\n'+info+'\n\n✅ After transfer, type the username or number you sent from 💳',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
}
function _botSetSender(val){
  if(botOrder.pay.id==='vodafone_cash'){var clean=egPhone(val);if(!/^01[0125][0-9]{8}$/.test(clean)){var ar=(botLang||currentLang)==='ar';return{text:ar?'الرقم مش صح 😅 لازم يكون 11 رقم ويبدأ بـ 01\nجرب تاني:':'Invalid number 😅 Must be 11 digits starting with 01\nTry again:',qr_ar:['إلغاء الطلب'],qr_en:['Cancel order']};}val=clean;}
  if(val.trim().length<3){var ar=(botLang||currentLang)==='ar';return{text:ar?'البيانات قصيرة أوي، اكتب الرقم أو اليوزر الصح:':'Too short, type the correct number or username:',qr_ar:['إلغاء الطلب'],qr_en:['Cancel order']};}
  botOrder.sender=val.trim();botOrder.step='email';
  var ar=(botLang||currentLang)==='ar';
  return{text:ar?'📧 اكتبلي البريد الإلكتروني بتاعك عشان نبعتلك كود تأكيد:':'📧 Enter your email so we can send you a verification code:',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
}
async function _botSendOtp(){
  var ar=(botLang||currentLang)==='ar';
  try{
    var r=await fetch(SB_URL+'/functions/v1/order-email-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'send',email:botOrder.email})});
    var d=await r.json().catch(function(){return{};});
    if(!r.ok){
      if(d.error==='wait_before_resending'||d.error==='hourly_limit'){botOrder.step='email_code';return{text:ar?'استنى شوية قبل ما تبعت تاني ⏰\nأو اكتب الكود لو وصلك:':'Wait before resending ⏰\nOr enter the code if you received it:',qr_ar:['إعادة إرسال الكود','تغيير الإيميل','إلغاء الطلب'],qr_en:['Resend code','Change email','Cancel order']};}
      throw new Error('send failed');
    }
    botOrder.step='email_code';
    return{text:ar?'تم إرسال كود مكون من 6 أرقام على 📧\n'+botOrder.email+'\n\nاكتب الكود هنا:':'A 6-digit code was sent to 📧\n'+botOrder.email+'\n\nEnter the code here:',qr_ar:['إعادة إرسال الكود','تغيير الإيميل','إلغاء الطلب'],qr_en:['Resend code','Change email','Cancel order']};
  }catch(e){
    botOrder.step='email';
    return{text:ar?'معلش مقدرتش أبعت الكود 😕\nتأكد من الإيميل وجرب تاني:':'Could not send the code 😕\nCheck your email and try again:',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
  }
}
async function _botVerifyOtp(){
  var ar=(botLang||currentLang)==='ar';
  try{
    var r=await fetch(SB_URL+'/functions/v1/order-email-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'verify',email:botOrder.email,code:botOrder.otpCode})});
    var d=await r.json().catch(function(){return{};});
    if(!r.ok){
      if(d.error==='too_many_attempts'){botOrder.step='email';return{text:ar?'محاولات كتير 😕 اكتب الإيميل تاني وهنبعت كود جديد:':'Too many attempts 😕 Enter your email again for a new code:',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
      botOrder.step='email_code';
      return{text:ar?'الكود غلط أو منتهي ❌\nاكتب الكود الصح أو اطلب كود جديد:':'Invalid or expired code ❌\nEnter the correct code or request a new one:',qr_ar:['إعادة إرسال الكود','تغيير الإيميل','إلغاء الطلب'],qr_en:['Resend code','Change email','Cancel order']};
    }
    botOrder.step='confirm';
    return{text:'_bot_order_summary_',qr_ar:['تأكيد الطلب ✅','إلغاء الطلب'],qr_en:['Confirm order ✅','Cancel order']};
  }catch(e){
    botOrder.step='email_code';
    return{text:ar?'حصلت مشكلة في التحقق 😕\nجرب تاني:':'Verification error 😕\nTry again:',qr_ar:['إعادة إرسال الكود','إلغاء الطلب'],qr_en:['Resend code','Cancel order']};
  }
}
function _botConfirmOrder(){
  botOrder.step='saving';
  var ar=(botLang||currentLang)==='ar';
  return{text:ar?'جاري حفظ الطلب... ⏳':'Saving your order... ⏳'};
}
async function _botSaveOrder(){
  var ar=(botLang||currentLang)==='ar';
  try{
    selectedTool=TOOLS.find(function(t){return t.name===botOrder.tool.name;})||botOrder.tool;
    selectedPlan=botOrder.plan;selectedPay=botOrder.pay;senderVal=botOrder.sender;
    toolAccountType=botOrder.accountType||'';toolData=Object.assign({},botOrder.data);
    activeOffer=null;offerViaPlan=false;discountCode='';discountAmount=0;discountValid=false;
    otpEmail=botOrder.email||accountSession?.email||'';orderEmailToken='';proofHash='';
    var saved=await saveStoreOrder('');
    var orderId=String(saved.order.order_id).slice(0,8).toUpperCase();
    var _oprice=fmtEgp(Number(selectedPlan.price)||0),_view=goSave(saved);botOrder.view=_view;
    var msg='* طلب جديد — العالمي Store*\n_______________\n🧾 *رقم الطلب:* '+saved.order.order_id+'\n🛠️ *الأداة:* '+selectedTool.name+'\n⏱️ *المدة:* '+(selectedPlan.duration_ar||selectedPlan.duration_en)+'\n💰 *السعر:* '+_oprice+' ج.م\n💳 *الدفع:* '+selectedPay.name+'\n🔁 *المحوّل منه:* '+senderVal+(botOrder.email?'\n📧 *الإيميل:* '+botOrder.email:'')+(_view?'\n🔑 *صفحة الطلب:* '+goLink(_view):'')+'\n_______________\n✅ *أنا حولت وعايز أكمل الطلب*';
    var waLink='https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(msg);
    botOrder.orderId=orderId;botOrder.waLink=waLink;botOrder.step='done';
    return{text:'_bot_order_done_',qr_ar:['طلب جديد 🛒','القائمة الرئيسية'],qr_en:['New order 🛒','Main menu']};
  }catch(e){
    console.error('bot order save failed',e);
    botOrder.step='confirm';
    return{text:ar?'معلش حصلت مشكلة في حفظ الطلب 😕\nجرب تاني أو تواصل معانا واتساب.':'Sorry, there was a problem saving the order 😕\nTry again or contact us on WhatsApp.',qr_ar:['تأكيد الطلب ✅','تواصل معانا','إلغاء الطلب'],qr_en:['Confirm order ✅','Contact us','Cancel order']};
  }
}
function _botCancelOrder(){
  botOrder=null;
  var ar=(botLang||currentLang)==='ar';
  return{text:ar?'تم إلغاء الطلب ❌\nتقدر تبدأ طلب جديد في أي وقت أو تسألني عن أي حاجة.':'Order cancelled ❌\nYou can start a new order anytime or ask me anything.',qr_ar:['طلب جديد 🛒','الأدوات المتاحة','القائمة الرئيسية'],qr_en:['New order 🛒','Available tools','Main menu']};
}
function _botOrderBack(){
  if(!botOrder)return null;
  if(botOrder.step==='plan'){botOrder.plan=null;botOrder.tool=null;botOrder.step='tool';return{text:'_bot_tools_pick_',qr_ar:['إلغاء الطلب'],qr_en:['Cancel order']};}
  if(botOrder.step==='account'){botOrder.step='plan';return{text:'_bot_plans_pick_',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
  if(botOrder.step==='account_details'){botOrder.data={};if(botOrder.accountType){botOrder.accountType='';return _botNeedStart();}botOrder.step='plan';return{text:'_bot_plans_pick_',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
  if(botOrder.step==='pay'){if(planNeed(botOrder.plan,botOrder.tool)){botOrder.data={};botOrder.accountType='';return _botNeedStart();}botOrder.step='plan';return{text:'_bot_plans_pick_',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
  if(botOrder.step==='sender'){botOrder.sender='';botOrder.pay=null;botOrder.step='pay';return{text:'_bot_pay_pick_',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
  if(botOrder.step==='email'||botOrder.step==='email_code'){botOrder.email='';botOrder.otpCode='';botOrder.step='sender';var ar=(botLang||currentLang)==='ar';var info=ar?PAY_INFO[botOrder.pay.id]:PAY_INFO_EN[botOrder.pay.id];return{text:ar?'اكتبلي الرقم أو اليوزر اللي حولت منه:':'Type the number or username you transferred from:',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
  if(botOrder.step==='confirm'){botOrder.step='email';var ar=(botLang||currentLang)==='ar';return{text:ar?'📧 اكتبلي البريد الإلكتروني بتاعك:':'📧 Enter your email:',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
  return null;
}
function _botHandleOrderInput(text){
  var ar=(botLang||currentLang)==='ar';
  var norm=_normAr(text.toLowerCase().replace(/[؟?!.,،:؛]/g,'').trim());
  // here the text is the customer's own data ("backup" is a user name, not "back"); only the exact buttons are commands
  if(botOrder.step==='account_details'&&!/^(رجوع|back|الغاء( الطلب)?|cancel( order)?)$/.test(norm)){
    var f=dataField(botOrder.ask),m=chatMsgs[chatMsgs.length-1];
    if(!dataOk(botOrder.ask,text))return{text:f.bad[ar?0:1]+' 👇',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
    botOrder.data[botOrder.ask]=dataClean(botOrder.ask,text);
    if(f.secret&&m&&m.role==='user'){m.text='••••••';_chatRender();}
    return _botAskData();
  }
  if(/الغ|cancel|إلغاء|الغاء/.test(norm))return _botCancelOrder();
  if(/رجوع|back/.test(norm)){var b=_botOrderBack();if(b)return b;}
  if(/القايمه|main menu|الرييسيه/.test(norm)){botOrder=null;return _botWelcomeAfterLang();}
  if(botOrder.step==='tool'){
    for(var i=0;i<_botOwn().length;i++){if(norm.indexOf(TOOLS[i].name.toLowerCase())!==-1||norm===(i+1).toString())return _botPickTool(i);}
    return{text:ar?'اختار أداة من القائمة أو اكتب رقمها 👆':'Pick a tool from the list or type its number 👆',qr_ar:['إلغاء الطلب'],qr_en:['Cancel order']};
  }
  if(botOrder.step==='plan'){
    var plans=_botPlans(botOrder.tool.name);
    for(var i=0;i<plans.length;i++){if(norm===(i+1).toString())return _botPickPlan(i);var dur=((plans[i].duration_ar||'')+' '+(plans[i].duration_en||'')).toLowerCase();if(norm.length>2&&dur.indexOf(norm)!==-1)return _botPickPlan(i);}
    return{text:ar?'اختار مدة من القائمة أو اكتب رقمها 👆':'Pick a duration from the list or type its number 👆',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
  }
  if(botOrder.step==='account'){
    // renewal first: "تجديد" contains "جديد", and "renew" contains "new"
    if(/تجديد|renew|عندي/.test(norm))return _botPickAccount('renew');
    if(/جديد|new|اول|أول/.test(norm))return _botPickAccount('new');
    return{text:ar?'اختار: حساب جديد ولا تجديد؟':'Choose: new account or renewal?',qr_ar:['حساب جديد 🆕','تجديد 🔄','إلغاء الطلب'],qr_en:['New account 🆕','Renewal 🔄','Cancel order']};
  }
  if(botOrder.step==='pay'){
    for(var i=0;i<PAYMENTS.length;i++){if(norm.indexOf(PAYMENTS[i].name.toLowerCase())!==-1||norm===(i+1).toString())return _botPickPay(i);}
    return{text:ar?'اختار طريقة الدفع من القائمة 👆':'Pick a payment method from the list 👆',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
  }
  if(botOrder.step==='sender'){
    if(/فين.*رقم|فيو.*رقم|عاوز.*رقم|عايز.*رقم|رقم.*كاش|رقم.*فودافون|رقم.*التحويل|حوّل.*فين|احول.*فين|هحول.*فين|بيانات.*الدفع|payment.*info|transfer.*number|where.*number/.test(norm)){
      var info=ar?PAY_INFO[botOrder.pay.id]:PAY_INFO_EN[botOrder.pay.id];
      return{text:(ar?'بيانات التحويل 👇\n\n'+info+'\n\nبعد التحويل اكتبلي الرقم أو اليوزر اللي حولت منه:':'Transfer details 👇\n\n'+info+'\n\nAfter transfer, type the number or username you sent from:'),qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
    }
    return _botSetSender(text);
  }
  if(botOrder.step==='email'){
    var em=text.trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return{text:ar?'البريد الإلكتروني مش صحيح 😅\nاكتب إيميل صحيح زي example@gmail.com':'Invalid email 😅\nEnter a valid email like example@gmail.com',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};
    botOrder.email=em;botOrder.step='sending_otp';
    return{text:ar?'جاري إرسال كود التأكيد على '+em+' ⏳':'Sending verification code to '+em+' ⏳'};
  }
  if(botOrder.step==='email_code'){
    if(/اعادة|إعادة|resend|ابعت.*تاني|كود.*تاني/.test(norm)){botOrder.step='sending_otp';return{text:ar?'جاري إعادة إرسال الكود على '+botOrder.email+' ⏳':'Resending code to '+botOrder.email+' ⏳'};}
    if(/تغيير.*ايميل|تغيير.*إيميل|تغيير.*بريد|change.*email|ايميل.*تاني|إيميل.*تاني/.test(norm)){botOrder.step='email';return{text:ar?'📧 اكتب البريد الإلكتروني الجديد:':'📧 Enter your new email:',qr_ar:['رجوع','إلغاء الطلب'],qr_en:['Back','Cancel order']};}
    var code=text.trim();
    if(!/^\d{6}$/.test(code))return{text:ar?'اكتب الكود المكون من 6 أرقام اللي وصلك على الإيميل 🔢':'Enter the 6-digit code sent to your email 🔢',qr_ar:['إعادة إرسال الكود','تغيير الإيميل','إلغاء الطلب'],qr_en:['Resend code','Change email','Cancel order']};
    botOrder.otpCode=code;botOrder.step='verifying_otp';
    return{text:ar?'جاري التحقق من الكود... ⏳':'Verifying code... ⏳'};
  }
  if(botOrder.step==='confirm'){
    if(/تأكيد|confirm|تاكيد|أكد|اكد|نعم|yes|اه|ايوه|اوك|ok/.test(norm))return _botConfirmOrder();
    return{text:ar?'اضغط "تأكيد الطلب ✅" لتأكيد أو "إلغاء الطلب" للإلغاء':'Press "Confirm order ✅" to confirm or "Cancel order" to cancel',qr_ar:['تأكيد الطلب ✅','إلغاء الطلب'],qr_en:['Confirm order ✅','Cancel order']};
  }
  return null;
}
function _botToolsPickHtml(ar){
  if(!TOOLS.length)return ar?'الأدوات بتتحمل...':'Tools are loading...';
  return '<div class="bot-order-title">'+(ar?'🛒 اختار الأداة اللي عايزها:':'🛒 Pick the tool you want:')+'</div><div class="chat-menu">'+_botOwn().map(function(t,i){var logo=t.logo?'<img class="bot-tool-logo" src="'+_esc(t.logo)+'" alt="">':('<span class="cmi-ic">'+(t.logoText||'🛠️')+'</span>');return '<div class="chat-menu-item" onclick="chatQuick(\''+(i+1)+'\')">'+logo+_esc(t.name)+'</div>';}).join('')+'</div>';
}
function _botPlansPickHtml(ar){
  if(!botOrder||!botOrder.tool)return '';
  var plans=_botPlans(botOrder.tool.name);
  if(!plans.length)return ar?'مفيش خطط متاحة للأداة دي حالياً.':'No plans available for this tool right now.';
  return '<div class="bot-order-title">'+(ar?'⏱️ اختار المدة لـ '+botOrder.tool.name+':':'⏱️ Pick duration for '+botOrder.tool.name+':')+'</div><div class="bot-plans-list">'+plans.map(function(p,i){var dur=ar?(p.duration_ar||p.duration_en):(p.duration_en||p.duration_ar);var price=p.price!=null?_botEgpUsd(p.price,p.usd,ar,p.usdUnit):(ar?'بالواتساب':'WhatsApp');return '<div class="bot-plan-item" onclick="chatQuick(\''+(i+1)+'\')">'+'<span class="bp-num">'+(i+1)+'</span>'+'<span class="bp-dur">'+_esc(dur)+'</span>'+'<span class="bp-price">'+price+'</span>'+'</div>';}).join('')+'</div>';
}
function _botPayPickHtml(ar){
  return '<div class="bot-order-title">'+(ar?'💳 اختار طريقة الدفع:':'💳 Pick payment method:')+'</div><div class="chat-menu">'+PAYMENTS.map(function(pm,i){var ic=pm.logo?'<img class="bot-pay-logo" src="'+_esc(pm.logo)+'" alt="">':'<span class="cmi-ic">'+pm.icon+'</span>';return '<div class="chat-menu-item" onclick="chatQuick(\''+(i+1)+'\')">'+ic+_esc(pm.name)+'</div>';}).join('')+'</div>';
}
function _botAccountPickHtml(ar){
  return '<div class="bot-order-title">'+(ar?'🔑 نوع الحساب:':'🔑 Account type:')+'</div><div class="chat-menu"><div class="chat-menu-item" onclick="chatQuick(\''+(ar?'حساب جديد 🆕':'New account 🆕')+'\')"><span class="cmi-ic">🆕</span>'+(ar?'حساب جديد':'New account')+'</div><div class="chat-menu-item" onclick="chatQuick(\''+(ar?'تجديد 🔄':'Renewal 🔄')+'\')"><span class="cmi-ic">🔄</span>'+(ar?'تجديد':'Renewal')+'</div></div>';
}
function _botOrderSummaryHtml(ar){
  if(!botOrder)return '';
  var dur=ar?(botOrder.plan.duration_ar||botOrder.plan.duration_en):(botOrder.plan.duration_en||botOrder.plan.duration_ar);
  var price=botOrder.plan.price!=null?_botEgpUsd(botOrder.plan.price,botOrder.plan.usd,ar,botOrder.plan.usdUnit):(ar?'بالواتساب':'WhatsApp');
  return '<div class="bot-order-title">'+(ar?'📋 ملخص الطلب:':'📋 Order summary:')+'</div><div class="bot-summary"><div class="bs-row"><span class="bs-label">'+(ar?'🛠️ الأداة':'🛠️ Tool')+'</span><span class="bs-val">'+_esc(botOrder.tool.name)+'</span></div><div class="bs-row"><span class="bs-label">'+(ar?'⏱️ المدة':'⏱️ Duration')+'</span><span class="bs-val">'+_esc(dur)+'</span></div><div class="bs-row"><span class="bs-label">'+(ar?'💰 السعر':'💰 Price')+'</span><span class="bs-val">'+price+'</span></div><div class="bs-row"><span class="bs-label">'+(ar?'💳 الدفع':'💳 Payment')+'</span><span class="bs-val">'+_esc(botOrder.pay.name)+'</span></div><div class="bs-row"><span class="bs-label">'+(ar?'🔁 المحوّل':'🔁 Sender')+'</span><span class="bs-val">'+_esc(botOrder.sender)+'</span></div>'+(botOrder.email?'<div class="bs-row"><span class="bs-label">'+(ar?'📧 الإيميل':'📧 Email')+'</span><span class="bs-val">'+_esc(botOrder.email)+'</span></div>':'')+(botOrder.accountType?'<div class="bs-row"><span class="bs-label">'+(ar?'🔑 الحساب':'🔑 Account')+'</span><span class="bs-val">'+(botOrder.accountType==='new'?(ar?'جديد':'New'):(ar?'تجديد':'Renewal'))+'</span></div>':'')+Object.keys(botOrder.data||{}).map(function(k){return '<div class="bs-row"><span class="bs-label">🧩 '+dataName(k,ar)+'</span><span class="bs-val" dir="ltr">'+(DATA_FIELDS[k].secret?'••••••':_esc(botOrder.data[k]))+'</span></div>';}).join('')+'</div>';
}
function _botOrderDoneHtml(ar){
  if(!botOrder)return '';
  return '<div class="bot-order-done"><div class="bod-icon">✅</div><div class="bod-title">'+(ar?'تم حفظ الطلب بنجاح!':'Order saved successfully!')+'</div><div class="bod-id">'+(ar?'رقم الطلب: ':'Order #: ')+botOrder.orderId+'</div><div class="bod-msg">'+(ar?'ابعت التفاصيل على الواتساب عشان نأكد الطلب بسرعة 👇':'Send the details on WhatsApp so we can confirm quickly 👇')+'</div>'+(botOrder.view?'<button type="button" class="od-lk" style="width:100%;margin-bottom:8px" onclick="event.stopPropagation();closeHelp();goOpen(\''+botOrder.view+'\')">🔑 '+(ar?'افتح صفحة طلبك':'Open your order page')+'</button>':'')+'<a class="bot-wa-btn" href="'+botOrder.waLink+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">📱 '+(ar?'فتح واتساب':'Open WhatsApp')+'</a></div>';
}
// ---- DEVICE FINDER: is my phone supported? (finder_devices table) ----
const FINDER_CACHE='alalmie_finder_v2',FINDER_TTL=3600*1000,FINDER_SRC_DATE='2 Sep 2026';
let FD=null,_fdLoading=null,botFinder=null;
// UnlockTool lists Unisoc chips by loader name (e.g. "TIGER T760_64_2_BYPASS"); show the chip itself
function _fdChip(c,fam){
  c=String(c||'').trim();
  if(fam==='Unisoc'&&c.indexOf('_')>0){c=c.split('_')[0].trim().replace(/^tiger\b/i,'Tiger');if(!/unisoc/i.test(c))c='Unisoc '+c;}
  return c;
}
function _fdPhone(text){
  var ph=String(text||'').replace(/[\s\-()]/g,'').replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);});
  if(/^01[0-9]{9}$/.test(ph))return '+2'+ph;
  if(/^00[1-9]\d{7,13}$/.test(ph))return '+'+ph.slice(2);
  return /^\+[1-9]\d{7,14}$/.test(ph)?ph:'';
}
// which service a finder device belongs to: badge text, order-button text, and the catalog tool it opens
var FD_TOOL={
  unlocktool:{n:'UnlockTool',ok:['مدعوم على UnlockTool','Supported by UnlockTool'],order:['اطلب UnlockTool','Order UnlockTool'],tool:'unlocktool'},
  umt:{n:'Haafedk A12',ok:['مدعوم على Haafedk A12','Supported by Haafedk A12'],order:['اطلب Haafedk A12','Order Haafedk A12'],tool:'umt'},
  eft_pro:{n:'EFT Pro',ok:['مدعوم على EFT Pro','Supported by EFT Pro'],order:['اطلب EFT Pro','Order EFT Pro'],tool:'eft_pro'},
  tsm:{n:'TSM Tool',ok:['مدعوم على TSM Tool','Supported by TSM Tool'],order:['اطلب TSM','Order TSM'],tool:'tsm'}
};
const FINDER_EFT_DATE='30 Nov 2026';
function _fdTools(d){return (d&&d.tools&&d.tools.length)?d.tools:['unlocktool'];}
function _fdT(k){return FD_TOOL[k]||FD_TOOL.unlocktool;}
function _fdHas(d,k){return _fdTools(d).indexOf(k)>=0;}
function _fdToolNames(d){return _fdTools(d).map(function(k){return _fdT(k).n;}).join(' + ');}
// function names for one line of the card; on a device with more than one tool each name says which tool does it
function _fdFnHtml(d,L){
  var T=_fdTools(d);if(T.length<2||!d.fnBy)return _esc(L.join(' · '));
  return T.map(function(k){var x=L.filter(function(f){return (d.fnBy[k]||[]).indexOf(f)>=0;});return x.length?'<span style="display:block">'+_esc(_fdT(k).n+': '+x.join(' · '))+'</span>':'';}).join('');
}
// model codes of a row as comparable keys: "SM-S908U/S908U1 (BIT-A)" -> S908U, S908U1; "SM-A710S_U1_QL1_7.0" -> A710S
function _fdCodeKeys(codes){
  var out=[];
  String(codes||'').toUpperCase().replace(/\(.*?\)/g,' ').split(/[|\/,;\s]+/).forEach(function(c){
    c=c.split('_')[0].replace(/[^A-Z0-9]/g,'').replace(/^SM(?=[A-Z]\d)/,'');
    if(c.length>=4&&/\d/.test(c)&&out.indexOf(c)<0)out.push(c);
  });
  return out;
}
// one key for the same Apple model written two ways ("iPad Gen 7 (2019)" / "iPad 7th Gen", "iPhone SE 2020" / "iPhone SE (2nd Gen)")
function _fdCanon(n){
  return String(n||'').toLowerCase().replace(/^apple\s+/,'').replace(/-inch/g,'')
    .replace(/\b(wi-?fi|cellular|gsm|cdma|global)\b/g,'').replace(/\bse\s*2020\b/,'se 2nd gen').replace(/\bse\s*2022\b/,'se 3rd gen')
    .replace(/\(\s*(19|20)\d\d\s*\)/g,'').replace(/\bgen(?:eration)?\s*(\d+)\b/g,'$1')
    .replace(/\b(\d+)(?:st|nd|rd|th)\s*gen(?:eration)?\b/g,'$1').replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
}
// one card per device: rows of other tools join the UnlockTool row of the same model.
// Apple rows match by name; every other brand only by the exact model code, because the same phone name is sold
// with different processors (A14: SM-A145P is MediaTek, SM-A145F is Exynos) and the tool may support just one.
function _fdBuild(rows){
  var L=_fdBuildRows(rows),byKey={},byCode={},out=[];
  var add=function(d){out.push(d);d.keys.forEach(function(c){var k=d.brand+'|'+c;(byCode[k]=byCode[k]||[]).push(d);});};
  L.forEach(function(d){
    if(d.tool!=='umt'&&d.brand==='Apple'){var k=_fdCanon(d.name);if(!byKey[k])byKey[k]=d;}
    if(d.tool==='unlocktool')add(d);
  });
  L.forEach(function(d){
    if(d.tool==='unlocktool')return;
    if(d.tool==='umt'){var t=byKey[_fdCanon(d.name)];if(t)_fdJoin(t,d);else add(d);return;}
    var left=0;
    d.keys.forEach(function(c){
      var T=(byCode[d.brand+'|'+c]||[]).filter(function(t){return t.tool!==d.tool&&(t.fam===d.fam||t.fam==='Other'||d.fam==='Other');});
      if(!T.length)left++;
      T.forEach(function(t){_fdJoin(t,d);(t.cov[d.tool]=t.cov[d.tool]||[]).push(c);});
    });
    if(left||!d.keys.length)add(d);
  });
  return out;
}
function _fdJoin(t,d){
  if(t.tools.indexOf(d.tool)<0)t.tools.push(d.tool);
  var F=t.fnBy[d.tool]=t.fnBy[d.tool]||[];
  d.fn.forEach(function(f){if(F.indexOf(f)<0)F.push(f);if(t.fn.indexOf(f)<0)t.fn.push(f);});
  d.nt.concat(d.ct).forEach(function(x){t.set.add(x);});
  if(t.ids.indexOf(d.id)<0)t.ids.push(d.id);
  if(!t.alias)t.alias=d.name;
}
// the card lists several model codes but this tool supports only some of them: say which
function _fdOnly(d,k){
  var c=d.cov&&d.cov[k];
  return c&&d.keys.some(function(x){return c.indexOf(x)<0;})?' ('+c.join(', ')+')':'';
}
function _fdBuildRows(rows){
  // a tool this version doesn't know must not be shown as UnlockTool
  return rows.filter(function(r){return !r.tool_key||FD_TOOL[r.tool_key];}).map(function(r){
    var nt=_fdTokens(r.name),ct=[];
    String(r.model_codes||'').toLowerCase().split(/[|\/,;\s]+/).forEach(function(c){
      c=c.replace(/[^a-z0-9]/g,'');if(c.length<2)return;ct.push(c);if(/^sm[a-z]\d/.test(c))ct.push(c.slice(2));
    });
    var set=new Set(nt.concat(ct,_fdTokens(r.brand))),cht=_fdChipToks(r.chipset,r.chipset_family);
    for(var i=0;i<nt.length-1;i++)set.add(nt[i]+nt[i+1]);
    var tk=r.tool_key||'unlocktool',fn=(r.functions||[]).slice(),by={};by[tk]=fn.slice();
    return{id:r.id,ids:[r.id],tool:tk,tools:[tk],fnBy:by,cov:{},keys:_fdCodeKeys(r.model_codes),brand:r.brand,name:r.name,codes:r.model_codes||'',chip:_fdChip(r.chipset,r.chipset_family),fam:r.chipset_family||'Other',fn:fn,nt:nt,ct:ct,set:set,cht:cht,base:r.name.replace(/\s*\(.*?\)\s*/g,' ').replace(/\s+/g,' ').trim()};
  });
}
async function _fdFetchAll(){
  var q=SB_URL+'/rest/v1/finder_devices?select=id,tool_key,brand,name,model_codes,chipset,chipset_family,functions&active=eq.true&order=id&limit=1000&offset=';
  var get=function(o){return fetch(q+o,{headers:{apikey:SB_KEY}}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();});};
  var pages=await Promise.all([0,1000,2000,3000].map(get)),rows=[].concat.apply([],pages),off=4000;
  while(pages[pages.length-1].length===1000){pages=[await get(off)];rows=rows.concat(pages[0]);off+=1000;}
  return rows;
}
function _fdEnsure(){
  if(FD)return Promise.resolve(FD);
  if(_fdLoading)return _fdLoading;
  var cached=null;
  try{var c=JSON.parse(localStorage.getItem(FINDER_CACHE)||'null');if(c&&c.rows&&c.rows.length)cached=c;}catch(e){}
  var fresh=function(){return _fdFetchAll().then(function(rows){
    if(rows.length){FD=_fdBuild(rows);try{localStorage.setItem(FINDER_CACHE,JSON.stringify({t:Date.now(),rows:rows}));}catch(e){}}
    return FD;
  });};
  if(cached){
    FD=_fdBuild(cached.rows);
    if(Date.now()-(cached.t||0)>FINDER_TTL)fresh().catch(function(e){console.warn('finder refresh failed',e);});
    return Promise.resolve(FD);
  }
  _fdLoading=fresh().catch(function(e){console.error('finder load failed',e);return null;}).finally(function(){_fdLoading=null;});
  return _fdLoading;
}
const FD_ALIASES=[
  ['سامسونج|سامسونغ|سمسونج|سامسونق|سامسنج','samsung'],['جالاكسي|جلاكسي|جالكسي|جلكسي|galaxy',''],
  ['شاومي|شومي|شاوومي|اكسياومي','xiaomi'],['ريدمي|ردمي|رد مي|ريد مي','redmi'],['بوكو','poco'],
  ['اوبو','oppo'],['فيفو','vivo'],['ريلمي|ريل مي','realme'],['تكنو|تيكنو','tecno'],
  ['انفنكس|انفينكس|انفينيكس|انفنيكس','infinix'],['ايتل','itel'],['هواوي','huawei'],['هونر|هونور|اونر','honor'],
  ['نوكيا','nokia'],['موتورولا','motorola'],['لينوفو','lenovo'],['ون بلس|وان بلس','oneplus'],
  ['ايفون|ايفن|اي فون','iphone'],['ايباد|اي باد','ipad'],['ابل','apple'],
  ['ميدياتك|ميديا تك|ميدياتيك|ميديتك','mediatek'],['كوالكوم|كوالكم','qualcomm'],['سناب دراجون|سنابدراجون|سناب دراغون|سنابدراغون','snapdragon'],['يونيسوك|يونيسك','unisoc'],['سبريدترم|سبريد ترم','spreadtrum'],['كيرين','kirin'],['اكسينوس|اكسنوس','exynos'],['هيليو|هيلو','helio'],
  ['نوت','note'],['سبارك','spark'],['هوت','hot'],['كامون','camon'],['بوفا','pova'],['سمارت','smart'],
  ['نوفا','nova'],['رينو','reno'],['برو','pro'],['ماكس','max'],['بلس','plus'],['لايت','lite'],['ميني','mini'],['الترا','ultra'],['برايم','prime']
].map(function(a){return[new RegExp('(^|\\s)(?:ال|و|ب|لل)?(?:'+a[0]+')(?=\\s|$)','g'),'$1 '+a[1]+' '];});
const FD_PROBLEMS=[
  ['frp',/\bfrp\b|اف ار بي|اف ار بى|جوجل|google|gmail|جيميل|بايباس|bypass/g],
  ['mi',/مي اكونت|مي كلاود|مي كلود|مي اكاونت|micloud|mi cloud|mi account|حساب شاومي|حساب مي/g],
  ['apple',/icloud|ايكلاود|اي كلاود|passcode|باسكود|هالو|\bhello\b/g],
  ['vendor',/oppo id|huawei id|hwid|hnid|flyme|vivo id|حساب اوبو|حساب هواوي|حساب فيفو/g],
  ['reset',/فورمات|فرمته|فورمت|\bformat\b|factory|\breset\b|ريست|ضبط المصنع|باسورد|باسوورد|password|pattern|نمط|قفل الشاشه|screen ?lock|\bpin\b/g],
  ['flash',/تفليش|فلاشه|فلاش|\bflash\b|سوفت|firmware|فيرموير|\brom\b|معلق|بوت لوب|bootloop|\bdead\b/g],
  ['efs',/\befs\b|imei|ايمي|شبكه|network|baseband|بيز باند|سيريال|oeminfo/g],
  ['bl',/بوتلودر|بوت لودر|bootloader|روت|\broot\b|twrp/g],
  ['demo',/ديمو|\bdemo\b|\bmdm\b|تحديثات|\bota\b/g]
];
const FD_STOP=new Set(['the','my','phone','device','mobile','is','does','do','support','supported','supports','can','i','for','with','on','have','has','it','work','works','tool','unlocktool','unlock','model','and','or','to','in','of','what','about','check','find','please','pls','plz']);
const FD_SERIES=new Set(['note','redmi','poco','spark','hot','camon','pova','pop','smart','nova','mate','reno','iphone','ipad','tab','zero','pixel']);
const FD_BRANDS={samsung:'Samsung',xiaomi:'Xiaomi',redmi:'Xiaomi',poco:'Xiaomi',oppo:'Oppo',vivo:'Vivo',realme:'Realme',tecno:'Tecno',infinix:'Infinix',itel:'itel',huawei:'Huawei',honor:'Huawei',nokia:'Nokia',motorola:'Motorola',lenovo:'Lenovo',oneplus:'OnePlus',apple:'Apple',iphone:'Apple',ipad:'Apple',lg:'LG',zte:'ZTE',tcl:'TCL',asus:'ASUS',alcatel:'Alcatel',meizu:'Meizu',wiko:'Wiko',hisense:'Hisense',umidigi:'Umidigi',oukitel:'Oukitel',ulefone:'Ulefone',cubot:'Cubot'};
// search by processor: "mt6765", "helio g80", "snapdragon 680", "sc9863a", "mediatek", "qualcomm"...
var FD_FAM_TOK={mediatek:['mediatek','mtk'],qualcomm:['qualcomm','snapdragon','qcom'],unisoc:['unisoc','spreadtrum','sprd'],kirin:['kirin','hisilicon'],exynos:['exynos']};
function _fdChipToks(chip,fam){
  var t=_fdTokens(String(chip||'').toLowerCase().replace(/bypass/g,' ').replace(/[_\-]+/g,' ')),out=new Set();
  t.forEach(function(x){if(/\D/.test(x)||x.length>=3)out.add(x);});
  for(var i=0;i<t.length-1;i++)out.add(t[i]+t[i+1]);
  (FD_FAM_TOK[String(fam||'').toLowerCase()]||[]).forEach(function(x){out.add(x);});
  return out;
}
function _fdTokens(s){
  s=String(s||'').toLowerCase().replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}).replace(/[۰-۹]/g,function(d){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);});
  return s.replace(/[^a-z0-9+\s]/g,' ').split(/\s+/).filter(Boolean);
}
function _fdParse(text){
  var s=' '+_normAr(String(text||'').toLowerCase()).replace(/[؟?!.,،:؛()\[\]{}"'`]/g,' ')+' ';
  var problem=null;
  FD_PROBLEMS.forEach(function(p){if(p[1].test(s)){if(!problem)problem=p[0];s=s.replace(p[1],' ');}p[1].lastIndex=0;});
  FD_ALIASES.forEach(function(a){s=s.replace(a[0],a[1]);});
  s=s.replace(/([a-z0-9])[-_]([a-z0-9])/gi,'$1$2');
  var raw=_fdTokens(s),toks=[];
  for(var i=0;i<raw.length;i++){
    var t=raw[i],nx=raw[i+1]||'';
    if(/^[a-z]$/.test(t)&&/^\d+[a-z]*$/.test(nx)){toks.push(t+nx);i++;continue;}
    if(t==='sm'&&/^[a-z]\d/.test(nx)){toks.push(t+nx);i++;continue;}
    if((t==='mt'||t==='sc'||t==='msm'||t==='sdm'||t==='sm')&&/^\d{3,}[a-z]*$/.test(nx)){toks.push(t+nx);i++;continue;}
    toks.push(t);
  }
  toks=toks.filter(function(t){return !FD_STOP.has(t);});
  var brand=null;toks.forEach(function(t){if(!brand&&FD_BRANDS[t])brand=FD_BRANDS[t];});
  var q=toks.filter(function(t){return !(FD_BRANDS[t]&&['redmi','poco','honor','iphone','ipad'].indexOf(t)===-1);});
  var modelish=q.some(function(t){return /[a-z]/.test(t)&&/\d/.test(t);})||q.some(function(t){return FD_SERIES.has(t);});
  return{brand:brand,problem:problem,q:q,modelish:modelish};
}
function _fdTokMatch(d,t){
  if(d.set.has(t))return 1;
  if(/^sm[a-z]\d/.test(t)&&d.set.has(t.slice(2)))return 1;
  if(t.length>=4&&/\d/.test(t))for(var i=0;i<d.ct.length;i++)if(d.ct[i].indexOf(t)===0||(/^sm[a-z]\d/.test(t)&&d.ct[i].indexOf(t.slice(2))===0))return 1;
  if(d.cht){if(d.cht.has(t))return 2;if(t.length>=5&&/\d/.test(t)){var it=d.cht.values(),x;while(!(x=it.next()).done)if(x.value.indexOf(t)===0)return 2;}}
  return 0;
}
function _fdSearch(p){
  if(!FD||!p.q.length)return[];
  var res=[];
  for(var i=0;i<FD.length;i++){
    var d=FD[i];
    if(p.brand&&d.brand!==p.brand&&!d.set.has(p.brand.toLowerCase()))continue;
    var ok=true,chip=0;for(var j=0;j<p.q.length;j++){var m=_fdTokMatch(d,p.q[j]);if(!m){ok=false;break;}if(m===2)chip++;}
    if(ok){var bl=d.brand.toLowerCase(),bt=_fdTokens(d.base).filter(function(t){return t!==bl;});res.push({d:d,extra:chip?100:Math.max(0,bt.length-p.q.length)+(d.name!==d.base?0.5:0)});}
  }
  res.sort(function(a,b){return a.extra-b.extra||a.d.id-b.d.id;});
  return res.map(function(r){return r.d;});
}
function _fdLev(a,b){
  if(Math.abs(a.length-b.length)>1)return 9;
  var m=[],i,j;for(i=0;i<=a.length;i++){m[i]=[i];}for(j=0;j<=b.length;j++)m[0][j]=j;
  for(i=1;i<=a.length;i++)for(j=1;j<=b.length;j++)m[i][j]=Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return m[a.length][b.length];
}
function _fdSuggest(p){
  if(!FD)return[];
  var key=p.q.filter(function(t){return /\d/.test(t);}).sort(function(a,b){return b.length-a.length;})[0];
  if(!key||key.length<2)return[];
  var seen={},out=[];
  for(var i=0;i<FD.length&&out.length<6;i++){
    var d=FD[i];
    if(p.brand&&d.brand!==p.brand&&!d.set.has(p.brand.toLowerCase()))continue;
    if(seen[d.base])continue;
    if(d.nt.some(function(t){return t!==key&&t[0]===key[0]&&_fdLev(t,key)<=1;})){seen[d.base]=1;out.push(d);}
  }
  return out;
}
const FD_CATS=[
  {k:'icloud',re:/icloud bypass/i,ar:'تخطي الآيكلود (Hello)',en:'iCloud bypass (Hello)'},
  {k:'frp',re:/frp/i,ar:'شيل حساب جوجل (FRP)',en:'Google account removal (FRP)'},
  {k:'mi',re:/micloud|mi cloud/i,ar:'حساب Mi (Mi Cloud)',en:'Mi Account (Mi Cloud)'},
  {k:'apple',re:/passcode|ramdisk|read account|hidden account|read ios|hw info/i,ar:'آيفون: باسكود / حساب / معلومات',en:'iPhone: passcode / account / info'},
  {k:'vendor',re:/oppo id|hwid|hnid|huawei id|flyme|vinid|knox/i,ar:'حسابات الشركة (Oppo ID / Huawei ID ...)',en:'Vendor accounts (Oppo ID / Huawei ID ...)'},
  {k:'reset',re:/factory reset|safe format|privacy password/i,ar:'فورمات / ضبط المصنع (Factory Reset)',en:'Factory reset / format'},
  {k:'flash',re:/auth flash|testpoint flash|firmware|samsung odin|fix dl|repair mtk boot|file eu/i,ar:'تفليش وإصلاح السوفت',en:'Flashing / software repair'},
  {k:'efs',re:/efs|oeminfo|oem info|baseband|network|nv data|simlock|sim unlock|wifi/i,ar:'EFS / IMEI / الشبكة',en:'EFS / IMEI / network'},
  {k:'bl',re:/bootloader|twrp|engroot|switchslot/i,ar:'بوتلودر وروت',en:'Bootloader / root'},
  {k:'demo',re:/demo|disable ota|enable adb/i,ar:'ديمو والتحديثات و ADB',en:'Demo / OTA / ADB'}
];
const FD_MODE_RE=/^(mtk preloader|mtk bypass|mtk meta|mtk force brom|customda|testpoint|skip pbl|no read ack|beta test|please call me|pwnd required)$/i;
function _fdGroup(fns){
  var groups={},modes=[],other=[];
  fns.forEach(function(f){
    if(FD_MODE_RE.test(f)){modes.push(f);return;}
    for(var i=0;i<FD_CATS.length;i++)if(FD_CATS[i].re.test(f)){(groups[FD_CATS[i].k]=groups[FD_CATS[i].k]||[]).push(f);return;}
    other.push(f);
  });
  return{groups:groups,modes:modes,other:other};
}
function _fdMethod(d,g,ar){
  if(!_fdHas(d,'unlocktool'))return[];
  var F=(d.fnBy&&d.fnBy.unlocktool)||d.fn,has=function(re){return F.some(function(f){return re.test(f);});},L=[];
  if(d.fam==='MediaTek'){
    L.push(ar?'معالج MediaTek — الشغل بوضع BROM / Preloader: اقفل الجهاز خالص، ودوس زراير الصوت ووصّل الكابل. في أغلب الأجهزة بتدوس Vol+ و Vol- مع بعض.':'MediaTek: works in BROM / Preloader mode. Power the phone off, hold the volume keys (Vol+ and Vol- together on most models) and plug the cable.');
    if(has(/mtk bypass/i))L.push(ar?'الجهاز عليه حماية، والأداة بتعدّيها بـ MTK Bypass.':'The device is protected; the tool uses MTK Bypass.');
    if(has(/customda/i))L.push(ar?'الأداة بتستخدم Custom DA للجهاز ده.':'Uses a Custom DA.');
    if(has(/mtk meta/i))L.push(ar?'وكمان بيدعم وضع META.':'META mode is also supported.');
  }else if(d.fam==='Qualcomm'){
    L.push(ar?'معالج Qualcomm — الشغل بوضع EDL 9008.':'Qualcomm: works in EDL mode (Qualcomm 9008).');
    if(has(/auth flash/i))L.push(ar?'متاح Auth Flash، وده للأجهزة اللي الـ EDL فيها محتاج تصريح Auth.':'Auth Flash is available for devices whose EDL needs authorization.');
    if(has(/testpoint/i))L.push(ar?'ممكن الجهاز يحتاج Testpoint عشان يدخل EDL.':'May need a testpoint to enter EDL.');
  }else if(d.fam==='Unisoc'){
    L.push(ar?'معالج Unisoc / Spreadtrum — الشغل بوضع SPD Boot: اقفل الجهاز، ودوس زرار البوت ووصّل الكابل. زرار البوت بيكون واحد من زراير الصوت حسب الموديل.':'Unisoc / Spreadtrum: works in SPD boot mode. Power off, hold the boot key (a volume key, depends on the model) and plug the cable.');
  }else if(d.fam==='Kirin'){
    L.push(ar?'معالج Huawei Kirin — العمليات هنا بالملفات: Firmware و File Remove FRP.':'Huawei Kirin: file-based operations (Firmware / File Remove FRP).');
    if(has(/testpoint/i))L.push(ar?'الجهاز ده محتاج Testpoint في وظايف التفليش.':'This device needs a testpoint for flashing functions.');
  }else if(d.fam==='Exynos'){
    L.push(ar?'معالج Samsung Exynos — العمليات المتاحة بتتم من وضع Download أو Odin أو ADB حسب الوظيفة.':'Samsung Exynos: available operations run from Download (Odin) mode or ADB, depending on the function.');
  }else if(d.fam==='Apple'){
    L.push(has(/pwnd/i)?(ar?'أجهزة Apple A12 / A13 — الشغل بـ Boot Ramdisk، ومحتاج جهاز PWND وهو USBLiter8 بـ RP2350 USB-A، مع ملف الـ ramdisk المناسب.':'Apple A12 / A13: boot ramdisk. Requires a PWND device (USBLiter8 with RP2350 USB-A) plus the matching ramdisk file.'):(ar?'أجهزة Apple — الشغل بـ Ramdisk Bypass.':'Apple: Ramdisk Bypass.'));
  }
  if(d.brand==='Samsung'&&d.fam!=='Exynos'&&has(/samsung odin/i))L.push(ar?'وكمان بيدعم وضع Download بالـ Odin.':'Download (Odin) mode is also supported.');
  return L;
}
function _fdOkHtml(d,ar,cls){return _fdTools(d).map(function(k){return '<'+(cls==='fd-ok'?'div':'span')+' class="'+cls+'">'+(cls==='fd-ok'?'✅ ':'✓ ')+_fdT(k).ok[ar?0:1]+_esc(_fdOnly(d,k))+'</'+(cls==='fd-ok'?'div':'span')+'>';}).join(cls==='fd-ok'?'':' ');}
function _fdNoteHtml(d,ar){
  var h='';
  if(_fdHas(d,'umt'))h+='<div class="fd-note">⚠️ '+(ar?'تخطي الآيكلود على Haafedk A12 مؤكد على إصدارات iOS معيّنة جوّه النطاق المكتوب، مش كل إصدار فيه. ابعتلنا إصدار الـ iOS على الواتساب قبل الطلب علشان نأكدلك. إحنا بنأجرلك الأداة، ونجاح العملية على الجهاز مسؤولية الفني.':'iCloud bypass on Haafedk A12 is confirmed on specific iOS versions within the listed range, not every one. Send us your iOS version on WhatsApp before ordering. We rent you the tool; the result on the phone is the technician\'s responsibility.')+'</div>';
  if(_fdHas(d,'unlocktool'))h+='<div class="fd-note">⚠️ '+(ar?'الوظائف بتختلف حسب إصدار السوفت والـ security patch. إحنا بنأجرلك الأداة، ونجاح العملية على الجهاز مسؤولية الفني.':'Functions vary with firmware and security patch. We rent you the tool; the result on the phone is the technician\'s responsibility.')+'<br><small>'+(ar?'المصدر: قائمة أجهزة UnlockTool — تحديث ':'Source: UnlockTool supported list — updated ')+FINDER_SRC_DATE+'</small></div>';
  if(_fdHas(d,'eft_pro'))h+='<div class="fd-note">⚠️ '+(ar?'شيل الـ FRP على EFT Pro شغال على إصدارات firmware محددة لكل موديل، مش كل الإصدارات. ابعتلنا رقم إصدار السوفت على الواتساب قبل الطلب علشان نأكدلك. إحنا بنأجرلك الأداة، ونجاح العملية على الجهاز مسؤولية الفني.':'FRP removal on EFT Pro works on specific firmware versions of each model, not every one. Send us your firmware version on WhatsApp before ordering. We rent you the tool; the result on the phone is the technician\'s responsibility.')+'<br><small>'+(ar?'المصدر: قائمة EFT Pro Exynos — تحديث ':'Source: EFT Pro Exynos list — updated ')+FINDER_EFT_DATE+'</small></div>';
  if(_fdHas(d,'tsm'))h+='<div class="fd-note">⚠️ '+(ar?'الوظائف على TSM Tool بتختلف حسب إصدار السوفت والـ security patch. إحنا بنأجرلك الأداة، ونجاح العملية على الجهاز مسؤولية الفني.':'Functions on TSM Tool vary with firmware and security patch. We rent you the tool; the result on the phone is the technician\'s responsibility.')+'</div>';
  return h;
}
var _fdLastDev=null;
function _fdCardHtml(d,problem,ar){
  _fdLastDev=d;
  var g=_fdGroup(d.fn),h='<div class="fd-card">';
  h+=_fdOkHtml(d,ar,'fd-ok')+'<div class="fd-name">'+_esc(d.name)+'</div>';
  h+='<div class="fd-meta">';
  if(d.codes)h+='<div><span>📱 '+(ar?'الكود':'Model')+'</span><b dir="ltr">'+_esc(d.codes)+'</b></div>';
  if(d.chip)h+='<div><span>⚙️ '+(ar?'المعالج':'Chipset')+'</span><b dir="ltr">'+_esc(d.chip)+(d.fam&&d.fam!=='Other'&&d.chip.toLowerCase().indexOf(d.fam.toLowerCase())===-1?' · '+_esc(d.fam):'')+'</b></div>';
  h+='</div>';
  if(problem){
    var cat=FD_CATS.find(function(c){return c.k===problem;}),fs=g.groups[problem]||[];
    var label=cat?(ar?cat.ar:cat.en):problem;
    h+=fs.length?'<div class="fd-ask yes">✅ '+_esc(label)+': '+(ar?'متاح':'available')+' <small dir="ltr">'+_fdFnHtml(d,fs)+'</small></div>'
                :'<div class="fd-ask no">❌ '+_esc(label)+': '+(ar?'مش ضمن الوظائف المتاحة للجهاز ده':'not among this device\'s functions')+'</div>';
  }
  h+='<div class="fd-sec">🛠 '+(ar?'كل الوظائف المتاحة للجهاز':'All functions for this device')+'</div><ul class="fd-ops">';
  FD_CATS.forEach(function(c){if(g.groups[c.k])h+='<li><span>'+_esc(ar?c.ar:c.en)+'</span><small dir="ltr">'+_fdFnHtml(d,g.groups[c.k])+'</small></li>';});
  if(g.other.length)h+='<li><span>'+(ar?'وظائف تانية':'Other')+'</span><small dir="ltr">'+_fdFnHtml(d,g.other)+'</small></li>';
  h+='</ul>';
  var m=_fdMethod(d,g,ar);
  if(m.length||g.modes.length){
    h+='<div class="fd-sec">🔌 '+(ar?'الطريقة':'Method')+'</div><div class="fd-method">'+m.map(function(x){return '<p>'+_esc(x)+'</p>';}).join('');
    if(g.modes.length)h+='<div class="fd-tags" dir="ltr">'+g.modes.map(function(x){return '<span>'+_esc(x)+'</span>';}).join('')+'</div>';
    h+='</div>';
  }
  h+=_fdNoteHtml(d,ar);
  h+='<div class="fd-actions">'+_fdTools(d).map(function(k){var tt=TOOLS.find(function(x){return x.id===_fdT(k).tool;}),mp=tt&&_botMinPlan(tt);return '<button type="button" class="fd-btn fd-btn-main" onclick="finderOrder(\''+k+'\')">🛒 '+_fdT(k).order[ar?0:1]+(mp?' · '+(ar?'من ':'from ')+fmtEgp(mp.price)+(ar?' ج.م':' EGP'):'')+'</button>';}).join('')+'<button type="button" class="fd-btn" onclick="finderStart(true)">🔍 '+(ar?'جهاز تاني':'Another device')+'</button></div>';
  return h+'</div>';
}
function _fdPickHtml(items,title,ar,kind){
  return '<div class="bot-order-title">'+_esc(title)+'</div><div class="fd-pick">'+items.map(function(it,i){
    return '<button type="button" class="fd-pick-item" onclick="finderPick(\''+kind+'\','+i+')"><b>'+_esc(it.label)+'</b>'+(it.sub?'<small dir="ltr">'+_esc(it.sub)+'</small>':'')+'</button>';
  }).join('')+'</div>';
}
function _fdLog(o){
  try{
    fetch(SB_URL+'/rest/v1/finder_searches',{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json',Prefer:'return=minimal'},
      body:JSON.stringify({lang:(botLang||currentLang)==='en'?'en':'ar',query:String(o.query||'').trim().slice(0,200)||'-',brand:o.brand||null,problem:o.problem||null,matched_count:o.matched||0,device_id:o.device_id||null,notify_phone:o.phone||null})}).catch(function(){});
  }catch(e){}
}
const FD_QR_AR=['🔍 جهاز تاني','القائمة الرئيسية'],FD_QR_EN=['🔍 Another device','Main menu'];
function _fdShowDevices(list,p,ar){
  var groups=[],byBase={};
  list.forEach(function(d){if(!byBase[d.base]){byBase[d.base]=[];groups.push(d.base);}byBase[d.base].push(d);});
  if(groups.length===1){
    var rows=byBase[groups[0]];
    if(rows.length===1){botFinder={step:'done',last:p};return{html:_fdCardHtml(rows[0],p.problem,ar),qr_ar:FD_QR_AR,qr_en:FD_QR_EN};}
    botFinder={step:'pick',kind:'row',items:rows,last:p};
    return{html:_fdPickHtml(rows.map(function(d){return{label:d.name,sub:[d.codes,d.chip,_fdToolNames(d)].filter(Boolean).join(' · ')};}),(ar?'لقيت '+rows.length+' إصدارات من '+groups[0]+'، اختار اللي معاك (بص على الكود ورا الجهاز أو في الإعدادات):':'Found '+rows.length+' versions of '+groups[0]+'. Pick yours (check the model code in Settings or on the back):'),ar,'row'),qr_ar:FD_QR_AR,qr_en:FD_QR_EN};
  }
  var shown=groups.slice(0,10);
  botFinder={step:'pick',kind:'group',items:shown.map(function(b){return byBase[b];}),last:p};
  var title=ar?(groups.length>10?'لقيت أجهزة كتير ('+groups.length+'). دي أقرب 10، ولو جهازك مش فيهم اكتب الموديل بالتفصيل أو الكود:':'لقيت '+groups.length+' أجهزة، تقصد أنهي واحد؟'):(groups.length>10?'Many matches ('+groups.length+'). Here are the closest 10; if yours isn\'t here, type the full model or code:':'Found '+groups.length+' devices. Which one?');
  return{html:_fdPickHtml(shown.map(function(b){var r=byBase[b];return{label:b,sub:r.length>1?(ar?r.length+' إصدارات':r.length+' versions'):[r[0].codes,r[0].chip].filter(Boolean).join(' · ')};}),title,ar,'group'),qr_ar:FD_QR_AR,qr_en:FD_QR_EN};
}
function _fdNoResult(p,query,ar){
  var sug=_fdSuggest(p);
  botFinder={step:'none',last:p,query:query};
  var h='<div class="fd-card fd-none"><div class="fd-name">😕 '+(ar?'الجهاز ده مش لاقيه في قائمة الأجهزة المدعومة':'I couldn\'t find this device in the supported list')+'</div><p class="fd-q" dir="auto">'+_esc(query)+'</p>';
  if(sug.length){
    botFinder.step='pick';botFinder.kind='group';botFinder.items=sug.map(function(d){return FD.filter(function(x){return x.base===d.base;});});
    h+='<div class="fd-sec">'+(ar?'يمكن تقصد:':'Did you mean:')+'</div><div class="fd-pick">'+sug.map(function(d,i){return '<button type="button" class="fd-pick-item" onclick="finderPick(\'group\','+i+')"><b>'+_esc(d.base)+'</b><small dir="ltr">'+_esc(d.chip)+'</small></button>';}).join('')+'</div>';
  }
  h+='<p class="fd-hint">'+(ar?'جرّب تكتب كود الموديل (موجود في الإعدادات ← حول الهاتف، زي SM-A025F أو CPH2565)، أو ابعتلنا على واتساب ونأكدلك قبل ما تطلب.':'Try the model code (Settings → About phone, e.g. SM-A025F or CPH2565), or message us on WhatsApp and we\'ll confirm before you order.')+'</p>';
  h+='<div class="fd-actions"><a class="fd-btn fd-btn-main" href="https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent((ar?'عايز أتأكد إن الجهاز ده مدعوم: ':'Is this device supported: ')+query)+'" target="_blank" rel="noopener">📲 '+(ar?'اسأل على واتساب':'Ask on WhatsApp')+'</a><button type="button" class="fd-btn" onclick="finderNotify()">🔔 '+(ar?'بلغني لما يتضاف':'Notify me when added')+'</button></div></div>';
  return{html:h,qr_ar:FD_QR_AR,qr_en:FD_QR_EN};
}
async function _fdAnswer(text,p,fromFinder){
  var ar=(botLang||currentLang)==='ar';
  var data=await _fdEnsure();
  if(!data)return{text:ar?'معلش مقدرتش أحمّل قائمة الأجهزة دلوقتي 😕\nجرب كمان شوية أو ابعتلنا الموديل على واتساب: '+WA_NUMBER.slice(1):'Couldn\'t load the device list right now 😕\nTry again shortly or send us the model on WhatsApp: '+WA_NUMBER.slice(1),qr_ar:['🔍 جهاز تاني','تواصل معانا'],qr_en:['🔍 Another device','Contact us']};
  if(!p.q.length){
    botFinder={step:'model',brand:p.brand,problem:p.problem};
    return{text:ar?'تمام'+(p.brand?' — '+p.brand:'')+' 👌\nاكتبلي الموديل بالظبط (زي A02s أو Redmi Note 12 أو كود زي SM-A025F):':'Got it'+(p.brand?' — '+p.brand:'')+' 👌\nType the exact model (e.g. A02s, Redmi Note 12, or a code like SM-A025F):',qr_ar:['القائمة الرئيسية'],qr_en:['Main menu']};
  }
  var list=_fdSearch(p);
  if(!list.length&&!fromFinder&&!p.brand)return null;
  _fdLog({query:text,brand:p.brand,problem:p.problem,matched:list.length,device_id:list.length===1?list[0].id:null});
  if(!list.length)return _fdNoResult(p,text,ar);
  return _fdShowDevices(list,p,ar);
}
function _fdReply(promise,q){
  var ar=(botLang||currentLang)==='ar';
  var msg={role:'bot',text:ar?'⏳ بدوّر في قائمة الأجهزة...':'⏳ Searching the device list...',time:new Date()};
  chatMsgs.push(msg);_chatRender();
  Promise.resolve(promise).then(function(r){
    if(!r){r=botMatch(q||'');if(!r){r=_botFallback();_botLogMiss(q);}}
    msg.text=r.text||'';msg.html=r.html||'';msg.qr=r;_chatRender();
  }).catch(function(e){console.error(e);msg.text=ar?'حصلت مشكلة، جرب تاني 😕':'Something went wrong, try again 😕';_chatRender();});
  return msg;
}
const FD_BRAND_CHIPS=['Samsung','Xiaomi','Oppo','Vivo','Realme','Tecno','Infinix','itel','Huawei','Apple','Nokia'];
function _fdStartResult(){
  var ar=(botLang||currentLang)==='ar';
  botFinder={step:'brand'};
  _fdEnsure();
  return{text:ar?'🔍 تمام، هشوفلك جهازك مدعوم عندنا ولا لأ.\n\nاختار الماركة، أو اكتبلي الموديل والمشكلة مرة واحدة.\nمثال: "Samsung A02s FRP" أو "ريدمي نوت 12 مي اكونت"':'🔍 Let\'s check if your phone is supported.\n\nPick the brand, or type the model and the problem in one go.\nExample: "Samsung A02s FRP" or "Redmi Note 12 Mi account"',
    qr_ar:FD_BRAND_CHIPS.concat(['ماركة تانية','القائمة الرئيسية']),qr_en:FD_BRAND_CHIPS.concat(['Other brand','Main menu'])};
}
function finderStart(fromBtn){
  var ar=(botLang||currentLang)==='ar';
  if(fromBtn)chatMsgs.push({role:'user',text:ar?'🔍 جهاز تاني':'🔍 Another device',time:new Date()});
  botOrder=null;
  var r=_fdStartResult();chatMsgs.push({role:'bot',text:r.text,time:new Date(),qr:r});_chatRender();
}
function finderPick(kind,i){
  if(!botFinder||botFinder.step!=='pick'||botFinder.kind!==kind)return;
  var ar=(botLang||currentLang)==='ar',it=botFinder.items[i];if(!it)return;
  var p=botFinder.last||{problem:null},r;
  if(kind==='row'){
    chatMsgs.push({role:'user',text:it.name+(it.codes?' — '+it.codes:''),time:new Date()});
    _fdLog({query:it.name+' '+it.codes,brand:it.brand,problem:p.problem,matched:1,device_id:it.id});
    botFinder={step:'done',last:p};r={html:_fdCardHtml(it,p.problem,ar),qr_ar:FD_QR_AR,qr_en:FD_QR_EN};
  }else{
    chatMsgs.push({role:'user',text:it[0].base,time:new Date()});
    if(it.length===1)_fdLog({query:it[0].name+' '+it[0].codes,brand:it[0].brand,problem:p.problem,matched:1,device_id:it[0].id});
    r=_fdShowDevices(it,p,ar);
  }
  chatMsgs.push({role:'bot',text:'',html:r.html,time:new Date(),qr:r});_chatRender();
}
function finderOrder(k){
  var ar=(botLang||currentLang)==='ar';k=k||_fdTools(_fdLastDev)[0];
  chatMsgs.push({role:'user',text:'🛒 '+_fdT(k).order[ar?0:1],time:new Date()});
  var r=_fdOrderResult(k);chatMsgs.push({role:'bot',text:r.text,time:new Date(),qr:r});_chatRender();
}
function _fdOrderResult(k){
  k=k||_fdTools(_fdLastDev)[0];
  var ar=(botLang||currentLang)==='ar',key=_fdT(k).tool,idx=TOOLS.findIndex(function(t){return t.id===key;});
  botFinder=null;
  if(idx<0)return{text:ar?'الخدمة دي مش متاحة للطلب أونلاين دلوقتي، كلمنا واتساب: 01060121682':'This isn\'t available to order online right now. WhatsApp us: 01060121682',qr_ar:['تواصل معانا','القائمة الرئيسية'],qr_en:['Contact us','Main menu']};
  _botStartOrder();
  return _botPickTool(idx);
}
function finderNotify(){
  var ar=(botLang||currentLang)==='ar';
  var last=botFinder&&botFinder.last,q=botFinder&&botFinder.query;
  chatMsgs.push({role:'user',text:ar?'🔔 بلغني لما يتضاف':'🔔 Notify me when added',time:new Date()});
  botFinder={step:'notify',last:last,query:q};
  chatMsgs.push({role:'bot',text:ar?'اكتبلي رقم الواتساب بتاعك (11 رقم يبدأ بـ 01)، وأول ما الجهاز يتضاف هنبلغك 📲':'Type your WhatsApp number (with country code), and we\'ll let you know once it\'s added 📲',time:new Date(),qr:{qr_ar:['إلغاء','القائمة الرئيسية'],qr_en:['Cancel','Main menu']}});
  _chatRender();
}
function _fdIsStart(norm){return /دور علي اداه|بدور علي اداه|ادور علي جهاز|جهازي مدعوم|جهاز تاني|find a tool for my|check my (phone|device)|another device|is my (phone|device) supported/.test(norm);}
function _fdIsOrder(norm){return /اطلب unlocktool|order unlocktool/.test(norm);}
function _fdHandle(text){
  var ar=(botLang||currentLang)==='ar';
  var norm=_normAr(text.toLowerCase().replace(/[؟?!.,،:؛🔍🛒🔔]/g,'').trim());
  if(_fdIsStart(norm))return _fdStartResult();
  if(_fdIsOrder(norm))return _fdOrderResult();
  if(/القايمه|main menu|الرييسيه/.test(norm)){botFinder=null;return _botWelcomeAfterLang();}
  if(!botFinder)return null;
  if(botFinder.step==='notify'){
    if(/^(الغاء|cancel)$/.test(norm)){var l=botFinder.last;botFinder={step:'none',last:l};return{text:ar?'تمام، اتلغى.':'OK, cancelled.',qr_ar:FD_QR_AR,qr_en:FD_QR_EN};}
    var ph=_fdPhone(text);
    if(!ph)return{text:ar?'الرقم مش صح 😅 اكتبه 11 رقم يبدأ بـ 01':'Invalid number 😅 include your country code',qr_ar:['إلغاء'],qr_en:['Cancel']};
    var lp=botFinder.last||{};
    _fdLog({query:botFinder.query||'-',brand:lp.brand,problem:lp.problem,matched:0,phone:ph});
    botFinder={step:'done',last:lp};
    return{text:ar?'تمام ✅ سجلنا رقمك، وأول ما الجهاز يتضاف هنبلغك على واتساب.':'Done ✅ We saved your number and will message you once the device is added.',qr_ar:FD_QR_AR,qr_en:FD_QR_EN};
  }
  if(botFinder.step==='brand'){
    var b=FD_BRAND_CHIPS.find(function(x){return x.toLowerCase()===norm;});
    if(b){botFinder={step:'model',brand:b};return{text:ar?'اكتبلي موديل الـ '+b+' بتاعك 📱\nمثال: '+(b==='Samsung'?'A02s أو SM-A025F':b==='Xiaomi'?'Redmi Note 12':b==='Apple'?'iPhone 11':'اسم الموديل أو الكود')+'\nولو عايز تحدد المشكلة اكتبها معاه (FRP، فورمات، مي اكونت...)':'Type your '+b+' model 📱\nExample: '+(b==='Samsung'?'A02s or SM-A025F':b==='Xiaomi'?'Redmi Note 12':b==='Apple'?'iPhone 11':'model name or code')+'\nAdd the problem too if you want (FRP, reset, Mi account...)',qr_ar:['القائمة الرئيسية'],qr_en:['Main menu']};}
  }
  if(/ماركه تانيه|other brand/.test(norm)){botFinder={step:'model',brand:null};return{text:ar?'اكتبلي الماركة والموديل 📱 (زي Lenovo K10 أو Nokia G11)':'Type the brand and model 📱 (e.g. Lenovo K10 or Nokia G11)',qr_ar:['القائمة الرئيسية'],qr_en:['Main menu']};}
  if(botFinder.step==='brand'||botFinder.step==='model'||botFinder.step==='none'||botFinder.step==='pick'||botFinder.step==='done'){
    var p=_fdParse(text);
    if(!p.brand&&botFinder.step==='model'&&botFinder.brand)p.brand=botFinder.brand;
    if(!p.problem&&botFinder.problem)p.problem=botFinder.problem;
    if(botFinder.step==='model'||botFinder.step==='brand'||p.modelish||p.brand)return _fdAnswer(text,p,true);
    botFinder=null;
  }
  return null;
}
// ---- MODE CARDS: "تفعيل الأدوات" / "الأجهزة المدعومة" ----
// Device mode swaps the tools section for a device browser: brand tabs (like the tool categories),
// brand tiles under "All", device boxes per brand, and the search box searches the device list.
// Tapping a device opens a full card (sheet) with chipset, connection mode, functions and method.
var _md={mode:'tool',fn:'',tab:'all',shown:30,T:null,logT:null,logged:'',stats:null,statsFor:null};
var MD_JUNK=/^(sc\d|please$|j2$|generic$)/i,MD_MERGE={Fpt:'FPT',Mi:'Xiaomi',Zenfone:'ASUS',Vllaon:'Villaon'},MD_TOP=14,MD_PAGE=30;
var MD_SHORT={icloud:['تخطي آيكلود','iCloud Bypass'],frp:'FRP',mi:'Mi',apple:['باسكود','Passcode'],vendor:['حساب الشركة','Vendor ID'],reset:['فورمات','Reset'],flash:['تفليش','Flash'],efs:'IMEI',bl:'Bootloader',demo:'Demo'};
function _mdBrand(d){return MD_JUNK.test(d.brand)?'':(MD_MERGE[d.brand]||d.brand);}
function _mdStats(){
  if(_md.statsFor===FD)return _md.stats;
  var cnt={},junk=0;
  FD.forEach(function(d){var b=_mdBrand(d);if(!b){junk++;return;}cnt[b]=(cnt[b]||0)+1;});
  var brands=Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a]||a.localeCompare(b);});
  _md.statsFor=FD;_md.stats={cnt:cnt,brands:brands,top:brands.slice(0,MD_TOP),rest:brands.slice(MD_TOP),junk:junk};
  return _md.stats;
}
function _mdIn(d,tab,S){
  if(tab==='all')return true;
  var b=_mdBrand(d);
  if(tab==='_other')return !b||S.rest.indexOf(b)>=0;
  if(tab==='_misc')return !b;
  return b===tab;
}
function _mdTabLabel(t,ar){return t==='all'?(ar?'الكل':'All'):t==='_other'?(ar?'أخرى':'Others'):t==='_misc'?(ar?'غير محددة':'Unlisted'):t;}
function _mdHue(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))%360;return h;}
// brand logos: logos/brands/<file>.svg (simple-icons CC0 + Wikimedia Commons); 'd' = recolor to white in dark theme
var MD_BLOGO={Samsung:'samsung|d',Oppo:'oppo',Huawei:'huawei',Vivo:'vivo',Xiaomi:'xiaomi',ZTE:'zte',Realme:'realme',Tecno:'tecno',Lenovo:'lenovo',Infinix:'infinix|d',itel:'itel',Apple:'apple|d',LG:'lg',Nokia:'nokia',Motorola:'motorola',TCL:'tcl',OnePlus:'oneplus',ASUS:'asus|d',Hisense:'hisense',Wiko:'wiko',Alcatel:'alcatel',Meizu:'meizu',Micromax:'micromax',HTC:'htc',Sharp:'sharp',Honor:'honor|d','T-Mobile':'t-mobile',Philips:'philips'};
var MD_BCOL={Samsung:'#3d6bff',Oppo:'#1E9E5A',Huawei:'#E4002B',Vivo:'#415FFF',Xiaomi:'#FF6900',ZTE:'#00b4ff',Realme:'#FFC915',Tecno:'#0a5cff',Lenovo:'#E2231A',Infinix:'#7DF221',itel:'#E60012',Apple:'#c8c8d0',LG:'#C4004A',Nokia:'#005AFF',Motorola:'#5C92FA',TCL:'#E4002B',OnePlus:'#F5010C',ASUS:'#00a3ff',Hisense:'#00A9A5',Wiko:'#00B2A9',Alcatel:'#1ba1e2',Meizu:'#FF4132',Micromax:'#f26522',HTC:'#69A031',Sharp:'#E60012',Honor:'#8a7dff','T-Mobile':'#E20074',Philips:'#0b5ed7'};
function _mdBCol(b){if(!b)return '#8bc34a';if(MD_BCOL[b])return MD_BCOL[b];var h=_mdHue(b);return 'hsl('+h+' 75% 55%)';}
function _mdMono(b,cls){var lg=b&&MD_BLOGO[b];if(lg){lg=lg.split('|');return '<span class="md-blogo'+(cls?' '+cls:'')+(lg[1]?' dk':'')+'" aria-hidden="true"><img src="logos/brands/'+lg[0]+'.svg" alt="" loading="lazy" decoding="async"></span>';}var h=_mdHue(b||'?');return '<span class="md-mono'+(cls?' '+cls:'')+'" style="--h1:'+h+';--h2:'+((h+40)%360)+'" aria-hidden="true">'+(b?_esc(b.charAt(0).toUpperCase()):'…')+'</span>';}
function _mdCodes(d){return String(d.codes||'').split(/\s*[|,;]\s*/).map(function(x){return x.trim();}).filter(Boolean);}
function _mdFnTags(d,ar,max){
  var g=_fdGroup(d.fn),out=[];
  FD_CATS.forEach(function(c){if(g.groups[c.k]){var s=MD_SHORT[c.k]||c.k;out.push(Array.isArray(s)?s[ar?0:1]:s);}});
  return out.slice(0,max);
}
function _mdPlaceholder(){
  var i=document.getElementById('searchInput');if(!i)return;
  var ar=_sdAr(),t=_md.tab;
  if(_md.mode==='dev'){
    i.placeholder=t==='all'?(ar?'ابحث في كل الأجهزة… مثلاً A02s':'Search all phones… e.g. A02s')
      :(t==='_other'||t==='_misc')?(ar?'ابحث في الماركات التانية…':'Search other brands…')
      :(ar?'ابحث في أجهزة '+t+'…':'Search '+t+' phones…');
    i.setAttribute('aria-label',ar?'ابحث عن موديل جهازك':'Search your phone model');
  }else{
    i.placeholder=ar?'ابحث عن أداة… مثلاً UnlockTool':'Search a tool… e.g. UnlockTool';
    i.setAttribute('aria-label',ar?'ابحث عن أداة':'Search a tool');
  }
}
function mdApplyLang(){
  var ar=_sdAr(),c=document.getElementById('mdCards');if(!c)return;
  c.setAttribute('aria-label',ar?'بتدوّر على إيه؟':'What are you looking for?');
  var t=document.getElementById('mdTool'),v=document.getElementById('mdDev');
  t.querySelector('b').textContent=ar?'تفعيل الأدوات':'Tool activation';
  v.querySelector('b').textContent=ar?'الأجهزة المدعومة':'Supported devices';
  var fwb=document.querySelector('#mdFw b'),rmb=document.querySelector('#mdRm b');
  if(fwb)fwb.textContent=ar?'فلاشة سامسونج':'Samsung firmware';
  if(rmb)rmb.textContent=ar?'خدمة عن بُعد':'Remote service';
  if(document.getElementById('fwSheet')&&document.getElementById('fwSheet').classList.contains('on'))fwOpen();
  if(document.getElementById('rmSheet')&&document.getElementById('rmSheet').classList.contains('on'))rmRender();
  v.querySelector('small').textContent=ar?'اكتب الموديل واعرف الأداة المناسبة':'Type your model, find the right tool';
  var dt=document.getElementById('devTitle');if(dt)dt.innerHTML='&#9655; '+(ar?'اختار ماركة جهازك':'Pick your phone brand');
  _mdPlaceholder();
  if(_md.mode==='dev')mdRender(true);
  if(_dvCur&&document.getElementById('devSheet').classList.contains('on'))_dvFill(_dvCur);
}
function mdMode(m){
  m=m==='dev'?'dev':'tool';
  if(_md.mode===m)return;
  _md.mode=m;
  document.querySelectorAll('#mdCards .md-card').forEach(function(b){var on=b.dataset.m===m;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  var ts=document.getElementById('toolSec'),ds=document.getElementById('devSec'),panel=document.getElementById('sdPanel');
  if(ts)ts.hidden=m==='dev';
  if(ds)ds.hidden=m!=='dev';
  if(panel)panel.innerHTML='';
  _sdSel=null;
  _mdPlaceholder();
  mdInput(true,true);
}
function mdInput(now,noLog){
  if(_md.mode!=='dev'){filterTools();sdInput(now,noLog);return;}
  var i=document.getElementById('searchInput'),w=document.getElementById('searchWrap');
  if(w)w.classList.toggle('has',!!i.value);
  clearTimeout(_md.T);clearTimeout(_md.logT);_md.shown=MD_PAGE;
  if(now)mdRender(noLog);else _md.T=setTimeout(function(){mdRender(noLog);},140);
}
function mdTab(t,scroll){
  _md.tab=t||'all';_md.shown=MD_PAGE;
  _mdPlaceholder();mdRender(true);
  var a=document.querySelector('#devTabs .cat-tab.active');
  if(a&&a.scrollIntoView)a.scrollIntoView({block:'nearest',inline:'center',behavior:_sdCalm()?'auto':'smooth'});
  if(scroll)_mdScrollTo(document.getElementById('devSec'));
}
function mdMore(){_md.shown+=MD_PAGE;mdRender(true);}
function _mdScrollTo(el){
  if(!el)return;
  var h=document.querySelector('.header'),sb=document.querySelector('.stick-bar');
  var y=el.getBoundingClientRect().top+window.scrollY-((h?h.offsetHeight:0)+(sb?sb.offsetHeight:0)+10);
  window.scrollTo({top:Math.max(0,y),behavior:_sdCalm()?'auto':'smooth'});
}
function _mdBox(d,ar,strip){
  var b=_mdBrand(d),code=_mdCodes(d)[0]||d.chip||'',nm=d.name;
  // inside one brand the brand word is repeated on every box: drop it so the model shows in full
  if(strip&&b&&nm.toLowerCase().indexOf(b.toLowerCase()+' ')===0)nm=nm.slice(b.length+1);
  return '<button type="button" class="md-d" onclick="openDevice('+d.id+')" title="'+_esc(d.name)+'"><span class="md-d-top">'+_mdMono(b,'sm')+'<b dir="ltr">'+_esc(nm)+'</b></span>'
    +'<small dir="ltr">'+_esc([code,_fdToolNames(d)].filter(Boolean).join(' · '))+'</small>'
    +'<span class="md-fn">'+_mdFnTags(d,ar,3).map(function(x){return '<i>✓ '+_esc(x)+'</i>';}).join('')+'</span></button>';
}
var MD_FNS=['frp','mi','icloud','reset','flash','efs','vendor','bl'];
function _mdHasFn(d){return !_md.fn||!!_fdGroup(d.fn).groups[_md.fn];}
function _mdFnLabel(k,ar){var s=MD_SHORT[k]||k;return Array.isArray(s)?s[ar?0:1]:s;}
function mdFn(k){_md.fn=_md.fn===k?'':k;_md.shown=MD_PAGE;mdRender(true);}
function _mdFnRow(ar){
  return '<div class="md-fnrow" role="group" aria-label="'+(ar?'فلتر بالمشكلة':'Filter by problem')+'"><span class="md-fnl">'+(ar?'المشكلة:':'Problem:')+'</span>'
    +['',].concat(MD_FNS).map(function(k){return '<button type="button" class="md-fnc'+(_md.fn===k?' on':'')+'" aria-pressed="'+(_md.fn===k)+'" onclick="mdFn(\''+k+'\')">'+(k?_esc(_mdFnLabel(k,ar)):(ar?'الكل':'All'))+'</button>';}).join('')+'</div>';
}
function _dvLink(d){return location.origin+location.pathname+'?device='+d.id;}
function dvShare(){
  var d=_dvCur;if(!d)return;var ar=_sdAr(),url=_dvLink(d);
  var txt=(ar?'✅ '+d.name+' مدعوم على العالمي Store — شوف الوظايف واطلب من هنا:':'✅ '+d.name+' is supported on Alalmie Store — see functions and order here:');
  if(navigator.share){navigator.share({title:d.name,text:txt,url:url}).catch(function(){});return;}
  var done=function(){var b=document.getElementById('dvShareBtn'),s=b&&b.querySelector('small');if(s){var o=s.textContent;s.textContent=ar?'اتنسخ ✓':'Copied ✓';setTimeout(function(){s.textContent=o;},1800);}};
  if(navigator.clipboard)navigator.clipboard.writeText(txt+' '+url).then(done,function(){prompt('',url);});else prompt('',url);
}
function _mdFind(q,S){
  var p=_fdParse(q),L;
  if(p.q.length)L=_fdSearch(p);
  else if(p.brand)L=FD.filter(function(d){return d.brand===p.brand||d.set.has(p.brand.toLowerCase());});
  else if(p.problem)L=FD.slice();
  else L=[];
  if(p.q.length||!L.length){
    // search while typing, from the first letter/digit: exact matches first, then devices whose name or
    // model code has a word starting with what was typed, then devices whose processor starts with it
    var toks=p.q.length?p.q:[q.toLowerCase()],seen={},byChip=[];
    toks=toks.map(function(t){return t.replace(/[\s\-_]+/g,'');}).filter(function(t){return t.length>=1;});
    L.forEach(function(d){seen[d.id]=1;});
    var pre=function(words,hay,t){if(/^\d{4,}$/.test(t))return hay.indexOf(t)>=0;return hay.indexOf(t)===0||words.some(function(w){return w.indexOf(t)===0;});};
    if(toks.length)L=L.concat(FD.filter(function(d){
      if(seen[d.id])return false;
      if(p.brand&&d.brand!==p.brand&&!d.set.has(p.brand.toLowerCase()))return false;
      var src=(d.name+' '+d.codes).toLowerCase(),hay=src.replace(/[\s\-_]+/g,'');
      var words=src.split(/[\s,\/|()]+/).map(function(w){return w.replace(/[\-_]+/g,'');}).concat(src.split(/[\s,\/|()\-_]+/));
      if(toks.every(function(t){return pre(words,hay,t);}))return true;
      var cw=d.cht?Array.from(d.cht):[];
      if(cw.length&&toks.every(function(t){return pre(words.concat(cw),hay,t);}))byChip.push(d);
      return false;
    })).concat(byChip);
  }
  if(p.problem&&FD_CATS.some(function(c){return c.k===p.problem;})){
    var L2=L.filter(function(d){return !!_fdGroup(d.fn).groups[p.problem];});if(L2.length)L=L2;
  }
  return{p:p,list:L.filter(function(d){return _mdIn(d,_md.tab,S)&&_mdHasFn(d);})};
}
function mdRender(noLog){
  var ar=_sdAr(),tabs=document.getElementById('devTabs'),cnt=document.getElementById('devCount'),G=document.getElementById('devGrid');
  if(!G||_md.mode!=='dev')return;
  if(!FD){
    tabs.innerHTML='';cnt.textContent='';G.className='';
    G.innerHTML='<div class="md-state">⏳ '+(ar?'بحمّل قائمة الأجهزة...':'Loading the device list...')+'</div>';
    _fdEnsure().then(function(F){
      if(_md.mode!=='dev')return;
      if(F){mdRender(noLog);return;}
      G.innerHTML='<div class="md-state">'+(ar?'مقدرتش أحمّل قائمة الأجهزة دلوقتي.':'Couldn\'t load the device list right now.')+' <button type="button" class="md-retry" onclick="mdRender()">'+(ar?'حاول تاني':'Retry')+'</button></div>';
    });
    return;
  }
  var S=_mdStats(),q=document.getElementById('searchInput').value.trim(),t=_md.tab,num=function(n){return n.toLocaleString('en-US');};
  var row=['all'].concat(S.top,['_other']);if(row.indexOf(t)<0)row.push(t);
  tabs.innerHTML=row.map(function(x){
    var n=x==='all'?FD.length:x==='_other'?S.rest.reduce(function(s,b){return s+S.cnt[b];},S.junk):x==='_misc'?S.junk:(S.cnt[x]||0);
    return '<button type="button" role="tab" class="cat-tab'+(x===t?' active':'')+'" aria-selected="'+(x===t)+'" data-t="'+_esc(x)+'" onclick="mdTab(this.dataset.t)">'+_esc(_mdTabLabel(x,ar))+'<small>'+num(n)+'</small></button>';
  }).join('');
  var fx=document.getElementById('devFilt');
  if(!fx){fx=document.createElement('div');fx.id='devFilt';tabs.parentNode.insertBefore(fx,cnt);}
  fx.innerHTML=_mdFnRow(ar);
  if(!q&&!_md.fn&&(t==='all'||t==='_other')){
    var bs=t==='all'?S.top:S.rest;
    cnt.textContent=t==='all'?(ar?num(FD.length)+' جهاز مدعوم من '+S.brands.length+' ماركة':num(FD.length)+' supported phones from '+S.brands.length+' brands'):(ar?S.rest.length+' ماركة تانية':S.rest.length+' more brands');
    var tile=function(key,b,label,sub){return '<button type="button" class="md-brand" style="--tc:'+_mdBCol(b)+'" data-t="'+_esc(key)+'" onclick="mdTab(this.dataset.t,1)">'+_mdMono(b)+'<b>'+_esc(label)+'</b><small>'+sub+'</small></button>';};
    G.className='md-bgrid';
    G.innerHTML=bs.map(function(b){return tile(b,b,b,num(S.cnt[b])+(ar?' جهاز':' phones'));}).join('')
      +(t==='all'?tile('_other','',ar?'ماركات تانية':'Other brands',S.rest.length+(ar?' ماركة':' brands'))
        :(S.junk?tile('_misc','',ar?'غير محددة':'Unlisted',num(S.junk)+(ar?' جهاز':' phones')):''));
    return;
  }
  var L,p=null;
  if(q){var f=_mdFind(q,S);L=f.list;p=f.p;}
  else L=FD.filter(function(d){return _mdIn(d,t,S)&&_mdHasFn(d);}).sort(function(a,b){return a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'});});
  var scope=[t==='all'?'':_mdTabLabel(t,ar),_md.fn?_mdFnLabel(_md.fn,ar):''].filter(Boolean).join(' · ');
  if(q&&!L.length){
    cnt.textContent='';G.className='';
    G.innerHTML=_sdHtml({q:q,p:p},[],ar)+(t!=='all'?'<button type="button" class="md-more" data-t="all" onclick="mdTab(this.dataset.t)">'+(ar?'🔍 دوّر في كل الماركات':'🔍 Search all brands')+'</button>':'');
  }else{
    cnt.textContent=q?(ar?num(L.length)+' نتيجة'+(scope?' في '+scope:''):num(L.length)+' result'+(L.length===1?'':'s')+(scope?' in '+scope:''))
                    :(ar?num(L.length)+' جهاز'+(scope?' — '+scope:''):num(L.length)+' phones'+(scope?' — '+scope:''));
    G.className='md-dgrid';
    var strip=t!=='all'&&t!=='_other'&&t!=='_misc';
    G.innerHTML=L.slice(0,_md.shown).map(function(d){return _mdBox(d,ar,strip);}).join('')
      +(L.length>_md.shown?'<button type="button" class="md-more" onclick="mdMore()">'+(ar?'عرض المزيد ('+num(L.length-_md.shown)+')':'Show more ('+num(L.length-_md.shown)+')')+'</button>':'');
  }
  if(q&&!noLog){
    var n=L.length,one=n===1?L[0].id:null;
    _md.logT=setTimeout(function(){
      var q2=document.getElementById('searchInput').value.trim();
      if(_md.mode!=='dev'||q2!==q||_md.logged===q.toLowerCase())return;
      _md.logged=q.toLowerCase();
      _fdLog({query:q,brand:p.brand,problem:p.problem,matched:n,device_id:one});
    },1500);
  }
}
// ---- full device card (sheet) ----
var _dvCur=null;
function _dvConn(fam,ar){return {MediaTek:'BROM / Preloader',Qualcomm:'EDL 9008',Unisoc:'SPD Boot',Kirin:ar?'بالملفات (File)':'File-based',Exynos:'Download (Odin) / ADB',Apple:'Ramdisk'}[fam]||'';}
var DV_LB={icloud:['تخطي آيكلود','iCloud bypass'],frp:['شيل حساب جوجل','Remove FRP'],mi:['حساب Mi','Mi account'],apple:['باسكود وحساب الآيفون','Passcode & account'],vendor:['حسابات الشركة','Vendor accounts'],reset:['فورمات','Factory reset'],flash:['تفليش وإصلاح السوفت','Flash & repair'],efs:['IMEI والشبكة','IMEI & network'],bl:['بوتلودر وروت','Bootloader & root'],demo:['ديمو والتحديثات','Demo & OTA']};
var DV_IC={icloud:'☁️',frp:'🔓',mi:'🆔',apple:'🍏',vendor:'👤',reset:'🔄',flash:'⚡',efs:'📶',bl:'🔧',demo:'📺'};
function _dvFill(d){
  var ar=_sdAr(),g=_fdGroup(d.fn),b=_mdBrand(d),codes=_mdCodes(d),conn=_fdHas(d,'unlocktool')?_dvConn(d.fam,ar):'';
  var n=d.fn.filter(function(f){return !FD_MODE_RE.test(f);}).length;
  var wa='https://wa.me/201060121682?text='+encodeURIComponent((ar?'السلام عليكم، عايز أستفسر عن جهاز: ':'Hi, I have a question about this phone: ')+d.name+(codes.length?' ('+codes[0]+')':''));
  // header: brand colour, logo, name, "supported" badge
  var h='<div class="dv3-hero" style="--tc:'+_mdBCol(b)+'"><div class="dv3-logo">'+_mdMono(b,'lg')+'</div><div class="dv3-ht">'
    +'<h3 id="dvName" dir="ltr">'+_esc(d.name)+'</h3>'+(b?'<small>'+_esc(b)+'</small>':'')+'<div class="dv3-badges">'+_fdOkHtml(d,ar,'sd-ok')+'</div></div></div>';
  // specs: every value has its label (and a short hint for the connection mode)
  var row=function(ic,label,val,hint,extra){return val?'<div class="dv3-row"><span class="dv3-ic">'+ic+'</span><div class="dv3-l"><b>'+label+'</b>'+(hint?'<small>'+hint+'</small>':'')+'</div><div class="dv3-v" dir="ltr">'+val+(extra||'')+'</div></div>':'';};
  var chip=_esc(d.chip||'')+(d.fam&&d.fam!=='Other'&&String(d.chip||'').toLowerCase().indexOf(d.fam.toLowerCase())<0?'<small>'+_esc(d.fam)+'</small>':'');
  h+='<div class="dv3-card"><div class="dv3-sec">📋 '+(ar?'بيانات الجهاز':'Phone details')+'</div>'
    +row('🔢',ar?'كود الموديل':'Model code',codes.length?codes.slice(0,3).map(_esc).join('<br>'):'',ar?'المكتوب في الإعدادات أو على العلبة':'As shown in Settings or on the box',codes.length?'<button type="button" class="dv3-copy" onclick="dvCopy(this)" data-c="'+_esc(codes[0])+'">'+(ar?'نسخ':'Copy')+'</button>':'')
    +row('🧠',ar?'المعالج':'Chipset',chip,'','')
    +row('🔌',ar?'طريقة التوصيل بالكمبيوتر':'Connection to PC',_esc(conn),ar?'الوضع اللي الأداة بتشتغل عليه':'The mode the tool works in','')
    +row('🛠',ar?'الوظايف المتاحة':'Available functions',(n===1?(ar?'وظيفة واحدة':'1 function'):n+(ar?(n>10?' وظيفة':' وظايف'):' functions')),'','')
    +'</div>';
  // functions as tiles: plain Arabic name + the tool's own function names
  h+='<div class="dv3-sec dv3-sec2">✅ '+(ar?'تقدر تعمل إيه على الجهاز ده':'What you can do on this phone')+'</div><div class="dv3-tiles">';
  var full=_fdTools(d).length>1?' style="display:block"':'';
  FD_CATS.forEach(function(c){var L=g.groups[c.k];if(!L)return;
    h+='<div class="dv3-tile"><span class="dv3-tic">'+(DV_IC[c.k]||'✓')+'</span><div><b>'+_esc(DV_LB[c.k]?DV_LB[c.k][ar?0:1]:(ar?c.ar:c.en))+'</b><small dir="ltr"'+full+'>'+_fdFnHtml(d,L)+'</small></div></div>';});
  if(g.other.length)h+='<div class="dv3-tile"><span class="dv3-tic">➕</span><div><b>'+(ar?'وظايف تانية':'Other')+'</b><small dir="ltr"'+full+'>'+_fdFnHtml(d,g.other)+'</small></div></div>';
  h+='</div>'+swCardActs(d);
  var m=_fdMethod(d,g,ar);
  if(m.length||g.modes.length)h+='<details class="dv3-tech"><summary><span>🔧 '+(ar?'التفاصيل الفنية للفني':'Technical details')+'</span><i>⌄</i></summary><div class="fd-method">'+m.map(function(x){return '<p>'+_esc(x)+'</p>';}).join('')+(g.modes.length?'<div class="fd-tags" dir="ltr">'+g.modes.map(function(x){return '<span>'+_esc(x)+'</span>';}).join('')+'</div>':'')+'</div></details>';
  h+=_fdNoteHtml(d,ar);
  document.getElementById('dvBody').innerHTML=h;
  var many=_fdTools(d).length>2; // three tools or more: two order buttons per row
  document.getElementById('dvActs').style.flexWrap=many?'wrap':'';
  document.getElementById('dvActs').innerHTML=_fdTools(d).map(function(k){var tt=TOOLS.find(function(x){return x.id===_fdT(k).tool;}),mp=tt&&_botMinPlan(tt);
      return '<button type="button" class="sd-btn main dv3-order"'+(many?' style="flex:1 1 40%"':'')+' onclick="dvOrder(\''+k+'\')"><span>🛒 '+_fdT(k).order[ar?0:1]+'</span>'+(mp?'<small>'+(ar?'يبدأ من ':'from ')+fmtEgp(mp.price)+(ar?' ج.م':' EGP')+'</small>':'')+'</button>';}).join('')
    +'<a class="dv3-mini wa" href="'+wa+'" target="_blank" rel="noopener"><span>💬</span><small>'+(ar?'واتساب':'WhatsApp')+'</small></a>'
    +'<button type="button" class="dv3-mini" id="dvShareBtn" onclick="dvShare()"><span>🔗</span><small>'+(ar?'مشاركة':'Share')+'</small></button>';
  var x=document.querySelector('#devSheet .dv-x');if(x)x.setAttribute('aria-label',ar?'إغلاق':'Close');
}
function dvCopy(el){var c=el.dataset.c,ar=_sdAr(),t=el.textContent;if(!navigator.clipboard)return;
  navigator.clipboard.writeText(c).then(function(){el.classList.add('ok');el.textContent=ar?'✓ اتنسخ':'✓ Copied';setTimeout(function(){el.classList.remove('ok');el.textContent=t;},1400);},function(){});}
function openDevice(id){
  if(!FD)return;
  var d=FD.find(function(x){return x.ids.indexOf(id)>=0;});if(!d)return;
  _dvCur=d;_sdSel=d;_dvFill(d);
  var ov=document.getElementById('devSheet');
  ov.classList.add('on');document.body.style.overflow='hidden';
  document.getElementById('dvBody').scrollTop=0;
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  var q=document.getElementById('searchInput').value.trim();
  if(q)_fdLog({query:q,brand:d.brand,problem:_fdParse(q).problem,matched:1,device_id:d.id});
}
function closeDevice(){
  var ov=document.getElementById('devSheet');if(!ov||!ov.classList.contains('on'))return;
  ov.classList.remove('on');document.body.style.overflow='';
}
function dvOrder(k){
  closeDevice();
  // let the Back-button history settle before the order popup adds its own entry
  var wait=(typeof _navBusy!=='undefined'&&_navBusy)||Promise.resolve();
  wait.then(function(){sdOrder(k);});
}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&document.getElementById('devSheet')?.classList.contains('on'))closeDevice();});

// ---- SMART SEARCH: the main search box also checks phone models against finder_devices ----
// Tool names keep filtering the grid; a model / brand+problem query shows a device panel under the box.
var _sdReady=false,_sdT=null,_sdLogT=null,_sdLogged='',_sdSel=null;
function _sdAr(){return currentLang!=='en';}
function _sdCalm(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
function sdApplyLang(){
  var ar=_sdAr(),i=document.getElementById('searchInput');if(!i)return;
  var x=document.querySelector('.sd-search-x');if(x)x.setAttribute('aria-label',ar?'مسح':'Clear');
  mdApplyLang();
  if(_md.mode!=='dev'&&i.value.trim())sdInput(true,true);
}
function sdInput(now,noLog){
  var i=document.getElementById('searchInput'),w=document.getElementById('searchWrap');
  if(w)w.classList.toggle('has',!!i.value);
  _sdSel=null;clearTimeout(_sdT);clearTimeout(_sdLogT);
  if(now)_sdRender(noLog);else _sdT=setTimeout(function(){_sdRender(noLog);},140);
}
function _sdQuery(){
  var q=document.getElementById('searchInput').value.trim();
  if(q.length<2)return null;
  var p=_fdParse(q);
  var show=p.modelish||(p.brand&&p.problem)||(p.brand&&p.q.length&&!getFiltered().length);
  return show?{q:q,p:p}:null;
}
function _sdRender(noLog){
  var el=document.getElementById('sdPanel');if(!el)return;
  var Q=_sdQuery(),ar=_sdAr();
  if(!Q){el.innerHTML='';return;}
  document.getElementById('noResults').style.display='none';
  if(!FD){
    el.innerHTML='<div class="sd-panel sd-loading">⏳ '+(ar?'بدوّر في قائمة الأجهزة...':'Searching the device list...')+'</div>';
    _fdEnsure().then(function(F){
      if(!F){el.innerHTML='<div class="sd-panel">'+(ar?'مقدرتش أحمّل قائمة الأجهزة دلوقتي، جرّب تاني بعد شوية.':'Couldn\'t load the device list right now, try again shortly.')+'</div>';return;}
      var Q2=_sdQuery();if(Q2&&Q2.q===Q.q)_sdRender(noLog);
    });
    return;
  }
  var list=_fdSearch(Q.p);
  el.innerHTML=_sdHtml(Q,list,ar);
  if(!noLog){
    _sdLogT=setTimeout(function(){
      var Q3=_sdQuery();if(!Q3||Q3.q!==Q.q||_sdLogged===Q.q.toLowerCase())return;
      _sdLogged=Q.q.toLowerCase();
      _fdLog({query:Q.q,brand:Q.p.brand,problem:Q.p.problem,matched:list.length,device_id:list.length===1?list[0].id:null});
    },1500);
  }
}
function _sdHead(t){return '<div class="sd-top"><span aria-hidden="true">📱</span> <b>'+t+'</b></div>';}
function _sdFnChips(d,problem,ar){
  var g=_fdGroup(d.fn);
  return FD_CATS.filter(function(c){return g.groups[c.k];}).map(function(c){
    var lab=ar?c.ar:c.en;lab=lab.replace(/ \(.*\)$/,'');
    if(c.k==='frp')lab='FRP';else if(c.k==='reset')lab=ar?'فورمات':'Factory reset';
    return '<span'+(c.k===problem?' class="hl"':'')+'>✓ '+_esc(lab)+'</span>';
  }).join('');
}
function _sdCard(d,p,ar,back){
  var g=_fdGroup(d.fn),h='<div class="sd-panel">';
  if(back)h+='<button type="button" class="sd-back" onclick="sdBack()">'+(ar?'→ رجوع للنتايج':'← Back to results')+'</button>';
  h+=_fdOkHtml(d,ar,'sd-ok');
  h+='<div class="sd-name">'+_esc(d.name)+'</div><div class="sd-sub">'+_esc([d.codes,d.chip].filter(Boolean).join(' · '))+'</div>';
  if(p.problem){
    var cat=FD_CATS.find(function(c){return c.k===p.problem;}),has=!!g.groups[p.problem],lab=cat?(ar?cat.ar:cat.en):p.problem;
    h+='<div class="sd-ans '+(has?'yes':'no')+'">'+(has?'✅ ':'❌ ')+_esc(lab)+(has?(ar?': متاح':': available'):(ar?': مش ضمن الوظائف المتاحة للجهاز ده':': not available for this device'))+'</div>';
  }
  h+='<div class="sd-fns">'+_sdFnChips(d,p.problem,ar)+'</div>';
  h+='<div class="sd-det" id="sdDet" hidden>'+_sdDetHtml(d,g,ar)+'</div>';
  h+='<div class="sd-acts">'+_fdTools(d).map(function(k){return '<button type="button" class="sd-btn main" onclick="sdOrder(\''+k+'\')">🛒 '+_fdT(k).order[ar?0:1]+'</button>';}).join('')+'<button type="button" class="sd-btn" id="sdDetBtn" aria-expanded="false" aria-controls="sdDet" onclick="sdDetails()">🔌 '+(ar?'الطريقة والتفاصيل':'Method & details')+'</button></div>';
  return h+'</div>';
}
function _sdHtml(Q,list,ar){
  var p=Q.p;
  if(!list.length){
    var wa='https://wa.me/201060121682?text='+encodeURIComponent((ar?'السلام عليكم، عايز أعرف الجهاز ده مدعوم على أنهي أداة: ':'Hi, which tool supports this phone: ')+Q.q);
    return '<div class="sd-panel sd-none">'+_sdHead(ar?'بحث في قائمة الأجهزة':'Device list search')+'<div class="sd-name">😕 '+(ar?'"'+_esc(Q.q)+'" مش موجود في قائمة الأجهزة المدعومة':'"'+_esc(Q.q)+'" isn\'t in the supported list')+'</div><div class="sd-hint">'+(ar?'جرّب تكتب كود الموديل (من الإعدادات ← حول الهاتف)، أو ابعتلنا ونأكدلك قبل ما تطلب.':'Try the model code (Settings → About phone), or message us and we\'ll confirm before you order.')+'</div><div class="sd-acts"><a class="sd-btn sd-wa" href="'+wa+'" target="_blank" rel="noopener">💬 '+(ar?'اسألنا على واتساب':'Ask us on WhatsApp')+'</a><button type="button" class="sd-btn" id="sdNotifyBtn" onclick="sdNotify()">🔔 '+(ar?'بلّغني لما يتدعم':'Notify me')+'</button></div><form class="sd-notify" id="sdNotify" hidden onsubmit="return sdNotifySubmit(event)"><label for="sdPhone">'+(ar?'رقم الواتساب بتاعك، وأول ما الجهاز يتضاف هنبلغك:':'Your WhatsApp number — we\'ll message you once it\'s added:')+'</label><div class="sd-notify-row"><input id="sdPhone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="01xxxxxxxxx" maxlength="20"><button type="submit" class="sd-btn main">'+(ar?'سجّل':'Save')+'</button></div><div class="sd-notify-msg" id="sdNotifyMsg" role="status"></div></form></div>';
  }
  var bases=[],by={};list.forEach(function(d){if(!by[d.base]){by[d.base]=[];bases.push(d.base);}by[d.base].push(d);});
  if(list.length===1)return _sdCard(list[0],p,ar,false);
  var one=bases.length===1,rows=one?by[bases[0]]:bases.map(function(b){return by[b][0];});
  var title=one?(ar?'لقيت '+rows.length+' إصدارات من '+_esc(bases[0])+' — كلهم مدعومين، اختار اللي معاك':'Found '+rows.length+' versions of '+_esc(bases[0])+' — all supported, pick yours')
               :(ar?'لقيت '+bases.length+' أجهزة — تقصد أنهي؟':'Found '+bases.length+' phones — which one?');
  var h='<div class="sd-panel">'+_sdHead(title)+'<div class="sd-list">';
  rows.slice(0,5).forEach(function(d){
    var n=one?d.name:d.base,sub=one||by[d.base].length===1?[d.codes,d.chip,_fdToolNames(d)].filter(Boolean).join(' · '):(ar?by[d.base].length+' إصدارات':by[d.base].length+' versions');
    h+='<button type="button" class="sd-row" onclick="sdPick('+(one||by[d.base].length===1?'\'d\','+d.id:'\'b\','+bases.indexOf(d.base))+')"><i aria-hidden="true">✓</i><span class="t"><b>'+_esc(n)+'</b><small>'+_esc(sub)+'</small></span><span class="sd-chev" aria-hidden="true">‹</span></button>';
  });
  h+='</div>';
  if(rows.length>5)h+='<div class="sd-more">'+(ar?'+ '+(rows.length-5)+' كمان — اكتب الكود عشان تحدد':'+ '+(rows.length-5)+' more — type the model code to narrow it')+'</div>';
  return h+'</div>';
}
function sdPick(kind,v){
  var Q=_sdQuery(),el=document.getElementById('sdPanel'),ar=_sdAr();if(!Q||!FD)return;
  var list=_fdSearch(Q.p);
  if(kind==='d'){var d=FD.find(function(x){return x.id===v;});if(!d)return;_sdSel=d;el.innerHTML=_sdCard(d,Q.p,ar,true);_fdLog({query:d.name+' '+d.codes,brand:d.brand,problem:Q.p.problem,matched:1,device_id:d.id});}
  else{
    var bases=[];list.forEach(function(d){if(bases.indexOf(d.base)<0)bases.push(d.base);});
    var b=bases[v];if(!b)return;
    var rows=list.filter(function(d){return d.base===b;});
    el.innerHTML=_sdHtml({q:Q.q,p:Q.p},rows,ar).replace('<div class="sd-panel">','<div class="sd-panel"><button type="button" class="sd-back" onclick="sdBack()">'+(ar?'→ رجوع للنتايج':'← Back to results')+'</button>');
  }
  var top=el.getBoundingClientRect().top;if(top<70||top>innerHeight-160)el.scrollIntoView({behavior:'smooth',block:'start'});
}
function sdBack(){_sdSel=null;_sdRender(true);}
function sdOrder(k){
  var key=_fdT(k||_fdTools(_sdSel||_dvCur)[0]).tool;
  var t=TOOLS.find(function(x){return x.id===key;});
  if(!t){window.open('https://wa.me/201060121682','_blank','noopener');return;}
  selectTool(key);
}
function _sdDetHtml(d,g,ar){
  var h='<div class="fd-sec">🛠 '+(ar?'كل الوظائف المتاحة للجهاز':'All functions for this device')+'</div><ul class="fd-ops">';
  FD_CATS.forEach(function(c){if(g.groups[c.k])h+='<li><span>'+_esc(ar?c.ar:c.en)+'</span><small dir="ltr">'+_fdFnHtml(d,g.groups[c.k])+'</small></li>';});
  if(g.other.length)h+='<li><span>'+(ar?'وظائف تانية':'Other')+'</span><small dir="ltr">'+_fdFnHtml(d,g.other)+'</small></li>';
  h+='</ul>';
  var m=_fdMethod(d,g,ar);
  if(m.length||g.modes.length){
    h+='<div class="fd-sec">🔌 '+(ar?'الطريقة':'Method')+'</div><div class="fd-method">'+m.map(function(x){return '<p>'+_esc(x)+'</p>';}).join('');
    if(g.modes.length)h+='<div class="fd-tags" dir="ltr">'+g.modes.map(function(x){return '<span>'+_esc(x)+'</span>';}).join('')+'</div>';
    h+='</div>';
  }
  h+=_fdNoteHtml(d,ar);
  return h;
}
function sdDetails(){
  var det=document.getElementById('sdDet'),btn=document.getElementById('sdDetBtn'),ar=_sdAr();if(!det||!btn)return;
  var open=det.hidden;det.hidden=!open;btn.setAttribute('aria-expanded',String(open));
  btn.textContent=open?(ar?'▲ إخفاء التفاصيل':'▲ Hide details'):('🔌 '+(ar?'الطريقة والتفاصيل':'Method & details'));
  if(open){
    det.classList.remove('sd-open');void det.offsetWidth;det.classList.add('sd-open');
    setTimeout(function(){var r=det.getBoundingClientRect();if(r.top<90||r.top>innerHeight-140)window.scrollBy({top:r.top-110,behavior:'smooth'});},60);
  }
}
function _sdQAny(){var q=document.getElementById('searchInput').value.trim();return q.length>=2?{q:q,p:_fdParse(q)}:null;}
function sdNotify(){
  var f=document.getElementById('sdNotify'),b=document.getElementById('sdNotifyBtn');if(!f)return;
  f.hidden=false;if(b)b.hidden=true;
  setTimeout(function(){var i=document.getElementById('sdPhone');if(i)i.focus();},50);
}
function sdNotifySubmit(e){
  if(e)e.preventDefault();
  var Q=_sdQuery()||_sdQAny(),ar=_sdAr(),i=document.getElementById('sdPhone'),msg=document.getElementById('sdNotifyMsg');if(!Q||!i)return false;
  var ph=_fdPhone(i.value);
  if(!ph){msg.className='sd-notify-msg bad';msg.textContent=ar?'الرقم مش صح — اكتبه 11 رقم يبدأ بـ 01':'Invalid number — include your country code';i.focus();return false;}
  _fdLog({query:Q.q,brand:Q.p.brand,problem:Q.p.problem,matched:0,phone:ph});
  document.getElementById('sdNotify').outerHTML='<div class="sd-notify-done" role="status">✅ '+(ar?'تمام، سجلنا رقمك. أول ما الجهاز يتضاف هنبلغك على واتساب.':'Done — we saved your number and will message you once it\'s added.')+'</div>';
  return false;
}
(function _sdInit(){
  var i=document.getElementById('searchInput'),w=document.getElementById('searchWrap');if(!i||!w)return;
  i.addEventListener('focus',function(){_fdEnsure();});
  _sdReady=true;
  sdApplyLang();
  // one soft glow on the box after load (once per visit)
  var seen=false;try{seen=!!sessionStorage.getItem('alalmie_sd_glow');}catch(e){}
  if(!seen&&!_sdCalm()){
    var t=setInterval(function(){
      clearInterval(t);try{sessionStorage.setItem('alalmie_sd_glow','1');}catch(e){}
      setTimeout(function(){w.classList.add('glow');setTimeout(function(){w.classList.remove('glow');},3000);},400);
    },200);
  }
})();
function openHelp(){
  document.getElementById('helpTitle').textContent='Alalmie Bot';
  _updateBotUI();
  if(!chatMsgs.length){var w=botLang?_botWelcomeAfterLang():_botLangPicker();chatMsgs.push({role:'bot',text:w.text,time:new Date(),qr:w});_chatRender();}
  document.getElementById('helpOverlay').classList.add('on');
  document.body.style.overflow='hidden';
  setTimeout(function(){var b=document.getElementById('chatBody');b.scrollTop=b.scrollHeight;},200);
}
function closeHelp(){document.getElementById('helpOverlay').classList.remove('on');document.body.style.overflow='';}
async function loadOffers(){
  try{
    let r=null;const early=window.__offReq;window.__offReq=null;try{r=early&&await early;}catch(e){}   // index.html starts it early (keep the address there in sync)
    if(!r||!r.ok)r=await fetch(SB_URL+'/rest/v1/catalog_offers?select=id,plan_id,offer_price,offer_usd,expires_at,active,created_at,plan:catalog_plans(id,tool_id,duration_ar,duration_en,price,usd,usd_unit,tool:catalog_tools(id,key,name,logo_url,logo_text,logo_bg))&active=eq.true&order=created_at.desc',{headers:{'apikey':SB_KEY}});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const data=await r.json();
    const now=new Date();
    OFFERS=data.filter(o=>o.plan&&o.plan.tool&&(!o.expires_at||new Date(o.expires_at)>now));
    _offersLoaded=true;
  }catch(e){console.warn('offers load failed',e);}
}
function _offerCard(o,ar){
  const t=o.plan.tool,p=o.plan;
  const logo=t.logo_url?'<img class="tool-ic" src="'+_esc(t.logo_url)+'" alt="" loading="lazy">':'<div class="tool-ic-emoji" style="background:'+_esc(t.logo_bg||'#7C4DFF')+'">'+_esc(t.logo_text||t.name.slice(0,2))+'</div>';
  const origPrice=Number(p.price)||0;
  const offerPrice=Number(o.offer_price)||0;
  const discount=origPrice>0?Math.round((1-offerPrice/origPrice)*100):0;
  const dur=ar?p.duration_ar:p.duration_en;
  let timer='';
  if(o.expires_at){
    const diff=new Date(o.expires_at)-new Date();
    if(diff>0){
      const d=Math.floor(diff/864e5),h=Math.floor(diff%864e5/36e5),m=Math.floor(diff%36e5/6e4);
      const parts=[];
      if(d)parts.push(ar?d+' يوم':d+'d');
      if(h)parts.push(ar?h+' ساعة':h+'h');
      if(!d&&m)parts.push(ar?m+' دقيقة':m+'m');
      timer='<div class="offer-timer"><svg viewBox="0 0 24 24"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7V7z"/></svg>'+(ar?'ينتهي خلال ':'Ends in ')+parts.join(' ')+'</div>';
    }
  }
  const orderLabel=ar?'اطلب الآن':'Order now';
  return '<div class="offer-card">'+
    (discount>0?'<div class="offer-badge">-'+discount+'%</div>':'')+
    '<div class="offer-top">'+logo+'<div class="offer-info"><div class="offer-tool-name">'+_esc(t.name)+'</div><div class="offer-plan-name">'+_esc(dur||'')+'</div></div></div>'+
    '<div class="offer-prices">'+(origPrice?'<span class="offer-old">'+origPrice.toLocaleString()+' '+(ar?'ج.م':'EGP')+'</span>':'')+
    '<span class="offer-new">'+offerPrice.toLocaleString()+' '+(ar?'ج.م':'EGP')+'</span>'+
    (o.offer_usd!=null?'<span class="offer-usd">'+Number(o.offer_usd).toLocaleString()+' $</span>':p.usd!=null?'<span class="offer-usd">'+Number(p.usd).toLocaleString()+' $</span>':'')+
    (discount>0?'<span class="offer-save">'+(ar?'وفّر ':'Save ')+discount+'%</span>':'')+
    '</div>'+timer+
    '<button class="offer-order-btn" onclick="offerOrder('+_js(t.key)+','+_js(o.plan_id)+')">'+orderLabel+'</button>'+
    '<button class="lower-price-btn" type="button" onclick="event.stopPropagation();lowerPrice('+_js(t.name)+')">💡 '+(ar?'لقيت سعر أقل؟':'Found a lower price?')+'</button></div>';
}
function lowerPrice(toolName){
  var ar=currentLang==='ar';
  var msg=ar
    ?'مرحبا، لقيت سعر أقل لأداة '+(toolName||': ')+'\nالمكان: \nالسعر: '
    :'Hi, I found a lower price for '+(toolName||'(tool): ')+'\nWhere: \nPrice: ';
  window.open('https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(msg),'_blank');
}
function offerOrder(toolKey,planId){
  closeOffers();
  const t=TOOLS.find(x=>x.id===toolKey);
  if(!t)return;
  // two live offers on one plan -> the cheaper one (same as the card shows)
  const offer=planOffer({id:planId});
  if(!offer||!offer.plan||!offer.plan.tool||offer.plan.tool.key!==toolKey)return;
  const plan=getPlansAll(t.name).find(p=>p.id===planId);
  if(!plan)return;
  selectedTool=t;selectedPlan=plan;activeOffer=offer;offerViaPlan=false;
  selectedPay=null;senderVal='';clearProof();pendingOrderId=null;codeVal='';orderSuccess=null;transferRef='';proofHash='';orderEmail='';orderEmailSent=false;orderEmailVerified=false;orderEmailToken='';orderCodeVal='';toolAccountType='';toolData={};discountCode='';discountAmount=0;discountValid=false;discountChecking=false;
  for(const k in ringMem)delete ringMem[k];
  stage=needsAccountStage()?'account':'pay';slideDir=1;
  const tm=document.getElementById('toolModal');
  const box=tm.querySelector('.tm-box');
  box.classList.remove('close-zoom');tm.classList.remove('closing');
  tm.style.display='flex';
  document.body.style.overflow='hidden';
  pushTm();cascadeNext=true;renderModal();
}
function openOffers(){
  const ar=currentLang==='ar';
  const title=document.getElementById('offersTitle');if(title)title.textContent=ar?'العروض':'Offers';
  const root=document.getElementById('offersContent');
  if(!_offersLoaded){
    root.innerHTML='<div class="offers-empty"><div class="oe-ico">⏳</div><p>'+(ar?'جاري التحميل...':'Loading...')+'</p></div>';
    document.getElementById('offersPage').classList.add('on');
    document.body.style.overflow='hidden';
    const lw2=document.getElementById('lampWrap');if(lw2)lw2.classList.add('hide');document.body.classList.add('offers-open');
    loadOffers().then(()=>{ if(document.getElementById('offersPage').classList.contains('on'))_renderOffersContent(); });
    return;
  }
  _renderOffersContent();
  document.getElementById('offersPage').classList.add('on');
  document.body.style.overflow='hidden';
  const lw=document.getElementById('lampWrap');if(lw)lw.classList.add('hide');document.body.classList.add('offers-open');
}
function _renderOffersContent(){
  const ar=currentLang==='ar';
  const root=document.getElementById('offersContent');
  const now=new Date();
  const live=OFFERS.filter(o=>!o.expires_at||new Date(o.expires_at)>now);
  if(!live.length){root.innerHTML='<div class="offers-empty"><div class="oe-ico">🎁</div><h3>'+(ar?'مفيش عروض حالياً':'No offers right now')+'</h3><p>'+(ar?'بنجهّز عروض وخصومات مميزة، تابعنا وهتلاقيها هنا أول بأول.':'We are preparing special offers. Check back soon.')+'</p></div>';return;}
  // one card per tool; two live offers on the same plan -> the cheaper one
  const groups={};
  live.forEach(o=>{
    const t=o.plan.tool,k=t.key||t.name;
    const g=groups[k]||(groups[k]={tool:t,byPlan:{}});
    const cur=g.byPlan[o.plan_id];
    if(!cur||Number(o.offer_price)<Number(cur.offer_price))g.byPlan[o.plan_id]=o;
  });
  const disc=o=>{const pp=Number(o.plan.price)||0,op=Number(o.offer_price)||0;return pp>0&&op<pp?Math.round((1-op/pp)*100):0;};
  const list=Object.values(groups).map(g=>{
    const offers=Object.values(g.byPlan).sort((x,y)=>durHours(x.plan)-durHours(y.plan));
    return {tool:g.tool,offers,best:Math.max(0,...offers.map(disc))};
  }).sort((x,y)=>y.best-x.best);
  const total=list.reduce((n,g)=>n+g.offers.length,0),best=list[0].best;
  const head='<div class="og-sum">'+(ar
    ?'<b>'+total+'</b> '+(total===1?'عرض':total===2?'عرضين':total<=10?'عروض':'عرض')+' على <b>'+list.length+'</b> '+(list.length===1?'أداة':list.length===2?'أداتين':'أدوات')
    :'<b>'+total+'</b> offers on <b>'+list.length+'</b> tools')+(best>0?' · <span class="og-sum-off">'+(ar?'خصم لحد ':'up to ')+'<bdi dir="ltr">'+best+'%</bdi>'+(ar?'':' off')+'</span>':'')+'</div>';
  root.innerHTML=head+'<div class="og-list">'+list.map((g,i)=>_offerGroup(g,i===0&&g.best>0,ar,disc)).join('')+'</div>'
    +'<button class="og-lower" type="button" onclick="lowerPrice(\'\')">💡 '+(ar?'لقيت سعر أقل في مكان تاني؟ ابعتلنا':'Found a lower price elsewhere? Tell us')+'</button>';
  root.querySelectorAll('.og-card[data-logo]').forEach(c=>{if(typeof logoHue==='function')logoHue(c.dataset.logo).then(h=>{if(h!=null)c.style.setProperty('--tc','hsl('+h+' 85% 58%)');});});
}
function _offerLeft(o,ar){
  if(!o.expires_at)return '';
  const diff=new Date(o.expires_at)-new Date();if(diff<=0)return '';
  const d=Math.floor(diff/864e5),h=Math.floor(diff%864e5/36e5),m=Math.floor(diff%36e5/6e4);
  const txt=d?(ar?d+' يوم'+(h?' و'+h+' س':''):d+'d'+(h?' '+h+'h':'')):h?(ar?h+' ساعة':h+'h'):(ar?m+' دقيقة':m+'m');
  return '<span class="og-left'+(diff<864e5?' urgent':'')+'">⏰ '+txt+'</span>';
}
function _offerGroup(g,hero,ar,disc){
  const t=g.tool;
  const logo=t.logo_url?'<img src="'+_esc(t.logo_url)+'" alt="" loading="lazy">':'<i style="background:'+_esc(t.logo_bg||'#7C4DFF')+'">'+_esc(t.logo_text||t.name.slice(0,2))+'</i>';
  const cur=ar?' ج.م':' EGP';
  const rows=g.offers.map(o=>{
    const p=o.plan,pp=Number(p.price)||0,op=Number(o.offer_price)||0,dc=disc(o);
    const usd=o.offer_usd!=null?Number(o.offer_usd):p.usd!=null?Number(p.usd):null;
    return '<div class="og-row">'
      +'<div class="og-dur"><b>'+_esc((ar?p.duration_ar:p.duration_en)||p.duration_ar||'')+'</b>'+_offerLeft(o,ar)+'</div>'
      +'<div class="og-price">'+(pp>op?'<s>'+pp.toLocaleString()+'</s>':'')+'<b>'+op.toLocaleString()+'<small>'+cur+'</small></b>'+(usd!=null?'<em>$'+usd+'</em>':'')+'</div>'
      +(dc>0?'<span class="og-disc">-'+dc+'%</span>':'')
      +'<button type="button" class="og-btn" onclick="offerOrder('+_js(t.key)+','+_js(o.plan_id)+')">'+(ar?'اطلب':'Order')+'</button>'
      +'</div>';
  }).join('');
  const n=g.offers.length;
  return '<div class="og-card'+(hero?' og-hero':'')+'"'+(t.logo_url?' data-logo="'+_esc(t.logo_url)+'"':'')+'>'
    +(hero?'<div class="og-ribbon">🔥 '+(ar?'أقوى عرض':'Best deal')+'</div>':'')
    +'<div class="og-head"><span class="og-logo">'+logo+'</span><div class="og-name"><b>'+_esc(t.name)+'</b><small>'+(ar?(n===1?'عرض واحد':n===2?'عرضين':n+' عروض'):(n===1?'1 offer':n+' offers'))+(g.best>0?' · '+(ar?'خصم لحد ':'up to ')+'<bdi dir="ltr">'+g.best+'%</bdi>'+(ar?'':' off'):'')+'</small></div></div>'
    +'<div class="og-rows">'+rows+'</div></div>';
}
function closeOffers(){document.getElementById('offersPage').classList.remove('on');document.body.style.overflow='';const lw=document.getElementById('lampWrap');if(lw)lw.classList.remove('hide');document.body.classList.remove('offers-open');}
function goHome(){closeOffers();closeHelp();closeAccount();window.scrollTo({top:0,behavior:'smooth'});}
function openAccountHistory(){
  closeStoreSocial();
  openAccount();
  if(!accountSession){accountMode='track';renderAccount();return;}
  let tries=0;
  window._accView='orders';const findOrders=()=>{if(document.getElementById('accNav')){showDashboardView('orders');document.getElementById('accNav').scrollIntoView({behavior:'smooth',block:'start'});return;}if(tries++<25)setTimeout(findOrders,180);};
  setTimeout(findOrders,180);
}

let accountDraft=null,accountCooldownTimer=null,accountCooldownUntil=0;
const USER_RE=/^[a-z0-9_]{3,32}$/,MAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function accountNotice(msg,ok){const el=document.getElementById('accountError');if(!el)return;el.textContent=msg||'';el.className=ok?'account-success':'account-error';}
function pwField(id,ph,ac,ar,extra){return '<div class="pw-wrap"><input id="'+id+'" type="password" autocomplete="'+ac+'" placeholder="'+ph+'" required'+(extra?' '+extra:'')+'><button type="button" class="pw-eye" aria-label="'+(ar?'إظهار كلمة المرور':'Show password')+'" onclick="togglePw(\''+id+'\',this)">👁</button></div>';}
function togglePw(id,btn){const el=document.getElementById(id);if(!el)return;const show=el.type==='password';el.type=show?'text':'password';const ar=currentLang==='ar';btn.textContent=show?'🙈':'👁';btn.setAttribute('aria-label',show?(ar?'إخفاء كلمة المرور':'Hide password'):(ar?'إظهار كلمة المرور':'Show password'));}
function pwStrength(v){let s=0;if(v.length>=8)s++;if(v.length>=12)s++;if(/[A-Za-z]/.test(v)&&/\d/.test(v))s++;if(/[^A-Za-z0-9]/.test(v))s++;return s;}
function pwMeterHtml(){return '<div class="pw-meter" aria-hidden="true"><span id="pwBar"></span></div><small class="field-err" id="pwHint"></small>';}
function updatePwMeter(el){const bar=document.getElementById('pwBar'),hint=document.getElementById('pwHint');if(!bar)return;const ar=currentLang==='ar';const s=pwStrength(el.value);const labels=ar?['ضعيفة جدًا','ضعيفة','متوسطة','قوية','قوية جدًا']:['Very weak','Weak','Fair','Strong','Very strong'];bar.style.width=(el.value?Math.max(20,s*25):0)+'%';bar.dataset.level=String(s);if(hint)hint.textContent=el.value?labels[s]+(el.value.length<8?(ar?' — 8 أحرف على الأقل':' — at least 8 characters'):''):'';}
function fieldErr(id,msg){const el=document.getElementById('err-'+id);if(el)el.textContent=msg||'';}
function chkUsername(el){el.value=el.value.toLowerCase().replace(/\s/g,'');const ar=currentLang==='ar';fieldErr('username',!el.value||USER_RE.test(el.value)?'':(ar?'من 3 إلى 32 حرفًا: إنجليزي صغير وأرقام و _ فقط':'3–32 characters: lowercase letters, numbers and _ only'));}
function chkEmail(el){const v=el.value.trim();const ar=currentLang==='ar';fieldErr('email',!v||MAIL_RE.test(v)?'':(ar?'اكتب بريدًا إلكترونيًا صحيحًا':'Enter a valid email address'));}
function accountResendLabel(left){const ar=currentLang==='ar';if(left>0)return ar?'إعادة الإرسال بعد '+left+' ث':'Resend in '+left+'s';return ar?'إعادة إرسال الرمز':'Resend code';}
function resendBtnHtml(onclick){const left=Math.max(0,Math.ceil((accountCooldownUntil-Date.now())/1000));return '<button type="button" id="acResend" class="account-action"'+(left?' disabled':'')+' onclick="'+onclick+'">'+accountResendLabel(left)+'</button>';}
function tickCooldown(){const left=Math.ceil((accountCooldownUntil-Date.now())/1000);if(left<=0&&accountCooldownTimer){clearInterval(accountCooldownTimer);accountCooldownTimer=null;}const b=document.getElementById('acResend');if(b){b.disabled=left>0;b.textContent=accountResendLabel(Math.max(0,left));}}
function startCooldown(sec){accountCooldownUntil=Date.now()+sec*1000;if(!accountCooldownTimer)accountCooldownTimer=setInterval(tickCooldown,1000);tickCooldown();}
function resetCooldown(){accountCooldownUntil=0;tickCooldown();}

function loginMarkup(ar){
  return '<form class="account-form" onsubmit="submitAccountLogin(event)">'
    +'<input id="acUsername" autocomplete="username" placeholder="'+(ar?'اسم المستخدم أو البريد الإلكتروني':'Username or email')+'" required>'
    +pwField('acPassword',ar?'كلمة المرور':'Password','current-password',ar)
    +'<label class="account-remember"><input id="acRemember" type="checkbox" checked> '+(ar?'تذكرني':'Remember me')+'</label>'
    +'<p class="account-note">'+(ar?'فعّل "تذكرني" على جهازك الشخصي فقط.':'Only use "Remember me" on your personal device.')+'</p>'
    +'<button class="primary" type="submit">'+(ar?'تسجيل الدخول':'Sign in')+'</button>'
    +'<button type="button" class="account-link-btn" onclick="showAccountMode(\'recovery\')">'+(ar?'نسيت كلمة المرور؟':'Forgot password?')+'</button>'
    +'<button type="button" class="account-link-btn" onclick="showAccountMode(\'register\')">'+(ar?'ليس لديك حساب؟ أنشئ حسابًا':'No account? Create one')+'</button>'
    +'<div id="accountError" class="account-error"></div></form>';
}
function registerMarkup(ar){
  if(accountPendingRegistration){
    return '<p class="account-note">'+(ar?'تم تأكيد بريدك. اختر اسم المستخدم لإكمال الحساب.':'Email confirmed. Choose a username to finish.')+'</p>'
      +'<form class="account-form" onsubmit="submitRegister(event)"><input id="acUsername" autocomplete="username" maxlength="32" placeholder="'+(ar?'اسم المستخدم (a-z, 0-9, _)':'Username (a-z, 0-9, _)')+'" value="'+accountEsc(accountPendingRegistration.username||'')+'" oninput="chkUsername(this)" required><small class="field-err" id="err-username"></small>'
      +'<button class="primary" type="submit">'+(ar?'إكمال إنشاء الحساب':'Finish account setup')+'</button><div id="accountError" class="account-error"></div></form>';
  }
  if(accountOtpReady&&accountDraft){
    return '<p class="account-note">'+(ar?'أرسلنا رمزًا من 8 أرقام إلى ':'We sent an 8-digit code to ')+'<b dir="ltr">'+accountEsc(accountDraft.email)+'</b></p>'
      +'<form class="account-form" onsubmit="submitRegister(event)"><input id="acCode" inputmode="numeric" maxlength="8" pattern="[0-9]{8}" autocomplete="one-time-code" placeholder="'+(ar?'الرمز (8 أرقام)':'Code (8 digits)')+'" oninput="if(this.value.length===8)this.form.requestSubmit()" required>'
      +resendBtnHtml('resendSignupCode()')
      +'<button type="button" class="account-link-btn" onclick="resetRegister()">'+(ar?'تغيير البريد':'Change email')+'</button>'
      +'<button class="primary" type="submit">'+(ar?'تأكيد وإنشاء الحساب':'Verify and create account')+'</button><div id="accountError" class="account-error"></div></form>';
  }
  return '<p class="account-note">'+(ar?'أنشئ حسابك لمتابعة طلباتك. هنرسل كود تأكيد على بريدك.':'Create an account to track your orders. We will email you a code.')+'</p>'
    +'<form class="account-form" onsubmit="submitRegister(event)">'
    +'<input id="acEmail" type="email" autocomplete="email" dir="ltr" placeholder="name@gmail.com" value="'+accountEsc(accountEmail)+'" oninput="chkEmail(this)" required><small class="field-err" id="err-email"></small>'
    +'<input id="acUsername" autocomplete="username" maxlength="32" placeholder="'+(ar?'اسم المستخدم (a-z, 0-9, _)':'Username (a-z, 0-9, _)')+'" oninput="chkUsername(this)" required><small class="field-err" id="err-username"></small>'
    +pwField('acPassword',ar?'كلمة المرور (8 أحرف على الأقل)':'Password (8+ characters)','new-password',ar,'minlength="8" oninput="updatePwMeter(this)"')+pwMeterHtml()
    +'<button class="primary" type="submit">'+(ar?'إرسال رمز التحقق':'Send verification code')+'</button><div id="accountError" class="account-error"></div></form>'
    +'<button type="button" class="account-link-btn" onclick="showAccountMode(\'login\')">'+(ar?'عندي حساب بالفعل':'I already have an account')+'</button>';
}
function recoveryMarkup(ar){
  if(accountOtpReady){
    return '<p class="account-note">'+(ar?'أدخل الرمز المرسل إلى ':'Enter the code sent to ')+'<b dir="ltr">'+accountEsc(accountEmail)+'</b> '+(ar?'واختر كلمة مرور جديدة.':'and choose a new password.')+'</p>'
      +'<form class="account-form" onsubmit="submitPasswordRecovery(event)"><input id="acCode" inputmode="numeric" maxlength="8" pattern="[0-9]{8}" autocomplete="one-time-code" placeholder="'+(ar?'الرمز (8 أرقام)':'Code (8 digits)')+'" required>'
      +pwField('acNewPassword',ar?'كلمة مرور جديدة (8 أحرف على الأقل)':'New password (8+ characters)','new-password',ar,'minlength="8" oninput="updatePwMeter(this)"')+pwMeterHtml()
      +'<button class="primary" type="submit">'+(ar?'تغيير كلمة المرور':'Reset password')+'</button>'
      +resendBtnHtml('resendRecoveryCode()')
      +'<button type="button" class="account-link-btn" onclick="resetRecovery()">'+(ar?'تغيير البريد':'Change email')+'</button><div id="accountError" class="account-error"></div></form>';
  }
  return '<p class="account-note">'+(ar?'أدخل بريدك وهنرسل لك رمزًا لاستعادة حسابك.':'Enter your email and we will send you a recovery code.')+'</p>'
    +'<form class="account-form" onsubmit="submitRecoveryRequest(event)"><input id="acEmail" type="email" autocomplete="email" dir="ltr" placeholder="name@gmail.com" value="'+accountEsc(accountEmail)+'" oninput="chkEmail(this)" required><small class="field-err" id="err-email"></small>'
    +'<button class="primary" type="submit">'+(ar?'إرسال رمز الاستعادة':'Send recovery code')+'</button><div id="accountError" class="account-error"></div></form>';
}
const TRACK_STEPS=[['pending','قيد الانتظار','Waiting'],['paid','مدفوع','Paid'],['processing','قيد التنفيذ','In progress'],['completed','مكتمل','Completed']];
function trackMarkup(ar){
  return '<div class="acc-home"><p class="account-note">'+(ar?'اكتب رقم الطلب اللي ظهر لك بعد الدفع، وهتشوف تفاصيل طلبك وحالته.':'Enter the order number shown to you after paying to see your order details and status.')+'</p>'
    +'<form class="account-form" onsubmit="submitTrack(event)"><input id="trkRef" maxlength="40" dir="ltr" autocomplete="off" placeholder="'+(ar?'رقم الطلب، مثال: ORD-6E01':'Order number, e.g. ORD-6E01')+'" required>'
    +'<button class="primary" type="submit">'+(ar?'تتبع الطلب':'Track order')+'</button><div id="trkResult"></div></form></div>';
}
function trackResultHtml(o,ar){
  if(!o)return '<p class="account-error">'+(ar?'ما لقيناش طلب برقم الطلب ده. اتأكد من الرقم.':'No order found with this number. Check it.')+'</p>';
  const money=Number(o.price||0).toLocaleString('en-US')+' '+(ar?'ج.م':'EGP');
  const date=o.created_at?new Date(o.created_at).toLocaleDateString(ar?'ar-EG-u-nu-latn':'en-US'):'';
  const rows=[[ar?'الأداة':'Tool',o.tool],[ar?'المدة':'Duration',accPlan(o.tool,o.plan,ar)],[ar?'السعر':'Price',money],[ar?'طريقة الدفع':'Payment',o.payment_method],[ar?'البريد المستخدم':'Email used',o.email_masked],[ar?'تاريخ الطلب':'Order date',date],[ar?'صورة التحويل':'Transfer proof',o.has_proof?(ar?'مرفوعة':'Uploaded'):(ar?'مش مرفوعة':'Not uploaded')]]
    .map(([k,v])=>'<div class="os-row"><span>'+accountEsc(k)+'</span><b>'+accountEsc(v||'—')+'</b></div>').join('');
  const details='<div class="order-sum">'+rows+'</div>';
  if(o.status==='cancelled'||o.status==='refunded')return '<div class="trk-card"><b>'+(o.status==='cancelled'?(ar?'الطلب ملغي':'Order cancelled'):(ar?'تم استرداد الطلب':'Order refunded'))+'</b>'+details+'</div>';
  const idx=TRACK_STEPS.findIndex(s=>s[0]===o.status);
  const steps=TRACK_STEPS.map((s,i)=>'<div class="trk-step'+(i<=idx?' done':'')+'"><span></span>'+(ar?s[1]:s[2])+'</div>').join('');
  const note=o.status==='pending'&&o.has_proof?'<p class="account-note">'+(ar?'استلمنا صورة التحويل وجاري المراجعة.':'We received your transfer proof and are reviewing it.')+'</p>':'';
  return '<div class="trk-card">'+steps+note+details+'</div>';
}
// ---------- a guest's own order page: #order=<secret> ----------
// The order number alone shows only the status. The link given after ordering also shows the activation details,
// so it is kept on this device and can be opened again from the account screen.
const GO_KEY='alalmie_guest_orders';
const goLink=t=>location.origin+location.pathname+'#order='+t;
function goList(){try{const a=JSON.parse(localStorage.getItem(GO_KEY)||'[]');return Array.isArray(a)?a.filter(x=>x&&/^[a-f0-9]{32}$/.test(x.t)&&Date.now()-x.at<30*864e5).slice(0,10):[];}catch(e){return [];}}
function goPut(x){try{localStorage.setItem(GO_KEY,JSON.stringify([x].concat(goList().filter(y=>y.t!==x.t)).slice(0,10)));}catch(e){}}
function goSave(saved){const t=saved&&saved.view;if(!/^[a-f0-9]{32}$/.test(t||''))return '';goPut({t,id:String(saved.order.order_id),tool:selectedTool?selectedTool.name:'',plan:selectedPlan?(selectedPlan.raw||selectedPlan.duration_ar||selectedPlan.duration_en||''):'',at:Date.now()});return t;}
function goCopy(btn,e){e.stopPropagation();const v=btn.dataset.copy,txt=btn.textContent,done=()=>{btn.textContent=currentLang==='ar'?'اتنسخ ✓':'Copied ✓';setTimeout(()=>btn.textContent=txt,1500);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(done,()=>fallbackCopy(v,done));else fallbackCopy(v,done);}
// It is a step of the account screen ('order'), so the phone's Back button, the X and the in-page Back all work as they do there.
function goOpen(t,n){
  if(!/^[a-f0-9]{32}$/.test(t||''))return;
  if(tmSilent&&(n||0)<12)return void setTimeout(()=>goOpen(t,(n||0)+1),50); // the tool window is still going back in the history
  goO=null;goErr='';
  if(document.getElementById('accountOverlay').classList.contains('on')){goT=t;showAccountMode('order');}else{goNext=t;openAccount();}
  (_navBusy||Promise.resolve()).then(()=>{if(goT===t)try{history.replaceState(history.state,'',location.pathname+location.search+'#order='+t);}catch(e){}}); // a reload stays on the order
  goPoll();
}
function goClose(){if(!goT)return;const h='#order='+goT;goT='';goO=null;goErr='';clearTimeout(goTimer);if(accountMode==='order')accountMode='home';if(location.hash===h)history.replaceState(history.state,'',location.pathname+location.search);}
async function orderByLink(t){const r=await fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/order_by_link',{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Authorization':'Bearer '+ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_token:t})});if(!r.ok)throw new Error('order '+r.status);return r.json();}
async function goPoll(){
  clearTimeout(goTimer);const t=goT;if(!t)return;
  if(!document.hidden){
    try{
      const o=await orderByLink(t);if(goT!==t)return;
      const was=goO?goO.status:'',err=o?'':'gone',changed=err!==goErr||JSON.stringify(o)!==JSON.stringify(goO);goErr=err;goO=o;
      if(o)goPut({t,id:o.order_id,tool:o.tool,plan:o.plan,at:Date.parse(o.created_at)});
      if(changed)renderAccount();
      if(o&&was&&was!==o.status&&o.status==='completed'){playSuccess();toast(currentLang==='ar'?'طلبك جاهز ✓':'Your order is ready ✓');}
    }catch(e){if(goT!==t)return;if(!goO&&goErr!=='net'){goErr='net';renderAccount();}}
  }
  // asks again while the order is still open; a finished order has nothing new to wait for
  if(goT===t&&goErr!=='gone'&&(!goO||['pending','paid','processing'].includes(goO.status)))goTimer=setTimeout(goPoll,8000);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&goT)goPoll();});
function goHash(){const m=/^#order=([a-f0-9]{32})$/.exec(location.hash);if(!m||m[1]===goT)return;history.replaceState(history.state,'',location.pathname+location.search);goOpen(m[1]);}
addEventListener('hashchange',goHash);setTimeout(goHash,0);
function goMarkup(ar){
  if(goErr==='gone')return '<div class="trk-card"><b>'+(ar?'الرابط ده مش شغال':'This link does not work')+'</b><p class="account-note">'+(ar?'ممكن يكون ناقص أو عدّى عليه 30 يوم. كلمنا على واتساب ومعاك رقم الطلب.':'It may be incomplete or older than 30 days. Contact us on WhatsApp with your order number.')+'</p><a class="od-wa" href="https://wa.me/'+WA_NUMBER+'" target="_blank" rel="noopener">'+(ar?'واتساب':'WhatsApp')+'</a></div>';
  if(!goO)return goErr==='net'?'<p class="account-error">'+(ar?'مفيش اتصال. بنجرّب تاني لوحدنا.':'No connection. Trying again.')+'</p>':'<p class="account-note">'+(ar?'جاري تحميل طلبك...':'Loading your order...')+'</p>';
  return '<div class="go-page">'+customerOrderMarkup(goO,ar).replace('acp-ord"','acp-ord open"').replace(' onclick="accToggleOrder(this,event)"','')
    +'<div class="go-link"><b>🔗 '+(ar?'رابط صفحة طلبك':'Your order page link')+'</b><small>'+(ar?'احفظه عشان ترجع لبياناتك في أي وقت خلال 30 يوم. اللي معاه الرابط يقدر يشوف البيانات، فما تبعتوش لحد.':'Save it to see your details any time within 30 days. Anyone with the link can see them, so keep it to yourself.')+'</small><button type="button" class="od-lk" data-copy="'+accountEsc(goLink(goT))+'" onclick="goCopy(this,event)">'+(ar?'انسخ الرابط':'Copy the link')+'</button></div></div>';
}
function goCards(ar){return goList().slice(0,3).map(x=>'<button class="acg-track" type="button" onclick="goOpen(\''+x.t+'\')"><span class="acg-tic">🔑</span><span class="acg-tt"><b><bdi>'+accountEsc(x.tool||x.id)+'</bdi>'+(x.plan?' · '+accountEsc(x.plan):'')+'</b><small>'+(ar?'طلبك من الجهاز ده · ':'Ordered on this device · ')+'<bdi dir="ltr">'+accountEsc(x.id)+'</bdi></small></span><i>›</i></button>').join('');}
async function submitTrack(e){
  e.preventDefault();
  const ar=currentLang==='ar';
  const out=document.getElementById('trkResult');
  const ref=(document.getElementById('trkRef').value||'').trim();
  const mine=goList().find(x=>x.id.toUpperCase()===ref.toUpperCase());if(mine)return goOpen(mine.t); // ordered on this device: the full page
  if(ref.length<4){out.innerHTML='<p class="account-error">'+(ar?'اكتب رقم الطلب زي ما ظهر لك.':'Enter the order number as shown to you.')+'</p>';return;}
  out.innerHTML='<p class="account-note">'+(ar?'جاري البحث...':'Searching...')+'</p>';
  try{
    const r=await fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/track_by_order',{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Authorization':'Bearer '+ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_order_id:ref})});
    if(!r.ok)throw new Error('track failed');
    let data=await r.json();
    if((!data||(Array.isArray(data)&&!data.length))&&ref!==ref.toLowerCase()){
      const r2=await fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/track_by_order',{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Authorization':'Bearer '+ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_order_id:ref.toLowerCase()})});
      if(r2.ok){const d2=await r2.json();if(d2&&(!Array.isArray(d2)||d2.length))data=d2;}
    }
    out.innerHTML=trackResultHtml(Array.isArray(data)?data[0]:data,ar);
  }catch(err){out.innerHTML='<p class="account-error">'+(ar?'حصلت مشكلة في البحث، حاول تاني.':'Something went wrong, try again.')+'</p>';}
}
function accountScreenTitle(ar){const m={track:['تتبع الطلب','Track order'],home:['حسابي','My account'],login:['تسجيل الدخول','Sign in'],register:['إنشاء حساب','Create account'],recovery:['استعادة الحساب','Recover account']};const v=accountSession?['حسابي','My account']:(m[accountMode]||m.home);return ar?v[0]:v[1];}
const ACX_IC={user:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',lock:'<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'};
// the store logo (it used to sit in the header; the header now shows the small phone icon)
const STORE_LOGO_SVG='<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"> <rect x="25" y="10" width="50" height="80" rx="8" fill="none" stroke="#A855F7" stroke-width="2.5" class="phone-rect"/> <rect x="40" y="14" width="20" height="4" rx="2" fill="#A855F7" opacity="0.5"/> <circle cx="50" cy="82" r="3" fill="#A855F7" opacity="0.5"/> <path d="M38 88 Q50 55 62 88" fill="none" stroke="#C084FC" stroke-width="1.5" opacity="0.4" class="signal-wave"/> <path d="M30 92 Q50 42 70 92" fill="none" stroke="#C084FC" stroke-width="1.8" opacity="0.6" class="signal-wave"/> <path d="M22 96 Q50 30 78 96" fill="none" stroke="#A855F7" stroke-width="2" opacity="0.8" class="signal-wave"/> <path d="M14 100 Q50 15 86 100" fill="none" stroke="#A855F7" stroke-width="2.5" class="signal-wave"/> <circle cx="50" cy="18" r="4" fill="#E9D5FF" class="signal-dot"/> </svg>';
function homeMarkup(ar){
  const logo=STORE_LOGO_SVG;
  return '<div class="acx">'
    +'<div class="acx-brand"><div class="acx-logo">'+logo+'</div>'
    +'<h3>'+(ar?'سجّل دخولك':'Sign in')+'</h3>'
    +'<p>'+(ar?'تابع طلباتك وأكوادك واشتراكاتك من مكان واحد':'Follow your orders, codes and subscriptions in one place')+'</p></div>'
    +'<form class="acx-card" onsubmit="submitAccountLogin(event)">'
    +'<label class="acx-field"><i>'+ACX_IC.user+'</i><input id="acUsername" autocomplete="username" placeholder="'+(ar?'اسم المستخدم أو البريد':'Username or email')+'" required></label>'
    +'<label class="acx-field acx-pw"><i>'+ACX_IC.lock+'</i>'+pwField('acPassword',ar?'كلمة المرور':'Password','current-password',ar)+'</label>'
    +'<div class="acx-row"><label class="acx-rem" title="'+(ar?'فعّلها على جهازك الشخصي بس':'Only on your personal device')+'"><input id="acRemember" type="checkbox" checked><span></span>'+(ar?'تذكرني':'Remember me')+'</label>'
    +'<button type="button" class="acx-link" onclick="showAccountMode(\'recovery\')">'+(ar?'نسيت كلمة المرور؟':'Forgot password?')+'</button></div>'
    +'<button class="primary" type="submit">'+(ar?'تسجيل الدخول':'Sign in')+'</button>'
    +'<div id="accountError" class="account-error"></div>'
    +'</form>'
    +'<p class="acx-new">'+(ar?'جديد في العالمي Store؟ ':'New to Alalmie Store? ')+'<button type="button" onclick="showAccountMode(\'register\')">'+(ar?'أنشئ حساب مجاناً':'Create a free account')+'</button></p>'
    +'<div class="acg-or"><span>'+(ar?'أو':'or')+'</span></div>'
    +goCards(ar)
    +'<button class="acg-track" type="button" onclick="showAccountMode(\'track\')"><span class="acg-tic">📦</span><span class="acg-tt"><b>'+(ar?'تتبع طلب من غير حساب':'Track an order as a guest')+'</b><small>'+(ar?'برقم الطلب اللي ظهرلك بعد الدفع':'With the order number you got after paying')+'</small></span><i>›</i></button>'
    +'<p class="acx-safe">🔒 '+(ar?'اتصال مشفّر':'Encrypted connection')+'</p>'
    +'</div>';
}
function renderAccount(){
  renderAccountButton();
  const ar=currentLang==='ar';
  const tt=document.getElementById('accountTitle');if(tt)tt.textContent=accountScreenTitle(ar);
  const root=document.getElementById('accountContent');if(!root)return;
  if(goT){if(tt)tt.textContent=ar?'صفحة طلبك':'Your order';root.innerHTML='<button type="button" class="account-back" onclick="showAccountMode(\'home\')">'+(ar?'رجوع ›':'‹ Back')+'</button>'+goMarkup(ar);return;}
  if(!accountSession){
    const back=accountMode==='home'?'':'<button type="button" class="account-back" onclick="showAccountMode(\'home\')">'+(ar?'رجوع ›':'‹ Back')+'</button>';
    const form=accountMode==='register'?registerMarkup(ar):accountMode==='recovery'?recoveryMarkup(ar):accountMode==='login'?loginMarkup(ar):accountMode==='track'?trackMarkup(ar):homeMarkup(ar);
    root.innerHTML=back+form;
    tickCooldown();
    return;
  }
  root.innerHTML=`<p class="account-note">${accountText('جارٍ تحميل بيانات الحساب...','Loading account...')}</p>`;
  loadCustomerDashboard().catch(()=>{root.innerHTML=`<p class="account-error">${accountText('تعذر تحميل بيانات حسابك. تحقق من الاتصال وحاول مرة أخرى.','We could not load your account. Check your connection and try again.')}</p><div class="account-actions"><button class="primary" onclick="renderAccount()">${accountText('إعادة المحاولة','Retry')}</button><button onclick="signOutAccount()">${accountText('تسجيل الخروج','Sign out')}</button></div>`;});
}

async function accountFunction(payload,token){const r=await fetch(STOREFRONT_API,{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(payload)});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(accountErrText(data.error));return data;}
function accountAuthError(data){const code=String(data?.code||data?.error_code||data?.error||'');const message=String(data?.msg||data?.message||data?.error_description||'');if(/rate.?limit|too many|over_.*rate/i.test(code+' '+message))return accountText('تم تجاوز عدد الرسائل المسموح. انتظر قليلًا ثم حاول.','Email rate limit reached. Wait a little and try again.');if(/email_exists|already registered|already exists/i.test(code+' '+message))return accountText('هذا البريد مسجل بالفعل. سجّل الدخول أو استخدم استعادة الحساب.','This email is already registered. Sign in or recover your account.');if(/signup_disabled/i.test(code+' '+message))return accountText('إنشاء الحسابات متوقف مؤقتًا.','Signups are temporarily disabled.');return message||accountText('تعذر إرسال أو تأكيد الرمز. حاول مرة أخرى.','Could not send or verify the code. Please try again.');}
async function accountAuthRequest(path,payload,token,method='POST'){const r=await fetch(ACCOUNT_SB_URL+'/auth/v1/'+path,{method,headers:{'apikey':ACCOUNT_SB_KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(payload||{})});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(accountAuthError(data));if(path==='signup'&&data.user&&Array.isArray(data.user.identities)&&data.user.identities.length===0)throw new Error(accountAuthError({code:'email_exists'}));return data;}
async function finishCustomerRegistration(username){const pending=accountPendingRegistration;if(!pending?.access_token)throw new Error(accountText('أكد البريد أولًا.','Verify your email first.'));await accountFunction({action:'complete_registration',username},pending.access_token);accountSession={access_token:pending.access_token,refresh_token:pending.refresh_token,user_id:pending.user_id,username};saveAccountSession(accountSession,true);sessionStorage.removeItem('alalmie_pending_email_registration');accountPendingRegistration=null;accountDraft=null;accountMode='login';accountOtpReady=false;resetCooldown();renderAccountButton();renderAccount();}
async function submitRegister(e){
  e.preventDefault();accountError('');
  try{
    if(accountPendingRegistration){
      const username=(document.getElementById('acUsername')?.value||'').trim().toLowerCase();
      if(!USER_RE.test(username))return accountError(accountErrText('invalid_username'));
      return await finishCustomerRegistration(username);
    }
    if(!accountOtpReady){
      const email=(document.getElementById('acEmail')?.value||'').trim().toLowerCase();
      const username=(document.getElementById('acUsername')?.value||'').trim().toLowerCase();
      const password=document.getElementById('acPassword')?.value||'';
      if(!MAIL_RE.test(email))return accountError(accountErrText('invalid_phone'));
      if(!USER_RE.test(username)||password.length<8)return accountError(accountErrText('invalid_registration'));
      await accountAuthRequest('signup',{email,password,data:{username,account_type:'store_customer'}});
      accountEmail=email;accountDraft={email,username};accountOtpReady=true;
      startCooldown(60);renderAccount();
      accountNotice(accountText('أرسلنا رمز التحقق إلى بريدك. افحص الوارد والرسائل غير المرغوب فيها.','A verification code was sent to your email. Check your inbox and spam folder.'),true);
      return;
    }
    const token=(document.getElementById('acCode')?.value||'').trim();
    const verified=await accountAuthRequest('verify',{type:'email',email:accountDraft.email,token});
    if(!verified.access_token||!verified.user?.id)throw new Error(accountText('تعذر تأكيد البريد. تأكد من الرمز وحاول مجددًا.','Could not verify email. Check the code and try again.'));
    accountPendingRegistration={email:accountDraft.email,username:accountDraft.username,user_id:verified.user.id,access_token:verified.access_token,refresh_token:verified.refresh_token};
    sessionStorage.setItem('alalmie_pending_email_registration',JSON.stringify(accountPendingRegistration));
    await finishCustomerRegistration(accountPendingRegistration.username);
  }catch(err){accountError(err.message);}
}
async function resendSignupCode(){accountError('');try{await accountAuthRequest('resend',{type:'signup',email:accountDraft.email});startCooldown(60);accountNotice(accountText('أعدنا إرسال الرمز.','Code sent again.'),true);}catch(err){accountError(err.message);}}
function resetRegister(){accountOtpReady=false;accountDraft=null;resetCooldown();renderAccount();}
async function doAccountLogin(login,password,remember){
  const isEmail=login.includes('@');
  let data;
  if(isEmail){
    const r=await fetch(ACCOUNT_SB_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:login.toLowerCase(),password})});
    data=await r.json().catch(()=>({}));
    if(!r.ok){const txt=JSON.stringify(data);throw new Error(/confirm/i.test(txt)?accountText('أكد بريدك الإلكتروني أولًا.','Please confirm your email first.'):accountText('البريد أو كلمة المرور غير صحيحة.','Email or password is incorrect.'));}
  }else{
    const r=await fetch(ACCOUNT_SB_URL+'/functions/v1/username-login',{method:'POST',headers:{'apikey':ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({username:login.toLowerCase(),password})});
    data=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(accountErrText(data.error));
  }
  const userResponse=await fetch(ACCOUNT_SB_URL+'/auth/v1/user',{headers:{apikey:ACCOUNT_SB_KEY,Authorization:'Bearer '+data.access_token}});
  const user=await userResponse.json();
  if(!userResponse.ok)throw new Error(accountText('تعذر فتح جلسة الحساب.','Could not open the account session.'));
  const username=isEmail?(user.user_metadata?.username||login.split('@')[0]):login.toLowerCase();
  accountSession={access_token:data.access_token,refresh_token:data.refresh_token,user_id:user.id,username};
  saveAccountSession(accountSession,remember);
  renderAccountButton();renderAccount();
}
async function submitAccountLogin(e){
  e.preventDefault();accountError('');
  const btn=e.target.querySelector('button[type=submit]');if(btn)btn.disabled=true;
  try{await doAccountLogin(document.getElementById('acUsername').value.trim(),document.getElementById('acPassword').value,!!document.getElementById('acRemember')?.checked);}
  catch(err){accountError(err.message);if(btn)btn.disabled=false;}
}
async function submitRecoveryRequest(e){
  e.preventDefault();accountError('');
  const email=(document.getElementById('acEmail')?.value||'').trim().toLowerCase();
  if(!MAIL_RE.test(email))return accountError(accountErrText('invalid_phone'));
  try{await accountAuthRequest('recover',{email});accountEmail=email;accountOtpReady=true;startCooldown(60);renderAccount();accountNotice(accountText('إذا كان البريد مسجلًا لدينا، أرسلنا إليه رمزًا.','If this email is registered, we sent it a code.'),true);}
  catch(err){accountError(err.message);}
}
async function resendRecoveryCode(){accountError('');try{await accountAuthRequest('recover',{email:accountEmail});startCooldown(60);accountNotice(accountText('أعدنا إرسال الرمز.','Code sent again.'),true);}catch(err){accountError(err.message);}}
function resetRecovery(){accountOtpReady=false;resetCooldown();renderAccount();}
let recoveryOk=null; // a code works once: kept so that a refused password can be changed without asking for a new code
async function submitPasswordRecovery(e){
  e.preventDefault();accountError('');
  const code=(document.getElementById('acCode')?.value||'').trim();
  const newPassword=document.getElementById('acNewPassword')?.value||'';
  if(newPassword.length<8)return accountError(accountText('كلمة المرور 8 أحرف على الأقل.','Password must be at least 8 characters.'));
  try{
    const same=recoveryOk&&recoveryOk.email===accountEmail&&recoveryOk.code===code;
    const verified=same?recoveryOk:await accountAuthRequest('verify',{type:'recovery',email:accountEmail,token:code});
    if(!verified.access_token)throw new Error(accountText('الكود غير صحيح أو منتهي الصلاحية.','The code is invalid or expired.'));
    recoveryOk={email:accountEmail,code,access_token:verified.access_token};
    await accountAuthRequest('user',{password:newPassword},verified.access_token,'PUT'); // the server takes PUT only
    recoveryOk=null;
    try{await accountFunction({action:'log_password_change'},verified.access_token);}catch{}
    try{await accountAuthRequest('logout',{},verified.access_token);}catch{}
    showAccountMode('login');
    accountNotice(accountText('تم تغيير كلمة المرور. سجّل الدخول الآن.','Password updated. Sign in now.'),true);
  }catch(err){accountError(err.message);}
}
async function accountToken(){if(!accountSession)return null;const check=await fetch(ACCOUNT_SB_URL+'/auth/v1/user',{headers:{apikey:ACCOUNT_SB_KEY,Authorization:'Bearer '+accountSession.access_token}});if(check.ok)return accountSession.access_token;if(!accountSession.refresh_token)return null;const r=await fetch(ACCOUNT_SB_URL+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:accountSession.refresh_token})});const d=await r.json().catch(()=>({}));if(!r.ok){await signOutAccount(false);return null;}accountSession={...accountSession,access_token:d.access_token,refresh_token:d.refresh_token||accountSession.refresh_token};saveAccountSession(accountSession,accountRememberMe());return accountSession.access_token;}
async function accountRest(path,token){const r=await fetch(ACCOUNT_SB_URL+'/rest/v1/'+path,{headers:{apikey:ACCOUNT_SB_KEY,Authorization:'Bearer '+token}});const d=await r.json().catch(()=>[]);if(!r.ok)throw new Error('HTTP '+r.status);return d;}
function accountDate(v){try{const d=new Date(v);return d.toLocaleString(currentLang==='ar'?'ar-EG-u-nu-latn':'en-US',{day:'numeric',month:'short',...(d.getFullYear()===new Date().getFullYear()?{}:{year:'numeric'}),hour:'numeric',minute:'2-digit'});}catch{return '';}}
function accountRows(items,empty){if(!items?.length)return `<p class="account-muted">${empty}</p>`;return items.map(x=>`<div class="account-row"><span>${accountEsc(x.label)}</span><span>${accountEsc(x.value)}</span></div>`).join('');}
async function accFetch(token){
  // filter by the signed-in customer: the owner's account may read every row (admin), but "my account" shows only its own
  const uid=accountSession.user_id;
  const [profile,orders,subs,logs,ledger,codes]=await Promise.all([
    accountRest('customer_profiles?user_id=eq.'+encodeURIComponent(uid)+'&select=*',token),
    accountRest('orders?customer_id=eq.'+encodeURIComponent(uid)+'&select=*&order=created_at.desc&limit=100',token),
    accountRest('customer_subscriptions?customer_id=eq.'+encodeURIComponent(uid)+'&select=*&order=created_at.desc&limit=100',token),
    accountRest('customer_activity_logs?customer_id=eq.'+encodeURIComponent(uid)+'&select=*&order=created_at.desc&limit=100',token),
    accountRest('customer_balance_ledger?customer_id=eq.'+encodeURIComponent(uid)+'&select=*&order=created_at.desc&limit=100',token),
    accountRest('customer_access_codes?customer_id=eq.'+encodeURIComponent(uid)+'&select=code,tool,plan,status,created_at,used_at&order=created_at.desc&limit=100',token)
  ]);
  return {profile:profile[0]||null,orders,subs,logs,ledger,codes};
}
async function loadCustomerDashboard(){
  const token=await accountToken();
  if(!token)throw new Error(accountText('انتهت الجلسة. سجّل الدخول مجددًا.','Session expired. Sign in again.'));
  const d=await accFetch(token);
  if(goT)return; // an order page opened from its link is on the screen
  document.getElementById('accountContent').innerHTML=accountDashboardShell(d.profile,currentLang==='ar');
  window.customerDashboard=d;
  accountFillCounts();
  showDashboardView(window._accView||'orders');
  if(window._accView!=='balance')tuLoad();
  accWatch();
}
// ---------- the account follows the order by itself ----------
// While an order is waiting, a one-row question is asked every 20 seconds (a minute otherwise, and never in a hidden page);
// the rest is read again only when that row changed.
let _accTimer=null,_accStamp='',_accWaiting=false;
const accIsOpen=o=>['pending','paid','processing'].includes(o.status);
function accWatch(justOrdered){
  const d=window.customerDashboard;
  if(d){_accStamp=accStamp(d.orders);_accWaiting=d.orders.some(accIsOpen);}
  if(justOrdered)_accWaiting=true;
  clearTimeout(_accTimer);
  if(accountSession)_accTimer=setTimeout(accPoll,_accWaiting?20000:60000);
}
const accStamp=L=>(L||[]).reduce((m,o)=>{const s=(o.updated_at||'')+'|'+o.order_id+'|'+o.status;return s>m?s:m;},'');
async function accPoll(){
  if(!accountSession)return;
  const showing=document.getElementById('accountOverlay')?.classList.contains('on');
  if(document.hidden||(!showing&&!_accWaiting))return accWatch();
  try{
    const uid=encodeURIComponent(accountSession.user_id),q='orders?customer_id=eq.'+uid+'&select=order_id,status,updated_at&order=updated_at.desc&limit=1';
    let token=accountSession.access_token,row;
    try{row=await accountRest(q,token);}catch(x){token=await accountToken();if(!token)return;row=await accountRest(q,token);}
    if(accStamp(row)!==_accStamp)accApply(await accFetch(token));
  }catch(x){}
  accWatch();
}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&accountSession&&window.customerDashboard){clearTimeout(_accTimer);accPoll();}});
function accApply(d){
  const old=window.customerDashboard,ar=currentLang==='ar',T=accountText;
  window.customerDashboard=d;
  if(old){
    const was=new Map(old.orders.map(o=>[o.order_id,o]));let msg='';
    d.orders.forEach(o=>{const w=was.get(o.order_id);if(!w)return;
      if(o.delivery&&JSON.stringify(o.delivery)!==JSON.stringify(w.delivery||null))msg='🔑 '+T('بيانات التفعيل وصلت في حسابك','Your activation details are in your account');
      else if(o.status!==w.status&&!msg)msg=({paid:'✅ '+T('الدفع اتأكد','Payment confirmed'),processing:'⚙️ '+T('طلبك بيتنفّذ دلوقتي','Your order is in progress'),completed:'✅ '+T('طلبك خلص','Your order is complete'),cancelled:'✖️ '+T('الطلب اتلغى، السبب في حسابك','Order cancelled, see the reason in your account'),refunded:'↩️ '+T('الطلب اتردّ','Order refunded')})[o.status]||'';});
    if(msg){toast(msg);if(!document.getElementById('accountOverlay')?.classList.contains('on'))accDot(true);}
  }
  if(!document.getElementById('accNav'))return;
  const open=[...document.querySelectorAll('#dashboardBody .acp-ord.open')].map(x=>x.dataset.oid);
  const bal=document.querySelector('.acp-bal b');if(bal)bal.innerHTML=accMoney(d.profile?.balance,ar);
  accountFillCounts();showDashboardView(window._accView||'orders');
  document.querySelectorAll('#dashboardBody .acp-ord').forEach(x=>{if(open.includes(x.dataset.oid))x.classList.add('open');});
}
function accDot(on){const b=document.querySelector('.store-nav-item[data-nav="account"]');if(b)b.classList.toggle('has-news',on);}
// ---------- order the same thing again ----------
function accFindPlan(o){const t=accTool(o.tool);if(!t)return {};const w=[o.duration,o.plan].map(_nk).filter(Boolean);return {t,p:getPlansAll(t.name).find(p=>[p.raw,p.duration_ar,p.duration_en,p.short_ar].some(x=>x&&w.includes(_nk(x))))};}
function orderAgain(tool,plan,duration){
  const {t,p}=accFindPlan({tool,plan,duration});
  if(!t)return toast(accountText('الأداة دي مش متاحة دلوقتي','This tool is not available now'));
  closeAccount();selectTool(t.id);
  if(!p)return toast(accountText('المدة دي مش موجودة دلوقتي، اختار مدة تانية','This duration is not available now, choose another one'));
  selectedPlan=p;activeOffer=planOffer(p);offerViaPlan=!!activeOffer; // the price is today's price
  confirmPlanStep();
}
function accAgainBtn(o,cls,txt){return accTool(o.tool)?'<button type="button" class="'+cls+'" data-t="'+accountEsc(o.tool)+'" data-p="'+accountEsc(o.plan||'')+'" data-d="'+accountEsc(o.duration||'')+'" onclick="event.stopPropagation();orderAgain(this.dataset.t,this.dataset.p,this.dataset.d)">'+txt+'</button>':'';}
// ---------- subscriptions: every delivered plan with an end, and how long is left ----------
function accRentals(d){
  const now=Date.now(),orders=d.orders||[],ids=new Set(orders.map(o=>o.id));
  const L=orders.filter(o=>o.status==='completed'&&o.expires_at).map(o=>({tool:o.tool,plan:o.plan,duration:o.duration,end:Date.parse(o.expires_at),start:Date.parse(o.delivered_at||o.created_at)}));
  (d.subs||[]).filter(s=>s.status==='active'&&!ids.has(s.order_id)).forEach(s=>L.push({tool:s.tool,plan:s.plan,end:s.ends_at?Date.parse(s.ends_at):Infinity,start:Date.parse(s.starts_at||s.created_at)}));
  return L.filter(x=>x.end>now-30*864e5).sort((a,b)=>(a.end>now)!==(b.end>now)?(a.end>now?-1:1):a.end>now?a.end-b.end:b.end-a.end);
}
function accLeft(end){
  const ar=currentLang==='ar',ms=end-Date.now(),m=Math.max(1,Math.round(Math.abs(ms)/6e4)),h=Math.floor(m/60),dy=Math.floor(h/24);
  if(end===Infinity)return ar?'مدى الحياة':'Lifetime';
  const n=(v,one,two,few,many)=>v===1?one:v===2?two:v<=10?v+' '+few:v+' '+many;
  const txt=ar?(dy?n(dy,'يوم','يومين','أيام','يوم')+(dy<3&&h%24?' و'+n(h%24,'ساعة','ساعتين','ساعات','ساعة'):''):h?n(h,'ساعة','ساعتين','ساعات','ساعة')+(h<12&&m%60?' و'+n(m%60,'دقيقة','دقيقتين','دقايق','دقيقة'):''):n(m,'دقيقة','دقيقتين','دقايق','دقيقة'))
    :(dy?dy+'d'+(dy<3&&h%24?' '+h%24+'h':''):h?h+'h'+(h<12&&m%60?' '+m%60+'m':''):m+'m');
  return ms>0?(ar?'فاضل '+txt:txt+' left'):(ar?'خلص من '+txt:'Ended '+txt+' ago');
}
function accRentalMarkup(x,ar){
  const live=x.end>Date.now(),part=x.end===Infinity?100:Math.max(0,Math.min(100,(x.end-Date.now())/(x.end-x.start)*100)),soon=live&&part<20;
  return '<div class="acp-item acp-wrap acp-rent'+(live?soon?' soon':'':' over')+'"><span class="og-logo">'+accToolLogo(x.tool)+'</span>'
    +'<div class="acp-main"><b>'+accountEsc(x.tool||'—')+'</b><small>'+accountEsc(accPlan(x.tool,x.plan,ar)||'—')+'</small>'
    +(x.end===Infinity?'':'<small class="acp-meta">'+accountText(live?'بينتهي: ':'انتهى: ',live?'Ends: ':'Ended: ')+accountEsc(accountDate(x.end))+'</small>')+'</div>'
    +'<div class="acp-side"><b class="acp-left" data-end="'+x.end+'">'+accLeft(x.end)+'</b>'+accStatus(live?'active':'expired',ar)+'</div>'
    +(live&&x.end!==Infinity?'<div class="acp-bar"><i style="width:'+part.toFixed(1)+'%"></i></div>':'')
    +(x.end===Infinity?'':accAgainBtn(x,'acp-act',accountText('🔁 جدّد نفس المدة','🔁 Renew the same plan')))+'</div>';
}
setInterval(function(){if(!document.hidden)document.querySelectorAll('.acp-left').forEach(b=>{b.textContent=accLeft(Number(b.dataset.end));});},30000);
function accMoney(v,ar){return Number(v||0).toLocaleString('en-US')+'<small>'+(ar?' ج.م':' EGP')+'</small>';}
function accTool(name){const n=_nk(name||'');return TOOLS.find(t=>_nk(t.name)===n)||null;}
function accToolLogo(name){
  const t=accTool(name);
  if(t&&t.logo)return '<img src="'+_esc(t.logo)+'" alt="" loading="lazy">';
  const txt=(t&&t.logoText)||String(name||'?').trim().slice(0,2);
  return '<i style="background:'+_esc((t&&t.logoBg)||'#7C4DFF')+'">'+accountEsc(txt)+'</i>';
}
// the order keeps the Arabic duration: show the English one from the catalog when it matches
function accPlan(tool,plan,ar){
  if(!plan)return '';
  const q=String(plan).match(/^(.*?)( × \d+)?$/),p=getPlansAll(tool||'').find(x=>(x.raw||x.duration_ar)===q[1]||x.duration_ar===plan);
  return p?((ar?p.duration_ar:p.duration_en)||q[1])+(q[2]||''):plan;
}
const ACC_ST={pending:['قيد المراجعة','Pending','wait'],paid:['مدفوع','Paid','info'],processing:['قيد التنفيذ','In progress','info'],completed:['مكتمل','Completed','ok'],cancelled:['ملغي','Cancelled','bad'],refunded:['مسترد','Refunded','bad'],active:['نشط','Active','ok'],expired:['منتهي','Expired','bad'],available:['متاح','Available','ok'],used:['مستخدم','Used','muted'],reserved:['محجوز','Reserved','wait'],disabled:['موقوف','Disabled','bad']};
function accStatus(st,ar){const m=ACC_ST[st];return '<span class="acp-st acp-'+(m?m[2]:'muted')+'">'+accountEsc(m?(ar?m[0]:m[1]):(st||'—'))+'</span>';}
function accountDashboardShell(me,ar){
  const name=me?.username||accountSession.username||'';
  const ini=String(name).trim().charAt(0).toUpperCase()||'?';
  const tab=(v,ic,a,e)=>'<button type="button" class="md-card" data-view="'+v+'" onclick="showDashboardView(\''+v+'\')"><span class="md-ic">'+ic+'</span><b>'+(ar?a:e)+'</b><em class="acp-n" data-n="'+v+'"></em></button>';
  return '<div class="acp-dash"><div class="acp-hero">'
    +'<div class="acp-av">'+accountEsc(ini)+'</div>'
    +'<div class="acp-id"><b>'+accountEsc(name)+'</b><small dir="ltr">'+accountEsc(me?.email||'')+'</small></div>'
    +'<div class="acp-bal"><small>'+accountText('الرصيد','Balance')+'</small><b>'+accMoney(me?.balance,ar)+'</b></div>'
    +'</div>'
    +'<div class="md-cards acp-tabs" id="accNav">'
    +tab('orders','🧾','الطلبات','Orders')+tab('subs','🔁','الاشتراكات','Subs')+tab('codes','🔑','الأكواد','Codes')+tab('balance','💰','الرصيد','Balance')
    +'</div>'
    +'<div id="dashboardBody"></div>'
    +'<div id="accTg">'+accTgCard(me,ar)+'</div>'
    +'<div class="acp-menu">'
    +'<button type="button" onclick="beginPasswordRecovery()"><span>🔒</span><b>'+accountText('تغيير كلمة المرور','Change password')+'</b><i>›</i></button>'
    +'<a href="'+accountEsc(customerSupportUrl(accountText('مرحبًا، أحتاج مساعدة في حسابي. اسم المستخدم: ','Hello, I need help with my account. Username: ')+accountSession.username))+'" target="_blank" rel="noopener noreferrer"><span>💬</span><b>'+accountText('الدعم عبر واتساب','Support on WhatsApp')+'</b><i>›</i></a>'
    +'<button type="button" class="acp-out" onclick="signOutAccount()"><span>⎋</span><b>'+accountText('تسجيل الخروج','Sign out')+'</b></button>'
    +'</div></div>';
}
function accountFillCounts(){
  const d=window.customerDashboard||{};
  const n={orders:(d.orders||[]).length,subs:accRentals(d).filter(x=>x.end>Date.now()).length,codes:(d.codes||[]).length,balance:0};
  document.querySelectorAll('#accNav .acp-n').forEach(e=>{const v=n[e.dataset.n]||0;e.textContent=v>99?'99+':v;e.hidden=!v;});
  const cb=document.querySelector('#accNav [data-view="codes"]');if(cb)cb.hidden=!n.codes; // nobody has codes yet: no empty tab
}
function accEmpty(ic,txt){return '<div class="acp-empty"><span>'+ic+'</span><p>'+txt+'</p></div>';}
function customerSupportUrl(message){return 'https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(message);}
async function copyCustomerCode(button){
  const code=button?.dataset.code||'';
  if(!code)return;
  let copied=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(code);copied=true;}}catch{}
  if(!copied){
    const field=document.createElement('textarea');
    field.value=code;
    field.setAttribute('readonly','');
    field.style.position='fixed';
    field.style.opacity='0';
    document.body.appendChild(field);
    field.select();
    try{copied=document.execCommand('copy');}catch{}
    field.remove();
  }
  toast(copied?accountText('تم نسخ الكود','Code copied'):accountText('تعذر النسخ؛ حدد الكود وانسخه يدويًا.','Copy failed; select and copy the code manually.'));
}
function customerOrderMarkup(order,ar){
  const id=order.order_id||order.id||'—';
  const again=!accIsOpen(order);
  return '<div class="acp-item acp-ord" data-oid="'+accountEsc(id)+'" onclick="accToggleOrder(this,event)">'
    +'<span class="og-logo">'+accToolLogo(order.tool)+'</span>'
    +'<div class="acp-main"><b>'+accountEsc(order.tool||'—')+'</b>'
    +'<small>'+accountEsc(accPlan(order.tool,order.plan,ar))+(order.payment_method?' · '+accountEsc(order.payment_method):'')+'</small>'
    +'<small class="acp-meta"><bdi dir="ltr">'+accountEsc(id)+'</bdi> · '+accountDate(order.created_at)+'</small></div>'
    +'<div class="acp-side"><b>'+accMoney(order.price,ar)+'</b>'+accStatus(order.status,ar)+'</div>'
    +(again?accAgainBtn(order,'acp-again',accountText('🔁 اطلب تاني','🔁 Order again')):'')
    +'<i class="acp-chev" aria-hidden="true">⌄</i>'
    +customerOrderDetails(order,ar,id)
    +'</div>';
}
// tap an order: progress, copyable order number and (once the owner sends them) the activation details
const ordCopy=(v,ar)=>'<button type="button" class="acp-copy" data-copy="'+accountEsc(v)+'" onclick="accCopyBtn(this,event)">'+(ar?'نسخ':'Copy')+'</button>';
const ordRow=(label,v,ltr,ar)=>'<div class="ord-row"><span>'+label+'</span><b'+(ltr?' dir="ltr"':'')+'>'+accountEsc(v)+'</b>'+ordCopy(v,ar)+'</div>';
function ordTrack(order,ar){
  const T=(a,e)=>ar?a:e;
  const steps=[['pending',T('اتبعت','Sent')],['paid',T('الدفع اتأكد','Paid')],['processing',T('جاري التنفيذ','In progress')],['completed',T('اتسلّم','Delivered')]];
  const st=order.status,idx=st==='completed'?steps.length:Math.max(0,steps.findIndex(s=>s[0]===st)); // completed: every step done
  if(st==='cancelled'||st==='refunded')return '<div class="ord-closed">'+(st==='refunded'?T('↩️ الطلب ده اتردّ','↩️ This order was refunded'):T('✖️ الطلب ده اتلغى','✖️ This order was cancelled'))+(order.close_reason?'<br><small>'+T('السبب: ','Reason: ')+accountEsc(order.close_reason)+'</small>':'')+'</div>';
  return '<div class="ord-steps">'+steps.map((s,i)=>'<div class="os'+(i<idx?' done':i===idx?' now':'')+'"><i>'+(i<idx?'✓':i+1)+'</i><span>'+s[1]+'</span></div>').join('')+'</div>';
}
// the details the customer gets: user name and password, or whatever text the service gives
function ordDelivery(order,ar){
  const T=(a,e)=>ar?a:e,d=order.delivery&&typeof order.delivery==='object'?order.delivery:null;
  if(!d||!(d.user||d.pass||d.note))return '';
  return '<div class="ord-dlv"><div class="ord-dlv-h">🔑 '+T('بيانات التفعيل','Activation details')+'</div>'
    +(d.user?ordRow(T('اليوزر','Username'),d.user,true,ar):'')
    +(d.pass?ordRow(T('الباسورد','Password'),d.pass,true,ar):'')
    +(d.note?'<div class="ord-note">'+accountEsc(d.note)+ordCopy(d.note,ar)+'</div>':'')+'</div>';
}
function customerOrderDetails(order,ar,id){
  const T=(a,e)=>ar?a:e,st=order.status;
  const dlv=ordDelivery(order,ar)||(st==='paid'||st==='processing'?'<div class="ord-wait">⏳ '+T('بيانات التفعيل هتظهر هنا أول ما تجهز','Your activation details will appear here once ready')+'</div>':'');
  return '<div class="acp-more">'+ordTrack(order,ar)
    +ordRow(T('رقم الطلب','Order no.'),id,true,ar)
    +'<div class="ord-row"><span>'+T('التاريخ','Date')+'</span><b>'+accountDate(order.created_at)+'</b></div>'
    +dlv+(accIsOpen(order)?'':accAgainBtn(order,'acp-act acp-again2',accountText('🔁 اطلب تاني','🔁 Order again')))+'</div>';
}
function accToggleOrder(el,e){if(e&&e.target.closest&&e.target.closest('.acp-more'))return;el.classList.toggle('open');}
function accCopyBtn(btn,e){
  if(e)e.stopPropagation();
  const v=btn.dataset.copy||'';const done=()=>{btn.classList.add('ok');btn.textContent=currentLang==='ar'?'اتنسخ ✓':'Copied ✓';setTimeout(()=>{btn.classList.remove('ok');btn.textContent=currentLang==='ar'?'نسخ':'Copy';},1500);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(done,()=>fallbackCopy(v,done));else fallbackCopy(v,done);
}
function customerCodeMarkup(code,ar){
  return '<div class="acp-item acp-wrap">'
    +'<span class="og-logo">'+accToolLogo(code.tool)+'</span>'
    +'<div class="acp-main"><b>'+accountEsc(code.tool||'—')+'</b>'
    +'<small>'+accountEsc(accPlan(code.tool,code.plan,ar)||'—')+(code.used_at?' · '+accountDate(code.used_at):'')+'</small></div>'
    +'<div class="acp-side">'+accStatus(code.status,ar)+'</div>'
    +'<div class="acp-code"><code dir="ltr">'+accountEsc(code.code||'')+'</code><button type="button" data-code="'+accountEsc(code.code||'')+'" onclick="copyCustomerCode(this)">'+accountText('نسخ','Copy')+'</button></div>'
    +'</div>';
}
function showDashboardView(view){
  if(!['orders','subs','codes','balance'].includes(view))view='orders';
  if(view==='codes'&&!(window.customerDashboard?.codes||[]).length)view='orders';
  window._accView=view;
  document.querySelectorAll('#accNav button[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view===view));
  const root=document.getElementById('dashboardBody');if(!root)return;
  const d=window.customerDashboard||{},ar=currentLang==='ar';
  let html='';
  if(view==='orders')html=(d.orders||[]).map(o=>customerOrderMarkup(o,ar)).join('')||accEmpty('🧾',accountText('لسه ما عملتش طلبات','No orders yet'));
  else if(view==='subs')html=accRentals(d).map(x=>accRentalMarkup(x,ar)).join('')||accEmpty('🔁',accountText('أول ما طلبك يتسلّم هتشوف هنا فاضلك قد إيه','Once an order is delivered you will see here how long is left'));
  else if(view==='codes')html=(d.codes||[]).map(c=>customerCodeMarkup(c,ar)).join('')||accEmpty('🔑',accountText('لا توجد أكواد مرتبطة بحسابك','No codes are linked to this account'));
  else html=(d.ledger||[]).map(x=>{const a=Number(x.amount||0);return '<div class="acp-item"><span class="acp-led'+(a<0?' neg':'')+'">'+(a<0?'−':'+')+'</span><div class="acp-main"><b>'+accountEsc(x.note||x.entry_type||'—')+'</b><small class="acp-meta">'+accountEsc(({credit:accountText('إضافة رصيد','Top-up'),debit:accountText('خصم من الإدارة','Deduction'),purchase:accountText('دفع طلب','Order payment'),refund:accountText('رجوع رصيد','Refund')})[x.entry_type]||x.entry_type||'')+' · '+accountDate(x.created_at)+'</small></div><div class="acp-side"><b class="'+(a<0?'acp-neg':'acp-pos')+'"><bdi dir="ltr">'+(a<0?'-':'+')+Math.abs(a).toLocaleString('en-US')+'</bdi><small>'+(ar?' ج.م':' EGP')+'</small></b></div></div>';}).join('')||accEmpty('💰',accountText('لا توجد حركات على الرصيد','No balance activity'));
  root.innerHTML=(view==='balance'?'<div id="tuBox" class="tu-box">'+tuBox(ar)+'</div>':'')+'<div class="acp-list">'+html+'</div>';
  if(view==='balance')tuLoad();
  root.querySelectorAll('.og-logo img').forEach(im=>{const it=im.closest('.acp-item');if(it&&typeof logoHue==='function')logoHue(im.getAttribute('src')).then(h=>{if(h!=null)it.style.setProperty('--tc','hsl('+h+' 85% 58%)');});});
}
// ---------- balance top-up ----------
// How much, from which wallet and from which number. The database adds the money when the transfer's message arrives and matches; this page only asks and shows it.
let tuI=null,tuOpen=false,tuA='',tuM='',tuS='',tuBusy=false,tuT=0,tuAsk='';
const TU_PAY=[['vodafone_cash','فودافون كاش','Vodafone Cash'],['instapay','إنستاباي','InstaPay']];
const TU_ERR={topup_amount:['المبلغ لازم يكون رقم صحيح جوه الحدود.','The amount must be a whole number within the limits.'],topup_sender:['بيانات اللي حوّلت منه مش صحيحة.','The sender details are not correct.'],topup_busy:['عندك 3 طلبات شحن مستنيين. كمّلهم أو الغي واحد الأول.','You have 3 waiting top-ups. Finish or cancel one first.'],topup_limit:['وصلت لأقصى عدد طلبات شحن النهارده. كلمنا لو محتاج مساعدة.','You reached the top-up limit for today. Contact us if you need help.'],topup_off:['الشحن واقف دلوقتي، جرّب بعد شوية.','Top-up is closed right now, try again later.'],maintenance:['المتجر بيتحدّث دلوقتي، جرّب بعد شوية.','The store is being updated, try again shortly.'],topup_account:['كمّل بيانات حسابك الأول.','Complete your account first.']};
async function tuCall(name,args){
  const ask=t=>fetch(ACCOUNT_SB_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:ACCOUNT_SB_KEY,'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(args||{})});
  let r=await ask(accountSession.access_token);
  if(r.status===401){const t=await accountToken();if(!t)throw new Error('');r=await ask(t);}
  const d=await r.json().catch(()=>null);if(!r.ok)throw new Error(d&&d.message||'');return d;
}
const tuWait=()=>((tuI&&tuI.list)||[]).filter(t=>t.status==='pending');
async function tuLoad(){
  clearTimeout(tuT);if(!accountSession)return;const who=accountSession.user_id;
  if(!document.hidden){try{
    const was=tuI,d=await tuCall('topup_info');if(!accountSession||accountSession.user_id!==who)return;
    tuI=d;
    if(d&&JSON.stringify(was)!==JSON.stringify(d)){
      const got=was?d.list.filter(t=>t.status!=='pending'&&(was.list.find(w=>w.id===t.id)||{}).status==='pending'):[];
      const paid=got.filter(t=>t.status==='paid'),no=got.find(t=>t.status==='rejected');
      if(paid.length){myBal=Number(d.balance)||0;try{loadSuccessSound();playSuccess();}catch(e){}toast('💰 '+accountText('اتضاف '+fmtEgp(paid.reduce((n,t)=>n+Number(t.credited),0))+' ج.م لرصيدك',fmtEgp(paid.reduce((n,t)=>n+Number(t.credited),0))+' EGP added to your balance'),true);
        try{accApply(await accFetch(accountSession.access_token));}catch(e){}}
      else if(no)toast(accountText('طلب الشحن ما اتأكدش، السبب في صفحة الرصيد','The top-up was not confirmed, see the reason in Balance'));
      if(!(tuOpen&&was))tuDraw();
    }
  }catch(e){}}
  if(tuWait().length)tuT=setTimeout(tuLoad,window._accView==='balance'&&document.getElementById('tuBox')?6000:20000);
}
function tuDraw(){const b=document.getElementById('tuBox');if(b)b.innerHTML=tuBox(currentLang==='ar');}
function tuBox(ar){
  if(!tuI)return '';
  const T=(a,e)=>ar?a:e,cur=T(' ج.م',' EGP'),nm=m=>{const p=TU_PAY.find(x=>x[0]===m);return p?T(p[1],p[2]):m;};
  let h=tuOpen&&tuI.on?tuForm(ar):tuI.on?'<button type="button" class="tu-open" onclick="tuShow(true)"><span>＋</span>'+T('اشحن رصيد','Top up')+'</button>':'';
  tuI.list.forEach(t=>{
    if(t.status==='pending'){const late=Date.now()-Date.parse(t.at)>10*60000;
      h+='<div class="tu-card tu-wait"><div class="tu-top"><i class="od-spin"></i><div><b>'+T('مستنيين رسالة التحويل','Waiting for your transfer')+'</b><small><bdi>'+fmtEgp(t.amount)+cur+'</bdi> · '+nm(t.method)+' · '+T('من','from')+' <bdi dir="ltr">'+accountEsc(t.sender)+'</bdi></small></div></div>'
        +'<p>'+(late?T('اتأخر شوية، ووصل عندنا تنبيه وهنراجعه بنفسنا. لو حوّلت مبلغ مختلف أو من رقم تاني كلمنا.','This is taking longer than usual; we were notified and will check it ourselves. If the amount or the number was different, contact us.'):T('أول ما التحويل يوصل، الرصيد هيتضاف لوحده. تقدر تقفل الصفحة عادي.','The balance is added by itself once the transfer arrives. You can close this page.'))+'</p>'
        +'<div class="tu-acts"><button type="button" onclick="tuCopy('+_js(t.code)+')"><bdi dir="ltr">'+accountEsc(t.code)+'</bdi> 📋</button><a href="'+accountEsc(customerSupportUrl(T('مرحبًا، حوّلت شحن رصيد ولسه ما اتضافش. رقم الطلب: ','Hello, I sent a balance top-up that has not been added yet. Request: ')+t.code+' - '+t.amount+' EGP'))+'" target="_blank" rel="noopener noreferrer">'+T('كلمنا','Contact us')+'</a><button type="button" class="tu-x" onclick="tuCancel('+_js(t.id)+')">'+(tuAsk===t.id?T('أيوه، ما حوّلتش','Yes, I sent nothing'):T('إلغاء','Cancel'))+'</button></div></div>';}
    else if((t.status==='rejected'||t.status==='expired')&&Date.now()-Date.parse(t.done)<3*864e5)
      h+='<div class="tu-card tu-no"><b>'+(t.status==='rejected'?T('شحن '+fmtEgp(t.amount)+' ج.م ما اتأكدش','Top-up of '+fmtEgp(t.amount)+' EGP was not confirmed'):T('شحن '+fmtEgp(t.amount)+' ج.م انتهى وقته','Top-up of '+fmtEgp(t.amount)+' EGP timed out'))+'</b><small>'+accountEsc(t.note||T('ما وصلناش تحويل مطابق.','No matching transfer arrived.'))+' · '+T('لو حوّلت فعلًا كلمنا ومعاك رقم','If you did transfer, contact us with')+' <bdi dir="ltr">'+accountEsc(t.code)+'</bdi></small></div>';});
  return h;
}
const tuNum=()=>{const v=latinDigits(tuA).trim();return /^\d{1,6}$/.test(v)?Number(v):NaN;};
const tuFits=()=>{const n=tuNum();return n>=tuI.min&&n<=tuI.max;};
function tuForm(ar){
  const T=(a,e)=>ar?a:e;
  return '<div class="tu-card tu-form"><div class="tu-head"><b>'+T('اشحن رصيد','Top up')+'</b><button type="button" class="tu-close" aria-label="'+T('قفل','Close')+'" onclick="tuShow(false)">×</button></div>'
    +'<label class="tu-l" for="tuAmt">'+T('المبلغ','Amount')+'</label><div class="tu-amts">'+[50,100,200,500,1000].filter(v=>v>=tuI.min&&v<=tuI.max).map(v=>'<button type="button" data-v="'+v+'" class="'+(tuNum()===v?'on':'')+'" onclick="tuAmt('+v+')">'+fmtEgp(v)+'</button>').join('')+'</div>'
    +'<div class="tu-in"><input id="tuAmt" inputmode="numeric" dir="ltr" maxlength="6" autocomplete="off" value="'+accountEsc(tuA)+'" placeholder="'+T('أو اكتب مبلغ تاني','or type another amount')+'" oninput="tuAmt(this.value,1)"><span>'+T('ج.م','EGP')+'</span></div><small class="tu-err" id="tuE1" role="alert"></small>'
    +'<span class="tu-l">'+T('هتحوّل بإيه؟','How will you pay?')+'</span><div class="tu-ms">'+TU_PAY.map(p=>'<button type="button" data-m="'+p[0]+'" class="'+(tuM===p[0]?'on':'')+'" onclick="tuPick(\''+p[0]+'\')"><img src="img/pay/'+p[0]+'.png" alt="" width="34" height="34"><b>'+T(p[1],p[2])+'</b></button>').join('')+'</div>'
    +'<div id="tuPay">'+tuPay(ar)+'</div></div>';
}
function tuPay(ar){
  if(!tuM||!tuFits())return '';
  const T=(a,e)=>ar?a:e,vf=tuM==='vodafone_cash',no=PAY_COPY[tuM],who=((ar?PAY_INFO:PAY_INFO_EN)[tuM].split('\n')[1]||'').replace(/^[^:]*:\s*/,''),n=tuNum();
  const row=(l,v,c,cls)=>'<div class="info-row'+(cls||'')+'"><span class="info-label">'+l+'</span><span class="info-value">'+v+'</span>'+(c?'<button type="button" class="copy-ic" onclick="tuCopy(\''+c+'\')" aria-label="'+T('نسخ','Copy')+'">📋</button>':'')+'</div>';
  return '<span class="tu-l">'+T('حوّل المبلغ ده بالظبط','Send exactly this amount')+'</span><div class="tu-to">'+row(T('على رقم','To'),no,no)+row(T('الاسم','Name'),accountEsc(who))+row(T('المبلغ','Amount'),'<bdi dir="'+(ar?'rtl':'ltr')+'">'+fmtEgp(n)+T(' ج.م',' EGP')+'</bdi>',String(n),' amt-row')+'</div>'
    +'<label class="tu-l" for="tuFrom">'+(vf?T('الرقم اللي حوّلت منه','The number you sent from'):T('يوزر إنستاباي اللي حوّلت منه','The InstaPay username you sent from'))+'</label><div class="tu-in"><input id="tuFrom" dir="ltr" autocomplete="off" maxlength="60"'+(vf?' inputmode="tel" placeholder="01xxxxxxxxx"':' placeholder="username@instapay"')+' value="'+accountEsc(tuS)+'" oninput="tuS=this.value;document.getElementById(\'tuE2\').textContent=\'\'"></div><small class="tu-err" id="tuE2" role="alert"></small>'
    +'<button type="button" class="tu-go" id="tuGo" onclick="tuSend(this)">'+T('حوّلت، أكّد الشحن','I sent it, confirm')+'</button>'
    +'<p class="tu-note">'+T('لو المبلغ أو الرقم اختلف، الشحن بيستنى مراجعتنا. الرصيد للشراء من المتجر بس ومش بيترد كاش.','If the amount or the number differs, the top-up waits for our review. The balance is for buying from the store only and is not refunded in cash.')+'</p>';
}
function tuShow(on){tuOpen=on;if(!on){tuA='';tuM='';tuS='';}tuDraw();if(on)document.getElementById('tuBox').scrollIntoView({block:'nearest',behavior:'smooth'});}
function tuPayDraw(){const b=document.getElementById('tuPay');if(b)b.innerHTML=tuPay(currentLang==='ar');}
function tuAmt(v,typed){
  tuA=String(v);const i=document.getElementById('tuAmt'),e=document.getElementById('tuE1');if(!typed)i.value=tuA;
  document.querySelectorAll('.tu-amts button').forEach(b=>b.classList.toggle('on',Number(b.dataset.v)===tuNum()));
  e.textContent=tuA.trim()&&!tuFits()?accountText('من '+fmtEgp(tuI.min)+' لـ '+fmtEgp(tuI.max)+' ج.م، من غير كسور','From '+fmtEgp(tuI.min)+' to '+fmtEgp(tuI.max)+' EGP, whole numbers'):'';tuPayDraw();
}
function tuPick(m){
  if(tuM!==m){tuM=m;const old=tuI.list.find(t=>t.method===m);tuS=old?old.sender:'';}
  document.querySelectorAll('.tu-ms button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));tuPayDraw();
  if(!tuFits()){const i=document.getElementById('tuAmt');if(!tuA.trim())document.getElementById('tuE1').textContent=accountText('اكتب المبلغ الأول','Enter the amount first');i.focus();}
}
function tuCopy(v){const ok=()=>toast(accountText('اتنسخ ✓','Copied ✓'));if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(ok,()=>fallbackCopy(v,ok));else fallbackCopy(v,ok);}
async function tuSend(b){
  if(tuBusy)return;const vf=tuM==='vodafone_cash',v=vf?egPhone(tuS):latinDigits(tuS).trim(),e=document.getElementById('tuE2');
  if(vf?!/^01[0125]\d{8}$/.test(v):!/^[a-z0-9._-]{3,40}(@instapay)?$/i.test(v)){e.textContent=vf?accountText('اكتب رقم موبايل صحيح من 11 رقم','Enter a correct 11-digit mobile number'):accountText('اكتب اليوزر زي ما هو في إنستاباي، بالإنجليزي','Enter the username as it is in InstaPay');document.getElementById('tuFrom').focus();return;}
  tuBusy=true;b.disabled=true;b.textContent=accountText('جاري التسجيل...','Saving...');
  try{await tuCall('topup_start',{p_amount:tuNum(),p_method:tuM,p_sender:v});tuOpen=false;tuA=tuM=tuS='';await tuLoad();tuDraw();const x=document.querySelector('#tuBox .tu-wait');if(x)x.scrollIntoView({block:'nearest',behavior:'smooth'});}
  catch(x){const m=TU_ERR[x.message];e.textContent=m?accountText(m[0],m[1]):accountText('ما اتسجلش، جرّب تاني.','Not saved, try again.');if(b.isConnected){b.disabled=false;b.textContent=accountText('حوّلت، أكّد الشحن','I sent it, confirm');}}
  finally{tuBusy=false;}
}
async function tuCancel(id){
  if(tuAsk!==id){tuAsk=id;tuDraw();setTimeout(()=>{if(tuAsk===id){tuAsk='';tuDraw();}},5000);return;}
  tuAsk='';try{await tuCall('topup_cancel',{p_id:id});}catch(e){toast(accountText('ما اتلغاش، جرّب تاني','Not cancelled, try again'));}
  await tuLoad();tuDraw();
}
function beginPasswordRecovery(){const p=window.customerDashboard?.profile;accountEmail=p?.email||'';accountMode='recovery';accountOtpReady=false;accountSession=null;clearAccountSavedSession();renderAccountButton();renderAccount();const em=document.getElementById('acEmail');if(em)em.value=accountEmail;}
function signOutAccount(close=true){if(accountSession?.access_token)fetch(ACCOUNT_SB_URL+'/auth/v1/logout',{method:'POST',headers:{apikey:ACCOUNT_SB_KEY,Authorization:'Bearer '+accountSession.access_token}}).catch(()=>{});accountSession=null;tuI=null;tuOpen=false;tuA=tuM=tuS='';clearTimeout(tuT);clearAccountSavedSession();renderAccountButton();if(close)closeAccount();else if(document.getElementById('accountOverlay')?.classList.contains('on'))renderAccount();}
function accountRememberMe(){return localStorage.getItem('alalmie_remember_account')==='1';}
function saveAccountSession(session,remember){localStorage.removeItem('alalmie_account_session');sessionStorage.removeItem('alalmie_account_session');localStorage.setItem('alalmie_remember_account',remember?'1':'0');(remember?localStorage:sessionStorage).setItem('alalmie_account_session',JSON.stringify(session));}
function clearAccountSavedSession(){localStorage.removeItem('alalmie_account_session');sessionStorage.removeItem('alalmie_account_session');localStorage.removeItem('alalmie_remember_account');}
function restoreAccountSession(){try{const key='alalmie_account_session',remember=localStorage.getItem('alalmie_remember_account');let raw=(remember==='1'?localStorage:sessionStorage).getItem(key);if(!raw&&remember===null&&localStorage.getItem(key)){raw=localStorage.getItem(key);localStorage.setItem('alalmie_remember_account','1');}const x=JSON.parse(raw||'null');accountSession=x&&x.access_token&&x.refresh_token?x:null;}catch{accountSession=null;}renderAccountButton();}
restoreAccountSession();
// signed in: renew the session once, then re-ask the pause status, so the admin's own account is never shown the pause screen
if(accountSession)accountToken().then(function(){if(window.__mntCheck)window.__mntCheck();}).catch(function(){});

// WhatsApp FAB toggle
function toggleWaMenu(){
  const f=document.querySelector('.wa-fab');if(!f)return;
  const open=f.classList.toggle('is-open');
  document.getElementById('waScrim')?.classList.toggle('on',open);
  f.querySelector('.wa-fab-btn')?.setAttribute('aria-expanded',open);
  const nav=document.querySelector('.store-bottom-nav'),contact=document.querySelector('.store-nav-contact');
  nav?.classList.toggle('contact-open',open);contact?.setAttribute('aria-expanded',String(open));
  closeStoreSocial();
}
function closeWaMenu(){
  const f=document.querySelector('.wa-fab');f?.classList.remove('is-open');
  document.getElementById('waScrim')?.classList.remove('on');
  document.querySelector('.store-bottom-nav')?.classList.remove('contact-open');
  document.querySelector('.store-nav-contact')?.setAttribute('aria-expanded','false');
}
document.addEventListener('click',function(e){
  if(!e.target.closest('.wa-fab')&&!e.target.closest('.store-nav-contact')) closeWaMenu();
});

// === SITE VIEW COUNTER (server-side via Supabase) ===
(function(){
  const el=document.getElementById('viewCounter');
  if(!el)return;
  const lbl=document.getElementById('vcLabel');
  const num=document.getElementById('vcNum');
  if(lbl)lbl.textContent=currentLang==='ar'?'مشاهدات الموقع':'Site views';
  fetch(SB_URL+'/rest/v1/rpc/increment_views',{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json'},body:'{}'})
    .then(function(r){return r.ok?r.json():null;})
    .then(function(count){
      if(count!=null){
        num.textContent=Number(count).toLocaleString('en-US');
        el.classList.add('on');
      }
    }).catch(function(){});
})();

// === OFFLINE / ONLINE INDICATOR ===
window.addEventListener('offline',function(){
  toast(currentLang==='ar'?'انت مش متصل بالإنترنت':'You are offline','offline');
});
window.addEventListener('online',function(){
  toast(currentLang==='ar'?'تم الاتصال بالإنترنت':'Back online',true);
});

// === SHARE / INVITE FRIENDS ===
function shareSite(){
  const url=new URL('./',location.href).href;
  const title=currentLang==='ar'?'العالمي Store — أدوات السوفت وير':'Alalmie Store — Software Tools';
  const text=currentLang==='ar'?'جرب متجر العالمي — أدوات سوفت وير وتفعيل فوري بأسعار مميزة':'Check out Alalmie Store — software tools with instant activation at great prices';
  if(navigator.share){
    navigator.share({title:title,text:text,url:url}).catch(function(){});
  }else{
    navigator.clipboard.writeText(text+'\n'+url).then(function(){
      toast(currentLang==='ar'?'✓ تم نسخ رابط الموقع':'✓ Link copied');
    }).catch(function(){
      toast(currentLang==='ar'?'انسخ الرابط: '+url:'Copy the link: '+url);
    });
  }
}


// ===================== phone Back button for every screen =====================
// Each menu / screen that opens adds a history entry that remembers which screens are open
// (state.L) and the account step (state.m). Back = go to the previous entry = close what is no
// longer listed / restore the previous account step. On the home screen, the first Back shows
// "press Back again to exit" and only the second one leaves the site.
const LAYERS=[
  {name:'search', isOpen:()=>document.getElementById('searchWrap')?.classList.contains('open'), close:()=>_origLayer.closeSearch(false)},
  {name:'social', isOpen:()=>document.getElementById('storeSocialMenu')?.classList.contains('open'), close:()=>_origLayer.closeStoreSocial()},
  {name:'wa', isOpen:()=>document.querySelector('.wa-fab')?.classList.contains('is-open'), close:()=>_origLayer.closeWaMenu()},
  {name:'help', isOpen:()=>document.getElementById('helpOverlay')?.classList.contains('on'), close:()=>_origLayer.closeHelp()},
  {name:'offers', isOpen:()=>document.getElementById('offersPage')?.classList.contains('on'), close:()=>_origLayer.closeOffers()},
  {name:'account', isOpen:()=>document.getElementById('accountOverlay')?.classList.contains('on'), close:()=>_origLayer.closeAccount()},
  {name:'device', isOpen:()=>document.getElementById('devSheet')?.classList.contains('on'), close:()=>_origLayer.closeDevice()}
];
const _origLayer={};
let _layerFromPop=false,_ignorePop=0,_navBusy=null,_navBusyRes=null,_guardOn=false,_exitArmed=false;
function _stateLayers(){return (history.state&&history.state.L)||[];}
function _navPush(state){
  const go=()=>{try{history.pushState(state,'');}catch(e){}};
  if(_navBusy)_navBusy.then(go);else go();
}
function _navBack(n){
  n=n||1;
  _ignorePop++;
  _navBusy=new Promise(r=>{_navBusyRes=r;});
  setTimeout(()=>{if(_navBusyRes){_ignorePop=Math.max(0,_ignorePop-1);_navBusyRes();_navBusyRes=null;_navBusy=null;}},700); // safety
  history.go(-n);
}
function _layerOpened(name){
  if(_layerFromPop)return;
  const L=_stateLayers();
  if(L.includes(name))return;
  _navPush({L:L.concat(name),m:accountMode,ad:0});
}
function _layerClosed(name){
  if(_layerFromPop)return;
  const L=_stateLayers();
  if(!L.includes(name))return;
  if(L[L.length-1]===name){
    // also drop the account steps that were pushed on top of the account screen
    _navBack(name==='account'?((history.state&&history.state.ad)||0)+1:1);
  }else{
    try{history.replaceState(Object.assign({},history.state,{L:L.filter(x=>x!==name)}),'');}catch(e){}
  }
}
function layerPop(e){
  if(_ignorePop>0){
    _ignorePop--;
    if(_navBusyRes){_navBusyRes();_navBusyRes=null;_navBusy=null;}
    // a close + Back can land on an older account step: sync the step quietly
    return true;
  }
  if(tmSilent)return false;                         // the tool popup is rewinding its own steps
  const st=e.state||{};
  const want=st.L||[];
  let did=false;
  _layerFromPop=true;
  try{
    LAYERS.slice().reverse().forEach(l=>{if(l.isOpen()&&!want.includes(l.name)){l.close();did=true;}});
    if(want.includes('account')&&st.m&&st.m!==accountMode&&document.getElementById('accountOverlay')?.classList.contains('on')){
      _origLayer.showAccountMode(st.m);did=true;
    }
  }finally{_layerFromPop=false;}
  if(did)return true;
  if(st.tm||selectedTool)return false;            // the tool popup has its own steps
  if(st.g)return true;                              // landed on the guard: nothing to do
  // landed below the guard on the home screen -> warn once, next Back leaves
  _guardOn=false;_exitArmed=true;
  toast(currentLang==='ar'?'اضغط رجوع مرة تانية للخروج':'Press Back again to exit');
  setTimeout(()=>{_exitArmed=false;},2500);
  return true;
}
// the guard entry is added after the first touch (browsers ignore entries added without one)
function _armGuard(){
  if(_guardOn||_exitArmed)return;
  if(history.state&&(history.state.L||history.state.tm||history.state.g)){_guardOn=true;return;}
  try{history.pushState({g:1},'');_guardOn=true;}catch(e){}
}
document.addEventListener('pointerdown',_armGuard,true);

(function wrapLayers(){
  const wrapOpen=(fn,name,check)=>{const o=window[fn];if(typeof o!=='function')return;_origLayer[fn]=o;
    window[fn]=function(){_armGuard();const r=o.apply(this,arguments);if(!check||check())_layerOpened(name);return r;};};
  const wrapClose=(fn,name)=>{const o=window[fn];if(typeof o!=='function')return;_origLayer[fn]=o;
    window[fn]=function(){const was=LAYERS.find(l=>l.name===name).isOpen();const r=o.apply(this,arguments);if(was)_layerClosed(name);return r;};};
  const wrapToggle=(fn,name)=>{const o=window[fn];if(typeof o!=='function')return;_origLayer[fn]=o;
    window[fn]=function(){_armGuard();const L=LAYERS.find(l=>l.name===name);const was=L.isOpen();const r=o.apply(this,arguments);const now=L.isOpen();
      if(!was&&now)_layerOpened(name);else if(was&&!now)_layerClosed(name);return r;};};
  wrapOpen('openSearch','search');           wrapClose('closeSearch','search');
  wrapToggle('toggleStoreSocial','social');  wrapClose('closeStoreSocial','social');
  wrapToggle('toggleWaMenu','wa');           wrapClose('closeWaMenu','wa');
  wrapOpen('openHelp','help');               wrapClose('closeHelp','help');
  wrapOpen('openOffers','offers');           wrapClose('closeOffers','offers');
  wrapOpen('openAccount','account');         wrapClose('closeAccount','account');
  wrapOpen('openDevice','device',()=>document.getElementById('devSheet')?.classList.contains('on')); wrapClose('closeDevice','device');
  // account steps (home -> sign in -> register / track ...)
  const sam=window.showAccountMode;_origLayer.showAccountMode=sam;
  window.showAccountMode=function(mode){
    const open=document.getElementById('accountOverlay')?.classList.contains('on');
    const prev=accountMode;
    const r=sam.apply(this,arguments);
    if(open&&!_layerFromPop&&mode!==prev&&_stateLayers().includes('account')){
      _navPush(Object.assign({},history.state,{m:accountMode,ad:((history.state&&history.state.ad)||0)+1}));
    }
    return r;
  };
})();

/* ===== Pull Cord Lamp — theme toggle ===== */
(function initLamp(){
  const root=document.documentElement;
  const lamp=document.getElementById('lampWidget');
  const bead=document.getElementById('lampBead');
  const hint=document.getElementById('lampHint');
  const flash=document.getElementById('themeFlash');
  if(!lamp||!bead)return;
  let isOn=false,pullY=0,startY=0,dragging=false,skipNextClick=false;

  function setTheme(on,start){
    isOn=on;
    bead.setAttribute('aria-checked',String(on));
    lamp.toggleAttribute('data-on',on);
    root.dataset.theme=on?'light':'dark';
    if(hint)hint.textContent=on?'وضع فاتح':'وضع داكن';
    if(flash&&!start){flash.classList.add('on');setTimeout(()=>flash.classList.remove('on'),200);}
    try{localStorage.setItem('alalmie-theme',on?'light':'dark');}catch(e){}
    if(window._syncAppearanceTheme)window._syncAppearanceTheme(on);
  }

  function animatePull(cb){
    lamp.style.setProperty('--pull','22px');
    lamp.style.setProperty('--cord','.74');
    setTimeout(()=>{lamp.style.setProperty('--pull','0px');lamp.style.setProperty('--cord','.52');if(cb)cb();},180);
  }

  function onStart(e){
    dragging=true;
    startY=(e.touches?e.touches[0].clientY:e.clientY);
    pullY=0;bead.style.transition='none';
    document.addEventListener('mousemove',onMove);
    document.addEventListener('mouseup',onEnd);
    document.addEventListener('touchmove',onMove,{passive:false});
    document.addEventListener('touchend',onEnd);
  }
  function onMove(e){
    if(!dragging)return;
    e.preventDefault();
    const y=(e.touches?e.touches[0].clientY:e.clientY);
    pullY=Math.max(0,Math.min(40,y-startY));
    lamp.style.setProperty('--pull',pullY+'px');
    lamp.style.setProperty('--cord',String((52+pullY)/100));
  }
  function onEnd(){
    if(!dragging)return;
    dragging=false;
    document.removeEventListener('mousemove',onMove);
    document.removeEventListener('mouseup',onEnd);
    document.removeEventListener('touchmove',onMove);
    document.removeEventListener('touchend',onEnd);
    bead.style.transition='';
    const pulled=pullY>16;
    lamp.style.setProperty('--pull','0px');
    lamp.style.setProperty('--cord','.52');
    if(pulled){skipNextClick=true;setTimeout(function(){skipNextClick=false;},400);setTheme(!isOn);if(navigator.vibrate)navigator.vibrate(15);}
    pullY=0;
  }

  bead.addEventListener('mousedown',onStart);
  bead.addEventListener('touchstart',onStart,{passive:true});
  bead.addEventListener('click',function(){if(skipNextClick){skipNextClick=false;return;}animatePull(()=>setTheme(!isOn));});
  bead.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();skipNextClick=true;setTimeout(function(){skipNextClick=false;},400);animatePull(()=>setTheme(!isOn));}});

  var saved=null;try{saved=localStorage.getItem('alalmie-theme');}catch(e){}
  var preferLight=saved?saved==='light':window.matchMedia('(prefers-color-scheme:light)').matches;
  if(preferLight)setTheme(true,true); // index.html has set the same theme before the first paint
  if(!saved)window.matchMedia('(prefers-color-scheme:light)').addEventListener('change',function(e){setTheme(e.matches);});
})();

// === SITE APPEARANCE (loaded from Supabase site_appearance table) ===
(function(){
  var _stored=null;
  var COLOR_VARS=['--bg','--card','--bright','--dim','--blue','--purple','--green','--amber','--red'];

  function isLight(){return document.documentElement.dataset.theme==='light';}

  function applyColors(s){
    var root=document.documentElement;
    if(s.bg_color)root.style.setProperty('--bg',s.bg_color);
    if(s.card_bg)root.style.setProperty('--card',s.card_bg);
    if(s.text_color)root.style.setProperty('--bright',s.text_color);
    if(s.dim_color)root.style.setProperty('--dim',s.dim_color);
    if(s.accent_blue)root.style.setProperty('--blue',s.accent_blue);
    if(s.accent_purple)root.style.setProperty('--purple',s.accent_purple);
    if(s.accent_green)root.style.setProperty('--green',s.accent_green);
    if(s.accent_amber)root.style.setProperty('--amber',s.accent_amber);
    if(s.accent_red)root.style.setProperty('--red',s.accent_red);

    var body=document.body;
    if(s.bg_image){
      body.style.backgroundImage='url('+s.bg_image+')';
      body.style.backgroundSize=s.bg_size||'cover';
      body.style.backgroundPosition='center';
      body.style.backgroundRepeat='no-repeat';
      body.style.backgroundAttachment='fixed';
    }else{
      body.style.backgroundImage='';
    }

    var overlay=document.getElementById('appearance-bg-overlay');
    if(s.bg_image&&(s.bg_blur>0||s.bg_opacity<100)){
      if(!overlay){
        overlay=document.createElement('div');
        overlay.id='appearance-bg-overlay';
        overlay.style.cssText='position:fixed;inset:0;z-index:0;pointer-events:none';
        body.prepend(overlay);
      }
      var filters=[];
      if(s.bg_blur>0)filters.push('blur('+s.bg_blur+'px)');
      overlay.style.backdropFilter=filters.join(' ')||'none';
      overlay.style.webkitBackdropFilter=filters.join(' ')||'none';
      overlay.style.background=s.bg_color?(s.bg_color+Math.round((1-s.bg_opacity/100)*255).toString(16).padStart(2,'0')):'transparent';
    }else if(overlay){
      overlay.remove();
    }

    var nav=document.querySelector('.store-bottom-nav');
    if(nav){
      if(s.nav_bg)nav.style.background=s.nav_bg;
      if(s.nav_border)nav.style.borderColor=s.nav_border;
    }
    var banner=document.querySelector('.offers-banner');
    if(banner&&s.banner_border)banner.style.borderColor=s.banner_border;
  }

  function clearColors(){
    var root=document.documentElement;
    COLOR_VARS.forEach(function(p){root.style.removeProperty(p);});
    document.body.style.backgroundImage='';
    var overlay=document.getElementById('appearance-bg-overlay');
    if(overlay)overlay.remove();
    var nav=document.querySelector('.store-bottom-nav');
    if(nav){nav.style.background='';nav.style.borderColor='';}
    var banner=document.querySelector('.offers-banner');
    if(banner)banner.style.borderColor='';
  }

  function applyLayout(s){
    var root=document.documentElement;
    if(s.card_radius!=null){
      root.style.setProperty('--card-radius',s.card_radius+'px');
      document.querySelectorAll('.tool-card').forEach(function(el){el.style.borderRadius=s.card_radius+'px';});
    }

    if(s.tools_columns){
      var grid=document.querySelector('.tools-grid');
      if(grid){
        // phones only: wider screens keep the 4/5-column layout from styles.css
        root.style.setProperty('--tools-cols',String(s.tools_columns));
        const was=root.dataset.toolsCols;root.dataset.toolsCols=String(s.tools_columns); // styles.css sizes the cards for 3/4 per row
        if(was!==root.dataset.toolsCols&&TOOLS.length)setTimeout(filterToolsBase); // full rows for the new number of columns
        if(s.tools_gap!=null)root.style.setProperty('--tools-gap',s.tools_gap+'px');
      }
    }

    var nav=document.querySelector('.store-bottom-nav');
    if(nav&&s.nav_blur!=null){nav.style.backdropFilter='blur('+s.nav_blur+'px)';nav.style.webkitBackdropFilter='blur('+s.nav_blur+'px)';}

    var banner=document.querySelector('.offers-banner');
    if(banner){
      if(s.banner_show===false)banner.style.display='none';
      else banner.style.display='';
      if(s.banner_radius!=null)banner.style.borderRadius=s.banner_radius+'px';
    }

    var stick=document.querySelector('.stick-bar');
    if(stick&&s.stick_blur>0){
      stick.style.backdropFilter='blur('+s.stick_blur+'px)';
      stick.style.webkitBackdropFilter='blur('+s.stick_blur+'px)';
    }
  }

  function applyAppearance(s){
    if(!s||typeof s!=='object')return;
    _stored=s;
    if(!isLight())applyColors(s);
    applyLayout(s);
  }

  window._syncAppearanceTheme=function(light){
    if(light){clearColors();}
    else if(_stored){applyColors(_stored);}
  };

  window.addEventListener('message',function(e){
    if(e.origin===location.origin&&e.data&&e.data.type==='alalmie_appearance'&&e.data.settings){
      applyAppearance(e.data.settings);
    }
  });

  (async function(){
    try{
      var cache=localStorage.getItem('alalmie_appearance');
      if(cache){try{applyAppearance(JSON.parse(cache));}catch(e){}}
      var r=await fetch(SB_URL+'/rest/v1/site_appearance?id=eq.1&select=settings',{headers:{apikey:SB_KEY}});
      if(!r.ok)return;
      var data=await r.json();
      if(data.length&&data[0].settings&&JSON.stringify(data[0].settings)!==cache){
        localStorage.setItem('alalmie_appearance',JSON.stringify(data[0].settings));
        applyAppearance(data[0].settings);
      }
    }catch(e){console.error('Appearance load:',e);}
  })();

  window._applyAppearance=applyAppearance;
})();

// ===== bottom nav: active tab, live offers count, hide while scrolling down =====
(function(){
  const nav=document.querySelector('.store-bottom-nav');if(!nav)return;
  const items={};nav.querySelectorAll('[data-nav]').forEach(b=>{items[b.dataset.nav]=b;});
  const ind=document.createElement('span');ind.className='nav-ind';ind.setAttribute('aria-hidden','true');nav.appendChild(ind);
  const isOn=id=>{const e=document.getElementById(id);return !!(e&&e.classList.contains('on'));};
  function current(){return isOn('helpOverlay')?'help':isOn('accountOverlay')?'account':isOn('offersPage')?'offers':'tools';}
  function showNav(){nav.classList.remove('nav-hidden');}
  let last='';
  function sync(){
    const cur=current();
    Object.keys(items).forEach(k=>{const on=k===cur;items[k].classList.toggle('active',on);if(on)items[k].setAttribute('aria-current','page');else items[k].removeAttribute('aria-current');});
    const b=items[cur];if(b){ind.style.transform='translateX('+(b.offsetLeft+b.offsetWidth/2-3)+'px)';ind.classList.add('on');}
    if(cur!==last){last=cur;showNav();}
  }
  const mo=new MutationObserver(sync);
  ['offersPage','accountOverlay','helpOverlay'].forEach(id=>{const e=document.getElementById(id);if(e)mo.observe(e,{attributes:true,attributeFilter:['class']});});
  window.addEventListener('resize',sync);
  // language switch flips the bar (RTL/LTR): move the dot with it
  new MutationObserver(()=>requestAnimationFrame(sync)).observe(document.documentElement,{attributes:true,attributeFilter:['dir']});
  window.updateNavOffersCount=function(){
    const el=document.getElementById('navOffersCount');if(!el)return;
    const n=typeof liveOffersByPlan==='function'?liveOffersByPlan().length:0;
    el.textContent=n>9?'9+':String(n);el.hidden=!n;
  };
  let y0=window.scrollY,acc=0;
  window.addEventListener('scroll',function(){
    const y=window.scrollY,dy=y-y0;y0=y;
    if(nav.classList.contains('contact-open')||document.getElementById('storeSocialMenu')?.classList.contains('open')||current()!=='tools'){showNav();acc=0;return;}
    if(y<120){showNav();acc=0;return;}
    acc=(dy>0)===(acc>0)?acc+dy:dy;
    if(acc>24)nav.classList.add('nav-hidden');else if(acc<-16)showNav();
  },{passive:true});
  nav.addEventListener('click',function(e){if(e.target.closest('.store-nav-item')&&navigator.vibrate)try{navigator.vibrate(8);}catch(_){}},true);
  requestAnimationFrame(sync);setTimeout(sync,600);
})();

// saved language (see the note above the intro)
if(currentLang!=='ar'){try{applyLang();}catch(e){console.warn('applyLang at start failed',e);}}

/* bg C: animated "code rain" behind the page — turned off: the neon theme draws its background in CSS (styles.css, NEON CYBER) */
(function(){
  if(true)return;
  var cv=document.createElement('canvas');cv.id='codeRain';cv.setAttribute('aria-hidden','true');
  cv.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:-1;pointer-events:none';
  document.body.prepend(cv);
  var ctx=cv.getContext('2d'),W=0,H=0,dpr=1,FS=15,cols=[],last=0;
  var CH='0123456789ABCDEF<>/{}[]#$%&*+=;:'.split('');
  var WORDS=['ADB','FRP','EDL','BROM','IMEI','FASTBOOT','AT+CGMR','0x7F','UNLOCK','BYPASS','DA','MTK','QCOM','ROOT','FLASH','BOOT','OEM','SPD','UFS','EMMC'];
  function light(){return document.documentElement.dataset.theme==='light';}
  function size(){dpr=Math.min(window.devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    var n=Math.ceil(W/FS);cols=[];for(var i=0;i<n;i++)cols.push(newCol(true));ctx.fillStyle=light()?'#f5f5fa':'#0a0a0f';ctx.fillRect(0,0,W,H);}
  function newCol(start){var w=Math.random()<.18?WORDS[Math.random()*WORDS.length|0]:null;return{y:start?Math.random()*-H:-FS*(Math.random()*20|0),sp:.5+Math.random()*.9,w:w,k:0};}
  function frame(t){requestAnimationFrame(frame);if(document.hidden||t-last<42)return;last=t;
    var L=light();
    ctx.fillStyle=L?'rgba(245,245,250,.14)':'rgba(10,10,15,.12)';ctx.fillRect(0,0,W,H);
    ctx.font='600 '+(FS-2)+'px ui-monospace,Menlo,Consolas,monospace';ctx.textAlign='center';
    for(var i=0;i<cols.length;i++){var c=cols[i],x=i*FS+FS/2;
      var ch=c.w?c.w[c.k%c.w.length]:CH[Math.random()*CH.length|0];
      ctx.fillStyle=L?'rgba(109,40,217,.55)':'rgba(233,213,255,.9)';ctx.fillText(ch,x,c.y);
      ctx.fillStyle=L?'rgba(124,77,255,.28)':'rgba(168,85,247,.55)';ctx.fillText(CH[Math.random()*CH.length|0],x,c.y-FS);
      c.y+=FS*c.sp;c.k++;if(c.y>H+FS*2&&Math.random()>.97)cols[i]=newCol(false);}
  }
  size();addEventListener('resize',size);requestAnimationFrame(frame);
  /* soften it so the cards stay readable */
  cv.style.opacity=light()?'.35':'.42';
  new MutationObserver(function(){cv.style.opacity=light()?'.35':'.42';size();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})();

/* ---------- phones: drag the order sheet down by its handle (or from the top of its content) to close it ---------- */
(function(){
  const tm=document.getElementById('toolModal');if(!tm)return;
  const box=tm.querySelector('.tm-box');if(!box)return;
  const phone=()=>matchMedia('(max-width:767px)').matches;
  let y0=0,x0=0,t0=0,dy=0,mode=null,fromTop=false;
  box.addEventListener('touchstart',function(e){
    if(!phone()||e.touches.length!==1||tm.classList.contains('closing'))return;
    const t=e.target;
    if(t.closest&&t.closest('input,textarea,select,.sw-knob,.swipe-cta,.of-rail'))return;
    const r=box.getBoundingClientRect();
    y0=e.touches[0].clientY;x0=e.touches[0].clientX;t0=Date.now();dy=0;mode='wait';
    fromTop=(y0-r.top)<48||box.scrollTop<=0; // handle zone always, rest of the sheet only when it is scrolled to the top
    if(!fromTop)mode=null;
  },{passive:true});
  box.addEventListener('touchmove',function(e){
    if(!mode)return;
    const my=e.touches[0].clientY-y0,mx=e.touches[0].clientX-x0;
    if(mode==='wait'){
      if(Math.abs(mx)>Math.abs(my)&&Math.abs(mx)>6){mode=null;return;}
      if(my<-4||(box.scrollTop>0&&(y0-box.getBoundingClientRect().top)>=48)){mode=null;return;}
      if(my<8)return;
      mode='drag';box.style.transition='none';tm.style.transition='none';
    }
    dy=Math.max(0,my);
    box.style.translate='0 '+dy+'px';
    tm.style.opacity=String(1-Math.min(.6,dy/(box.offsetHeight||600)));
    e.preventDefault();
  },{passive:false});
  function end(){
    if(mode!=='drag'){mode=null;return;}
    mode=null;
    const h=box.offsetHeight||600,v=dy/Math.max(1,Date.now()-t0);
    box.style.transition='translate .22s ease';tm.style.transition='opacity .22s ease';
    if(dy>h*0.3||(v>0.6&&dy>40)){
      box.style.translate='0 110%';tm.style.opacity='0';
      setTimeout(function(){
        if(typeof closeTool==='function')closeTool();
        setTimeout(function(){box.style.translate='';box.style.transition='';tm.style.opacity='';tm.style.transition='';},360);
      },200);
    }else{
      box.style.translate='';tm.style.opacity='';
      setTimeout(function(){box.style.transition='';tm.style.transition='';},240);
    }
  }
  box.addEventListener('touchend',end);box.addEventListener('touchcancel',end);
})();

// ---- حسابي: link Telegram (order confirmations, progress, activation details, offers) ----
function accTgCard(me,ar){
  if(!me)return '';
  if(!me.telegram_chat_id)return '<div class="acp-tg"><div class="acp-tg-h"><span>✈️</span><div><b>'+accountText('اربط Telegram','Link Telegram')+'</b><small>'+(tgApp()?accountText('دوسة واحدة: يوصلك هنا تأكيد طلباتك وبيانات التفعيل والعروض، وتدخل المتجر من Telegram من غير تسجيل دخول.','One tap: order updates, activation details and offers here, and sign in to the store from Telegram automatically.'):accountText('يوصلك تأكيد طلبك ومراحل التنفيذ وبيانات التفعيل والعروض أول بأول.','Get order confirmations, progress, activation details and offers instantly.'))+'</small></div></div><button type="button" class="acp-tg-btn" id="accTgBtn" onclick="accTgLink()">'+accountText('اربط الآن','Link now')+'</button></div>';
  return '<div class="acp-tg on"><div class="acp-tg-h"><span>✅</span><div><b>'+accountText('Telegram مربوط','Telegram linked')+'</b><small>'+accountText('هيوصلك هناك كل تحديث لطلباتك.','Every order update reaches you there.')+'</small></div></div>'
    +'<label class="acp-tg-row"><span>'+accountText('العروض والخصومات','Offers & discounts')+'</span><input type="checkbox" class="acp-tg-sw" '+(me.telegram_offers!==false?'checked':'')+' onchange="accTgOffers(this)"></label>'
    +'<div class="acp-tg-acts"><a href="https://t.me/AlalmieStorebot" target="_blank" rel="noopener">'+accountText('افتح البوت','Open the bot')+'</a><button type="button" onclick="accTgUnlink()">'+accountText('إلغاء الربط','Unlink')+'</button></div></div>';
}
function accTgPaint(){const d=window.customerDashboard;const box=document.getElementById('accTg');if(box&&d)box.innerHTML=accTgCard(d.profile,currentLang==='ar');}
let accTgPoll=null;
async function accTgLink(){
  if(tgApp())return accTgLinkWebApp();
  const b=document.getElementById('accTgBtn');
  const w=window.open('about:blank','_blank'); // opened inside the tap so the browser does not block it
  if(b){b.disabled=true;b.textContent='⏳';}
  try{
    const token=await accountToken();if(!token)throw new Error(accountErrText('invalid_session'));
    const d=await accountFunction({action:'telegram_link'},token);
    if(!/^https:\/\/t\.me\//.test(d.url||''))throw new Error(accountErrText(''));
    if(w&&!w.closed)w.location.href=d.url;else location.href=d.url;
    toast(accountText('دوس Start في البوت عشان الربط يكمل','Press Start in the bot to finish linking'));
    clearInterval(accTgPoll);let n=0;
    accTgPoll=setInterval(async()=>{
      if(++n>60||!accountSession||!document.getElementById('accTg')){clearInterval(accTgPoll);return;}
      try{const t=await accountToken();const p=await accountRest('customer_profiles?user_id=eq.'+encodeURIComponent(accountSession.user_id)+'&select=telegram_chat_id,telegram_offers',t);
        if(p[0]&&p[0].telegram_chat_id){clearInterval(accTgPoll);Object.assign(window.customerDashboard.profile,p[0]);accTgPaint();toast(accountText('✅ اتربط Telegram','✅ Telegram linked'));}}catch(e){}
    },3000);
  }catch(e){if(w&&!w.closed)w.close();toast(e.message);}
  finally{const b2=document.getElementById('accTgBtn');if(b2){b2.disabled=false;b2.textContent=accountText('اربط الآن','Link now');}}
}
async function accTgOffers(el){
  const on=el.checked;el.disabled=true;
  try{const token=await accountToken();await accountFunction({action:'telegram_offers',on},token);window.customerDashboard.profile.telegram_offers=on;toast(on?accountText('🔔 العروض هتوصلك على Telegram','🔔 Offers on'):accountText('🔕 وقفنا العروض','🔕 Offers off'));}
  catch(e){el.checked=!on;toast(e.message);}
  finally{el.disabled=false;}
}
async function accTgUnlink(){
  if(!confirm(accountText('إلغاء ربط Telegram؟ مش هيوصلك تحديثات طلباتك هناك.','Unlink Telegram? You will stop getting order updates there.')))return;
  try{const token=await accountToken();await accountFunction({action:'telegram_unlink'},token);window.customerDashboard.profile.telegram_chat_id=null;accTgPaint();toast(accountText('اتلغى الربط','Unlinked'));}
  catch(e){toast(e.message);}
}

// ---- Telegram Mini App: the store opened from the bot (menu button / web_app buttons) ----
// Telegram passes its signed launch data in the URL hash; the official script reads it (and keeps it for reloads).
let TG=null;
function tgApp(){return TG&&TG.initData?TG:null;}
function tgOpenExternal(u){
  const w=tgApp();if(!w||!u)return false;
  let url;try{url=new URL(u,location.href);}catch(e){return false;}
  if(url.origin===location.origin||!/^https?:$/.test(url.protocol))return false;
  try{if(url.hostname==='t.me')w.openTelegramLink(url.href);else w.openLink(url.href);return true;}catch(e){return false;}
}
function goExternal(u){if(!tgOpenExternal(u))window.location.href=u;}
(function tgBoot(){
  let inTg=false;
  try{inTg=/(^#|&)tgWebAppData=/.test(location.hash)||!!sessionStorage.getItem('__telegram__initParams');}catch(e){}
  if(!inTg)return;                                    // normal browsers never load the Telegram script
  const sc=document.createElement('script');
  sc.src='https://telegram.org/js/telegram-web-app.js';
  sc.onload=tgInit;
  document.head.appendChild(sc);
})();
function tgInit(){
  const w=window.Telegram&&window.Telegram.WebApp;
  if(!w||!w.initData)return;
  TG=w;document.documentElement.classList.add('in-tg');
  try{w.ready();w.expand();}catch(e){}
  try{if(w.isVersionAtLeast&&w.isVersionAtLeast('7.7'))w.disableVerticalSwipes();}catch(e){} // scrolling sheets must not close the store
  try{w.setHeaderColor('#0a0a0f');w.setBackgroundColor('#0a0a0f');}catch(e){}
  // WhatsApp, Binance, t.me ... open outside the Mini App instead of replacing the store
  const nativeOpen=window.open;
  window.open=function(u){if(typeof u==='string'&&tgOpenExternal(u))return null;return nativeOpen.apply(window,arguments);};
  document.addEventListener('click',e=>{
    const a=e.target&&e.target.closest&&e.target.closest('a[href]');
    if(!a||a.hasAttribute('download'))return;
    if(tgOpenExternal(a.href)){e.preventDefault();e.stopPropagation();}
  },true);
  // Telegram's Back button follows the store's own back steps (open sheets, tool popup)
  try{
    const bb=w.BackButton;
    const sync=()=>{const st=history.state||{};if((st.L&&st.L.length)||st.tm)bb.show();else bb.hide();};
    bb.onClick(()=>history.back());
    ['pushState','replaceState'].forEach(k=>{const o=history[k];history[k]=function(){const r=o.apply(this,arguments);setTimeout(sync,0);return r;};});
    window.addEventListener('popstate',()=>setTimeout(sync,0));
    sync();
  }catch(e){}
  tgAutoLogin();
}
// a Telegram user whose chat is linked to an account opens the store already signed in
async function tgAutoLogin(){
  const w=tgApp();if(!w||accountSession)return;
  try{
    const d=await accountFunction({action:'telegram_webapp_login',init_data:w.initData});
    if(!d||!d.linked||!d.token_hash)return;
    let s=null;
    for(const type of ['magiclink','email']){
      const r=await fetch(ACCOUNT_SB_URL+'/auth/v1/verify',{method:'POST',headers:{apikey:ACCOUNT_SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({type,token_hash:d.token_hash})});
      const j=await r.json().catch(()=>({}));
      if(r.ok&&j.access_token){s=j;break;}
    }
    if(!s||accountSession)return;
    accountSession={access_token:s.access_token,refresh_token:s.refresh_token,user_id:s.user&&s.user.id,username:d.username};
    saveAccountSession(accountSession,true);
    renderAccountButton();
    if(document.getElementById('accountOverlay')?.classList.contains('on'))renderAccount();
    toast(accountText('👋 أهلاً '+d.username+'، دخلت بحسابك من Telegram','👋 Welcome '+d.username+', signed in with Telegram'));
  }catch(e){console.warn('telegram sign-in',e&&e.message);}
}
// one tap inside Telegram: tie the signed-in account to this Telegram user
async function accTgLinkWebApp(){
  const w=tgApp();const b=document.getElementById('accTgBtn');
  if(b){b.disabled=true;b.textContent='⏳';}
  try{
    const token=await accountToken();if(!token)throw new Error(accountErrText('invalid_session'));
    await accountFunction({action:'telegram_webapp_link',init_data:w.initData},token);
    const p=window.customerDashboard&&window.customerDashboard.profile;
    if(p){p.telegram_chat_id=(w.initDataUnsafe&&w.initDataUnsafe.user&&w.initDataUnsafe.user.id)||true;p.telegram_offers=true;}
    accTgPaint();
    toast(accountText('✅ اتربط حسابك بـ Telegram، وهتدخل من هنا تلقائي بعد كده','✅ Linked. You will be signed in automatically from Telegram'));
  }catch(e){toast(e.message);}
  finally{const b2=document.getElementById('accTgBtn');if(b2){b2.disabled=false;b2.textContent=accountText('اربط الآن','Link now');}}
}


/* ===== Samsung firmware (binary) check, software modes, remote service ===== */
var SW_WA='201060121682',SW_MON='ABCDEFGHIJKL';
var SW_TZ={'Africa/Cairo':['EGY','🇪🇬 مصر','🇪🇬 Egypt'],'Asia/Riyadh':['KSA','🇸🇦 السعودية','🇸🇦 Saudi Arabia'],'Asia/Dubai':['XSG','🇦🇪 الإمارات','🇦🇪 UAE']};
function _swMyC(){var z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone;}catch(e){}return SW_TZ[z]||null;}
function _swK(s){return '<span class="sw-k">'+s.split('+').map(function(k){return '<b>'+k.trim()+'</b>';}).join('+')+'</span>';}
function _swLink(model,csc,v){return 'https://samfw.com/firmware/SM-'+encodeURIComponent(model)+'/'+encodeURIComponent(csc)+'/'+encodeURIComponent(v);}
// parse a Samsung build number, e.g. A025FXXU4CVJ1 -> model A025F, binary 4, Oct 2022
function swParse(v){
  v=String(v||'').toUpperCase().replace(/\s+/g,'').replace(/^SM-/,'');
  var m=v.match(/^([A-Z]\d{3}[A-Z0-9]{0,4})([A-Z]{2})([US])([1-9A-Z])([A-Z])([A-Z])([A-L])([0-9A-Z])$/);
  if(!m)return null;
  var bit=/\d/.test(m[4])?+m[4]:m[4].charCodeAt(0)-55,yr=m[6].charCodeAt(0)-82+2018,mo=SW_MON.indexOf(m[7])+1;
  if(yr<2010||yr>2035||mo<1)return null;
  return {v:v,model:m[1],bit:bit,sec:m[3]==='S',os:m[5].charCodeAt(0)-64,yr:yr,mo:mo};
}
function swResult(val,codes,id){
  var ar=_sdAr(),f=swParse(val);
  if(!String(val||'').trim())return '';
  if(!f)return '<div class="sw-err">'+(ar?'الرقم ده مش مكتوب صح. لازم يكون زي كده: A025FXXU4CVJ1':'That number doesn\'t look right. It should look like: A025FXXU4CVJ1')+'</div>';
  codes=codes||[];
  var match=!codes.length||codes.some(function(c){return c.toUpperCase().replace(/^SM-/,'')===f.model;});
  var top=Math.max(f.bit+2,5),lad='';
  for(var i=1;i<=top;i++)lad+='<div class="sw-l '+(i<f.bit?'no':i===f.bit?'me':'ok')+'"><b>'+i+'</b><small>'+(i<f.bit?'⛔':i===f.bit?(ar?'جهازك':'yours'):'✓')+'</small></div>';
  var c=_swMyC(),code=c?c[0]:'';
  var h='';
  if(!match)h+='<div class="sw-warn">⚠️ '+(ar?'الرقم ده لموديل SM-'+_esc(f.model)+'، مش لنفس الجهاز ده ('+_esc(codes.slice(0,2).join(' / '))+'). اتأكد إنك كاتب رقم السوفت الصح.':'This number is for SM-'+_esc(f.model)+', not this phone ('+_esc(codes.slice(0,2).join(' / '))+'). Check the build number.')+'</div>';
  h+='<div class="sw-rc"><div class="sw-rh"><div class="sw-bd"><small>'+(ar?'الحماية':'Binary')+'</small><b>'+f.bit+'</b></div><div class="sw-ri"><b dir="ltr">SM-'+_esc(f.model)+'</b><div class="sw-ch"><span>📅 '+f.mo+'/'+f.yr+'</span><span>🤖 '+(ar?'ترقية ':'Upgrade ')+f.os+'</span>'+(f.sec?'<span>🔒 '+(ar?'أمني':'Security')+'</span>':'')+'</div></div></div>'
   +'<div class="sw-lad">'+lad+'<div class="sw-l more"><b>…</b></div></div>'
   +'<div class="sw-lg"><span class="g">✅ '+(ar?'تنزّل '+f.bit+' أو أعلى':'Flash '+f.bit+' or higher')+'</span>'+(f.bit>1?'<span class="r">⛔ '+(ar?'أقل من '+f.bit+' الجهاز هيرفضه':'Below '+f.bit+' will be rejected')+'</span>':'')+'</div></div>';
  h+='<div class="sw-csc" data-m="'+_esc(f.model)+'" data-v="'+_esc(f.v)+'">'
   +'<div class="sw-cl"><span>🌍</span><div class="m">'+(ar?'دولة الفلاشة: ':'Firmware region: ')+'<b>'+(c?(ar?c[1]:c[2])+' <i dir="ltr">('+code+')</i>':(ar?'مش محددة':'not set'))+'</b><small>'+(c?(ar?'اتحددت تلقائي من مكانك':'Detected from your location'):(ar?'اكتب كود الدولة تحت':'Type the region code below'))+'</small></div><button type="button" class="sw-mini" onclick="swCscToggle(this)">'+(ar?'تغيير':'Change')+'</button></div>'
   +'<div class="sw-cr"'+(c?' hidden':'')+'><div class="sw-why">'+(ar?'اكتب كود الدولة اللي في <b>إصدار برنامج مزود الخدمة</b> (الإعدادات ← حول الهاتف ← معلومات البرامج)، مثلاً <b dir="ltr">EGY</b>.':'Type the region code shown in <b>Service provider software version</b> (Settings › About phone › Software information), e.g. <b dir="ltr">EGY</b>.')+'</div><input class="sw-cin" maxlength="3" placeholder="EGY" dir="ltr" autocomplete="off" oninput="swCscInput(this)"></div>'
   +'<a class="sw-dl" target="_blank" rel="noopener"'+(code?' href="'+_swLink(f.model,code,f.v)+'"':' hidden')+'><span>⬇️</span><div><b>'+(ar?'حمّل الإصدار ده بالظبط':'Download this exact version')+'</b><small dir="ltr">SM-'+_esc(f.model)+' · '+code+' · '+_esc(f.v)+'</small></div></a>'
   +'<a class="sw-alt" target="_blank" rel="noopener" href="https://samfw.com/firmware/SM-'+encodeURIComponent(f.model)+'">'+(ar?'مش لاقي الإصدار؟ <b>شوف كل إصدارات SM-'+_esc(f.model)+'</b> واختار حماية '+f.bit+' أو أعلى ←':'Not found? <b>See all SM-'+_esc(f.model)+' versions</b> and pick binary '+f.bit+' or higher →')+'</a></div>';
  return h;
}
function swCscToggle(b){var r=b.closest('.sw-csc').querySelector('.sw-cr');r.hidden=!r.hidden;if(!r.hidden)r.querySelector('input').focus();}
function swCscInput(el){
  el.value=el.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(el.value.length!==3)return;
  var ar=_sdAr(),box=el.closest('.sw-csc'),a=box.querySelector('.sw-dl'),m=box.dataset.m,v=box.dataset.v,c=el.value;
  a.hidden=false;a.href=_swLink(m,c,v);a.querySelector('small').textContent='SM-'+m+' · '+c+' · '+v;
  box.querySelector('.sw-cl b').innerHTML='<i dir="ltr">'+c+'</i>';box.querySelector('.sw-cl small').textContent=ar?'اخترتها بنفسك':'Chosen by you';
}
function swField(id,ex){var ar=_sdAr();
  return '<div class="sw-fw"><input class="sw-in" id="'+id+'" placeholder="'+ex+'" autocomplete="off" spellcheck="false" autocapitalize="characters" dir="ltr"><button type="button" class="sw-paste" onclick="swPaste(\''+id+'\')">📋 '+(ar?'لصق':'Paste')+'</button></div>'
   +'<button type="button" class="sw-ex" onclick="swExample(\''+id+'\',\''+ex+'\')">'+(ar?'جرّب مثال: ':'Try an example: ')+'<b dir="ltr">'+ex+'</b></button>';}
function swExample(id,ex){var i=document.getElementById(id);if(!i)return;i.value=ex;i.dispatchEvent(new Event('input'));}
function swPaste(id){var i=document.getElementById(id);if(!i)return;
  if(navigator.clipboard&&navigator.clipboard.readText)navigator.clipboard.readText().then(function(t){i.value=String(t||'').trim();i.dispatchEvent(new Event('input'));},function(){i.focus();});else i.focus();}
function swBind(id,outId,codes,onOk){var i=document.getElementById(id);if(!i)return;
  i.addEventListener('input',function(){var o=document.getElementById(outId);if(!o)return;o.innerHTML=swResult(i.value,codes);if(onOk)onOk(!!swParse(i.value));});}

// software modes per brand / chipset (steps only where they're the same across that brand's phones)
function swModes(d){
  var ar=_sdAr(),b=(_mdBrand(d)||'').toLowerCase(),L=[];
  var mode=function(t,c,why,steps,note){return '<div class="sw-mode"><span class="sw-tag '+c+'">'+t+'</span><div class="sw-why">'+why+'</div><ol class="sw-st">'+steps.map(function(s){return '<li>'+s+'</li>';}).join('')+'</ol>'+(note?'<div class="sw-n">💡 '+note+'</div>':'')+'</div>';};
  if(b==='samsung'){
    L.push(mode('Download Mode','dl',ar?'الوضع اللي بتنزّل منه السوفت بـ Odin، وبتشتغل عليه أدوات كتير.':'Used to flash firmware with Odin and by many tools.',
      ar?['اقفل الجهاز خالص','دوس '+_swK('Vol Up + Vol Down')+' مع بعض، ومن غير ما تسيبهم وصّل الكابل بالكمبيوتر','هتظهر شاشة تحذير زرقا، دوس '+_swK('Vol Up')+' عشان تدخل']:['Power the phone off','Hold '+_swK('Vol Up + Vol Down')+' and, while holding, plug the cable into the PC','On the blue warning screen press '+_swK('Vol Up')],
      ar?'الأجهزة القديمة اللي فيها زرار Home: '+_swK('Vol Down + Home + Power')+'.':'Older phones with a Home button: '+_swK('Vol Down + Home + Power')+'.'));
    L.push(mode('Recovery','rec',ar?'منه بتعمل فورمات (Wipe data) ومسح الكاش.':'Used for factory reset (Wipe data) and clearing cache.',
      ar?['اقفل الجهاز ووصّله بالكمبيوتر بالكابل (في الأجهزة الجديدة لازم)','دوس '+_swK('Vol Up + Power')+' لحد ما اللوجو يظهر وسيب','اتحرك بأزرار الصوت، واختار بزرار Power']:['Power off and connect the cable (required on newer phones)','Hold '+_swK('Vol Up + Power')+' until the logo shows, then release','Move with the volume keys, select with Power']));
  }else if(b==='xiaomi'||b==='redmi'||b==='poco'){
    L.push(mode('Fastboot','fb',ar?'بيستخدم في تفليش السوفت ومع أدوات كتير.':'Used for flashing and by many tools.',ar?['اقفل الجهاز','دوس '+_swK('Vol Down + Power')+' لحد ما تظهر كلمة FASTBOOT']:['Power off','Hold '+_swK('Vol Down + Power')+' until FASTBOOT shows']));
    L.push(mode('Recovery','rec',ar?'منه بتعمل فورمات.':'Used for factory reset.',ar?['اقفل الجهاز','دوس '+_swK('Vol Up + Power')+' لحد ما اللوجو يظهر، وسيب Power بس']:['Power off','Hold '+_swK('Vol Up + Power')+'; when the logo shows release Power only']));
  }else if(b==='apple'||b==='iphone'){
    L.push(mode('Recovery','rec',ar?'لتحديث أو استعادة الآيفون من الكمبيوتر.':'To update or restore the iPhone from a computer.',
      ar?['وصّل الآيفون بالكمبيوتر','دوس '+_swK('Vol Up')+' وسيب، بعدين '+_swK('Vol Down')+' وسيب','دوس الزرار الجانبي ومتسيبهوش لحد ما تظهر شاشة الكمبيوتر']:['Connect the iPhone to the computer','Press and release '+_swK('Vol Up')+', then '+_swK('Vol Down'),'Hold the side button until the computer screen appears'],
      ar?'الخطوات دي لـ iPhone 8 والأحدث.':'These steps are for iPhone 8 and newer.'));
  }
  if(d.fam==='MediaTek'&&b!=='samsung')L.push(mode('BROM / Preloader','brom',ar?'الوضع اللي أدوات MediaTek بتشتغل عليه.':'The mode MediaTek tools work in.',
    ar?['اقفل الجهاز خالص','دوس '+_swK('Vol Up + Vol Down')+' ووصّل الكابل وانت لسه دايس','لو الكمبيوتر قرا MediaTek USB Port يبقى دخل']:['Power the phone off','Hold '+_swK('Vol Up + Vol Down')+' and plug in the cable while holding','If the PC shows MediaTek USB Port, you are in'],
    ar?'بعض الموديلات بتدخل بزرار صوت واحد بس، والجديدة ممكن تحتاج Test Point.':'Some models use one volume key only; newer ones may need a test point.'));
  if(d.fam==='Qualcomm'&&b!=='samsung')L.push(mode('EDL 9008','edl',ar?'الوضع اللي أدوات Qualcomm بتشتغل عليه.':'The mode Qualcomm tools work in.',
    ar?['في أغلب الأجهزة الجديدة لازم Test Point أو كابل EDL','الطريقة بتختلف من موديل للتاني، كلّمنا واتساب ونقولك على جهازك']:['Most newer phones need a test point or an EDL cable','It differs by model — message us on WhatsApp for yours']));
  return L.join('');
}
function _swIsSam(d){return (_mdBrand(d)||'').toLowerCase()==='samsung';}
function swCardActs(d){
  var ar=_sdAr(),hasM=!!swModes(d),sam=_swIsSam(d);
  var b=function(k,ic,t,s){return '<button type="button" class="sw-btn" data-k="'+k+'" onclick="swTog(\''+k+'\')"><span>'+ic+'</span><div>'+t+'<small>'+s+'</small></div></button>';};
  var h='<div class="sw-acts">'
    +(hasM?b('m','💾',ar?'وضع السوفت وير':'Software modes','<bdi dir="ltr">Download · Recovery</bdi>'):'')
    +(sam?b('b','🛡️',ar?'اعرف رقم الحماية':'Check binary',ar?'اكتب رقم الإصدار':'Type the build number'):'')
    +'<button type="button" class="sw-btn rm" onclick="rmOpen('+d.id+')"><span>💻</span><div>'+(ar?'خدمة عن بُعد':'Remote service')+'<small>'+(ar?'إحنا نشتغل على جهازك أونلاين':'We work on your phone online')+'</small></div></button>'
    +'</div><div class="sw-pan" id="swPan" hidden></div>';
  return h;
}
function swTog(k){
  var ar=_sdAr(),p=document.getElementById('swPan'),d=_dvCur;if(!p||!d)return;
  var open=p.dataset.k===k&&!p.hidden;
  document.querySelectorAll('.sw-btn[data-k]').forEach(function(x){x.classList.toggle('on',!open&&x.dataset.k===k);});
  if(open){p.hidden=true;p.dataset.k='';return;}
  p.dataset.k=k;p.hidden=false;
  if(k==='m')p.innerHTML='<div class="sw-ph">💾 '+(ar?'أوضاع السوفت وير لـ ':'Software modes for ')+'<bdi>'+_esc(d.name)+'</bdi></div>'+swModes(d);
  else{var codes=_mdCodes(d),ex=(codes[0]?codes[0].replace(/^SM-/i,''):'A025F')+'XXU4CVJ1';
    p.innerHTML='<div class="sw-ph">🛡️ '+(ar?'اعرف رقم حماية جهازك':'Check your phone\'s binary')+'</div><div class="sw-why">'+(ar?'اكتب رقم الإصدار (Build Number). تلاقيه في الإعدادات ← حول الهاتف ← معلومات البرامج، أو على شاشة Download Mode.':'Type the build number. Find it in Settings › About phone › Software information, or on the Download Mode screen.')+'</div>'+swField('dvFwIn',ex)+'<div id="dvFwOut"></div>';
    swBind('dvFwIn','dvFwOut',codes);}
  setTimeout(function(){p.scrollIntoView({block:'nearest',behavior:'smooth'});},60);
}

// top button: "Samsung firmware" sheet
function fwOpen(){
  var ar=_sdAr(),ov=document.getElementById('fwSheet');if(!ov)return;
  document.getElementById('fwBody').innerHTML='<div class="sw-hd fw"><span>📥</span><div><b>'+(ar?'تنزيل فلاشة سامسونج':'Samsung firmware download')+'</b><small>'+(ar?'اعرف رقم الحماية وحمّل الفلاشة المناسبة':'Find the binary and download the right firmware')+'</small></div></div>'
    +'<div class="sw-steps"><span class="on">1 '+(ar?'اكتب الإصدار':'Build number')+'</span><i></i><span>2 '+(ar?'اعرف الحماية':'Binary')+'</span><i></i><span>3 '+(ar?'حمّل':'Download')+'</span></div>'
    +'<div class="sw-why">'+(ar?'رقم الإصدار (Build Number) تلاقيه في الإعدادات ← حول الهاتف ← معلومات البرامج.':'Find the build number in Settings › About phone › Software information.')+'</div>'
    +swField('fwIn','A025FXXU4CVJ1')+'<div id="fwOut"></div>';
  swBind('fwIn','fwOut',[],function(ok){document.querySelectorAll('#fwBody .sw-steps span').forEach(function(x,k){x.classList.toggle('on',k===0||ok);});});
  ov.classList.add('on');document.body.style.overflow='hidden';
}
function fwClose(){var ov=document.getElementById('fwSheet');if(ov&&ov.classList.contains('on')){ov.classList.remove('on');document.body.style.overflow='';}}

// top button / card button: remote service sheet
var _rm={dev:null,fn:'',step:'',prog:'anydesk',rid:'',pass:'',email:'',busy:false,err:'',res:null};
function rmOpen(id){
  var ov=document.getElementById('rmSheet');if(!ov)return;
  closeDevice();
  _rm={dev:null,fn:'',step:'',prog:'anydesk',rid:'',pass:'',email:'',busy:false,err:'',res:null};
  ov.classList.add('on');document.body.style.overflow='hidden';
  var go=function(){if(id!=null&&FD){var d=FD.find(function(x){return x.id===id;});if(d){_rm.dev=d;}}rmRender();};
  if(FD)go();else{rmRender(true);_fdEnsure().then(go,function(){rmRender();});}
}
function rmClose(){var ov=document.getElementById('rmSheet');if(ov&&ov.classList.contains('on')){ov.classList.remove('on');document.body.style.overflow='';}}
function rmRender(loading){
  var ar=_sdAr(),b=document.getElementById('rmBody');if(!b)return;
  var h='<div class="sw-hd rm"><span>💻</span><div><b>'+(ar?'خدمة عن بُعد':'Remote service')+'</b><small>'+(ar?'مش عايز تأجّر أداة؟ وصّل الجهاز بالكمبيوتر وإحنا نشتغل عليه أونلاين':'Don\'t want to rent a tool? Connect the phone to your PC and we do the job online')+'</small></div></div>'
   +'<div class="rm-flow"><div><i>📱</i>'+(ar?'اختار جهازك':'Pick your phone')+'</div><div><i>🛠️</i>'+(ar?'اختار المشكلة':'Pick the problem')+'</div><div><i>✅</i>'+(ar?'أكّد الطلب':'Confirm')+'</div><div><i>💻</i>'+(ar?'نتصل ونخلّص':'We connect & fix')+'</div></div>';
  if(loading){b.innerHTML=h+'<div class="sw-why" style="text-align:center;padding:20px">⏳ '+(ar?'بنحمّل قائمة الأجهزة…':'Loading phones…')+'</div>';return;}
  var d=_rm.dev;
  if(!d){
    h+='<div class="sw-lbl">'+(ar?'اكتب موديل جهازك':'Type your phone model')+'</div><input class="sw-in rm-q" id="rmQ" placeholder="'+(ar?'مثلاً A02s أو SM-A025F':'e.g. A02s or SM-A025F')+'" autocomplete="off" spellcheck="false" oninput="rmSearch()"><div id="rmList" class="rm-list"></div>';
    b.innerHTML=h;setTimeout(function(){var q=document.getElementById('rmQ');if(q)q.focus();},120);return;
  }
  var g=_fdGroup(d.fn),codes=_mdCodes(d),br=_mdBrand(d),conn=_dvConn(d.fam,ar);
  h+='<div class="rm-dev" style="--tc:'+_mdBCol(br)+'">'+_mdMono(br,'')+'<div class="m"><b dir="ltr">'+_esc(d.name)+'</b><small dir="ltr">'+_esc([codes[0],d.chip].filter(Boolean).join(' · '))+'</small></div><button type="button" class="sw-mini" onclick="_rm.dev=null;_rm.fn=\'\';_rm.step=\'\';_rm.res=null;rmRender()">'+(ar?'تغيير':'Change')+'</button></div>';
  if(conn)h+='<div class="rm-info">🔌 '+(ar?'طريقة التوصيل: ':'Connection: ')+'<b dir="ltr">'+_esc(conn)+'</b></div>';
  h+='<div class="sw-lbl">'+(ar?'المشكلة':'The problem')+'</div><div class="rm-opts">';
  var any=false;
  FD_CATS.forEach(function(c){if(!g.groups[c.k]||c.k==='demo')return;any=true;
    var lb=DV_LB[c.k]?DV_LB[c.k][ar?0:1]:(ar?c.ar:c.en);
    h+='<button type="button" class="rm-o'+(_rm.fn===c.k?' on':'')+'" onclick="_rm.fn=\''+c.k+'\';rmRender()"><span>'+(DV_IC[c.k]||'✓')+'</span>'+_esc(lb)+'</button>';});
  h+='<button type="button" class="rm-o'+(_rm.fn==='other'?' on':'')+'" onclick="_rm.fn=\'other\';rmRender()"><span>💬</span>'+(ar?'حاجة تانية':'Something else')+'</button></div>';
  h+='<div class="sw-lbl">'+(ar?'المطلوب عندك':'What you need')+'</div><ul class="rm-req"><li>'+(ar?'كمبيوتر Windows ونت كويس':'A Windows PC with a good connection')+'</li><li>'+(ar?'برنامج AnyDesk أو UltraViewer':'AnyDesk or UltraViewer')+'</li><li>'+(ar?'كابل USB كويس، وتعريف الجهاز متسطب':'A good USB cable and the phone\'s USB driver')+'</li></ul>';
  h+='<div id="rmAct"></div>';
  b.innerHTML=h;rmAct();
}
// request area under the problem list: confirm button + small WhatsApp, then program/ID, then guest verification
function _rmFnLb(ar){return _rm.fn==='other'?(ar?'حاجة تانية':'Something else'):(_rm.fn&&DV_LB[_rm.fn]?DV_LB[_rm.fn][ar?0:1]:'');}
function _rmWa(ar){var d=_rm.dev,c=d?_mdCodes(d):[],fl=_rmFnLb(ar);
  var msg=(ar?'السلام عليكم، عايز خدمة عن بُعد\nالجهاز: ':'Hi, I want a remote service\nPhone: ')+(d?d.name:'')+(c[0]?' ('+c[0]+')':'')+(fl?(ar?'\nالمشكلة: ':'\nProblem: ')+fl:'');
  return '<a class="rm-wa" href="https://wa.me/'+SW_WA+'?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg></a>';}
function _rmValid(){var id=String(_rm.rid||'').replace(/[\s-]/g,'');if(!/^\d{6,12}$/.test(id))return false;if(_rm.prog==='ultraviewer'){var p=String(_rm.pass||'').trim();if(!p||p.length>40||/[<>\n]/.test(p))return false;}return true;}
function _rmPayload(){var d=_rm.dev,c=_mdCodes(d),ar=_sdAr();return {action:'create_remote',program:_rm.prog,remote_id:String(_rm.rid).replace(/[\s-]/g,''),remote_pass:_rm.prog==='ultraviewer'?String(_rm.pass).trim():'',device:d.name,codes:c[0]||'',problem:_rmFnLb(true)||_rmFnLb(ar),conn:_dvConn(d.fam,true)||''};}
function rmAct(){
  var box=document.getElementById('rmAct');if(!box||!_rm.dev)return;
  var ar=_sdAr(),st=_rm.step,h='',err=_rm.err?'<div class="rm-err">⚠️ '+_esc(_rm.err)+'</div>':'';
  var row=function(main){return '<div class="rm-act">'+_rmWa(ar)+main+'</div>';};
  if(st==='done'){var r=_rm.res||{},o=r.order||{};
    h='<div class="rm-done"><div class="rm-ok">✅</div><b>'+(ar?'طلبك اتسجل':'Your request is saved')+'</b><div class="rm-ref" dir="ltr">'+_esc(o.order_id||'')+'</div><p>'+(ar?'هنكلمك بالسعر والميعاد قبل ما نبدأ. خلّي البرنامج مفتوح والجهاز متوصل.':'We\'ll contact you with the price and time before we start. Keep the program open and the phone connected.')+'</p>'
     +'<button type="button" class="rm-main" onclick="rmClose();openOrderStatus('+_js(o.order_id||'')+')">🧾 '+(ar?'حالة الطلب':'Order status')+'</button>'
     +(r.tg_url?'<a class="rm-tg" href="'+_esc(r.tg_url)+'" target="_blank" rel="noopener">✈️ '+(ar?'تابع الطلب على Telegram':'Follow on Telegram')+'</a>':'')+'</div>';
    box.innerHTML=h;return;}
  if(st==='tg'){var u=(_rm.res||{}).tg_url||'';
    h='<div class="rm-box"><b>✈️ '+(ar?'أكّد طلبك على Telegram':'Confirm on Telegram')+'</b><p>'+(ar?'افتح البوت واضغط <b>Start</b>، والطلب هيتسجل فورًا ويوصلك تأكيده هناك. الرابط صالح 30 دقيقة.':'Open the bot and press <b>Start</b>; the request is saved at once and you get the confirmation there. The link is valid for 30 minutes.')+'</p>'
     +'<a class="rm-main rm-tgb" href="'+_esc(u)+'" target="_blank" rel="noopener">'+(ar?'افتح Telegram واضغط Start':'Open Telegram & press Start')+'</a>'
     +'<button type="button" class="rm-link" onclick="_rm.step=\'verify\';_rm.err=\'\';rmAct()">'+(ar?'← رجوع':'← Back')+'</button></div>';
    box.innerHTML=h;return;}
  if(st==='email'||st==='code'){
    h='<div class="rm-box"><b>📧 '+(ar?'تأكيد بالإيميل':'Confirm by email')+'</b>'
     +(st==='email'
       ?'<p>'+(ar?'اكتب إيميلك وهنبعتلك كود من 6 أرقام.':'Enter your email and we\'ll send a 6-digit code.')+'</p><input class="sw-in rm-f" id="rmEm" type="email" dir="ltr" autocomplete="email" placeholder="name@gmail.com" value="'+_esc(_rm.email)+'" oninput="_rm.email=this.value;rmChk()"><button type="button" class="rm-main" id="rmGo" onclick="rmSendCode()">'+(_rm.busy?'⏳':(ar?'ابعت الكود':'Send code'))+'</button>'
       :'<p>'+(ar?'اكتب الكود اللي وصلك على ':'Enter the code sent to ')+'<b dir="ltr">'+_esc(_rm.email)+'</b></p><input class="sw-in rm-f" id="rmCode" inputmode="numeric" dir="ltr" autocomplete="one-time-code" maxlength="10" placeholder="123456" oninput="rmChk()"><button type="button" class="rm-main" id="rmGo" onclick="rmVerifyCode()">'+(_rm.busy?'⏳':(ar?'تأكيد الطلب':'Confirm request'))+'</button><button type="button" class="rm-link" onclick="rmSendCode(true)">'+(ar?'ابعت الكود تاني':'Resend code')+'</button>')
     +err+'<button type="button" class="rm-link" onclick="_rm.step=\'verify\';_rm.err=\'\';rmAct()">'+(ar?'← رجوع':'← Back')+'</button></div>';
    box.innerHTML=h;rmChk();setTimeout(function(){var i=document.getElementById(st==='email'?'rmEm':'rmCode');if(i)i.focus();},80);return;}
  if(st==='verify'){
    h='<div class="rm-box"><b>🔐 '+(ar?'أكّد طلبك':'Confirm your request')+'</b><p>'+(ar?'إنت مش مسجّل دخول، فلازم نتأكد إن الطلب منك. اختار طريقة:':'You\'re not signed in, so we need to verify the request. Choose a way:')+'</p>'
     +'<button type="button" class="rm-vb tg" onclick="rmTelegram()" '+(_rm.busy?'disabled':'')+'><span>✈️</span><div><b>Telegram</b><small>'+(ar?'افتح البوت واضغط Start':'Open the bot and press Start')+'</small></div></button>'
     +'<button type="button" class="rm-vb" onclick="_rm.step=\'email\';_rm.err=\'\';rmAct()" '+(_rm.busy?'disabled':'')+'><span>📧</span><div><b>'+(ar?'الإيميل':'Email')+'</b><small>'+(ar?'كود تأكيد على الجيميل':'A confirmation code by email')+'</small></div></button>'
     +err+'<button type="button" class="rm-link" onclick="_rm.step=\'form\';_rm.err=\'\';rmAct()">'+(ar?'← رجوع':'← Back')+'</button></div>';
    box.innerHTML=h;return;}
  if(st==='form'){
    h='<div class="rm-box"><div class="sw-lbl" style="margin-top:0">'+(ar?'البرنامج اللي هنتصل بيه':'Remote program')+'</div><div class="rm-prog">'
     +['anydesk','ultraviewer'].map(function(k){return '<button type="button" class="rm-o'+(_rm.prog===k?' on':'')+'" onclick="_rm.prog=\''+k+'\';_rm.err=\'\';rmAct()"><span>'+(k==='anydesk'?'🟥':'🟦')+'</span>'+(k==='anydesk'?'AnyDesk':'UltraViewer')+'</button>';}).join('')+'</div>'
     +'<div class="sw-lbl">'+(_rm.prog==='anydesk'?(ar?'رقم AnyDesk':'AnyDesk ID'):(ar?'بيانات UltraViewer':'UltraViewer details'))+'</div>'
     +'<input class="sw-in rm-f" id="rmId" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="'+(_rm.prog==='anydesk'?'123 456 789':'ID: 123 456 789')+'" value="'+_esc(_rm.rid)+'" oninput="_rm.rid=this.value;rmChk()">'
     +(_rm.prog==='ultraviewer'?'<input class="sw-in rm-f" id="rmPw" dir="ltr" autocomplete="off" spellcheck="false" maxlength="40" placeholder="'+(ar?'الباسورد':'Password')+'" value="'+_esc(_rm.pass)+'" oninput="_rm.pass=this.value;rmChk()" style="margin-top:8px">':'')
     +'<div class="sw-why" style="margin-top:6px">'+(_rm.prog==='anydesk'?(ar?'الرقم اللي ظاهر في أول شاشة في AnyDesk (This Desk / هذا المكتب).':'The number shown on AnyDesk\'s main screen (This Desk).'):(ar?'الـ ID والباسورد اللي ظاهرين في UltraViewer. الباسورد بيتمسح تلقائيًا بعد ما الطلب يخلص.':'The ID and password shown in UltraViewer. The password is deleted automatically once the order is finished.'))+'</div>'
     +err+'</div>'
     +row('<button type="button" class="rm-main" id="rmGo" onclick="rmSubmit()">'+(_rm.busy?'⏳ '+(ar?'جاري الإرسال…':'Sending…'):'✅ '+(ar?'تأكيد الطلب':'Confirm request'))+'</button>');
    box.innerHTML=h;rmChk();return;}
  h=row('<button type="button" class="rm-main" '+(_rm.fn?'onclick="_rm.step=\'form\';_rm.err=\'\';rmAct();setTimeout(function(){var i=document.getElementById(\'rmId\');if(i){i.scrollIntoView({block:\'center\',behavior:\'smooth\'});i.focus();}},60)"':'disabled')+'>'+(_rm.fn?'✅ '+(ar?'تأكيد الطلب':'Confirm request'):(ar?'اختار المشكلة الأول':'Pick the problem first'))+'</button>')
   +'<div class="sw-why" style="text-align:center;margin-top:8px">'+(ar?'هنرد عليك بالسعر والميعاد قبل ما نبدأ.':'We\'ll reply with the price and time before we start.')+'</div>';
  box.innerHTML=h;
}
// enable/disable the main button without re-rendering (keeps the keyboard open)
function rmChk(){var b=document.getElementById('rmGo');if(!b)return;var ok;
  if(_rm.step==='form')ok=_rmValid();
  else if(_rm.step==='email')ok=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(_rm.email||'').trim());
  else if(_rm.step==='code')ok=/^\d{6,10}$/.test(((document.getElementById('rmCode')||{}).value||'').trim());
  else ok=true;
  b.disabled=!ok||_rm.busy;}
function _rmFail(e){_rm.busy=false;_rm.err=(e&&e.message)||accountErrText('');rmAct();}
function _rmDone(r){_rm.busy=false;_rm.err='';_rm.res=r;_rm.pass='';_rm.step='done';rmAct();var s=document.querySelector('#rmSheet .sw-body');if(s)setTimeout(function(){var x=document.getElementById('rmAct');if(x)x.scrollIntoView({block:'center',behavior:'smooth'});},60);}
async function rmSubmit(){
  if(_rm.busy||!_rmValid())return;
  if(!accountSession){_rm.step='verify';_rm.err='';rmAct();return;}
  _rm.busy=true;_rm.err='';rmAct();
  try{var t=await accountToken();if(!t){_rm.busy=false;_rm.step='verify';rmAct();return;}
    _rmDone(await accountFunction(_rmPayload(),t));}catch(e){_rmFail(e);}
}
async function rmTelegram(){
  if(_rm.busy)return;_rm.busy=true;_rm.err='';rmAct();
  try{var p=_rmPayload();p.verify='telegram';var r=await accountFunction(p,null);_rm.busy=false;_rm.res=r;_rm.step='tg';rmAct();
    try{window.open(r.tg_url,'_blank','noopener');}catch(e){}}catch(e){_rmFail(e);}
}
async function rmSendCode(again){
  var em=String(_rm.email||'').trim().toLowerCase();if(_rm.busy||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(em))return;
  _rm.email=em;_rm.busy=true;_rm.err='';rmAct();
  try{await accountAuthRequest('otp',{email:em,create_user:true});_rm.busy=false;_rm.step='code';_rm.err=again?(_sdAr()?'اتبعت كود جديد.':'A new code was sent.'):'';rmAct();}catch(e){_rmFail(e);}
}
async function rmVerifyCode(){
  var code=((document.getElementById('rmCode')||{}).value||'').trim();if(_rm.busy||!/^\d{6,10}$/.test(code))return;
  _rm.busy=true;_rm.err='';rmAct();
  try{var v=await accountAuthRequest('verify',{type:'email',email:_rm.email,token:code});var t=v&&(v.access_token||(v.session&&v.session.access_token));
    if(!t)throw new Error(accountErrText('invalid_or_expired_code'));
    _rmDone(await accountFunction(_rmPayload(),t));}catch(e){_rmFail(e);}
}
function rmSearch(){
  var ar=_sdAr(),q=(document.getElementById('rmQ')||{}).value||'',box=document.getElementById('rmList');if(!box)return;
  q=q.trim();if(!q||!FD){box.innerHTML='';return;}
  var t0=_md.tab,f0=_md.fn,L;_md.tab='all';_md.fn='';
  try{L=(_mdFind(q).list||[]).slice(0,8);}catch(e){L=[];}finally{_md.tab=t0;_md.fn=f0;}
  if(!L.length){box.innerHTML='<div class="sw-why" style="padding:10px 2px">'+(ar?'مش لاقيين الجهاز ده في القائمة. ':'We couldn\'t find this phone. ')+'<a href="https://wa.me/'+SW_WA+'?text='+encodeURIComponent((ar?'السلام عليكم، عايز خدمة عن بُعد لجهاز: ':'Hi, I want a remote service for: ')+q)+'" target="_blank" rel="noopener">'+(ar?'ابعتلنا على واتساب ونشوفه ←':'Message us on WhatsApp →')+'</a></div>';return;}
  box.innerHTML=L.map(function(d){var c=_mdCodes(d),br=_mdBrand(d);return '<button type="button" class="rm-i" onclick="rmPick('+d.id+')">'+_mdMono(br,'')+'<div class="m"><b dir="ltr">'+_esc(d.name)+'</b><small dir="ltr">'+_esc([c[0],d.chip].filter(Boolean).join(' · '))+'</small></div><i>‹</i></button>';}).join('');
}
function rmPick(id){var d=FD&&FD.find(function(x){return x.id===id;});if(!d)return;_rm.dev=d;_rm.fn='';_rm.step='';_rm.res=null;rmRender();var s=document.querySelector('#rmSheet .dv-sheet');if(s)s.scrollTop=0;}
document.addEventListener('keydown',function(e){if(e.key==='Escape'){fwClose();rmClose();}});
