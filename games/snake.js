gameModules.set('snake',(root,signal)=>{
  const directions={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]};
  root.innerHTML=`
    <div class="score"><span id="score"></span><span id="best"></span></div>
    <div class="arena">
      <canvas width="360" height="360" aria-label="Snake game board"></canvas>
      <div class="banner" role="status"></div>
    </div>
    <p class="hint">Tap, swipe or use the arrow keys.</p>
    <div class="snake-controls">
      <div class="snake-pad" role="group" aria-label="Steer the snake">
        ${Object.keys(directions).map(key=>`
          <button type="button" class="key" data-key="${key}" aria-label="Move ${key.slice(5).toLowerCase()}" aria-keyshortcuts="${key}">
            <svg aria-hidden="true" viewBox="0 0 16 16">
              <path fill="currentColor" d="M6 1h4v2h2v2h2v2h2v2h-5V7h-1v8H6V7H5v2H0V7h2V5h2V3h2z"/>
            </svg>
          </button>`).join('')}
      </div>
      <div class="actions"><button class="game-button">Start</button><button class="game-button secondary">Restart</button></div>
    </div>`;
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const [action,restart]=root.querySelectorAll('.actions button');
  const arrows=root.querySelectorAll('.snake-pad button');
  const banner=root.querySelector('.banner');
  const n=18;
  let snake,food,dir,queue,timer,mode,origin,best=0;
  try{best=Number(localStorage.getItem('playstack-best-snake'))||0}catch{}
  function draw(){
    const score=snake.length-4;
    if(score>best){
      best=score;
      try{localStorage.setItem('playstack-best-snake',best)}catch{}
    }
    root.querySelector('#score').textContent='Score '+score;
    root.querySelector('#best').textContent='Best '+best;
    function block(x,y,w,h,tint){ctx.fillStyle=tint;ctx.fillRect(x,y,w,h)}
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)block(i*20,j*20,20,20,(i+j)%2?'#223255':'#28385c');
    if(food){
      const [x,y]=food.map(v=>v*20);
      block(x+3,y+5,15,12,'#ff4c62');block(x+5,y+3,11,16,'#ff4655');
      block(x+5,y+6,4,4,'#ffbfaf');block(x+10,y,6,4,'#8cdf51');
    }
    snake.forEach(([i,j],k)=>{
      block(i*20+1,j*20+1,18,18,k===0?'#c0f955':'#75d754');
      block(i*20+1,j*20+16,18,3,'#3eb451');
      if(k===0)for(const u of [-1,1]){
        block(i*20+8+dir[0]*4+dir[1]*u*4,j*20+8+dir[1]*4+dir[0]*u*4,4,4,'#16243a');
      }
    });
  }
  function showDirection(){
    for(const button of arrows){
      const [x,y]=directions[button.dataset.key];
      button.classList.toggle('moving',mode==='running'&&x===dir[0]&&y===dir[1]);
    }
  }
  function state(value){
    mode=value;clearTimeout(timer);
    for(const button of arrows)button.disabled=mode!=='ready'&&mode!=='running';
    showDirection();
    banner.textContent={ready:'',running:'',paused:'Paused',over:'Game Over',won:'You win!'}[mode];
    action.textContent={ready:'Start',running:'Pause',paused:'Resume',over:'Play Again',won:'Play Again'}[mode];
    if(mode==='running')schedule();
  }
  function schedule(){timer=setTimeout(tick,Math.max(82,195-(snake.length-4)*5))}
  function tick(){
    if(queue.length){dir=queue.shift();showDirection()}
    const x=snake[0][0]+dir[0],y=snake[0][1]+dir[1];
    const eat=x===food[0]&&y===food[1];
    const body=eat?snake:snake.slice(0,-1);
    if(x<0||y<0||x>=n||y>=n||body.some(p=>p[0]===x&&p[1]===y))return state('over');
    snake=[[x,y],...body];
    if(eat){
      const empty=[];
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        if(!snake.some(([sx,sy])=>sx===i&&sy===j))empty.push([i,j]);
      }
      food=empty[Math.floor(Math.random()*empty.length)];
    }
    draw();
    if(!food)return state('won');
    schedule();
  }
  function reset(){
    snake=[[7,9],[6,9],[5,9],[4,9]];food=[12,9];dir=[1,0];queue=[];
    state('ready');draw();
  }
  function toggle(){
    if(mode==='over'||mode==='won')reset();
    state(mode==='running'?'paused':'running');
  }
  function steer(next){
    if(mode==='over'||mode==='won'||mode==='paused')return;
    // Before the first step, either end of the starting snake can lead.
    if(mode==='ready'&&next[0]===-1){snake.reverse();dir=next;draw()}
    const last=queue.at(-1)||dir;
    if(next[0]===-last[0]&&next[1]===-last[1])return;
    if((next[0]!==last[0]||next[1]!==last[1])&&queue.length<2)queue.push(next);
    if(mode==='ready')state('running');
  }
  for(const button of arrows){
    const turn=()=>steer(directions[button.dataset.key]);
    // Act on press for touch and mouse, with a click fallback for assistive input.
    button.onpointerdown=e=>{if(e.button===0)turn()};
    button.onclick=e=>{if(e.detail===0)turn()};
  }
  document.addEventListener('keydown',e=>{
    if(directions[e.key]){e.preventDefault();steer(directions[e.key])}
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
  },{signal});
  canvas.onpointerdown=e=>{origin=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!origin)return;
    const x=e.clientX-origin[0],y=e.clientY-origin[1];
    if(Math.max(Math.abs(x),Math.abs(y))<13)return;
    steer(Math.abs(x)>Math.abs(y)?[Math.sign(x),0]:[0,Math.sign(y)]);
    origin=[e.clientX,e.clientY];
  };
  canvas.onlostpointercapture=()=>origin=null;
  window.addEventListener('blur',()=>{if(mode==='running')state('paused')},{signal});
  action.onclick=toggle;restart.onclick=reset;reset();
  return ()=>clearTimeout(timer);
});
