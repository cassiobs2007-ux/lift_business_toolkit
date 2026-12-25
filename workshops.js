/* Saved LIFT activities. Each workspace has its own reusable set of worksheets. */
'use strict';
const WS_SHEETS={
  swot:{title:'SWOT',intro:'Look inside the business for strengths and weaknesses, then outside for opportunities and threats.',fields:[
    ['Strength','What do customers keep coming back for?'],['Weakness','Where does work slow down or cost too much?'],
    ['Opportunity','What new customer need could you meet?'],['Threat','What outside change could affect sales or costs?']]},
  value:{title:'Value proposition',intro:'Build a one-sentence explanation that a customer could recognize.',fields:[
    ['Customer segment','busy parents in the neighbourhood'],['What they need','reliable childcare during appointments'],
    ['What you offer','a family-friendly salon'],['Who they compare you with','other salons nearby'],['Why they choose you','we offer childcare while they get a haircut']]},
  mix:{title:'The 4 Ps',intro:'Start with one customer group and check whether your choices fit how they buy.',fields:[
    ['Target market','Whose needs are you serving?'],['Product','Which feature or service solves their problem?'],
    ['Price','What will they pay, and on what terms?'],['Promotion','How will they hear about the offer?'],['Place','Where can they buy it or receive it?']]},
  strategy:{title:'Strategy map',intro:'Choose three things customers value. Rate each business’s priorities from 1 (low) to 10 (high). A high score means more emphasis, regardless of quality.',fields:[
    ['Competitor','Name or describe the alternative'],...['Affordability','Convenience','Quality'].flatMap((s,i)=>[
      ['Customer priority '+(i+1),s],['My priority '+(i+1),'','score'],['Their priority '+(i+1),'','score']])
  ]},
  canvas:{title:'Business Model Canvas',intro:'Start with the three blocks from class. Add the remaining blocks as the idea takes shape.',fields:[
    ['Key activities','What work delivers your offer?'],['Key resources','Which people, skills and tools do you need?'],
    ['Revenue streams','How and when do customers pay?'],['Customer segments','Who buys from you?'],
    ['Value proposition','What problem do you solve?'],['Channels','How do people find and receive the offer?'],
    ['Customer relationships','How will you bring buyers back?'],['Key partners','Which suppliers or partners help?'],['Cost structure','Which costs stay fixed or change with volume?']]},
  forces:{title:'Porter’s Five Forces',intro:'Rate each pressure from 1 (weak) to 10 (intense). Use recent examples to support the ratings.',fields:[
    ['Buyer power','Can customers negotiate down the price?','score'],['Supplier power','Could a supplier raise costs without losing you?','score'],
    ['New entrants','How easily could someone open a similar business?','score'],['Substitutes','Can customers meet the same need another way?','score'],
    ['Rivalry','How often do existing sellers compete on price?','score'],['What did you observe?','Record a price change, customer comment or example.']]},
  parity:{title:'Points of parity and difference',intro:'Separate the basics everyone must deliver from a benefit customers would cross the street for.',fields:[
    ['Alternative','Where else could customers buy?'],['Expected features','What must every seller provide?'],
    ['Distinctive benefit','What will customers notice here?'],['Evidence','What did a customer actually say or do?']]},
  funnel:{title:'Marketing funnel',intro:'Follow the same group through one promotion. Count unique people at each stage. Leave unknown counts blank.',fields:[
    ['Promotion','Which offer and dates?'],['Awareness','People reached','count'],['Interest','People who asked for details','count'],
    ['Desire','People who expressed intent to buy','count'],['Action','People who bought','count'],['Advocacy','Buyers who recommended you','count']]}
};
function wsValid(fields,values,strict=true){
  if(!Array.isArray(values)||values.length!==fields.length)return false;
  let last=Infinity;
  return values.every((v,i)=>{
    if(!rvShort(v,400))return false;
    const type=fields[i][2];
    if(!v||!type)return true;
    if(!/^\d+$/.test(v))return false;
    const n=Number(v);
    if(type==='count'){
      if(n>1e9||(strict&&n>last))return false;
      last=n;return true;
    }
    return n>=1&&n<=10;
  });
}
function wsValidate(work){
  if(!rvOwn(work.tools,'worksheets'))return;
  const sheets=work.tools.worksheets;
  if(!rvKeys(sheets,Object.keys(WS_SHEETS)))throw Error('Unknown LIFT worksheet.');
  for(const [id,t] of Object.entries(sheets)){
    if(!rvKeys(t,['values','action','date'])||!LvalidDay(t.date)||!rvShort(t.action,300)||!wsValid(WS_SHEETS[id].fields,t.values))
      throw Error('One of the saved LIFT worksheets is invalid.');
  }
}
function wsOpenGuide(){
  go('guide');const section=$('#workshops');section?.scrollIntoView({block:'start'});section?.focus({preventScroll:true});
}
function wsCards(){
  return `<section class="panel" id="workshops" tabindex="-1"><div class="panelhead"><div><h2>LIFT worksheets</h2>
    <p>Use your own business. You can save partial answers and come back later.</p></div>
    ${Object.keys(w.tools.worksheets||{}).length?btn('Export answers CSV','wsExport()'):''}</div>
    <div class="ws-list">${Object.entries(WS_SHEETS).map(([id,sheet])=>{
      const t=w.tools.worksheets?.[id];
      return `<button class="ws-launch" onclick="wsEdit('${id}')"><span>${esc(sheet.title)}${t?`<small>Saved ${t.date} · ${t.values.filter(Boolean).length} of ${t.values.length} answers</small>`:''}</span>${icon('chev',16)}</button>`;
    }).join('')}</div></section>`;
}
function wsButton(id){
  return rvOwn(WS_SHEETS,id)?btn('Open worksheet',`wsEdit('${id}')`):'';
}
function wsField(def,i,value){
  const [label,example,kind]=def;
  if(kind){
    const score=kind==='score';
    return eField(label,`${example?`<small>${esc(example)}</small>`:''}<input type="number" inputmode="numeric" min="${score?1:0}" max="${score?10:1000000000}" step="1" value="${esc(value)}" name="answer${i}" placeholder="${score?'1–10':'Count'}">`);
  }
  return eField(label,`<textarea rows="2" name="answer${i}" maxlength="400" placeholder="${esc(example)}">${esc(value)}</textarea>`);
}
function wsEdit(id){
  const sheet=WS_SHEETS[id],t=w.tools.worksheets?.[id],values=t?.values||[];
  const fields=sheet.fields.map((def,i)=>wsField(def,i,values[i]||''));
  const markup=id==='strategy'?fields[0]+[1,4,7].map(i=>`<div class="ws-rank">${fields.slice(i,i+3).join('')}</div>`).join(''):
    `<div class="grid2 ws-fields">${fields.join('')}</div>`;
  const allowReview=rvRange(w,month).available;
  modal(sheet.title,`<form id="ws-form" oninput="wsPreview('${id}')" onsubmit="wsSave(event,'${id}')">
    <p>${sheet.intro}</p>${markup}
    <div id="ws-preview" aria-live="polite"></div>
    ${eField('One step to try',`<textarea rows="2" name="action" maxlength="300" placeholder="What can you check with a customer this week?">${esc(t?.action)}</textarea>`)}
    ${allowReview?`<label class="ws-include"><input name="include" type="checkbox">Add this step to the ${monthName(month)} review</label>`:''}
    <p class="subtle">Saving updates this worksheet for ${esc(w.profile.name)}.</p>${eActions('Save worksheet')}</form>`);
  wsPreview(id);
}
function wsMap(v){
  const pairs=[1,4,7].filter(i=>v[i]&&v[i+1]&&v[i+2]);
  if(!pairs.length)return '<p class="note">Enter a customer priority and both ratings to compare them here.</p>';
  const bars=(n,other)=>`<div class="ws-meter"><i class="${other?'ws-other':''}" style="width:${n*10}%"></i><b>${n}</b></div>`;
  return `<div class="ws-chart"><div class="legend"><span><i class="key"></i>My business</span><span><i class="key ws-other"></i>${esc(v[0]||'Competitor')}</span></div>
    ${pairs.map(i=>`<div class="ws-compare"><strong>${esc(v[i])}</strong>${bars(+v[i+1],false)}${bars(+v[i+2],true)}</div>`).join('')}</div>`;
}
function wsFunnel(v){
  const nums=v.slice(1);let last=Infinity;
  for(const n of nums)if(n!==''){if(+n>last)return '<p class="note warning">Each stage must fit within the previous group. Check your counts.</p>';last=+n}
  const pairs=nums.map((n,i)=>n!==''&&i&&+nums[i-1]>0?{i,rate:100*n/nums[i-1],lost:nums[i-1]-n}:null).filter(Boolean);
  if(!pairs.length)return '<p class="note">Enter counts for two neighbouring stages to see the conversion rate.</p>';
  return `<div class="ws-chart">${pairs.map(p=>`<div class="rv-line"><span>${WS_SHEETS.funnel.fields[p.i][0]} → ${WS_SHEETS.funnel.fields[p.i+1][0]}</span><b>${liftPct(p.rate)}</b></div><div class="rv-track"><i style="width:${p.rate}%"></i></div>`).join('')}
    ${+v[1]>0&&v[4]!==''?`<p>${liftPct(100*v[4]/v[1])} of people reached made a purchase.</p>`:''}</div>`;
}
function wsOutput(id,v){
  if(!wsValid(WS_SHEETS[id].fields,v,false))return '<p class="note warning">Check the number ranges before continuing.</p>';
  if(id==='strategy')return wsMap(v);
  if(id==='funnel')return wsFunnel(v);
  if(id==='value'){
    const q=['customer group','need','offer','alternative','difference'].map((s,i)=>esc(v[i]||'['+s+']'));
    return `<p class="note">For ${q[0]} who need ${q[1]}, ${esc(w.profile.name)} offers ${q[2]}. Customers choose us over ${q[3]} because ${q[4]}.</p>`;
  }
  if(id==='forces'){
    const ratings=v.slice(0,5).map(Number),max=Math.max(...ratings);
    const leaders=ratings.map((n,i)=>n===max?WS_SHEETS.forces.fields[i][0]:null).filter(Boolean);
    return max?`<p class="note">Highest pressure you rated · ${leaders.join(', ')} (${max}/10). What evidence could change this rating?</p>`:'';
  }
  if(id==='swot'&&v[0]&&v[2])return `<p class="note">How could “${esc(v[0])}” help you make use of “${esc(v[2])}”?</p>`;
  return '';
}
function wsValues(id,fd){return WS_SHEETS[id].fields.map((_,i)=>String(fd.get('answer'+i)??'').trim())}
function wsPreview(id){$('#ws-preview').innerHTML=wsOutput(id,wsValues(id,new FormData($('#ws-form'))))}
function wsSave(ev,id){
  rvFormSave(ev,fd=>{
    const values=wsValues(id,fd),action=fd.get('action').trim(),next=clone(w);
    if(!wsValid(WS_SHEETS[id].fields,values))throw Error('Check the ratings and counts. Each funnel stage must fit within the previous group.');
    next.tools.worksheets??={};
    next.tools.worksheets[id]={values,action,date:today()};
    const include=!!fd.get('include');
    if(include){
      if(!action)throw Error('Enter a next step or uncheck the review option.');
      const range=rvRange(w,month);if(!range.available)throw Error('Choose a current or past review month first.');
      const old=rvRecord(w,month).memo;
      if(old?.action&&old.action!==action&&!confirm('Replace the next step in the '+monthName(month)+' review? Your other notes will stay.'))return;
      next.tools.reviews??={};
      const r=next.tools.reviews[month]??={};
      r.memo={reflection:'',asOf:range.end,counted:null,...old,action,due:old?.action===action?old.due:'',done:old?.action===action?old.done:false};
    }
    commit(next);
    if(include)rvOpen();
    else if(page==='guide')$('#workshops')?.scrollIntoView({block:'start'});
    toast(!storageOK||protectedSave?'Saved for this session only. Export a backup.':include?'Worksheet and next step saved':'Worksheet saved');
  });
}
function wsExport(){
  const rows=[[w.profile.name,'Worksheet','Question','Answer']];
  for(const [id,t] of Object.entries(w.tools.worksheets||{})){
    const s=WS_SHEETS[id];
    s.fields.forEach(([label],i)=>rows.push([t.date,s.title,label,t.values[i]]));
    rows.push([t.date,s.title,'One step to try',t.action]);
  }
  csvDownload('ProsperSeed-worksheets-'+today()+'.csv',rows);
}

