import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './supabase-config.mjs'
import {showLobbyToast,initLobbyShell,setLobbyMode,renderLobbyRoom,resetLobbyRoomCache} from './lobby-ui.mjs'
import {initHome,requireName,getAvatar,getCreateCats,getCreateTpct} from './home.mjs'
import {maybePlayIntro,trackPositions,stopIntro,showBoard} from './intro.mjs'
import {initGameShell,renderGameScreen,resetGameUiCache,updateGameClock} from './game-ui.mjs'
const $=s=>document.querySelector(s)
const play=$('#play'),error=$('.error'),clock=$('output')
const db=window.supabase?.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY)
const key='timeline.room'
let room=localStorage.getItem(key),state,offset=0,busy=false,again=false,channel,last=0
function getClockLeft(){
 return state?.deadline?Math.max(0,Math.ceil((Date.parse(state.deadline)-Date.now()-offset)/1000)):null
}
let editing=null
// While editing a sent answer, show the answer screen again (the server keeps the old answer until a new one is sent).
const view=s=>s&&editing===s.room+":"+s.n&&s.phase==="answer"?{...s,sent:false}:s
function render(s){
 if(editing&&(s.phase!=="answer"||editing!==s.room+":"+s.n))editing=null
 if(s.phase!=="answer")document.getElementById("m3-countdown")?.remove()
 s=view(s)
 const id=[s.phase,s.n,s.turn,s.sent].join('/')
 setLobbyMode(s.phase==='lobby')
 trackPositions(s)
 if(!['answer','duel'].includes(s.phase))stopIntro()
 if(s.phase==='lobby'){
  resetGameUiCache()
  play.dataset.id=id
  renderLobbyRoom(play,s,{onStart:()=>call('start',{n:s.n}),onSettings:args=>call('settings',args)})
  return
 }
 resetLobbyRoomCache()
 play.dataset.id=id
 renderGameScreen(play,s,{
  onSubmit:value=>{editing=null;return call('submit',{value,n:s.n,turn:s.turn})},
  onStart:()=>call('relobby')
 })
 updateGameClock(getClockLeft(),s)
 if(s.deadline)maybePlayIntro(s,Date.parse(s.deadline)-Date.now()-offset)
}
let leaving=false
function goHome(){
 if(localStorage.getItem(key)===room)localStorage.removeItem(key)
 room=null
 again=false
 location.reload()
}
async function call(action='sync',args={}){
 if(leaving&&action!=='leave')return
 if(busy){
 if(action==='sync'){again=true;return}
 if(action==='submit'||action==='leave'){await new Promise(resolve=>setTimeout(resolve,80));return call(action,args)}
 return
 }
 busy=true
 try{
 if(!db)throw Error('ยังไม่มีไฟล์ vendor/supabase.js')
 const {data,error:err}=await db.auth.getSession()
 if(err)throw err
 if(!data.session){
 if(room)return goHome()
 const result=await db.auth.signInAnonymously()
 if(result.error)throw result.error
 }
 const t=Date.now()
 const res=await db.rpc('race_api',{action,args:{...args,room}})
 if(res.error)throw res.error
 const s=res.data
 if(s.gone||s.left)return goHome()
 if(s.error)throw Error(s.error)
 if(action==='leave')throw Error('เซิร์ฟเวอร์ยังไม่รองรับการออกจากห้อง')
 const notices=s.departures?.filter(d=>d.rev>state?.rev)
 if(notices?.length)showLobbyToast(notices.map(d=>d.name+' ออกจากห้อง').join(' • '))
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
 const name=requireName(),code=$('#code').value.trim().toUpperCase()
 if(!name){error.textContent='ตั้งชื่อก่อนเข้าเล่น';return}
 if(action==='join'&&code.length!==6){error.textContent='รหัสห้องต้องมี 6 ตัว';return}
 call(action,{name,code,topic:$('#topic').value,avatar:getAvatar(),...(action==='create'?{cats:getCreateCats(),tpct:String(getCreateTpct())}:{})})
}
$('#leave').onclick=async()=>{
 if(leaving||!room||!window.confirm('ออกจากห้องหรือไม่? หากเริ่มเกมแล้วจะกลับเข้าห้องนี้ไม่ได้'))return
 leaving=true
 try{await call('leave')}
 finally{leaving=false}
}
initLobbyShell()
play.addEventListener("click",e=>{if(e.target.closest("[data-edit-answer]")&&state?.phase==="answer"){editing=state.room+":"+state.n;render(state)}})
$("#btn-board-top").onclick=()=>state&&showBoard(state)
// Dark/light theme, remembered on this device
const applyTheme=dark=>{if(document.documentElement)document.documentElement.dataset.theme=dark?"dark":"light";const b=$("#btn-theme");b.setAttribute("aria-pressed",String(dark));b.innerHTML=dark?'☀️<span class="tb-lbl"> ธีมสว่าง</span>':'🌙<span class="tb-lbl"> ธีมมืด</span>'}
applyTheme(localStorage.getItem("timeline.theme")==="dark")
$("#btn-theme").onclick=()=>{const dark=document.documentElement?.dataset.theme!=="dark";localStorage.setItem("timeline.theme",dark?"dark":"light");applyTheme(dark)}
$("#m3-lb-tab").onclick=()=>document.getElementById("btn-scoreboard-top")?.click()
initHome()
initGameShell()
if(!db)error.textContent='ยังไม่มีไฟล์ vendor/supabase.js'
else if(room){$('#leave').hidden=false;$('#home').hidden=true;call()}
document.addEventListener('visibilitychange',()=>{if(room&&!document.hidden)call()})
setInterval(()=>{
 if(!room||!db)return
 const left=getClockLeft()
 clock.hidden=left===null
 clock.textContent=left+' วิ'
 updateGameClock(left,view(state))
 if(!busy&&Date.now()-last>(left===0?700:10000))call()
},150)
