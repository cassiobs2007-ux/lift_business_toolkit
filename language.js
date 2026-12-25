/* LIFT display language. Keep form values, financial data and backup formats
   independent of presentation. No translation service or network calls. */
'use strict';
const liftLanguages=['en','kri','sw','tw'];
const liftLanguageNames={en:'English',kri:'Krio',sw:'Kiswahili',tw:'Twi'};
const liftRegions={en:'',kri:'Sierra Leone',sw:'Kenya',tw:'Ghana'};
const liftLangKey='lift-toolkit-language-v1';
let liftLang='en';
try{
  const choice=localStorage.getItem(liftLangKey);
  if(liftLanguages.includes(choice))liftLang=choice;
}catch{}
const liftWords=new Map();
const liftPatterns=[];
function liftStrings(data){
  for(const line of data.trim().split('\n')){
    if(!line.trim())continue;
    const row=line.trim().split('|');
    if(row.length!==4||row.some(x=>!x))throw Error('Invalid language row '+row[0]);
    if(row[0].includes('~')){
      const pieces=row[0].split('~').map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
      liftPatterns.push([new RegExp('^'+pieces.join('(.+?)')+'$'),row]);
    }else liftWords.set(row[0],row);
  }
}
function liftText(str,lang=liftLang){
  if(!str||lang==='en'||!liftLanguages.includes(lang)||typeof str!=='string')return str;
  const n=liftLanguages.indexOf(lang),exact=liftWords.get(str);
  if(exact)return exact[n];
  if(!/[A-Za-z]/.test(str)||str.length>1500)return str;
  for(const [pattern,row] of liftPatterns){
    const match=pattern.exec(str);
    if(match)return row[n].replace(/@([1-9])/g,(_,key)=>liftWords.get(match[key])?.[n]||match[key]);
  }
  if(str.includes(' · '))return str.split(' · ').map(s=>liftText(s,lang)).join(' · ');
  if(str.startsWith('· '))return '· '+liftText(str.slice(2),lang);
  if(str.startsWith('Open ')){
    const key=str.slice(5),item=liftWords.get(key[0]?.toUpperCase()+key.slice(1));
    if(item)return liftWords.get('Open')[n]+' '+item[n];
  }
  return str;
}
const liftGlobe='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M2.5 12h19"/></svg>';
const liftPlay='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="m10 8 6 4-6 4z" fill="currentColor" stroke-linejoin="round"/></svg>';
function liftHeaderTools(){
  return `<button id="walk-open" type="button" class="context-btn" aria-label="Walk me through" aria-haspopup="dialog" onclick="startWalk()">${liftPlay}<span class="walk-long">Walk me through</span><span class="walk-short">Guide</span></button>
    <button id="language-open" type="button" class="context-btn" title="Language" aria-label="Language" aria-haspopup="dialog" onclick="liftLanguageDialog()">${liftGlobe}<span translate="no" id="lang-name">${liftLanguageNames[liftLang]}</span></button>`;
}
function liftLanguageDialog(){
  modal(liftText('Language'),`<div id="language-options" translate="no">${liftLanguages.map(k=>`<button type="button" lang="${k}" aria-pressed="${k===liftLang}" onclick="liftChooseLanguage('${k}')"><i></i><span><b>${liftLanguageNames[k]}</b>${liftRegions[k]?'<small>'+liftRegions[k]+'</small>':''}</span></button>`).join('')}</div>
    <p class="subtle">Language changes the display only. Your records and currency stay the same.</p>`);
}
function liftChooseLanguage(k){
  if(!liftLanguages.includes(k))return;
  closeModal();
  liftLang=k;
  let saved=true;
  try{localStorage.setItem(liftLangKey,k)}catch{saved=false}
  for(const id of ['#lang-name','#first-current']){
    const label=$(id);if(label)label.textContent=liftLanguageNames[k];
  }
  liftLocalize(true);
  if(!saved)toast(liftText('Language set for this session only.'));
  $(liftStart.active()?'#first-language':'#language-open').focus({preventScroll:true});
}
// Weak references allow discarded calculator, ledger and form nodes to be collected.
// Keeping the original text per node also makes switching reversible in place.
const liftOriginals=new WeakMap();
const liftSkip='script,style,noscript,textarea,[translate="no"],#walk,.rv-notes,.ws-compare strong,select[name=product] option:not([value=""]),select[name=id] option,select[name=simulate] option:not([value=""]),select[name=parent] option:not([value=""])';
function liftTranslate(root,force=false){
  if(!root||!document.createTreeWalker||(!force&&liftLang==='en'))return;
  function paint(node,prop){
    const val=prop?node.getAttribute(prop):node.nodeValue;
    if(!val?.trim())return;
    const record=liftOriginals.get(node)||{},old=record[prop];
    if(old?.shown===val&&!force)return;
    const raw=old?.shown===val?old.raw:val;
    const shown=raw.replace(/^(\s*)(.*?)(\s*)$/s,(_,a,b,c)=>a+liftText(b)+c);
    if(val!==shown||old){record[prop]={raw,shown};liftOriginals.set(node,record)}
    if(val!==shown){
      if(prop)node.setAttribute(prop,shown);
      else node.nodeValue=shown;
    }
  }
  function visit(n){
    if(n.nodeType===3){
      if(n.nodeValue.trim()&&!n.parentElement?.closest(liftSkip))paint(n,'');
    }else if(n.nodeType===1&&(!n.closest(liftSkip)||n.tagName==='TEXTAREA')){
      for(const k of ['aria-label','title','placeholder','label'])if(n.hasAttribute(k))paint(n,k);
    }
  }
  visit(root);
  const walker=document.createTreeWalker(root,5); // elements and text
  let n;while(n=walker.nextNode())visit(n);
}
function liftLocalize(force=false){
  if(!document.documentElement)return;
  document.documentElement.lang=liftLang;
  document.title=liftStart.active()?liftStart.title():liftText(names[page])+' · ProsperSeed';
  liftTranslate(document.body,force);
}
function liftWatch(){
  if(typeof MutationObserver==='undefined')return;
  // New modal contents, recalculated totals and toasts may arrive between renders.
  const watch=new MutationObserver(changes=>{
    if(liftLang==='en')return;
    for(const change of changes){
      for(const n of change.addedNodes)if(n.isConnected)liftTranslate(n);
    }
  });
  watch.observe(document.body,{childList:true,subtree:true});
}
liftStrings(`
Language|Langwej|Lugha|Kasa
Language changes the display only. Your records and currency stay the same.|Langwej chenj wetin yu de si nɔmɔ. Yu rɛkɔd ɛn mɔni nɔ de chenj.|Lugha hubadili mwonekano tu. Rekodi na sarafu yako hubaki vilevile.|Kasa no sesa nea wuhu nkutoo. Wo nkyerɛwee ne wo sika nsesa.
Language set for this session only.|Langwej fɔ dis tɛm nɔmɔ.|Lugha imewekwa kwa kipindi hiki tu.|Kasa yi bɛyɛ adwuma saa bere yi nko.
Walk me through|Sho mi aw fɔ du am|Nionyeshe hatua|Kyerɛ me sɛnea wɔyɛ
Guide|Sho mi|Mwongozo|Kyerɛ me
Close guide|Lɔk di gayd|Funga mwongozo|To akwankyerɛ mu
Back|Go bak|Rudi|San akyi
Finish|Dɔn|Maliza|Wie
Next|Nɛks|Endelea|Toa so
Skip to workspace|Go na wok ples|Nenda kazini|Kɔ adwumam
Open|Opin|Fungua|Bue
Close dialog|Lɔk|Funga|To mu
Close navigation|Lɔk mɛnyu|Funga menyu|To nea wobɛpaw mu
Toggle navigation|Opin ɔ lɔk mɛnyu|Fungua au funga menyu|Bue anaa to nea wobɛpaw mu
Business Toolkit|Biznɛs Tul Dɛn|Zana za biashara|Adwuma nnwinnade
Primary navigation|Men mɛnyu|Menyu kuu|Nea wobɛpaw
Quick actions|Kwik wok|Njia za haraka|Nneɛma ntɛm
Workspace|Wok ples|Eneo la kazi|Adwumam
Overview|Ɔl tin|Muhtasari|Nnianim
Business overview|Biznɛs ɔl tin|Muhtasari wa biashara|Adwuma no nyinaa
Business Coach|Biznɛs Koch|Mshauri wa biashara|Adwuma ho afotu
Monthly review|Mɔnt rivyu|Tathmini ya mwezi|Bosome nhwehwɛmu
Activity log|Rɛkɔd dɛn|Rekodi za shughuli|Adwuma ho nkyerɛwee
Inventory|Stɔk|Bidhaa|Nneɛma a ɛwɔ hɔ
Statements|Ripɔt dɛn|Taarifa|Akontaabu
Planning tools|Tul fɔ plan|Zana za mipango|Nhyehyɛe nnwinnade
Pricing|Sɛt prays|Bei|Bo a wɔhyɛ
Break-even|Kɔva kɔst|Kufidia gharama|Ka a ɛso
Cash flow|Kash flo|Mtiririko wa fedha|Sika a ɛba na ɛkɔ
Financing|Lon dɛn|Mikopo|Bosea
Investment|Invɛstmɛnt|Uwekezaji|Sikato
Business growth|Biznɛs gro|Ukuaji wa biashara|Adwuma nkɔso
Marketing|Makɛtiŋ|Masoko|Dwadie
Health check|Chɛk biznɛs|Hali ya biashara|Adwuma mu tebea
Resources|Ɛp dɛn|Nyenzo|Mmoa
Guide & glossary|Gayd ɛn wɔd dɛn|Mwongozo na kamusi|Akwankyerɛ ne nsɛmfua
Settings & data|Sɛtin ɛn data|Mipangilio na data|Nhyehyɛe ne nsɛm
Activity|Aktivity|Rekodi|Nsɛm
Record|Rɛkɔd|Andika|Kyerɛw
Review|Rivyu|Tathmini|Hwehwɛ
Coach|Koch|Mshauri|Afotu
App version and updates|Vɔshɔn ɛn ɔpdet|Toleo na masasisho|Nea ɛwɔ hɔ ne nsakrae
App version ~|Ap vɔshɔn @1|Toleo la programu @1|App no fa @1
ProsperSeed version ~|ProsperSeed vɔshɔn @1|ProsperSeed toleo la @1|ProsperSeed fa @1
Saved on this device|Sɛv pan dis divays|Imehifadhiwa hapa|Yɛde asie wɔ ha
Session only|Dis tɛm nɔmɔ|Kipindi hiki tu|Saa bere yi nko
Save conflict|Sɛv prɔblɛm|Mgongano wa rekodi|Nsɛm no nhyia
Demo workspace|Dɛmo|Mfano|Nhwɛso
Demo business|Dɛmo biznɛs|Biashara ya mfano|Adwuma ho nhwɛso
Explore with illustrative records from Sierra Leone.|Tray wit ɛgzampul dɛn frɔm Salone.|Jaribu kwa mifano ya Sierra Leone.|Sɔ Sierra Leone nhwɛso hwɛ.
Choose a workspace|Pik wok ples|Chagua eneo la kazi|Paw adwumam
Practice in the demo or open your own business records on this device.|Praktis na dɛmo ɔ opin yu yon biznɛs ya.|Fanya mazoezi kwa mfano au fungua rekodi zako hapa.|Sua wɔ nhwɛso no mu anaa bue w’adwuma ho nkyerɛwee.
Explore demo|Tray dɛmo|Jaribu mfano|Sɔ nhwɛso hwɛ
My business|Mi biznɛs|Biashara yangu|M’adwuma
Open my business|Opin mi biznɛs|Fungua biashara yangu|Bue m’adwuma
Set up my business|Stat mi biznɛs|Anzisha biashara yangu|Fi m’adwuma ase
Set up your business|Stat yu biznɛs|Anzisha biashara yako|Fi w’adwuma ase
Reporting month|Mɔnt fɔ ripɔt|Mwezi wa taarifa|Bosome
Record activity|Rɛkɔd aktivity|Andika shughuli|Kyerɛw adwuma
Cash on hand|Kash we de|Fedha zilizopo|Sika a ɛwɔ hɔ
Month-end balance|Kash na mɔnt ɛnd|Salio la mwisho wa mwezi|Bosome awiei sika
Through ~|Te @1|Hadi @1|Kosi @1
Future entries|Rɛkɔd fɔ bifo|Rekodi za baadaye|Daakye nkyerɛwee
~ more than last month|@1 mɔ pas las mɔnt|@1 zaidi ya mwezi uliopita|@1 sen ɔsram a etwaam
~ less than last month|@1 lɛs pas las mɔnt|@1 chini ya mwezi uliopita|@1 sua sen ɔsram a etwaam
~ to review|@1 fɔ chɛk|@1 za kukagua|@1 a ɛsɛ sɛ wohwɛ
View all insights|Si ɔl advays|Ona hoja zote|Hwɛ afotu nyinaa
Revenue|Sel mɔni|Mauzo|Adetɔn
Total expenses|Ɔl ɛkspɛns|Jumla ya matumizi|Ka nyinaa
Net profit|Prɔfit we lef|Faida halisi|Mfaso a aka
Recorded result|Rizɔlt we yu rɛkɔd|Matokeo yaliyorekodiwa|Nea woakyerɛw
Recorded margin|Prɔfit pan 100 we yu rɛkɔd|Kiwango kilichorekodiwa|Mfaso a woakyerɛw
Profit margin|Prɔfit pan 100|Kiwango cha faida|Mfaso ɔha mu nkyem
Share of sales after recorded costs|Pat we lef afta kɔst|Sehemu ya mauzo baada ya gharama|Adetɔn mu nea aka wɔ ka akyi
For the selected month|Fɔ di mɔnt yu pik|Kwa mwezi uliochagua|Bosome a woapaw
Record sales to calculate|Rɛkɔd sel fɔ kawnt|Andika mauzo kuhesabu|Kyerɛw adetɔn na bu
Explore margin|Chɛk prɔfit pan 100|Chunguza faida|Hwehwɛ mfaso mu
Monthly performance|Aw biznɛs go ɛvri mɔnt|Matokeo ya kila mwezi|Bosome biara mu nkɔso
Sales & costs|Sel ɛn kɔst|Mauzo na gharama|Adetɔn ne ka
Sales|Sel|Mauzo|Adetɔn
Profit|Prɔfit|Faida|Mfaso
Expenses|Ɛkspɛns|Matumizi|Ka
View monthly figures|Si mɔnt nɔmba dɛn|Tazama takwimu za mwezi|Hwɛ bosome akontaabu
Month|Mɔnt|Mwezi|Bosome
Cash|Kash|Pesa|Sika
Expense breakdown|Kɔst bay kayn|Mchanganuo wa matumizi|Ka no mu nkyɛmu
Expense breakdown by category|Kɔst bay kayn|Matumizi kwa aina|Ka sɛnea ɛte
Cost of goods sold|Kɔst fɔ guds we yu sɛl|Gharama ya bidhaa zilizouzwa|Nea woatɔn no ho ka
Transportation|Transpot|Usafiri|Akwantu
Rent|Rɛnt|Kodi ya pango|Dan ka
All expense categories|Ɔl kayn ɛkspɛns|Aina zote za matumizi|Ka ahorow nyinaa
Category|Kayn|Aina|Ɔfã
Amount|Mɔni|Kiasi|Sika dodow
Employee wages|Wokman pe|Mishahara|Adwumayɛfo akatua
Electricity|Layt bil|Umeme|Kanea
Stock losses|Stɔk we lɔs|Hasara ya bidhaa|Nneɛma a ayera
Loan interest|Lon intres|Riba ya mkopo|Bosea mfɛntom
Business balances|Biznɛs balans dɛn|Salio za biashara|Adwuma sika a aka
View statements|Si ripɔt|Angalia taarifa|Hwɛ akontaabu
Gross profit|Gros prɔfit|Faida ghafi|Mfaso a edi kan
Stock at cost|Stɔk na bay prays|Bidhaa kwa gharama|Nneɛma bo
Customers owe you|Kɔstɔma dɛn o yu|Unachodai wateja|Ka a adetɔfo de wo
You owe suppliers|Yu o saplaya dɛn|Unachodaiwa na wasambazaji|Ka a wode adetɔnfo
Loan balance|Lon we lef|Salio la mkopo|Bosea a aka
What do these figures mean?|Wetin dɛn nɔmba ya min?|Takwimu hizi zina maana gani?|Akontaabu yi kyerɛ dɛn?
What does this mean?|Wetin dis min?|Hii ina maana gani?|Eyi kyerɛ dɛn?
What does this mean? Open the guide|Wetin dis min? Opin di gayd|Ina maana gani? Fungua mwongozo|Eyi kyerɛ dɛn? Bue akwankyerɛ
`);
liftStrings(`
Record sales, expenses and payments as they happen.|Rɛkɔd sel, ɛkspɛns ɛn peymɛnt we dɛn apin.|Andika mauzo, matumizi na malipo yanapotokea.|Kyerɛw adetɔn, ka ne sika a wotua bere a ɛba.
Record sale|Rɛkɔd sel|Andika mauzo|Kyerɛw adetɔn
Record expense|Rɛkɔd ɛkspɛns|Andika matumizi|Kyerɛw ka
Record other activity|Rɛkɔd ɔda tin|Andika shughuli nyingine|Kyerɛw biribi foforo
Export filtered CSV|Sɛv CSV fɔ wetin yu pik|Pakua CSV iliyochujwa|Fa nea woapaw sie sɛ CSV
Find a record|Fɛn rɛkɔd|Tafuta rekodi|Hwehwɛ nkyerɛwee
Product, customer or description|Guds, kɔstɔma ɔ ditel|Bidhaa, mteja au maelezo|Ade, adetɔni anaa nkyerɛmu
Activity type|Kayn aktivity|Aina ya shughuli|Dwumadi ko
All activities|Ɔl aktivity|Shughuli zote|Dwumadi nyinaa
Sale|Sel|Mauzo|Adetɔn
Expense|Ɛkspɛns|Matumizi|Ka
Stock purchase|Bay stɔk|Ununuzi wa bidhaa|Adetɔ
More activities|Ɔda aktivity|Shughuli zaidi|Dwumadi foforo
Inventory purchase|Bay stɔk|Ununuzi wa bidhaa|Adetɔ ma sotɔɔ
Operating expense|Kɔst fɔ rɔn biznɛs|Matumizi ya uendeshaji|Adwuma ho ka
Equipment purchase|Bay ikwipmɛnt|Ununuzi wa vifaa|Nnwinnade a wɔtɔ
Stock loss|Stɔk we lɔs|Bidhaa zilizopotea|Ade a ayera
Customer payment|Kɔstɔma pe|Malipo ya mteja|Adetɔni tua ka
Supplier payment|Pe saplaya|Malipo kwa msambazaji|Tua adetɔnfo ka
Loan received|Lon we yu gɛt|Mkopo uliopokea|Bosea a woagye
Loan repayment|Pe lon bak|Malipo ya mkopo|Bosea a wotua
Owner contribution|Ona put mɔni|Mchango wa mmiliki|Owura de sika ba
Owner withdrawal|Ona tek mɔni|Fedha alizotoa mmiliki|Owura yi sika
Depreciation|Valyu we go dɔn|Uchakavu|Bo a ɛso tew
All months|Ɔl mɔnt|Miezi yote|Asram nyinaa
Date|Det|Tarehe|Da
Description|Ditel|Maelezo|Nkyerɛmu
Actions|Wetin fɔ du|Hatua|Nea wobɛyɛ
Edit|Chenj|Hariri|Sesa
Delete|Pul|Futa|Popa
Edit activity|Chenj rɛkɔd|Hariri shughuli|Sesa nkyerɛwee
No matching activity. Record a sale or adjust your filters.|Natin nɔ mach. Rɛkɔd sel ɔ chenj wetin yu pik.|Hakuna rekodi. Andika mauzo au badili vichujio.|Biribiara ne no nhyia. Kyerɛw adetɔn anaa sesa nea woapaw.
Everyday activities|Ɛvride wok|Shughuli za kawaida|Daa dwumadi
Stock, credit and financing|Stɔk, krɛdit ɛn lon|Bidhaa, madeni na mikopo|Nneɛma, ɛka ne bosea
Product or service|Guds ɔ savis|Bidhaa au huduma|Ade anaa ɔsom
Service or untracked sale|Savis ɔ sel we nɔ de na stɔk|Huduma au mauzo bila kufuatilia bidhaa|Ɔsom anaa adetɔn a wonni akyi
Quantity|Aw mɛni|Idadi|Dodow
e.g. Delivery to Mariama|Lɛk dilivri fɔ Mariama|Mfano, mzigo wa Mariama|Nhwɛso, nneɛma kɔma Mariama
Amount received now|Mɔni yu gɛt naw|Kiasi kilichopokelewa sasa|Sika a woagye seesei
Leave blank for full payment|Liv ɛmti if dɛn pe ɔl|Acha wazi kwa malipo kamili|Sɛ wɔatua nyinaa a gyaw no kwa
Customer name|Kɔstɔma nem|Jina la mteja|Adetɔni din
Balance due date|Det fɔ pe wetin lef|Tarehe ya kulipa salio|Da a wobetua nea aka
Payment method|Aw fɔ pe|Njia ya malipo|Ɔkwan a wɔfa so tua
Mobile money|Fon mɔni|Pesa kwa simu|Momo
Bank transfer|Bank transfa|Uhamisho wa benki|Sika a wɔde fa sikakorabea
Card|Kad|Kadi|Kaad
Other|Ɔda|Nyingine|Foforo
Cancel|Kansul|Ghairi|Gyae
Save activity|Sɛv rɛkɔd|Hifadhi shughuli|Fa nkyerɛwee sie
Inventory product|Guds na stɔk|Bidhaa iliyopo|Ade a ɛwɔ hɔ
Choose a product|Pik prodɔkt|Chagua bidhaa|Paw ade
Purchase cost per unit|Bay prays fɔ wan|Gharama ya kununua moja|Biako bo a wotɔ
Optional details|Ditel if yu want|Maelezo ya hiari|Nkyerɛmu sɛ wopɛ
Amount paid now|Mɔni yu pe naw|Kiasi ulicholipa sasa|Sika a woatua seesei
Supplier or payee|Saplaya ɔ udat yu pe|Msambazaji au mpokeaji|Adetɔnfo anaa nea wutua no
Expense category|Kayn ɛkspɛns|Aina ya matumizi|Ka ko
Materials / untracked product costs|Matirial ɔ guds we nɔ de na stɔk|Vifaa au gharama zisizofuatiliwa|Nneɛma anaa ka a wonni akyi
Other operating expenses|Ɔda kɔst fɔ rɔn biznɛs|Matumizi mengine ya uendeshaji|Adwuma ho ka foforo
Add a category…|Ad kayn…|Ongeza aina…|Fa ɔfã ka ho…
New category name|Nyu kayn nem|Jina la aina mpya|Ɔfã foforo din
Customer balance to collect|Kɔstɔma mɔni fɔ kɔlɛkt|Salio la kukusanya|Adetɔni ka a wubegye
Choose an outstanding balance|Pik wetin lef fɔ pe|Chagua salio la deni|Paw ɛka a aka
Supplier bill to pay|Saplaya bil fɔ pe|Bili ya msambazaji|Adetɔnfo ka a wubetua
Loan principal repaid|Lon mɔni we yu pe bak|Deni la msingi ulilolipa|Bosea no fã a woatua
Interest paid with this repayment|Intres yu pe dis tɛm|Riba uliyolipa pamoja na deni|Mfɛntom a woatua aka ho
Check stock, review purchase costs and plan your next delivery.|Chɛk stɔk ɛn bay prays, plan yu nɛks dilivri.|Kagua bidhaa na gharama, kisha panga mzigo ujao.|Hwɛ nneɛma ne ne bo, na yɛ nea wobɛtɔ bio ho nhyehyɛe.
Add product|Ad prodɔkt|Ongeza bidhaa|Fa ade ka ho
Edit product|Chenj prodɔkt|Hariri bidhaa|Sesa ade
Record purchase|Rɛkɔd wetin yu bay|Andika ununuzi|Kyerɛw adetɔ
Record stock loss|Rɛkɔd stɔk we lɔs|Andika upotevu|Kyerɛw ade a ayera
Product|Prodɔkt|Bidhaa|Ade
On hand|We de|Zilizopo|Nea ɛwɔ hɔ
Stock value|Stɔk valyu|Thamani ya bidhaa|Nneɛma bo
Cost sold|Kɔst fɔ wetin yu sɛl|Gharama ya zilizouzwa|Nea woatɔn bo
Monthly turnover|Mɔnt tɔn ova|Mzunguko wa mwezi|Bosome mu adedannan
Status|Aw i de|Hali|Tebea
Action|Wetin fɔ du|Hatua|Anammɔn
In stock|De na stɔk|Zipo|Ɛwɔ hɔ
Low stock|Stɔk lɔw|Zimepungua|Aka kakraa bi
Review slow stock|Chɛk slo stɔk|Kagua bidhaa za polepole|Hwɛ nea ɛkyɛ
Product name|Prodɔkt nem|Jina la bidhaa|Ade no din
Supplier|Saplaya|Msambazaji|Adetɔnfo
Minimum desired stock|Di lɔwɛst stɔk yu want|Kiwango cha chini|Dodow ketewa a wopɛ
Units held on opening date|Aw mɛni yu bin gɛt we yu stat|Idadi ya mwanzo|Dodow a wode fii ase
Opening cost per unit|Fɔs kɔst fɔ wan|Gharama ya mwanzo kwa moja|Biako bo mfiase
Use opening stock only for goods you already held when your records began. Enter later deliveries as inventory purchases.|Yuz fɔs stɔk fɔ wetin yu bin gɛt we yu stat nɔmɔ. Rɛkɔd ɔda guds as wetin yu bay.|Weka bidhaa ulizokuwa nazo mwanzo tu. Andika mizigo iliyofuata kama ununuzi.|Fa nea na wowɔ mfiase nkutoo hyɛ ha. Kyerɛw nea ɛbaa akyiri sɛ adetɔ.
Save product|Sɛv prodɔkt|Hifadhi bidhaa|Fa ade sie
Inventory is off|Stɔk nɔ de wok|Ufuatiliaji umezimwa|Nneɛma akontaabu adum
Edit business profile|Chenj biznɛs ditel|Hariri biashara|Sesa adwuma ho nsɛm
Financial statements|Mɔni ripɔt dɛn|Taarifa za fedha|Sika ho akontaabu
Report period|Ripɔt tɛm|Kipindi cha taarifa|Akontaabu bere
Monthly|Ɛvri mɔnt|Kila mwezi|Bosome biara
Annual|Wan ia|Mwaka|Afe
Download CSV|Sɛv CSV|Pakua CSV|Twe CSV
Print report|Print ripɔt|Chapisha taarifa|Tintim akontaabu
Income statement|Inkɔm ripɔt|Taarifa ya mapato|Adetɔn ne ka ho akontaabu
Item|Tin|Kipengele|Ade
Operating expenses|Kɔst fɔ rɔn biznɛs|Matumizi ya uendeshaji|Adwuma ho ka
Interest expense|Intres kɔst|Gharama ya riba|Mfɛntom ka
Recorded depreciation|Valyu we yu rɛkɔd se i go dɔn|Uchakavu uliorekodiwa|Bo a ɛso atew a woakyerɛw
Cash flow summary|Kash flo shɔt ripɔt|Muhtasari wa mtiririko wa fedha|Sika a ɛba na ɛkɔ ho nsɛm
Beginning cash|Kash na stat|Salio la mwanzo|Mfiase sika
Cash received from customers|Kash frɔm kɔstɔma|Fedha kutoka kwa wateja|Sika a woagye wɔ adetɔfo hɔ
Operating cash payments|Kash yu pe fɔ rɔn biznɛs|Malipo ya uendeshaji|Adwuma ho sika a woatua
Investment-related cash flows|Kash fɔ invɛstmɛnt|Fedha za uwekezaji|Sikato ho sika
Financing-related cash flows|Kash fɔ lon ɛn ona|Fedha za ufadhili|Bosea ne owura sika
Net change in cash|Chenj na kash|Badiliko halisi la pesa|Sika mu nsakrae
Ending cash|Kash we lef|Salio la mwisho|Awiei sika
Balance sheet|Biznɛs balans ripɔt|Taarifa ya hali ya fedha|Agyapade ne ɛka ho akontaabu
Inventory at cost|Stɔk na bay prays|Bidhaa kwa gharama|Nneɛma bo
Accounts receivable|Mɔni dɛn o yu|Madeni ya wateja|Ka a wɔde wo
Equipment after depreciation|Ikwipmɛnt afta valyu go dɔn|Vifaa baada ya uchakavu|Nnwinnade bo a aka
Total assets|Ɔl wetin yu gɛt|Jumla ya mali|Agyapade nyinaa
Accounts payable|Mɔni yu o|Madeni kwa wasambazaji|Ka a wode
Outstanding loan principal|Lon mɔni we yu stil o|Deni la msingi lililobaki|Bosea a aka
Owner’s equity|Ona in pat|Mtaji wa mmiliki|Owura kyɛfa
Total liabilities and equity|Ɔl dɛt ɛn ona in pat|Jumla ya madeni na mtaji|Ɛka ne owura kyɛfa nyinaa
Open payments|Peymɛnt we lef|Malipo yanayosubiri|Ka a aka
Due|Det fɔ pe|Tarehe ya malipo|Da a wotua
Balance|Balans|Salio|Nea aka
Date unassigned|Det nɔ de|Tarehe haijawekwa|Da biara nni hɔ
All recorded balances are settled.|Ɔl bil dɔn pe.|Madeni yote yaliyorekodiwa yamelipwa.|Wɔatua ka a wɔakyerɛw no nyinaa.
`);
liftStrings(`
Pricing calculator|Prays kalkyuleta|Kikokotoo cha bei|Bo ho akontaabu
Find a unit price that covers your costs and leaves room for profit.|Fɛn prays we kɔva kɔst ɛn lef prɔfit.|Pata bei inayofidia gharama na kuacha faida.|Hwehwɛ bo a ɛkata ka so na ɛma mfaso.
Price assumptions|Prays ɛstimet|Makadirio ya bei|Bo a wohwɛ kwan
Adjust the example figures to match your business. Results update as you type.|Put yu yon nɔmba. Rizɔlt de chenj we yu rayt.|Weka takwimu zako. Matokeo hubadilika unapoandika.|Fa w’akontaabu hyɛ mu. Bere a wokyerɛw no, nea efi mu ba sesa.
Product or production cost per unit|Kɔst fɔ bay ɔ mek wan|Gharama ya kununua au kutengeneza moja|Biako a wotɔ anaa woyɛ ho ka
Packaging per unit|Pakin fɔ wan|Ufungaji wa moja|Biako a wokyekyere ho ka
Transport per unit|Transpot fɔ wan|Usafiri wa moja|Biako akwantu ka
Labour per unit|Pe fɔ mek wan|Kazi kwa moja|Biako ho adwumayɛ ka
Other variable cost per unit|Ɔda kɔst we chenj fɔ wan|Gharama nyingine badilifu kwa moja|Biako ka foforo a ɛsakra
Monthly fixed costs|Fiks kɔst ɛvri mɔnt|Gharama za kudumu kwa mwezi|Bosome ka a ɛnsesa
Expected monthly units|Aw mɛni fɔ sɛl ɛvri mɔnt|Idadi inayotarajiwa kwa mwezi|Dodow a wobɛtɔn ɔsram biara
Desired margin (%)|Prɔfit yu want (%)|Kiwango cha faida unachotaka (%)|Mfaso a wopɛ (%)
Test selling price per unit|Tray sɛl prays fɔ wan|Jaribu bei ya kuuza moja|Sɔ biako bo hwɛ
Competitor price (optional)|Ɔda sɛla prays (if yu want)|Bei ya mshindani (hiari)|Ɔkansini bo (sɛ wopɛ)
~ slider|Slayda fɔ @1|Kitelezi cha @1|Twe @1
Your results|Yu rizɔlt|Matokeo yako|Nea afi mu aba
Variable cost per unit|Kɔst we chenj fɔ wan|Gharama badilifu kwa moja|Biako ho ka a ɛsakra
Estimated full cost per unit|Ɔl kɔst fɔ wan|Makadirio ya gharama kamili kwa moja|Biako ho ka nyinaa
Minimum sustainable price|Prays fɔ kɔva kɔst|Bei ya chini ya kufidia gharama|Bo a ɛbɛkata ka so
Suggested price|Prays fɔ tray|Bei iliyopendekezwa|Bo a yɛkyerɛ
Contribution at your price|Wetin lef fɔ fiks kɔst|Mchango kwa bei yako|Nea ɛka de tua ka a ɛnsesa
Monthly profit at your price|Mɔnt prɔfit na yu prays|Faida ya mwezi kwa bei yako|Bosome mfaso wɔ wo bo so
Margin at your price|Prɔfit pan 100 na yu prays|Kiwango cha faida kwa bei yako|Mfaso ɔha mu nkyem wɔ wo bo so
Break-even calculator|Kalkyuleta fɔ kɔva kɔst|Kikokotoo cha kufidia gharama|Ka a ɛso ho akontaabu
Work out how many sales you need to cover your costs.|Kawnt aw mɛni yu fɔ sɛl fɔ kɔva kɔst.|Hesabu idadi ya mauzo ya kufidia gharama.|Bu dodow a ɛsɛ sɛ wotɔn na akata ka so.
Monthly assumptions|Mɔnt ɛstimet|Makadirio ya mwezi|Nea wohwɛ kwan bosome biara
Selling price per unit|Sɛl prays fɔ wan|Bei ya kuuza moja|Biako bo a wode tɔn
Target monthly profit|Prɔfit yu want fɔ di mɔnt|Lengo la faida ya mwezi|Bosome mfaso botae
Contribution per unit|Wetin wan lef fɔ fiks kɔst|Mchango wa moja|Nea ɛka wɔ biako mu
Break-even units|Aw mɛni fɔ kɔva kɔst|Idadi ya kufidia gharama|Dodow a ɛbɛkata ka so
Break-even sales revenue|Sel mɔni fɔ kɔva kɔst|Mauzo ya kufidia gharama|Adetɔn a ɛbɛkata ka so
Expected monthly profit|Prɔfit yu tink yu go gɛt|Faida ya mwezi inayotarajiwa|Bosome mfaso a wohwɛ kwan
Units for target profit|Aw mɛni fɔ rich tagɛt|Idadi ya kufikia faida lengwa|Dodow a ɛbɛma woanya mfaso a wopɛ
Margin of safety|Aw far sel kin go dɔn|Kiwango cha usalama|Adetɔn a ebetumi atew ansa na woahwere
Revenue and costs by units sold|Sel ɛn kɔst bay aw mɛni yu sɛl|Mauzo na gharama kwa idadi iliyouzwa|Adetɔn ne ka sɛnea woatɔn
Break-even at ~ units|@1 kɔva kɔst|@1 hufidia gharama|@1 kata ka so
~ units|@1 tin|Bidhaa @1|Nneɛma @1
● Revenue|● Sel|● Mauzo|● Adetɔn
● Total cost|● Ɔl kɔst|● Gharama yote|● Ka nyinaa
● Fixed cost|● Fiks kɔst|● Gharama za kudumu|● Ka a ɛnsesa
Sell ~ whole units to cover monthly costs. Each additional unit contributes ~.|Sɛl @1 fɔ kɔva kɔst. Ɛvri ɛkstra wan ad @2.|Uza @1 kufidia gharama. Kila moja zaidi huchangia @2.|Tɔn @1 na akata ka so. Biara a ɛka ho de @2 ba.
Link to a product plan|Jɔyn to prodɔkt plan|Unganisha na mpango wa bidhaa|Fa bata ade ho nhyehyɛe ho
Unreachable|I nɔ pɔsibul|Haiwezekani|Ɛremma mu
Cash flow planner|Kash flo plan|Mpango wa mtiririko wa fedha|Sika a ɛba na ɛkɔ ho nhyehyɛe
See when cash arrives, when bills fall due, and how much you could have left.|Chɛk we kash de kam, we fɔ pe bil ɛn wetin go lef.|Angalia wakati wa kupokea na kulipa pesa na salio litakalobaki.|Hwɛ bere a sika bɛba, bere a wubetua ka ne sika a ɛbɛka.
Forecast scenario|Kayn plan|Hali ya makadirio|Tebea a wohwɛ kwan
Expected|Wetin yu tink|Inayotarajiwa|Nea wohwɛ kwan
Optimistic|If i bɛtɛ|Nzuri|Nea eye
Pessimistic|If i bad|Ngumu|Nea emu yɛ den
Forecast assumptions|Plan ɛstimet|Misingi ya makadirio|Nea akontaabu no gyina so
Add cash flow|Ad kash flo|Ongeza mtiririko|Fa sika a ɛba anaa ɛkɔ ka ho
Add a cash flow|Ad kash flo|Ongeza mtiririko|Fa sika a ɛba anaa ɛkɔ ka ho
Edit cash flow|Chenj kash flo|Hariri mtiririko|Sesa sika a ɛba anaa ɛkɔ
Lowest month-end cash|Lɔwɛst kash na mɔnt ɛnd|Salio la chini zaidi|Awiei sika ketewa koraa
Cash after 12 months|Kash afta 12 mɔnt|Salio baada ya miezi 12|Sika wɔ asram 12 akyi
Cash first falls below zero in|Kash stat fɔ shɔt na|Pesa zinaanza kupungua chini ya sifuri mwezi wa|Sika renso afi
. The estimated gap is ~. Check which customer payments could arrive earlier or which purchases could wait.|. Yu kin shɔt @1. Chɛk udat kin pe kwik ɔ wetin kin wet.|. Upungufu unakadiriwa kuwa @1. Angalia malipo yanayoweza kuja mapema au ununuzi unaoweza kusubiri.|. Sika a ehia yɛ @1. Hwɛ nea wubetumi agye ntɛm anaa nea wobɛtwɛn atɔ.
12-month cash forecast|Kash plan fɔ 12 mɔnt|Makadirio ya miezi 12|Asram 12 ho sika
Beginning|Stat|Mwanzo|Mfiase
Cash in|Kash in|Pesa zinazoingia|Sika a ɛba
Cash out|Kash aut|Pesa zinazotoka|Sika a ɛkɔ
Ending|Ɛnd|Mwisho|Awiei
Planned cash flows|Kash we yu plan|Mtiririko uliopangwa|Sika ho nhyehyɛe
First month|Fɔs mɔnt|Mwezi wa kwanza|Bosome a edi kan
Frequency|Aw ɔftin|Marudio|Mpɛn dodow
Scenario|Plan|Hali|Tebea
Cash sales|Kash sel|Mauzo ya pesa taslimu|Adetɔn a wogye sika
All|Ɔl|Zote|Nyinaa
Customer payments|Kɔstɔma peymɛnt|Malipo ya wateja|Adetɔfo sika
Inventory purchases|Stɔk we yu bay|Ununuzi wa bidhaa|Adetɔ
Loan repayments|Pe lon bak|Malipo ya mikopo|Bosea a wotua
Equipment purchases|Ikwipmɛnt we yu bay|Ununuzi wa vifaa|Nnwinnade a wotɔ
Once|Wan tɛm|Mara moja|Pɛnkoro
First forecast month|Fɔs mɔnt na plan|Mwezi wa kwanza wa makadirio|Nhyehyɛe no bosome a edi kan
Beginning cash override (optional)|Chenj fɔs kash (if yu want)|Badili salio la mwanzo (hiari)|Sesa mfiase sika (sɛ wopɛ)
~ cash in (%)|@1 kash in (%)|@1 pesa zinazoingia (%)|@1 sika a ɛba (%)
~ cash out (%)|@1 kash aut (%)|@1 pesa zinazotoka (%)|@1 sika a ɛkɔ (%)
Save assumptions|Sɛv ɛstimet|Hifadhi makadirio|Fa akontaabu sie
Cash flow type|Kayn kash flo|Aina ya mtiririko|Sika no ko
Owner contributions|Mɔni ona put|Michango ya mmiliki|Sika a owura de ba
Owner withdrawals|Mɔni ona tek|Fedha za mmiliki anazotoa|Sika a owura yi
Loan proceeds|Lon mɔni|Fedha za mkopo|Bosea sika
Cash amount|Aw mɔch kash|Kiasi cha pesa|Sika dodow
Last month for recurring flow (optional)|Las mɔnt fɔ ripit (if yu want)|Mwezi wa mwisho wa kurudia (hiari)|Bosome a etwa to (sɛ wopɛ)
Applies to|Fɔ us plan|Inatumika kwa|Tebea a ɛfa ho
Save cash flow|Sɛv kash flo|Hifadhi mtiririko|Fa sika ho nhyehyɛe sie
`);
liftStrings(`
Loan comparison|Kɔmpia lon|Ulinganisho wa mikopo|Bosea ntotoho
See the cost and cash commitment of two financing offers.|Chɛk kɔst ɛn peymɛnt fɔ tu lon.|Linganisha gharama na malipo ya mikopo miwili.|Hwɛ bosea abien ho ka ne nea wubetua.
Compare financing offers|Kɔmpia lon dɛn|Linganisha ofa za mikopo|Toto bosea ahorow ho
Offer A|Ɔfa A|Ofa A|Bosea A
Offer B|Ɔfa B|Ofa B|Bosea B
Loan amount|Lon mɔni|Kiasi cha mkopo|Bosea dodow
Interest structure|Kayn intres|Aina ya riba|Mfɛntom ko
Reducing balance|Pan wetin lef|Salio linalopungua|Ka a aka so
Flat rate|Pan fɔs lon|Riba tambarare|Kan bosea no so
Interest-free|Intres nɔ de|Bila riba|Mfɛntom nni mu
Annual rate (%)|Ia intres (%)|Riba kwa mwaka (%)|Afe mfɛntom (%)
Payment frequency|Aw ɔftin yu pe|Marudio ya malipo|Mpɛn dodow a wutua
Weekly|Ɛvri wik|Kila wiki|Nnawɔtwe biara
Quarterly|Ɛvri 3 mɔnt|Kila miezi mitatu|Asram abiɛsa biara
Yearly|Ɛvri ia|Kila mwaka|Afe biara
Number of payments|Aw mɛni peymɛnt|Idadi ya malipo|Mpɛn dodow
Upfront origination fee|Fi we yu pe fɔs|Ada ya kuanzisha mkopo|Mfiase ka
Monthly cash available before debt (optional)|Kash fɔ mɔnt bifo dɛt (if yu want)|Fedha za mwezi kabla ya madeni (hiari)|Bosome sika ansa na woatua ka (sɛ wopɛ)
Existing monthly debt payments (enter 0 if none)|Dɛt yu de pe ɛvri mɔnt (put 0 if nɔn nɔ de)|Malipo ya madeni kwa mwezi (weka 0 kama hakuna)|Ka a wutua ɔsram biara (sɛ enni hɔ a kyerɛw 0)
Measure|Wetin fɔ kɔmpia|Kipimo|Nea wɔsusuw
Typical first payment|Fɔs peymɛnt|Malipo ya kwanza|Tua a edi kan
Cash received after fee|Kash afta fi|Fedha baada ya ada|Sika wɔ mfiase ka akyi
Total interest|Ɔl intres|Jumla ya riba|Mfɛntom nyinaa
Total instalments|Ɔl peymɛnt|Jumla ya malipo|Nea wutua nyinaa
Borrowing cost incl. fee|Kɔst fɔ bɔro wit fi|Gharama ya mkopo na ada|Bosea ho ka ne mfiase ka
Monthly equivalent|Aw mɔch fɔ wan mɔnt|Kiasi kwa mwezi|Nea ɛyɛ ɔsram biara
Monthly cash after all debt|Kash afta ɔl dɛt|Fedha baada ya madeni yote|Bosome sika wɔ ɛka akyi
Add cash and debt|Ad kash ɛn dɛt|Weka pesa na madeni|Fa sika ne ɛka ka ho
Debt service coverage|Aw kash kɔva dɛt|Uwezo wa kulipa madeni|Tumi a wowɔ sɛ wutua ka
Offer ~ repayment schedule · ~ payments|Ɔfa @1 peymɛnt list · @2 peymɛnt|Ratiba ya ofa @1 · malipo @2|Bosea @1 tua nhyehyɛe · mpɛn @2
Payment|Peymɛnt|Malipo|Tua
Interest|Intres|Riba|Mfɛntom
Principal|Lon mɔni|Deni la msingi|Bosea ankasa
Investment calculator|Invɛstmɛnt kalkyuleta|Kikokotoo cha uwekezaji|Sikato ho akontaabu
Test when an investment could pay back and how much cash it could add.|Chɛk we yu mɔni go kam bak ɛn aw mɔch i go ad.|Kadiria muda wa kurudisha mtaji na fedha za ziada.|Hwɛ bere a wo sika bɛsan aba ne nea ɛbɛka ho.
Investment assumptions|Invɛstmɛnt ɛstimet|Makadirio ya uwekezaji|Sikato ho nhyehyɛe
Initial investment|Fɔs mɔni we yu put|Mtaji wa mwanzo|Sika a wode fi ase
Additional revenue per year|Ɛkstra sel mɔni ɛvri ia|Mauzo ya ziada kwa mwaka|Adetɔn foforo afe biara
Additional operating costs per year|Ɛkstra kɔst ɛvri ia|Gharama za ziada kwa mwaka|Adwuma ho ka foforo afe biara
Useful life in years|Aw mɛni ia fɔ yuz am|Miaka ya matumizi|Mfe a wode bɛyɛ adwuma
Sale proceeds at end of life|Sɛl prays na ɛnd|Bei ya kuuza mwishoni|Bo a wobɛtɔn wɔ awiei
Annual net operating cash flows (optional)|Kash we lef ɛvri ia (if yu want)|Pesa halisi kwa mwaka (hiari)|Afe biara sika a aka (sɛ wopɛ)
Discount rate (%)|Diskaunt ret (%)|Kiwango cha punguzo (%)|Nea wɔde tew bo so (%)
Test revenue decline (%)|Tray lɛs sel (%)|Jaribu kupungua kwa mauzo (%)|Sɔ adetɔn a ɛtew hwɛ (%)
Test cost increase (%)|Tray mɔ kɔst (%)|Jaribu kupanda kwa gharama (%)|Sɔ ka a ɛkɔ soro hwɛ (%)
Payback period|Tɛm fɔ gɛt mɔni bak|Muda wa kurudisha mtaji|Bere a sika san ba
~ years|@1 ia|Miaka @1|Mfe @1
Beyond useful life|Afta di tɛm fɔ yuz am|Baada ya muda wa matumizi|Bere a wode bɛyɛ adwuma akyi
Lifetime return|Ritɔn fɔ ɔl di ia dɛn|Faida ya muda wote|Mfe no nyinaa mu mfaso
Net cash gain over life|Kash yu gen fɔ ɔl di ia|Ongezeko halisi la pesa kwa muda wote|Mfe no nyinaa mu sika a woanya
Net cash gain|Kash yu gen|Ongezeko halisi la pesa|Sika a woanya
Payback|Peybak|Kurejesha mtaji|Sika san ba
Lower revenue|Lɛs sel|Mauzo madogo|Adetɔn a ɛso atew
Higher costs|Mɔ kɔst|Gharama kubwa|Ka a akɔ soro
Both changes|Ɔl tu chenj|Yote mawili|Nsakrae abien no
Annual cash flows and advanced NPV|Kash flo ɛvri ia ɛn NPV|Fedha za kila mwaka na NPV|Afe biara sika ne NPV
Net present value at ~ is|NPV na @1 na|Thamani halisi ya sasa kwa @1 ni|Ɛnnɛ bo wɔ @1 yɛ
. It discounts year-end receipts and payments to today’s value.|. I put kash na ia ɛnd na tide valyu.|. Inabadilisha pesa za mwisho wa mwaka kuwa thamani ya leo.|. Ɛdan afe awiei sika ma ɛyɛ nnɛ bo.
Year|Ia|Mwaka|Afe
Operating cash|Kash fɔ biznɛs|Pesa za shughuli|Adwuma sika
Resale|Sɛl bak|Uuzaji tena|San tɔn
Cumulative cash|Ɔl kash so far|Jumla ya pesa hadi sasa|Sika a aboaboa ano
Marketing tracker|Chɛk makɛtiŋ|Ufuatiliaji wa masoko|Dawurubɔ nhwehwɛmu
See which promotions bring customers and earn a profit.|Si us advert briŋ kɔstɔma ɛn prɔfit.|Angalia matangazo yanayoleta wateja na faida.|Hwɛ dawurubɔ a ɛde adetɔfo ne mfaso ba.
Add campaign|Ad advert|Ongeza kampeni|Fa dawurubɔ ka ho
Add a campaign|Ad advert|Ongeza kampeni|Fa dawurubɔ ka ho
Edit campaign|Chenj advert|Hariri kampeni|Sesa dawurubɔ
Campaigns|Advert dɛn|Kampeni|Dawurubɔ
Advertising spend|Advert mɔni|Gharama ya matangazo|Dawurubɔ ka
Profit after advertising|Prɔfit afta advert|Faida baada ya matangazo|Mfaso wɔ dawurubɔ akyi
Compare attention, sales, and money left after product costs and advertising. Record the actual sales and expenses in Activity once.|Kɔmpia pipul we si am, sel ɛn prɔfit afta guds ɛn advert kɔst. Put rial sel ɛn kɔst wan tɛm na Aktivity.|Linganisha waliovutiwa, mauzo na faida baada ya gharama za bidhaa na matangazo. Andika mauzo na matumizi halisi mara moja kwenye rekodi.|Toto wɔn a wohui, adetɔn ne nea ɛka wɔ nneɛma ne dawurubɔ ka akyi ho. Kyerɛw adetɔn ne ka ankasa pɛnkoro.
Cost per customer|Kɔst fɔ wan kɔstɔma|Gharama kwa mteja|Adetɔni biara ho ka
Reach to customer|Pat we bay|Walioona na kununua|Wɔn a wohui na wɔtɔe
Revenue per unit of ad spend|Sel fɔ ɛvri 1 pan advert|Mauzo kwa kila 1 ya tangazo|Adetɔn wɔ dawurubɔ 1 biara ho
Campaign profit|Advert prɔfit|Faida ya kampeni|Dawurubɔ mfaso
What do the campaign measures mean?|Wetin di advert nɔmba dɛn min?|Vipimo vya kampeni vina maana gani?|Dawurubɔ akontaabu no kyerɛ dɛn?
Campaign name|Advert nem|Jina la kampeni|Dawurubɔ din
Channel|Usay yu sho am|Njia|Ɔkwan
Facebook advertising|Facebook advert|Matangazo ya Facebook|Facebook dawurubɔ
WhatsApp marketing|WhatsApp advert|Masoko ya WhatsApp|WhatsApp dawurubɔ
Flyers|Advert pepa|Vipeperushi|Nkrataa
Referral programs|Briŋ ɔda pipul|Mapendekezo ya wateja|Adetɔfo frɛ afoforo
Local promotions|Advert na di eria|Matangazo ya eneo|Mpɔtam dawurubɔ
Word of mouth|Mɔt to mɔt|Mdomo kwa mdomo|Ano asɛm
People reached|Pipul we si am|Waliofikiwa|Wɔn a wohui
Inquiries|Pipul we aks|Maulizo|Wɔn a wobisae
Customers acquired|Nyu kɔstɔma|Wateja wapya|Adetɔfo foforo
Revenue attributed to campaign|Sel frɔm advert|Mauzo ya kampeni|Adetɔn a dawurubɔ de bae
Cost of products or services sold|Kɔst fɔ guds ɔ savis we yu sɛl|Gharama ya bidhaa au huduma zilizouzwa|Ade anaa ɔsom a woatɔn ho ka
Save campaign|Sɛv advert|Hifadhi kampeni|Fa dawurubɔ sie
~ reached|@1 si am|@1 walifikiwa|@1 huu no
~ inquiries|@1 aks|Maulizo @1|@1 bisae
~ acquired|@1 bay|@1 walinunua|@1 tɔe
Sales ~ · Product costs ~ · Advertising ~|Sel @1 · Kɔst @2 · Advert @3|Mauzo @1 · Gharama @2 · Matangazo @3|Adetɔn @1 · Ka @2 · Dawurubɔ @3
Track your first promotion|Chɛk yu fɔs advert|Fuatilia tangazo la kwanza|Hwɛ wo dawurubɔ a edi kan
Business health check|Chɛk aw biznɛs de|Hali ya biashara|Adwuma mu tebea
Review your cash, earnings, stock, and ability to manage the months ahead.|Chɛk kash, prɔfit, stɔk ɛn aw fɔ di mɔnt dɛn we de kam.|Kagua pesa, faida, bidhaa na mipango ya miezi ijayo.|Hwɛ sika, mfaso, nneɛma ne asram a ɛreba.
Profitability|Aw yu de mek prɔfit|Uwezo wa kupata faida|Mfaso a wunya
Next step|Nɛks tin fɔ du|Hatua inayofuata|Anammɔn a edi hɔ
Liquidity|Kash fɔ pe bil|Uwezo wa kulipa bili|Sika a ɛwɔ hɔ de tua ka
Debt management|Aw yu de pe dɛt|Usimamizi wa madeni|Ɛka ho nhyehyɛe
Operational efficiency|Aw yu de yuz stɔk|Ufanisi wa shughuli|Adwuma a ɛkɔ so yiye
Financial resilience|Rɛdi fɔ at tɛm|Ustahimilivu wa kifedha|Sika ho ahoboa
~ net margin|@1 prɔfit|Faida halisi @1|Mfaso @1
~ cash available|@1 kash de|Fedha zilizopo @1|Sika a ɛwɔ hɔ @1
~ outstanding|@1 we yu o|Deni @1|Ka a aka @1
~ held in stock|@1 na stɔk|Bidhaa za @1|Nneɛma bo @1
First gap in ~|Fɔs shɔt na @1|Upungufu wa kwanza @1|Bere a edi kan a ɛrenso @1
Compare bill due dates with expected collections.|Kɔmpia bil det wit det fɔ kɔlɛkt.|Linganisha tarehe za malipo na makusanyo.|Toto da a wutua ka ne da a wugye sika ho.
Test delaying equipment purchases or collecting earlier.|Tray wet fɔ bay ikwipmɛnt ɔ kɔlɛkt kwik.|Jaribu kuchelewesha ununuzi wa vifaa au kukusanya mapema.|Sɔ sɛ wobɛtwɛn atɔ nnwinnade anaa wobegye sika ntɛm.
`);
liftStrings(`
Review a change, check the records and choose a next step.|Luk wetin chenj, chɛk rɛkɔd ɛn pik wetin fɔ du.|Chunguza badiliko, kagua rekodi na uchague hatua.|Hwɛ nsakrae no ne nkyerɛwee no na paw nea wobɛyɛ.
Adjust alerts|Sɛt alɛt|Rekebisha arifa|Sesa nkaebɔ
How these checks work|Aw dɛn chɛk ya de wok|Jinsi ukaguzi unavyofanya kazi|Sɛnea yɛhwɛ nsɛm yi
Plan ahead|Plan bifo|Panga mapema|Di kan yɛ nhyehyɛe
Questions to explore|Kwɛstyɔn fɔ chɛk|Maswali ya kuchunguza|Nsɛmmisa a wobɛhwɛ
Cash flow & profit|Kash flo ɛn prɔfit|Mtiririko wa fedha na faida|Sika a ɛba na ɛkɔ ne mfaso
Review cash flow forecast|Chɛk kash plan|Kagua makadirio ya fedha|Hwɛ sika ho nhyehyɛe
Read lesson|Rid lɛsin|Soma somo|Kenkan adesua
Mark reviewed|Mak se yu dɔn chɛk|Weka alama ya ukaguzi|Hyɛ agyirae sɛ woahwɛ
Reviewed|Dɔn chɛk|Imekaguliwa|Woahwɛ
Reopen insight|Opin bak|Fungua tena|San bue
Positive development|Gud chenj|Hatua nzuri|Nkɔso
Worth investigating|I gud fɔ chɛk|Inafaa kuchunguza|Ɛfata nhwehwɛmu
Investigate margin|Chɛk prɔfit pan 100|Chunguza kiwango cha faida|Hwehwɛ mfaso mu
Review records|Chɛk rɛkɔd|Kagua rekodi|Hwɛ nkyerɛwee
Test a price|Tray prays|Jaribu bei|Sɔ bo hwɛ
Review inventory|Chɛk stɔk|Kagua bidhaa|Hwɛ nneɛma
Open worksheet|Opin wok pepa|Fungua zoezi|Bue dwumadi
Review marketing tracker|Chɛk advert|Kagua kampeni|Hwɛ dawurubɔ
A forecast cash gap is worth reviewing|Chɛk we kash go shɔt|Chunguza upungufu wa pesa unaotarajiwa|Hwɛ sika a ebetumi abɔ
~ shows an estimated month-end gap of ~ in the Expected scenario.|Na @1 yu kin shɔt @2 na mɔnt ɛnd pan di plan.|Kwa hali inayotarajiwa, @1 huenda ukapungukiwa na @2 mwisho wa mwezi.|Wɔ @1 awiei no, sika betumi abɔ @2 sɛnea wohwɛ kwan no.
Your recorded profit margin has declined|Prɔfit pan 100 dɔn go dɔn|Kiwango cha faida kimeshuka|Mfaso ɔha mu nkyem so atew
Your recorded margin has declined|Prɔfit pan 100 dɔn go dɔn|Kiwango ulichorekodi kimeshuka|Mfaso a woakyerɛw so atew
Your recorded profit margin has improved|Prɔfit pan 100 dɔn go ɔp|Kiwango cha faida kimepanda|Mfaso ɔha mu nkyem akɔ soro
Your recorded margin has improved|Prɔfit pan 100 dɔn go ɔp|Kiwango ulichorekodi kimepanda|Mfaso a woakyerɛw akɔ soro
Recorded costs are growing faster than revenue|Kɔst de go ɔp kwik pas sel|Gharama zinaongezeka haraka kuliko mauzo|Ka kɔ soro ntɛm sen adetɔn
Recorded sales have slowed|Sel dɔn go dɔn|Mauzo yamepungua|Adetɔn so atew
Recorded unit cost increased|Kɔst fɔ wan dɔn go ɔp|Gharama ya moja imeongezeka|Biako ho ka akɔ soro
You recorded earnings, but cash fell|Yu mek prɔfit, bɔt kash go dɔn|Umerekodi faida lakini pesa zimepungua|Woakyerɛw mfaso nanso sika so atew
Recorded cash is below zero|Kash na rɛkɔd lɛs pas zero|Salio liko chini ya sifuri|Sika a woakyerɛw no nnu hwee
Customer payments to follow up|Kɔstɔma peymɛnt fɔ chɛk|Malipo ya wateja ya kufuatilia|Adetɔfo ka a ɛsɛ sɛ wudi akyi
Supplier payments to review|Saplaya peymɛnt fɔ chɛk|Malipo kwa wasambazaji ya kukagua|Adetɔnfo ka a ɛsɛ sɛ wohwɛ
Products at your reorder level|Guds we rich lɔw limit|Bidhaa zimefikia kiwango cha kuagiza|Nneɛma a adu bere a wobɛsan atɔ
Stock with no recent recorded sale|Stɔk we nɔ sɛl letli|Bidhaa bila mauzo ya karibuni|Nneɛma a wɔntɔnee nnansa yi
A recorded promotion is worth reviewing|Chɛk wan advert|Kuna kampeni ya kukagua|Hwɛ dawurubɔ bi mu
Did supplier prices, discounts or the mix of products sold change?|Bay prays, diskaunt ɔ di guds dɛn we yu sɛl chenj?|Bei za wasambazaji, punguzo au aina ulizouza zilibadilika?|Nneɛma bo, bo a wotew so anaa nneɛma a wotɔn sesae anaa?
Which costs grew? Were any unusual or recorded in a different period?|Us kɔst go ɔp? Ɛni wan bin difrɛn ɔ na ɔda mɔnt yu rɛkɔd am?|Gharama zipi zilipanda? Zilikuwa za kipekee au za kipindi kingine?|Ka bɛn na ɛkɔɔ soro? Na ɛyɛ soronko anaa wokyerɛw wɔ bere foforo mu?
What would a different price or unit cost do to contribution and break-even?|Aw ɔda prays ɔ kɔst go chenj wetin lef ɛn aw mɛni fɔ kɔva kɔst?|Bei au gharama tofauti ingeathirije mchango na kiwango cha kufidia gharama?|Sɛ bo anaa ka sesa a, ɛbɛka nea ɛka ne dodow a ɛkata ka so dɛn?
You kept less of each unit of revenue after recorded costs. These are recorded results, not proof of all actual costs or of a particular cause.|Lɛs lef pan ɛvri sel afta kɔst. Rɛkɔd nɔ de sho ɔl kɔst ɔ wetin mek am chenj.|Ulibakiza sehemu ndogo ya mauzo baada ya gharama. Rekodi pekee hazithibitishi gharama zote wala sababu.|Sika kakraa bi na ɛka wɔ adetɔn mu. Nkyerɛwee yi nkutoo ntumi nkyerɛ ka nyinaa ne nea ɛde baa.
~ (~ percentage points lower)|@1 (@2 pɔynt dɔn)|@1 (chini kwa pointi @2)|@1 (atew @2)
~ (~ percentage points higher)|@1 (@2 pɔynt ɔp)|@1 (juu kwa pointi @2)|@1 (akɔ soro @2)
~ percentage points|@1 pɔynt na 100|Pointi @1 za asilimia|Ɔha mu nkyem @1
Its share of sales moved from ~ to ~.|In pat pan sel chenj frɔm @1 to @2.|Sehemu yake ya mauzo ilitoka @1 hadi @2.|Ne kyɛfa wɔ adetɔn mu fi @1 kɔɔ @2.
No current insight to review|Natin nɔ de fɔ chɛk naw|Hakuna hoja ya kukagua sasa|Biribiara nni hɔ a wobɛhwɛ seesei
Open Activity|Opin Aktivity|Fungua rekodi|Bue nkyerɛwee
Explore LIFT lessons|Si LIFT lɛsin dɛn|Chunguza masomo ya LIFT|Hwɛ LIFT adesua
Previous month|Las mɔnt|Mwezi uliopita|Ɔsram a etwaam
Next month|Nɛks mɔnt|Mwezi ujao|Ɔsram a edi hɔ
Monthly review sections|Pat dɛn na mɔnt rivyu|Sehemu za tathmini|Bosome nhwehwɛmu afã
Goals & results|Tagɛt ɛn rizɔlt|Malengo na matokeo|Botae ne nea ɛbae
Margin changes|Prɔfit chenj|Badiliko la faida|Mfaso mu nsakrae
What if?|If?|Je, ikiwa?|Sɛ ɛba sɛ?
Goals and actuals|Tagɛt ɛn wetin apin|Malengo na hali halisi|Botae ne nea ɛbae
Example targets for the demo shop|Tagɛt ɛgzampul fɔ dɛmo|Malengo ya duka la mfano|Nhwɛso no botae
Edit goals|Chenj tagɛt|Hariri malengo|Sesa botae
Set goals|Sɛt tagɛt|Weka malengo|Hyɛ botae
No goal set|Tagɛt nɔ de|Hakuna lengo|Botae nni hɔ
Full month through ~.|Ful mɔnt to @1.|Mwezi mzima hadi @1.|Bosome mũ kosi @1.
Goal ~|Tagɛt @1|Lengo @1|Botae @1
Limit ~|Limit @1|Kikomo @1|Ano hye @1
Expense limit|Ɛkspɛns limit|Kikomo cha matumizi|Ka ano hye
Closing cash|Kash na ɛnd|Salio la mwisho|Awiei sika
Plan next month|Plan nɛks mɔnt|Panga mwezi ujao|Yɛ ɔsram foforo ho nhyehyɛe
Product break-even|Aw mɛni fɔ kɔva kɔst|Kufidia gharama za bidhaa|Nea ɛbɛkata ade no ka so
Choose a product and compare recorded units sold with the units needed to cover its share of costs.|Pik prodɔkt. Kɔmpia aw mɛni yu sɛl wit aw mɛni fɔ kɔva in kɔst.|Chagua bidhaa ulinganishe idadi iliyouzwa na inayohitajika kufidia sehemu yake ya gharama.|Paw ade na fa dodow a woatɔn toto nea ɛbɛkata ne ka so ho.
Set a unit plan|Sɛt prodɔkt plan|Panga idadi|Yɛ ade ho nhyehyɛe
Where did the cash go?|Usay di kash go?|Pesa zilienda wapi?|Sika no kɔɔ he?
Opening cash|Kash na stat|Salio la mwanzo|Mfiase sika
Cash rose by ~|Kash go ɔp @1|Pesa ziliongezeka kwa @1|Sika kɔɔ soro @1
Cash fell by ~|Kash go dɔn @1|Pesa zilipungua kwa @1|Sika so tew @1
No net change in cash|Kash nɔ chenj|Hakuna badiliko la pesa|Sika nsesae
Received from customers|Frɔm kɔstɔma|Kutoka kwa wateja|Nea adetɔfo tuae
Operating payments|Pe fɔ rɔn biznɛs|Malipo ya uendeshaji|Adwuma ho sika
Equipment payments|Pe fɔ ikwipmɛnt|Malipo ya vifaa|Nnwinnade ho sika
Loans and owner transfers|Lon ɛn ona mɔni|Mikopo na fedha za mmiliki|Bosea ne owura sika
Check cash count|Chɛk kash kawnt|Hakiki pesa ulizohesabu|Hwɛ sika a woakan
Review activity|Chɛk aktivity|Kagua rekodi|Hwɛ nkyerɛwee
Why can cash differ from profit?|Wetin mek kash difrɛn frɔm prɔfit?|Kwa nini pesa na faida hutofautiana?|Adɛn na sika ne mfaso yɛ soronko?
Unpaid sales can add to earnings before you collect. Stock purchases use cash before the goods sell. Loan principal and owner withdrawals move cash without reducing profit.|Krɛdit sel kin ad prɔfit bifo dɛn pe. Bay stɔk tek kash bifo yu sɛl. Pe lon prinsipal ɔ tek ona mɔni de ridyus kash, bɔt prɔfit nɔ go dɔn.|Mauzo ya mkopo yanaweza kuleta faida kabla ya malipo. Ununuzi hutumia fedha kabla ya mauzo. Kulipa deni la msingi na kutoa pesa za mmiliki hupunguza pesa bila kupunguza faida.|Adetɔn wɔ bosea so de mfaso ba ansa na woagye sika. Adetɔ gye sika ansa na woatɔn. Bosea ankasa a wutua ne sika a owura yi tew sika so a ɛntew mfaso so.
Notes and next step|Not ɛn nɛks tin|Maelezo na hatua ijayo|Nsɛm ne anammɔn a edi hɔ
Write review|Rayt rivyu|Andika tathmini|Kyerɛw nhwehwɛmu
Pick one change to try. You can check it off here or on the overview.|Pik wan chenj fɔ tray. Mak am ya ɔ na ɔl tin we yu dɔn.|Chagua badiliko moja. Weka alama hapa au kwenye muhtasari ukimaliza.|Paw nsakrae baako sɔ hwɛ. Hyɛ agyirae wɔ ha anaa nnianim bere a woawie.
Open LIFT worksheets|Opin LIFT wok pepa|Fungua mazoezi ya LIFT|Bue LIFT dwumadi
Export monthly review CSV|Sɛv mɔnt rivyu CSV|Pakua CSV ya tathmini|Twe bosome nhwehwɛmu CSV
`);
liftStrings(`
Test a change|Tray chenj|Jaribu badiliko|Sɔ nsakrae hwɛ
What moved the margin?|Wetin chenj prɔfit pan 100?|Nini kilibadili kiwango cha faida?|Dɛn na ɛsesaa mfaso no?
Tap a cost to inspect it. Each bar shows the effect on margin in percentage points.|Tɔch kɔst fɔ chɛk am. Ɛvri ba sho aw i chenj prɔfit pan 100.|Gusa gharama kuikagua. Kila mstari unaonyesha athari kwa pointi za asilimia.|Mia ka no hwɛ mu. Dua biara kyerɛ sɛnea ɛsesaa mfaso ɔha mu nkyem.
Reduced margin|Ridyus prɔfit|Ilipunguza faida|Ɛtew mfaso so
Raised margin|Ad prɔfit|Iliongeza faida|Ɛmaa mfaso kɔɔ soro
How do the numbers add up?|Aw di nɔmba dɛn jɔyn?|Hesabu zinafanywaje?|Yɛka akontaabu no bom sɛn?
Side by side|Kɔmpia|Linganisha|Toto ho
Result|Rizɔlt|Matokeo|Nea ɛbae
Margin|Prɔfit pan 100|Kiwango cha faida|Mfaso ɔha mu nkyem
See sales|Si sel|Ona mauzo|Hwɛ adetɔn
What would you check first?|Wetin yu go chɛk fɔs?|Utakagua nini kwanza?|Dɛn na wubedi kan ahwɛ?
Review costs lesson|Chɛk kɔst lɛsin|Pitia somo la gharama|Hwɛ ka ho adesua
Back to Coach|Go bak na Koch|Rudi kwa mshauri|San kɔ afotu
Change the assumptions|Chenj ɛstimet|Badili makadirio|Sesa nea wohwɛ kwan
Based on entries through ~. Your books stay unchanged.|Na rɛkɔd to @1. Yu buk nɔ chenj.|Kwa rekodi hadi @1. Vitabu vyako havibadiliki.|Egyina nkyerɛwee kosi @1 so. Wo nwoma nsesa.
Reset|Stat bak|Anza upya|San fi ase
What would you like to test?|Wetin yu wan tray?|Unataka kujaribu nini?|Dɛn na wopɛ sɛ wosɔ hwɛ?
All sales and costs|Ɔl sel ɛn kɔst|Mauzo na gharama zote|Adetɔn ne ka nyinaa
What would you try?|Wetin yu go tray?|Utajaribu nini?|Dɛn na wobɛsɔ ahwɛ?
Price per unit|Prays fɔ wan|Bei ya moja|Biako bo
Total sales|Ɔl sel|Mauzo yote|Adetɔn nyinaa
Units sold|Aw mɛni yu sɛl|Idadi iliyouzwa|Dodow a woatɔn
Stock cost per unit|Stɔk kɔst fɔ wan|Gharama ya bidhaa moja|Ade biako ho ka
All remaining costs|Ɔl ɔda kɔst|Gharama nyingine zote|Ka foforo nyinaa
What if this cost were different?|If dis kɔst bin difrɛn?|Gharama hii ikibadilika je?|Na sɛ ka yi sesae nso ɛ?
Test amount in ~|Tray mɔni na @1|Jaribu kiasi kwa @1|Sɔ sika hwɛ wɔ @1
Done|Dɔn|Imekamilika|Awie
Try other changes|Tray ɔda chenj|Jaribu mabadiliko mengine|Sɔ nsakrae foforo hwɛ
Assigned fixed costs|Fiks kɔst fɔ am|Gharama za kudumu za bidhaa|Ka a ɛnsesa a wɔahyɛ
Target profit|Tagɛt prɔfit|Faida lengwa|Mfaso botae
Use recorded averages|Yuz avrej na rɛkɔd|Tumia wastani uliorekodiwa|Fa ntamgyina bo di dwuma
Save unit plan|Sɛv prodɔkt plan|Hifadhi mpango|Fa nhyehyɛe sie
What changed this month?|Wetin chenj dis mɔnt?|Nini kimebadilika mwezi huu?|Dɛn asesa saa bosome yi?
What did you learn from the numbers?|Wetin yu lan frɔm di nɔmba dɛn?|Umejifunza nini kutokana na takwimu?|Dɛn na wusuae fii akontaabu no mu?
One next step|Wan tin fɔ du|Hatua moja inayofuata|Anammɔn baako a edi hɔ
For example, compare two delivery quotes|Lɛk kɔmpia tu dilivri prays|Kwa mfano, linganisha bei mbili za usafiri|Nhwɛso, toto akwantu bo abien ho
Follow up on (optional)|Det fɔ chɛk bak|Tarehe ya kufuatilia (hiari)|Da a wobɛsan ahwɛ (sɛ wopɛ)
Cash check (optional)|Chɛk kash (if yu want)|Ukaguzi wa pesa (hiari)|Sika nhwehwɛmu (sɛ wopɛ)
Cash counted|Kash yu kawnt|Pesa ulizohesabu|Sika a woakan
Date of count|Det we yu kawnt|Tarehe ya kuhesabu|Da a wokanee
Save review|Sɛv rivyu|Hifadhi tathmini|Fa nhwehwɛmu sie
Profit after costs|Prɔfit afta kɔst|Faida baada ya gharama|Mfaso wɔ ka akyi
Cash at month end|Kash na mɔnt ɛnd|Salio la mwisho wa mwezi|Bosome awiei sika
Save goals|Sɛv tagɛt|Hifadhi malengo|Fa botae sie
Goals for ~|Tagɛt fɔ @1|Malengo ya @1|@1 botae
Product plan for ~|Prodɔkt plan fɔ @1|Mpango wa bidhaa wa @1|@1 ade ho nhyehyɛe
Review for ~|Rivyu fɔ @1|Tathmini ya @1|@1 nhwehwɛmu
Review ~|Rivyu @1|Tathmini @1|Hwɛ @1
Manage your business profile and keep a copy of your records.|Sɛt yu biznɛs ditel ɛn kip kɔpi fɔ yu rɛkɔd.|Dhibiti taarifa za biashara na utunze nakala ya rekodi.|Hwɛ adwuma ho nsɛm na fa nkyerɛwee bi sie.
Edit profile & opening balances|Chenj ditel ɛn fɔs balans|Hariri maelezo na salio la mwanzo|Sesa nsɛm ne mfiase sika
Business profile|Biznɛs ditel|Maelezo ya biashara|Adwuma ho nsɛm
Start with what you know. You can return to these details later.|Stat wit wetin yu no. Yu kin kam bak afta.|Anza na unachojua. Unaweza kurudi baadaye.|Fa nea wunim fi ase. Wubetumi asan aba akyiri.
Business name|Biznɛs nem|Jina la biashara|Adwuma din
Business type|Kayn biznɛs|Aina ya biashara|Adwuma ko
e.g. Tailoring, grocery, transport|Lɛk telɔ, shɔp, transpot|Mfano, ushonaji, duka, usafiri|Nhwɛso, ntamapam, sotɔɔ, akwantu
Country|Kɔntri|Nchi|Ɔman
Currency label|Mɔni nem|Alama ya sarafu|Sika din
What do you sell?|Wetin yu de sɛl?|Unauza nini?|Dɛn na wotɔn?
Products|Guds|Bidhaa|Nneɛma
Services|Savis|Huduma|Ɔsom
Products and services|Guds ɛn savis|Bidhaa na huduma|Nneɛma ne ɔsom
Business goal|Biznɛs tagɛt|Lengo la biashara|Adwuma botae
e.g. Save for a second sewing machine|Lɛk sɛv fɔ nɔda sowin mashin|Mfano, weka akiba ya cherehani nyingine|Nhwɛso, boaboa sika ano ma poma afiri foforo
Opening date|Stat det|Tarehe ya kuanza|Da a wufii ase
Existing loan principal|Lon mɔni we yu o|Deni la msingi lililopo|Bosea a ɛwɔ hɔ
Other opening balances|Ɔda fɔs balans|Salio nyingine za mwanzo|Mfiase sika foforo
Customers already owe you|Kɔstɔma dɛn o yu frɔm bifo|Madeni ya wateja ya awali|Ka a na adetɔfo de wo
You already owe suppliers|Yu o saplaya frɔm bifo|Madeni yako ya awali kwa wasambazaji|Ka a na wode adetɔnfo
Equipment value after depreciation|Ikwipmɛnt valyu afta i go dɔn|Thamani ya vifaa baada ya uchakavu|Nnwinnade bo a aka
Existing inventory|Stɔk yu gɛt|Bidhaa zilizopo|Nneɛma a wowɔ
Opening product name|Fɔs prodɔkt nem|Jina la bidhaa ya mwanzo|Ade a wode fii ase din
Quantity already held|Aw mɛni yu gɛt|Idadi uliyo nayo|Dodow a wowɔ
Cost per unit|Kɔst fɔ wan|Gharama ya moja|Biako ho ka
Save business profile|Sɛv biznɛs ditel|Hifadhi maelezo ya biashara|Fa adwuma ho nsɛm sie
Your toolkit|Yu tul dɛn|Zana zako|Wo nnwinnade
Customize features|Pik yu yon tul|Chagua zana|Paw nnwinnade
Choose your toolkit|Pik yu tul dɛn|Chagua zana zako|Paw wo nnwinnade
Complexity preset|Kayn tul sɛt|Kiwango cha zana|Nnwinnade dodow
Essential|Bɛsik|Msingi|Mfitiase
Business|Biznɛs|Biashara|Adwuma
Complete|Ful|Kamili|Ne nyinaa
Custom|Yu yon|Uliyochagua|Nea woapaw
· ~ optional tools enabled|· @1 tul de wok|· Zana @1 zinatumika|· Nnwinnade @1 na ɛyɛ adwuma
Show only the tools you need. Changing this never deletes records or changes the accounting calculations.|Sho di tul we yu nid nɔmɔ. Yu rɛkɔd ɛn kalkyuleshɔn nɔ de chenj.|Onyesha zana unazohitaji tu. Rekodi na hesabu zako hazibadiliki.|Kyerɛ nnwinnade a wuhia nkutoo. Wo nkyerɛwee ne akontaabu nsesa.
Inventory & product costs|Stɔk ɛn guds kɔst|Bidhaa na gharama zake|Nneɛma ne ɛho ka
Credit sales & supplier balances|Krɛdit sel ɛn saplaya dɛt|Mauzo ya mkopo na madeni|Bosea so adetɔn ne ɛka
Financial statements & health check|Ripɔt ɛn biznɛs chɛk|Taarifa na hali ya biashara|Akontaabu ne adwuma tebea
Financing calculator|Lon kalkyuleta|Kikokotoo cha mikopo|Bosea akontaabu
Investment & payback|Invɛstmɛnt ɛn peybak|Uwekezaji na marejesho|Sikato ne sika a ɛsan ba
Save preferences|Sɛv wetin yu pik|Hifadhi mapendeleo|Fa nea woapaw sie
Business Coach preferences|Biznɛs Koch sɛtin|Mipangilio ya mshauri|Ɔfotufo nhyehyɛe
Alert preferences|Alɛt sɛtin|Mipangilio ya arifa|Nkaebɔ nhyehyɛe
Margin change (percentage points)|Prɔfit chenj (pɔynt pan 100)|Badiliko la faida (pointi za asilimia)|Mfaso nsakrae (ɔha mu nkyem)
A threshold is a prompt for investigation, not a judgment about your business. Default: 5 percentage points.|Limit na fɔ mek yu chɛk. I nɔ de jɔj yu biznɛs. I stat na 5 pɔynt.|Kiwango hiki kinakukumbusha kuchunguza, hakihukumu biashara yako. Mwanzo ni pointi 5 za asilimia.|Ano hye no kae wo sɛ hwehwɛ mu. Ɛmmu w’adwuma atɛn. Mfiase yɛ ɔha mu nkyem 5.
Business backup|Biznɛs kɔpi|Nakala ya biashara|Adwuma ho nsɛm bi a woasie
Export JSON backup|Sɛv JSON kɔpi|Pakua nakala ya JSON|Twe JSON bi sie
Import JSON backup|Briŋ JSON kɔpi|Leta nakala ya JSON|Fa JSON bi ba
Offline access|Yuz am witawt intanɛt|Tumia bila intaneti|Fa di dwuma bere a intanɛt nni hɔ
Privacy on this device|Prayvɛsi pan dis divays|Faragha kwenye kifaa hiki|Nsɛm a ɛwɔ afiri yi so
Reset this workspace|Stat dis wok ples bak|Anza upya hapa|San fi ase wɔ ha
Reset workspace|Stat bak|Anza upya|San fi ase
Reset this workspace?|Yu wan stat bak?|Uanze upya hapa?|Wopɛ sɛ wosan fi ase?
All changes in this ~ workspace will be removed. This action cannot be undone.|Ɔl chenj na dis wok ples go lɔs. Yu nɔ go ebul fɔ tek dɛn bak.|Mabadiliko yote hapa yatafutwa. Huwezi kutendua hatua hii.|Nsakrae nyinaa bɛyera wɔ ha. Wuntumi nsan mfa mma bio.
Export backup|Sɛv kɔpi|Pakua nakala|Twe bi sie
Confirm reset|Agri fɔ stat bak|Thibitisha kuanza upya|Si so dua sɛ wobɛsan afi ase
An update is ready. View update|Ɔpdet rɛdi. Luk am|Sasisho liko tayari. Angalia|Nsakrae foforo aba. Hwɛ
Check for updates|Chɛk fɔ ɔpdet|Tafuta masasisho|Hwɛ foforo
Apply update|Yuz ɔpdet|Sasisha|Fa foforo no di dwuma
Checking offline access…|De chɛk ɔflayn…|Inakagua matumizi bila intaneti…|Yɛrehwɛ sɛ ɛbɛyɛ adwuma a intanɛt nni hɔ…
Ready to use offline on this device.|Rɛdi fɔ yuz witawt intanɛt.|Tayari kutumiwa bila intaneti.|Ɛyɛ krado sɛ wode bɛyɛ adwuma a intanɛt nni hɔ.
No newer version found.|Nyu vɔshɔn nɔ de.|Hakuna toleo jipya.|Foforo biara nni hɔ.
Checking for updates…|De chɛk fɔ ɔpdet…|Inatafuta masasisho…|Yɛrehwehwɛ foforo…
New files are ready. Finish your work, then apply the update.|Nyu fayl dɔn rɛdi. Dɔn yu wok, dɔn yuz ɔpdet.|Faili mpya ziko tayari. Maliza kazi yako kisha usasishe.|Foforo aba. Wie w’adwuma ansa na woasesa.
`);
liftStrings(`
Learn a tool with a short exercise, or look up a financial term.|Lan wan tul wit shɔt wok ɔ luk fɔ mɔni wɔd.|Jifunze zana kwa zoezi fupi au tafuta neno la fedha.|Fa dwumadi tiawa sua anaa hwehwɛ sika ho asɛmfua.
LIFT worksheets|LIFT wok pepa dɛn|Mazoezi ya LIFT|LIFT dwumadi
Use your own business. You can save partial answers and come back later.|Yuz yu yon biznɛs. Sɛv wetin yu dɔn du ɛn kam bak afta.|Tumia biashara yako. Hifadhi majibu machache na urudi baadaye.|Fa w’adwuma di dwuma. Wubetumi asie mmuae bi na woasan aba.
Value proposition|Wetin yu de gi kɔstɔma|Pendekezo la thamani|Mfaso a wode ma
The 4 Ps|Di 4 Ps|Kanuni 4 za masoko|Dwadie 4 Ps
Strategy map|Stratɛji map|Ramani ya mkakati|Nhyehyɛe mfonini
Business Model Canvas|Biznɛs plan kanvas|Ramani ya mfumo wa biashara|Adwuma no mfonini
Porter’s Five Forces|Porter in 5 fɔs dɛn|Nguvu tano za Porter|Porter tumi anum
Points of parity and difference|Wetin sem ɛn wetin difrɛn|Mambo yanayofanana na tofauti|Nea ɛsɛ ne nea ɛyɛ soronko
Marketing funnel|Aw pipul kam kɔstɔma|Hatua za kupata wateja|Adetɔfo nya ho anammɔn
Practice with a tool|Praktis wit tul|Fanya mazoezi kwa zana|Fa adwinnade sua
Choose a short exercise. Try it in the demo business first.|Pik shɔt wok. Tray am na dɛmo fɔs.|Chagua zoezi fupi. Jaribu kwenye mfano kwanza.|Paw dwumadi tiawa. Sɔ hwɛ wɔ nhwɛso no mu kan.
Sales and expenses|Sel ɛn ɛkspɛns|Mauzo na matumizi|Adetɔn ne ka
Investment decisions|Disayd pan invɛstmɛnt|Maamuzi ya uwekezaji|Sikato ho adwene
Business health|Aw biznɛs de|Hali ya biashara|Adwuma tebea
Business settings|Biznɛs sɛtin|Mipangilio ya biashara|Adwuma nhyehyɛe
Financial glossary|Mɔni wɔd dɛn|Kamusi ya fedha|Sika ho nsɛmfua
Find a term|Fɛn wɔd|Tafuta neno|Hwehwɛ asɛmfua
e.g. profit margin|lɛk prɔfit pan 100|mfano, kiwango cha faida|nhwɛso, mfaso
Apply your LIFT lessons|Yuz yu LIFT lɛsin dɛn|Tumia masomo ya LIFT|Fa nea wusuae wɔ LIFT di dwuma
Fixed costs, variable costs & contribution margin|Fiks kɔst, kɔst we chenj ɛn wetin lef|Gharama za kudumu, badilifu na mchango|Ka a ɛnsesa, nea ɛsakra ne nea ɛka
Pricing strategies|Aw fɔ sɛt prays|Mikakati ya bei|Bo a wɔhyɛ ho nhyehyɛe
Break-even & target profit|Kɔva kɔst ɛn tagɛt prɔfit|Kufidia gharama na faida lengwa|Ka a ɛso ne mfaso botae
Marketing mix (4 Ps)|Makɛtiŋ (4 Ps)|Mchanganyiko wa masoko (4 Ps)|Dwadie (4 Ps)
Value proposition & customer segments|Wetin yu de gi ɛvri grup|Thamani na makundi ya wateja|Mfaso ne adetɔfo akuw
Points of parity & difference|Wetin sem ɛn wetin difrɛn|Mambo yanayofanana na tofauti|Nea ɛsɛ ne nea ɛyɛ soronko
Strategy mapping|Mek stratɛji map|Kuchora ramani ya mkakati|Nhyehyɛe mfonini
Break-even point|Wesay sel kɔva kɔst|Kiwango cha kufidia gharama|Bere a adetɔn kata ka so
Contribution margin|Wetin lef fɔ kɔva fiks kɔst|Mchango baada ya gharama badilifu|Nea ɛka a ɛkata ka a ɛnsesa so
Fixed costs|Fiks kɔst|Gharama za kudumu|Ka a ɛnsesa
Markup|Wetin yu ad pan kɔst|Nyongeza juu ya gharama|Nea wɔde ka bo ho
Net present value|Tide valyu afta kɔst|Thamani halisi ya sasa|Ɛnnɛ bo a aka
Return on investment|Prɔfit pan invɛstmɛnt|Faida ya uwekezaji|Sikato mu mfaso
Variable costs|Kɔst we de chenj|Gharama badilifu|Ka a ɛsakra
Weighted-average cost|Avrej kɔst bay aw mɛni|Wastani wa gharama kwa uzito|Ntamgyina bo sɛnea dodow te
Working capital|Mɔni fɔ rɔn biznɛs|Mtaji wa uendeshaji|Sika a wɔde yɛ adwuma
Save worksheet|Sɛv wok pepa|Hifadhi zoezi|Fa dwumadi sie
Export answers CSV|Sɛv ansa CSV|Pakua majibu CSV|Twe mmuae CSV
Strength|Trɛnk|Nguvu|Ahoɔden
Weakness|Wik pɔynt|Udhaifu|Mmerɛwyɛ
Opportunity|Chans|Fursa|Hokwan
Threat|Denja|Tishio|Ahumtɔ
One step to try|Wan tin fɔ tray|Hatua moja ya kujaribu|Ade baako a wobɛsɔ
Customer segment|Grup fɔ kɔstɔma|Kundi la wateja|Adetɔfo kuw
What they need|Wetin dɛn nid|Wanachohitaji|Nea wohia
What you offer|Wetin yu de gi|Unachotoa|Nea wode ma
Who they compare you with|Udat dɛn kɔmpia yu wit|Wanakulinganisha na nani|Nea wɔde wo toto ne ho
Why they choose you|Wetin mek dɛn pik yu|Kwa nini wanakuchagua|Nea enti a wɔpaw wo
Target market|Pipul yu wan sɛl to|Soko lengwa|Wɔn a wopɛ sɛ wotɔn ma wɔn
Price|Prays|Bei|Bo
Promotion|Advert|Utangazaji|Dawurubɔ
Place|Ples|Mahali|Beae
Competitor|Ɔda sɛla|Mshindani|Ɔkansini
Affordability|Aw isi fɔ pe|Uwezo wa kumudu bei|Bo a wobetumi atua
Convenience|Aw i isi|Urahisi|Sɛnea ɛyɛ mmerɛw
Quality|Aw gud i de|Ubora|Sɛnea eye
Key activities|Men wok|Shughuli muhimu|Dwumadi titiriw
Key resources|Men tin we yu nid|Rasilimali muhimu|Nneɛma titiriw
Revenue streams|Usay sel mɔni kɔmɔt|Vyanzo vya mapato|Faako a sika fi ba
Customer segments|Kɔstɔma grup dɛn|Makundi ya wateja|Adetɔfo akuw
Channels|Rod dɛn|Njia|Akwan
Customer relationships|Aw yu de wit kɔstɔma|Mahusiano na wateja|Wo ne adetɔfo ntam
Key partners|Men patna dɛn|Washirika muhimu|Aboafo titiriw
Cost structure|Aw kɔst dɛn tan|Muundo wa gharama|Ka nhyehyɛe
Buyer power|Bayaman pawa|Nguvu ya mnunuzi|Adetɔni tumi
Supplier power|Saplaya pawa|Nguvu ya msambazaji|Adetɔnfo tumi
New entrants|Nyu biznɛs dɛn|Washindani wapya|Akansifo foforo
Substitutes|Tin fɔ tek in ples|Bidhaa mbadala|Nneɛma a esi ananmu
Rivalry|Kɔmpɛtishɔn|Ushindani|Akansi
What did you observe?|Wetin yu si?|Uliona nini?|Dɛn na wuhui?
Alternative|Ɔda chɔys|Mbadala|Nea esi ananmu
Expected features|Wetin dɛn ɛkspɛkt|Sifa zinazotarajiwa|Nea wɔhwɛ kwan
Distinctive benefit|Wetin mek yu difrɛn|Faida ya kipekee|Mfaso soronko
Evidence|Pruf|Ushahidi|Adanse
Awareness|No bɔt am|Ufahamu|Nim a wonim
Desire|Want fɔ bay|Hamu|Ɔpɛ
Count|Kawnt|Idadi|Dodow
Advocacy|Tɛl ɔda pipul|Kupendekeza|Kamfo kyerɛ afoforo
People who asked for details|Pipul we aks|Waliouliza maelezo|Wɔn a wobisaa ho
People who expressed intent to buy|Pipul we se dɛn wan bay|Waliosema wanataka kununua|Wɔn a wɔpɛ sɛ wɔtɔ
People who bought|Pipul we bay|Walionunua|Wɔn a wɔtɔe
Buyers who recommended you|Pipul we tɛl ɔda pipul|Wanunuzi waliokupendekeza|Wɔn a wɔkamfo wo kyerɛɛ afoforo
`);
liftStrings(`
Money your business owes suppliers.|Mɔni we yu biznɛs o saplaya dɛn.|Pesa ambazo biashara inadaiwa na wasambazaji.|Sika a w’adwuma de adetɔnfo ka.
You receive stock worth 300 and pay 100. You still owe 200.|Yu gɛt guds 300, yu pe 100. Yu stil o 200.|Ukipokea bidhaa za 300 na kulipa 100, deni linabaki 200.|Sɛ wugye nneɛma 300 na wutua 100 a, woda so de 200.
Money customers owe for sales already made.|Mɔni we kɔstɔma dɛn o fɔ wetin yu dɔn sɛl.|Pesa ambazo wateja wanadaiwa kwa mauzo yaliyofanyika.|Sika a adetɔfo de wo ka wɔ nea woatɔn ho.
A customer takes goods worth 80 and pays 50. You are still owed 30.|Kɔstɔma tek guds 80 ɛn pe 50. I stil o yu 30.|Mteja akichukua bidhaa za 80 na kulipa 50, bado unamdai 30.|Adetɔni gye nneɛma 80 na otua 50. Ɔda so de wo 30.
The sales volume that covers all the costs in your estimate.|Aw mɛni yu fɔ sɛl fɔ kɔva ɔl di kɔst yu plan.|Idadi ya mauzo inayofidia gharama zote ulizokadiria.|Adetɔn dodow a ɛkata ka a woabu nyinaa so.
If each sale contributes 4 toward fixed costs of 200, you need 50 sales.|If wan sel lef 4 fɔ fiks kɔst 200, yu nid 50 sel.|Kama kila bidhaa inachangia 4 kwa gharama za kudumu za 200, unahitaji kuuza 50.|Sɛ ade biara de 4 ba ma ka a ɛnsesa 200 a, ɛsɛ sɛ wotɔn 50.
Money entering and leaving the business.|Mɔni we de kam in ɛn go aut na biznɛs.|Pesa zinazoingia na kutoka kwenye biashara.|Sika a ɛba adwuma no mu na efi mu kɔ.
A credit sale brings in cash when the customer pays.|Krɛdit sel briŋ kash we kɔstɔma pe.|Mauzo ya mkopo huleta pesa mteja anapolipa.|Bosea so adetɔn de sika ba bere a adetɔni tua.
The selling price left after the variable cost of one sale.|Wetin lef pan sɛl prays afta kɔst we de chenj fɔ wan.|Sehemu ya bei iliyobaki baada ya kutoa gharama badilifu ya moja.|Bo a ɛka bere a woayi biako ka a ɛsakra no afi mu.
A meal sells for 15 and ingredients and packaging cost 9. Each meal contributes 6.|Chɔp na 15. Tin fɔ kuk ɛn pak am na 9. Wan lef 6.|Chakula ni 15. Viungo na kifungashio ni 9. Kila mlo huchangia 6.|Aduan bo yɛ 15. Nneɛma ne nea wɔde kyekyere yɛ 9. Biara ma 6 ka.
The purchase or production cost assigned to items you sold.|Mɔni fɔ bay ɔ mek di tin dɛn we yu dɔn sɛl.|Gharama ya kununua au kutengeneza bidhaa ulizouza.|Nea wode tɔɔ anaa wode yɛɛ nneɛma a woatɔn.
Two bags costing 20 each put 40 into cost of goods sold when you sell them.|Tu bag we kɔs 20 wan wan gi kɔst 40 we yu sɛl dɛn.|Ukiuza mifuko miwili ya gharama ya 20 kila mmoja, gharama ya bidhaa zilizouzwa ni 40.|Sɛ wotɔn nkotoku abien a biako bo yɛ 20 a, ka no yɛ 40.
Cash available for debt payments divided by the payments due in the same period.|Kash fɔ pe dɛt sheb bay wetin yu fɔ pe na dat tɛm.|Pesa zilizopo kwa malipo ya madeni zikigawanywa kwa deni linalopaswa kulipwa kipindi hicho.|Sika a ɛwɔ hɔ sɛ wode betua ka a wɔde ka a ɛsɛ sɛ wutua saa bere no kyɛ mu.
If you have 600 available and owe 400 this month, coverage is 1.5 times.|If 600 de ɛn yu o 400 dis mɔnt, kɔvarej na 1.5 tɛm.|Ukiwa na 600 na malipo ya 400 mwezi huu, uwiano ni mara 1.5.|Sɛ wowɔ 600 na wubetua 400 bosome yi a, ɛso mpɛn 1.5.
The amount of equipment cost assigned to a period of use.|Di pat pan ikwipmɛnt kɔst we yu put fɔ di tɛm yu yuz am.|Sehemu ya gharama ya kifaa inayohesabiwa kwa kipindi cha matumizi.|Adwinnade bo fã a wɔde ma bere a wɔde di dwuma.
If you assign 50 of a sewing machine’s cost to this month, monthly profit falls by 50.|If yu put 50 pan sowin mashin kɔst fɔ dis mɔnt, prɔfit go dɔn 50.|Ukiweka 50 za gharama ya cherehani mwezi huu, faida hupungua kwa 50.|Sɛ wode ntamapam afiri no bo mu 50 hyɛ bosome yi a, mfaso so tew 50.
Costs that stay about the same when you sell a few more or fewer items.|Kɔst we nɔ de chenj bɔku if yu sɛl smɔl mɔ ɔ lɛs.|Gharama ambazo hubaki karibu sawa mauzo yakibadilika kidogo.|Ka a ɛkame ayɛ sɛ ɛnsesa bere a adetɔn sakra kakra.
Shop rent of 500 per month is due even during a quiet month.|Shɔp rɛnt 500 fɔ mɔnt mɔs pe ivin if sel smɔl.|Kodi ya duka ya 500 inalipwa hata mwezi wa mauzo machache.|Sɛ adetɔn sua mpo a, wutua sotɔɔ dan ka 500 ɔsram no.
Revenue after the cost of the items sold.|Sel mɔni afta yu tek kɔst fɔ wetin yu sɛl kɔmɔt.|Mauzo ukitoa gharama ya bidhaa zilizouzwa.|Adetɔn mu sika a woayi nea woatɔn no ho ka afi mu.
Selling stock for 250 that cost 160 leaves 90 before other expenses.|Sɛl fɔ 250, kɔst 160, lef 90 bifo ɔda ɛkspɛns.|Ukiuza kwa 250 bidhaa ya gharama ya 160 unabaki na 90 kabla ya matumizi mengine.|Sɛ wotɔn ade a ne bo yɛ 160 gye 250 a, ɛka 90 ansa na woatua ka foforo.
The amount a lender charges for the use of borrowed money.|Wetin di pɔsin we lɛn yu mɔni chaj fɔ yuz am.|Kiasi anachotoza mkopeshaji kwa matumizi ya fedha za mkopo.|Nea wobɔ bosea wɔ ne hɔ no gye sɛ wode ne sika di dwuma.
If your payment covers 100 of the loan and 12 in interest, the debt falls by 100.|If yu pe 100 lon ɛn 12 intres, dɛt go dɔn 100.|Ukilipa 100 ya mkopo na 12 ya riba, deni hupungua kwa 100.|Sɛ wutua bosea 100 ne mfɛntom 12 a, ɛka so tew 100.
Products or materials the business still has available to sell or use.|Guds ɔ matirial we biznɛs stil gɛt fɔ sɛl ɔ yuz.|Bidhaa au malighafi ambazo biashara bado inaweza kuuza au kutumia.|Nneɛma a adwuma no da so wɔ a ɛbɛtɔn anaa ɛde bɛyɛ adwuma.
Ten bars of soap that cost 6 each represent 60 of inventory.|10 sop we kɔs 6 wan wan na 60 na stɔk.|Sabuni 10 za gharama ya 6 kila moja ni bidhaa zenye thamani ya 60.|Samina 10 a biako bo yɛ 6 yɛ nneɛma a ne bo yɛ 60.
The price increase measured against the cost.|Wetin yu ad pan kɔst kɔmpia wit di kɔst.|Ongezeko la bei kama sehemu ya gharama.|Nea wode ka bo ho a wode toto ka no ho.
An item costing 80 and selling for 100 has a 25% markup.|If kɔst na 80 ɛn yu sɛl fɔ 100, yu ad 25% pan kɔst.|Bidhaa ya gharama ya 80 ikiuzwa kwa 100 imeongezewa 25% ya gharama.|Sɛ ka yɛ 80 na wotɔn 100 a, wode 25% aka ka no ho.
The value today of estimated future cash flows, after the initial cost.|Tide valyu fɔ fyucha kash afta fɔs kɔst.|Thamani ya leo ya fedha zijazo baada ya kutoa gharama ya mwanzo.|Sika a wohwɛ kwan daakye no bo nnɛ bere a woayi mfiase ka afi mu.
At a 10% annual discount rate, 110 received a year from now is worth 100 today.|Na 10% fɔ wan ia, 110 nɛks ia wɛt 100 tide.|Kwa kiwango cha 10% kwa mwaka, 110 baada ya mwaka ina thamani ya 100 leo.|Wɔ afe 10% so no, 110 afe baako akyi bo yɛ 100 nnɛ.
Revenue left after all recorded expenses for the period.|Sel mɔni we lef afta ɔl kɔst na rɛkɔd fɔ dat tɛm.|Mauzo yaliyobaki baada ya kutoa matumizi yote yaliyorekodiwa kwa kipindi hicho.|Adetɔn mu sika a ɛka wɔ ka a woakyerɛw saa bere no nyinaa akyi.
Revenue of 500 less total expenses of 420 leaves a profit of 80.|Sel 500 tek ɛkspɛns 420 kɔmɔt lef prɔfit 80.|Mauzo ya 500 ukitoa matumizi ya 420 unabaki na faida ya 80.|Sɛ wuyi ka 420 fi adetɔn 500 mu a, mfaso yɛ 80.
What remains for the owner after business debts are deducted from assets.|Wetin lef fɔ ona afta dɛn tek dɛt kɔmɔt pan wetin biznɛs gɛt.|Kinachobaki kwa mmiliki baada ya kutoa madeni kwenye mali.|Nea ɛka ma owura bere a woyi adwuma no ka fi agyapade mu.
Assets of 2,000 and debts of 700 leave equity of 1,300.|Wetin yu gɛt 2,000 ɛn dɛt 700 lef 1,300.|Mali ya 2,000 ukitoa madeni ya 700 inabaki 1,300.|Agyapade 2,000 a woyi ka 700 fi mu ma 1,300 ka.
The time it takes expected extra cash to recover an investment.|Tɛm we ɛkstra kash go tek fɔ pe wetin yu bin put.|Muda wa fedha za ziada kufidia uwekezaji wa awali.|Bere a egye ansa na sika foforo no asi nea wode toe no ananmu.
A machine costing 900 that generates 300 each year pays back in three years.|Mashin 900 we de briŋ 300 ɛvri ia pe bak na 3 ia.|Mashine ya 900 inayoleta 300 kila mwaka hurudisha gharama kwa miaka 3.|Afiri a ne bo yɛ 900 a ɛde 300 ba afe biara ma sika san ba mfe 3 mu.
Profit divided by revenue, expressed as a percentage.|Prɔfit sheb bay sel mɔni, tayms 100.|Faida ikigawanywa kwa mauzo kisha kuzidishwa kwa 100.|Mfaso a wɔde adetɔn kyɛ mu na wɔbɔ ho 100.
An item costing 80 and selling for 100 has a 20% margin before other expenses.|If kɔst na 80 ɛn yu sɛl 100, prɔfit na 20% bifo ɔda kɔst.|Ukiuza kwa 100 bidhaa iliyogharimu 80, faida ni 20% kabla ya gharama nyingine.|Sɛ ka yɛ 80 na wotɔn 100 a, mfaso yɛ 20% ansa na woayi ka foforo afi mu.
The gain over the investment’s life compared with its initial cost.|Ɔl prɔfit na di ia dɛn kɔmpia wit fɔs kɔst.|Faida ya uwekezaji katika muda wote ikilinganishwa na gharama ya mwanzo.|Mfaso a wunya wɔ bere no nyinaa mu a wode toto mfiase ka ho.
An investment costing 1,000 that returns 1,250 in total produces a 25% gain.|If yu put 1,000 ɛn gɛt 1,250 bak, yu gen 25%.|Ukiwekeza 1,000 na kurudishiwa 1,250, faida ni 25%.|Sɛ wode 1,000 to hɔ na wunya 1,250 a, mfaso yɛ 25%.
The value of goods or services sold during the period.|Valyu fɔ guds ɔ savis yu sɛl na dat tɛm.|Thamani ya bidhaa au huduma zilizouzwa katika kipindi hicho.|Nneɛma anaa ɔsom a woatɔn saa bere no bo.
A tailor earns 150 when a finished order is sold, even if the customer pays later.|Telɔ de mek 150 we i sɛl di klos, ivin if kɔstɔma pe afta.|Fundi hupata mauzo ya 150 akiuza nguo iliyokamilika hata mteja akilipa baadaye.|Ɔpamfo tɔn ntama wie gye 150 wɔ akontaabu mu sɛ adetɔni betua akyiri mpo a.
Costs that change with the number of units made or sold.|Kɔst we chenj wit aw mɛni yu mek ɔ sɛl.|Gharama zinazobadilika kulingana na idadi iliyotengenezwa au kuuzwa.|Ka a ɛsakra sɛnea dodow a woyɛ anaa wotɔn te.
If packaging costs 2 per meal, packing 20 meals costs 40.|If pakin kɔs 2 fɔ wan chɔp, 20 kɔs 40.|Kama kufunga mlo mmoja ni 2, kufunga milo 20 ni 40.|Sɛ aduan baako a wokyekyere yɛ 2 a, 20 bɛyɛ 40.
The average cost per unit of all stock on hand after a purchase.|Avrej kɔst fɔ wan pan ɔl stɔk we de afta yu bay.|Wastani wa gharama ya moja ya bidhaa zote zilizopo baada ya kununua.|Biako bo mfinimfini wɔ nneɛma a wowɔ nyinaa mu wɔ adetɔ akyi.
Ten items at 4 and ten more at 6 average 5 each. The next sale uses that average.|10 na 4 ɛn 10 na 6 mek avrej 5. Di nɛks sel yuz 5.|Bidhaa 10 za 4 na 10 za 6 zina wastani wa 5. Mauzo yanayofuata hutumia 5.|Nneɛma 10 a biako yɛ 4 ne 10 a biako yɛ 6 ntamgyina bo yɛ 5. Adetɔn a edi hɔ no de 5 di dwuma.
Short-term business assets less short-term amounts owed.|Wetin biznɛs gɛt fɔ shɔt tɛm tek shɔt tɛm dɛt kɔmɔt.|Mali za muda mfupi ukitoa madeni ya muda mfupi.|Adwuma agyapade a ɛyɛ bere tiaa de a woyi bere tiaa mu ka fi mu.
Cash, stock and customer balances worth 900 against short-term bills of 400 leave 500.|Kash, stɔk ɛn wetin dɛn o yu 900 tek bil 400 kɔmɔt lef 500.|Fedha, bidhaa na madeni ya wateja ya 900 ukitoa bili za 400 unabaki na 500.|Sika, nneɛma ne adetɔfo ka 900 a woyi ka 400 fi mu ma 500 ka.
`);
liftStrings(`
Sale amount|Sel mɔni|Kiasi cha mauzo|Adetɔn sika
Part payment or credit (optional)|Pe pat ɔ krɛdit (if yu want)|Malipo ya sehemu au mkopo (hiari)|Tua fã anaa bosea (sɛ wopɛ)
Total ~ · Outstanding ~|Ɔl @1 · Wetin lef @2|Jumla @1 · Salio @2|Nyinaa @1 · Nea aka @2
Test result|Tɛst rizɔlt|Matokeo ya jaribio|Sɔhwɛ no mu nea ɛbae
Recorded|We yu rɛkɔd|Imerekodiwa|Nea woakyerɛw
Test|Tray|Jaribio|Sɔhwɛ
Estimated result for ~|Ɛstimet fɔ @1|Makadirio ya @1|Nea wohwɛ kwan wɔ @1
Same as recorded|Sem as rɛkɔd|Kama ilivyorekodiwa|Te sɛ nea woakyerɛw
Your forecast keeps a positive or zero month-end balance throughout the year.|Yu plan sho se kash nɔ go shɔt na mɔnt ɛnd di ol ia.|Makadirio yanaonyesha salio la sifuri au zaidi mwisho wa kila mwezi.|Wo nhyehyɛe kyerɛ sɛ sika rɛmmɔ bosome biara awiei.
Set targets and see what changed.|Sɛt tagɛt ɛn si wetin chenj.|Weka malengo na uone mabadiliko.|Hyɛ botae na hwɛ nea asesa.
Record a cost to see where your money goes.|Rɛkɔd kɔst fɔ si usay mɔni de go.|Andika gharama uone pesa zinakoenda.|Kyerɛw ka hwɛ faako a sika kɔ.
Add expected collections and payments to assess your cash outlook.|Ad wetin yu go gɛt ɛn pe fɔ si kash plan.|Ongeza pesa unazotarajia kukusanya na kulipa ili kuona makadirio.|Kyerɛw sika a wubegye ne nea wubetua hwɛ daakye sika.
Sales data needed|Rɛkɔd sel fɔs|Rekodi za mauzo zinahitajika|Adetɔn ho nsɛm ho hia
Opening balances needed|Fɔs balans nid|Salio za mwanzo zinahitajika|Mfiase sika ho hia
Debt activity needed|Rɛkɔd dɛt fɔs|Rekodi za madeni zinahitajika|Ɛka ho nsɛm ho hia
Stock history needed|Rɛkɔd stɔk fɔs|Historia ya bidhaa inahitajika|Nneɛma ho nkyerɛwee ho hia
Cash forecast needed|Plan kash fɔs|Makadirio ya fedha yanahitajika|Sika ho nhyehyɛe ho hia
~ vs ~|@1 kɔmpia wit @2|@1 dhidi ya @2|@1 toto @2 ho
Are all forecast receipts and payments up to date?|Yu dɔn chɛk ɔl kash we yu plan fɔ gɛt ɛn pe?|Umesasisha fedha zote unazopanga kupokea na kulipa?|Woayɛ sika a wugye ne nea wutua ho nsɛm foforo anaa?
Test how collection timing, restocking and equipment purchases affect cash.|Tray chenj det fɔ kɔlɛkt, bay stɔk ɛn ikwipmɛnt. Si wetin apin to kash.|Jaribu jinsi muda wa kukusanya, kujaza bidhaa na kununua vifaa unavyoathiri pesa.|Sɔ sɛnea bere a wugye sika, wotɔ nneɛma ne nnwinnade ka wo sika hwɛ.
This is based on your planning assumptions, not a prediction or an actual loss.|Dis na ɛstimet frɔm yu plan. I nɔ min se yu dɔn lɔs mɔni.|Haya ni makadirio ya mpango wako. Hayamaanishi kwamba umepata hasara.|Eyi gyina wo nhyehyɛe so. Ɛnkyerɛ sɛ woahwere sika.
A reorder level is your own planning signal, not an automatic purchase recommendation.|Yu yon limit de mɛmba yu fɔ chɛk. I nɔ min se yu fɔ bay naw.|Kiwango cha kuagiza tena kinakukumbusha kukagua. Si lazima ununue sasa.|Ano hye a woahyɛ no kae wo sɛ hwɛ mu. Ɛnkyerɛ sɛ tɔ seesei.
Are customers still asking for these products?|Kɔstɔma dɛn stil de aks fɔ dɛn guds ya?|Wateja bado wanaulizia bidhaa hizi?|Adetɔfo da so bisa nneɛma yi anaa?
Check current cash, supplier lead time and demand before ordering.|Chɛk kash, aw lɔng saplaya de tek ɛn wetin pipul want bifo yu bay.|Kagua pesa, muda wa kuleta bidhaa na mahitaji kabla ya kuagiza.|Hwɛ sika, bere a nneɛma de bɛba ne nea adetɔfo hia ansa na woatɔ.
Which stage of the funnel is weakest?|Us pat na di wikɛst?|Hatua gani ina udhaifu mkubwa?|Ɔfã bɛn na ɛyɛ mmerɛw paa?
Could you test a different channel or message with a small budget?|Yu kin tray ɔda ples ɔ mɛsej wit smɔl mɔni?|Unaweza kujaribu njia au ujumbe mwingine kwa pesa kidogo?|Wubetumi de sika kakra asɔ ɔkwan anaa nkra foforo ahwɛ anaa?
To install ProsperSeed, use your browser’s Install app or Add to Home Screen option. Wait for the ready message, then test in airplane mode. Keep a separate backup of your records.|Yuz Install app ɔ Add to Home Screen fɔ put ProsperSeed pan yu fon. Wet mek i rɛdi, dɔn tray na airplane mode. Kip wan kɔpi fɔ yu rɛkɔd.|Chagua Install app au Add to Home Screen. Subiri ujumbe wa utayari, kisha jaribu katika hali ya ndege. Hifadhi nakala tofauti ya rekodi zako.|Paw Install app anaa Add to Home Screen. Twɛn nkra sɛ ɛyɛ krado na sɔ hwɛ wɔ airplane mode mu. Fa wo nkyerɛwee bi sie baabi foforo.
A JSON backup includes this workspace’s records, goals, reviews, worksheets, plans and calculator settings. Export regularly and before changing devices.|JSON kɔpi gɛt yu rɛkɔd, tagɛt, rivyu, wok pepa, plan ɛn kalkyuleta sɛtin. Sɛv ɔftin ɛn bifo yu chenj fon.|Nakala ya JSON ina rekodi, malengo, tathmini, mazoezi, mipango na mipangilio ya vikokotoo. Hifadhi mara kwa mara na kabla ya kubadili kifaa.|JSON no kura nkyerɛwee, botae, nhwehwɛmu, dwumadi, nhyehyɛe ne akontaabu. Fa bi sie daa ne ansa na woasesa afiri.
Only enter ordinary business details. Keep card numbers and banking passwords out of descriptions.|Put biznɛs ditel nɔmɔ. Nɔ rayt kad nɔmba ɔ bank paswɔd.|Andika maelezo ya biashara pekee. Usiweke namba za kadi au nywila za benki.|Kyerɛw adwuma ho nsɛm nkutoo. Nkyerɛw kaad nɔma anaa sikakorabea ahintasɛm.
Your browser saves records locally without encryption. People using the same browser profile may see them. Clearing browser or app data, changing browsers, reinstalling, or changing the app address may disconnect your records. Keep a backup and use the same installation.|Yu brawza sɛv rɛkɔd ya witawt sikrit kod. Ɔda pɔsin we yuz am kin si dɛn. If yu klin data, chenj brawza ɔ adrɛs ɔ put di ap bak, yu kin lɔs dɛn. Kip kɔpi ɛn yuz di sem ap.|Kivinjari huhifadhi rekodi hapa bila usimbaji fiche. Watumiaji wa wasifu huohuo wanaweza kuziona. Kufuta data, kubadili kivinjari au anwani au kusakinisha upya kunaweza kuzuia kuzifikia. Hifadhi nakala na utumie programu ileile.|Brawsa no de nsɛm no sie ha a ɛmfa ahintasɛm nkata so. Wɔn a wɔde di dwuma nso betumi ahu. Sɛ wopopa data, sesa brawsa, sesa adrɛs anaa san hyɛ app no a, ebia worenhu bio. Fa bi sie na fa app koro no ara di dwuma.
Restore the original sample shop. Download a backup first.|Briŋ di fɔs dɛmo bak. Sɛv kɔpi fɔs.|Rudisha duka la mfano la awali. Pakua nakala kwanza.|San fa nhwɛso no ba. Di kan twe bi sie.
`);
