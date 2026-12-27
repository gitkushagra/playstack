gameModules.set('brick-smash',(root,signal)=>{
  root.innerHTML=`
    <div class="score"><span id="score"></span><span id="lives"></span></div>
    <div class="arena">
      <canvas width="360" height="360" aria-label="Brick Smash play area"></canvas>
      <div class="banner" role="status"></div>
    </div>
    <p class="hint">Move the paddle with your mouse, finger or arrow keys. Break all the bricks to win.</p>
    <div class="actions"><button class="game-button">Launch</button><button class="game-button secondary">Restart</button></div>`;
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),banner=root.querySelector('.banner');
  const [action,restart]=root.querySelectorAll('button');
  let blocks,lives,paddle,x,y,vx,vy,mode,frame,last,keys;
  const tints=['#ff5d66','#ff9a33','#ffdf4a','#7ddd55','#4baaff','#ad8aff'];
  const clamp=v=>Math.min(318,Math.max(42,v));
  function draw(){
    root.querySelector('#lives').textContent='Lives '+lives;
    root.querySelector('#score').textContent='Score '+(42-blocks.length)*10;
    function block(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
    block(0,0,360,360,'#1d2b4f');
    for(let i=0;i<60;i++)block((i*137)%360,(i*97)%360,2,2,'#34466b');
    for(const b of blocks){
      block(b.x,b.y,45,16,b.color);
      block(b.x,b.y,45,3,'#ffffff50');block(b.x,b.y+13,45,3,'#14244940');
    }
    block(paddle-42,328,84,11,'#49a5fa');block(paddle-36,328,72,4,'#c0f2ff');
    block(paddle-42,328,6,11,'#ff4b57');block(paddle+36,328,6,11,'#ff4b57');
    block(x-6,y-4,12,8,'#fff');block(x-4,y-6,8,12,'#fff');
  }
  function state(value){
    mode=value;
    action.textContent={ready:'Launch',running:'Pause',paused:'Resume',lost:'Launch',over:'Play Again',won:'Play Again'}[mode];
    banner.textContent={ready:'',running:'',paused:'Paused',lost:'Life lost',over:'Game Over',won:'You win!'}[mode];
    cancelAnimationFrame(frame);last=performance.now();
    if(mode==='running')frame=requestAnimationFrame(loop);
  }
  function serve(){x=paddle;y=321;vx=(lives%2?1:-1)*120;vy=-190}
  function reset(){
    blocks=[];keys={};
    for(let j=0;j<6;j++)for(let i=0;i<7;i++)blocks.push({x:i*49+10,y:j*21+25,color:tints[j]});
    lives=3;paddle=180;serve();state('ready');draw();
  }
  function toggle(){
    if(mode==='over'||mode==='won')reset();
    state(mode==='running'?'paused':'running');
  }
  function tick(dt){
    paddle=clamp(paddle+((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*365*dt);
    const oldX=x,oldY=y;
    x+=vx*dt;y+=vy*dt;
    if(x<6||x>354){vx=-vx;x=Math.max(6,Math.min(354,x))}
    if(y<6){vy=Math.abs(vy);y=6}
    if(vy>0&&oldY<=322&&y>=322&&Math.abs(x-paddle)<47){
      const angle=(x-paddle)/47*1.08;
      const speed=Math.min(348,Math.hypot(vx,vy)*1.025);
      vx=Math.sin(angle)*speed;vy=-Math.cos(angle)*speed;y=322;
    }
    for(const [i,b] of blocks.entries()){
      if(x+6<=b.x||x-6>=b.x+45||y+6<=b.y||y-6>=b.y+16)continue;
      if(oldX+6<=b.x||oldX-6>=b.x+45){vx*=-1;x=oldX}
      else{vy*=-1;y=oldY}
      blocks.splice(i,1);
      if(!blocks.length)state('won');
      break;
    }
    if(y>366){
      lives--;
      if(lives){serve();state('lost')}else state('over');
    }
  }
  function loop(now){
    let dt=Math.min(.05,(now-last)/1000);last=now;
    while(dt>0&&mode==='running'){
      const step=Math.min(dt,1/150);
      tick(step);dt-=step;
    }
    draw();
    if(mode==='running')frame=requestAnimationFrame(loop);
  }
  function point(e){
    if(!['ready','running','lost'].includes(mode))return;
    const r=canvas.getBoundingClientRect();
    paddle=clamp((e.clientX-r.left)*360/r.width);
    if(mode!=='running'){x=paddle;draw()}
  }
  canvas.onpointermove=point;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);point(e);if(mode!=='running')toggle()};
  document.addEventListener('keydown',e=>{
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      keys[e.key]=true;
      if(['ready','lost'].includes(mode)){
        paddle=clamp(paddle+(e.key==='ArrowLeft'?-12:12));x=paddle;draw();
      }
    }
  },{signal});
  document.addEventListener('keyup',e=>{delete keys[e.key]},{signal});
  window.addEventListener('blur',()=>{keys={};if(mode==='running')state('paused')},{signal});
  action.onclick=toggle;restart.onclick=reset;reset();
  return ()=>cancelAnimationFrame(frame);
});
