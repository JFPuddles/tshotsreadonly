export function shortestMensTee(tees,minimum=6000){
 return (tees||[]).filter(t=>t.yards?.length===18&&t.yards.every(Number.isInteger)).map(t=>({name:t.name,yards:t.yards.reduce((a,b)=>a+b,0)})).filter(t=>t.yards>minimum).sort((a,b)=>a.yards-b.yards)[0]||null;
}
export function playerTee(player,course){
 const group=player?.teeGroup||'men';return course?.teeAssignments?.[group]||(group==='men'?course?.selectedTee:'')||null;
}
export function courseTeeLabel(course){return `Men: ${course?.teeAssignments?.men||course?.selectedTee||'Choose tee'} · Ladies: ${course?.teeAssignments?.ladies||'Choose tee'}`;}
