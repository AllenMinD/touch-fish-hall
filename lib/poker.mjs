import {phrases} from './quick-chat.mjs';
export const empty = () => ({seats:Array(6).fill(null), hand:0, dealer:5, street:'等待开局', board:[], events:[], turn:-1, result:[]});
const assert=(v,msg)=>{if(!v) throw Error(msg)};
const live=p=>p?.cards?.length && !p.fold;
const able=p=>live(p)&&p.stack>0;
const next=(s,i,fn)=>{for(let n=1;n<=6;n++){let k=(i+n)%6;if(fn(s.seats[k]))return k}return -1};
function note(s, action, result='', actor='', kind='play') {
 const events = s.events ??= [];
 if(s.log){
   for(const action of s.log) events.push({id:(s.eventId=(s.eventId||0)+1),hand:s.hand,action});
   delete s.log;
 }
 s.eventId=(s.eventId||0)+1;
 events.push({id:s.eventId,hand:s.hand,street:s.street,actor,action,result,kind});
}
const chips = p => '本轮投入 '+p.bet+' · 剩余 '+p.stack;
const cardLabel = n => '23456789TJQKA'[n%13].replace('T','10')+'♠♥♦♣'[Math.floor(n/13)];

const pay=(p,n)=>{n=Math.min(p.stack,n);p.stack-=n;p.bet+=n;p.total+=n};
function shuffle(){
 let a=Array.from({length:52},(_,i)=>i);
 for(let i=51;i>0;i--){let x;do{x=crypto.getRandomValues(new Uint32Array(1))[0]}while(x>=2**32-(2**32%(i+1)));let j=x%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a
}
function five(cards){
 const ranks=cards.map(c=>c%13+2).sort((a,b)=>b-a);
 const groups=[...new Set(ranks)].map(r=>[ranks.filter(v=>v===r).length,r]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
 const flush=cards.every(c=>Math.floor(c/13)===Math.floor(cards[0]/13));
 let straight=0;if(groups.length===5){if(ranks[0]-ranks[4]===4)straight=ranks[0];else if(ranks.join()==='14,5,4,3,2')straight=5}
 const n=groups[0][0], m=groups[1]?.[0];
 const type=straight&&flush?8:n===4?7:n===3&&m===2?6:flush?5:straight?4:n===3?3:n===2&&m===2?2:n===2?1:0;
 const values=[type,...(straight?[straight]:groups.map(g=>g[1]))];while(values.length<6)values.push(0);
 return values.reduce((v,r)=>v*15+r,0)
}
export function score(cards){
 let best=0;for(let i=0;i<7;i++)for(let j=i+1;j<7;j++)best=Math.max(best,five(cards.filter((_,k)=>k!==i&&k!==j)));return best
}
// Decode the evaluator's base-15 digits in tie-break order.
function describe(value){
 const digits=[];
 for(let i=0;i<6;i++){
   digits.unshift(value%15);
   value=Math.floor(value/15);
 }
 const type=digits.shift();
 const ranks=digits.filter(Boolean).map(n=>String(n).replace(/^1[1-4]$/,v=>'JQKA'[Number(v)-11]));
 const [a,b]=ranks;
 const kickers=n=>' · 踢脚 '+ranks.slice(n).join('、');
 switch(type){
   case 8:return a==='A'?'皇家同花顺':a+' 高同花顺';
   case 7:return '四条 '+a+kickers(1);
   case 6:return '葫芦 · 三张 '+a+' 带一对 '+b;
   case 5:return '同花 · '+ranks.join('、');
   case 4:return a+' 高顺子';
   case 3:return '三条 '+a+kickers(1);
   case 2:return '两对 '+a+' 和 '+b+kickers(2);
   case 1:return '一对 '+a+kickers(1);
   default:return '高牌 · '+ranks.join('、');
 }
}

function settle(s){
 s.reasons=[];
 for(const p of s.seats.filter(Boolean))p.ready=false;
 const players=s.seats.filter(p=>p?.total>0), survivors=s.seats.filter(live);let paid=new Map();
 const won=new Set();
 const give=(p,n)=>{p.stack+=n;paid.set(p,(paid.get(p)||0)+n)};
 if(survivors.length===1){s.reasons.push(survivors[0].name+" 获胜 · 其他玩家均已弃牌");won.add(survivors[0]);give(survivors[0],players.reduce((v,p)=>v+p.total,0))}
 else{
 let prev=0;
 for(const level of [...new Set(players.map(p=>p.total))].sort((a,b)=>a-b)){
 const group=players.filter(p=>p.total>=level), pot=(level-prev)*group.length;prev=level;
 const elig=group.filter(live);if(!elig.length){for(const p of group)give(p,pot/group.length);continue}
 if(group.length===1){
   give(group[0],pot);
   s.reasons.push(group[0].name+' 退回未跟注筹码 '+pot);
   continue;
 }
 const scores=elig.map(p=>score([...p.cards,...s.board])),best=Math.max(...scores);
 const winners=elig.filter((_,i)=>scores[i]===best).sort((a,b)=>(s.seats.indexOf(a)-s.dealer+5)%6-(s.seats.indexOf(b)-s.dealer+5)%6);
 const label=s.reasons.length?'边池 '+s.reasons.length:'主池';
 const names=winners.map(p=>p.name).join('、');
 const reason=elig.length===1?'其余竞争者均已弃牌':describe(best);
 const runnerUp=scores.filter(v=>v<best).sort((a,b)=>b-a)[0];
 const comparison=runnerUp?'，胜过'+describe(runnerUp):'';
 s.reasons.push(label+' '+pot+' · '+names+(winners.length>1?' 平分':' 获胜')+' · '+reason+comparison);
 for(const p of winners)won.add(p);
 winners.forEach((p,i)=>give(p,Math.floor(pot/winners.length)+(i<pot%winners.length?1:0)))
 }}
 s.result=[...paid].map(([p,n])=>p.name+' +'+n);s.show=true;s.turn=-1;s.street='已结算';note(s,'本手结算',s.reasons.join(' / '),'','result');
 const scores=s.scores??={};
 for(const p of won){
   scores[p.key]={name:p.name,wins:(scores[p.key]?.wins||0)+1};
   for(const viewer of s.seats){
     if(!viewer?.visitScores)continue;
     const wins=(viewer.visitScores[p.key]?.wins||0)+1;
     viewer.visitScores[p.key]={name:p.name,wins};
   }
 }
 for(const p of players)if(p.stack===0)p.bustHand=s.hand;
 s.seats=s.seats.map(p=>p?.left?null:p)
}
function advance(s,after){
 while(true){
 if(s.seats.filter(live).length<=1){settle(s);return}
 const actors=s.seats.filter(able);
 const idx=next(s,after,p=>able(p)&&((actors.length>1&&p.last==null)||p.bet<s.price));
 if(idx>=0){s.turn=idx;s.deadline=Date.now()+60000;return}
 if(s.board.length===5){settle(s);return}
 s.deck.pop();let n=s.board.length?1:3;while(n--)s.board.push(s.deck.pop());
 s.street=['翻牌','转牌','河牌'][s.board.length-3];s.price=0;s.raise=20;note(s,s.street,s.board.map(cardLabel).join(' '));
 for(const p of s.seats.filter(Boolean)){p.bet=0;p.last=null}after=s.dealer;
 }}
function startHand(s,actor=''){
 s.restartPending=false;
 s.reasons=[];
 for(const p of s.seats.filter(Boolean))p.ready=false;
 s.hand++;s.deck=shuffle();s.board=[];s.result=[];s.show=false;s.street='翻牌前';s.price=20;s.raise=20;
 note(s,actor?'开始发牌':'自动开局','每人两张底牌',actor);
 for(const a of s.seats.filter(Boolean)){if(a.stack===0){a.stack=2000;note(s,'补充筹码','剩余 2000',a.name)}Object.assign(a,{cards:[s.deck.pop(),s.deck.pop()],bet:0,total:0,last:null,fold:false})}
 s.dealer=next(s,s.dealer,Boolean);const sb=s.seats.filter(Boolean).length===2?s.dealer:next(s,s.dealer,Boolean),bb=next(s,sb,Boolean);
 pay(s.seats[sb],10);pay(s.seats[bb],20);note(s,'小盲注 '+s.seats[sb].bet,chips(s.seats[sb]),s.seats[sb].name);note(s,'大盲注 '+s.seats[bb].bet,chips(s.seats[bb]),s.seats[bb].name);advance(s,bb);
}

function startIfReady(s){
 const seated=s.seats.filter(Boolean);
 if(s.street==='已结算'&&seated.length>=2&&seated.every(p=>p.ready))startHand(s);
}

function removeSeats(s, departing, automatic=false){
 const participants=departing.filter(p=>s.turn>=0 && p.cards.length);
 for(const p of departing){
   if(!participants.includes(p))note(s,automatic?'超时离席':'离开牌桌','座位退出',p.name);
   s.seats[s.seats.indexOf(p)]=null;
 }
 if(!participants.length){
   if(!s.seats.some(Boolean)){
     Object.assign(s,{restartPending:false,street:'等待开局',show:false,result:[],board:[],reasons:[]});
   }else startIfReady(s);
   return;
 }
 const message=participants.map(p=>p.name).join('、')+' 玩家被老板 gank 了，离开了牌桌，本局作废';
 note(s,message,'本手下注已退回','', 'void');
 s.lastVoid={id:s.eventId,message};
 for(const p of s.seats.filter(Boolean)){
   p.stack+=p.total;
   Object.assign(p,{cards:[],total:0,bet:0,last:null,fold:false});
 }
 // A room upgraded during a hand can still contain legacy departed seats.
 s.seats=s.seats.map(p=>p?.left?null:p);
 Object.assign(s,{turn:-1,street:'等待开局',deck:[],board:[],result:[],show:false,deadline:0,price:0,raise:20});
 s.restartPending=s.seats.some(Boolean);
 if(s.seats.filter(Boolean).length>=2)startHand(s);
}

function beginVisit(s,p,visitId){
 delete p.bustHand;
 p.visitId=visitId;
 p.visitScores={};
 p.historyFrom=s.eventId;
 p.hiddenHand=s.turn<0?s.hand:null;
}

export function act(s,key,b,automatic=false){
 const i=s.seats.findIndex(p=>p?.key===key),p=s.seats[i];
 if(b.type==='join'){
 const visitId=typeof b.visitId==='string'?b.visitId.slice(0,64):null;
 if(i>=0){
   assert(!p.left,'本手结束后可重新入座');
   if(visitId&&visitId!==p.visitId){
     note(s,'重新进入牌桌','座位 '+(i+1),p.name);
     beginVisit(s,p,visitId);
   }
   p.seen=Date.now();
   return
 }
 const k=s.seats.indexOf(null);assert(k>=0,'本桌已满');s.seats[k]={key,name:String(b.name||'牌友').trim().slice(0,12)||'牌友',stack:2000,bet:0,total:0,cards:[],seen:Date.now()};note(s,s.turn>=0?'入座观战':'入座','座位 '+(k+1)+(s.turn>=0?' · 下一手参赛':' · 筹码 2000'),s.seats[k].name);
 beginVisit(s,s.seats[k],visitId);
 if(s.restartPending&&s.seats.filter(Boolean).length>=2)startHand(s);
 return}
 assert(p&&!p.left,'请先入座');if(!automatic)p.seen=Date.now();
 if(b.type==='pulse')return;
 if(b.type==='chat'){
 assert(Number.isInteger(b.phrase)&&phrases[b.phrase]!==undefined,'请选择列表中的快捷对话');
 const text=phrases[b.phrase];
 note(s,'快捷对话',text,p.name,'chat');
 p.bubble={id:s.eventId,text,expiresAt:Date.now()+5000};
 return
 }
 if(b.type==='leave'){removeSeats(s,[p],automatic);return}
 if(b.type==='ready'||(b.type==='start'&&s.street==='已结算')){
   assert(s.street==='已结算'&&b.hand===s.hand,'牌局已更新');
   if(p.ready)return;
   p.ready=true;
   note(s,'已准备','等待下一手',p.name);
   startIfReady(s);
   return
 }
 if(b.type==='start'){
 assert(s.turn<0,'本手已开局');assert(s.seats.filter(Boolean).length>=2,'至少需要两位玩家');
 startHand(s,p.name);return}
 assert(p.cards.length,'正在观战，下一手参赛');assert(b.hand===s.hand && b.step===s.step,'牌局已更新');assert(i===s.turn,'请等待你的回合');
 const owe=s.price-p.bet;
 if(b.type==='fold'){p.fold=true;note(s,automatic?'超时弃牌':'弃牌','退出本手 · 剩余 '+p.stack,p.name)}
 else if(b.type==='call'){const wager=Math.min(p.stack,owe);pay(p,wager);note(s,owe?(p.stack===0?'梭哈跟注 ':'跟注 ')+wager:(automatic?'超时过牌':'过牌'),chips(p),p.name);p.last=s.price}
 else if(b.type==='raise'){
 const t=Number(b.amount);assert(Number.isSafeInteger(t)&&t>s.price&&t<=p.stack+p.bet,'加注金额无效');
 assert(s.seats.some(a=>a!==p&&able(a)),'其他玩家均已梭哈');
 assert(p.last==null||s.price-p.last>=s.raise,'本轮加注尚未重新开放');
 const delta=t-s.price;assert(delta>=s.raise||t===p.stack+p.bet,'未达到最小加注额');if(delta>=s.raise)s.raise=delta;
 pay(p,t-p.bet);s.price=t;p.last=t;note(s,(p.stack===0?'梭哈至 ':'加注至 ')+t,chips(p),p.name)}
 else throw Error('无效操作');
 s.step=(s.step||0)+1;advance(s,i)
}
export function expire(s,now){
 let changed=false;
 const absent=s.seats.filter(p=>p&&!p.left&&now-p.seen>150000);
 if(absent.length){removeSeats(s,absent,true);changed=true}
 if(s.turn>=0&&s.deadline<now){const p=s.seats[s.turn];act(s,p.key,{type:p.bet===s.price?'call':'fold',hand:s.hand,step:s.step},true);changed=true}
 return changed
}
export function view(s,key){
 const {deck,scores={},log,lastVoid,...rest}=s;
 const me=s.seats.find(p=>p?.key===key&&!p.left);
 const historyFrom=me?(me.historyFrom||1):(s.eventId||0)+1;
 // Existing sessions retain their original score history until their next entry.
 const visibleScores=me?(me.visitScores??scores):{};
 const awaitingReady=s.street==='已结算';
 const hideSettlement=s.turn<0&&(!me||me.hiddenHand===s.hand);
 const ranking=new Map(Object.entries(visibleScores));
 for(const p of s.seats.filter(Boolean))ranking.set(p.key,{name:p.name,wins:visibleScores[p.key]?.wins||0});
 const scoreboard=[...ranking].map(([id,entry])=>({...entry,mine:id===key})).sort((a,b)=>b.wins-a.wins||a.name.localeCompare(b.name));
 const events=me?(s.events??(log||[]).map((action,i)=>({id:i+1,hand:s.hand,action}))).filter(e=>e.id>=historyFrom):[];
 const seats=s.seats.map(p=>{
   if(!p)return null;
   const {key:secret,cards,seen,visitId,visitScores,hiddenHand,bubble,...pub}=p;
   if(me&&bubble?.id>=historyFrom&&bubble.expiresAt>Date.now())pub.bubble=bubble;
   if(hideSettlement)return {...pub,mine:secret===key,cards:[],bet:0,total:0,fold:false,bustHand:null,spectating:false};
   return {...pub,spectating:s.turn>=0&&!cards.length,mine:secret===key,cards:secret===key||(awaitingReady&&me)?cards:cards.map(()=>-1)};
 });
 const waiting=hideSettlement?{board:[],result:[],reasons:[],show:false,street:'等待开局',dealer:-1}:{};
 return {...rest,...waiting,awaitingReady,historyFrom,voidNotice:me&&lastVoid?.id>=historyFrom?lastVoid:null,log:events.slice(-6).map(e=>[e.actor,e.action,e.result].filter(Boolean).join(' ')),events,scoreboard,seats};
}
