import {env} from 'cloudflare:workers';
import {act,empty,expire,view} from '../../../lib/poker.mjs';
export const dynamic='force-dynamic';
type Row={id:number,version:number,state:string};
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
async function room(id:number,key:string,b:any,initial?:Row|null){
 const db=env.DB!;
 for(let retry=0;retry<8;retry++){
 const row=retry===0&&initial!==undefined?initial:await db.prepare('SELECT * FROM poker_tables WHERE id=?').bind(id).first<Row>();
 const state=row?JSON.parse(row.state):empty();
 const previousEvent = state.eventId || 0;
 let write=expire(state,Date.now());
 if(b){const me=state.seats.find((p:any)=>p?.key===key);
 if(b.type!=='pulse'||(me&&!me.left&&Date.now()-me.seen>20000)){act(state,key,b);write=true}}
 if(write){
 const additions=(state.events||[]).filter((event:{id:number})=>event.id>previousEvent);
 if(state.events)state.events=state.events.slice(-40);
 const data=JSON.stringify(state);
 const update=row?db.prepare('UPDATE poker_tables SET state=?, version=version+1 WHERE id=? AND version=?').bind(data,id,row.version):db.prepare('INSERT OR IGNORE INTO poker_tables(id,version,state) VALUES(?,1,?)').bind(id,data);
 // Both statements observe one transaction. A losing revision appends no events.
 const archive=db.prepare(`INSERT INTO poker_events(room,sequence,event)
   SELECT ?,json_extract(value,'$.id'),value FROM json_each(?)
   WHERE COALESCE((SELECT version FROM poker_tables WHERE id=?),0)=?`)
   .bind(id,JSON.stringify(additions),id,row?.version||0);
 const res=additions.length?(await db.batch([archive,update]))[1]:await update.run();
 if(!res.meta.changes)continue;
 }
 return view(state,key)
 }throw Error('牌桌繁忙，请重试')
}
export async function POST(req:Request){
 try{const key=req.headers.get('X-Player')||'';if(!/^[a-z0-9-]{35,64}$/i.test(key))return json({error:'无效的玩家身份'},400);
 const b=await req.json();if(b.type==='list'){const rows=(await env.DB!.prepare('SELECT * FROM poker_tables').all<Row>()).results;
 return json(await Promise.all(Array.from({length:6},async(_,i)=>{const s=await room(i+1,key,null,rows.find(r=>r.id===i+1)||null);return {count:s.seats.filter(Boolean).length,active:s.turn>=0,mine:s.seats.some((p:any)=>p?.mine&&!p.left)}})))}
 if(!Number.isInteger(b.id)||b.id<1||b.id>6)return json({error:'无效的牌桌'},400);
 if(b.type==='history'){
   if(!Number.isSafeInteger(b.before)||b.before<1)return json({error:'记录位置无效'},400);
   const page=await env.DB!.prepare(`SELECT event FROM poker_events
     WHERE room=? AND sequence<? AND sequence>=(
       SELECT COALESCE(json_extract(seat.value,'$.historyFrom'),1)
       FROM poker_tables, json_each(poker_tables.state,'$.seats') AS seat
       WHERE poker_tables.id=? AND json_extract(seat.value,'$.key')=?
       AND COALESCE(json_extract(seat.value,'$.left'),0)=0
     ) ORDER BY sequence DESC LIMIT 40`).bind(b.id,b.before,b.id,key).all<{event:string}>();
   return json(page.results.map(row=>JSON.parse(row.event)));
 }
 const snapshot=await room(b.id,key,b);
 return json({...snapshot,serverNow:Date.now()})
 }catch(e){return json({error:e instanceof Error?e.message:'服务器暂时无法连接'},409)}
}
