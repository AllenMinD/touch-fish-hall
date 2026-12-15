'use client';
import {useEffect,useState,useRef} from 'react';
import {boat,scene} from './art';
import {RoomPanels,QuickChat,VoidNotice,SeatBubble} from './room-panels';
const names=Array.from({length:6},(_,i)=>'Table '+(i+1));
const colors=['#a5d7b0','#f4ad79','#a3ccef','#c8d68b','#cbc6e7','#f2be88'];
const num=(i:number)=>String(i).padStart(2,'0');
function card(n:number){return n<0?'░░':'23456789TJQKA'[n%13].replace('T','10')+'♠♥♦♣'[Math.floor(n/13)]}
function Cards({cards}:{cards:number[]}){return <span className="cards">{cards.map((c,i)=><b key={i} className={c<0?'back':[1,2].includes(Math.floor(c/13))?'red':''}>{card(c)}</b>)}</span>}
function TurnTimer({endsAt}:{endsAt:number}){
 const secondsLeft=()=>Math.max(0,Math.ceil((endsAt-performance.now())/1000));
 const [seconds,setSeconds]=useState(secondsLeft);
 useEffect(()=>{
   let timeout:ReturnType<typeof setTimeout>;
   function tick(){
     clearTimeout(timeout);
     const remaining=endsAt-performance.now();
     setSeconds(Math.max(0,Math.ceil(remaining/1000)));
     if(remaining>0)timeout=setTimeout(tick,Math.ceil(remaining%1000)||1000);
   }
   tick();
   document.addEventListener('visibilitychange',tick);
   return ()=>{clearTimeout(timeout);document.removeEventListener('visibilitychange',tick)};
 },[endsAt]);
 return <span role="timer" aria-label="行动剩余时间" className={'turn-timer'+(seconds<=10?' urgent':'')}>{seconds} 秒</span>
}
export default function Home(){
 const [list,setList]=useState<any[]>([]),[id,setId]=useState(0),[game,setGame]=useState<any>(null),[name,setName]=useState(''),[modal,setModal]=useState(''),[dest,setDest]=useState(1),[filter,setFilter]=useState(false),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[amount,setAmount]=useState(''),[online,setOnline]=useState(false);
 const visitId=useRef('');
 const key=useRef(''),lock=useRef(false),seq=useRef(0),current=useRef(0),dialog=useRef<HTMLDialogElement>(null);
 async function api(type:string,room=0,extra:any={}){
 const r=await fetch('/api/poker',{method:'POST',headers:{'Content-Type':'application/json','X-Player':key.current},body:JSON.stringify({type,id:room,...extra})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'连接失败');
 if(data.turn>=0 && Number.isFinite(data.deadline)&&Number.isFinite(data.serverNow)){
   data.turnEndsAt=performance.now()+data.deadline-data.serverNow;
 }
 return data}
 useEffect(()=>{key.current=localStorage.riverPlayer||crypto.randomUUID();localStorage.riverPlayer=key.current;setName(localStorage.riverName||('牌友'+key.current.slice(0,4)));const saved=Number(sessionStorage.riverSeat);if(saved>0&&saved<7){current.current=saved;setId(saved)}},[]);
 useEffect(()=>{let alive=true,t:any;async function tick(){const n=seq.current;try{if(!lock.current){let data=await api(id?'pulse':'list',id);if(alive&&n===seq.current&&!lock.current&&id===current.current){setOnline(true);if(id){setGame(data);if(!data.seats.some((p:any)=>p?.mine&&!p.left)){switchRoom(0)}}else setList(data)}}}catch{if(alive)setOnline(false)}finally{if(alive)t=setTimeout(tick,id?1100:4000)}}tick();return()=>{alive=false;clearTimeout(t)}},[id]);
 useEffect(()=>{if(modal)dialog.current?.showModal();else dialog.current?.close()},[modal]);
 function switchRoom(n:number){seq.current++;current.current=n;sessionStorage.riverSeat=String(n);setId(n);if(!n)setGame(null)}
 async function run(type:string,room=id,extra:any={}){if(lock.current)return;lock.current=true;seq.current++;setBusy(true);setMsg('');
 try{const g=await api(type,room,{hand:game?.hand,step:game?.step,...extra});setOnline(true);if(type==='leave'){switchRoom(0)}else{setGame(g);switchRoom(room)}setModal('');if(type==='join')localStorage.riverName=name.trim();if(type!=='chat')setAmount('')}catch(e:any){setMsg(e.message)}finally{lock.current=false;setBusy(false)}}
 function enter(n:number){visitId.current=crypto.randomUUID();setMsg('');setDest(n);setModal('join')}
 const me=game?.seats.find((p:any)=>p?.mine),myTurn=game?.seats[game.turn]?.mine,owe=me?Math.max(0,game.price-me.bet):0;
 const [dismissed,setDismissed]=useState('');
 const bustId=me?.bustHand?id+'/'+me.bustHand:'';
 useEffect(()=>{if(bustId)setDismissed(sessionStorage.getItem('dismissedBust/'+id)||'')},[id,bustId]);
 const available=list.map((r,i)=>({...r,i})).filter(r=>r.count<6).sort((a,b)=>Number(b.mine)-Number(a.mine)||Number(a.active)-Number(b.active)||b.count-a.count);
 return <><header><div className="bar"><div className="brand"><b aria-hidden="true" className="mark">&gt;_</b> TouchFishHall</div><button className="rules" onClick={()=>setModal('rules')}>[ ? ]　游戏规则</button></div></header><main>
 {!id?<><section className="hero"><div className="hcopy"><small>~/games/poker &nbsp; $ lobby</small><h1>TouchFishHall<span aria-hidden="true">_</span></h1><p>无限注德州扑克 · 6 人牌桌 · 虚拟筹码</p><button className="primary" disabled={!available.length} onClick={()=>enter(available[0].i+1)}>▶　快速入座</button></div><pre className="boat" aria-hidden="true">{boat}</pre></section>
 <div className="sectionhead"><div><small className="eyebrow">/ TABLE DIRECTORY</small><h2>牌桌列表 <em>06</em></h2></div><div className="filters"><button aria-pressed={!filter} onClick={()=>setFilter(false)}>全部牌桌</button><button aria-pressed={filter} onClick={()=>setFilter(true)}>有空位</button></div></div>
 <div className="grid">{names.map((n,i)=>{const r=list[i];if(filter&&(!r||r.count>=6))return null;return <button className="tile" key={n} disabled={!r||(r.count===6&&!r.mine)} onClick={()=>enter(i+1)}><div className="land" style={{color:colors[i]}}><div className="landtop"><span>NLH / 6-MAX</span><span className="badge">{r?r.active?'● 牌局中':r.count===6?'■ 已满':'◇ 等待中':'同步中'}</span></div><pre aria-hidden="true">{scene(i+1)}</pre></div><div className="tilebody"><div className="line"><h3>{n}</h3><span className="enter">↗</span></div><div className="tilefoot"><span className="meter">{Array.from({length:6},(_,k)=><i key={k} className={k<r?.count?'occ':''}/>)}</span><span>{r?.count??'–'} / 6 席</span></div></div></button>})}</div>{filter&&!available.length&&<p>{list.length?'当前暂无空位':'正在同步牌桌…'}</p>}</>:
 <section className="room"><div className="sectionhead"><div><small className="eyebrow">/ NO-LIMIT HOLD’EM</small><h1>{names[id-1]}</h1></div><button onClick={()=>setModal('leave')}>离开牌桌</button></div>{game&&<div className="room-layout"><div className="room-main">
 {game.voidNotice&&<VoidNotice key={id+'/'+game.voidNotice.id} room={id} notice={game.voidNotice}/>}
 {bustId&&dismissed!==bustId&&<div className="loss-notice" role="alert"><span>你输了。他们只是走了狗屎运，下次一定赢回来。</span><button aria-label="关闭输光提示" onClick={()=>{sessionStorage.setItem('dismissedBust/'+id,bustId);setDismissed(bustId)}}>×</button></div>}
 <div className="felt"><div className="feltmeta">HAND_{num(game.hand)}　 ·　 {game.street}　 ·　 盲注 10 / 20</div><div className="seats">{game.seats.map((p:any,i:number)=><div key={i} className={'seat '+(game.turn===i?'active':'')}><small>SEAT_{num(i+1)} {game.hand>0&&game.dealer===i?' [D]':''}</small><div className="seat-name">{p?.bubble&&<SeatBubble key={p.bubble.id} text={p.bubble.text} remaining={p.bubble.expiresAt-game.serverNow}/>}<strong>{p?(p.name+(p.mine?' · 你':'')):'[ 空位 ]'}</strong></div>{p&&<><span>筹码 {p.stack}　投入 {p.bet}</span><Cards cards={p.cards}/><small>{p.left?'已离席':game.awaitingReady?<span className={p.ready?'good':''}>{p.fold?'已弃牌 · ':''}{p.ready?'已准备':'未准备'}</span>:p.spectating?'观战中':p.fold?'已弃牌':!p.cards.length?'等待发牌':p.stack===0?'梭哈':game.turn===i?<>正在行动 {Number.isFinite(game.turnEndsAt)&&<TurnTimer key={game.deadline} endsAt={game.turnEndsAt}/>}</>:''}</small></>}</div>)}</div><div className="board"><small>COMMUNITY / 公共牌</small><Cards cards={game.board}/>{!game.board.length&&!game.result.length&&<span>— 等待公共牌 —</span>}<strong>{game.turn>=0?'底池 '+game.seats.reduce((a:number,p:any)=>a+(p?.total||0),0):game.result.join(' · ')}</strong>
 {game.reasons?.map((reason:string,i:number)=><div className="win-reason" key={i}>{reason}</div>)}
 </div></div><div className="actions">{game.awaitingReady?<><b>已准备 {game.seats.filter((p:any)=>p?.ready).length} / {game.seats.filter(Boolean).length}</b>
 <button className="primary" disabled={busy||me?.ready} onClick={()=>run('ready')}>{me?.ready?'已准备':'准备下一手'}</button>
 <span>{game.seats.filter(Boolean).length<2?'等待另一位玩家入座':'全员准备后自动发牌'}</span></>:game.turn<0?<><b>{game.seats.filter(Boolean).length<2?'等待另一位玩家入座':game.street}</b><button className="primary" disabled={busy||game.seats.filter(Boolean).length<2} onClick={()=>run('start')}>{game.hand?'开始下一手':'开始发牌'}</button></>:me?.spectating?<b>观战中 · 下一手自动参赛</b>:myTurn?<><b>轮到你行动</b><button disabled={busy} onClick={()=>run('fold')}>弃牌</button><button className="primary" disabled={busy} onClick={()=>run('call')}>{owe?'跟注 '+Math.min(owe,me.stack):'过牌'}</button>{me.stack>owe&&game.seats.some((p:any)=>p&&!p.mine&&p.cards.length&&!p.fold&&p.stack>0)&&(me.last==null||game.price-me.last>=game.raise)&&<><input type="number" aria-label="加注至" placeholder={String(Math.min(me.bet+me.stack,game.price+game.raise))} value={amount} onChange={e=>setAmount(e.target.value)}/><button disabled={busy} onClick={()=>run('raise',id,{amount:Number(amount||Math.min(me.bet+me.stack,game.price+game.raise))})}>加注至</button><button disabled={busy} onClick={()=>run('raise',id,{amount:me.bet+me.stack})}>梭哈</button></>}</>:<b>等待 {game.seats[game.turn]?.name} 行动</b>}</div><QuickChat busy={busy} send={phrase=>run('chat',id,{phrase})}/></div>
 <RoomPanels key={id+'/'+game.historyFrom} historyFrom={game.historyFrom} events={game.events} scoreboard={game.scoreboard} loadOlder={before=>api('history',id,{before})}/></div>}</section>}
 {msg&&!modal&&<p role="alert">{msg}</p>}<footer><span className={online?'good':''}>●　{online?'服务器已连接':'正在连接服务器'}</span><span>TouchFishHall　 /　 ♠ ♥ ♣ ♦</span></footer></main>
 <dialog ref={dialog} onCancel={()=>setModal('')}><div className="modalhead"><small>TouchFishHall / {modal==='rules'?'RULEBOOK':'TABLE'}</small><button aria-label="关闭" onClick={()=>setModal('')}>×</button></div>{modal==='rules'?<><h2>游戏规则</h2><p>2–6 人无限注德州扑克。入座领取 2,000 虚拟筹码，大小盲注为 20 / 10。筹码仅用于游戏。</p><p>每人两张底牌。依次进行翻牌前、翻牌、转牌、河牌四轮下注。可弃牌、过牌、跟注、加注或梭哈。加注金额表示本轮累计投入。</p><p>摊牌时，从两张底牌与五张公共牌中选出最强的五张。牌型从高到低为同花顺、四条、葫芦、同花、顺子、三条、两对、一对、高牌。同牌型比较点数，完全相同则平分。</p><p>本桌按胜场排名。每手赢得主池或边池计一胜，平分底池的赢家各计一胜，同一手最多计一胜。梭哈按投入划分边池。行动限时 60 秒，超时自动过牌或弃牌。结算时亮出所有参赛者的底牌，包括已弃牌者。中途入座先观战，所有在座玩家准备后自动发下一手。参赛玩家中途离席，本手作废并退回下注，满两人自动重开。筹码用尽会在下手开局补充。</p></>:modal==='join'?<form onSubmit={e=>{e.preventDefault();run('join',dest,{name,visitId:visitId.current})}}><h2>入座 · {names[dest-1]}</h2><label>玩家昵称<input required maxLength={12} value={name} onChange={e=>setName(e.target.value)}/></label><p>起始筹码 2,000　 /　 盲注 10 / 20</p><button className="primary" disabled={busy||!name.trim()}>确认入座</button></form>:<><h2>离开牌桌？</h2><p>{game?.turn>=0&&!me?.spectating?'离席将使本局作废，并退回本手下注。余下至少两人时，牌桌会自动开始下一局。':'确认后将退出座位。'}</p><button disabled={busy} onClick={()=>run('leave')}>确认离开</button></>}{msg&&<p role="alert">{msg}</p>}</dialog></>
}
