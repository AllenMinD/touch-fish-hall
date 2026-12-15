import {useEffect,useState} from 'react';
import {phrases} from '../lib/quick-chat.mjs';

type Entry={id:number;hand:number;actor?:string;action:string;result?:string;kind?:string};
type Rank={name:string;wins:number;mine:boolean};

export function RoomPanels({events,scoreboard,historyFrom,loadOlder}:{
 events:Entry[];scoreboard:Rank[];historyFrom:number;loadOlder:(before:number)=>Promise<Entry[]>
}){
 const [page,setPage]=useState<Entry[]|null>(null);
 const [pending,setPending]=useState(false);
 const [error,setError]=useState('');
 const rows=page??[...events].reverse();
 const last=rows.at(-1);
 async function older(){
   if(!last||pending)return;
   setPending(true);setError('');
   try{setPage(await loadOlder(last.id))}catch{setError('读取失败，请重试')}finally{setPending(false)}
 }
 return <aside className="room-side">
   <section className="console-panel"><h2>步骤记录</h2>
     <ol className="event-feed" tabIndex={0} aria-label="步骤记录，最新在前">
       {rows.map(e=><li key={e.id} className={'event '+(e.kind||'play')}>
         <small>#{e.id}　{e.hand?'第 '+e.hand+' 手':'入桌'}</small>
         <div><strong>{e.actor} </strong>{e.action.replace(/^全下(?=跟注 |至 )/,'梭哈')}</div>
         {e.result&&<p>{e.result}</p>}
       </li>)}
     </ol>
     {(page||last&&last.id>historyFrom)&&<div className="log-nav">{last&&last.id>historyFrom&&<button disabled={pending} onClick={older}>更早记录</button>}{page&&<button onClick={()=>setPage(null)}>回到最新</button>}</div>}
     {error&&<p role="alert">{error}</p>}
   </section>
   <section className="console-panel"><h2>胜场计分板</h2>
     <table className="scores"><thead><tr><th>排名</th><th>玩家</th><th>胜场</th></tr></thead>
     <tbody>{scoreboard.map((r,i)=><tr key={i} className={r.mine?'self':''}><td>{scoreboard.findIndex(e=>e.wins===r.wins)+1}</td><td>{r.name}{r.mine?' · 你':''}</td><td>{r.wins}</td></tr>)}</tbody></table>
   </section>
 </aside>
}
export function QuickChat({busy,send}:{busy:boolean;send:(index:number)=>void}){
 const [open,setOpen]=useState(false);
 return <section className="quick-chat"><div className="chat-top"><button aria-expanded={open} onClick={()=>setOpen(!open)}>快捷对话 {open?'−':'+'}</button>
 </div>
 {open&&<div className="phrase-list">{phrases.map((phrase,i)=><button key={phrase} disabled={busy} onClick={()=>{send(i);setOpen(false)}}>{phrase}</button>)}</div>}</section>
}

export function VoidNotice({room,notice}:{room:number;notice:{id:number;message:string}}){
 const storageKey='seenVoid/'+room;
 const [closed,setClosed]=useState(()=>sessionStorage.getItem(storageKey)===String(notice.id));
 if(closed)return null;
 return <aside className="void-notice" role="alert"><strong>{notice.message}</strong>
   <button aria-label="关闭作废提示" onClick={()=>{sessionStorage.setItem(storageKey,String(notice.id));setClosed(true)}}>×</button>
 </aside>
}

export function SeatBubble({text,remaining}:{text:string;remaining:number}){
 const [visible,setVisible]=useState(true);
 useEffect(()=>{
   const timer=setTimeout(()=>setVisible(false),Math.max(0,remaining));
   return ()=>clearTimeout(timer);
 },[remaining]);
 return visible?<span className="seat-bubble" role="status">{text}</span>:null;
}
