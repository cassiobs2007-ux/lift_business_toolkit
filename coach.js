/* LIFT v2 — optional feature presets and contextual, local Business Coach.
   This module reads the existing ledger; it never posts transactions. */
'use strict';

const LIFT_FEATURES = [
  ['inventory','Inventory & product costs','Track stock quantities, weighted-average costs and reorder levels.'],
  ['credit','Credit sales & supplier balances','Show part-payment and due-date fields by default.'],
  ['statements','Financial statements & health check','Show full reports and the detailed business health check.'],
  ['pricing','Pricing calculator','Compare selling prices, variable cost and contribution.'],
  ['breakeven','Break-even & target profit','Calculate the sales volume needed to reach a goal.'],
  ['forecast','Cash flow planner','Estimate future receipts, payments and cash shortages.'],
  ['loans','Financing calculator','Compare loan terms, rates and repayments.'],
  ['investment','Investment & payback','Compare an upfront purchase with future incremental cash flows.'],
  ['marketing','Marketing tracker','Record promotions and their results.']
];
const LIFT_PRESETS = {
  essential: [],
  business: ['inventory','credit','pricing','breakeven','marketing'],
  complete: LIFT_FEATURES.map(x=>x[0])
};
const LIFT_PRESET_NAMES={essential:'Essential',business:'Business',complete:'Complete',custom:'Custom'};
const LIFT_PAGE_FEATURE={inventory:'inventory',statements:'statements',health:'statements',pricing:'pricing',breakeven:'breakeven',forecast:'forecast',loans:'loans',investment:'investment',marketing:'marketing'};
const LIFT_MARGIN_DEFAULT=5;
const LIFT_REVENUE_DROP=20;
const LIFT_UNIT_COST_UP=10;
const LIFT_COACH_VERSION='4.1';
const liftHasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

function liftModules(work){
  const cfg=work.tools?.liftModules;
  // Existing workspaces (including old backups and the original demo) retain
  // their full navigation until the owner changes it. New setup defaults simple.
  if(cfg&&Array.isArray(cfg.enabled))return cfg.enabled;
  return work.setup?LIFT_PRESETS.complete:LIFT_PRESETS.essential;
}
function liftPresetFor(list){
  const a=[...list].sort().join('|');
  for(const key of Object.keys(LIFT_PRESETS))if([...LIFT_PRESETS[key]].sort().join('|')===a)return key;
  return 'custom';
}
function liftEnabled(work,key){return liftModules(work).includes(key)}
function liftPageVisible(work,id){
  if(id==='inventory'&&work.profile.mode==='services'&&!work.products.length)return false;
  return !LIFT_PAGE_FEATURE[id]||liftEnabled(work,LIFT_PAGE_FEATURE[id]);
}
function liftApplyPreset(work,key){
  if(!liftHasOwn(LIFT_PRESETS,key))throw Error('Choose an available complexity level.');
  work.tools.liftModules={enabled:[...LIFT_PRESETS[key]]};
}
function liftCoachConfig(work){
  return {marginPP:work.tools?.liftCoach?.marginPP??LIFT_MARGIN_DEFAULT,reviewed:work.tools?.liftCoach?.reviewed??[]};
}
function liftValidateExtras(work){
  if(liftHasOwn(work.tools,'liftModules')){
    const x=work.tools.liftModules;
    if(!x||typeof x!=='object'||!Array.isArray(x.enabled)||x.enabled.length>LIFT_FEATURES.length||
      new Set(x.enabled).size!==x.enabled.length||x.enabled.some(k=>typeof k!=='string'||!LIFT_FEATURES.some(f=>f[0]===k)))
      throw Error('The saved feature preferences are invalid.');
  }
  if(liftHasOwn(work.tools,'liftCoach')){
    const x=work.tools.liftCoach;
    if(!x||typeof x!=='object'||!Number.isFinite(x.marginPP)||x.marginPP<1||x.marginPP>50||
      !Array.isArray(x.reviewed)||x.reviewed.length>400||new Set(x.reviewed).size!==x.reviewed.length||
      x.reviewed.some(k=>typeof k!=='string'||!/^\d{4}-(0[1-9]|1[0-2]):[a-z-]{1,40}$/.test(k)))
      throw Error('The saved Business Coach preferences are invalid.');
  }
}
function liftPresetOptions(value,includeCustom=false){
  return Object.keys(LIFT_PRESETS).concat(includeCustom?['custom']:[]).map(k=>eOpt(k,LIFT_PRESET_NAMES[k],value)).join('');
}
function liftFeatureSettings(){
  const active=liftModules(w),preset=liftPresetFor(active);
  return '<section class="panel"><h2>Your toolkit</h2><p><strong>'+esc(LIFT_PRESET_NAMES[preset])+'</strong> · '+active.length+' optional tools enabled</p><p>Show only the tools you need. Changing this never deletes records or changes the accounting calculations.</p>'+btn('Customize features','liftOpenFeatures()')+'</section>';
}
function liftOpenFeatures(){
  const active=liftModules(w),preset=liftPresetFor(active);
  modal('Choose your toolkit','<form id="lift-features-form" onsubmit="liftSaveFeatures(event)">'+
    '<p class="note">Choose a preset, then select any individual tools you want. All past records stay available in Activity, and the guide and Coach can open a tool even when it is hidden from the menu.</p>'+
    eField('Complexity preset',eSelect('liftPreset',liftPresetOptions(preset,true),'onchange="liftChangePreset(this)"'))+
    '<div class="lift-feature-list">'+LIFT_FEATURES.map(([key,label,description])=>'<label class="lift-check"><input type="checkbox" name="liftFeature" value="'+key+'" '+(active.includes(key)?'checked ':'')+'onchange="liftSyncPreset(this.form)"><span><b>'+esc(label)+'</b><small>'+esc(description)+'</small></span></label>').join('')+'</div>'+
    '<p class="note">Existing credit transactions, stock and loans remain editable. If you already track stock, sales still let you select those products so costs are not lost.</p>'+eActions('Save preferences')+'</form>');
}
function liftChangePreset(select){
  if(!liftHasOwn(LIFT_PRESETS,select.value))return;
  for(const input of select.form.querySelectorAll('input[name=liftFeature]'))input.checked=LIFT_PRESETS[select.value].includes(input.value);
}
function liftSyncPreset(form){
  const list=[...form.querySelectorAll('input[name=liftFeature]:checked')].map(el=>el.value);
  form.elements.liftPreset.value=liftPresetFor(list);
}
function liftSaveFeatures(ev){
  ev.preventDefault();
  try{
    const enabled=[...ev.target.querySelectorAll('input[name=liftFeature]:checked')].map(el=>el.value);
    const next=clone(w);next.tools.liftModules={enabled};
    commit(next);
    toast(storageOK&&!protectedSave?'Toolkit preferences saved':'Preferences changed for this session only. Export a backup.');
  }catch(error){eFail(error)}
}
function liftCoachSettings(){
  return '<section class="panel"><h2>Business Coach preferences</h2><p>Margin change alerts start at '+liftCoachConfig(w).marginPP+' percentage points. Revenue and cost alerts use separate thresholds and comparable periods.</p>'+btn('Adjust alerts','liftOpenCoachSettings()')+'</section>';
}
function liftOpenCoachSettings(){
  modal('Alert preferences','<form onsubmit="liftSaveCoachSettings(event)">'+
    '<p class="note">A threshold is a prompt for investigation, not a judgment about your business. Default: 5 percentage points.</p>'+
    eField('Margin change (percentage points)', '<input name="marginPP" type="number" min="1" max="50" step="1" required value="'+liftCoachConfig(w).marginPP+'">')+eActions('Save preferences')+'</form>');
}
function liftSaveCoachSettings(ev){
  ev.preventDefault();
  try{const next=clone(w),cfg=liftCoachConfig(next);cfg.marginPP=Number(ev.target.elements.marginPP.value);next.tools.liftCoach=cfg;commit(next);toast(storageOK&&!protectedSave?'Alert preferences saved':'Preferences changed for this session only. Export a backup.')}catch(e){eFail(e)}
}

const LIFT_CONCEPTS = [
  {id:'costs',name:'Fixed costs, variable costs & contribution margin',what:'Fixed costs such as rent remain broadly constant over a relevant activity range. Variable costs change with output. Contribution per unit is selling price minus variable cost per unit; it helps cover fixed costs before generating profit.',apply:'Choose one product or service. Write down its selling price, cost per unit and monthly fixed costs. Do not count the same cost twice.',tools:['pricing','breakeven']},
  {id:'pricing',name:'Pricing strategies',what:'Cost-plus, value-based, competitor-based, prestige pricing and free trials are different approaches. Markup is measured against cost; profit margin is measured against revenue. No strategy guarantees demand.',apply:'Compare what customers value, competing prices and the cost of delivering the product. Test one alternative price and estimate its volume.',tools:['pricing','breakeven']},
  {id:'breakeven',name:'Break-even & target profit',what:'Break-even units = fixed costs ÷ (selling price per unit − variable cost per unit). For target profit, add the profit target to fixed costs before dividing. These are estimates, not guaranteed sales.',apply:'Set realistic unit volume and test higher input costs or lower selling prices.',tools:['breakeven','pricing']},
  {id:'payback',name:'Payback period',what:'Payback estimates when incremental cash from an upfront purchase recovers its cost. Include added revenue and savings, less additional running costs; ignore unchanged costs and sunk costs.',apply:'Estimate realistic cash flows and compare the payback period with the asset’s useful life. Check the initial cash requirement separately.',tools:['investment','forecast']},
  {id:'funnel',name:'Marketing funnel',what:'Awareness, interest, desire and action describe steps towards a purchase; advocacy encourages loyalty and recommendations. Reach alone does not establish sales or profitability.',apply:'For one promotion, record reach, inquiries, purchases and attributed costs. Ask which stage needs attention and how you could encourage referrals.',tools:['marketing']},
  {id:'mix',name:'Marketing mix (4 Ps)',what:'Choose a target market, then align product, price, promotion and place with the customers’ needs and how they buy.',apply:'Review whether the product fits customers, its price makes sense, customers hear about it and can buy it conveniently.',tools:['marketing','pricing']},
  {id:'value',name:'Value proposition & customer segments',what:'Explain who you serve, what need you solve, what your business offers, who customers compare you with and why they choose your business.',apply:'Ask customers what they most value, then write a short statement: For [customer] who needs [solution], we offer [product] and differ because [reason].',tools:['marketing']},
  {id:'parity',name:'Points of parity & difference',what:'Points of parity are the expected features you share with competitors. Points of difference are meaningful reasons a customer may prefer you.',apply:'List two things customers expect from any business like yours, and one distinctive benefit people value.',tools:['pricing','marketing']},
  {id:'canvas',name:'Business Model Canvas',what:'The nine blocks describe customer segments, value, channels, relationships, revenue, key resources, key activities, partners and costs. Your lesson focuses particularly on activities, resources and revenue streams.',apply:'List what you do, what you need, and how customers pay you. Consider a new revenue stream that fits your existing resources.',tools:['activity','pricing']},
  {id:'swot',name:'SWOT',what:'Strengths and weaknesses are internal. Opportunities and threats are external. A ledger can reveal a trend, but cannot determine your external situation by itself.',apply:'Choose a strength to protect, a weakness to work on, an opportunity to test and a threat to prepare for.',tools:['health']},
  {id:'strategy',name:'Strategy mapping',what:'Compare your priorities and your competitors’ priorities on features customers value, such as convenience, affordability or quality. Higher ratings mean greater priority, not necessarily better performance.',apply:'Choose three factors your customers value and assess your own priorities and competitors’ using evidence. Think about which trade-offs you can realistically make.',tools:['marketing','pricing']},
  {id:'forces',name:'Porter’s Five Forces',what:'Consider buyer power, supplier power, new entrants, substitutes and rivalry. These are market conditions to investigate rather than scores that financial records can prove automatically.',apply:'Ask whether suppliers can raise your costs, customers can switch easily, or competitors can undercut you. Consider evidence and your points of difference.',tools:['pricing','marketing']},
  {id:'cash',name:'Cash flow & profit',what:'Cash measures money entering and leaving. Profit deducts recorded costs from revenue. Credit sales, stock purchases, equipment, financing and owner withdrawals can make cash and profit move differently.',apply:'Compare the cash actually in your till, mobile wallet and bank with recorded cash, then check outstanding payments.',tools:['activity','statements','forecast']}
];
function liftConcept(id){return LIFT_CONCEPTS.find(x=>x.id===id)||LIFT_CONCEPTS[0]}
function liftGoConcept(id){
  go('guide');
  const el=document.getElementById('lift-concept-'+id);
  if(el){el.open=true;el.scrollIntoView({block:'start',behavior:'smooth'});}
}
function liftConceptButtons(c){
  return wsButton(c.id)+c.tools.map(page=>btn('Open '+names[page].toLowerCase(),"go('"+page+"')")).join(' ');
}
function liftCurriculum(){
  return '<section class="panel" style="margin-top:1rem"><h2>Apply your LIFT lessons</h2><p>Use these short frameworks with your own business. The tools are available even when hidden from your menu.</p>'+
    LIFT_CONCEPTS.map(c=>'<details class="lift-lesson" id="lift-concept-'+c.id+'"><summary>'+esc(c.name)+'</summary><p>'+esc(c.what)+'</p><p><b>Try this:</b> '+esc(c.apply)+'</p><div class="actions">'+liftConceptButtons(c)+'</div></details>').join('')+'</section>';
}

// Date-safe comparison periods. Current month compares equal elapsed days,
// not a partial month to a full month. A new business with a partial baseline
// or <7 elapsed days will not receive trend alerts.
function liftPeriods(work,m,asOf=today()){
  if(!planValidMonth(m)||!LvalidDay(asOf)||m>asOf.slice(0,7))return null;
  const previous=addMonth(m,-1),start=m+'-01',prevStart=previous+'-01';
  const current=m===asOf.slice(0,7);
  const asOfEnd=current?asOf:monthEnd(m);
  let end=asOfEnd,priorEnd=monthEnd(previous),comparisonReady=work.profile.start<=prevStart;
  if(current){
    const days=Math.min(Number(asOf.slice(-2)),Number(monthEnd(previous).slice(-2)));
    end=m+'-'+String(days).padStart(2,'0');priorEnd=previous+'-'+String(days).padStart(2,'0');
    if(days<7)comparisonReady=false;
  }
  return {m,previous,start,prevStart,end,priorEnd,asOfEnd,current,comparisonReady,comparisonText:start+' to '+end+' versus '+prevStart+' to '+priorEnd};
}
function liftMoney(work,v){
  return work.profile.currency+' '+Number(v).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
}
const liftPct=v=>Number(v).toFixed(1)+'%';
function liftUntracked(work,rows){
  return work.profile.mode!=='services'&&rows.some(t=>t.type==='sale'&&!t.product);
}
function liftDashboardRecorded(work,rows){
  return work.profile.mode!=='services'&&(!work.products.length||liftUntracked(work,rows));
}
function liftFindings(work,m,asOf=today()){
  const p=liftPeriods(work,m,asOf);if(!p)return [];
  const now=ledger(work,p.start,p.asOfEnd);
  const rows=work.tx.filter(t=>t.date>=p.start&&t.date<=p.asOfEnd);
  const out=[],fmt=v=>liftMoney(work,v);
  const make=(kind,title,evidence,description,questions,concept,actions,priority=2,positive=false,period=p.m)=>out.push({kind,key:period+':'+kind,title,evidence,description,questions,concept,actions,priority,positive});
  const marginLimit=liftCoachConfig(work).marginPP;
  const hasRecordedCosts=r=>r.cogs+r.operating+r.interest+r.depreciation>0;
  const saleRecorded=rs=>rs.some(t=>t.type==='sale');
  const reviewNotes='These are recorded results, not proof of all actual costs or of a particular cause.';
  if(p.comparisonReady){
    const currentRows=rows.filter(t=>t.date<=p.end),prevRows=work.tx.filter(t=>t.date>=p.prevStart&&t.date<=p.priorEnd);
    const a=p.end===p.asOfEnd?now:ledger(work,p.start,p.end),b=ledger(work,p.prevStart,p.priorEnd);
    const hasComparableSales=a.revenue>0&&b.revenue>0&&saleRecorded(currentRows)&&saleRecorded(prevRows);
    const costComparable=hasComparableSales&&hasRecordedCosts(a)&&hasRecordedCosts(b);
    const label=liftUntracked(work,currentRows)||liftUntracked(work,prevRows)?'recorded margin':'recorded profit margin';
    const costNote=label==='recorded margin'?' Some sales have no tracked stock cost; check unsold inventory and unrecorded costs before treating this as profit.':' '+reviewNotes;
    if(costComparable){
      const am=100*a.net/a.revenue,bm=100*b.net/b.revenue,delta=am-bm,expense=a.revenue-a.net,oldExpense=b.revenue-b.net;
      const revGrowth=100*(a.revenue/b.revenue-1),costGrowth=oldExpense>0?100*(expense/oldExpense-1):null;
      const evidence=liftPct(bm)+' → '+liftPct(am)+' ('+Math.abs(delta).toFixed(1)+' percentage points '+(delta<0?'lower':'higher')+'). Revenue '+fmt(b.revenue)+' → '+fmt(a.revenue)+'; recorded costs '+fmt(oldExpense)+' → '+fmt(expense)+'. '+p.comparisonText+'.';
      if(delta<=-marginLimit){
        make('margin-decline','Your '+label+' has declined',evidence,'You kept less of each unit of revenue after recorded costs.'+costNote,
          ['Did supplier prices, discounts or the mix of products sold change?','Which costs grew? Were any unusual or recorded in a different period?','What would a different price or unit cost do to contribution and break-even?'],'costs',[['Review records','activity'],['Test a price','pricing'],['Break-even','breakeven']],1);
      }else if(delta>=marginLimit){
        make('margin-improved','Your '+label+' has improved',evidence,'A greater share of recorded revenue remained after recorded costs.'+costNote,
          ['Which prices, products or costs changed?','Are these savings or sales patterns likely to continue?'],'costs',[['Review records','activity'],['Review pricing','pricing']],4,true);
      }
      if(costGrowth!==null&&costGrowth>=15&&costGrowth-revGrowth>=10&&!out.some(x=>x.kind==='margin-decline')){
        make('cost-growth','Recorded costs are growing faster than revenue','Costs '+liftPct(costGrowth)+' change; sales '+liftPct(revGrowth)+' change. '+p.comparisonText+'.','Costs growing faster than sales can compress the recorded margin. '+reviewNotes,
          ['Check your largest expenses.','Separate changes in unit costs from changes in activity and fixed overhead.'],'costs',[['Review activity','activity'],['Pricing','pricing']],2);
      }
    }
    if(hasComparableSales&&a.revenue/b.revenue<=1-LIFT_REVENUE_DROP/100){
      make('revenue-decline','Recorded sales have slowed','Revenue '+fmt(b.revenue)+' → '+fmt(a.revenue)+' ('+liftPct(100*(1-a.revenue/b.revenue))+' lower). '+p.comparisonText+'.','The records show less revenue, but cannot determine whether demand, availability, price, seasonality or recording timing caused it.',
        ['Are customers buying less often or spending less per order?','Did stock availability, promotion, opening hours or seasonal demand change?'],'funnel',[['Review sales','activity'],['Marketing tracker','marketing']],2);
    }
    const candidates=work.products.map(product=>{
      const aa=a.stocks[product.id],bb=b.stocks[product.id];
      if(!aa||!bb||aa.soldQty<=0||bb.soldQty<=0||bb.cogs<=0)return null;
      const old=bb.cogs/bb.soldQty,curr=aa.cogs/aa.soldQty;
      return {name:product.name,old,curr,pct:100*(curr/old-1)};
    }).filter(Boolean).filter(x=>x.pct>=LIFT_UNIT_COST_UP).sort((a,b)=>b.pct-a.pct);
    if(candidates.length){
      const top=candidates[0];
      make('unit-cost','Recorded unit cost increased',top.name+': average cost assigned per unit sold '+fmt(top.old)+' → '+fmt(top.curr)+' ('+liftPct(top.pct)+' higher). '+p.comparisonText+'.','Weighted-average stock costs changed; this does not prove a particular supplier raised prices.',
        ['Compare recent purchase costs, quantities and suppliers.','Check whether customers have alternatives before changing a price.'],'forces',[['Review inventory','inventory'],['Test a price','pricing']],2);
    }
  }
  if(now.net>0&&now.revenue>0&&hasRecordedCosts(now)&&now.cash<now.openingCash){
    make('cash-profit','You recorded earnings, but cash fell','Recorded earnings '+fmt(now.net)+'; cash fell '+fmt(now.openingCash-now.cash)+' from '+fmt(now.openingCash)+' to '+fmt(now.cash)+' during '+p.start+' to '+p.asOfEnd+'.','Profit and cash can move in different directions. The app cannot infer the cause from these totals alone.',
      ['Check credit sales and customer payments.','Did you buy stock or equipment, repay principal or withdraw money?'],'cash',[['Review activity','activity'],['Cash flow planner','forecast']],1);
  }
  if(now.cash<0&&p.asOfEnd>=work.profile.start){
    make('negative-cash','Recorded cash is below zero','Recorded cash '+fmt(now.cash)+' as of '+p.asOfEnd+'.','The cash record may be incomplete, or payments may have exceeded the recorded available cash.',
      ['Reconcile cash, mobile money and the bank against your records.','Confirm opening balances and any missing funding or receipts.'],'cash',[['Review activity','activity'],['Review statements','statements']],0);
  }
  for(const [side,kind,title] of [['ar','customer-due','Customer payments to follow up'],['ap','supplier-due','Supplier payments to review']]){
    const due=now.bills.filter(b=>b.side===side&&b.due&&b.due<=p.asOfEnd),sum=due.reduce((n,b)=>n+b.balance,0);
    if(!due.length)continue;
    const short=side==='ap'&&sum>now.cash;
    make(kind,title,due.length+' recorded balance'+(due.length===1?'':'s')+' due on or before '+p.asOfEnd+' total '+fmt(sum)+'.'+(short?' Recorded available cash is '+fmt(now.cash)+'.':''),side==='ar'?'Uncollected sales can contribute to profit without adding cash.':'Check when money needs to leave the business and when receipts are expected.',
      side==='ar'?['Confirm the amount and agreed payment date with each customer.','Record the collection against the original sale when it arrives.']:['Check each supplier bill and its due date.','Review expected cash receipts and plan payments.'],'cash',[['View open payments','statements'],['Review activity','activity']],short?0:2);
  }
  const low=work.products.filter(product=>product.min>0&&now.stocks[product.id]?.qty<=product.min);
  if(low.length&&p.asOfEnd>=work.profile.start){
    make('low-stock','Products at your reorder level',low.length+' product'+(low.length===1?'':'s')+': '+low.slice(0,3).map(x=>x.name).join(', ')+'. Stock recorded as of '+p.asOfEnd+'.','A reorder level is your own planning signal, not an automatic purchase recommendation.',
      ['Are customers still asking for these products?','Check current cash, supplier lead time and demand before ordering.'],'canvas',[['Review inventory','inventory'],['Cash flow planner','forecast']],2);
  }
  const slow=work.products.filter(product=>{
    const st=now.stocks[product.id];if(!st||st.qty<=0||!st.lastSale)return false;
    return (Date.parse(p.asOfEnd)-Date.parse(st.lastSale))/86400000>=60;
  });
  if(slow.length){
    make('slow-stock','Stock with no recent recorded sale',slow.slice(0,3).map(x=>x.name).join(', ')+' · No recorded sale in at least 60 days while units remain, as of '+p.asOfEnd+'.','Some stock may sell slowly or sales may be missing. Cash can remain tied up until products sell.',
      ['Does the product still meet customer needs?','Review its price, placement and whether sales were entered correctly.'],'value',[['Review inventory','inventory'],['Pricing','pricing']],3);
  }
  if(work.plans.some(row=>['All','Expected'].includes(row.scenario))){
    const expected=forecast(work,'Expected'),short=expected.some(r=>r.month>=asOf.slice(0,7)&&(r.inflow>0||r.outflow>0))?expected.find(r=>r.month>=asOf.slice(0,7)&&r.month>p.m&&r.end<0):null;
    if(short)make('cash-forecast','A forecast cash gap is worth reviewing',monthName(short.month)+' shows an estimated month-end gap of '+fmt(-short.end)+' in the Expected scenario.','This is based on your planning assumptions, not a prediction or an actual loss.',
      ['Are all forecast receipts and payments up to date?','Test how collection timing, restocking and equipment purchases affect cash.'],'cash',[['Review cash flow forecast','forecast']],0);
  }
  // Campaigns are undated in v1. Do not assign these to a reporting month.
  const negative=work.campaigns.map(c=>({c,result:marketMetrics(c).profit})).filter(x=>x.result<0).sort((a,b)=>a.result-b.result);
  if(negative.length){
    const x=negative[0];
    make('campaign-loss','A recorded promotion is worth reviewing',x.c.name+' has recorded campaign revenue '+fmt(x.c.revenue)+', product costs '+fmt(x.c.cost)+' and advertising '+fmt(x.c.spend)+'. Result before overhead: '+fmt(x.result)+'. Campaign dates are not tracked.','A promotion can attract customers but leave less money after its attributed costs. Check attribution and possible repeat purchases.',
      ['Which stage of the funnel is weakest?','Could you test a different channel or message with a small budget?'],'funnel',[['Review marketing tracker','marketing']],3);
  }
  rvUnitAlert(work,p,now,rows,make);
  return out.sort((a,b)=>a.priority-b.priority||(a.positive?1:0)-(b.positive?1:0));
}
function liftIsReviewed(work,a){return liftCoachConfig(work).reviewed.includes(a.key)}
function liftSetReviewed(key,mark){
  try{
    const allowed=liftFindings(w,month).some(a=>a.key===key);
    if(!allowed)throw Error('This insight is no longer current. Reopen the Coach.');
    const next=clone(w),cfg=liftCoachConfig(next),list=cfg.reviewed.filter(k=>k!==key);
    if(mark)list.push(key);
    cfg.reviewed=list.slice(-400);next.tools.liftCoach=cfg;
    commit(next);toast(mark?'Insight marked reviewed':'Insight reopened');
  }catch(e){toast(e.message)}
}
function liftCoachRow(a){return '<button class="insightRow" onclick="liftOpenInsight('+eArg(a.key)+')"><span class="insightIcon">'+icon(a.positive?'check':a.priority===0?'clock':'health',18)+'</span><span class="insightBody"><b>'+esc(a.title)+'</b><small>'+esc(a.evidence.split('. ').slice(0,1).join('. '))+'</small></span>'+icon('chev',15)+'</button>'}
function liftOpenInsight(key){
  go('coach');const el=document.getElementById('lift-alert-'+key.replace(':','-'));
  if(el){el.scrollIntoView({behavior:'smooth',block:'start'});el.focus({preventScroll:true});}
}
function liftDashboardCoach(list){
  const pending=list.filter(x=>!liftIsReviewed(w,x));
  return '<div class="panelhead"><h2>Business Coach</h2>'+icon('health',18)+'</div>'+
    (pending.length?pending.slice(0,3).map(liftCoachRow).join(''):'<p>'+esc(list.length?'Your current insights are reviewed.':'No new signal in the recorded data. Keep recording regularly.')+'</p>')+
    (pending.length?'<p class="subtle" style="font-size:.85rem">'+pending.length+' to review</p>':'')+'<div class="actions">'+btn('View all insights',"go('coach')")+'</div>';
}
function liftAlertCard(a){
  const c=liftConcept(a.concept),reviewed=liftIsReviewed(w,a);
  return '<section class="panel lift-alert" id="lift-alert-'+a.key.replace(':','-')+'" tabindex="-1"><div class="panelhead"><h2>'+esc(a.title)+'</h2><small>'+ (reviewed?'Reviewed':a.positive?'Positive development':a.priority===0?'Plan ahead':'Worth investigating')+'</small></div>'+
    '<p><strong>'+esc(a.evidence)+'</strong></p><p>'+esc(a.description)+'</p>'+
    rvInsightButton(a)+'<h3>Questions to explore</h3><ul>'+a.questions.map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul>'+
    '<details class="coach-lesson"><summary>'+esc(c.name)+'</summary><p>'+esc(c.what)+'</p></details>'+
    '<div class="actions">'+a.actions.map(([label,page])=>btn(label,"go('"+page+"')")).join(' ')+btn('Read lesson',"liftGoConcept('"+c.id+"')")+wsButton(c.id)+
    '<button class="btn '+(reviewed?'':'primary')+'" onclick="liftSetReviewed('+eArg(a.key)+','+(!reviewed)+')">'+(reviewed?'Reopen insight':'Mark reviewed')+'</button></div></section>';
}
function liftCoachView(){
  const list=liftFindings(w,month),pending=list.filter(a=>!liftIsReviewed(w,a)),reviewed=list.filter(a=>liftIsReviewed(w,a));
  const p=liftPeriods(w,month);
  const notes=p&&p.comparisonReady?'Trend checks use comparable periods: '+p.comparisonText+'.':'Trend checks need two comparable periods. A current month needs at least seven elapsed days; an opening partial month is not a baseline.';
  return head('Business Coach','Review a change, check the records and choose a next step.',monthPick()+btn('Adjust alerts','liftOpenCoachSettings()'))+
    '<details class="coach-method"><summary>How these checks work</summary><p>'+esc(notes)+' Findings rely on your entries. Check for missing sales and costs. Alerts appear inside the app on this device.</p></details>'+
    (pending.length?'<div class="grid2 coach-grid">'+pending.map(liftAlertCard).join('')+'</div>':'<section class="panel"><h2>'+esc(reviewed.length?'You have reviewed the current insights':'No current insight to review')+'</h2><p>Continue recording transactions and costs. If you have only recently started, this is normal. You can explore the LIFT lessons at any time.</p>'+btn('Open Activity',"go('activity')")+' '+btn('Explore LIFT lessons',"go('guide')")+'</section>')+
    (reviewed.length?'<details class="panel" style="margin-top:1rem"><summary>Reviewed insights ('+reviewed.length+')</summary><div class="grid2">'+reviewed.map(liftAlertCard).join('')+'</div></details>':'');
}
// Show a new significant finding after saving an activity. Dashboard also
// shows all unreviewed findings, so no popup is needed on every page render.
const liftSessionNotices=new Set();
function liftAfterCommit(previous,next){
  if(!previous||previous===next||!storageOK||protectedSave)return;
  if(JSON.stringify(previous.tx)===JSON.stringify(next.tx))return;
  try{
    const previousKeys=new Set(liftFindings(previous,month).map(x=>x.key));
    const item=liftFindings(next,month).find(x=>!x.positive&&x.priority<=2&&!previousKeys.has(x.key)&&!liftIsReviewed(next,x)&&!liftSessionNotices.has(mode+':'+x.key));
    if(item){liftSessionNotices.add(mode+':'+item.key);toast('Business Coach: '+item.title+'. Open Coach to investigate.');}
  }catch(_){/* An insight must never interrupt saving accounting records. */}
}
