export const complete = holes => Array.isArray(holes) && holes.length === 9 && holes.every(x => Number.isInteger(x) && x >= 1 && x <= 30);
export const sum = xs => xs.reduce((a,b)=>a+b,0);
export function handicap(season, teamId, weekNumber, courses) {
  const settings=season.settings;
  if (!settings.confirmedPolicy) return null;
  const last=weekNumber<=3?3:weekNumber-1;
  let rounds=season.weeks.filter(w=>w.number<=last).map(w=>{
    const score=season.scores.find(s=>s.weekId===w.id&&s.teamId===teamId&&s.status==='final');
    const course=w.courseSnapshot||courses.find(c=>c.id===w.courseId);
    return score&&complete(score.holes)&&course?.verified&&course.pars.length===9&&course.pars.every(x=>Number.isInteger(x)&&x>=3&&x<=6)?sum(score.holes)-sum(course.pars):null;
  }).filter(x=>x!==null);
  // Three qualifying rounds are required before publishing any retroactive result.
  if(rounds.length<settings.establishRounds) return null;
  if(settings.averageWindow==='last3') rounds=rounds.slice(-3);
  const raw=sum(rounds)/rounds.length*settings.handicapPercent/100;
  return settings.rounding==='nearest'?Math.sign(raw)*Math.floor(Math.abs(raw)+0.5):raw;
}
export function netScores(gross, ranks, hcp) {
  if(hcp===null||!Number.isInteger(hcp)||ranks.length!==9||new Set(ranks).size!==9) return null;
  const ordered=[...ranks].sort((a,b)=>a-b), amount=Math.abs(hcp), base=Math.floor(amount/9), extra=amount%9;
  return gross.map((g,i)=>g===null?null:g-Math.sign(hcp)*(base+(ordered.indexOf(ranks[i])<extra?1:0)));
}
export function matchResult(a,b) {
  if(!complete(a)||!complete(b)) return null;
  return compareNet(a,b);
}
export function compareNet(a,b) {
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==9||b.length!==9||[...a,...b].some(x=>!Number.isFinite(x))) return null;
  const holesA=a.map((x,i)=>x<b[i]?1:x===b[i]?0.5:0), holesB=holesA.map(x=>1-x), winsA=sum(holesA), winsB=sum(holesB);
  return {holesA,holesB,pointsA:winsA+(winsA>winsB?3:winsA===winsB?1.5:0),pointsB:winsB+(winsB>winsA?3:winsB===winsA?1.5:0),winner:winsA===winsB?'tie':winsA>winsB?'a':'b',grossA:sum(a),grossB:sum(b)};
}
export function resultFor(season,week,match,courses){
  const a=match.a.teamId,b=match.b.teamId,course=week.courseSnapshot||courses.find(c=>c.id===week.courseId);
  if(!a||!b||!course) return null;
  const sa=season.scores.find(s=>s.weekId===week.id&&s.teamId===a&&s.status==='final'),sb=season.scores.find(s=>s.weekId===week.id&&s.teamId===b&&s.status==='final');
  if(!sa||!sb||!complete(sa.holes)||!complete(sb.holes)) return null;
  const ha=handicap(season,a,week.number,courses),hb=handicap(season,b,week.number,courses);
  const na=netScores(sa.holes,course.ranks,ha),nb=netScores(sb.holes,course.ranks,hb);
  return na&&nb?compareNet(na,nb):null;
}
// Before BOTH teams establish a handicap, show the gross match as unofficial.
// Never mix one established handicap with a zero placeholder for its opponent.
export function displayResultFor(season,week,match,courses){
  const official=resultFor(season,week,match,courses);
  if(official)return {...official,unofficial:false};
  const a=match.a.teamId,b=match.b.teamId,course=week.courseSnapshot||courses.find(c=>c.id===week.courseId);
  if(!a||!b||!course?.verified)return null;
  if(handicap(season,a,week.number,courses)!==null&&handicap(season,b,week.number,courses)!==null)return null;
  const sa=season.scores.find(s=>s.weekId===week.id&&s.teamId===a&&s.status==='final'),sb=season.scores.find(s=>s.weekId===week.id&&s.teamId===b&&s.status==='final');
  if(!sa||!sb||!complete(sa.holes)||!complete(sb.holes))return null;
  return {...compareNet(sa.holes,sb.holes),unofficial:true};
}
export function standings(season,courses,before=Infinity,includeUnofficial=false){
  const rows=season.teams.map(t=>({...t,points:0,played:0,wins:0,ties:0})),byId=Object.fromEntries(rows.map(t=>[t.id,t]));
  if(includeUnofficial)for(const row of rows)row.unofficialMatches=0;
  for(const week of season.weeks.filter(w=>w.number<before)) for(const m of week.matches){
    const r=includeUnofficial?displayResultFor(season,week,m,courses):resultFor(season,week,m,courses);if(!r)continue;
    for(const [side,p,win] of [['a',r.pointsA,r.winner==='a'],['b',r.pointsB,r.winner==='b']]){
      const row=byId[m[side].teamId];if(row){row.points+=p;row.played++;row.wins+=win?1:0;row.ties+=r.winner==='tie'?1:0;if(includeUnofficial&&r.unofficial)row.unofficialMatches++;}
    }
  }
  return rows.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
}
export const displayStandings=(season,courses,before=Infinity)=>standings(season,courses,before,true);
export function bookingConflict(bookings,start,end,exceptId=''){
  return bookings.some(b=>b.id!==exceptId&&!b.cancelled&&start<b.end&&end>b.start);
}
export function skinsForSeason(season){
  let carry=0;
  return [...season.weeks].sort((a,b)=>a.number-b.number).map(w=>{
    const eligible=season.teams.filter(t=>t.active),cards=eligible.map(t=>season.scores.find(s=>s.teamId===t.id&&s.weekId===w.id&&s.status==='final'));
    const ready=eligible.length>0&&cards.every(s=>s&&complete(s.holes));
    const pot=season.settings.skinsWeekly+carry,winners=Array(9).fill(null),counts={};
    if(ready)for(let i=0;i<9;i++){
      const low=Math.min(...cards.map(s=>s.holes[i])),best=cards.filter(s=>s.holes[i]===low);
      if(best.length===1){winners[i]=best[0].teamId;counts[best[0].teamId]=(counts[best[0].teamId]||0)+1;}
    }
    const n=Object.values(counts).reduce((a,b)=>a+b,0),payouts={};
    // A later week must never spend an unsettled earlier carryover.
    const previousPending=carry===null;
    if(ready&&!previousPending){if(n){
      Object.assign(payouts,splitSkinsPot(counts,pot));
      carry=0;
    }else carry=pot;} else carry=null;
    return {weekId:w.id,ready:ready&&!previousPending,pot:previousPending?null:pot,winners,counts,payouts,totalSkins:n,carry};
  });
}
export function splitSkinsPot(counts,pot){
  const total=sum(Object.values(counts));if(!total)return {};
  const cents=Math.round(pot*100),parts=Object.entries(counts).map(([id,n])=>{const exact=cents*n/total;return {id,cents:Math.floor(exact),fraction:exact-Math.floor(exact)};});
  let remaining=cents-sum(parts.map(p=>p.cents));
  parts.sort((a,b)=>b.fraction-a.fraction||a.id.localeCompare(b.id));
  for(let i=0;remaining>0;i++,remaining--)parts[i%parts.length].cents++;
  return Object.fromEntries(parts.map(p=>[p.id,p.cents/100]));
}
export function holeInOnePot(season,number){
  const wins=(season.holeInOneWins||[]).filter(w=>w.week<number).sort((a,b)=>b.week-a.week);
  const base=wins.length?wins[0].restart:season.settings.holeInOneStart,from=wins.length?wins[0].week+1:1;
  return base+Math.max(0,number-from)*season.settings.holeInOneWeekly;
}
export function matchPlay(a,b,holeCount=18){
  let lead=0,played=0,label='Not started',winner=null;
  for(let i=0;i<holeCount;i++){
    if(!Number.isInteger(a?.[i])||!Number.isInteger(b?.[i])||a[i]<1||b[i]<1)break;
    played++;lead+=a[i]<b[i]?1:a[i]>b[i]?-1:0;
    const remaining=holeCount-played;
    if(Math.abs(lead)>remaining){winner=lead>0?'a':'b';label=remaining?`${Math.abs(lead)} & ${remaining}`:`${Math.abs(lead)} UP`;break;}
  }
  const finished=winner!==null||played===holeCount;
  if(!winner&&played===holeCount){winner=lead===0?'tie':lead>0?'a':'b';label=lead===0?'All square':`${Math.abs(lead)} UP`;}
  else if(!winner&&played)label=lead===0?'All square':`${Math.abs(lead)} UP`;
  return {lead,played,finished,winner,label,pointsA:finished?(winner==='a'?1:winner==='tie'?0.5:0):null,pointsB:finished?(winner==='b'?1:winner==='tie'?0.5:0):null};
}
export function ryderStandings(ryder){
  let a=0,b=0,played=0;
  for(const round of ryder.rounds)for(const m of round.matches){if(m.status!=='final')continue;const r=matchPlay(m.scoresA,m.scoresB,round.holes||ryder.holes);if(r.finished){a+=r.pointsA;b+=r.pointsB;played++;}}
  const total=ryder.rounds.length*Math.min(...ryder.sides.map(s=>s.teamIds.length));
  return {a,b,played,total,target:Math.floor(total/2)+0.5,winner:total&&a>total/2?'a':total&&b>total/2?'b':null};
}
export function nextDraftSide(picks){const block=Math.floor(picks/2);return block%2===0?(picks%2===0?'a':'b'):(picks%2===0?'b':'a');}
