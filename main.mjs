import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './supabase-config.mjs'
import {games,active,winners,leader,square} from './rules.mjs'
const $=s=>document.querySelector(s)
const play=$('#play'),error=$('.error'),clock=$('output')
const db=window.supabase?.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY)
const key='timeline.room'
let room=localStorage.getItem(key),state,offset=0,busy=false,again=false,channel,last=0
function add(parent,tag,text=''){
 const e=document.createElement(tag)
 e.textContent=text
 parent.append(e)
 return e
}
const line=(tag,text)=>add(play,tag,text)
function card(parent,c){
 const box=add(parent,'article')
 add(box,'small',({thai:'ไทย',world:'โลก'})[c.topic]+' · '+({history:'ประวัติศาสตร์',invention:'สิ่งประดิษฐ์',culture:'วัฒนธรรม',discovery:'การค้นพบ'})[c.kind])
 add(box,'strong',c.title)
 if(c.year)add(box,'p','ค.ศ. '+c.year+' · '+c.fact)
 return box
}
function form(s){
 const f=line('form',''),mode=s.mode,inputs=[]
 f.autocomplete='off'
 add(f,'p',({code:'ทาย ค.ศ. ถูกหลักละ 1 ช่อง',closest:'ใกล้สุด +4 คนอื่นคลาดไม่เกิน 5 ปี +2',gap:'ห่างกันกี่ปี ใกล้สุด +4',order:'เรียงเก่าไปใหม่ ลากหรือแตะสองใบเพื่อสลับ',ranges:'เลือกช่วงปีให้ครบทุกใบ',duel:'ทายปีให้ตรงเพื่อเดิน 6 ช่อง'})[mode])
 const row=add(f,'div')
 let from=null
 function swap(a,b){
 if(a!==b){
 const marker=document.createTextNode('')
 a.replaceWith(marker);b.replaceWith(a);marker.replaceWith(b)
 }
 from?.classList.remove('picked');from=null
 }
 if(mode==='order')row.className='strip'
 s.cards.forEach((c,i)=>{
 const box=card(row,c)
 box.dataset.id='ABCD'[i]
 box.prepend(box.dataset.id)
 if(mode==='order'){
 box.draggable=true;box.tabIndex=0
 box.onclick=()=>{if(from)swap(from,box);else{from=box;box.classList.add('picked')}}
 box.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();box.click()}}
 box.ondragstart=e=>{from?.classList.remove('picked');from=box;e.dataTransfer.setData('text/plain',box.dataset.id)}
 box.ondragover=e=>e.preventDefault()
 box.ondrop=e=>{e.preventDefault();if(from)swap(from,box)}
 }else if(mode==='ranges'){
 const select=add(box,'select')
 select.required=true
 select.add(new Option('เลือกช่วงปี',''))
 const starts=[1000,1400,1600,1800,1870,1914,1946,1970,1990,2010]
 starts.forEach((y,j)=>select.add(new Option(j+' · '+y+'–'+((starts[j+1]??2027)-1),j)))
 inputs.push(select)
 }
 })
 if(!['ranges','order'].includes(mode)){
 const input=add(f,'input')
 input.required=true;input.inputMode='numeric';input.maxLength=4
 input.pattern=mode==='gap'?'[0-9]{1,4}':'[0-9]{4}'
 input.placeholder=mode==='gap'?'จำนวนปี':'ค.ศ. 4 หลัก'
 inputs.push(input)
 }
 add(f,'button','ส่งคำตอบ')
 f.onsubmit=e=>{
 e.preventDefault()
 const value=mode==='order'?[...row.children].map(b=>b.dataset.id).join(''):inputs.map(i=>i.value).join('')
 call('submit',{value,n:s.n,turn:s.turn})
 }
}
function render(s){
 const id=[s.phase,s.n,s.turn,s.sent].join('/')
 if(play.dataset.id===id&&['answer','duel'].includes(s.phase)){
 $('#count').textContent='ส่งแล้ว '+s.count+'/'+s.players.length
 return
 }
 play.dataset.id=id;play.replaceChildren()
 const name=i=>s.players.find(p=>p.seat===i).name
 const host=s.players.find(p=>p.host)
 const phase=s.phase
 line('small','ห้อง '+s.code+' · '+name(s.me)+' · รอบ '+s.n)
 line('h1',({lobby:'ห้องรอ · '+s.players.length+'/8',waiting:'รอผู้เล่นกลับมา',reveal:'เฉลย · '+games[s.mode],finish:'ชนะ · '+winners(s.players).map(p=>p.name).join(' และ ')})[phase]??games[s.mode])
 if(['lobby','finish'].includes(phase)&&host.seat===s.me){
 const start=line('button',phase==='finish'?'เล่นอีกครั้ง':'เริ่มเกม · ขั้นต่ำ 4 คน')
 start.disabled=s.players.length<4
 start.onclick=()=>call('start',{n:s.n})
 }
 if(['answer','duel'].includes(phase)){
 line('small','ส่งแล้ว '+s.count+'/'+s.players.length).id='count'
 if(phase==='duel'){
 $('#count').hidden=true
 const seat=active(s.queue,s.turn)
 line('h3','ตาของ '+name(seat)+' · '+s.queue.map(name).join(' → '))
 line('p',s.hint??'ทายครั้งละ 10 วินาที')
 if(seat===s.me)form(s);else card(play,s.cards[0])
 }else if(!s.sent)form(s)
 else line('p','รับคำตอบแล้ว รอเฉลย')
 }
 if(s.results){
 line('h3','คำตอบ '+s.results.key)
 s.cards.forEach((c,i)=>card(play,{...c,title:'ABCD'[i]+' · '+c.title}))
 for(const b of s.results.scores)line('div',name(b.seat)+' · '+(b.val??'—')+' · +'+b.pts)
 }
 const pos=leader(s.players)
 line('h3','กระดาน · ผู้นำช่อง '+pos+' / 40')
 for(const p of [...s.players].sort((a,b)=>b.pos-a.pos)){
 const a=line('article',p.name+(p.host?' ★':'')+(p.online?'':' (ออฟไลน์)')+' · '+p.pos+' · เหลือ '+Math.max(0,40-p.pos))
 const bar=add(a,'progress');bar.max=40;bar.value=p.pos
 }
 line('small',Array.from({length:7},(_,i)=>5*(i+1)+' '+games[square(5*(i+1))]).join(' · ')+' · ช่องอื่นสุ่ม · ดวล 20 และ 30')
}
async function call(action='sync',args={}){
 if(busy){
 if(action==='sync'){again=true;return}
 if(action==='submit'){await new Promise(resolve=>setTimeout(resolve,80));return call(action,args)}
 return
 }
 busy=true
 try{
 if(!db)throw Error('ยังไม่มีไฟล์ vendor/supabase.js')
 const {data,error:err}=await db.auth.getSession()
 if(err)throw err
 if(!data.session){
 if(room)throw Error('ไม่พบ session เดิม')
 const result=await db.auth.signInAnonymously()
 if(result.error)throw result.error
 }
 const t=Date.now()
 const res=await db.rpc('race_api',{action,args:{...args,room}})
 if(res.error)throw res.error
 const s=res.data
 if(s.error)throw Error(s.error)
 offset=Date.parse(s.server_now)-(t+Date.now())/2
 room=s.room;localStorage.setItem(key,room)
 $('#home').hidden=true;$('#leave').hidden=false
 error.textContent=''
 state=s;render(s)
 if(!channel)channel=db.channel('race-'+room).on('postgres_changes',{event:'UPDATE',schema:'public',table:'room_events',filter:'room=eq.'+room},()=>call()).subscribe(status=>{if(status==='SUBSCRIBED')call()})
 }catch(e){error.textContent=e.message}
 finally{busy=false;last=Date.now();if(again){again=false;call()}}
}
for(const action of ['join','create'])$('#'+action).onclick=()=>{
 const name=$('#nick').value.trim(),code=$('#code').value.trim()
 if(!name||action==='join'&&code.length!==6){error.textContent='ตรวจชื่อและรหัสห้อง';return}
 call(action,{name,code,topic:$('#topic').value})
}
$('#leave').onclick=()=>{localStorage.removeItem(key);location.reload()}
if(!db)error.textContent='ยังไม่มีไฟล์ vendor/supabase.js'
else if(room){$('#leave').hidden=false;$('#home').hidden=true;call()}
document.addEventListener('visibilitychange',()=>{if(room&&!document.hidden)call()})
setInterval(()=>{
 if(!room||!db)return
 const left=state?.deadline?Math.max(0,Math.ceil((Date.parse(state.deadline)-Date.now()-offset)/1000)):null
 clock.hidden=left===null
 clock.textContent=left+' วิ'
 if(!busy&&Date.now()-last>(left===0?700:10000))call()
},150)
