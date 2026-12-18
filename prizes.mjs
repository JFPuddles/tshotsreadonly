import {resultFor,displayResultFor} from './league.mjs';
export function weeklyPoints(season,week,teamId,courses,includeUnofficial=false){
  const m=week.matches.find(m=>m.a.teamId===teamId||m.b.teamId===teamId);
  if(!m)return null;
  const r=includeUnofficial?displayResultFor(season,week,m,courses):resultFor(season,week,m,courses);
  return r?(m.a.teamId===teamId?r.pointsA:r.pointsB):null;
}
export const displayWeeklyPoints=(season,week,teamId,courses)=>weeklyPoints(season,week,teamId,courses,true);
export function payoutReadiness(season,courses,rows){
  const complete=season.weeks.length>0&&season.weeks.every(w=>w.matches.length>0&&w.matches.every(m=>resultFor(season,w,m,courses)!==null));
  if(!complete)return {ready:false,reason:'Season in progress — payouts are not assigned yet.'};
  if(!season.prizes?.approved)return {ready:false,reason:'Review and confirm the payout split before assigning prizes.'};
  const paidPlaces=season.prizes.leaguePlan.length;
  if(rows.some((r,i)=>i>0&&i<=paidPlaces&&r.points===rows[i-1].points))return {ready:false,reason:'A paid finishing place is tied. Resolve the league tiebreak before assigning prizes.'};
  return {ready:true,reason:'Completed season · confirmed payout split'};
}
export function seasonPlayerIds(season){return [...new Set(season.teams.flatMap(t=>t.playerIds))];}
export function paymentSummary(season){
  const counts={paid:0,unpaid:0,unrecorded:0};
  for(const id of seasonPlayerIds(season))counts[season.paymentRecords?.find(r=>r.playerId===id)?.status||'unrecorded']++;
  return counts;
}
