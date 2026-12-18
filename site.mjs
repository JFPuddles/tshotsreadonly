import {displayStandings,complete,sum,holeInOnePot} from './league.mjs';
import {currentLeagueWeek,currentWeekMatchups,seasonRecord,relativePar,liveWeekSnapshot,leagueSkinsTotals} from './live.mjs';
import {displayWeeklyPoints} from './prizes.mjs';
const $=s=>document.querySelector(s);
const pts=n=>n===null||n===undefined?'—':Number.isInteger(n)?String(n):n.toFixed(1);
function el(tag,cls,kids=[]){const n=document.createElement(tag);if(cls)n.className=cls;for(const k of [].concat(kids))if(k!==null&&k!==undefined)n.append(k instanceof Node?k:document.createTextNode(String(k)));return n;}
function table(head,rows,cls=''){return el('div','scroll',el('table',cls,[el('thead','',el('tr','',head.map(h=>el('th','',h)))),el('tbody','',rows.map(r=>el('tr',r.cls||'',(r.cells||r).map(c=>el('td','',c)))))]));}
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;};
const fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
let S,C,cur,weeks,selWeek,tab='standings';
const team=id=>S.teams.find(t=>t.id===id)?.name||'TBD';
const gross=(w,id)=>{const c=S.scores.find(s=>s.weekId===w.id&&s.teamId===id&&s.status==='final');return c&&complete(c.holes)?sum(c.holes):null;};
const par=w=>{const c=w.courseSnapshot||C.find(c=>c.id===w.courseId);return c?.pars?.length===9?sum(c.pars):null;};
const when=w=>w.id===cur.id?'current':w.start>cur.start?'upcoming':'past';
function standings(){
 const rows=displayStandings(S,C);
 return [el('h2','','Overall points'),table(['#','Team','Points','W-L-T'],rows.map((r,i)=>[String(rows.findIndex(x=>x.points===r.points)+1),r.name,pts(r.points),seasonRecord(r)]))];
}
function weekly(){
 const w=selWeek,p=par(w);
 const pick=el('select','',weeks.map(x=>{const o=el('option','',`Week ${x.number} · ${fmtDate(x.start)} (${when(x)})`);o.value=x.id;if(x.id===w.id)o.selected=true;return o;}));
 pick.onchange=()=>{selWeek=weeks.find(x=>x.id===pick.value);render();};
 const mu=currentWeekMatchups(S,w,C).map(m=>{
  const raw=w.matches.find(x=>x.id===m.id),ga=gross(w,raw.a.teamId),gb=gross(w,raw.b.teamId);
  const side=(s,g)=>el('div','side'+(s.winner?' win':''),[el('span','nm',`${s.name}${s.label&&m.mode==='matchup'?' ('+s.label+')':''}`),el('span','sc',g===null?'':String(g)),el('span','pt',m.mode==='result'||m.mode==='unofficial'?pts(s.points)+' pts':m.mode==='pending'?'pending':'')]);
  return el('div','match',[side(m.a,ga),el('div','vs','vs'),side(m.b,gb),m.unofficial?el('small','','unofficial (handicaps not set yet)'):null]);
 });
 const scored=S.teams.filter(t=>t.active).map(t=>({n:t.name,g:gross(w,t.id)})).filter(r=>r.g!==null).sort((a,b)=>a.g-b.g);
 return [el('h2','',`Week ${w.number} — ${fmtDate(w.start)}`),pick,el('h3','','Matchups'),el('div','matches',mu.length?mu:[el('p','empty','No matchups set yet.')]),
  el('h3','','Hole by hole'),card(w),
  el('h3','','Scores'),scored.length?table(['Team','Gross','To par'],scored.map(r=>[r.n,String(r.g),p===null?'—':relativePar(r.g-p)])):el('p','empty',when(w)==='upcoming'?'Not played yet.':'No scores posted yet.')];
}
function card(w){
 const c=w.courseSnapshot||C.find(x=>x.id===w.courseId),labels=c?.holes?.length===9?c.holes:[1,2,3,4,5,6,7,8,9],pars=c?.pars?.length===9?c.pars:null;
 const rows=S.teams.filter(t=>t.active).map(t=>{const sc=S.scores.find(x=>x.weekId===w.id&&x.teamId===t.id),h=sc?.holes||[];
  const cells=labels.map((_,i)=>{const v=h[i];if(!Number.isInteger(v))return '';const d=pars?v-pars[i]:0;return el('span',d<=-1?'birdie':d>=1?'bogey':'',String(v));});
  const got=h.filter(Number.isInteger);return {t:t.name,cells,tot:got.length?sum(got):null,n:got.length,draft:sc&&sc.status!=='final'};});
 rows.sort((a,b)=>(a.tot===null)-(b.tot===null)||(b.n-a.n)||(a.tot-b.tot)||a.t.localeCompare(b.t));
 const head=['Team',...labels.map(String),'Tot'];
 const body=[...(pars?[{cls:'par',cells:['Par',...pars.map(String),String(sum(pars))]}]:[]),...rows.map(r=>({cells:[r.t+(r.draft?' *':''),...r.cells,r.tot===null?'':String(r.tot)+(r.n<9?' ('+r.n+')':'')]}))];
 return el('div','',[table(head,body,'grid card'),el('p','note','Red = over par, blue = under par. (n) = holes entered so far. * = not final yet.')]);
}
function points(){
 const st=displayStandings(S,C);
 const rows=st.map(t=>({cells:[t.name,...weeks.map(w=>{const v=displayWeeklyPoints(S,w,t.id,C);return v===null?(when(w)==='upcoming'?'·':'—'):pts(v);}),pts(t.points)]}));
 return [el('h2','','Points by week'),el('p','note','· = upcoming week, — = no result'),table(['Team',...weeks.map(w=>'W'+w.number),'Total'],rows,'grid')];
}
const cash=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n||0);
function skins(){
 const T=leagueSkinsTotals(S,C),tot=T.rows.filter(r=>r.skins>0);
 const hio=holeInOnePot(S,cur.number),wins=(S.holeInOneWins||[]).slice().sort((a,b)=>b.week-a.week);
 const blocks=weeks.filter(w=>when(w)!=='upcoming').map(w=>{const live=liveWeekSnapshot(S,w,C);
  return el('div','',[el('h3','',`Week ${w.number} — ${fmtDate(w.start)}${live.provisional&&live.totalSkins?' (provisional)':''}`),el('p','note','Pot '+cash(live.pot)+(live.carryPending?' (carryover pending)':'')),live.leaders.length?table(['Team','Skins','Holes','Payout'],live.leaders.map(r=>[r.name,String(r.skins),r.holes.join(', '),cash(r.estimate)])):el('p','empty','No skins this week — pot carries over.')]);
 }).reverse();
 return [el('div','hio',[el('span','','Hole-in-one pot'),el('strong','',cash(hio))]),
  el('p','note',`Week ${cur.number} · ${cash(S.settings.holeInOneStart)} starting pot, plus ${cash(S.settings.holeInOneWeekly)} per week until someone aces it.`+(wins.length?' Last ace: week '+wins[0].week+'.':'')),
  el('h2','','Skins — season'),tot.length?table(['Team','Skins','Winnings'],tot.map(r=>[r.name,String(r.skins),cash(r.estimateCents/100)+(r.provisionalCents?' *':'')])):el('p','empty','No skins yet.'),
  tot.some(r=>r.provisionalCents)?el('p','note','* includes provisional weeks (not every card is final yet).'):null,...blocks];
}
function render(){document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));$('#app').replaceChildren(...({standings,weeks:weekly,points,skins}[tab])());}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();});
const d=await (await fetch('data.json',{cache:'no-store'})).json();
S=d.state.seasons[0];C=d.state.courses;weeks=[...S.weeks].sort((a,b)=>a.number-b.number);cur=currentLeagueWeek(S,today());selWeek=cur;
$('#title').textContent=S.name;$('#updated').textContent='Updated '+new Date(d.exportedAt).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
render();
