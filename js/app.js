/* MathEGE: каталог заданий, раскрывающиеся карточки и повторение. */
(function () {
'use strict';
const tasks = window.MATH_EGE_DATA || [];
const store = window.MathStore;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const all = tasks.flatMap(t => t.formulas.map(f => ({...f, task: t})));
const state = { catalogQuery:'', catalogFilter:'all', taskQuery:'', taskFilter:'all', opened:new Set(), reviewScope:'todo', reviewList:[], reviewIndex:0, reviewChecked:0, reviewRemembered:0 };
let toastTimer;
function el(tag, klass, text) { const n=document.createElement(tag); if(klass)n.className=klass; if(text!==undefined)n.textContent=text; return n; }
function learnedCount(formulas, known=store.read()) { return formulas.reduce((n,f)=>n+Number(known.has(f.id)),0); }
function showToast(message) { const node=$('#toast'); node.textContent=message; node.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>node.classList.remove('show'),2600); }
function math(host, f) {
  host.replaceChildren();
  if (window.katex && typeof window.katex.render==='function') {
    try { window.katex.render(f.latex,host,{throwOnError:true,displayMode:true,strict:'ignore',trust:false}); return; }
    catch (error) { console.warn('KaTeX:',f.id,error); }
  }
  const fall=el('span','math-fallback',f.plain); host.append(fall);
}
function updateGlobal() {
  const known=store.read(),count=known.size,total=all.length;
  $('#global-learned').textContent=count;
  $('#hero-total').textContent=total;
  $('#hero-pct').textContent=Math.round(count/total*100)+'%';
}
function statsLine(t,known) {
  const count=learnedCount(t.formulas,known), pct=Math.round(count/t.formulas.length*100);
  return {count,pct};
}
function catalogCard(t,known) {
  const st=statsLine(t,known);
  const a=el('a','task-card'); a.href='#/task/'+t.number;
  const top=el('div','card-top'); top.append(el('span','card-number',String(t.number).padStart(2,'0')),el('span','card-arrow','↗'));
  const sym=el('div','card-symbol',t.icon),meta=el('div','card-content'); meta.append(el('h3','',t.title),el('p','',t.subtitle));
  const foot=el('div','card-footer'),stat=el('span','',`${st.count} / ${t.formulas.length} формул`),p=el('span','',st.pct+'%');
  const bar=el('div','card-meter'),fill=el('div','card-meter-fill'); fill.style.width=st.pct+'%';bar.append(fill);
  const numbers=el('div','card-bottom');numbers.append(stat,p);
  foot.append(numbers,bar); a.append(top,sym,meta,foot);
  if(st.count===t.formulas.length)a.classList.add('complete');
  return a;
}
function renderCatalog() {
  const known=store.read(); const q=state.catalogQuery.trim().toLocaleLowerCase('ru');
  const visible=tasks.filter(t=>{
    const st=statsLine(t,known);
    const matches=!q || `${t.title} ${t.subtitle} ${t.number}`.toLocaleLowerCase('ru').includes(q) || t.formulas.some(f=>f.name.toLocaleLowerCase('ru').includes(q));
    return matches && (state.catalogFilter==='all' || state.catalogFilter==='todo'&&st.count<t.formulas.length || state.catalogFilter==='done'&&st.count===t.formulas.length);
  });
  $('#task-grid').replaceChildren(...visible.map(t=>catalogCard(t,known)));
  $('#catalog-empty').hidden=visible.length!==0;
  $('#catalog-total').textContent=`${visible.length} ИЗ ${tasks.length} РАЗДЕЛОВ`;
  $$('[data-catalog-filter]').forEach(btn=>{
    const on=btn.dataset.catalogFilter===state.catalogFilter;btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',String(on));
  });
  updateGlobal();
}
function formulaCard(f,index,known) {
  const remembered=known.has(f.id);
  const card=el('article','formula-card');card.dataset.formula=f.id;
  if(remembered)card.classList.add('known');
  const trigger=el('button','formula-trigger');trigger.type='button';trigger.setAttribute('aria-expanded',String(state.opened.has(f.id)));
  const badge=el('span','formula-index',String(index+1).padStart(2,'0'));
  const description=el('span','formula-name',f.name),status=el('span','formula-indicator',remembered?'✓':'↗');
  trigger.append(badge,description,status);
  const inner=el('div','formula-inner');inner.hidden=!state.opened.has(f.id);
  const mathematical=el('div','math-display');math(mathematical,f);
  const explanation=el('p','formula-explain',f.explain);
  inner.append(mathematical,explanation);
  if(f.tip)inner.append(el('p','condition',f.tip));
  const actions=el('div','formula-actions');
  const mark=el('button','mark-button'+(remembered?' is-known':''),remembered?'✓ Запомнено · убрать отметку':'✓ Я вспомнил(а)');mark.type='button';
  mark.onclick=()=>{
    const on=!store.has(f.id),saved=store.set(f.id,on);
    if(!saved)showToast('Не удалось сохранить в браузере — отметка временная.');
    else showToast(on?'Формула отмечена как запомненная':'Отметка снята');
    renderTask(Number(currentTask()),false);
  };
  const hide=el('button','text-link','Скрыть формулу ↑');hide.type='button';hide.onclick=()=>{state.opened.delete(f.id);inner.hidden=true;trigger.setAttribute('aria-expanded','false');card.classList.remove('is-open');trigger.focus();};
  actions.append(mark,hide);inner.append(actions);
  if(state.opened.has(f.id))card.classList.add('is-open');
  trigger.onclick=()=>{const open=inner.hidden;inner.hidden=!open;card.classList.toggle('is-open',open);trigger.setAttribute('aria-expanded',String(open));if(open)state.opened.add(f.id);else state.opened.delete(f.id);};
  card.append(trigger,inner);return card;
}
function currentTask(){const m=location.hash.match(/^#\/task\/(\d+)/);return m?.[1] || 1;}
function renderTask(number,resetSearch=true) {
  const task=tasks.find(t=>t.number===number);
  if(!task){location.hash='#/';return;}
  if(resetSearch){state.taskQuery='';state.taskFilter='all';state.opened.clear();$('#task-search').value='';}
  $('#crumb-title').textContent='№ '+task.number;
  $('#task-overline').textContent=`ЗАДАНИЕ № ${task.number} · ПРОФИЛЬНЫЙ ЕГЭ`;
  $('#task-heading').textContent=task.title;
  $('#task-subheading').textContent=task.subtitle;
  $('#task-big-number').textContent=String(task.number).padStart(2,'0');
  const known=store.read(),count=learnedCount(task.formulas,known),pct=Math.round(count/task.formulas.length*100);
  $('#task-stat-learned').textContent=count;$('#task-stat-total').textContent=task.formulas.length;$('#task-stat-percent').textContent=pct+'%';$('#task-progress-bar').style.width=pct+'%';
  const q=state.taskQuery.toLocaleLowerCase('ru').trim();
  const filtered=task.formulas.filter(f=>(!q || f.name.toLocaleLowerCase('ru').includes(q))&&(state.taskFilter==='all'||state.taskFilter==='todo'&&!known.has(f.id)||state.taskFilter==='done'&&known.has(f.id)));
  $('#formula-grid').replaceChildren(...filtered.map(f=>formulaCard(f,task.formulas.indexOf(f),known)));
  $('#task-empty').hidden=filtered.length!==0;
  $$('[data-task-filter]').forEach(btn=>{const on=btn.dataset.taskFilter===state.taskFilter;btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',String(on));});
  updateGlobal();
}
function shuffle(values){const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function resetReview(){const known=store.read();state.reviewList=shuffle(all.filter(f=>state.reviewScope==='all'||state.reviewScope==='todo'&&!known.has(f.id)||state.reviewScope==='done'&&known.has(f.id)));state.reviewIndex=0;state.reviewChecked=0;state.reviewRemembered=0;renderReview();}
function renderReview(){
  const f=state.reviewList[state.reviewIndex];
  if(!f){$('#review-stage').hidden=true;$('#review-finish').hidden=false;$('#finish-description').textContent=state.reviewList.length?`Проверено ${state.reviewChecked} формул. Самостоятельно вспомнено: ${state.reviewRemembered}.`:'В выбранной категории пока нет формул. Выбери другой режим повторения.';return;}
  $('#review-stage').hidden=false;$('#review-finish').hidden=true;
  $('#review-position').textContent=`${state.reviewIndex+1} / ${state.reviewList.length}`;
  $('#review-topic').textContent=`Задание №${f.task.number} · ${f.task.title}`;
  $('#review-progress-fill').style.width=`${state.reviewIndex/state.reviewList.length*100}%`;
  $('#review-title').textContent=f.name;
  $('#review-answer').hidden=true;$('#review-reveal').hidden=false;$('#review-skip-row').hidden=false;
  math($('#review-math'),f);$('#review-explain').textContent=f.explain;$('#review-tip').textContent=f.tip||'';$('#review-tip').hidden=!f.tip;
}
function finishReviewItem(remembers){
  const f=state.reviewList[state.reviewIndex];if(!f)return;
  if(remembers!==null){state.reviewChecked++;if(remembers)state.reviewRemembered++;const saved=store.set(f.id,remembers);if(!saved)showToast('Не удалось сохранить отметку в браузере.');}
  state.reviewIndex++;updateGlobal();renderReview();
}
function route(){
  const hash=location.hash||'#/';const m=hash.match(/^#\/task\/(\d+)$/);
  const view=m?'task':hash.startsWith('#/review')?'review':'home';
  $('#home-screen').hidden=view!=='home';$('#task-screen').hidden=view!=='task';$('#review-screen').hidden=view!=='review';
  $$('[data-nav]').forEach(a=>a.classList.toggle('current',a.dataset.nav===view));
  if(view==='home')renderCatalog();
  if(view==='task')renderTask(Number(m[1]),true);
  if(view==='review'){resetReview();}
  document.title=view==='home'?'MathEGE — формулы для профильного ЕГЭ':view==='task'?$('#task-heading').textContent+' — MathEGE':'Повторение формул — MathEGE';
  window.scrollTo({top:0,behavior:'instant'});
}
$('#catalog-search').addEventListener('input',e=>{state.catalogQuery=e.target.value;renderCatalog();});
$$('[data-catalog-filter]').forEach(b=>b.addEventListener('click',()=>{state.catalogFilter=b.dataset.catalogFilter;renderCatalog();}));
$('#task-search').addEventListener('input',e=>{state.taskQuery=e.target.value;renderTask(Number(currentTask()),false);});
$$('[data-task-filter]').forEach(b=>b.addEventListener('click',()=>{state.taskFilter=b.dataset.taskFilter;renderTask(Number(currentTask()),false);}));
$('#review-scope').addEventListener('change',e=>{state.reviewScope=e.target.value;resetReview();});
$('#restart-review').addEventListener('click',resetReview);
$('#finish-retry').addEventListener('click',resetReview);
$('#review-reveal').addEventListener('click',()=>{$('#review-answer').hidden=false;$('#review-reveal').hidden=true;$('#review-skip-row').hidden=true;});
$('#review-know').addEventListener('click',()=>finishReviewItem(true));
$('#review-again').addEventListener('click',()=>finishReviewItem(false));
$('#review-skip').addEventListener('click',()=>finishReviewItem(null));
$('#reset-progress').addEventListener('click',()=>{
  if(!confirm('Сбросить ВСЕ отметки MathEGE на этом устройстве? Это нельзя отменить.'))return;
  const ok=store.reset();state.opened.clear();updateGlobal();renderCatalog();if(location.hash.startsWith('#/task/'))renderTask(Number(currentTask()),false);if(location.hash.startsWith('#/review'))resetReview();showToast(ok?'Прогресс сброшен':'Не удалось сбросить сохранённый прогресс.');
});
const demo=$('#hero-demo');
demo.addEventListener('click',()=>{const opened=demo.getAttribute('aria-expanded')==='true';demo.setAttribute('aria-expanded',String(!opened));const body=$('#hero-demo-body');body.replaceChildren();if(!opened){math(body,{latex:'a^2+b^2=c^2',plain:'a² + b² = c²',id:'demo'});}else{body.textContent='Нажми, чтобы открыть ↗';}});
$$('[data-scroll-catalog]').forEach(a=>a.addEventListener('click',event=>{event.preventDefault();if(location.hash!=='#/'){location.hash='#/';setTimeout(()=>$('#catalog').scrollIntoView({behavior:'smooth'}),10);}else{$('#catalog').scrollIntoView({behavior:'smooth'});}}));
window.addEventListener('mathege:math-ready',()=>{if(!$('#task-screen').hidden)renderTask(Number(currentTask()),false);if(!$('#review-screen').hidden)renderReview();const body=$('#hero-demo-body');if($('#hero-demo').getAttribute('aria-expanded')==='true')math(body,{latex:'a^2+b^2=c^2',plain:'a² + b² = c²',id:'demo'});});
window.addEventListener('hashchange',route);
window.addEventListener('storage',()=>{updateGlobal();if(!$('#home-screen').hidden)renderCatalog();if(!$('#task-screen').hidden)renderTask(Number(currentTask()),false);});
route();
})();
