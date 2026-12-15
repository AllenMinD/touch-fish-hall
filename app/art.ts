// The boat and the table illustrations are typeset as character grids.
export const boat=String.raw`
                 .              .                       +
                        (  )        .        *
            +           (   )  )                     .
                         (  ) ( )
                          ||   ||         |>
                     _____||___||_________|____
              ______/__________________________\____
             /  [#]  [#]  [#]  [#]  [#]  [#]  [#]   \
          __/========================================\__
         /  ::::  ::::  ::::  ::::  ::::     _.-=-._    \
     ___/___________________________________/ /|\ \_____\___
     \:::::::::::::::::::::::::::::::::::::(--(*)--):::::::/
  ~~~ \_____________________________________\_\|/_/_______/ ~~~
 ~  ~~~~~   ~~~~~~~~~~~~~~~~    ~~~~~   ~~~~ '---' ~~~~~~~~~
     ~~~~~~      ~~~~~    ~~~~~~~~~~~      ~~~~~~~~~    ~~
`;
const hills=(x:number,c:number,w:number,h:number)=>Math.max(0,h-Math.abs(x-c)*h/w);
export function scene(id:number){
 const w=80,h=17,grid=Array.from({length:h},()=>Array<string>(w).fill(' '));
 const put=(x:number,y:number,v:string)=>{for(let j=0;j<v.length;j++)if(grid[y]&&x+j>=0&&x+j<w)grid[y][x+j]=v[j]};
 const rand=(x:number,y:number)=>{let a=Math.sin(x*53.21+y*32.17+id*9.37)*10531;return a-Math.floor(a)};
 for(let y=0;y<12;y++)for(let x=0;x<w;x++)if(rand(x,y)>.975)put(x,y,rand(y,x)>.6?'+':'.');
 const water=(from:number)=>{for(let y=from;y<h;y++)for(let x=0;x<w;x++)if(rand(Math.floor(x/4),y)>.65)put(x,y,'~')};
 if(id===1){water(12);for(let x=0;x<w;x++)for(let y=0;y<12;y++){let m=Math.max(hills(x,10,15,8),hills(x,31,21,5));if(y>=12-m)put(x,y,rand(x,y)>.6?'/':':')}
 ;['       |','      /|','     //|\\','    ///| \\','   ////|  \\','  /////|___\\',' ______|_______',' \\___________/'].forEach((v,i)=>put(47,4+i,v))}
 if(id===2||id===5){for(let x=0;x<w;x++){let peaks=id===2?[[5,18,7],[26,22,12],[47,19,8],[69,24,10]]:[[5,14,5],[23,19,9],[40,19,13],[60,20,7],[77,18,10]];let m=Math.max(...peaks.map(([c,w,h])=>hills(x,c,w,h)));for(let y=Math.ceil(16-m);y<h;y++)put(x,y,y===Math.ceil(16-m)?'^':rand(x,y)>.57?'/':rand(x>>1,y)>.6?':':'.')}
 if(id===2){put(64,2,' .---.');put(64,3,'(:::::)');put(64,4," '---'")}}
 if(id===3){water(13);for(let k=0;k<13;k++){let x=k*7-3,t=3+Math.floor(rand(k,1)*8);for(let y=t;y<14;y++)put(x,y,y===t?'+----+':y%2===0?'|# # |':'| : :|')}}
 if(id===4){for(let k=0;k<17;k++){let x=k*5-1,t=Math.floor(rand(k,2)*8)+2;for(let j=0;j<5;j++)put(x-j,t+j,'/'+':'.repeat(j*2)+'\\');put(x,t+5,'||')}water(14)}
 if(id===6){water(13);for(let x=0;x<w;x++){let c=x<38?16:60;let y=Math.round(4+5*(1-Math.min(1,Math.abs((x-c)/22)))**0.65);put(x,12,'=');put(x,y,'-');if(x%4===0)for(let j=y+1;j<12;j++)put(x,j,'|')}for(const x of [2,38,76])for(let y=2;y<16;y++)put(x,y,'||')}
 return grid.map(row=>row.join('')).join('\n')
}
