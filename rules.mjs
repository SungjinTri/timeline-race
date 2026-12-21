export const games={code:'รหัสปี',order:'เรียงเวลา',closest:'ปีไหนใกล้สุด',gap:'ทายระยะห่าง',ranges:'จับคู่ช่วงเวลา',duel:'ดวลทายปี'}
export const leader=players=>Math.max(...players.map(p=>p.pos))
export const square=p=>p>=5&&p<=35&&p%5===0?Object.keys(games)[(p/5-1)%5]:null
export const active=(queue,turn)=>queue[turn%queue.length]
export const winners=players=>players.filter(p=>p.pos>=40)
export function next(players,marks){
 const p=leader(players)
 if(p>=40)return 'finish'
 if(p>=[20,30][marks])return 'duel'
 return square(p)??'random'
}
export function duelists(players,random=Math.random){
 const sorted=players.map(p=>({...p,tie:random()})).sort((a,b)=>a.pos-b.pos||a.tie-b.tie)
 return sorted.filter(p=>p.pos<=sorted[1].pos).map(p=>p.seat)
}
export function duelStep(players,queue,turn,guess,year){
 if(guess!==year)return {turn:turn+1,hint:guess==null?'หมดเวลา':guess<year?'มากกว่า':'น้อยกว่า'}
 return {players:players.map(p=>({...p,pos:p.pos+(p.seat===active(queue,turn)?6:0)}))}
}
