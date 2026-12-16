'use strict';
const $ = id => document.getElementById(id);
const paths = {
  list:'M8 6h13M8 12h13M8 18h13M3 6h.6M3 12h.6M3 18h.6',
  filter:'M3 7h4m5 0h9M3 17h9m5 0h4M7 7a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M12 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  hide:'M3 3l18 18M9 5.5Q16 3 22 12q-1 2-3 4M6 7q-3 3-4 5 6 10 15 6M10 10a3 3 0 0 0 4 4',
  tap:'M8 10a5 5 0 1 1 8 0M10 14V7a1.6 1.6 0 0 1 3.2 0v4l5 1.3q2 .5 2 3l-1 6H10l-5-6q-1-3 2-2l3 2z',
  left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',cross:'M6 6l12 12M6 18 18 6'
};
document.querySelectorAll('[data-i]').forEach(el=>{
  el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[el.dataset.i]+'"/></svg>';
});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
for (let id of ['part','jump']) {
  $(id).add(new Option('すべての品詞',''));
  new Set(words.map(w=>w.pos)).forEach(pos=>$(id).add(new Option(pos,pos)));
}

const key='kobuncho-v1';
let state={home:words[0].word,review:null,filter:null,records:{},open:false};
try { Object.assign(state,JSON.parse(localStorage.getItem(key))); } catch {}
let deck=[], current, timer;
function save(){
  try {localStorage.setItem(key,JSON.stringify(state))}
  catch {alert('端末に保存できません。空き容量とブラウザの設定をご確認ください。')}
}
const record = w=>state.records[w.word]??={misses:[],hidden:false};
const content = w=>({...w,...record(w).edits});
const slot=()=>state.filter?'review':'home';
function count(w,f){
  const dates=record(w).misses;
  if (!f) return dates.length;
  return dates.filter(day=>(!f.start||day>=f.start)&&(!f.end||day<=f.end)).length;
}
function matches(f){
  return words.filter(w=>!record(w).hidden&&(!f||((!f.part||w.pos===f.part)&&count(w,f)>=f.min)));
}
function render(){
  const f=state.filter;
  deck=matches(f);
  const target=words.find(w=>w.word===state[slot()]);
  current=deck.find(w=>words.indexOf(w)>=words.indexOf(target))||deck[0];
  const index=deck.indexOf(current)+1;
  if(current)state[slot()]=current.word;
  save();
  $('index').textContent=index;
  $('total').textContent=deck.length;
  $('fill').style.width=(index/deck.length*100||0)+'%';
  $('status').textContent=f?[f.part,f.min?(f.start||f.end?'期間内 ':'')+f.min+'回以上':''].filter(Boolean).join(' ・ '):'すべての単語';
  $('clear').hidden=!f;
  $('filterBtn').classList.toggle('active',!!f);
  $('empty').hidden=!!current;
  $('resetEmpty').textContent=f?'絞り込みを解除':'非表示の単語を確認';
  document.querySelector('.tools').hidden=!current;
  for(let id of ['prev','miss','next']) $(id).disabled=!current;
  $('front').hidden=!current||state.open;
  $('back').hidden=$('editBtn').hidden=!current||!state.open;
  $('misses').textContent=current?count(current,f):0;
  $('miss').title=f?'期間内の間違い回数':'累計の間違い回数';
  if(!current)return;
  const w=content(current);
  for(let id of ['pos','word','spelling','core','hint'])$(id).textContent=w[id];
  $('term').textContent=w.word;
  $('meanings').replaceChildren(...w.meanings.split('\n').filter(Boolean).map(t=>{
    const li=document.createElement('li');li.textContent=t;return li;
  }));
  for(const el of [$('core'),$('hint')])el.previousElementSibling.hidden=!el.textContent;
  $('back').scrollTop=0;
  fit();
}
function fit(){
  const el=$('word');
  if($('front').hidden)return;
  el.style.fontSize='';
  const width=$('front').clientWidth-36;
  if(el.scrollWidth>width)el.style.fontSize=(parseFloat(getComputedStyle(el).fontSize)*width/el.scrollWidth)+'px';
}
window.addEventListener('resize',fit);
function navigate(w){
  $('toast').hidden=true;
  state[slot()]=w?.word;
  state.open=false;
  render();
}
function move(n){navigate(deck[(deck.indexOf(current)+n+deck.length)%deck.length])}
$('prev').onclick=()=>move(-1);
$('next').onclick=()=>move(1);
$('front').onclick=$('fold').onclick=()=>{state.open=!state.open;render()};
function undo(message,fn){
  clearTimeout(timer);
  $('toast').hidden=false;
  $('toast').firstElementChild.textContent=message;
  $('toast').lastElementChild.onclick=()=>{$('toast').hidden=true;fn();render()};
  timer=setTimeout(()=>$('toast').hidden=true,4200);
}
function day(offset=0){
  const d=new Date();
  d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
$('miss').onclick=()=>{
  const rec=record(current),f=state.filter;
  const before=count(current,f);
  rec.misses.push(day());
  save();
  const after=count(current,f);
  $('misses').textContent=after;
  undo(before===after?'今日の分を記録（期間外）':'間違いを記録しました',()=>rec.misses.pop());
};
$('hideBtn').onclick=()=>{
  const w=current,open=state.open;
  record(w).hidden=true;
  move(1);
  undo('非表示にしました',()=>{record(w).hidden=false;state[slot()]=w.word;state.open=open});
};

function showList(hidden){
  $('toast').hidden=true;
  $('hiddenOnly').checked=hidden;
  $('jump').value=$('search').value='';
  rows();
  $('list').showModal();
  $('list').querySelector('button').focus();
  const active=$('rows').querySelector('[aria-current]');
  $('rows').scrollTop=active?active.offsetTop-$('rows').offsetTop-40:0;
}
$('listBtn').onclick=()=>showList(false);
const aliases={'もてなす':'もてなふ','とぶらふ':'とぶらす'};
function rows(){
  const box=$('rows');
  box.replaceChildren();
  let pos='';
  const q=$('search').value.trim();
  for(const w of words){
    const rec=record(w);
    if(($('hiddenOnly').checked&&!rec.hidden)||($('jump').value&&w.pos!==$('jump').value))continue;
    if(![w.word,w.spelling,aliases[w.word]||'',content(w).meanings].some(t=>t.includes(q)))continue;
    if(pos!==w.pos){
      pos=w.pos;
      const h=document.createElement('h3');h.textContent=pos;box.append(h);
    }
    const line=document.createElement('div'),btn=document.createElement('button'),num=document.createElement('small');
    line.className='line row';
    btn.textContent=w.word;
    if(w===current)btn.setAttribute('aria-current','true');
    num.textContent='× '+count(w);
    btn.disabled=rec.hidden;
    btn.onclick=()=>{
      if(!deck.includes(w))state.filter=null;
      navigate(w);$('list').close();
    };
    line.append(btn,num);
    if(rec.hidden){
      const restore=document.createElement('button');restore.textContent='再表示';
      restore.onclick=()=>{rec.hidden=false;render();rows()};
      line.append(restore);
    }
    box.append(line);
  }
  if(!pos)box.textContent='該当する単語がありません';
}
for(const id of ['search','jump','hiddenOnly'])$(id).oninput=()=>{rows();$('rows').scrollTop=0};

function criteria(){
  return {part:$('part').value,start:$('start').value,end:$('end').value,min:Number($('min').value)};
}
function preview(){
  const f=criteria();
  const invalid=f.start&&f.end&&f.start>f.end;
  $('apply').disabled=!!invalid;
  $('apply').textContent=invalid?'日付を確認':matches(f).length+'語を表示';
  document.querySelectorAll('[data-days]').forEach(b=>{
    const n=Number(b.dataset.days);
    b.classList.toggle('selected',f.start===(n?day(1-n):'')&&f.end===(n?day():''));
  });
}
$('filterBtn').onclick=()=>{
  $('toast').hidden=true;
  const f=state.filter||{part:'',min:1,start:'',end:''};
  for(const k in f)$(k).value=f[k];
  preview();$('filter').showModal();
};
document.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>{
  const n=Number(b.dataset.days);
  $('start').value=n?day(1-n):'';$('end').value=n?day():'';
  if(n&&!criteria().min)$('min').value=1;
  preview();
});
$('filterForm').oninput=preview;
$('plus').onclick=()=>{$('min').stepUp();preview()};
$('minus').onclick=()=>{$('min').stepDown();preview()};
function clearFilter(){
  $('filter').close();
  state.filter=null;
  navigate(words.find(w=>w.word===state.home));
}
$('reset').onclick=$('clear').onclick=clearFilter;
$('resetEmpty').onclick=()=>state.filter?clearFilter():showList(true);
$('filterForm').onsubmit=e=>{
  e.preventDefault();
  const f=criteria();
  if(!f.min&&!f.part)return clearFilter();
  if(JSON.stringify(f)!==JSON.stringify(state.filter)){
    state.filter=f;
    navigate(matches(f)[0]);
  }
  $('filter').close();
};
function populate(w){
  $('eMeanings').value=w.meanings;$('eCore').value=w.core;$('eHint').value=w.hint;
}
$('editBtn').onclick=()=>{
  $('toast').hidden=true;
  $('editTitle').textContent=current.word+'の編集';
  populate(content(current));$('edit').showModal();
};
$('original').onclick=()=>populate(current);
$('editForm').onsubmit=e=>{
  e.preventDefault();
  const meanings=$('eMeanings').value.trim();
  if(!meanings)return $('eMeanings').focus();
  record(current).edits={meanings,core:$('eCore').value.trim(),hint:$('eHint').value.trim()};
  $('edit').close();render();
};
render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);
