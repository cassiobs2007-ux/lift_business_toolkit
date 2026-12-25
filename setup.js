/* First visit and guided business setup. A draft lives only in this tab until
   the owner confirms the review. No demo data is copied into a business. */
'use strict';
const liftStart=(()=>{
  const choiceKey='lift-toolkit-welcome-v1';
  const countries={'Sierra Leone':'SLE','Kenya':'KES','Ghana':'GHS'};
  const currencies=['SLE','KES','GHS','USD','CAD','GBP','EUR','NGN','UGX','ZAR','BRL'];
  const saleTypes={products:'Products',services:'Services',both:'Products and services'};
  const questions=[
    'Welcome to LIFT',
    'What’s the name of your business?',
    'What do you sell?',
    'Where is your business?',
    'What would you like to track?',
    'How much cash are you starting with?',
    'Does everything look right?'
  ];
  const last=questions.length-1;
  const fields=[[],['name'],['mode','type'],['region','other','currency'],['complexity','goal'],
    ['start','cash','debt','ar','ap','equipment','firstProduct','firstQty','firstCost'],[]];
  let step=-1,draft=null,editing=false,returnToDemo=false;
  const active=()=>step>=0;
  function savedBusiness(){
    // Even an unreadable or older workspace belongs to its owner. Let the
    // existing workspace loader handle recovery instead of replacing it.
    return !!(mode==='live'&&w||sessions.live?.w||safeGet(keys.live)!==null);
  }
  function newDraft(){
    return {name:'',type:'',mode:'',region:'',other:'',currency:'',complexity:'essential',goal:'',
      start:today(),cash:'',debt:'',ar:'',ap:'',equipment:'',firstProduct:'',firstQty:'',firstCost:''};
  }
  function clearLink(){
    if(window.location?.hash==='#welcome')window.history.replaceState(null,'',window.location.pathname+window.location.search);
  }
  function boot(){
    const saved=savedBusiness();
    if(window.location?.hash==='#welcome'||(!saved&&safeGet(choiceKey)!=='demo')){
      show(0,false);
    }else workspace(saved&&safeGet(keys.mode)!=='demo'?'live':'demo');
  }
  function leave(){
    if(!active())return;
    clearLink();
    step=-1;draft=null;editing=false;returnToDemo=false;
    $('#intro').hidden=true;$('#intro').innerHTML='';
    $('#shell').hidden=false;$('.skip').hidden=false;
    window.scrollTo(0,0);
  }
  function demo(){
    leave();
    workspace('demo');
    try{localStorage.setItem(choiceKey,'demo')}catch{}
    $('#main').focus({preventScroll:true});
  }
  function business(){
    closeModal();
    if(savedBusiness()){
      leave();workspace('live');$('#main').focus({preventScroll:true});return;
    }
    if(!active()){returnToDemo=true;draft=null}
    draft??=newDraft();
    editing=false;show(1);
  }
  function title(){
    return liftText(questions[step])+' · LIFT';
  }
  function brand(){
    return `<header class="ls-head">
      <div class="ls-brand"><span class="mark">${icon('leaf',27)}</span><strong>LIFT</strong><small>v${LIFT_COACH_VERSION}</small></div>
      <button type="button" id="first-language" aria-label="Language" aria-haspopup="dialog" onclick="liftLanguageDialog()">
      ${liftGlobe}<span id="first-current" translate="no">${liftLanguageNames[liftLang]}</span>${icon('chev',14)}</button>
    </header>`;
  }
  const onDevice=()=>`<p class="ls-device"><svg width="16" height="18" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="1.5" width="12" height="19" rx="2.5"/><path d="M8 17.5h4"/></svg><span>${storageOK?'Your records stay on this device.':'Storage is unavailable. Changes will last only until you close this page.'}</span></p>`;
  function welcome(){
    const has=savedBusiness();
    return `<section class="ls-welcome">
      <div class="ls-scene" aria-hidden="true"><img src="./icons/market.svg" alt="" width="500" height="380"></div>
      <div class="ls-copy">
        <h1 tabindex="-1">Welcome to LIFT</h1>
        <p class="ls-sub">Keep track of sales, costs and profit in one place.</p>
        <div class="ls-paths">
          <button type="button" class="ls-path ls-main" onclick="liftStart.business()">
            ${icon('store',23)}<span>${has?'Open my business':'Set up my business'}</span>${icon('chev',19)}
          </button>
          <button type="button" class="ls-path" onclick="liftStart.demo()">
            ${liftPlay}<span>Try the demo</span>${icon('chev',19)}
          </button>
        </div>
        <p class="ls-note">Practise with a sample shop in the demo. Your own records stay separate.</p>
        ${onDevice()}
      </div></section>`;
  }
  const label=(txt,inside)=>`<label class="ls-field"><span>${txt}</span>${inside}</label>`;
  const textField=(key,txt,hint='',attrs='')=>label(txt,`<input name="${key}" type="text" maxlength="140" value="${esc(draft[key])}" placeholder="${esc(hint)}" ${attrs}>`);
  function moneyField(key,txt){
    return label(txt,`<span class="ls-money"><b translate="no">${esc(draft.currency)}</b><input name="${key}" type="number" min="0" max="1000000000" step="0.01" inputmode="decimal" placeholder="0.00" value="${esc(draft[key])}"></span>`);
  }
  function choices(key,list){
    return `<div class="ls-choices" role="radiogroup" aria-labelledby="ls-question">${list.map(([v,t,n])=>`<label class="ls-choice">
      <input type="radio" name="${key}" value="${v}" ${draft[key]===v?'checked':''} required>
      <span><strong>${t}</strong>${n?'<small>'+n+'</small>':''}</span>
    </label>`).join('')}</div>`;
  }
  function locationStep(){
    const options=[['','Choose a country'],...Object.keys(countries).map(c=>[c,c]),['other','Other']];
    return label('Country',`<select name="region" required onchange="liftStart.region(this.form)">${options.map(([v,t])=>eOpt(v,t,draft.region)).join('')}</select>`)+
      `<div id="ls-other" ${draft.region!=='other'?'hidden':''}>${textField('other','Country name','','autocomplete="country-name"')}</div>`+
      label('Currency',`<select name="currency" required>${eOpt('','Choose a currency',draft.currency)}${currencies.map(c=>eOpt(c,c,draft.currency)).join('')}</select>`)+
      '<p class="ls-note">Choose the currency you use for your records.</p>';
  }
  function region(form){
    const selected=form.elements.region.value;
    $('#ls-other').hidden=selected!=='other';
    form.elements.currency.value=countries[selected]||'';
  }
  function openingStep(){
    return moneyField('cash','Opening cash')+
      '<p class="ls-note">Include business cash, bank balances and mobile money. Leave this blank to start at zero.</p>'+
      label('Opening date',`<input name="start" type="date" required min="1000-01-01" max="${today()}" value="${esc(draft.start)}">`)+
      `<details id="ls-extra" ${['ar','ap','debt','equipment'].some(k=>draft[k])?'open':''}><summary>Other opening balances</summary>
      <div class="ls-group">${moneyField('debt','Existing loan principal')}${moneyField('ar','Customers already owe you')}${moneyField('ap','You already owe suppliers')}${moneyField('equipment','Equipment value after depreciation')}</div></details>`+
      (draft.mode==='services'?'':`<details id="ls-stock" ${['firstProduct','firstQty','firstCost'].some(k=>draft[k])?'open':''}><summary>Existing inventory</summary>
      <div class="ls-group">
        ${textField('firstProduct','Opening product name')}
        ${label('Quantity already held',`<input name="firstQty" type="number" min="0" max="1000000000" step="0.001" inputmode="decimal" value="${esc(draft.firstQty)}">`)}
        ${moneyField('firstCost','Cost per unit')}
      </div></details>`);
  }
  const country=()=>draft.region==='other'?draft.other:draft.region;
  const raw=x=>`<span translate="no">${esc(x)}</span>`;
  const cashValue=k=>raw(draft.currency+' '+Number(draft[k]||0).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}));
  function review(){
    const pairs=[
      ['Business name',raw(draft.name)],
      ['What do you sell?',`<span>${saleTypes[draft.mode]}</span>${draft.type?raw(draft.type):''}`],
      ['Country',raw(country()+' · '+draft.currency)],
      ['Your toolkit',`<span>${LIFT_PRESET_NAMES[draft.complexity]}</span>${draft.goal?raw(draft.goal):''}`],
      ['Opening cash',cashValue('cash')+raw(draft.start)+
        [['ar','Customers already owe you'],['ap','You already owe suppliers'],['debt','Existing loan principal'],['equipment','Equipment value after depreciation']]
          .filter(([k])=>Number(draft[k])).map(([k,t])=>`<small><span>${t}</span> ${cashValue(k)}</small>`).join('')+
        (draft.mode!=='services'&&draft.firstProduct?`<small>${raw(draft.firstProduct+' · '+draft.firstQty+' × ')}${cashValue('firstCost')}</small>`:'')]
    ];
    return `<div class="ls-check">${pairs.map(([key,value],i)=>`<button type="button" onclick="liftStart.edit(${i+1})">
      <span><small>${key}</small><b>${value}</b></span><span class="ls-edit">Edit</span>
      </button>`).join('')}</div>`;
  }
  function contents(){
    switch(step){
      case 1:return textField('name','Business name','e.g. Aminata’s Market','required autocomplete="organization" enterkeyhint="next"')+
        '<p class="ls-note">You can change this later in Settings.</p>';
      case 2:return choices('mode',Object.entries(saleTypes))+
        textField('type','Business type (optional)','e.g. Tailoring, grocery, transport');
      case 3:return locationStep();
      case 4:return choices('complexity',[
        ['essential','Essential','Sales, expenses and cash.'],
        ['business','Business','Add stock, credit, pricing, break-even and marketing.'],
        ['complete','Complete','All tools, including reports, forecasts, loans and investments.']
      ])+textField('goal','Business goal (optional)','e.g. Save for a second sewing machine')+
        '<p class="ls-note">You can change your tools at any time.</p>';
      case 5:return openingStep();
      case 6:return review();
    }
  }
  function wizard(){
    return `<section class="ls-box">
      <div class="ls-meta">
        <button type="button" onclick="liftStart.back()">${icon('chev',17)}<span>Back</span></button>
        <span>Step ${step} of ${last}</span>
      </div>
      <div class="ls-track" aria-hidden="true">${questions.slice(1).map((_,i)=>`<i class="${i<step?'ls-filled':''}"></i>`).join('')}</div>
      <h1 tabindex="-1" id="ls-question">${questions[step]}</h1>
      <form id="ls-form" novalidate onsubmit="liftStart.next(event)" aria-labelledby="ls-question">
        ${contents()}
        <p id="ls-issue" role="alert" hidden></p>
        <button class="ls-go" type="submit"><span>${step===last?'Finish setup':editing?'Back to review':step===last-1?'Review my details':'Continue'}</span>${icon(step===last?'check':'chev',19)}</button>
      </form>
      ${step===last?onDevice():''}
    </section>`;
  }
  function show(n,focus=true){
    step=n;
    const root=$('#intro');
    $('#shell').hidden=true;$('.skip').hidden=true;
    root.hidden=false;
    root.innerHTML=brand()+`<div class="ls-body">${step?wizard():welcome()}</div>`;
    liftLocalize();
    window.scrollTo(0,0);
    if(focus){
      const target=step===1?'#ls-form input[name=name]':'#intro h1';
      $(target)?.focus({preventScroll:true});
    }
  }
  function remember(form){
    if(!form||!step||step===last)return;
    const fd=new FormData(form);
    for(const k of fields[step]){
      const x=fd.get(k);
      if(x!==null)draft[k]=String(x).trim();
    }
  }
  function back(){
    remember($('#ls-form'));
    if(editing){
      draft=editing;editing=false;
      show(last);return;
    }
    if(step===1&&returnToDemo){
      leave();$('#main').focus({preventScroll:true});return;
    }
    if(step>0)show(step-1);
  }
  function edit(n){
    if(step!==last||n<1||n>=last)return;
    editing={...draft};show(n);
  }
  function validateStep(n,data){
    if(n===1&&!data.name)return ['name','Enter your business name to continue.'];
    if(n===2&&!liftHasOwn(saleTypes,data.mode))return ['mode','Choose what you sell.'];
    if(n===3){
      if(!liftHasOwn(countries,data.region)&&data.region!=='other')return ['region','Choose a country'];
      if(data.region==='other'&&!data.other)return ['other','Enter your country.'];
      if(!currencies.includes(data.currency))return ['currency','Choose a currency'];
    }
    if(n===4&&!liftHasOwn(LIFT_PRESETS,data.complexity))return ['complexity','Choose which tools to use.'];
    if(n===5){
      if(!LvalidDay(data.start)||data.start>today()||data.start<'1000-01-01')return ['start','Choose today or an earlier date.'];
      for(const k of ['cash','debt','ar','ap','equipment','firstCost','firstQty']){
        if(data.mode==='services'&&k.startsWith('first'))continue;
        const num=Number(data[k]),scale=k==='firstQty'?1000:100;
        if(!Number.isFinite(num)||num<0||num>1e9||Math.abs(Math.round(num*scale)-num*scale)>0.00001)return [k,'Check the amount. Use zero or a positive number.'];
      }
      if(data.mode!=='services'&&(data.firstProduct||data.firstQty||data.firstCost)){
        if(!data.firstProduct)return ['firstProduct','Enter a product name.'];
        if(!(Number(data.firstQty)>0))return ['firstQty','Enter a quantity greater than zero.'];
        if(!data.firstCost)return ['firstCost','Enter the cost per unit, or zero if it was free.'];
        if(Number(data.firstQty)*Number(data.firstCost)>1e12)return ['firstCost','Check the stock quantity and cost.'];
      }
    }
    return null;
  }
  function issue(name,message){
    const out=$('#ls-issue');out.textContent=liftText(message);out.hidden=false;
    const el=$('#ls-form [name="'+name+'"]');
    if(el){
      const panel=el.closest?.('details');if(panel)panel.open=true;
      el.setAttribute?.('aria-invalid','true');el.setAttribute?.('aria-describedby','ls-issue');el.focus();
    }
  }
  function finish(){
    if(savedBusiness()){
      issue('','This device already has a business. Reopen LIFT to use its records.');return;
    }
    for(let n=1;n<last;n++){
      const problem=validateStep(n,draft);
      if(problem){edit(n);issue(...problem);return}
    }
    const values={...draft,country:country()};
    if(draft.mode==='services')values.firstProduct=values.firstQty=values.firstCost='';
    try{
      const record=businessProfile(fresh(),k=>values[k]||'');
      validate(record);
      workspace('live',record);
      $('#main').focus({preventScroll:true});
    }catch(e){
      if(!active())throw e;
      issue('',e.message);
    }
  }
  function next(e){
    e.preventDefault();
    if(step<1)return;
    if(step===last){finish();return}
    const form=e.target;
    remember(form);
    for(const input of form.querySelectorAll?.('input,select')||[]){
      input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');
      if(input.validity.badInput||input.validity.stepMismatch||input.validity.rangeOverflow||input.validity.rangeUnderflow){
        issue(input.name,input.name==='start'?'Choose today or an earlier date.':'Check the amount and the number of decimal places.');return;
      }
    }
    const problem=validateStep(step,draft);
    if(problem){issue(...problem);return}
    const target=editing?last:step+1;
    editing=false;show(target);
  }
  return {active,boot,leave,business,demo,title,region,back,edit,next,savedBusiness};
})();

liftStrings(`
Welcome to LIFT|Wɛlkɔm na LIFT|Karibu LIFT|Akwaaba ba LIFT
Keep track of sales, costs and profit in one place.|Chɛk wetin yu sɛl, wetin yu spɛn ɛn yu prɔfit na wan ples.|Fuatilia mauzo, gharama na faida mahali pamoja.|Hwɛ wo adetɔn, ka ne mfaso wɔ baabi baako.
Try the demo|Tray di dɛmo|Jaribu mfano|Sɔ nhwɛso no hwɛ
Practise with a sample shop in the demo. Your own records stay separate.|Praktis wit di dɛmo shɔp. Yu yon rɛkɔd dɛn de sɛpret.|Fanya mazoezi kwa duka la mfano. Rekodi zako zinabaki tofauti.|Fa sotɔɔ ho nhwɛso no sua. Wo nkyerɛwee ankasa da ne nkyɛn.
Your records stay on this device.|Yu rɛkɔd dɛn de pan dis divays.|Rekodi zako zinabaki kwenye kifaa hiki.|Wo nkyerɛwee da afiri yi so.
Storage is unavailable. Changes will last only until you close this page.|Wi nɔ ebul fɔ sɛv. Yu chenj dɛn go lɔs we yu lɔk dis pej.|Hifadhi haipatikani. Mabadiliko yatapotea ukifunga ukurasa huu.|Yɛrentumi mfa nsɛm no nsie. Sɛ woto kratafa yi mu a, nsakrae no bɛyera.
Step ~ of ~|Stɛp @1 pan @2|Hatua ya @1 kati ya @2|Anammɔn @1 wɔ @2 mu
What’s the name of your business?|Wetin na yu biznɛs in nem?|Biashara yako inaitwaje?|W’adwuma din de sɛn?
e.g. Aminata’s Market|Lɛk Aminata in makɛt|Mfano, Soko la Aminata|Nhwɛso, Aminata Dwa
You can change this later in Settings.|Yu kin chenj am na Sɛtin afta.|Unaweza kubadili baadaye kwenye Mipangilio.|Wubetumi asesa eyi wɔ Nhyehyɛe mu akyiri yi.
Business type (optional)|Kayn biznɛs (if yu want)|Aina ya biashara (hiari)|Adwuma ko (sɛ wopɛ)
Where is your business?|Usay yu biznɛs de?|Biashara yako iko wapi?|W’adwuma wɔ he?
Choose a country|Pik kɔntri|Chagua nchi|Paw ɔman
Country name|Kɔntri nem|Jina la nchi|Ɔman no din
Currency|Kayn mɔni|Sarafu|Sika ko
Choose a currency|Pik kayn mɔni|Chagua sarafu|Paw sika ko
Choose the currency you use for your records.|Pik di mɔni we yu de yuz na yu rɛkɔd.|Chagua sarafu unayotumia kwenye rekodi zako.|Paw sika a wode di dwuma wɔ wo nkyerɛwee mu.
What would you like to track?|Wetin yu wan kip rɛkɔd fɔ?|Ungependa kufuatilia nini?|Dɛn na wopɛ sɛ wudi akyi?
Sales, expenses and cash.|Sel, ɛkspɛns ɛn kash.|Mauzo, matumizi na pesa.|Adetɔn, ka ne sika.
Add stock, credit, pricing, break-even and marketing.|Ad stɔk, krɛdit, prays, kɔva kɔst ɛn makɛtiŋ.|Ongeza bidhaa, madeni, bei, kufidia gharama na masoko.|Fa nneɛma, ɛka, bo, ka a ɛso ne dwadie ka ho.
All tools, including reports, forecasts, loans and investments.|Ɔl tul, wit ripɔt, kash plan, lon ɛn invɛstmɛnt.|Zana zote pamoja na taarifa, makadirio, mikopo na uwekezaji.|Nnwinnade nyinaa, akontaabu, daakye sika, bosea ne sikato ka ho.
Business goal (optional)|Biznɛs tagɛt (if yu want)|Lengo la biashara (hiari)|Adwuma botae (sɛ wopɛ)
You can change your tools at any time.|Yu kin chenj yu tul dɛn ɛni tɛm.|Unaweza kubadili zana wakati wowote.|Wubetumi asesa wo nnwinnade bere biara.
How much cash are you starting with?|Aw mɔch kash yu de stat wit?|Unaanza na pesa kiasi gani?|Sika sɛn na wode refi ase?
Include business cash, bank balances and mobile money. Leave this blank to start at zero.|Ad biznɛs kash, bank balans ɛn fon mɔni. Liv am ɛmti fɔ stat na zero.|Jumlisha pesa za biashara ulizo nazo taslimu, benki na kwa simu. Acha wazi kuanza na sifuri.|Fa adwuma no sika a ɛwɔ wo nsam, sikakorabea ne Momo so bom. Gyaw ha kwa sɛ wode 0 na ɛrefi ase a.
Does everything look right?|Ɔl tin kɔrɛkt?|Je, taarifa zote ni sahihi?|Biribiara teɛ anaa?
Continue|Go bifo|Endelea|Toa so
Review my details|Chɛk mi ditel|Kagua maelezo yangu|Hwɛ me nsɛm mu
Back to review|Go bak fɔ chɛk|Rudi kukagua|San kɔhwɛ mu
Finish setup|Dɔn sɛtɔp|Kamilisha mipangilio|Wie nhyehyɛe
Enter your business name to continue.|Put yu biznɛs nem fɔ go bifo.|Andika jina la biashara yako kuendelea.|Kyerɛw w’adwuma din na toa so.
Choose what you sell.|Pik wetin yu de sɛl.|Chagua unachouza.|Paw nea wotɔn.
Enter your country.|Rayt yu kɔntri nem.|Andika jina la nchi yako.|Kyerɛw wo man din.
Choose which tools to use.|Pik di tul dɛn we yu wan yuz.|Chagua zana za kutumia.|Paw nnwinnade a wopɛ sɛ wode yɛ adwuma.
Choose today or an earlier date.|Pik tide ɔ det we dɔn pas.|Chagua leo au tarehe ya awali.|Paw nnɛ anaa da a atwam.
Check the amount. Use zero or a positive number.|Chɛk di mɔni. Yuz zero ɔ nɔmba we pas zero.|Kagua kiasi. Tumia sifuri au namba kubwa kuliko sifuri.|Hwɛ sika dodow no. Fa 0 anaa nɔma a ɛboro 0 di dwuma.
Check the amount and the number of decimal places.|Chɛk di nɔmba ɛn aw mɛni figɔ de afta di pɔynt.|Kagua kiasi na idadi ya tarakimu baada ya nukta.|Hwɛ dodow no ne nɔma a ɛwɔ nsensanee no akyi.
Enter a product name.|Rayt di prodɔkt nem.|Andika jina la bidhaa.|Kyerɛw ade no din.
Enter a quantity greater than zero.|Put aw mɛni, i fɔ pas zero.|Weka idadi kubwa kuliko sifuri.|Kyerɛw dodow a ɛboro 0.
Enter the cost per unit, or zero if it was free.|Put kɔst fɔ wan, ɔ zero if na fri.|Weka gharama ya moja, au sifuri kama ilikuwa bure.|Kyerɛw biako bo, anaa 0 sɛ wunyae kwa a.
Check the stock quantity and cost.|Chɛk aw mɛni guds de ɛn wetin dɛn kɔs.|Kagua idadi na gharama ya bidhaa.|Hwɛ nneɛma dodow ne ne bo.
This device already has a business. Reopen LIFT to use its records.|Biznɛs dɔn de ya. Opin LIFT bak fɔ yuz in rɛkɔd.|Kifaa hiki tayari kina biashara. Fungua LIFT tena kutumia rekodi zake.|Adwuma bi wɔ afiri yi so dedaw. San bue LIFT na fa ne nkyerɛwee di dwuma.
`);
