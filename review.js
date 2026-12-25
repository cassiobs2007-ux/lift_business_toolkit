/* LIFT monthly review. Read financial results only through ledger().
   Owner-entered targets, notes and plans live under tools, separately from postings. */
'use strict';

const RV_GOALS=[
  ['revenue','Revenue'],['cost','Expense limit'],['net','Profit'],['cash','Closing cash']
];
const RV_TABS={summary:'Goals & results',margin:'Margin changes',scenario:'What if?'};
const RV_LIMIT=1e12;
let reviewTab='summary';
const rvOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const rvObject=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const rvKeys=(o,keys)=>rvObject(o)&&Object.keys(o).every(k=>keys.includes(k));
const rvAmount=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=RV_LIMIT&&Math.abs(Math.round(x*100)/100-x)<0.00000001;
const rvShort=(x,n)=>typeof x==='string'&&x.length<=n;
const rvRound=n=>Math.round(n*100)/100;
const rvSign=n=>(n>0?'+':n<0?'−':'');
const rvChange=n=>rvSign(n)+money(Math.abs(n));
const rvPoints=x=>Math.abs(x)<0.005?'0.00':rvSign(x)+Math.abs(x).toFixed(2);
const rvUnits=n=>Number(n).toLocaleString('en-GB',{maximumFractionDigits:6});
function rvMonth(m){return typeof m==='string'&&planValidMonth(m)&&m>='1000-01'&&m<='9999-12'}
function rvValidTargets(g){return rvKeys(g,RV_GOALS.map(x=>x[0]))&&Object.values(g).every(rvAmount)}
function rvValidUnit(work,u){
  return rvKeys(u,['id','price','variable','fixed','target'])&&typeof u.id==='string'&&work.products.some(p=>p.id===u.id)&&
    [u.price,u.variable,u.fixed,u.target].every(rvAmount)&&u.price>u.variable;
}
function rvValidate(work){
  if(!rvOwn(work.tools,'reviews'))return;
  const all=work.tools.reviews;
  if(!rvObject(all)||Object.keys(all).length>1200)throw Error('Check the monthly reviews in this backup.');
  for(const [m,r] of Object.entries(all)){
    if(!rvMonth(m)||!rvKeys(r,['goals','unit','memo'])||('goals' in r&&!rvValidTargets(r.goals))||
      ('unit' in r&&!rvValidUnit(work,r.unit)))throw Error('A monthly goal or product plan is invalid.');
    if('memo' in r){
      const t=r.memo;
      if(!rvKeys(t,['reflection','action','done','due','counted','asOf'])||!rvShort(t.reflection,1000)||!rvShort(t.action,300)||
        typeof t.done!=='boolean'||(t.due!==''&&!LvalidDay(t.due))||
        (t.counted!==null&&!rvAmount(t.counted))||!LvalidDay(t.asOf)||!t.asOf.startsWith(m+'-'))
        throw Error('Check the notes or cash count in the monthly review.');
    }
  }
}
function rvRecord(work,m){
  const saved=work.tools.reviews?.[m];
  // Illustrative values only, never written into a live workspace.
  const example=mode==='demo'&&m===work.endMonth&&work.products.some(p=>p.id==='rice')&&!saved?.goals;
  return {...saved,example,goals:example?{revenue:11000,cost:10000,net:1200,cash:16000}:saved?.goals||{}};
}
function rvStore(m,patch,message){
  const next=clone(w);
  next.tools.reviews??={};
  const record=next.tools.reviews[m]??={};
  for(const [key,value] of Object.entries(patch)){
    if(value===null)delete record[key];else record[key]=value;
  }
  if(!Object.keys(record).length)delete next.tools.reviews[m];
  commit(next);
  toast(storageOK&&!protectedSave?message:'Only saved for this session. Export a backup before closing.');
}
function rvFormSave(ev,fn){
  ev.preventDefault();
  try{fn(new FormData(ev.target))}catch(error){eFail(error)}
}
function rvOpen(tab='summary',m=month){
  if(!rvMonth(m)||!rvOwn(RV_TABS,tab))return;
  month=m;reviewTab=tab;go('review',true);
}
function rvRange(work,m,asOf=today()){
  const start=m+'-01',last=monthEnd(m),end=asOf<last?asOf:last;
  const future=start>asOf,available=end>=work.profile.start&&!future;
  const closed=m<asOf.slice(0,7);
  const rows=available?work.tx.filter(t=>t.date>=start&&t.date<=end):[];
  const total=available?ledger(work,start,end):null;
  const partial=work.profile.start>start;
  const cautious=liftDashboardRecorded(work,rows);
  const note=future?'Future month. Set goals now and compare results when the month starts.':
    !available?'This month is before your opening date.':!rows.length?'No activities recorded yet. Check your records before interpreting the totals.':
    !closed?'Results through '+end+' compared with full-month goals.':
    partial?'Your records start on '+work.profile.start+'. Goals cover the full month.':'Full month through '+end+'.';
  return {start,end,future,closed,available,rows,total,partial,cautious,note};
}
function rvValues(t){return {revenue:t.revenue,cost:rvRound(t.revenue-t.net),net:t.net,cash:t.cash}}
function rvCompare(key,actual,target){
  if(actual==null||target==null)return null;
  const d=rvRound(actual-target),cost=key==='cost',good=cost?d<=0:d>=0;
  const ratio=target>0?Math.max(0,Math.min(100,100*actual/target)):null;
  const delta=d===0?(cost?'At limit':'At goal'):money(Math.abs(d))+(d>0?' above':' below')+(cost?' limit':' goal');
  return {good,ratio,delta,d};
}
function rvGoalLine(key,label,r,values){
  const a=values?.[key],g=r.goals[key],c=rvCompare(key,a,g);
  return `<div class="rv-goal">
    <div><b>${label}</b><span>${g==null?'No goal set':(key==='cost'?'Limit ':'Goal ')+money(g)}</span></div>
    <div class="rv-actual"><strong>${a==null?'—':money(a)}</strong><span class="${c?(c.good?'rv-good':'rv-attn'):''}">${c?c.delta:(a==null?'No result yet':'Recorded')}</span></div>
    ${c&&c.ratio!==null?`<div class="rv-track" aria-hidden="true"><i class="${c.good?'':'amber'}" style="width:${c.ratio}%"></i></div>`:''}
  </div>`;
}
function rvGoalPanel(range,r){
  const v=range.total?rvValues(range.total):null,has=Object.keys(r.goals).length>0;
  return `<section class="panel"><div class="panelhead"><div><h2>Goals and actuals</h2>
    ${r.example?'<p>Example targets for the demo shop</p>':''}</div>${btn(has?'Edit goals':'Set goals','rvGoalForm()')}</div>
    <p class="subtle">${range.note}</p><div class="rv-goals">${RV_GOALS.map(([k,label])=>rvGoalLine(k,k==='net'&&range.cautious?'Recorded result':label,r,v)).join('')}</div>
    ${range.cautious?'<p class="note">Check any untracked stock and missing costs before treating the recorded result as profit.</p>':''}
    ${has?btn('Plan next month','rvNextGoals()'):''}
  </section>`;
}
function rvInput(label,name,value='',required=false){
  return eField(label,`<input type="number" inputmode="decimal" name="${name}" min="0" step="0.01" max="${RV_LIMIT}" value="${esc(value??'')}" ${required?'required':''}>`);
}
function rvGoalForm(m=month,copy=false){
  const r=rvRecord(w,m),last=rvRecord(w,addMonth(m,-1)),goals=copy?last.goals:r.goals;
  modal('Goals for '+monthName(m,true),`<form id="rv-goal-form" onsubmit="rvSaveGoals(event,'${m}')">
    <p>Enter any targets in ${esc(w.profile.currency)}. Leave a field blank to skip it. Zero is a valid goal.</p>
    ${Object.keys(last.goals).length?`<div class="actions">${btn('Use '+shortMonth(addMonth(m,-1))+' goals',`rvFillGoals('${m}')`)}</div>`:''}
    <div class="grid2">${RV_GOALS.map(([k,label])=>rvInput(k==='net'?'Profit after costs':k==='cash'?'Cash at month end':label,k,goals[k])).join('')}</div>
    <p class="subtle">The expense limit includes stock sold, operating costs, interest and depreciation. Each target is independent.</p>
    <p data-goal-preview class="note" hidden></p>${eActions('Save goals')}</form>`);
  const f=$('#rv-goal-form');f.oninput=rvGoalHint;rvGoalHint();
}
function rvGoalHint(){
  const f=$('#rv-goal-form'),n=f.querySelector('[data-goal-preview]'),a=f.elements.revenue.value,b=f.elements.cost.value;
  n.hidden=!a||!b;
  if(!n.hidden)n.textContent=`At the revenue goal and expense limit, the result would be ${money(rvRound(+a-b))}.`;
}
function rvFillGoals(m){
  const f=$('#rv-goal-form'),g=rvRecord(w,addMonth(m,-1)).goals;
  for(const [k] of RV_GOALS)f.elements[k].value=g[k]??'';
  rvGoalHint();
}
function rvNextGoals(){
  const m=addMonth(month,1);
  if(!rvMonth(m))return;
  rvGoalForm(m,!Object.keys(rvRecord(w,m).goals).length);
}
function rvSaveGoals(ev,m){
  rvFormSave(ev,fd=>{
    const goals={};
    for(const [k] of RV_GOALS){const v=fd.get(k);if(v!==null&&v!=='')goals[k]=Number(v)}
    if(!rvValidTargets(goals))throw Error('Use non-negative amounts with up to two decimal places.');
    rvStore(m,{goals},'Goals saved for '+monthName(m));
    if(m!==month)rvOpen('summary',m);
  });
}


// A cash count is a comparison only. Never create a balancing entry automatically.
function rvCashGap(work,m,memo){
  return memo?.counted==null?null:rvRound(memo.counted-ledger(work,m+'-01',memo.asOf).cash);
}
function rvCashPanel(range,r){
  if(!range.available)return '';
  const s=range.total,delta=rvRound(s.cash-s.openingCash);
  const lines=[['Opening cash',s.openingCash],['Received from customers',s.received],['Operating payments',-s.paid],['Equipment payments',s.investing],['Loans and owner transfers',s.financing],['Closing cash',s.cash]];
  const memo=r.memo,gap=rvCashGap(w,month,memo);
  return `<section class="panel rv-cash"><div class="panelhead"><div><h2>Where did the cash go?</h2><p>${delta===0?'No net change in cash':`Cash ${delta>0?'rose':'fell'} by ${money(Math.abs(delta))}`}</p></div>${icon('cash',23)}</div>
    <div class="rv-cash-rows">${lines.map(([l,n],i)=>`<div><span>${l}</span><b>${i===0||i===5?money(n):rvChange(n)}</b></div>`).join('')}</div>
    ${gap!==null?`<p class="note">Counted ${money(memo.counted)} on ${memo.asOf}. ${gap===0?'This matches recorded cash.':`That’s ${money(Math.abs(gap))} ${gap>0?'more':'less'} than recorded cash that day. Check missing or duplicate payments.`}</p>`:''}
    <div class="actions">${btn(gap!==null?'Edit cash count':'Check cash count','rvMemoForm(true)')}${btn('Review activity','rvActivity()')}</div>
    <details><summary>Why can cash differ from profit?</summary><p>Unpaid sales can add to earnings before you collect. Stock purchases use cash before the goods sell. Loan principal and owner withdrawals move cash without reducing profit.</p></details>
  </section>`;
}
function rvActivity(m=month,type=''){
  Object.assign(activityFilter,{period:w.tx.some(t=>t.date.startsWith(m))?m:'',type,search:''});
  go('activity');
}
function rvMemoForm(count=false,proposed=''){
  const range=rvRange(w,month);
  if(!range.available){toast('Choose a month with business records first.');return}
  const memo=rvRecord(w,month).memo||{};
  const asOf=memo.asOf||range.end;
  modal('Review for '+monthName(month,true),`<form id="rv-journal" onsubmit="rvSaveMemo(event)">
    ${eField('What changed this month?',`<textarea name="reflection" rows="3" maxlength="1000" placeholder="What did you learn from the numbers?">${esc(memo.reflection)}</textarea>`)}
    ${eField('One next step',`<textarea name="action" rows="2" maxlength="300" placeholder="For example, compare two delivery quotes">${esc(proposed||memo.action)}</textarea>`)}
    ${eField('Follow up on (optional)',`<input type="date" name="due" value="${esc(memo.due)}">`)}
    <fieldset><legend>Cash check (optional)</legend><div class="grid2">
    ${rvInput('Cash counted', 'counted',memo.counted)}
    ${eField('Date of count',`<input type="date" name="asOf" required min="${w.profile.start>range.start?w.profile.start:range.start}" max="${range.end}" value="${asOf}">`)}</div>
    <small>Include the till, business bank balance and mobile wallet at the end of that day. This check leaves your accounts unchanged.</small>
    <p class="note" role="status" id="rv-count-gap" hidden></p></fieldset>${eActions('Save review')}</form>`);
  const f=$('#rv-journal');
  f.oninput=()=>{
    const v=f.elements.counted.value,date=f.elements.asOf.value,out=$('#rv-count-gap');
    out.hidden=!v||!LvalidDay(date)||date<range.start||date>range.end||+v<0;
    if(!out.hidden){
      const value=ledger(w,range.start,date).cash,diff=rvRound(+v-value);
      out.textContent=`Recorded cash was ${money(value)}. ${diff===0?'The amounts match.':`Your count is ${money(Math.abs(diff))} ${diff>0?'higher':'lower'}.`}`;
    }
  };
  f.oninput();
  if(count)f.elements.counted.focus();
}
function rvSaveMemo(ev){
  rvFormSave(ev,fd=>{
    const old=rvRecord(w,month).memo,action=fd.get('action').trim(),reflection=fd.get('reflection').trim();
    const due=fd.get('due'),asOf=fd.get('asOf'),counted=fd.get('counted')===''?null:Number(fd.get('counted'));
    if(due&&!action)throw Error('Add a next step or clear the follow-up date.');
    if(!LvalidDay(asOf)||!asOf.startsWith(month+'-')||asOf>today()||asOf<w.profile.start)throw Error('Use a date within this reporting period.');
    const done=!!(action&&action===old?.action&&due===old?.due&&old?.done);
    rvStore(month,{memo:{reflection,action,due,asOf,counted,done}},'Monthly review saved');
    if(reviewTab!=='summary')rvOpen();
  });
}
function rvTask(m,t){
  const late=!t.done&&t.due&&t.due<today();
  return `<div class="rv-task"><button type="button" class="task-check ${t.done?'done':''}" onclick="rvToggle('${m}')" aria-label="${t.done?'Reopen':'Complete'} next step for ${monthName(m)}" aria-pressed="${t.done}">${t.done?icon('check',17):''}</button>
    <div><b translate="no">${esc(t.action)}</b><small class="${late?'rv-attn':''}">${monthName(m)} review${t.done?' · Complete':t.due?' · '+(late?'Follow-up was due ':'Due ')+t.due:' · Open'}</small></div></div>`;
}
function rvToggle(m){
  const memo=w.tools.reviews?.[m]?.memo;
  if(!memo?.action)return;
  rvStore(m,{memo:{...memo,done:!memo.done}},memo.done?'Next step reopened':'Next step complete');
}
function rvOpenTasks(work,except=''){
  return Object.entries(work.tools.reviews||{}).filter(([m,r])=>m!==except&&r.memo?.action&&!r.memo.done)
    .sort(([m,a],[k,b])=>(a.memo.due||'9999-12-31').localeCompare(b.memo.due||'9999-12-31')||m.localeCompare(k));
}
function rvMemoPanel(range,r){
  const other=rvOpenTasks(w,month),memo=r.memo;
  return `<section class="panel"><div class="panelhead"><h2>Notes and next step</h2>${range.available?btn(memo?'Edit review':'Write review','rvMemoForm()'):''}</div>
    ${memo?.reflection?`<p class="rv-notes">${esc(memo.reflection)}</p>`:''}
    ${memo?.action?rvTask(month,memo):range.available?'<p class="subtle">Pick one change to try. You can check it off here or on the overview.</p>':''}
    ${other.length?`<details><summary>Open steps from other months (${other.length})</summary>${other.map(([m,x])=>rvTask(m,x.memo)).join('')}</details>`:''}
    <div class="actions">${btn('Open LIFT worksheets','wsOpenGuide()')}</div></section>`;
}
function rvUnitMath(u,sold){
  const contribution=Math.round(u.price*100)-Math.round(u.variable*100);
  if(contribution<=0)return null;
  const fixed=Math.round(u.fixed*100),target=Math.round(u.target*100);
  const even=Math.ceil(fixed/contribution),goal=Math.ceil((fixed+target)/contribution);
  return {even,goal,sold,contribution:contribution/100,left:Lunit(Math.max(0,goal-sold)),short:Lunit(Math.max(0,even-sold))};
}
function rvPlanPanel(range,r){
  if(!w.products.length||(!r.unit&&!liftEnabled(w,'breakeven')))return '';
  if(!r.unit)return `<section class="panel"><h2>Product break-even</h2><p>Choose a product and compare recorded units sold with the units needed to cover its share of costs.</p>${btn('Set a unit plan','rvUnitForm()')}</section>`;
  const u=r.unit,s=range.total?.stocks[u.id],name=w.products.find(p=>p.id===u.id).name;
  const q=rvUnitMath(u,s?.soldQty||0);
  return `<section class="panel"><div class="panelhead"><div><h2>${esc(name)}</h2><p>Product break-even plan</p></div>${btn('Edit plan','rvUnitForm()')}</div>
    <div class="rv-unit">${[['Sold',s?rvUnits(q.sold):'—'],['Break-even',rvUnits(q.even)],['Target',rvUnits(q.goal)]].map(([l,n])=>`<div><small>${l}</small><b>${n}</b></div>`).join('')}</div>
    ${s?`<p>${q.left?`${rvUnits(q.left)} units short of the planned volume.`:'Recorded sales reached the planned volume.'}${s.soldQty>0?` Average selling price was ${money(s.sales/s.soldQty)} and stock cost was ${money(s.cogs/s.soldQty)} per unit.`:''}</p>`:''}
    <details><summary>Plan assumptions</summary><p>Each unit at ${money(u.price)} less ${money(u.variable)} in variable costs contributes ${money(q.contribution)} toward ${money(u.fixed)} of assigned fixed costs and ${money(u.target)} of target profit. Actual prices and costs can differ.</p></details>
    <div class="actions">${btn('Review sales',`rvActivity(month,'sale')`)}${btn('Remove plan','rvRemoveUnit()')}</div></section>`;
}
function rvRemoveUnit(){
  if(confirm('Remove this month’s product plan? All sales and stock records will stay.'))rvStore(month,{unit:null},'Product plan removed');
}
function rvUnitForm(fromCalc=false){
  if(!w.products.length){toast('Add a tracked product in Inventory first.');return}
  const old=rvRecord(w,month).unit;
  const source=fromCalc?cxState('breakeven'):old||{};
  const u={...source,id:old?.id||w.products[0].id};
  modal('Product plan for '+monthName(month),`<form id="rv-unit-form" onsubmit="rvSaveUnit(event)">
    <p>Choose one tracked product. Use only its share of monthly fixed costs. The plan compares units sold with your assumptions.</p>
    ${eField('Product',eSelect('id',w.products.map(p=>eOpt(p.id,p.name,u.id)).join('')))}
    <div class="grid2">${rvInput('Selling price per unit','price',u.price,true)}${rvInput('Variable cost per unit','variable',u.variable,true)}
    ${rvInput('Assigned fixed costs','fixed',u.fixed,true)}${rvInput('Target profit','target',u.target??0,true)}</div>
    <p class="subtle">Include packaging and other per-unit costs. Your average stock cost is only a starting point.</p>
    <div class="actions">${btn('Use recorded averages','rvPrefillUnit()')}</div><p class="note" id="rv-unit-preview" aria-live="polite"></p>
    ${old&&fromCalc?'<p>This will replace the existing product plan for the selected month.</p>':''}${eActions('Save unit plan')}</form>`);
  const f=$('#rv-unit-form');f.oninput=rvPreviewUnit;
  if(!fromCalc)f.elements.namedItem('id').onchange=rvPrefillUnit;
  if(!old&&!fromCalc)rvPrefillUnit();else rvPreviewUnit();
}
function rvUnitData(fd){
  const u={id:fd.get('id')};
  for(const k of ['price','variable','fixed','target'])u[k]=fd.get(k)===''?NaN:Number(fd.get(k));
  return u;
}
function rvPrefillUnit(){
  const f=$('#rv-unit-form'),p=w.products.find(p=>p.id===f.elements.namedItem('id').value);
  const s=rvRange(w,month).total?.stocks[p.id];
  f.elements.price.value=s?.soldQty?rvRound(s.sales/s.soldQty):p.price||'';
  f.elements.variable.value=s?.soldQty?rvRound(s.cogs/s.soldQty):s?.qty?rvRound(s.value/s.qty):p.cost??'';
  rvPreviewUnit();
}
function rvPreviewUnit(){
  const f=$('#rv-unit-form'),u=rvUnitData(new FormData(f)),out=$('#rv-unit-preview');
  const s=rvRange(w,month).total?.stocks[u.id];
  const note=s?.soldQty?`Sold ${rvUnits(s.soldQty)} at ${money(s.sales/s.soldQty)} on average. Stock cost averaged ${money(s.cogs/s.soldQty)}. `:'No recorded sales for this product in this period. Check your prices and costs. ';
  const q=rvValidUnit(w,u)?rvUnitMath(u,0):null;
  out.textContent=note+(q?`Break-even takes ${rvUnits(q.even)} units. The target takes ${rvUnits(q.goal)}.`:'Fill all amounts and use a price above variable cost.');
}
function rvSaveUnit(ev){
  rvFormSave(ev,fd=>{
    const unit=rvUnitData(fd);
    if(!rvValidUnit(w,unit))throw Error('Check all amounts. The selling price must exceed variable cost.');
    rvStore(month,{unit},'Product plan saved');
    if(page!=='review'||reviewTab!=='summary')rvOpen();
  });
}
function rvUnitAlert(work,p,total,rows,make){
  const u=work.tools.reviews?.[p.m]?.unit;
  if(!u||p.current||work.profile.start>p.start||!rows.some(t=>t.type==='sale'))return;
  const s=total.stocks[u.id],prod=work.products.find(x=>x.id===u.id);
  if(!s||!prod)return;
  const q=rvUnitMath(u,s.soldQty);
  if(!q?.short)return;
  make('unit-plan','Review your break-even plan',`${prod.name} sold ${rvUnits(q.sold)} units in ${monthName(p.m)}. The plan needed ${rvUnits(q.even)} to break even.`,
    'The comparison uses your planned price and costs for this product. It cannot establish the profit of the whole business.',
    ['Were all sales linked to this product?','Do the price and the share of fixed costs still fit?'],'breakeven',[['View unit plan','review'],['Test break-even','breakeven']],2);
}


// Margin is 100% less every expense category's share of sales. This reconciles
// exactly before display rounding, even if a category appears in only one month.
function rvBridge(work,m,asOf=today()){
  const p=liftPeriods(work,m,asOf);
  if(!p||!p.comparisonReady)return {p,reason:'Choose two consecutive months that start after the business opened. The current month needs at least seven days.'};
  const b=ledger(work,p.prevStart,p.priorEnd),a=ledger(work,p.start,p.end);
  const result={p,a,b};
  if(!a.revenue||!b.revenue)return {...result,reason:'Record sales in both periods to compare margins. A margin needs positive revenue.'};
  if(a.revenue<=a.net||b.revenue<=b.net)return {...result,reason:'Add the costs for both periods before comparing margins. An empty cost record can make the margin look too high.'};
  const rows=work.tx.filter(t=>(t.date>=p.start&&t.date<=p.end)||(t.date>=p.prevStart&&t.date<=p.priorEnd));
  const parts=[...new Set([...Object.keys(a.breakdown),...Object.keys(b.breakdown)])].map(name=>{
    const before=b.breakdown[name]||0,after=a.breakdown[name]||0;
    const first=before*100/b.revenue,second=after*100/a.revenue;
    return {name,before,after,first,second,impact:first-second};
  }).sort((x,y)=>Math.abs(y.impact)-Math.abs(x.impact)||x.name.localeCompare(y.name));
  const old=100*b.net/b.revenue,now=100*a.net/a.revenue;
  return {...result,parts,old,now,delta:now-old,cautious:liftUntracked(work,rows)};
}
function rvDates(p){
  return p.current?`Days 1–${Number(p.end.slice(-2))} of ${monthName(p.previous)} and ${monthName(p.m)}`:`${monthName(p.previous,true)} to ${monthName(p.m,true)}`;
}
function rvMajor(x){
  if(!x.parts)return null;
  const sign=Math.sign(x.delta);
  return x.parts.find(r=>Math.sign(r.impact)===sign&&Math.abs(r.impact)>=0.005)||null;
}
function rvInsightButton(a){
  if(!['margin-decline','margin-improved','cost-growth'].includes(a.kind))return '';
  const bridge=rvBridge(w,month),r=rvMajor(bridge);
  if(!r)return '';
  return `<div class="rv-driver"><b>${esc(r.name)}</b><span>${rvPoints(r.impact)} percentage points</span>
    <p>Its share of sales moved from ${r.first.toFixed(2)}% to ${r.second.toFixed(2)}%.</p>
    <button class="btn primary" onclick="rvOpen('margin')">Investigate margin ${icon('chev',16)}</button></div>`;
}
function rvBridgePanel(){
  const x=rvBridge(w,month),top=rvMajor(x);
  if(x.reason)return `<section class="panel rv-empty"><h2>When can I compare margins?</h2><p>${x.reason}</p><div class="actions">${btn('Review activity','rvActivity()')}${btn('Explore costs',`liftGoConcept('costs')`)}</div></section>`;
  const max=Math.max(0.001,...x.parts.map(r=>Math.abs(r.impact)));
  const delta=rvPoints(x.delta);
  const phrase=top?`<b>${esc(top.name)}</b> had the biggest effect in that direction. It took ${top.first.toFixed(2)}% of sales in ${shortMonth(x.p.previous)} and ${top.second.toFixed(2)}% in ${shortMonth(month)}.`:'The change in margin was less than 0.01 percentage points.';
  return `<div class="rv-margin">
    <section class="rv-summary"><div>
      <p>Recorded margin · ${rvDates(x.p)}</p>
      <div class="rv-big">${liftPct(x.old)} <span>→</span> ${liftPct(x.now)}</div>
      <strong>${delta} percentage points</strong>
    </div><div><p>${phrase}</p>
      <div class="actions">${btn('Test a change',`rvOpen('scenario')`)}${btn('Write review','rvMemoForm()')}</div></div>
    </section>
    ${x.cautious?'<p class="note">Some sales have no linked stock cost. Check for missing expenses or unsold stock before interpreting the margin.</p>':''}
    <div class="rv-columns"><section class="panel"><h2>What moved the margin?</h2>
      <p class="subtle">Tap a cost to inspect it. Each bar shows the effect on margin in percentage points.</p>
      <div class="rv-scale"><span>Reduced margin</span><span>Raised margin</span></div>
      ${x.parts.map((r,i)=>`<button class="rv-driver-row" onclick="rvInspect(${i})">
        <span>${esc(r.name)}</span>
        <span class="rv-diverge" aria-hidden="true"><i class="${r.impact<0?'minus':'plus'}" style="width:${Math.abs(r.impact)/max*50}%"></i></span>
        <b class="${r.impact<0?'rv-attn':'rv-good'}">${rvPoints(r.impact)}</b>${icon('chev',15)}</button>`).join('')}
      <details><summary>How do the numbers add up?</summary><p>For each cost, subtract its current share of sales from its earlier share. A larger share leaves less margin. Adding the effects gives the total change, with small differences from rounding.</p>
      <p>One-off bills, timing and the mix of products sold can all matter. Check the entries before drawing a conclusion.</p></details>
    </section><div><section class="panel"><h2>Side by side</h2>
      ${gridTable([esc(w.profile.currency),shortMonth(x.p.previous),shortMonth(month)],[['Revenue',amount(x.b.revenue),amount(x.a.revenue)],['Expenses',amount(x.b.revenue-x.b.net),amount(x.a.revenue-x.a.net)],['Result',amount(x.b.net),amount(x.a.net)],['Margin',liftPct(x.old),liftPct(x.now)]])}
      <p class="rv-foot">${x.p.prevStart} – ${x.p.priorEnd}<br>${x.p.start} – ${x.p.end}</p>
      ${btn('See sales',`rvActivity(month,'sale')`)}</section>
      <section class="panel"><h2>What would you check first?</h2><p>${top?.name==='Cost of goods sold'?'Did the purchase cost per unit change, or did a different mix of products sell?':'Was a large payment unusual? Check its category, date and whether it might recur.'}</p>
      <div class="actions">${btn('Review costs lesson',`liftGoConcept('costs')`)}${btn('Back to Coach',`go('coach')`)}</div></section>
    </div></div></div>`;
}
function rvEvidence(work,from,to,name){
  return work.tx.filter(t=>{
    if(t.date<from||t.date>to)return false;
    switch(t.type){
      case 'sale':return name==='Cost of goods sold'&&!!t.product;
      case 'loss':return name==='Stock losses';
      case 'expense':return (t.category||'Other operating expenses')===name;
      case 'repay':return name==='Loan interest'&&+t.interest>0;
      case 'depreciate':return name==='Depreciation';
      default:return false;
    }
  }).sort((a,b)=>a.date.localeCompare(b.date));
}
function rvEvidenceSection(s,from,to,name){
  const rec=rvEvidence(w,from,to,name);
  const rows=rec.map(t=>`<button class="rv-evidence" onclick="entry(${eArg(t.type)},${eArg(t.id)})"><span><b translate="no">${esc(eTitle(t))}</b><small>${esc(t.date)}${t.party?' · '+esc(t.party):''}</small></span>
    <span>${['sale','loss'].includes(t.type)?rvUnits(t.qty)+(t.type==='sale'?' sold':' lost'):money(t.type==='repay'?+t.interest:+t.amount)} ${icon('chev',15)}</span></button>`).join('');
  const productCosts=name==='Cost of goods sold'?w.products.filter(p=>s.stocks[p.id].soldQty).map(p=>{
    const item=s.stocks[p.id];
    return `<div class="rv-product-line"><b>${esc(p.name)}</b> ${money(item.cogs)}<small>${rvUnits(item.soldQty)} sold · ${money(item.cogs/item.soldQty)} average stock cost per unit</small></div>`;
  }).join(''):'';
  return `<section class="rv-inspect"><div class="panelhead"><h3>${monthName(from.slice(0,7),true)}</h3><b>${money(s.breakdown[name]||0)}</b></div>
    ${productCosts}${rows||'<p class="subtle">No matching entries.</p>'}</section>`;
}
function rvInspect(i){
  const x=rvBridge(w,month),r=x.parts?.[i];
  if(!r)return;
  modal(r.name,`<p>${rvDates(x.p)} · ${rvPoints(r.impact)} percentage points of margin</p>
    <p>${r.first.toFixed(2)}% → ${r.second.toFixed(2)}% of sales. Select an entry to check its details.</p>
    <div class="rv-counter">
      <h3>What if this cost were different?</h3>
      <p>Start with the earlier amount or enter a new one. Sales and other costs stay fixed.</p>
      ${rvInput('Test amount in '+w.profile.currency,'testCost',r.before,true)}
      <p id="rv-impact" aria-live="polite"></p></div>
    ${rvEvidenceSection(x.a,x.p.start,x.p.end,r.name)}${rvEvidenceSection(x.b,x.p.prevStart,x.p.priorEnd,r.name)}
    <div class="actions">${btn('Done','closeModal()')}${btn('Try other changes',`closeModal();rvOpen('scenario')`)}</div>`);
  const field=$('#modalbody input[name=testCost]');
  if(field?.tagName==='INPUT'){
    const show=()=>{$('#rv-impact').textContent=field.value&&field.validity.valid?rvImpact(x.a,r,Number(field.value)):'Enter a non-negative amount with up to two decimals.'};
    field.oninput=show;show();
  }
}
function rvImpact(current,part,replacement){
  const change=rvRound(part.after-replacement),result=rvRound(current.net+change);
  return `The recorded result would be ${money(result)} (${liftPct(result*100/current.revenue)} margin), ${change?money(Math.abs(change))+(change>0?' more':' less'):'unchanged'} at the same sales. This test leaves your records unchanged.`;
}


// Sensitivity analysis happens in memory. No hypothetical entries are posted.
function rvSimulate(total,id,changes){
  const {sales=0,cost=0,units=0,other=0}=changes;
  if(![sales,cost,units,other].every(x=>Number.isFinite(x)&&x>=-100&&x<=100))throw Error('Use changes from −100% to +100%.');
  const k=total.stocks[id],n=k?1+units/100:1;
  if(id&&(!k||!k.soldQty))throw Error('Choose an item sold this month.');
  const baseSales=k?k.sales:total.revenue,baseCost=k?k.cogs:total.cogs;
  const tSales=rvRound(baseSales*n*(1+sales/100)),tCost=rvRound(baseCost*n*(1+cost/100));
  const revenue=rvRound(total.revenue-baseSales+tSales),cogs=rvRound(total.cogs-baseCost+tCost);
  const rest=rvRound((total.revenue-total.net-total.cogs)*(1+other/100));
  const net=rvRound(revenue-cogs-rest);
  return {revenue,cogs,rest,net,margin:revenue>0?net*100/revenue:null,difference:rvRound(net-total.net),
    qty:k?Lunit(k.soldQty*n):null,price:k?k.sales*(1+sales/100)/k.soldQty:null,unitCost:k?k.cogs*(1+cost/100)/k.soldQty:null};
}
function rvSlider(k,label){
  return `<div class="rv-slider"><div><label for="rv-slider-${k}">${label}</label><output id="rv-percent-${k}">0%</output></div>
    <input type="range" name="${k}" id="rv-slider-${k}" min="-100" max="100" step="1" value="0">
    <div aria-hidden="true"><small>−100%</small><small>0%</small><small>+100%</small></div></div>`;
}
function rvScenarioView(range){
  const s=range.total;
  if(!s?.revenue)return `<section class="panel"><h2>Start with a month of sales</h2><p>Choose a month with recorded revenue to try changes in sales and expenses.</p>${btn('Review activity','rvActivity()')}</section>`;
  const products=w.products.filter(p=>s.stocks[p.id].soldQty>0);
  return `<div class="rv-columns rv-whatif">
    <section class="panel"><div class="panelhead"><div><h2>Change the assumptions</h2><p>Based on entries through ${range.end}. Your books stay unchanged.</p></div>${btn('Reset','rvSetupSim()')}</div>
    ${products.length?eField('What would you like to test?',eSelect('simulate',eOpt('','All sales and costs','')+products.map(p=>eOpt(p.id,p.name,'')).join(''),'id="rv-scope" onchange="rvSetupSim()"')):''}
    <div id="rv-compact" aria-live="polite"></div>
    <form id="rv-sliders" oninput="rvRecalc()" onsubmit="event.preventDefault()"></form>
    <p id="rv-assumptions" class="subtle"></p></section>
    <div><section class="panel rv-result" id="rv-result" aria-live="polite" aria-atomic="true"></section>
    <section class="panel"><h2>What would you try?</h2><p>Use a smaller change or test a second assumption to see what would offset the first.</p>
    ${range.cautious?'<p class="note">Untracked costs can overstate results. Check expenses before using the estimate.</p>':''}
    <div class="actions">${btn('Write review','rvMemoForm()')}${btn('Open pricing',`go('pricing')`)}</div></section></div>
  </div>`;
}
let rvBasis=null;
function rvSetupSim(){
  const form=$('#rv-sliders');if(!form)return;
  const id=$('#rv-scope')?.value||'',s=rvRange(w,month).total;
  if(!s?.revenue)return;
  rvBasis={id,s};
  const k=s.stocks[id];
  form.innerHTML=rvSlider('sales',k?'Price per unit':'Total sales')+
    (k?rvSlider('units','Units sold'):'')+((k?k.cogs:s.cogs)?rvSlider('cost',k?'Stock cost per unit':'Cost of goods sold'):'')+
    (!k&&rvRound(s.revenue-s.net-s.cogs)>0?rvSlider('other',s.cogs?'All remaining costs':'Total expenses'):'');
  $('#rv-assumptions').textContent=k?'The selected product uses its recorded average price and stock cost. Other sales and expenses stay fixed. Units may be fractional. Demand and stock availability are up to you to check.':
    'Each slider changes a monthly total independently. If selling more would increase your costs, adjust those too. A cost with no recorded amount stays at zero.';
  rvRecalc();
}
function rvRecalc(){
  const {id,s}=rvBasis,changes={};
  for(const input of $('#rv-sliders').querySelectorAll('input')){
    const value=Number(input.value);
    changes[input.name]=value;
    $('#rv-percent-'+input.name).textContent=(value>0?'+':'')+value+'%';
  }
  const r=rvSimulate(s,id,changes),g=rvRecord(w,month).goals.net;
  const c=rvCompare('net',r.net,g);
  const labels=[['Revenue',s.revenue,r.revenue],['Expenses',s.revenue-s.net,r.revenue-r.net],['Result',s.net,r.net],['Margin',s.net*100/s.revenue,r.margin]];
  $('#rv-compact').innerHTML=`<span>Test result <b>${money(r.net)}</b></span><span>Margin <b>${cxPct(r.margin)}</b></span>`;
  $('#rv-result').innerHTML=`<small>Estimated result for ${monthName(month)}</small>
    <strong class="rv-projection">${money(r.net)}</strong>
    <p>${r.difference?rvChange(r.difference)+' vs recorded':'Same as recorded'}${c?' · '+c.delta:''}</p>
    ${gridTable([esc(w.profile.currency),'Recorded','Test'],labels.map(([label,a,b],i)=>[label,i===3?cxPct(a):amount(a),i===3?cxPct(b):amount(b)]))}
    ${id?`<p>${rvUnits(r.qty)} units at ${money(r.price)} each. Average stock cost of ${money(r.unitCost)} each.</p>`:''}
    ${r.margin===null?'<p>No margin can be calculated at zero sales.</p>':''}`;
}
function rvDashboard(s){
  const r=rvRecord(w,month),tasks=rvOpenTasks(w),hasGoals=Object.keys(r.goals).length>0;
  const open=tasks[0],active=month<today().slice(0,7)&&monthEnd(month)>=w.profile.start;
  const v=rvValues(s),key=['revenue','net','cash','cost'].find(k=>r.goals[k]!=null);
  const label=key&&RV_GOALS.find(x=>x[0]===key)[1];
  const status=active&&key?`${label} · ${money(v[key])} of ${money(r.goals[key])}${r.example?' (demo goal)':''}`:
    hasGoals?'Compare your targets with recorded results.':'Set targets and see what changed.';
  return `<section class="panel rv-strip"><div class="rv-line"><div><h2>${icon('review',20)} Monthly review</h2><p>${status}</p></div>
    <div class="actions">${btn('Explore margin',`rvOpen('margin')`)}<button class="btn primary" onclick="rvOpen()">Review ${monthName(month)} ${icon('chev',15)}</button></div></div>
    ${open?rvTask(open[0],open[1].memo):''}</section>`;
}
function rvExport(){
  const r=rvRecord(w,month),range=rvRange(w,month),v=range.total?rvValues(range.total):{},x=rvBridge(w,month);
  const lines=[[w.profile.name,'Monthly review',month,w.profile.currency],[range.note],['Measure',r.example?'Example goal':'Goal','Recorded','Actual minus goal']];
  for(const [k,l] of RV_GOALS)lines.push([k==='net'?'Recorded result':l,r.goals[k]??'',v[k]??'',rvCompare(k,v[k],r.goals[k])?.d??'']);
  if(range.cautious)lines.push(['Check for missing or untracked stock costs.']);
  if(x.parts){
    lines.push([],[x.p.comparisonText],['Cost category','Previous cost','Current cost','Margin effect (percentage points)']);
    for(const part of x.parts)lines.push([part.name,part.before,part.after,rvRound(part.impact)]);
  }
  if(r.unit){
    const u=r.unit,s=range.total?.stocks[u.id],q=rvUnitMath(u,s?.soldQty||0);
    lines.push([],['Product','Price','Variable cost','Fixed costs','Target profit','Break-even units','Target units','Recorded units'],
      [w.products.find(p=>p.id===u.id).name,u.price,u.variable,u.fixed,u.target,q.even,q.goal,s?.soldQty??'']);
  }
  if(r.memo){
    const t=r.memo;
    lines.push([],['Review',t.reflection],['Next step',t.action],['Due',t.due],['Status',t.action?t.done?'Done':'Open':'']);
    if(t.counted!==null)lines.push(['Cash counted',t.counted,t.asOf],['Count minus recorded cash',rvCashGap(w,month,t)]);
  }
  csvDownload('ProsperSeed-review-'+month+'.csv',lines);
}
function rvView(){
  const range=rvRange(w,month),r=rvRecord(w,month);
  const history=Object.keys(w.tools.reviews||{}).sort().reverse();
  const content=reviewTab==='summary'?`<div class="rv-columns"><div>${rvGoalPanel(range,r)}${rvPlanPanel(range,r)}</div><div>${rvCashPanel(range,r)}${rvMemoPanel(range,r)}</div></div>`:
    reviewTab==='margin'?rvBridgePanel():rvScenarioView(range);
  return head('Monthly review','<span translate="no">'+esc(w.profile.name)+'</span> · '+monthName(month,true),`<div class="rv-pick"><button class="iconbtn" aria-label="Previous month" onclick="rvOpen(reviewTab,addMonth(month,-1))">${icon('chev',16)}</button>${monthPick()}<button class="iconbtn" aria-label="Next month" onclick="rvOpen(reviewTab,addMonth(month,1))">${icon('chev',16)}</button></div>`)+
    `<div class="rv-tabs" role="group" aria-label="Monthly review sections">${Object.entries(RV_TABS).map(([id,label])=>`<button type="button" aria-pressed="${id===reviewTab}" onclick="rvOpen('${id}')">${label}</button>`).join('')}</div>
    ${content}<div class="rv-line rv-end">
    ${history.length?eField('Saved months',eSelect('history',eOpt('','Choose a review','')+history.map(m=>eOpt(m,monthName(m,true),month)).join(''),'onchange="if(this.value)rvOpen(\'summary\',this.value)"')):''}
    ${btn('Export monthly review CSV','rvExport()')}</div>`;
}


function rvQuickNav(){
  const link=(p,label,k,action)=>`<button type="button" ${p===page?'aria-current="page"':''} onclick="${esc(action||`go('${p}')`)}">${icon(k,21)}<span>${label}</span></button>`;
  return link('dashboard','Overview','dash')+link('activity','Activity','activity')+
    `<button class="lift-add" type="button" onclick="rvQuickEntry()">${icon('plus',22)}<span>Record</span></button>`+
    link('review','Review','review','rvOpen()')+link('coach','Coach','health');
}
function rvQuickEntry(){
  const actions=[['sale','Sale','pricing'],['expense','Expense','cash']];
  if(liftEnabled(w,'inventory')&&w.profile.mode!=='services')actions.push(['purchase','Stock purchase','inventory']);
  const all=ledger(w).bills;
  if(all.some(t=>t.side==='ar'))actions.push(['collect','Customer payment','cash']);
  if(all.some(t=>t.side==='ap'))actions.push(['pay','Supplier payment','statements']);
  const other=Object.entries(entryKinds).filter(([k])=>!actions.some(a=>a[0]===k)&&!['collect','pay'].includes(k)&&
    (!['purchase','loss'].includes(k)||w.products.length));
  modal('Record activity',`<div class="quick-list">${actions.map(([t,title,k])=>`<button type="button" class="ws-launch" onclick="entry('${t}')">${icon(k)}<span>${title}</span>${icon('chev',16)}</button>`).join('')}</div>
    <details class="quick-list"><summary>More activities</summary>${other.map(([k,label])=>`<button type="button" class="ws-launch" onclick="entry('${k}')">${esc(label)}${icon('chev',16)}</button>`).join('')}</details>`);
}
function rvAppPanel(){
  return `<section class="panel app-info" id="app-info" tabindex="-1">
    <div><h2>App version ${LIFT_COACH_VERSION}</h2>
    <p id="lift-pwa-status" role="status">${esc(window.liftOfflineStatus||'Checking offline access…')}</p>
    <p id="update-status" role="status">${esc(window.liftUpdateStatus||'')}</p></div>
    <div class="actions"><button class="btn" id="update-check" onclick="window.liftCheckUpdate()" ${window.liftChecking?'disabled':''}>Check for updates</button>
    <button class="btn primary" id="update-apply" onclick="window.liftApplyUpdate()" ${window.liftUpdateReady?'':'hidden'}>Apply update</button></div></section>`;
}
function rvAppInfo(){
  go('settings');$('#app-info')?.focus({preventScroll:true});
}

