'use strict';
/* ===== 유틸 ===== */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ds=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>ds(new Date());
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const monday=s=>{const d=pd(s);d.setDate(d.getDate()-((d.getDay()+6)%7));return ds(d)};
const daysBetween=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const fmtD=s=>{const d=pd(s);return `${d.getFullYear()}.${d.getMonth()+1}.${d.getDate()}`};
const DOW=['일','월','화','수','목','금','토'];
const man=n=>{n=Math.round(n);const a=Math.abs(n),s=n<0?'-':'';if(a>=10000){const e=a/10000;return s+(e>=100?Math.round(e).toLocaleString():e.toFixed(1).replace(/\.0$/,''))+'억원'}return s+a.toLocaleString()+'만원'};
const uid=()=>Math.random().toString(36).slice(2,10);
const AREAS={fin:{n:'재무',c:'#1B64DA',bg:'#E8F1FE'},career:{n:'커리어',c:'#6B2FC0',bg:'#F1E9FC'},health:{n:'건강',c:'#0E7A55',bg:'#E3F6EE'},rel:{n:'관계',c:'#B23C0A',bg:'#FDEBDD'},grow:{n:'성장',c:'#8A5A00',bg:'#FBF1D5'}};
const chip=a=>`<span class="chip" style="color:${AREAS[a].c};background:${AREAS[a].bg}">${AREAS[a].n}</span>`;

/* ===== 상태 ===== */
const KEY='vison.v1';
let S=load(),tab='today';
function norm(s){s.timelog=s.timelog||[];s.ledger=s.ledger||[];s.notes=s.notes||[];s.budget=s.budget||{};s.vb=s.vb||null;s.career=s.career||null;s.flags=s.flags||{};s.meta=s.meta||{};s.meta.h=s.meta.h||{};s.meta.dt=s.meta.dt||{};s.tomb=s.tomb||{};s.logs=s.logs||{};s.reviews=s.reviews||{};s.dismissed=s.dismissed||{};return s}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===1)return norm(s)}catch(e){}return norm({v:1,profile:null,goals:[],tasks:[]})}
let REC='time';const PR={purpose:'all',name:false,money:true,memo:true,extra:''};
let saveWarned=false;
function save(){try{stamp()}catch(e){}try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){if(!saveWarned){saveWarned=true;setTimeout(()=>alert('이 브라우저에서 데이터를 저장하지 못했어요. 저장 공간이 부족하거나 저장이 막혀 있을 수 있어요. 지금 화면의 내용은 새로고침하면 사라지니, 리뷰 탭에서 백업 파일을 내보내 주세요.'),0)}}}
function commit(){save();render()}
let SNAP=null;const snap=()=>{SNAP=JSON.stringify(S)};
function toast(m,undo){const t=$('#toast');t.innerHTML=esc(m)+(undo?' <button class="sm ghost" data-act="undo" style="color:#8DB6F5;min-height:32px;padding:0 8px">되돌리기</button>':'');t.style.pointerEvents=undo?'auto':'none';t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>{t.classList.remove('on');t.style.pointerEvents='none'},undo?6000:2200)}

/* ===== 계산 ===== */
const netWorth=P=>P.cash+P.invest-P.debt;
const capacity=P=>P.income-P.expense;
/* gr: 연 소득 성장률(소수), share: 늘어난 소득 중 저축 비율. 저축하지 않는 부분은 지출 증가로 본다 */
/* 소득은 월 단위로 연속 증가하고, 비전 시점(10년)에 목표 소득에 도달한 뒤에는 유지한다고 가정 */
const incUp=(P,gr,m)=>P.income*(Math.pow(1+gr,Math.min(m/12,10))-1);
function project(P,years,extra=0,ret=P.ret,gr=0,share=0.5){const r=ret/100/12;let nw=netWorth(P);const out=[nw];for(let m=1;m<=years*12;m++){nw=nw*(1+r)+capacity(P)+extra+share*incUp(P,gr,m);if(m%12===0)out.push(nw)}return out}
function monthsToFI(P,extra=0,ret=P.ret,gr=0,share=0.5){const r=ret/100/12,fiAt=m=>(P.expense+(1-share)*incUp(P,gr,m))*12*25;let nw=netWorth(P);if(nw>=fiAt(1))return 0;for(let m=1;m<=720;m++){nw=nw*(1+r)+capacity(P)+extra+share*incUp(P,gr,m);if(nw>=fiAt(m))return m}return null}
function vbGrowth(){const P=S.profile,v=S.vb;if(!v||!(v.income>0)||!(P.income>0))return 0;const g=Math.pow(v.income/P.income,1/10)-1;return g>0?Math.round(g*1000)/1000:0}
function dayTasks(d){return S.tasks.filter(t=>t.kind==='day'&&t.date===d)}
function weekTasks(w){return S.tasks.filter(t=>t.kind==='week'&&t.week===w)}
function rate7(){let tot=0,done=0,days=0;for(let i=0;i<7;i++){const ts=dayTasks(addDays(today(),-i));tot+=ts.length;const dn=ts.filter(t=>t.done).length;done+=dn;if(dn)days++}return{tot,done,days,rate:tot?done/tot:null}}
function pct(g){if(g.target!=null){const d=g.target-g.start;if(d===0)return g.current===g.target?1:0;return clamp((g.current-g.start)/d)}const ts=S.tasks.filter(t=>t.goalId===g.id);return ts.length?ts.filter(t=>t.done).length/ts.length:0}
function feas(g){
  if(g.target==null||!g.due)return null;
  const days=daysBetween(today(),g.due);if(days<=0)return{lv:'bad',msg:'기한이 오늘 이전이에요. 미래 날짜로 정해 주세요.'};
  const mo=days/30.4,remain=g.target-g.current;if(remain<=0)return{lv:'ok',msg:'이미 목표 수치에 도달해 있어요.'};
  const P=S.profile;
  if(g.area==='fin'&&g.unit==='만원'){
    const cap=capacity(P),need=remain/mo;
    if(cap<=0)return{lv:'bad',msg:`지금은 월 저축 여력이 없어요(수입−지출 ${man(cap)}). 이 목표는 월 ${man(need)}가 필요해서, 먼저 지출 구조 점검이나 수입 계획부터 세우는 편이 현실적이에요.`};
    const ratio=need/cap,safe=addDays(today(),Math.ceil(remain/(cap*0.7)*30.4));
    if(ratio<=0.7)return{lv:'ok',msg:`월 ${man(need)} 필요 → 저축 여력(${man(cap)})의 ${Math.round(ratio*100)}%. 현실적이에요.`};
    if(ratio<=1)return{lv:'warn',msg:`월 ${man(need)} 필요 → 저축 여력의 ${Math.round(ratio*100)}%. 가능하지만 여유가 적어요. 여유 있게 하려면 ${fmtD(safe)}까지가 좋아요.`};
    return{lv:'bad',msg:`월 ${man(need)} 필요하지만 여력은 ${man(cap)}예요. 지금 기준 현실적인 시점은 ${fmtD(safe)} 무렵이에요. (투자수익은 반영하지 않은 보수적 계산)`};
  }
  if(g.unit==='만원'&&g.area!=='fin'&&g.current>0){const up=g.target/g.current-1,yrs=Math.max(days/365,0.1),yr=Math.pow(1+up,1/yrs)-1;
    return{lv:yr<=0.05?'ok':yr<=0.15?'warn':'bad',msg:`${man(g.current)} → ${man(g.target)}: 기한까지 연 환산 약 ${Math.round(yr*100)}% 증가가 필요해요. ${yr<=0.05?'연봉 협상·성과 상승 범위예요.':yr<=0.15?'역할 변화나 부수입 같은 의식적인 계획이 필요해요.':'이직·독립 같은 큰 변화가 필요한 수준이에요.'} (앱의 대략적 기준)`}}
  const wk=days/7,per=remain/wk;
  return{lv:'info',msg:`기한까지 주당 약 ${(Math.round(per*10)/10).toLocaleString()}${esc(g.unit||'')} 진행이 필요해요. 평소 가능한 속도인지 떠올려 보세요.`};
}
const boxHTML=f=>f?`<div class="box ${f.lv}"><b>${{ok:'✔ 현실적',warn:'△ 빠듯함',bad:'✖ 비현실적',info:'ℹ 필요 속도'}[f.lv]}</b> · ${f.msg}</div>`:'';

/* ===== 코치 ===== */
function missions(){
  const P=S.profile,t=today(),r=rate7(),m=[],open=S.goals.filter(g=>!g.done);
  if(!open.length)m.push({id:'first',text:'첫 목표 하나 세우기',why:'비전은 목표로 쪼개질 때 움직여요. 1년 안에 이룰 수 있는 것 하나면 충분해요.',act:'newGoal'});
  if(!S.vb)m.push({id:'vb',text:'비전을 구체적으로 정리하기 (5분)',why:'가치, 좋아하는 활동, 목표 소득을 정리하면 목표가 비전과 이어져요.',act:'vbDlg'});
  if(S.vb&&!S.career)m.push({id:'career',text:'커리어 로드맵 정리하기 (5분)',why:'목표 역할과 지금의 차이를 역량으로 쪼개면 무엇을 먼저 키울지 보여요.',act:'careerDlg'});
  else if(S.career){const s=S.career.skills.filter(x=>x.tgt-x.cur>=2&&!x.exp).sort((a,b)=>(b.tgt-b.cur)-(a.tgt-a.cur))[0];if(s)m.push({id:'cexp-'+s.id,text:`'${s.name}' 90일 실험 정하기`,why:'격차가 큰 역량은 작은 실험으로 시작하는 게 좋아요. 90일 안에 해볼 한 가지를 정해 보세요.',act:'careerDlg'})}
  const ef=P.cash/Math.max(P.expense,1);
  if(ef<3&&!S.goals.some(g=>/비상/.test(g.title)))m.push({id:'ef',text:`비상금 목표 세우기 (현재 ${ef.toFixed(1)}개월치)`,why:'생활비 3~6개월치 현금이 있으면 갑작스러운 변화에도 계획이 무너지지 않아요.',act:'newGoal',pre:{area:'fin',title:'비상금 마련',target:Math.round(P.expense*3),current:P.cash,due:addDays(t,365)}});
  for(const g of open){
    const has=S.tasks.some(x=>x.goalId===g.id&&!x.done);
    const dl=g.due?daysBetween(t,g.due):null;
    if(!has)m.push({id:'split-'+g.id,text:`'${g.title}' — 15분짜리 행동 하나 정하기`,why:'목표는 오늘 할 수 있는 크기로 쪼개져야 진행돼요.',act:'taskDlg',goalId:g.id});
    else if(dl!=null&&dl>=0&&dl<=30&&pct(g)<0.5)m.push({id:'due-'+g.id,text:`'${g.title}' 기한 ${dl}일 전, 진행 ${Math.round(pct(g)*100)}%`,why:'이대로면 어려울 수 있어요. 집중할지, 기한·목표를 조정할지 정해 보세요.',act:'goal',goalId:g.id});
  }
  if(r.tot>=4&&r.rate<0.5)m.push({id:'small',text:'오늘은 5분짜리 할 일 하나만 하기',why:`최근 7일 달성률 ${Math.round(r.rate*100)}%. 양을 줄이고 다시 리듬을 찾는 게 먼저예요.`,act:'addTask',title:'5분만 시작하기'});
  if(r.tot>=8&&r.rate>=0.8)m.push({id:'up',text:'이번 주 난이도 한 단계 올리기',why:`최근 7일 달성률 ${Math.round(r.rate*100)}%. 여유가 보여요. 주간 할 일 하나를 더 도전적으로 잡아 보세요.`,act:'taskDlg',kind:'week'});
  if(!S.logs[t])m.push({id:'log',text:'오늘 하루 회고 남기기',why:'기분과 한 줄 기록이 쌓이면 어떤 날 잘 되는지 보여요.',act:'focusLog'});
  const pre=[];
  const moods=[0,1,2].map(i=>(S.logs[addDays(t,-i)]||{}).mood);
  if(moods.filter(v=>String(v)==='1').length>=2)pre.push({id:'mood',text:'요즘 힘든 날이 이어지고 있어요',why:'이런 때는 목표를 키우기보다 쉬는 시간을 일정에 먼저 넣는 게 오래 가는 방법이에요. 오늘은 휴식 10분과 가장 작은 할 일 하나면 충분해요.',act:'addTask',title:'10분 쉬기 (폰 없이)'});
  const dayE=i=>{const d=addDays(t,-i),l=S.timelog.filter(x=>x.date===d),mn=l.reduce((a,x)=>a+x.min,0);return mn?l.reduce((a,x)=>a+x.energy*x.min,0)/mn:null};
  const base=dayE(0)==null?1:0,es=[base,base+1,base+2].map(dayE);
  if(es.every(v=>v!=null&&v<-0.3)){const it=timeStats(30).interest[0];pre.push({id:'drain',text:'에너지가 사흘째 소진되고 있어요',why:it?`충전됐던 활동('${it.title}')을 오늘 일정에 먼저 넣어 보세요.`:'오늘은 몸이나 마음이 충전되는 활동을 하나 먼저 넣어 보세요.',act:'addTask',title:it?`${it.title} 30분 (충전)`:'10분 산책하기'})}
  const mb=monthByCat(),over=Object.keys(S.budget).filter(c=>(mb[c]||0)>S.budget[c]).sort((a,b)=>(mb[b]-S.budget[b])-(mb[a]-S.budget[a]))[0];
  if(over)pre.push({id:'bud-'+over,text:`이번 달 ${LCAT[over]} 예산을 ${won(mb[over]-S.budget[over])} 넘었어요`,why:'남은 기간의 지출 상한을 정하거나 예산 자체가 현실적인지 점검해 보세요.',act:'goLed'});
  return pre.concat(m).filter(x=>!S.dismissed[t+x.id]).slice(0,3);
}
function coachWeek(st){
  if(!st.tot)return'이번 주 할 일이 비어 있어요. 목표마다 15분짜리 행동 하나만 넣어 보세요.';
  if(st.rate>=0.8)return'꾸준히 잘 해냈어요. 다음 주엔 가장 중요한 목표에 한 가지 도전을 더해 봐도 좋아요.';
  if(st.rate>=0.5)return'절반 이상 해냈어요. 못한 일은 이유를 한 줄로 적고, 다음 주엔 양을 조금 줄이거나 시간을 정해 보세요.';
  return'이번 주는 쉽지 않았네요. 의지 문제라기보다 계획이 지금 생활에 비해 컸을 수 있어요. 할 일을 절반으로 줄여 다시 시작해 봐요.';
}

/* ===== 뷰 ===== */
const NAV=[['today','☀','오늘'],['goals','◎','목표'],['rec','◷','기록'],['fin','₩','재무'],['vision','✦','비전'],['review','▦','리뷰'],['ai','✎','멘토']];
function render(){
  const a=$('#app');
  if(!S.profile){a.innerHTML=`<main>${onboard()}</main>`;return}
  a.innerHTML=`<main>${VIEWS[tab]()}</main><nav aria-label="주 메뉴"><div class="in">${NAV.map(([k,i,n])=>`<button data-act="tab" data-v="${k}" class="${tab===k?'on':''}" ${tab===k?'aria-current="page"':''}><b aria-hidden="true">${i}</b>${n}</button>`).join('')}</div></nav>`;
}
function onboard(){return`<h1>Vison</h1><p class="sub">비전에서 오늘의 행동까지, 하나의 선으로 설계해요.</p><div class="card" style="margin-top:16px"><h3>먼저 현재 상황을 알려 주세요</h3><p class="sub">이 정보는 이 기기 브라우저에만 저장돼요. 금액 단위는 만원이에요.</p>${profileForm({})}</div>
<div class="card"><h3>이미 쓰던 데이터가 있나요?</h3><p class="sub">내보내 둔 백업 파일(.json)로 그대로 복원할 수 있어요.</p><button type="button" class="sm" style="margin-top:8px" data-act="importBtn">백업 파일에서 복원</button><input type="file" id="imp" accept="application/json" hidden></div>
<p class="hint">※ 이 앱의 계산은 참고용이며 투자·세무 자문이 아닙니다.</p>`}
function profileForm(p){
  const n=(l,k,v,h='')=>`<label for="p_${k}">${l}</label><input id="p_${k}" name="${k}" type="number" inputmode="decimal" step="any" required value="${v??''}">${h?`<div class="hint">${h}</div>`:''}`;
  return`<form data-form="profile"><label for="p_name">이름(또는 별명)</label><input id="p_name" name="name" required maxlength="20" value="${esc(p.name)}">
  ${n('나이','age',p.age)}${n('월 실수령액(만원)','income',p.income)}${n('월 평균 지출(만원)','expense',p.expense,'월세·대출이자·보험 등 고정비 포함')}
  ${n('현금성 자산(만원)','cash',p.cash,'예금·CMA 등 바로 쓸 수 있는 돈')}${n('투자·기타 자산(만원)','invest',p.invest,'주식·펀드·연금·부동산 등')}${n('부채(만원)','debt',p.debt)}
  ${n('예상 실질 수익률(연 %)','ret',p.ret??3,'물가 반영 후 수익률 가정. 모르면 3 정도로 두고, 재무 탭에서 바꿔 볼 수 있어요.')}
  <label for="p_vision">10년 뒤 어떤 모습이면 좋겠나요?</label><textarea id="p_vision" name="vision" required maxlength="300" placeholder="예) 40세에 자산 3억, 주 4일만 일하며 가족과 시간을 보내는 삶">${esc(p.vision)}</textarea>
  <div class="row sp" style="margin-top:16px"><span class="grow"></span>${p.name?'<button type="button" data-act="close">취소</button>':''}<button class="pri">${p.name?'저장':'시작하기'}</button></div></form>`}

const VIEWS={
today(){
  const P=S.profile,t=today(),r=rate7(),w=monday(t),d=new Date();
  const late=S.tasks.filter(x=>x.kind==='day'&&!x.done&&x.date<t&&x.date>=addDays(t,-7));
  const ms=missions(),dt=dayTasks(t),wt=weekTasks(w),lg=S.logs[t]||{};
  const oldW=S.tasks.filter(x=>x.kind==='week'&&!x.done&&x.week<w&&x.week>=addDays(w,-28));
  const up=S.tasks.filter(x=>!x.done&&(x.kind==='day'&&x.date>t||x.kind==='week'&&x.week>w)).sort((a,b)=>(a.kind==='day'?a.date:a.week).localeCompare(b.kind==='day'?b.date:b.week));
  const dl=s=>`${pd(s).getMonth()+1}/${pd(s).getDate()}`;
  const row=(x,pre='')=>{const g=S.goals.find(g=>g.id===x.goalId);return`<div class="check ${x.done?'done':''}"><input type="checkbox" id="c_${x.id}" data-act="toggle" data-id="${x.id}" ${x.done?'checked':''}><label for="c_${x.id}" class="grow t" style="margin:0;font-weight:500;font-size:16px">${pre}${esc(x.title)}${g?` <span class="chip" style="color:${AREAS[g.area].c};background:${AREAS[g.area].bg}">${esc(g.title)}</span>`:''}</label><button class="ghost sm danger" data-act="delTask" data-id="${x.id}" aria-label="삭제: ${esc(x.title)}">삭제</button></div>`};
  return`<h1>${esc(P.name)}님, 오늘도 한 걸음</h1><p class="sub">${d.getMonth()+1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일 · 최근 7일 중 <b>${r.days}일</b> 실천</p>
  <div class="card" style="margin-top:12px"><p class="sub">내가 그리는 미래</p><p style="font-weight:600">${esc(P.vision)}</p></div>
  ${guideCard()}
  ${ms.length?`<h2>오늘의 코치 미션</h2>`+ms.map(m=>`<div class="card coach"><h3>${esc(m.text)}</h3><p class="sub">${esc(m.why)}</p><div class="row" style="margin-top:10px"><button class="pri sm" data-act="mission" data-id="${m.id}">${{newGoal:'목표 만들기',taskDlg:'할 일 정하기',goal:'목표 보기',addTask:'오늘 할 일에 추가',focusLog:'기록하러 가기',goLed:'가계부 보기',vbDlg:'비전 빌더 열기',careerDlg:'로드맵 열기'}[m.act]}</button><button class="sm ghost" data-act="dismiss" data-id="${m.id}">오늘은 넘기기</button></div></div>`).join(''):''}
  ${late.length?`<div class="card"><div class="row sp"><div><h3>어제까지 못한 일 ${late.length}개</h3><p class="sub">괜찮아요. 오늘로 옮기거나 지워도 돼요.</p></div><button class="sm" data-act="carry">오늘로 옮기기</button></div></div>`:''}
  ${oldW.length?`<div class="card"><div class="row sp"><div><h3>지난주에 못 끝낸 주간 할 일 ${oldW.length}개</h3><p class="sub">이번 주로 옮기거나 아래에서 지울 수 있어요.</p></div><button class="sm" data-act="carryWeek">이번 주로 옮기기</button></div>${oldW.map(x=>`<div class="check"><span class="grow sub">${esc(x.title)}</span><button class="ghost sm danger" data-act="delTask" data-id="${x.id}" aria-label="삭제: ${esc(x.title)}">삭제</button></div>`).join('')}</div>`:''}
  <h2>오늘 할 일</h2><div class="card">${dt.length?dt.map(x=>row(x)).join(''):'<p class="empty">아직 없어요. 가장 작은 것 하나부터 적어 봐요.</p>'}<button class="sm" style="margin-top:8px" data-act="taskDlg" data-kind="day">＋ 오늘 할 일</button></div>
  <h2>이번 주 할 일</h2><div class="card">${wt.length?wt.map(x=>row(x)).join(''):'<p class="empty">이번 주에 끝낼 일을 정해 보세요.</p>'}<button class="sm" style="margin-top:8px" data-act="taskDlg" data-kind="week">＋ 이번 주 할 일</button></div>
  ${up.length?`<h2>예정된 할 일</h2><div class="card">${up.map(x=>row(x,`<span class="chip" style="background:var(--priBg);color:#134A9E">${x.kind==='day'?dl(x.date):dl(x.week)+' 주'}</span> `)).join('')}</div>`:''}
  ${backupCard()}
  <h2 id="logh">오늘 회고</h2><form class="card" data-form="log"><div class="mood" role="radiogroup" aria-label="오늘 기분">${[['1','😞 힘듦'],['2','😐 보통'],['3','🙂 좋음']].map(([v,l])=>`<label><input type="radio" name="mood" value="${v}" ${lg.mood==v?'checked':''}><span>${l}</span></label>`).join('')}</div><label for="lg_note">오늘 한 줄</label><input id="lg_note" name="note" maxlength="120" value="${esc(lg.note||'')}" placeholder="잘한 것, 배운 것, 막힌 것"><button class="pri sm" style="margin-top:10px">저장</button></form>`;
},
goals(){
  const t=today(),open=S.goals.filter(g=>!g.done),done=S.goals.filter(g=>g.done);
  const grp=[['올해 안',g=>!g.due||daysBetween(t,g.due)<=365],['1~3년',g=>daysBetween(t,g.due)>365&&daysBetween(t,g.due)<=1095],['3년 이후',g=>daysBetween(t,g.due)>1095]];
  const card=g=>{const p=Math.round(pct(g)*100);return`<button class="card" style="width:100%;text-align:left;display:block;min-height:0" data-act="goal" data-id="${g.id}"><div class="row sp"><h3>${esc(g.title)}</h3>${chip(g.area)}</div><div class="bar" style="margin:8px 0"><i style="width:${p}%"></i></div><p class="sub">진행 ${p}%${g.due?` · 기한 ${fmtD(g.due)}`:''}${g.target!=null?` · ${g.current.toLocaleString()} / ${g.target.toLocaleString()}${esc(g.unit||'')}`:''}</p></button>`};
  return`<div class="row sp"><h1>목표</h1><button class="pri" data-act="newGoal">＋ 새 목표</button></div>
  ${open.length?grp.map(([n,f])=>{const l=open.filter(f);return l.length?`<h2>${n}</h2>`+l.map(card).join(''):''}).join(''):'<div class="card empty"><p>아직 목표가 없어요.</p><p class="sub">작아도 좋아요. 1년 안에 이룰 것 하나부터.</p></div>'}
  ${done.length?`<h2>달성한 목표 ${done.length}개 🎉</h2>`+done.map(card).join(''):''}`;
},
fin(){
  const P=S.profile,nw=netWorth(P),cap=capacity(P),sr=P.income>0?cap/P.income:0,ef=P.cash/Math.max(P.expense,1),fi=P.expense*12*25;
  const efLv=ef>=6?['ok','충분']:ef>=3?['ok','최소선 이상']:['warn','부족'];
  const m=monthsToFI(P);
  return`<div class="row sp"><h1>재무</h1><button class="sm" data-act="editProfile">정보 수정</button></div>
  <div class="grid" style="margin-top:8px"><div class="tile"><p class="sub">순자산</p><p class="big">${man(nw)}</p></div><div class="tile"><p class="sub">월 저축 여력</p><p class="big" style="color:${cap<0?'var(--bad)':'inherit'}">${man(cap)}</p></div>
  <div class="tile"><p class="sub">저축률</p><p class="big">${Math.round(sr*100)}%</p><p class="hint">참고: 흔히 20% 안팎을 권장</p></div><div class="tile"><p class="sub">비상금</p><p class="big">${ef.toFixed(1)}개월</p><p class="hint">${efLv[1]} (권장 3~6개월)</p></div></div>
  ${cap<=0?'<div class="box bad">지출이 수입 이상이에요. 목표 전에 고정비·변동비부터 점검해 보세요.</div>':''}
  <h2>10년 시뮬레이션</h2><div class="card"><div id="chart"></div>
  <label for="sl_extra">월 추가 저축: <b id="v_extra">0</b>만원</label><input id="sl_extra" type="range" min="0" max="${Math.max(100,Math.round(Math.max(P.income,50)))}" step="5" value="0" data-sim>
  <label for="sl_ret">실질 수익률: <b id="v_ret">${P.ret}</b>%</label><input id="sl_ret" type="range" min="0" max="10" step="0.5" value="${P.ret}" data-sim>
  <label for="sl_gr">연 소득 성장률: <b id="v_gr">${(vbGrowth()*100).toFixed(1)}</b>%</label><input id="sl_gr" type="range" min="0" max="20" step="0.1" value="${(vbGrowth()*100).toFixed(1)}" data-sim>
  <div class="hint">${vbGrowth()>0?`비전의 목표 월 소득(${man(S.vb.income)})에 10년간 닿는 평균 성장률이에요. 그래프의 점선은 소득이 그대로일 때예요.`:'비전 빌더에서 목표 소득을 정하면 자동으로 채워져요. 직접 움직여 봐도 돼요.'}</div>
  <label for="sl_sh">늘어난 소득 중 저축 비율: <b id="v_sh">50</b>%</label><input id="sl_sh" type="range" min="0" max="100" step="10" value="50" data-sim>
  <div id="simout" class="box info" style="margin-top:12px"></div>
  <p class="hint">FI(재정적 자립) 목표 = 연 지출 × 25 = ${man(fi)}. 4% 인출 규칙에 기반한 <b>참고치</b>이며 나이·기간·시장에 따라 달라요. 투자 권유가 아니에요.<br>소득 성장은 보장되지 않는 가정이에요. 늘어난 소득 중 저축하지 않는 부분은 지출이 늘어나는 것으로 보고, FI 도달 시점 계산에서는 그만큼 FI 목표도 올려요.</p></div>`;
},
vision(){
  const P=S.profile,t=today(),w=monday(t),pj=project(P,10),open=S.goals.filter(g=>!g.done);
  const g0=vbGrowth(),pj2=g0>0?project(P,10,0,P.ret,g0,0.5):null,est=i=>pj2?`현재 소득 유지 ${man(pj[i])} · 목표 소득 경로 ${man(pj2[i])}`:man(pj[i]);
  const wk=weekTasks(w),dy=dayTasks(t);
  const gl=l=>l.length?l.map(g=>`<p>${chip(g.area)} <a href="#" data-act="goal" data-id="${g.id}" style="color:var(--ink)">${esc(g.title)}</a> <span class="sub">${Math.round(pct(g)*100)}%</span></p>`).join(''):'<p class="sub">아직 없음</p>';
  const yr=(a,b)=>open.filter(g=>g.due&&daysBetween(t,g.due)>a&&daysBetween(t,g.due)<=b);
  return`<div class="row sp"><h1>나의 비전</h1><button class="sm" data-act="editProfile">수정</button></div>
  <div class="card" style="margin-top:8px"><p style="font-size:18px;font-weight:700">“${esc(P.vision)}”</p></div>
  ${vbCard()}
  ${careerCard()}
  <h2>비전까지의 길</h2>
  <div class="tl">
  <div class="node"><h3>오늘</h3><p class="sub">할 일 ${dy.filter(x=>x.done).length}/${dy.length} 완료 · 이번 주 ${wk.filter(x=>x.done).length}/${wk.length}</p></div>
  <div class="node"><h3>1년 안</h3>${gl(yr(-1e9,365))}<p class="sub" style="margin-top:4px">예상 순자산 ${est(1)}</p></div>
  <div class="node"><h3>1~3년</h3>${gl(yr(365,1095))}<p class="sub" style="margin-top:4px">예상 순자산 ${est(3)}</p></div>
  <div class="node"><h3>3~5년</h3>${gl(yr(1095,1825))}<p class="sub" style="margin-top:4px">예상 순자산 ${est(5)}</p></div>
  <div class="node"><h3>10년 (${P.age+10}세)</h3>${gl(yr(1825,1e9))}<p class="sub" style="margin-top:4px">예상 순자산 ${est(10)}</p></div>
  </div><p class="hint">예상 순자산은 현재 저축 여력과 수익률 ${P.ret}%를 유지한다는 가정의 참고치예요.${pj2?` ‘목표 소득 경로’는 소득이 연 ${(g0*100).toFixed(1)}%씩 늘고 늘어난 소득의 50%를 저축한다는 가정이고, 소득 성장이 보장된다는 뜻은 아니에요. 그래프의 점선은 소득이 그대로일 때예요.`:' 수입·지출 변화는 반영하지 않아요.'}</p>
  <div class="card" style="margin-top:12px"><div id="chart"></div></div>`;
},
reviewWeek(){
  const t=today(),w=monday(t),st=weekStats(w),rv=S.reviews[w]||{};
  const byArea=Object.keys(AREAS).map(a=>{const ts=S.tasks.filter(x=>(x.kind==='day'&&monday(x.date)===w||x.kind==='week'&&x.week===w)&&S.goals.find(g=>g.id===x.goalId)?.area===a);return[a,ts.length,ts.filter(x=>x.done).length]}).filter(x=>x[1]);
  const days=[...Array(7)].map((_,i)=>{const d=addDays(w,i),ts=dayTasks(d);return{d,l:DOW[(i+1)%7],n:ts.length,k:ts.filter(x=>x.done).length}});
  return`<h1>주간 리뷰</h1><p class="sub">${fmtD(w)} ~ ${fmtD(addDays(w,6))}</p>
  <div class="card" style="margin-top:12px"><div class="row sp"><div><p class="sub">이번 주 달성</p><p class="big">${st.done}/${st.tot}</p></div><p class="big">${st.tot?Math.round(st.rate*100):0}%</p></div>
  <div class="bars" style="margin-top:12px">${days.map(x=>`<div title="${x.k}/${x.n}"><div class="c"><i style="height:${x.n?x.k/x.n*100:0}%"></i></div>${x.l}${x.d===t?'•':''}</div>`).join('')}</div>
  <div class="box info"><b>코치</b> · ${coachWeek(st)}</div></div>
  ${byArea.length?`<div class="card"><h3>영역별</h3>${byArea.map(([a,n,k])=>`<div class="row sp" style="margin-top:8px">${chip(a)}<span class="sub">${k}/${n}</span></div>`).join('')}</div>`:''}
  ${weekRecCard(w)}
  <form class="card" data-form="review"><h3>이번 주 돌아보기</h3>
  <label for="rv_good">잘한 것</label><input id="rv_good" name="good" maxlength="150" value="${esc(rv.good||'')}">
  <label for="rv_block">막힌 것</label><input id="rv_block" name="block" maxlength="150" value="${esc(rv.block||'')}">
  <label for="rv_next">다음 주 가장 중요한 한 가지</label><input id="rv_next" name="next" maxlength="150" value="${esc(rv.next||'')}">
  <div class="row" style="margin-top:12px"><button class="pri sm">저장</button><button type="button" class="sm" data-act="rollWeek">미완료 주간 할 일 다음 주로 이월</button></div></form>
  <h2>데이터</h2><div class="card"><p class="sub">데이터는 이 브라우저에만 저장돼요. 기기를 바꾸기 전에 내보내 두세요. 마지막 백업: ${S.flags.lastBackup?fmtD(S.flags.lastBackup):'없음'}</p><div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="sm pri" data-act="syncDlg">기기 간 동기화</button><button class="sm" data-act="export">내보내기</button><button class="sm" data-act="importBtn">가져오기</button><button class="sm danger" data-act="reset">전체 삭제</button></div><input type="file" id="imp" accept="application/json" hidden></div>`;
}};
/* ===== 기록: 시간·에너지 / 가계부 / 연결 분석 ===== */
const CATS={work:'업무·본업',learn:'학습',side:'창작·부업',health:'운동·건강',rel:'관계',rest:'휴식·여가',chore:'가사·이동',other:'기타'};
const ENGL={'-1':'🔋 소진','0':'보통','1':'⚡ 충전'};
const LCAT={fixed:'고정비',food:'식비',move:'교통',shop:'쇼핑',sub:'구독',grow:'성장투자(교육·도서)',fun:'여가',etc:'기타'};
const ICAT={salary:'근로 수입',side:'부업·프리랜서 수입',etc:'기타 수입'};
const hm=m=>m>=60?`${Math.floor(m/60)}시간${m%60?` ${m%60}분`:''}`:`${m}분`;
const won=n=>Math.round(n).toLocaleString()+'원';
const sum=l=>l.reduce((a,x)=>a+x.amt,0);
const inRange=(d,days)=>d>addDays(today(),-days)&&d<=today();
const BANDS=['오전','오후','저녁','밤·새벽'],BANDR={'오전':'6~12시','오후':'12~18시','저녁':'18~22시','밤·새벽':'22~6시'};
const bandOf=s=>{const h=+s.slice(0,2);return h>=6&&h<12?'오전':h>=12&&h<18?'오후':h>=18&&h<22?'저녁':'밤·새벽'};
const dec=s=>{const d=document.createElement('textarea');d.innerHTML=s;return d.value};
function timeStats(days){
  const l=S.timelog.filter(x=>inRange(x.date,days));
  const tot=l.reduce((a,x)=>a+x.min,0),byCat={},eSum={},byAct={},bands={};let timed=0;
  l.forEach(x=>{byCat[x.cat]=(byCat[x.cat]||0)+x.min;eSum[x.cat]=(eSum[x.cat]||0)+x.energy*x.min;
    if(x.start){const q=bands[bandOf(x.start)]||(bands[bandOf(x.start)]={min:0,e:0,flow:0,n:0});q.min+=x.min;q.e+=x.energy*x.min;q.flow+=x.flow?x.min:0;q.n++;timed++}
    const k=x.title.trim().toLowerCase();const o=byAct[k]||(byAct[k]={title:x.title.trim(),cat:x.cat,min:0,e:0,flow:0,n:0});
    o.min+=x.min;o.e+=x.energy*x.min;o.flow+=x.flow?x.min:0;o.n++});
  const eByCat={};for(const c in byCat)eByCat[c]=eSum[c]/byCat[c];
  const acts=Object.values(byAct).map(a=>({...a,avgE:a.e/a.min,flowShare:a.flow/a.min}));
  for(const b in bands){bands[b].avgE=bands[b].e/bands[b].min;bands[b].flowShare=bands[b].flow/bands[b].min}
  return{l,tot,byCat,eByCat,acts,bands,timed,days:new Set(l.map(x=>x.date)).size,
    interest:acts.filter(a=>a.n>=2&&(a.avgE>0.3||a.flowShare>=0.5)).sort((a,b)=>b.min-a.min),
    drain:acts.filter(a=>a.n>=2&&a.avgE<-0.3).sort((a,b)=>b.min-a.min)};
}
function ledStats(days){
  const l=S.ledger.filter(x=>inRange(x.date,days)),o=l.filter(x=>x.type==='out'),i=l.filter(x=>x.type==='in'),byCat={};
  o.forEach(x=>byCat[x.cat]=(byCat[x.cat]||0)+x.amt);
  return{out:sum(o),inc:sum(i),sideIn:sum(i.filter(x=>x.cat==='side')),byCat,days:new Set(l.map(x=>x.date)).size};
}
function links(){
  const out=[],ts=timeStats(30),ls=ledStats(30),P=S.profile;
  if(ts.days<5)out.push({lv:'info',t:`시간 기록이 ${ts.days}일치예요. 7일 이상 쌓이면 관심사와 에너지 패턴이 보이기 시작해요.`});
  else{
    const top=Object.entries(ts.byCat).sort((a,b)=>b[1]-a[1])[0];
    out.push({lv:'info',t:`가장 많은 시간을 쓴 곳은 <b>${CATS[top[0]]}</b>(${Math.round(top[1]/ts.tot*100)}%)예요.`});
    if(ts.interest.length)out.push({lv:'ok',t:`충전되거나 몰입한 활동: <b>${ts.interest.slice(0,3).map(a=>esc(a.title)).join(', ')}</b>. 관심사·강점 후보예요. (2회 이상 기록된 활동 기준, 기록이 적으면 우연일 수 있어요)`});
    if(ts.drain.length)out.push({lv:'warn',t:`에너지가 소진된 활동: <b>${ts.drain.slice(0,3).map(a=>esc(a.title)).join(', ')}</b>. 줄이거나 방식을 바꿀 수 있는지 살펴보세요.`});
    const map={career:['work','side'],grow:['learn'],health:['health'],rel:['rel']};
    for(const [a,cs] of Object.entries(map)){
      const gs=S.goals.filter(g=>!g.done&&g.area===a);if(!gs.length)continue;
      const p=cs.reduce((s,c)=>s+(ts.byCat[c]||0),0)/ts.tot;
      if(p<0.05)out.push({lv:'warn',t:`'${esc(gs[0].title)}' 같은 ${AREAS[a].n} 목표가 있지만 최근 30일 기록 시간의 ${Math.round(p*100)}%만 쓰고 있어요. 목표와 실제 시간이 어긋나 있을 수 있어요.`});
    }
  }
  if(S.career&&ts.days>=5){const z=S.career.skills.filter(s=>s.tgt-s.cur>=2&&skillMin(s)===0);if(z.length)out.push({lv:'warn',t:`격차가 큰 역량(<b>${z.slice(0,2).map(s=>esc(s.name)).join(', ')}</b>)과 관련된 기록이 최근 30일에 없어요. 시간 기록 제목에 역량 이름을 넣으면 집계돼요.`})}
  if(ts.timed>=8){
    const bs=BANDS.filter(b=>ts.bands[b]&&ts.bands[b].min>=60&&ts.bands[b].n>=3).map(b=>({b,...ts.bands[b],sc:ts.bands[b].avgE+ts.bands[b].flowShare}));
    if(bs.length>=2){bs.sort((a,c)=>c.sc-a.sc);const hi=bs[0],lo=bs[bs.length-1];
      out.push({lv:'ok',t:`에너지·몰입이 가장 좋은 시간대는 <b>${hi.b}</b>(${BANDR[hi.b]})예요. 가장 중요한 일을 이 시간에 배치해 보세요.`});
      if(lo.avgE<-0.3)out.push({lv:'warn',t:`<b>${lo.b}</b>(${BANDR[lo.b]})에는 에너지가 소진되는 편이에요. 가벼운 일이나 휴식을 두는 게 나을 수 있어요.`})}
  }
  if(ls.sideIn>0&&(ts.byCat.side||0)>0)out.push({m:1,lv:'info',t:`창작·부업 시간당 수입은 약 <b>${won(ls.sideIn/(ts.byCat.side/60))}</b> (수입 ${won(ls.sideIn)} ÷ ${hm(ts.byCat.side)}). 이 일을 키울지 판단하는 참고가 돼요.`});
  if(ls.out>0&&ls.days>=7){const g=(ls.byCat.grow||0)/ls.out;out.push({lv:g<0.03?'warn':'info',t:`성장투자(교육·도서 등) 지출은 전체의 ${Math.round(g*100)}%예요.${g<0.03?' 커리어 목표가 있다면 소액이라도 정기적으로 투자할지 생각해 볼 만해요.':''}`})}
  if(ls.days>=20){const est=ls.out/10000;if(Math.abs(est-P.expense)/P.expense>=0.15)out.push({m:1,lv:'info',t:`가계부에 기록된 최근 30일 지출은 ${man(est)}인데 프로필의 월 지출은 ${man(P.expense)}예요.`,btn:`<div style="margin-top:8px"><button class="sm" data-act="applySpend" data-v="${est}">프로필 지출을 ${man(est)}로 갱신</button></div>`})}
  const mb=monthByCat(),d=new Date(),pace=d.getDate()/new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  for(const c in S.budget){const v=mb[c]||0,b=S.budget[c];
    if(v>b)out.push({m:1,lv:'bad',t:`이번 달 <b>${LCAT[c]}</b> 예산을 ${won(v-b)} 넘었어요 (${won(v)} / ${won(b)}).`});
    else if(v/b>=0.8&&pace<0.7)out.push({m:1,lv:'warn',t:`<b>${LCAT[c]}</b> 예산의 ${Math.round(v/b*100)}%를 썼는데 이번 달은 ${Math.round(pace*100)}%만 지났어요. 속도를 점검해 보세요.`})}
  return out;
}
VIEWS.rec=function(){
  const sub=[['time','시간'],['led','가계부'],['link','연결 분석']];
  return`<h1>기록</h1><p class="sub">쓴 시간과 쓴 돈이 지금 내가 향하는 곳이에요.</p><div class="seg" role="tablist">${sub.map(([k,n])=>`<button role="tab" aria-selected="${REC===k}" class="${REC===k?'on':''}" data-act="recTab" data-v="${k}">${n}</button>`).join('')}</div>`+(REC==='time'?recTime()+bandCard():REC==='led'?recLed():recLink());
};
function recTime(){
  const t=today(),ts=timeStats(7),td=S.timelog.filter(x=>x.date===t),cats=Object.entries(ts.byCat).sort((a,b)=>b[1]-a[1]);
  const ico=v=>v>0.3?'⚡ 충전':v<-0.3?'🔋 소진':'보통';
  return`<button class="pri" style="width:100%" data-act="timeDlg">＋ 시간 기록하기</button>
  <h2>오늘 (${hm(td.reduce((a,x)=>a+x.min,0))})</h2><div class="card">${td.length?td.map(x=>`<div class="check"><div class="grow"><b>${esc(x.title)}</b><div class="sub">${x.start?x.start+' · ':''}${CATS[x.cat]} · ${hm(x.min)} · ${ENGL[x.energy]}${x.flow?' · 몰입':''}</div></div><button class="ghost sm danger" data-act="delTime" data-id="${x.id}" aria-label="삭제: ${esc(x.title)}">삭제</button></div>`).join(''):'<p class="empty">오늘 쓴 시간을 적어 보세요. 하루 끝에 3~5개면 충분해요.</p>'}</div>
  <h2>최근 7일 시간 배분</h2><div class="card">${cats.length?cats.map(([c,m])=>{const p=Math.round(m/ts.tot*100);return`<div style="margin-bottom:10px"><div class="row sp"><span>${CATS[c]}</span><span class="sub">${hm(m)} · ${p}% · ${ico(ts.eByCat[c])}</span></div><div class="bar"><i style="width:${p}%"></i></div></div>`}).join(''):'<p class="empty">아직 기록이 없어요.</p>'}</div>`;
}
function bandCard(){
  const s=timeStats(30);
  const rows=BANDS.filter(b=>s.bands[b]).map(b=>{const q=s.bands[b],e=q.avgE>0.3?'⚡ 충전':q.avgE<-0.3?'🔋 소진':'보통';return`<div style="margin-bottom:12px"><div class="row sp"><span><b>${b}</b> <span class="sub">${BANDR[b]}</span></span><span class="sub">${hm(q.min)} · ${q.n}건</span></div><div class="sub">${e} · 몰입 ${Math.round(q.flowShare*100)}%</div><div class="bar" style="margin-top:4px"><i style="width:${Math.round((q.avgE+1)/2*100)}%"></i></div></div>`}).join('');
  return`<h2>시간대별 에너지 (최근 30일)</h2><div class="card">${s.timed>=6?rows+'<p class="hint">막대는 평균 에너지예요(왼쪽 소진 ~ 오른쪽 충전, 가운데가 보통). 시작 시각 기준으로 묶어서, 여러 시간대에 걸친 활동은 시작한 시간대로 계산해요.</p>':`<p class="empty">시작 시각을 적은 기록이 ${s.timed}건이에요. 6건 이상 쌓이면 시간대별 패턴을 보여 드려요.</p>`}</div>`;
}
function recLed(){
  const mo=today().slice(0,7),l=S.ledger.filter(x=>x.date.startsWith(mo)),o=l.filter(x=>x.type==='out'),so=sum(o),si=sum(l.filter(x=>x.type==='in'));
  const byC={};o.forEach(x=>byC[x.cat]=(byC[x.cat]||0)+x.amt);
  const recent=S.ledger.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,15);
  return`<button class="pri" style="width:100%" data-act="ledDlg">＋ 수입·지출 기록하기</button>
  <h2>이번 달</h2><div class="grid"><div class="tile"><p class="sub">수입</p><p class="big">${won(si)}</p></div><div class="tile"><p class="sub">지출</p><p class="big">${won(so)}</p></div></div>
  ${budgetCard(byC,so)}
  <h2>최근 내역</h2><div class="card">${recent.length?recent.map(x=>`<div class="check"><div class="grow"><b>${x.type==='in'?'＋':'－'}${won(x.amt)}</b> <span class="sub">${x.type==='in'?ICAT[x.cat]:LCAT[x.cat]}</span><div class="sub">${fmtD(x.date)}${x.memo?' · '+esc(x.memo):''}</div></div><button class="ghost sm danger" data-act="delLed" data-id="${x.id}" aria-label="삭제">삭제</button></div>`).join(''):'<p class="empty">아직 내역이 없어요.</p>'}</div>`;
}
function monthByCat(){const mo=today().slice(0,7),b={};S.ledger.forEach(x=>{if(x.type==='out'&&x.date.startsWith(mo))b[x.cat]=(b[x.cat]||0)+x.amt});return b}
function budgetState(v,b){const r=v/b;return r>1?{k:'bad',l:'초과',c:'var(--bad)'}:r>=0.8?{k:'warn',l:'80% 이상 사용',c:'var(--warn)'}:{k:'ok',l:'여유',c:'var(--ok)'}}
function budgetCard(byC,so){
  const B=S.budget,tb=Object.values(B).reduce((a,b)=>a+(b>0?b:0),0),d=new Date(),dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  const head=`<div class="row sp"><h3>이번 달 예산</h3><button class="sm" data-act="budgetDlg">${tb?'예산 수정':'예산 설정'}</button></div>`;
  const cats=Object.keys(LCAT).filter(c=>B[c]>0||byC[c]>0);
  if(!tb)return`<div class="card" style="margin-top:10px">${head}<p class="sub" style="margin:8px 0 12px">분류별 월 예산을 정하면 쓴 돈과 바로 비교해 줘요.</p>${so?cats.map(c=>{const p=Math.round(byC[c]/so*100);return`<div style="margin-bottom:10px"><div class="row sp"><span>${LCAT[c]}</span><span class="sub">${won(byC[c])} · ${p}%</span></div><div class="bar"><i style="width:${p}%"></i></div></div>`}).join(''):'<p class="empty">이번 달 지출 기록이 없어요.</p>'}</div>`;
  const left=tb-so,daysLeft=dim-d.getDate()+1;
  return`<div class="card" style="margin-top:10px">${head}
  <p style="margin:8px 0 12px">총 예산 ${won(tb)} 중 <b>${won(so)}</b> 사용 (${Math.round(so/tb*100)}%)<br><span class="sub">${left>=0?`남은 ${won(left)} · 남은 ${daysLeft}일 동안 하루 약 ${won(left/daysLeft)}`:`예산을 ${won(-left)} 넘었어요`}</span></p>
  ${cats.map(c=>{const v=byC[c]||0,b=B[c]||0;if(!b)return`<div style="margin-bottom:10px"><div class="row sp"><span>${LCAT[c]}</span><span class="sub">${won(v)} · 예산 없음</span></div></div>`;const s=budgetState(v,b);return`<div style="margin-bottom:10px"><div class="row sp"><span>${LCAT[c]}</span><span class="sub">${won(v)} / ${won(b)} · <b style="color:${s.c}">${s.l}</b></span></div><div class="bar"><i style="width:${Math.min(100,v/b*100)}%;background:${s.c}"></i></div></div>`}).join('')}
  <p class="hint">${d.getMonth()+1}월의 ${Math.round(d.getDate()/dim*100)}%가 지났어요. 사용률이 이 비율보다 높으면 빠르게 쓰고 있는 거예요.</p></div>`;
}
function budgetForm(){
  const P=S.profile;
  return`<form data-form="budget"><h3>월 예산 설정</h3><p class="sub">분류별 한 달 예산(원)을 적어 주세요. 비워 두면 예산 없음이에요.</p>
  ${Object.entries(LCAT).map(([k,v])=>`<label for="bd_${k}">${v}</label><input id="bd_${k}" name="b_${k}" type="number" min="0" step="1000" inputmode="numeric" value="${S.budget[k]||''}">`).join('')}
  <div id="bsum" class="box info"></div>
  <p class="hint">참고: 지난 달 기록, 월 실수령 ${man(P.income)}, 프로필 월 지출 ${man(P.expense)}을 함께 보고 정해 보세요. 예산 합계가 수입보다 작아야 저축이 남아요.</p>
  <div class="row sp" style="margin-top:12px"><button type="button" data-act="close">취소</button><button class="pri">저장</button></div></form>`;
}
function updBudget(){const f=dlg().querySelector('form[data-form=budget]');if(!f)return;let s=0;for(const k in LCAT)s+=Math.max(0,nz(f.elements['b_'+k].value));const sv=S.profile.income-s/10000;$('#bsum').innerHTML=`예산 합계 <b>${won(s)}</b> · 월 실수령 기준 예상 저축 <b>${man(sv)}</b>${sv<0?' — 수입보다 예산이 커요':''}`}
function recLink(){
  const L=links();
  return`<div class="card"><h3>시간 · 돈 · 목표 연결 분석</h3><p class="sub">최근 30일 기록 기준의 자동 진단이에요. 기록이 많을수록 정확해지고, 아직 확정된 사실이 아니라 단서예요.</p>${L.map(x=>`<div class="box ${x.lv}">${x.t}${x.btn||''}</div>`).join('')}</div>
  <div class="card"><h3>더 깊이 알고 싶다면</h3><p class="sub">‘멘토’ 탭에서 이 기록 전체를 프롬프트로 만들어 쓰는 AI에게 물어볼 수 있어요.</p><button class="pri sm" style="margin-top:10px" data-act="tab" data-v="ai">멘토 탭으로</button></div>`;
}
function timeForm(){
  return`<form data-form="time"><h3>시간 기록</h3>
  <label for="tm_title">무엇을 했나요?</label><input id="tm_title" name="title" required maxlength="40" placeholder="예) 기획서 작성, 영상 편집, 러닝">
  <label for="tm_cat">분류</label><select id="tm_cat" name="cat">${Object.entries(CATS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
  <div class="grid"><div><label for="tm_min">시간(분)</label><input id="tm_min" name="min" type="number" min="1" max="1440" step="1" required value="60"></div><div><label for="tm_date">날짜</label><input id="tm_date" name="date" type="date" required max="${today()}" value="${today()}"></div></div>
  <label for="tm_start">시작 시각 (선택)</label><input id="tm_start" name="start" type="time"><div class="hint">적으면 몇 시대에 에너지·몰입이 높은지 분석해 줘요.</div>
  <label>끝나고 에너지는?</label><div class="mood" role="radiogroup" aria-label="에너지">${[['-1','🔋 소진'],['0','보통'],['1','⚡ 충전']].map(([v,l])=>`<label><input type="radio" name="energy" value="${v}" ${v==='0'?'checked':''}><span>${l}</span></label>`).join('')}</div>
  <label class="cb"><input type="checkbox" name="flow">시간 가는 줄 모르고 몰입했어요</label>
  <div class="row sp" style="margin-top:12px"><button type="button" data-act="close">취소</button><button class="pri">저장</button></div></form>`;
}
function ledForm(){
  return`<form data-form="ledger"><h3>수입·지출 기록</h3>
  <label for="ld_kind">구분</label><select id="ld_kind" name="kind"><optgroup label="지출">${Object.entries(LCAT).map(([k,v])=>`<option value="out:${k}">${v}</option>`).join('')}</optgroup><optgroup label="수입">${Object.entries(ICAT).map(([k,v])=>`<option value="in:${k}">${v}</option>`).join('')}</optgroup></select>
  <div class="grid"><div><label for="ld_amt">금액(원)</label><input id="ld_amt" name="amt" type="number" min="1" step="1" inputmode="numeric" required></div><div><label for="ld_date">날짜</label><input id="ld_date" name="date" type="date" required max="${today()}" value="${today()}"></div></div>
  <label for="ld_memo">메모(선택)</label><input id="ld_memo" name="memo" maxlength="40">
  <div class="row sp" style="margin-top:12px"><button type="button" data-act="close">취소</button><button class="pri">저장</button></div></form>`;
}

/* ===== 멘토: AI에 붙여넣을 프롬프트 ===== */
const PURPOSES={all:['종합 진단','위 데이터를 종합해서 제 현재 상태를 진단하고, 앞으로 1년과 3년의 방향을 제안해 주세요. 커리어와 재무를 서로 연결해서 설명해 주세요.'],
  career:['커리어 방향','시간·에너지 기록에서 보이는 제 관심사와 에너지를 쏟는 곳을 분석해 주세요. 제 비전에 맞는 커리어 발전 방향 3가지를 제안하고, 각각 장단점, 필요한 역량, 90일 안에 해볼 작은 실험을 알려 주세요.'],
  money:['재무 점검','제 재무 상태와 가계부 패턴을 점검하고 목표 달성 가능성을 평가해 주세요. 줄이거나 늘려볼 항목과 우선순위를 제시하고, 커리어 성장(수입 증가)과 연결되는 투자도 포함해 주세요.'],
  week:['다음 주 계획','최근 실천 기록과 에너지 패턴을 바탕으로 다음 주 계획을 짜 주세요. 할 일은 15분~1시간 단위로 쪼개고, 에너지가 오르는 활동과 소진되는 활동을 고려해 주세요.'],
  custom:['직접 질문','아래 "덧붙인 질문"에 답해 주세요.']};
function buildPrompt(){
  const P=S.profile,o=PR,t=today(),L=[],M=v=>o.money?man(v):'(비공개)';
  const lvl={ok:'현실적',warn:'빠듯함',bad:'비현실적',info:'-'};
  L.push('# 역할\n당신은 커리어 코치이자 재무 설계 멘토입니다. 아래는 제가 자기 기록 앱(Vison)에서 내보낸 실제 데이터입니다. 이 데이터를 근거로 현실적으로 코칭해 주세요.');
  L.push('# 코칭 원칙\n- 한국어로, 구체적이고 실행 가능하게 답해 주세요.\n- 데이터가 부족하거나 모호하면 추측하지 말고 "데이터 부족"이라고 말해 주세요. 추정은 추정이라고 표시해 주세요.\n- 위로나 칭찬보다 근거 있는 진단을 우선해 주세요.\n- 공인 재무 자문이 아닙니다. 특정 금융상품 추천은 피하고 원칙, 선택지, 점검 질문 위주로 답해 주세요.');
  const ef=P.cash/Math.max(P.expense,1);
  L.push(`# 1. 기본 정보 (${fmtD(t)} 기준)\n${o.name?`- 이름: ${P.name}\n`:''}- 나이: ${P.age}세\n- 월 실수령: ${M(P.income)}\n- 월 지출: ${M(P.expense)}\n- 월 저축률: ${P.income>0?Math.round(capacity(P)/P.income*100)+'%':'-'}\n- 현금성 자산: ${M(P.cash)} (비상금 ${ef.toFixed(1)}개월치)\n- 투자·기타 자산: ${M(P.invest)}\n- 부채: ${M(P.debt)}\n- 순자산: ${M(netWorth(P))}\n- 가정한 실질수익률: 연 ${P.ret}%`);
  const vb=S.vb;
  L.push(`# 2. 10년 뒤 비전 (제 표현 그대로)\n${P.vision}`+(vb?`\n- 중요한 가치: ${(vb.values||[]).join(', ')||'-'}\n- 몰입하는 활동: ${vb.loves||'-'}\n- 10년 뒤 역할/모습: ${vb.role||'-'}\n- 이상적인 하루: ${vb.day||'-'}\n- 목표 월 소득(세후): ${vb.income>0?M(vb.income):'-'}\n- 지금 가장 큰 걸림돌: ${vb.block||'-'}`:''));
  if(S.career){const c=S.career;L.push(`# 2-1. 커리어 로드맵\n- 현재 역할: ${c.current||'-'}\n- 목표 역할: ${c.target||'-'}\n- 역량 (자가평가 1~5, 현재→목표):\n`+(c.skills.length?c.skills.map(s=>`  - ${s.name}: ${s.cur}→${s.tgt}, 최근 30일 관련 기록 ${hm(skillMin(s))}${s.exp?`, 90일 실험: ${s.exp}`:''}`).join('\n'):'  (없음)'))}
  const open=S.goals.filter(g=>!g.done);
  L.push(`# 3. 목표 (진행 중 ${open.length}개, 달성 ${S.goals.length-open.length}개)\n`+(open.length?open.map(g=>{const f=feas(g);return`- [${AREAS[g.area].n}] ${g.title} | 기한 ${g.due?fmtD(g.due):'-'} | 진행 ${Math.round(pct(g)*100)}%${g.target!=null&&(o.money||g.area!=='fin')?` | ${g.current}/${g.target}${g.unit||''}`:''}${f?` | 앱 판정: ${lvl[f.lv]}`:''}${g.obstacle?`\n  방해물: ${g.obstacle}`:''}${g.plan?`\n  if-then 계획: ${g.plan}`:''}`}).join('\n'):'(없음)'));
  let tot=0,dn=0,days=0;for(let i=0;i<14;i++){const ts=dayTasks(addDays(t,-i)),k=ts.filter(x=>x.done).length;tot+=ts.length;dn+=k;if(k)days++}
  const logs=Object.entries(S.logs).filter(([d])=>inRange(d,14)).sort().slice(-7);
  L.push(`# 4. 최근 14일 실천\n- 할 일 ${dn}/${tot}개 완료${tot?` (${Math.round(dn/tot*100)}%)`:''}, 실천한 날 ${days}일`+(o.memo&&logs.length?`\n- 회고 메모:\n`+logs.map(([d,l])=>`  - ${d} 기분 ${['','힘듦','보통','좋음'][l.mood]||'-'}${l.note?': '+l.note:''}`).join('\n'):''));
  if(o.purpose==='week'){
    const w=monday(t),a=wkTime(w),b=wkMoney(w),pa=wkTime(addDays(w,-7)),rv=S.reviews[w];
    L.push(`# 4-1. 이번 주(월~일) 기록 요약\n- 시간 기록 ${a.days}일, 총 ${hm(a.tot)}${a.tot?` (지난주 ${hm(pa.tot)}), 평균 에너지 ${eLab(a.e).replace(/^\S+ /,'')}, 몰입 ${hm(a.flow)}\n- 분류별: ${topN(a.byCat,CATS,8)}`:''}\n- 지출·수입: ${b.n?(o.money?`지출 ${won(b.out)}, 수입 ${won(b.inc)}`:'기록 있음(금액 비공개)'):'기록 없음'}`+(o.memo&&rv?`\n- 제 주간 회고: 잘한 것 "${rv.good||'-'}", 막힌 것 "${rv.block||'-'}", 다음 주 한 가지 "${rv.next||'-'}"`:''));
  }
  const ts=timeStats(30);
  L.push(`# 5. 시간·에너지 기록 (최근 30일)\n`+(ts.tot?`- 기록한 날 ${ts.days}일, 총 ${hm(ts.tot)}\n- 분류별 (시간 / 비중 / 평균 에너지):\n`+Object.entries(ts.byCat).sort((a,b)=>b[1]-a[1]).map(([c,m])=>`  - ${CATS[c]}: ${hm(m)} / ${Math.round(m/ts.tot*100)}% / ${ts.eByCat[c]>0.3?'충전':ts.eByCat[c]<-0.3?'소진':'보통'}`).join('\n')+`\n- 상위 활동:\n`+ts.acts.sort((a,b)=>b.min-a.min).slice(0,8).map(a=>`  - ${a.title} (${CATS[a.cat]}): ${hm(a.min)}, ${a.n}회, 에너지 ${a.avgE>0.3?'충전':a.avgE<-0.3?'소진':'보통'}${a.flowShare>=0.5?', 몰입 많음':''}`).join('\n'):'(기록 없음)'));
  if(ts.timed)L.push(`# 5-1. 시간대별 에너지 (시작 시각이 있는 기록 ${ts.timed}건, 시작 시각 기준)\n`+BANDS.filter(b=>ts.bands[b]).map(b=>{const q=ts.bands[b];return`- ${b}(${BANDR[b]}): ${hm(q.min)}, ${q.n}건, 에너지 ${q.avgE>0.3?'충전':q.avgE<-0.3?'소진':'보통'}, 몰입 ${Math.round(q.flowShare*100)}%`}).join('\n'));
  const ls=ledStats(30);
  L.push(`# 6. 가계부 (최근 30일)\n`+(ls.days?`- 기록한 날 ${ls.days}일${o.money?`, 수입 ${won(ls.inc)}, 지출 ${won(ls.out)}`:''}\n- 지출 분류 비중:\n`+Object.entries(ls.byCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`  - ${LCAT[c]}: ${Math.round(v/ls.out*100)}%${o.money?` (${won(v)})`:''}`).join('\n'):'(기록 없음)'));
  const mb=monthByCat(),bk=Object.keys(S.budget);
  if(bk.length)L.push(`# 6-1. 이번 달 예산 대비 사용률\n`+bk.map(c=>`- ${LCAT[c]}: ${Math.round((mb[c]||0)/S.budget[c]*100)}%${o.money?` (${won(mb[c]||0)} / 예산 ${won(S.budget[c])})`:''}`).join('\n'));
  const lk=links().filter(x=>o.money||!x.m);
  L.push(`# 7. 앱의 자동 진단 (규칙 기반이라 틀릴 수 있어요)\n`+(lk.length?lk.map(x=>'- '+dec(x.t.replace(/<[^>]+>/g,''))).join('\n'):'(없음)'));
  if(S.notes.length)L.push(`# 8. 이전 멘토링 메모 (가장 최근)\n${S.notes[S.notes.length-1].text.slice(0,800)}`);
  L.push(`# 질문\n${PURPOSES[o.purpose][1]}${o.extra.trim()?`\n\n덧붙인 질문/상황: ${o.extra.trim()}`:''}`);
  L.push('# 답변 형식\n1. 한눈에 보는 진단 (5줄 이내)\n2. 근거 (데이터의 어느 부분을 봤는지 인용)\n3. 제안 (우선순위 순)\n4. 다음 30일 액션 5개 (각각 소요 시간 포함)\n5. 가정과 한계, 데이터가 더 필요한 부분\n6. 제가 답하면 더 정확해질 질문 3개');
  return L.join('\n\n');
}
function updPR(el){const k=el.dataset.pr;PR[k]=el.type==='checkbox'?el.checked:el.value;const ta=$('#prompt');if(ta){ta.value=buildPrompt();$('#plen').textContent=ta.value.length.toLocaleString()}}
VIEWS.ai=function(){
  const txt=buildPrompt();
  const cb=(k,l)=>`<label class="cb"><input type="checkbox" data-pr="${k}" ${PR[k]?'checked':''}>${l}</label>`;
  return`<h1>AI 멘토에게 물어보기</h1><p class="sub">내 데이터를 한 번에 정리해 드려요. 복사해서 ChatGPT, Claude, Gemini 등 쓰는 AI에 그대로 붙여넣으세요.</p>
  <div class="card" style="margin-top:12px"><h3>무엇을 물어볼까요?</h3><div class="mood wrap" role="radiogroup" aria-label="질문 종류" style="margin-top:8px">${Object.entries(PURPOSES).map(([k,[n]])=>`<label><input type="radio" name="purpose" data-pr="purpose" value="${k}" ${PR.purpose===k?'checked':''}><span>${n}</span></label>`).join('')}</div>
  <label for="pr_extra">덧붙일 질문·상황 (선택)</label><textarea id="pr_extra" data-pr="extra" maxlength="600" placeholder="예) 이직을 고민 중이에요 / 부업을 시작해도 될까요?">${esc(PR.extra)}</textarea>
  <h3 style="margin-top:14px">포함할 정보</h3>${cb('money','금액 정보 (끄면 비율·개월 수만 포함)')}${cb('memo','회고 메모')}${cb('name','이름')}</div>
  <div class="card"><div class="row sp"><h3>복사할 프롬프트</h3><span class="sub"><span id="plen">${txt.length.toLocaleString()}</span>자</span></div>
  <textarea id="prompt" readonly aria-label="생성된 프롬프트" style="min-height:260px;font-size:13px;margin-top:8px">${esc(txt)}</textarea>
  <button class="pri" style="width:100%;margin-top:10px" data-act="copyPrompt">전체 복사</button>
  <p class="hint">복사한 내용에는 재무·개인 정보가 들어 있을 수 있어요. 붙여넣기 전에 훑어보고, 사용하는 AI 서비스의 데이터 정책을 확인하세요.</p></div>
  <h2>AI 답변 저장</h2><form class="card" data-form="note"><label for="nt_text">AI 답변 중 남기고 싶은 내용을 붙여넣으세요 (다음 프롬프트에 최근 메모가 포함돼요)</label><textarea id="nt_text" name="text" required maxlength="5000"></textarea><button class="pri sm" style="margin-top:10px">저장</button></form>
  ${S.notes.slice().reverse().map(n=>`<details class="card"><summary>${fmtD(n.date)} · ${esc(n.purpose)}</summary><p style="white-space:pre-wrap;margin:8px 0">${esc(n.text)}</p><button class="sm danger" data-act="delNote" data-id="${n.id}">삭제</button></details>`).join('')}`;
};
function wkTime(w){const l=S.timelog.filter(x=>x.date>=w&&x.date<=addDays(w,6)),tot=l.reduce((a,x)=>a+x.min,0),byCat={};l.forEach(x=>byCat[x.cat]=(byCat[x.cat]||0)+x.min);return{tot,byCat,flow:l.filter(x=>x.flow).reduce((a,x)=>a+x.min,0),e:tot?l.reduce((a,x)=>a+x.energy*x.min,0)/tot:0,days:new Set(l.map(x=>x.date)).size,l}}
function wkMoney(w){const l=S.ledger.filter(x=>x.date>=w&&x.date<=addDays(w,6)),o=l.filter(x=>x.type==='out'),byCat={};o.forEach(x=>byCat[x.cat]=(byCat[x.cat]||0)+x.amt);return{out:sum(o),inc:sum(l.filter(x=>x.type==='in')),byCat,n:l.length}}
const eLab=e=>e>0.3?'⚡ 충전':e<-0.3?'🔋 소진':'보통';
const dlt=(a,b,f)=>{if(!b)return'';const d=a-b;return d===0?' (지난주와 같음)':` (지난주 대비 ${d>0?'+':'−'}${f(Math.abs(d))})`};
const topN=(by,L,n=3)=>Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>L[k]+' '+(L===CATS?hm(v):won(v))).join(', ');
function weekRecCard(w){
  const t=wkTime(w),pt=wkTime(addDays(w,-7)),m=wkMoney(w),pm=wkMoney(addDays(w,-7));
  let tip='';
  const map={career:['work','side'],grow:['learn'],health:['health'],rel:['rel']};
  const mis=t.tot>=300&&Object.entries(map).map(([a,cs])=>({a,g:S.goals.find(g=>!g.done&&g.area===a),p:cs.reduce((s,c)=>s+(t.byCat[c]||0),0)/t.tot})).find(x=>x.g&&x.p<0.05);
  if(!t.tot&&!m.n)tip='이번 주 기록이 없어요. 하루 끝에 시간 기록 3건만 적어 보세요.';
  else if(mis)tip=`'${esc(mis.g.title)}' 같은 ${AREAS[mis.a].n} 목표가 있는데 이번 주 기록 시간의 ${Math.round(mis.p*100)}%만 썼어요. 다음 주엔 이 목표에 쓸 시간을 먼저 정해 두세요.`;
  else if(t.tot&&t.e<-0.3)tip='이번 주는 에너지가 소진된 시간이 많았어요. 충전되는 활동을 늘리거나, 소진되는 활동 하나의 양·방식을 줄여 보세요.';
  else if(t.tot)tip=`몰입한 시간이 ${hm(t.flow)}이에요. 잘 된 주의 패턴을 다음 주에도 반복할 수 있게 일정에 고정해 보세요.`;
  else tip='시간 기록을 함께 적으면 돈과 시간의 연결을 볼 수 있어요.';
  const tb=Object.values(S.budget).reduce((a,b)=>a+(b>0?b:0),0),mo=monthByCat(),mspent=Object.values(mo).reduce((a,b)=>a+b,0);
  return`<div class="card"><h3>이번 주 시간 · 돈 요약</h3>
  <p style="margin-top:8px"><b>시간</b> ${t.tot?`기록 ${t.days}일 · 총 ${hm(t.tot)}${dlt(t.tot,pt.tot,hm)}<br><span class="sub">${topN(t.byCat,CATS)}<br>평균 에너지 ${eLab(t.e)} · 몰입 ${hm(t.flow)}</span>`:'<span class="sub">기록 없음</span>'}</p>
  <p style="margin-top:8px"><b>지출</b> ${m.n?`${won(m.out)}${dlt(m.out,pm.out,won)}<br><span class="sub">${m.out?topN(m.byCat,LCAT)+' · ':''}수입 ${won(m.inc)}${tb?` · 이번 달 예산 ${Math.round(mspent/tb*100)}% 사용`:''}</span>`:'<span class="sub">기록 없음</span>'}</p>
  <div class="box info"><b>다음 주 한 가지</b> · ${tip}</div></div>`;
}
/* ===== 비전 빌더 ===== */
const VALUES=['자유','안정','성장','관계','건강','기여','창의','성취'];
function vbForm(){
  const v=S.vb||{},P=S.profile,sugg=timeStats(30).interest.slice(0,4).map(a=>a.title);
  return`<form data-form="vb"><h3>비전 빌더</h3><p class="sub">질문 6개에 답하면 비전이 숫자와 목표로 이어져요. 답은 나중에 바꿀 수 있어요.</p>
  <label>1. 10년 뒤에도 지키고 싶은 가치 (최대 3개)</label><div class="mood wrap" role="group" aria-label="가치">${VALUES.map(x=>`<label style="flex:1 1 22%"><input type="checkbox" name="values" value="${x}" ${(v.values||[]).includes(x)?'checked':''}><span>${x}</span></label>`).join('')}</div>
  <label for="vb_loves">2. 시간 가는 줄 모르고 하는 활동</label><input id="vb_loves" name="loves" maxlength="100" value="${esc(v.loves||sugg.join(', '))}">${sugg.length?`<div class="hint">기록에서 충전·몰입한 활동: ${sugg.map(esc).join(', ')}</div>`:''}
  <label for="vb_day">3. 10년 뒤 이상적인 하루는 어떤 모습인가요?</label><textarea id="vb_day" name="day" maxlength="300">${esc(v.day)}</textarea>
  <label for="vb_role">4. 10년 뒤 내 역할·직업·모습</label><input id="vb_role" name="role" maxlength="60" value="${esc(v.role)}" placeholder="예) 독립한 프리랜서 디자이너">
  <label for="vb_inc">5. 10년 뒤 목표 월 소득 (만원, 세후, 선택)</label><input id="vb_inc" name="income" type="number" min="0" step="any" inputmode="decimal" value="${v.income??''}"><div class="hint">지금 월 실수령은 ${man(P.income)}이에요.</div>
  <label for="vb_block">6. 지금 가장 큰 걸림돌</label><input id="vb_block" name="block" maxlength="100" value="${esc(v.block)}">
  <label for="vb_vision">나의 비전 문장</label><textarea id="vb_vision" name="vision" required maxlength="300">${esc(P.vision)}</textarea>
  <button type="button" class="sm" style="margin-top:6px" data-act="vbDraft">답변으로 초안 만들기</button><div class="hint">초안은 덮어쓰기예요. 만든 뒤 자유롭게 고치세요.</div>
  <div class="row sp" style="margin-top:14px"><button type="button" data-act="close">취소</button><button class="pri">저장</button></div></form>`;
}
function vbCard(){
  const v=S.vb,P=S.profile;
  if(!v)return`<div class="card"><h3>비전을 구체화해 보세요</h3><p class="sub">가치, 좋아하는 활동, 목표 소득을 정리하면 비전이 숫자와 목표로 이어져요. (약 5분)</p><button class="pri sm" style="margin-top:10px" data-act="vbDlg">비전 빌더 시작</button></div>`;
  let inc='';
  if(v.income>0&&P.income>0){
    const cagr=Math.pow(v.income/P.income,1/10)-1,y1=Math.round(P.income*(1+Math.max(cagr,0)));
    const lv=cagr<=0.05?'ok':cagr<=0.1?'warn':'bad';
    inc=cagr<=0?`<div class="box ok">현재 월 실수령(${man(P.income)})이 이미 목표(${man(v.income)}) 이상이에요. 금액보다 시간당 수입이나 안정성 같은 질을 목표로 삼아 보세요.</div>`
      :`<div class="box ${lv}"><b>소득 격차</b> · 월 ${man(P.income)} → ${man(v.income)}: 10년간 연평균 약 <b>${(cagr*100).toFixed(1)}%</b> 성장이 필요해요. ${cagr<=0.05?'본업 성장과 연봉 협상 정도로 닿을 수 있는 범위예요.':cagr<=0.1?'승진·이직·부수입 같은 의식적인 성장 계획이 필요해요.':'지금 방식의 연장이 아니라 역할이나 수입원의 변화가 필요한 수준이에요.'} <span style="opacity:.8">(5%·10% 구간은 앱의 대략적 기준이고, 세후 금액·물가 미반영)</span></div><button class="sm" style="margin-top:10px" data-act="vbGoal" data-v="${y1}">1년 뒤 월 ${man(y1)} 목표 만들기</button>`;
  }
  return`<div class="card"><div class="row sp"><h3>비전 구조</h3><button class="sm" data-act="vbDlg">수정</button></div>
  ${(v.values||[]).length?`<p style="margin-top:8px">${v.values.map(x=>`<span class="chip" style="background:var(--priBg);color:#134A9E">${esc(x)}</span>`).join(' ')}</p>`:''}
  ${v.role?`<p style="margin-top:8px"><span class="sub">10년 뒤 모습</span><br>${esc(v.role)}</p>`:''}${v.loves?`<p style="margin-top:8px"><span class="sub">몰입하는 활동</span><br>${esc(v.loves)}</p>`:''}${v.day?`<p style="margin-top:8px"><span class="sub">이상적인 하루</span><br>${esc(v.day)}</p>`:''}${v.block?`<p style="margin-top:8px"><span class="sub">걸림돌</span><br>${esc(v.block)}</p>`:''}${inc}</div>`;
}
/* ===== 기기 간 동기화 (서버 없이 코드·파일로 병합) =====
   기록마다 수정 시각(_t)을 자동으로 붙이고, 삭제는 tomb에 남긴다. 병합은 항목별로 최신 수정이 이긴다. */
const COLL=['goals','tasks','timelog','ledger','notes'],KEYED=['logs','reviews'],DOCS=['profile','vb','career','budget'];
const DOCN={profile:'프로필',vb:'비전',career:'커리어 로드맵',budget:'월 예산'};
const hash=v=>{const s=JSON.stringify(v,(k,x)=>k==='_t'?undefined:x)||'';let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return h+':'+s.length};
const isEmpty=v=>v==null||(typeof v==='object'&&!Array.isArray(v)&&!Object.keys(v).length);
function stamp(){
  const M=S.meta,T=S.tomb,now=Date.now(),seen=new Set();
  const rec=(k,r)=>{seen.add(k);const h=hash(r);if(M.h[k]!==h){r._t=now;M.h[k]=h}};
  for(const c of COLL)for(const r of S[c])rec(c+':'+r.id,r);
  for(const c of KEYED)for(const d in S[c])rec(c+':'+d,S[c][d]);
  for(const d of DOCS){const k='doc:'+d,h=hash(S[d]);seen.add(k);if(M.h[k]===undefined){M.h[k]=h;M.dt[d]=isEmpty(S[d])?0:now}else if(M.h[k]!==h){M.h[k]=h;M.dt[d]=now}}
  for(const k of Object.keys(M.h))if(!seen.has(k)){delete M.h[k];T[k]=now}
  for(const k in T)if(now-T[k]>15552e6)delete T[k];
}
function syncExport(){const o={v:1,sync:true,exportedAt:Date.now()};for(const k of [...COLL,...KEYED,...DOCS,'meta','tomb'])o[k]=S[k];return JSON.parse(JSON.stringify(o))}
const b64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const pipe=async(u,s)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
const gz=u=>pipe(u,new CompressionStream('gzip')),gunz=u=>pipe(u,new DecompressionStream('gzip'));
const hasCrypto=()=>typeof crypto!=='undefined'&&!!crypto.subtle;
async function deriveKey(pass,salt){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:200000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function packData(obj,pass){
  let u=new TextEncoder().encode(JSON.stringify(obj));const g=typeof CompressionStream!=='undefined';if(g)u=await gz(u);
  let e='p';
  if(pass){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await deriveKey(pass,salt),u)),o=new Uint8Array(28+ct.length);o.set(salt);o.set(iv,16);o.set(ct,28);u=o;e='e'}
  return`VISON1.${g?'g':'r'}${e}.${b64(u)}`;
}
async function unpackData(text,pass){
  text=String(text).trim();
  if(text[0]==='{'){try{return JSON.parse(text)}catch(e){throw new Error('FORMAT')}}
  const m=text.match(/^VISON1\.([gr])([pe])\.([A-Za-z0-9+/=\s]+)$/);if(!m)throw new Error('FORMAT');
  let u;try{u=unb64(m[3].replace(/\s+/g,''))}catch(e){throw new Error('FORMAT')}
  if(m[2]==='e'){if(!pass)throw new Error('NEEDPASS');if(!hasCrypto())throw new Error('NOCRYPTO');try{u=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(16,28)},await deriveKey(pass,u.slice(0,16)),u.slice(28)))}catch(e){throw new Error('BADPASS')}}
  try{if(m[1]==='g')u=await gunz(u);return JSON.parse(new TextDecoder().decode(u))}catch(e){throw new Error('FORMAT')}
}
function cleanRemote(o){
  if(!o||typeof o!=='object'||o.v!==1)throw new Error('FORMAT');
  const r={v:1,meta:{h:{},dt:{}},tomb:{}};
  if(o.meta&&o.meta.dt&&typeof o.meta.dt==='object')for(const k in o.meta.dt)if(typeof o.meta.dt[k]==='number')r.meta.dt[k]=o.meta.dt[k];
  if(o.tomb&&typeof o.tomb==='object')for(const k in o.tomb)if(typeof o.tomb[k]==='number')r.tomb[k]=o.tomb[k];
  for(const c of COLL)r[c]=(Array.isArray(o[c])?o[c]:[]).filter(x=>x&&typeof x==='object'&&typeof x.id==='string'&&x.id);
  for(const c of KEYED){r[c]={};if(o[c]&&typeof o[c]==='object')for(const k in o[c])if(o[c][k]&&typeof o[c][k]==='object')r[c][k]=o[c][k]}
  for(const d of DOCS)r[d]=o[d]===undefined?null:o[d];
  if(!r.budget||typeof r.budget!=='object')r.budget={};
  return r;
}
function mergeData(L,Rm){
  const out=JSON.parse(JSON.stringify(L)),sum={add:0,upd:0,del:0,docs:[]},tomb=Object.assign({},L.tomb);
  for(const k in Rm.tomb)tomb[k]=Math.max(tomb[k]||0,Rm.tomb[k]);
  for(const c of COLL){
    const map=new Map(out[c].map(r=>[r.id,r]));
    for(const r of Rm[c]){const l=map.get(r.id),k=c+':'+r.id,rt=+r._t||0;
      if(!l){if(tomb[k]&&tomb[k]>=rt)continue;map.set(r.id,JSON.parse(JSON.stringify(r)));sum.add++}
      else if(rt>(+l._t||0)&&hash(l)!==hash(r)){map.set(r.id,JSON.parse(JSON.stringify(r)));sum.upd++}}
    for(const [id,l] of [...map]){const k=c+':'+id;if(tomb[k]&&tomb[k]>(+l._t||0)){map.delete(id);sum.del++}}
    out[c]=[...map.values()];
  }
  for(const c of KEYED)for(const k in Rm[c]){const r=Rm[c][k],l=out[c][k],rt=+r._t||0;
    if(!l){out[c][k]=JSON.parse(JSON.stringify(r));sum.add++}else if(rt>(+l._t||0)&&hash(l)!==hash(r)){out[c][k]=JSON.parse(JSON.stringify(r));sum.upd++}}
  for(const d of DOCS){const lt=+L.meta.dt[d]||0,rt=+Rm.meta.dt[d]||0,lv=L[d],rv=Rm[d];
    if(hash(lv)===hash(rv))continue;
    if(rt>lt||(isEmpty(lv)&&!isEmpty(rv))){out[d]=JSON.parse(JSON.stringify(rv));out.meta.dt[d]=rt||lt;sum.docs.push(DOCN[d])}}
  out.tomb=tomb;
  const h={};for(const c of COLL)for(const r of out[c])h[c+':'+r.id]=hash(r);for(const c of KEYED)for(const k in out[c])h[c+':'+k]=hash(out[c][k]);for(const d of DOCS)h['doc:'+d]=hash(out[d]);out.meta.h=h;
  return{out,sum};
}
let PENDING=null;
const SYERR={NEEDPASS:'이 코드는 암호로 잠겨 있어요. 암호를 입력해 주세요.',BADPASS:'암호가 맞지 않거나 코드가 손상됐어요.',NOCRYPTO:'이 브라우저에서는 암호화 기능을 쓸 수 없어요.'};
async function syncMerge(text){
  const pass=($('#sy_pass')||{}).value||'';let rem;
  try{rem=cleanRemote(await unpackData(text,pass))}catch(e){alert(SYERR[e.message]||'올바른 Vison 동기화 코드·파일이 아니에요.');return}
  const m=mergeData(S,rem),s=m.sum;
  if(!(s.add||s.upd||s.del||s.docs.length)){toast('이미 같은 상태예요. 바꿀 내용이 없어요');return}
  PENDING=m.out;
  openDlg(`<h3>병합 미리보기</h3><p class="sub">아래 내용이 이 기기에 반영돼요. 이 기기의 더 최신 내용은 그대로 유지돼요.</p>
  <div class="card" style="background:var(--bg);box-shadow:none;margin-top:10px"><p>＋ 새로 추가 <b>${s.add}</b>개</p><p>↻ 더 최신이라 바뀜 <b>${s.upd}</b>개</p><p>－ 삭제 반영 <b>${s.del}</b>개</p>${s.docs.length?`<p>⚙ 바뀌는 설정: ${s.docs.join(', ')}</p>`:''}</div>
  <p class="hint">적용 직후 6초 동안 “되돌리기”를 쓸 수 있어요.</p>
  <div class="row sp" style="margin-top:14px"><button type="button" data-act="close">취소</button><button class="pri" data-act="applyMerge">이대로 병합</button></div>`);
}
function syncForm(){
  const last=S.flags.lastSync?new Date(S.flags.lastSync).toLocaleString('ko-KR'):'없음';
  return`<h3>기기 간 동기화</h3>
  <p class="sub">서버 없이 두 기기의 기록을 합쳐요. 한 기기에서 코드(또는 파일)를 만들고, 다른 기기에서 붙여넣어 병합하세요. 양쪽을 똑같이 맞추려면 반대 방향으로도 한 번 더 하세요.</p>
  <label for="sy_pass">암호 (선택)</label><input id="sy_pass" type="password" autocomplete="off" maxlength="60" ${hasCrypto()?'':'disabled'}>
  <div class="hint">${hasCrypto()?'만들 때와 병합할 때 같은 암호를 입력해요. 암호는 저장되지 않고, 잊으면 코드를 열 수 없어요. 재무 정보가 들어 있으니 메신저로 보낼 땐 암호를 권해요.':'이 브라우저에서는 암호화를 쓸 수 없어요(보안 연결이 아닌 환경). 코드에는 재무 정보가 그대로 들어 있으니 전달 경로에 주의하세요.'}</div>
  <h3 style="margin-top:16px">1. 이 기기의 데이터 내보내기</h3>
  <div class="row" style="margin-top:6px;flex-wrap:wrap"><button class="sm pri" data-act="syncMake">코드 만들어 복사</button><button class="sm" data-act="syncFile">파일로 저장</button></div>
  <textarea id="sy_out" readonly aria-label="만들어진 동기화 코드" style="min-height:64px;font-size:12px;margin-top:8px;display:none"></textarea>
  <h3 style="margin-top:16px">2. 다른 기기의 데이터 가져와 병합</h3>
  <label for="sy_code">코드 붙여넣기</label><textarea id="sy_code" style="min-height:64px;font-size:12px" placeholder="VISON1.…"></textarea>
  <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="sm pri" data-act="syncGo">코드로 병합</button><button class="sm" data-act="syncPick">파일로 병합</button></div><input type="file" id="sy_file" accept=".txt,.json,text/plain,application/json" hidden>
  <p class="hint" style="margin-top:12px">마지막 동기화: ${last}. 같은 항목을 양쪽에서 고쳤다면 나중에 수정한 쪽이 남아요. 삭제도 반영돼요. 이전 백업(.json) 파일도 병합할 수 있어요.</p>
  <div class="row sp" style="margin-top:10px"><span></span><button type="button" data-act="close">닫기</button></div>`;
}
/* ===== 시작 가이드 · 백업 안내 ===== */
function guideCard(){
  const f=S.flags;if(f.guideHidden)return'';
  const st=[['비전 구체화하기',!!S.vb,'vbDlg'],['첫 목표 세우기',S.goals.length>0,'newGoal'],['할 일 하나 완료하기',S.tasks.some(x=>x.done),'taskDlg'],['시간 기록 남기기',S.timelog.length>0,'timeDlg'],['멘토 탭 열어보기',!!f.aiSeen,'goAi']];
  const n=st.filter(x=>x[1]).length;if(n===st.length)return'';
  const next=st.findIndex(x=>!x[1]);
  return`<div class="card"><div class="row sp"><h3>시작 가이드 ${n}/${st.length}</h3><button class="ghost sm" data-act="hideGuide">숨기기</button></div><div class="bar" style="margin:8px 0"><i style="width:${n/st.length*100}%"></i></div>
  ${st.map((x,i)=>`<div class="row sp" style="padding:4px 0"><span style="${x[1]?'color:var(--sub);text-decoration:line-through':''}">${x[1]?'✔':'○'} ${x[0]}</span>${i===next?`<button class="pri sm" data-act="${x[2]}" data-kind="day">지금 하기</button>`:''}</div>`).join('')}</div>`;
}
function backupCard(){
  const f=S.flags,t=today(),n=S.tasks.length+S.timelog.length+S.ledger.length+S.goals.length;
  if(n<10||(f.backupSnooze&&t<f.backupSnooze)||(f.lastBackup&&daysBetween(f.lastBackup,t)<7))return'';
  return`<div class="card" style="border-left:4px solid var(--warn)"><h3>데이터 백업을 권해요</h3><p class="sub">기록이 ${n}건 쌓였어요. 데이터는 이 브라우저에만 있어서, 브라우저 데이터를 지우면 사라져요.${f.lastBackup?` 마지막 백업: ${fmtD(f.lastBackup)}`:' 아직 백업한 적이 없어요.'}</p><div class="row" style="margin-top:10px"><button class="pri sm" data-act="export">지금 내보내기</button><button class="sm ghost" data-act="snoozeBackup">3일 뒤에</button></div></div>`;
}
/* ===== 성과 돌아보기 (월간·분기) ===== */
let RV='week',RP='month';
function periodRange(k){const t=today(),d=pd(t);if(k==='month')return[t.slice(0,8)+'01',t];if(k==='prev'){return[ds(new Date(d.getFullYear(),d.getMonth()-1,1)),ds(new Date(d.getFullYear(),d.getMonth(),0))]}return[addDays(t,-89),t]}
function periodStats(from,to){
  const days=S.tasks.filter(x=>x.kind==='day'&&x.date>=from&&x.date<=to),wks=S.tasks.filter(x=>x.kind==='week'&&x.week>=monday(from)&&x.week<=to),tasks=days.concat(wks);
  const tl=S.timelog.filter(x=>x.date>=from&&x.date<=to),tt=tl.reduce((a,x)=>a+x.min,0),act={};
  tl.forEach(x=>{if(x.flow||x.energy>0){const k=x.title.trim();act[k]=(act[k]||0)+x.min}});
  const lg=S.ledger.filter(x=>x.date>=from&&x.date<=to);
  return{tot:tasks.length,done:tasks.filter(x=>x.done).length,active:new Set(days.filter(x=>x.done).map(x=>x.date)).size,
    goals:S.goals.filter(g=>g.done&&g.doneAt&&g.doneAt>=from&&g.doneAt<=to),tt,flow:tl.filter(x=>x.flow).reduce((a,x)=>a+x.min,0),e:tt?tl.reduce((a,x)=>a+x.energy*x.min,0)/tt:0,
    top:Object.entries(act).sort((a,b)=>b[1]-a[1]).slice(0,3),out:sum(lg.filter(x=>x.type==='out')),inc:sum(lg.filter(x=>x.type==='in')),nLed:lg.length,
    moods:Object.entries(S.logs).filter(([d])=>d>=from&&d<=to).map(([,l])=>+l.mood).filter(Boolean),
    revs:Object.entries(S.reviews).filter(([k,r])=>k>=monday(from)&&k<=to&&r.good).map(([k,r])=>r.good),span:daysBetween(from,to)+1};
}
function reviewPeriod(){
  const labels={month:'이번 달',prev:'지난 달',q:'최근 90일'},[from,to]=periodRange(RP),s=periodStats(from,to),p=periodStats(addDays(from,-s.span),addDays(from,-1));
  const mood=s.moods.length?s.moods.reduce((a,b)=>a+b,0)/s.moods.length:null,rate=s.tot?s.done/s.tot:null;
  let line;
  if(!s.tot&&!s.tt&&!s.nLed)line='이 기간에는 기록이 거의 없어요. 하루 끝에 할 일 체크와 시간 기록 3건만 남겨도 돌아볼 거리가 생겨요.';
  else{line=`${s.active}일 실천했고 할 일 ${s.done}개를 끝냈어요`+(s.top.length?`, 가장 몰입·충전한 활동은 '${esc(s.top[0][0])}'이에요`:'')+(s.goals.length?`, 목표 ${s.goals.length}개를 달성했어요`:'')+'. ';
    line+=s.tt&&s.e<-0.3?'에너지 소진이 많았으니 다음 기간엔 충전되는 활동 시간을 먼저 확보해 보세요.':rate!=null&&rate<0.5?'달성률이 낮았으니 할 일 양을 줄이고 작게 시작해 보세요.':'지금 리듬을 이어 가면서 가장 중요한 목표 하나에 시간을 더 실어 보세요.'}
  const dl=(a,b)=>b?` (직전 ${s.span}일 ${b}개${a>b?`, +${a-b}`:a<b?`, −${b-a}`:', 같음'})`:'';
  return`<div class="seg" role="tablist" aria-label="기간">${Object.entries(labels).map(([k,n])=>`<button role="tab" aria-selected="${RP===k}" class="${RP===k?'on':''}" data-act="rp" data-v="${k}">${n}</button>`).join('')}</div>
  <p class="sub">${fmtD(from)} ~ ${fmtD(to)}</p>
  <div class="card" style="margin-top:8px"><div class="box info" style="margin-top:0"><b>한 줄 정리</b> · ${line}</div></div>
  <div class="card"><h3>실천</h3><p style="margin-top:6px">완료 <b>${s.done}/${s.tot}</b>개${rate!=null?` (${Math.round(rate*100)}%)`:''}${dl(s.done,p.done)} · 실천한 날 <b>${s.active}</b>일</p>
  ${s.goals.length?`<p style="margin-top:6px">🎉 달성한 목표: ${s.goals.map(g=>esc(g.title)).join(', ')}</p>`:''}</div>
  <div class="card"><h3>시간·에너지</h3>${s.tt?`<p style="margin-top:6px">총 ${hm(s.tt)} · 몰입 ${hm(s.flow)} · 평균 에너지 ${eLab(s.e)}</p>${s.top.length?`<p class="sub" style="margin-top:4px">몰입·충전 상위: ${s.top.map(([k,m])=>`${esc(k)} ${hm(m)}`).join(', ')}</p>`:''}`:'<p class="sub" style="margin-top:6px">기록 없음</p>'}</div>
  <div class="card"><h3>돈</h3>${s.nLed?`<p style="margin-top:6px">수입 ${won(s.inc)} · 지출 ${won(s.out)} · 차액 <b>${s.inc-s.out<0?'−':''}${won(Math.abs(s.inc-s.out))}</b></p><p class="hint">가계부에 기록한 내역만 반영돼요.</p>`:'<p class="sub" style="margin-top:6px">기록 없음</p>'}</div>
  <div class="card"><h3>마음</h3>${mood!=null?`<p style="margin-top:6px">회고 ${s.moods.length}일 · 평균 기분 ${mood>=2.5?'🙂 좋음':mood>=1.7?'😐 보통':'😞 힘듦'} · 힘든 날 ${s.moods.filter(v=>v===1).length}일</p>`:'<p class="sub" style="margin-top:6px">회고 기록 없음</p>'}</div>
  ${s.revs.length?`<div class="card"><h3>주간 회고에서 ‘잘한 것’</h3>${s.revs.slice(-5).map(x=>`<p style="margin-top:4px">· ${esc(x)}</p>`).join('')}</div>`:''}`;
}
VIEWS.review=function(){
  return`<div class="seg" role="tablist" aria-label="리뷰 종류"><button role="tab" aria-selected="${RV==='week'}" class="${RV==='week'?'on':''}" data-act="rv" data-v="week">주간</button><button role="tab" aria-selected="${RV==='period'}" class="${RV==='period'?'on':''}" data-act="rv" data-v="period">성과 돌아보기</button></div>`+(RV==='week'?VIEWS.reviewWeek():`<h1>성과 돌아보기</h1>`+reviewPeriod());
};
/* ===== 커리어 로드맵 ===== */
const LVL=['','입문','초급','실무','숙련','전문가'];
const skillMin=s=>S.timelog.filter(x=>inRange(x.date,30)&&s.name&&x.title.toLowerCase().includes(s.name.toLowerCase())).reduce((a,x)=>a+x.min,0);
function careerForm(){
  const c=S.career||{skills:[]},sk=c.skills.slice();while(sk.length<5)sk.push({});
  const sel=(n,v)=>`<select name="${n}" aria-label="${n.startsWith('c')?'현재':'목표'} 수준">${[1,2,3,4,5].map(i=>`<option value="${i}" ${i===v?'selected':''}>${i} ${LVL[i]}</option>`).join('')}</select>`;
  return`<form data-form="career"><h3>커리어 로드맵</h3><p class="sub">현재와 목표 사이의 역량 격차를 찾고, 90일 안에 해볼 작은 실험을 정해요.</p>
  <label for="cr_cur">현재 역할</label><input id="cr_cur" name="current" maxlength="60" value="${esc(c.current)}" placeholder="예) 기업 소속 UI 디자이너">
  <label for="cr_tgt">목표 역할 (10년 뒤 모습)</label><input id="cr_tgt" name="target" maxlength="60" value="${esc(c.target||(S.vb&&S.vb.role)||'')}">
  <h3 style="margin-top:14px">키울 역량 (최대 5개)</h3><p class="hint">수준: 1 입문 · 2 초급 · 3 실무 · 4 숙련 · 5 전문가. 스스로 매긴 값이라 정확하지 않아도 괜찮아요. 시간 기록 제목에 역량 이름이 들어가면 관련 시간이 집계돼요.</p>
  ${sk.map((s,i)=>`<div class="card" style="background:var(--bg);box-shadow:none;padding:12px;margin:8px 0 0"><label for="sk_n${i}" style="margin-top:0">역량 ${i+1}</label><input id="sk_n${i}" name="n${i}" maxlength="30" value="${esc(s.name)}" placeholder="${i?'':'예) 영업·제안'}">
  <div class="grid"><div><label>현재</label>${sel('c'+i,s.cur||2)}</div><div><label>목표</label>${sel('t'+i,s.tgt||4)}</div></div>
  <label for="sk_e${i}">90일 실험 (선택)</label><input id="sk_e${i}" name="e${i}" maxlength="80" value="${esc(s.exp)}" placeholder="예) 매주 제안서 1건 작성하고 피드백 받기"></div>`).join('')}
  <div class="row sp" style="margin-top:14px"><button type="button" data-act="close">취소</button><button class="pri">저장</button></div></form>`;
}
function careerCard(){
  const c=S.career;
  if(!c)return`<div class="card"><h3>커리어 로드맵</h3><p class="sub">현재 역할과 목표 역할, 키울 역량과 90일 실험을 정리해요. 비전을 일로 연결하는 단계예요. (약 5분)</p><button class="pri sm" style="margin-top:10px" data-act="careerDlg">로드맵 만들기</button></div>`;
  const rows=c.skills.slice().sort((a,b)=>(b.tgt-b.cur)-(a.tgt-a.cur)).map((s,i)=>{
    const gap=s.tgt-s.cur,mins=skillMin(s),has=s.exp&&S.goals.some(g=>g.title.includes(s.exp.slice(0,20)));
    return`<div style="margin-top:14px"><div class="row sp"><b>${esc(s.name)}</b><span class="sub">${LVL[s.cur]} → ${LVL[s.tgt]}${gap>0?` · 격차 ${gap}`:' · 목표 도달'}${i===0&&gap>0?' · <b>가장 큰 격차</b>':''}</span></div>
    <div style="position:relative;margin:6px 0"><div class="bar"><i style="width:${s.cur/5*100}%"></i></div><span style="position:absolute;left:calc(${s.tgt/5*100}% - 1px);top:-3px;width:2px;height:14px;background:var(--ink)" aria-hidden="true"></span></div>
    <p class="sub">최근 30일 관련 기록 ${mins?hm(mins):'없음'}${gap>=2&&!mins?' · 격차가 큰데 시간을 쓰지 않고 있어요':''}</p>
    ${s.exp?`<p style="margin-top:4px">🧪 ${esc(s.exp)}</p>${has?'':`<button class="sm" style="margin-top:6px" data-act="skillGoal" data-id="${s.id}">90일 목표로 만들기</button>`}`:'<p class="sub" style="margin-top:4px">90일 실험을 정해 보세요. (수정에서 추가)</p>'}</div>`}).join('');
  return`<div class="card"><div class="row sp"><h3>커리어 로드맵</h3><button class="sm" data-act="careerDlg">수정</button></div>
  <p style="margin-top:8px"><span class="sub">현재</span> ${esc(c.current)||'-'}<br><span class="sub">목표</span> ${esc(c.target)||'-'}</p>${rows||'<p class="sub" style="margin-top:8px">역량을 추가해 보세요.</p>'}
  <p class="hint" style="margin-top:12px">수준은 스스로 매긴 값이에요. 역량과 시간의 연결은 기록 제목에 역량 이름이 포함된 경우만 집계해요.</p></div>`;
}
function weekStats(w){const ts=S.tasks.filter(x=>x.kind==='day'&&monday(x.date)===w||x.kind==='week'&&x.week===w);const done=ts.filter(x=>x.done).length;return{tot:ts.length,done,rate:ts.length?done/ts.length:0}}

/* ===== 차트 ===== */
function chartSVG(ys,fi,P,base){
  const W=340,H=190,L=44,R=12,T=14,B=26,all=base?ys.concat(base):ys;let hi=Math.max(...all,1),lo=Math.min(...all,0);
  const showFI=fi<=hi*1.5;if(showFI)hi=Math.max(hi,fi);
  const x=i=>L+i/(ys.length-1)*(W-L-R),y=v=>T+(1-(v-lo)/(hi-lo||1))*(H-T-B);
  const path=ys.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="향후 10년 순자산 예측. 현재 ${man(ys[0])}, 10년 후 ${man(ys[ys.length-1])}">
  <line x1="${L}" x2="${W-R}" y1="${y(0)}" y2="${y(0)}" stroke="#CBD1D8"/>
  ${showFI?`<line x1="${L}" x2="${W-R}" y1="${y(fi)}" y2="${y(fi)}" stroke="#0E7A55" stroke-dasharray="5 4"/><text x="${W-R}" y="${y(fi)-4}" text-anchor="end" font-size="11" fill="#0E7A55">FI ${man(fi)}</text>`:''}
  ${base?`<path d="${base.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')}" fill="none" stroke="#6B7684" stroke-width="2" stroke-dasharray="6 4"/>`:''}
  <path d="${path}" fill="none" stroke="#1B64DA" stroke-width="3" stroke-linejoin="round"/>
  ${ys.map((v,i)=>[0,5,10].includes(i)?`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#1B64DA"/><text x="${x(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="#5B6573">${i?i+'년 후':'지금'}</text><text x="${Math.min(Math.max(x(i),L+16),W-R-14)}" y="${y(v)-9}" text-anchor="middle" font-size="11" font-weight="700" fill="#191F28">${man(v)}</text>`:'').join('')}
  </svg>`}
function drawChart(){
  const P=S.profile,el=$('#chart');if(!el)return;
  const ex=$('#sl_extra'),rt=$('#sl_ret'),gs=$('#sl_gr'),sh=$('#sl_sh');
  const extra=ex?+ex.value:0,ret=rt?+rt.value:P.ret,gr=(gs?+gs.value:vbGrowth()*100)/100,share=(sh?+sh.value:50)/100;
  const ys=project(P,10,extra,ret,gr,share),base=gr>0?project(P,10,extra,ret):null;
  el.innerHTML=chartSVG(ys,P.expense*12*25,P,base);
  if(ex){$('#v_extra').textContent=extra;$('#v_ret').textContent=ret;$('#v_gr').textContent=(gr*100).toFixed(1);$('#v_sh').textContent=Math.round(share*100);
    const m=monthsToFI(P,extra,ret,gr,share),b=monthsToFI(P,0,P.ret);
    $('#simout').innerHTML=`10년 후 예상 순자산 <b>${man(ys[10])}</b>${base?` <span style="opacity:.8">(소득 성장 없이는 ${man(base[10])})</span>`:''}<br>FI 도달: <b>${m==null?'60년 안에 어려움':m===0?'이미 도달':(m/12).toFixed(1)+'년 후'}</b>${m!=null&&b!=null&&m<b?` (기본 설정보다 ${((b-m)/12).toFixed(1)}년 빠름)`:m!=null&&b==null?' (기본 설정에서는 60년 안에 어려움)':''}`}
}

/* ===== 다이얼로그 ===== */
const dlg=()=>$('#dlg');
function openDlg(h){dlg().innerHTML=h;if(!dlg().open)dlg().showModal()}
function closeDlg(){if(dlg().open)dlg().close()}
function goalForm(g={}){
  const a=g.area||'fin';
  return`<form data-form="goal" data-id="${g.id||''}"><h3>${g.id?'목표 수정':'새 목표'}</h3>
  <label for="g_area">영역</label><select id="g_area" name="area">${Object.entries(AREAS).map(([k,v])=>`<option value="${k}" ${k===a?'selected':''}>${v.n}</option>`).join('')}</select>
  <label for="g_title">무엇을 이루고 싶나요?</label><input id="g_title" name="title" required maxlength="60" value="${esc(g.title)}" placeholder="예) 비상금 1,500만원 모으기">
  <label for="g_due">언제까지?</label><input id="g_due" name="due" type="date" required ${g.id?'':`min="${today()}"`} value="${g.due||''}">
  <div class="grid"><div><label for="g_cur">현재 수치(선택)</label><input id="g_cur" name="current" type="number" step="any" value="${g.current??''}"></div><div><label for="g_tar">목표 수치(선택)</label><input id="g_tar" name="target" type="number" step="any" value="${g.target??''}"></div></div>
  <label for="g_unit">단위</label><input id="g_unit" name="unit" maxlength="8" value="${esc(g.unit||(a==='fin'?'만원':''))}" placeholder="재무는 만원, 예) kg, 권, 회"><div class="hint">수치를 넣으면 현실성을 바로 판정해 드려요.</div>
  <div id="feas"></div>
  <h3 style="margin-top:16px">WOOP — 달성 확률 높이기</h3>
  <label for="g_out">이루면 어떤 모습·기분일까요?</label><input id="g_out" name="outcome" maxlength="120" value="${esc(g.outcome)}">
  <label for="g_obs">가장 큰 방해물은?</label><input id="g_obs" name="obstacle" maxlength="120" value="${esc(g.obstacle)}" placeholder="예) 퇴근 후 피곤해서 미룸">
  <label for="g_plan">“만약 ~하면, ~한다”</label><input id="g_plan" name="plan" maxlength="160" value="${esc(g.plan)}" placeholder="예) 퇴근 후 피곤하면, 10분만 하고 끝낸다">
  <div class="row sp" style="margin-top:16px"><button type="button" data-act="close">취소</button><button class="pri">저장</button></div></form>`}
function goalDetail(g){
  const ts=S.tasks.filter(t=>t.goalId===g.id),p=Math.round(pct(g)*100);
  return`<div class="row sp"><h3>${esc(g.title)}</h3>${chip(g.area)}</div><div class="bar" style="margin:8px 0"><i style="width:${p}%"></i></div><p class="sub">진행 ${p}%${g.due?` · 기한 ${fmtD(g.due)} (${daysBetween(today(),g.due)}일)`:''}</p>
  ${boxHTML(g.target!=null&&!g.done?feas(g):null)}
  ${g.target!=null?`<form data-form="progress" data-id="${g.id}"><label for="pg_cur">현재 수치 (목표 ${g.target.toLocaleString()}${esc(g.unit||'')})</label><div class="row"><input id="pg_cur" name="current" type="number" step="any" required value="${g.current}"><button class="pri sm">갱신</button></div></form>`:''}
  ${g.outcome||g.obstacle||g.plan?`<div class="card" style="background:var(--bg);margin-top:12px;box-shadow:none"><p class="sub">WOOP</p>${g.outcome?`<p>🌟 ${esc(g.outcome)}</p>`:''}${g.obstacle?`<p>🚧 ${esc(g.obstacle)}</p>`:''}${g.plan?`<p>🔁 ${esc(g.plan)}</p>`:''}</div>`:''}
  <h3 style="margin-top:14px">연결된 할 일 ${ts.filter(t=>t.done).length}/${ts.length}</h3>${ts.slice(-5).map(t=>`<p class="sub">${t.done?'✔':'○'} ${esc(t.title)}</p>`).join('')||'<p class="sub">없음</p>'}
  <div class="row" style="margin-top:16px;flex-wrap:wrap"><button class="sm" data-act="taskDlg" data-goal="${g.id}">＋ 할 일</button><button class="sm" data-act="editGoal" data-id="${g.id}">수정</button><button class="sm" data-act="doneGoal" data-id="${g.id}">${g.done?'다시 진행':'달성 처리'}</button><button class="sm danger" data-act="delGoal" data-id="${g.id}">삭제</button><button class="sm" data-act="close">닫기</button></div>`}
function taskForm(kind='day',goalId='',title=''){
  return`<form data-form="task"><h3>할 일 추가</h3><label for="t_title">할 일 (15분 안에 끝낼 크기로)</label><input id="t_title" name="title" required maxlength="80" value="${esc(title)}" autofocus>
  <label for="t_kind">종류</label><select id="t_kind" name="kind"><option value="day" ${kind==='day'?'selected':''}>하루 안에 할 일</option><option value="week" ${kind==='week'?'selected':''}>그 주 안에 할 일</option></select>
  <label for="t_date">날짜</label><input id="t_date" name="date" type="date" required min="${today()}" value="${today()}"><div class="hint">‘그 주 안에 할 일’은 선택한 날짜가 속한 주(월~일)에 표시돼요.</div>
  <label for="t_goal">연결할 목표(선택)</label><select id="t_goal" name="goalId"><option value="">없음</option>${S.goals.filter(g=>!g.done).map(g=>`<option value="${g.id}" ${g.id===goalId?'selected':''}>${esc(g.title)}</option>`).join('')}</select>
  <div class="row sp" style="margin-top:16px"><button type="button" data-act="close">취소</button><button class="pri">추가</button></div></form>`}
function updFeas(){
  const f=dlg().querySelector('form[data-form=goal]');if(!f)return;
  const v=n=>f.elements[n].value,num=n=>v(n)===''?null:+v(n);
  const g={area:v('area'),due:v('due'),current:num('current')??0,target:num('target'),unit:v('unit')};
  $('#feas').innerHTML=boxHTML(feas(g));
}

/* ===== 액션 ===== */
const A={
recTab(e){REC=e.dataset.v;render()},
vbDlg(){openDlg(vbForm())},
careerDlg(){openDlg(careerForm())},
skillGoal(e){const s=S.career.skills.find(x=>x.id===e.dataset.id);if(s)A.newGoal(e,{area:'career',title:`[${s.name}] ${s.exp}`.slice(0,60),due:addDays(today(),90),current:0})},
vbDraft(){const f=dlg().querySelector('form[data-form=vb]'),fd=new FormData(f),vals=fd.getAll('values').slice(0,3),role=fd.get('role').trim(),inc=nz(fd.get('income'),0),day=fd.get('day').trim().split(/[.\n]/)[0].trim();
  let s=`${S.profile.age+10}세에 ${role||'내가 원하는 모습으로 살고 있다'}`;if(role&&inc>0)s+=`, 월 ${man(inc)}을 벌며`;else if(inc>0)s+=`, 월 ${man(inc)}을 벌고 있다`;
  if(vals.length)s+=`${role||inc>0?' ':'. '}${vals.join('·')} 중심의 삶을 살고 있다.`;else if(role)s+=' 살고 있다.';
  if(day)s+=` ${day}.`;f.elements.vision.value=s;toast('초안을 만들었어요')},
vbGoal(e){const P=S.profile,y1=+e.dataset.v;A.newGoal(e,{area:'career',title:`월 소득 ${man(y1)} 달성`,target:y1,current:P.income,due:addDays(today(),365),unit:'만원'})},
timeDlg(){openDlg(timeForm())},
ledDlg(){openDlg(ledForm())},
budgetDlg(){openDlg(budgetForm());updBudget()},
delTime(e){snap();S.timelog=S.timelog.filter(x=>x.id!==e.dataset.id);commit();toast('시간 기록을 삭제했어요',1)},
delLed(e){snap();S.ledger=S.ledger.filter(x=>x.id!==e.dataset.id);commit();toast('내역을 삭제했어요',1)},
delNote(e){snap();S.notes=S.notes.filter(x=>x.id!==e.dataset.id);commit();toast('메모를 삭제했어요',1)},
applySpend(e){S.profile.expense=Math.max(1,Math.round(+e.dataset.v));commit();toast('프로필 지출을 갱신했어요')},
async copyPrompt(){const ta=$('#prompt');let ok=false;try{await navigator.clipboard.writeText(ta.value);ok=true}catch(x){ta.select();try{ok=document.execCommand('copy')}catch(y){}}toast(ok?'복사했어요. 쓰는 AI에 붙여넣으세요':'복사에 실패했어요. 텍스트를 직접 선택해 복사해 주세요')},
tab(e){tab=e.dataset.v;if(tab==='ai'&&!S.flags.aiSeen){S.flags.aiSeen=true;save()}render();scrollTo(0,0)},
close(){closeDlg()},
toggle(e){const t=S.tasks.find(x=>x.id===e.dataset.id);t.done=e.checked;t.doneAt=e.checked?Date.now():null;commit()},
undo(){if(!SNAP)return;S=norm(JSON.parse(SNAP));SNAP=null;commit();toast('되돌렸어요')},
goAi(){S.flags.aiSeen=true;A.tab({dataset:{v:'ai'}})},
hideGuide(){S.flags.guideHidden=true;commit()},
snoozeBackup(){S.flags.backupSnooze=addDays(today(),3);commit()},
rv(e){RV=e.dataset.v;render();scrollTo(0,0)},
rp(e){RP=e.dataset.v;render()},
delTask(e){snap();S.tasks=S.tasks.filter(x=>x.id!==e.dataset.id);commit();toast('할 일을 삭제했어요',1)},
carry(){const t=today();S.tasks.forEach(x=>{if(x.kind==='day'&&!x.done&&x.date<t&&x.date>=addDays(t,-7))x.date=t});commit();toast('오늘로 옮겼어요')},
carryWeek(){const w=monday(today());S.tasks.forEach(x=>{if(x.kind==='week'&&!x.done&&x.week<w&&x.week>=addDays(w,-28))x.week=w});commit();toast('이번 주로 옮겼어요')},
taskDlg(e){openDlg(taskForm(e.dataset.kind||'day',e.dataset.goal||''))},
newGoal(e,pre){openDlg(goalForm(pre||{}));updFeas()},
goal(e,id){const g=S.goals.find(x=>x.id===(id||e.dataset.id));if(g)openDlg(goalDetail(g))},
editGoal(e){openDlg(goalForm(S.goals.find(x=>x.id===e.dataset.id)));updFeas()},
doneGoal(e){const g=S.goals.find(x=>x.id===e.dataset.id);g.done=!g.done;g.doneAt=g.done?today():null;commit();closeDlg();toast(g.done?'목표 달성! 🎉':'다시 진행으로 바꿨어요')},
delGoal(e){if(!confirm('이 목표를 삭제할까요? 연결된 할 일은 목표 연결만 해제돼요.'))return;const id=e.dataset.id;snap();S.goals=S.goals.filter(g=>g.id!==id);S.tasks.forEach(t=>{if(t.goalId===id)t.goalId=''});commit();closeDlg();toast('목표를 삭제했어요',1)},
editProfile(){openDlg(profileForm(S.profile))},
dismiss(e){S.dismissed[today()+e.dataset.id]=1;commit()},
mission(e){
  const m=missions().find(x=>x.id===e.dataset.id);if(!m)return;
  if(m.act==='newGoal')A.newGoal(e,m.pre);
  else if(m.act==='taskDlg')openDlg(taskForm(m.kind||'day',m.goalId||''));
  else if(m.act==='goal')A.goal(e,m.goalId);
  else if(m.act==='addTask'){S.tasks.push({id:uid(),title:m.title,goalId:'',kind:'day',date:today(),done:false});S.dismissed[today()+m.id]=1;commit();toast('오늘 할 일에 추가했어요')}
  else if(m.act==='vbDlg')A.vbDlg();
  else if(m.act==='careerDlg')A.careerDlg();
  else if(m.act==='goLed'){tab='rec';REC='led';render();scrollTo(0,0)}
  else if(m.act==='focusLog'){$('#logh').scrollIntoView({behavior:'smooth'});$('#lg_note').focus()}
},
rollWeek(){const w=monday(today()),nx=addDays(w,7);let n=0;S.tasks.forEach(t=>{if(t.kind==='week'&&t.week===w&&!t.done){t.week=nx;n++}});commit();toast(n?`${n}개를 다음 주로 옮겼어요`:'옮길 할 일이 없어요')},
export(){S.flags.lastBackup=today();save();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,2)],{type:'application/json'}));a.download=`vison-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);render();toast('백업 파일을 내보냈어요')},
importBtn(){$('#imp').click()},
syncDlg(){openDlg(syncForm())},
async syncMake(){const p=($('#sy_pass')||{}).value||'';const c=await packData(syncExport(),p),o=$('#sy_out');o.style.display='block';o.value=c;o.select();let ok=false;try{await navigator.clipboard.writeText(c);ok=true}catch(e){try{ok=document.execCommand('copy')}catch(x){}}toast(ok?'코드를 복사했어요. 다른 기기에서 붙여넣으세요':'복사하지 못했어요. 아래 코드를 직접 복사하세요')},
async syncFile(){const p=($('#sy_pass')||{}).value||'';const c=await packData(syncExport(),p);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([c],{type:'text/plain'}));a.download=`vison-sync-${today()}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('동기화 파일을 저장했어요')},
syncGo(){const t=($('#sy_code')||{}).value||'';if(!t.trim()){toast('코드를 붙여넣어 주세요');return}syncMerge(t)},
syncPick(){$('#sy_file').click()},
applyMerge(){if(!PENDING)return;snap();S=norm(PENDING);PENDING=null;S.flags.lastSync=Date.now();closeDlg();commit();toast('병합했어요',1)},
reset(){if(confirm('모든 데이터를 삭제할까요? 되돌릴 수 없어요.')&&confirm('정말 삭제합니다. 먼저 내보내기를 해 두셨나요?')){localStorage.removeItem(KEY);S=load();tab='today';render()}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.type==='checkbox')return;e.preventDefault();A[b.dataset.act]?.(b)});
document.addEventListener('change',e=>{const b=e.target;if(b.id==='sy_file'&&b.files[0]){const r=new FileReader();r.onload=()=>syncMerge(r.result);r.readAsText(b.files[0]);b.value='';return}if(b.dataset?.act==='toggle')A.toggle(b);if(b.id==='imp'&&b.files[0]){const r=new FileReader();r.onload=()=>{try{const s=JSON.parse(r.result);if(s.v!==1||!Array.isArray(s.goals)||!Array.isArray(s.tasks))throw 0;if(S.profile&&!confirm('현재 데이터를 가져온 파일로 덮어쓸까요?'))return;S=norm(s);commit();toast('가져왔어요')}catch(x){alert('올바른 Vison 백업 파일이 아니에요.')}};r.readAsText(b.files[0]);b.value=''}});
document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.pr!==undefined){updPR(e.target);return}if(e.target.closest('form[data-form=budget]')){updBudget();return}if(e.target.hasAttribute('data-sim'))drawChart();if(e.target.closest('form[data-form=goal]')){if(e.target.name==='area'){const u=e.target.form.elements.unit;if(e.target.value==='fin'&&!u.value)u.value='만원'}updFeas()}});
const nz=(v,d=0)=>{const n=parseFloat(v);return Number.isFinite(n)?n:d};
document.addEventListener('submit',e=>{
  e.preventDefault();const f=e.target,fd=new FormData(f),k=f.dataset.form;
  if(k==='profile'){
    const p={name:fd.get('name').trim(),age:nz(fd.get('age')),income:nz(fd.get('income')),expense:nz(fd.get('expense')),cash:nz(fd.get('cash')),invest:nz(fd.get('invest')),debt:nz(fd.get('debt')),ret:nz(fd.get('ret'),3),vision:fd.get('vision').trim()};
    if(p.expense<=0||p.income<0||p.cash<0||p.invest<0||p.debt<0||p.age<=0){alert('월 지출은 0보다 커야 하고, 금액·나이는 음수일 수 없어요.');return}
    if(p.ret<0||p.ret>15){alert('수익률은 0~15% 사이로 입력해 주세요.');return}
    S.profile=p;commit();closeDlg();
  }else if(k==='goal'){
    const cur=fd.get('current'),tar=fd.get('target'),id=f.dataset.id;
    const g={area:fd.get('area'),title:fd.get('title').trim(),due:fd.get('due'),target:tar===''?null:nz(tar),unit:fd.get('unit').trim(),outcome:fd.get('outcome').trim(),obstacle:fd.get('obstacle').trim(),plan:fd.get('plan').trim()};
    g.current=cur===''?0:nz(cur);
    if(g.target==null){g.current=0}
    if(id){const o=S.goals.find(x=>x.id===id);Object.assign(o,g);if(g.target!=null&&o.start==null)o.start=g.current}
    else{g.id=uid();g.start=g.current;g.done=false;S.goals.push(g)}
    commit();closeDlg();toast('목표를 저장했어요');
  }else if(k==='progress'){const g=S.goals.find(x=>x.id===f.dataset.id);g.current=nz(fd.get('current'));if(pct(g)>=1&&!g.done){g.done=true;g.doneAt=today();toast('목표 달성! 🎉')}commit();A.goal(null,g.id)}
  else if(k==='task'){const kind=fd.get('kind');S.tasks.push({id:uid(),title:fd.get('title').trim(),goalId:fd.get('goalId'),kind,date:fd.get('date')||today(),week:monday(fd.get('date')||today()),done:false});commit();closeDlg()}
  else if(k==='log'){const m=fd.get('mood');S.logs[today()]={mood:m,note:fd.get('note').trim()};commit();toast('회고를 저장했어요')}
  else if(k==='time'){const min=nz(fd.get('min'));if(min<=0){alert('시간은 0보다 커야 해요.');return}S.timelog.push({id:uid(),date:fd.get('date'),title:fd.get('title').trim(),cat:fd.get('cat'),min,start:fd.get('start')||'',energy:nz(fd.get('energy')),flow:fd.get('flow')==='on'});commit();closeDlg();toast('기록했어요')}
  else if(k==='ledger'){const amt=nz(fd.get('amt'));if(amt<=0){alert('금액은 0보다 커야 해요.');return}const [type,cat]=fd.get('kind').split(':');S.ledger.push({id:uid(),date:fd.get('date'),type,cat,amt:Math.round(amt),memo:fd.get('memo').trim()});commit();closeDlg();toast('기록했어요')}
  else if(k==='career'){const old=(S.career&&S.career.skills)||[],skills=[];for(let i=0;i<5;i++){const n=(fd.get('n'+i)||'').trim();if(!n)continue;skills.push({id:(old[i]&&old[i].id)||uid(),name:n,cur:nz(fd.get('c'+i),2),tgt:nz(fd.get('t'+i),4),exp:(fd.get('e'+i)||'').trim()})}
    S.career={current:fd.get('current').trim(),target:fd.get('target').trim(),skills};commit();closeDlg();toast('로드맵을 저장했어요')}
  else if(k==='vb'){const vals=fd.getAll('values');if(vals.length>3){alert('가치는 최대 3개까지 고를 수 있어요.');return}const inc=fd.get('income');S.vb={values:vals,loves:fd.get('loves').trim(),day:fd.get('day').trim(),role:fd.get('role').trim(),income:inc===''?null:Math.max(0,nz(inc)),block:fd.get('block').trim()};S.profile.vision=fd.get('vision').trim();commit();closeDlg();toast('비전을 저장했어요')}
  else if(k==='budget'){const b={};for(const c in LCAT){const v=nz(fd.get('b_'+c));if(v>0)b[c]=Math.round(v)}S.budget=b;commit();closeDlg();toast('예산을 저장했어요')}
  else if(k==='note'){S.notes.push({id:uid(),date:today(),purpose:PURPOSES[PR.purpose][0],text:fd.get('text').trim()});commit();toast('저장했어요')}
  else if(k==='review'){S.reviews[monday(today())]={good:fd.get('good').trim(),block:fd.get('block').trim(),next:fd.get('next').trim()};commit();toast('저장했어요')}
});
const _render=render;render=function(){_render();drawChart()};
render();
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){navigator.serviceWorker.register('sw.js').catch(()=>{})}
