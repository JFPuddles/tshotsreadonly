import {complete,sum,skinsForSeason,splitSkinsPot,displayStandings,handicap,displayResultFor} from './league.mjs';

export function liveWeekSnapshot(season,week,courses){
  if(!week)return {rows:[],leaders:[],totalSkins:0,pot:0,carryPending:false,completeCount:0,totalTeams:0,provisional:true};
  const course=week.courseSnapshot||courses.find(c=>c.id===week.courseId),validPar=course?.pars?.length===9&&course.pars.every(x=>Number.isInteger(x)&&x>=3&&x<=6);
  const teams=season.teams.filter(t=>t.active),cards=teams.map(t=>({team:t,score:season.scores.find(s=>s.weekId===week.id&&s.teamId===t.id)}));
  const rows=cards.map(({team,score})=>{
    const holes=score?.holes||Array(9).fill(null),played=holes.filter(x=>Number.isInteger(x)&&x>=1&&x<=30).length,finished=complete(holes);
    const gross=played?sum(holes.filter(x=>Number.isInteger(x))):null;
    const par=validPar?sum(course.pars.filter((x,i)=>holes[i]!==null)):null;
    return {teamId:team.id,name:team.name,gross,toPar:gross!==null&&par!==null?gross-par:null,holesPlayed:played,complete:finished,status:played?(finished?'complete':'in-progress'):'no-score',draft:score?.status!=='final'};
  });
  const order={'complete':0,'in-progress':1,'no-score':2};
  rows.sort((a,b)=>order[a.status]-order[b.status]||(a.complete&&b.complete?a.gross-b.gross:0)||(!a.complete?b.holesPlayed-a.holesPlayed:0)||a.name.localeCompare(b.name));
  const winners=Array(9).fill(null),counts={};
  for(let i=0;i<9;i++){
    const entered=cards.filter(c=>Number.isInteger(c.score?.holes[i])&&c.score.holes[i]>=1&&c.score.holes[i]<=30);
    if(!entered.length)continue;
    const low=Math.min(...entered.map(c=>c.score.holes[i])),best=entered.filter(c=>c.score.holes[i]===low);
    if(best.length===1){const id=best[0].team.id;winners[i]=id;counts[id]=(counts[id]||0)+1;}
  }
  const settled=skinsForSeason(season).find(x=>x.weekId===week.id),carryPending=settled?.pot===null,pot=carryPending?season.settings.skinsWeekly:(settled?.pot??season.settings.skinsWeekly),payouts=splitSkinsPot(counts,pot);
  const leaders=Object.entries(counts).map(([id,count])=>({teamId:id,name:teams.find(t=>t.id===id).name,skins:count,holes:winners.flatMap((winner,i)=>winner===id?[course?.holes?.[i]??i+1]:[]),estimate:payouts[id]})).sort((a,b)=>b.skins-a.skins||a.name.localeCompare(b.name));
  return {rows,leaders,winners,totalSkins:sum(Object.values(counts)),pot,carryPending,completeCount:rows.filter(r=>r.complete).length,totalTeams:teams.length,provisional:!settled?.ready};
}

export const relativePar=value=>value===null?'par pending':value===0?'E':value>0?'+'+value:String(value);
export function currentLeagueWeek(season,today){
  const weeks=[...season.weeks].sort((a,b)=>a.start.localeCompare(b.start));
  return weeks.filter(w=>w.start<=today).at(-1)||weeks[0];
}
export function liveLeagueLeaders(season,courses){
  const rows=displayStandings(season,courses).filter(r=>r.played>0);
  return rows.map((r,i)=>({...r,rank:rows.findIndex(x=>x.points===r.points)+1})).filter(r=>r.rank<=6);
}
export function leagueSkinsTotals(season,courses,throughWeek=Infinity){
 const rows=season.teams.filter(t=>t.active).map(t=>({teamId:t.id,name:t.name,skins:0,confirmedCents:0,provisionalCents:0,estimateCents:0})),byId=Object.fromEntries(rows.map(r=>[r.teamId,r]));
 let carryPending=false;
 for(const w of season.weeks.filter(w=>w.number<=throughWeek)){
   const live=liveWeekSnapshot(season,w,courses);
   if(live.totalSkins&&live.carryPending)carryPending=true;
   for(const leader of live.leaders){const row=byId[leader.teamId];if(!row)continue;const cents=Math.round(leader.estimate*100);row.skins+=leader.skins;if(live.provisional)row.provisionalCents+=cents;else row.confirmedCents+=cents;row.estimateCents+=cents;}
 }
 return {rows:rows.sort((a,b)=>b.skins-a.skins||b.estimateCents-a.estimateCents||a.name.localeCompare(b.name)),carryPending};
}
export function currentWeekMatchups(season,week,courses){
 const side=value=>{
   const team=season.teams.find(t=>t.id===value.teamId);
   if(!team)return {name:value.rank?`${value.rank} place`:'Unassigned',handicap:null,label:''};
   const valueHcp=handicap(season,team.id,week.number,courses);
   return {name:team.name,handicap:valueHcp,label:valueHcp===null||valueHcp===0?'E':String(valueHcp)};
 };
 return (week?.matches||[]).map(m=>{
   const a=side(m.a),b=side(m.b),result=displayResultFor(season,week,m,courses);
   if(result)return {id:m.id,mode:result.unofficial?'unofficial':'result',unofficial:result.unofficial,a:{...a,points:result.pointsA,winner:result.pointsA>result.pointsB,tied:result.pointsA===result.pointsB,label:result.pointsA+' pts'},b:{...b,points:result.pointsB,winner:result.pointsB>result.pointsA,tied:result.pointsA===result.pointsB,label:result.pointsB+' pts'}};
   const doneA=season.scores.find(s=>s.weekId===week.id&&s.teamId===m.a.teamId&&s.status==='final'),doneB=season.scores.find(s=>s.weekId===week.id&&s.teamId===m.b.teamId&&s.status==='final');
   if(doneA&&doneB&&complete(doneA.holes)&&complete(doneB.holes))return {id:m.id,mode:'pending',a:{...a,label:'Pending'},b:{...b,label:'Pending'}};
   return {id:m.id,mode:'matchup',a,b};
 });
}
export const seasonRecord=row=>[row.wins,row.played-row.wins-row.ties,row.ties].join('-');

export const skinHolesText=leader=>(leader.holes?.length===1?'Hole ':'Holes ')+(leader.holes||[]).join(', ');
