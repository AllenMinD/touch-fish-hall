export const empty = () => ({seats:Array(6).fill(null), hand:0, dealer:5, street:'等待开局', board:[], log:[], turn:-1, result:[]});
const assert=(v,msg)=>{if(!v) throw Error(msg)};
const live=p=>p?.cards?.length && !p.fold;
const able=p=>live(p)&&p.stack>0;
const next=(s,i,fn)=>{for(let n=1;n<=6;n++){let k=(i+n)%6;if(fn(s.seats[k]))return k}return -1};
const note=(s,t)=>{s.log=[...s.log,t].slice(-24)};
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
function settle(s){
 const players=s.seats.filter(p=>p?.total>0), survivors=s.seats.filter(live);let paid=new Map();
 const give=(p,n)=>{p.stack+=n;paid.set(p,(paid.get(p)||0)+n)};
 if(survivors.length===1)give(survivors[0],players.reduce((v,p)=>v+p.total,0));
 else{
 let prev=0;
 for(const level of [...new Set(players.map(p=>p.total))].sort((a,b)=>a-b)){
 const group=players.filter(p=>p.total>=level), pot=(level-prev)*group.length;prev=level;
 const elig=group.filter(live);if(!elig.length){for(const p of group)give(p,pot/group.length);continue}
 const scores=elig.map(p=>score([...p.cards,...s.board])),best=Math.max(...scores);
 const winners=elig.filter((_,i)=>scores[i]===best).sort((a,b)=>(s.seats.indexOf(a)-s.dealer+5)%6-(s.seats.indexOf(b)-s.dealer+5)%6);
 winners.forEach((p,i)=>give(p,Math.floor(pot/winners.length)+(i<pot%winners.length?1:0)))
 }}
 s.result=[...paid].map(([p,n])=>p.name+' +'+n);s.show=survivors.length>1;s.turn=-1;s.street='已结算';note(s,s.result.join(' · '));s.seats=s.seats.map(p=>p?.left?null:p)
}
function advance(s,after){
 while(true){
 if(s.seats.filter(live).length<=1){settle(s);return}
 const actors=s.seats.filter(able);
 const idx=next(s,after,p=>able(p)&&((actors.length>1&&p.last==null)||p.bet<s.price));
 if(idx>=0){s.turn=idx;s.deadline=Date.now()+60000;return}
 if(s.board.length===5){settle(s);return}
 s.deck.pop();let n=s.board.length?1:3;while(n--)s.board.push(s.deck.pop());
 s.street=['翻牌','转牌','河牌'][s.board.length-3];s.price=0;s.raise=20;
 for(const p of s.seats.filter(Boolean)){p.bet=0;p.last=null}after=s.dealer;
 }}
export function act(s,key,b){
 const i=s.seats.findIndex(p=>p?.key===key),p=s.seats[i];
 if(b.type==='join'){
 if(i>=0){assert(!p.left,'本手结束后可重新入座');return}
 const k=s.seats.indexOf(null);assert(k>=0,'本桌已满');s.seats[k]={key,name:String(b.name||'牌友').trim().slice(0,12)||'牌友',stack:2000,bet:0,total:0,cards:[],seen:Date.now()};return}
 assert(p&&!p.left,'请先入座');p.seen=Date.now();
 if(b.type==='pulse')return;
 if(b.type==='leave'){if(s.turn>=0&&p.cards.length){p.left=true;if(p.stack>0)p.fold=true;if(i===s.turn||s.seats.filter(live).length===1)advance(s,(s.turn+5)%6)}else s.seats[i]=null;return}
 if(b.type==='start'){
 assert(s.turn<0,'本手已开局');assert(s.seats.filter(Boolean).length>=2,'至少需要两位玩家');
 s.hand++;s.deck=shuffle();s.board=[];s.result=[];s.show=false;s.log=[];s.street='翻牌前';s.price=20;s.raise=20;
 for(const a of s.seats.filter(Boolean)){if(a.stack===0)a.stack=2000;Object.assign(a,{cards:[s.deck.pop(),s.deck.pop()],bet:0,total:0,last:null,fold:false})}
 s.dealer=next(s,s.dealer,Boolean);const sb=s.seats.filter(Boolean).length===2?s.dealer:next(s,s.dealer,Boolean),bb=next(s,sb,Boolean);
 pay(s.seats[sb],10);pay(s.seats[bb],20);note(s,'盲注 10 / 20');advance(s,bb);return}
 assert(b.hand===s.hand && b.step===s.step,'牌局已更新');assert(i===s.turn,'请等待你的回合');
 const owe=s.price-p.bet;
 if(b.type==='fold'){p.fold=true;note(s,p.name+' 弃牌')}
 else if(b.type==='call'){pay(p,owe);note(s,p.name+(owe?' 跟注 '+p.bet:' 过牌'));p.last=s.price}
 else if(b.type==='raise'){
 const t=Number(b.amount);assert(Number.isSafeInteger(t)&&t>s.price&&t<=p.stack+p.bet,'加注金额无效');
 assert(s.seats.some(a=>a!==p&&able(a)),'其他玩家均已全下');
 assert(p.last==null||s.price-p.last>=s.raise,'本轮加注尚未重新开放');
 const delta=t-s.price;assert(delta>=s.raise||t===p.stack+p.bet,'未达到最小加注额');if(delta>=s.raise)s.raise=delta;
 pay(p,t-p.bet);s.price=t;p.last=t;note(s,p.name+' 加至 '+t)}
 else throw Error('无效操作');
 s.step=(s.step||0)+1;advance(s,i)
}
export function expire(s,now){
 let changed=false;
 if(s.turn>=0&&s.deadline<now){const p=s.seats[s.turn];act(s,p.key,{type:p.bet===s.price?'call':'fold',hand:s.hand,step:s.step});changed=true}
 for(const p of [...s.seats])if(p&&!p.left&&now-p.seen>150000){act(s,p.key,{type:'leave'});changed=true}
 return changed
}
export function view(s,key){
 const {deck,...rest}=s;
 return {...rest,seats:s.seats.map(p=>{if(!p)return null;const {key:secret,cards,seen,...pub}=p;return {...pub,mine:secret===key,cards:secret===key||(s.show&&live(p))?cards:cards.map(()=>-1)}})}
}
