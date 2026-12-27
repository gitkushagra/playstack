const $ = selector=>document.querySelector(selector);
const stack=$('#games'), stage=$('#island'), player=$('#player'), mount=$('#mount');
const bio=$('#bio');
const gameModules = new Map();
const assetVersion=new URL(document.currentScript.src).search;
let selected=0, island, active=null, cleanUp=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
try{document.documentElement.classList.toggle('night',localStorage.getItem('playstack-theme')==='night')}catch{}
function updateTheme(){
  const night=document.documentElement.classList.contains('night');
  $('#theme').setAttribute('aria-label',night?'Switch to day':'Switch to night');
  $('meta[name=theme-color]').content=night?'#1b2250':'#82d0ff';
  island?.theme();
  drawSky();
}
$('#theme').onclick=()=>{
  document.documentElement.classList.toggle('night');
  try{localStorage.setItem('playstack-theme',document.documentElement.classList.contains('night')?'night':'day')}catch{}
  updateTheme();
};
updateTheme();

function makeIcon(game){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  function icon(name,x,y,scale){
    const rows=sprites[name];
    const left=Math.round(x-scale*rows[0].length/2),top=Math.round(y-scale*rows.length/2);
    const each=fn=>rows.forEach((row,i)=>[...row].forEach((p,j)=>{
      if(p!=='.')fn(left+j*scale,top+i*scale,p,i,j);
    }));
    const r=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
    each((x,y)=>r(x-2,y-2,scale+4,scale+6,'#192340'));
    each((x,y,p,i,j)=>{
      r(x,y,scale,scale,palette[p]);
      if(!rows[i-1]||rows[i-1][j]==='.')r(x,y,scale,1,'#ffffff75');
      if(!rows[i+1]||rows[i+1][j]==='.')r(x,y+scale-1,scale,1,'#0e15446b');
    });
  }
  if(game.id==='tic-tac-toe'){icon('ring',43,41,3);icon('cross',21,20,3)}
  else if(game.id==='memory'){
    ctx.save();ctx.translate(23,27);ctx.rotate(-.2);icon('card',0,0,4);ctx.restore();
    ctx.save();ctx.translate(41,35);ctx.rotate(.15);icon('card',0,0,4);ctx.restore();
  }else if(game.id==='brick-smash'){icon('bricks',32,20,4);icon('ball',41,43,2);icon('bat',26,54,3)}
  else {const name=game.art[0][0];icon(name,32,31,Math.floor(56/Math.max(sprites[name].length,sprites[name][0].length)))}
  return canvas.toDataURL();
}
const cards=games.map(game=>{
  const link=document.createElement('a');
  link.href=game.url||'#play/'+game.id;
  if(game.url){link.target='_blank';link.rel='noopener'}
  link.className='tile';
  link.setAttribute('aria-label','Play '+game.name);
  const img=new Image();img.alt='';img.src=game.icon||makeIcon(game);
  const label=document.createElement('span');
  const name=document.createElement('strong');name.textContent=game.name;
  const genre=document.createElement('small');genre.textContent=game.genre;
  label.append(name,genre);link.append(img,label);
  link.addEventListener('click',launch);
  stack.append(link);
  return link;
});
function fitHeading(){
  const title=$('#title');
  title.style.transform='none';
  const scale=Math.min(1,$('#details').clientWidth/title.offsetWidth);
  title.style.transform='scale('+scale+')';
}
function reveal(index,instant){
  const tile=cards[index],bounds=stack.getBoundingClientRect(),r=tile.getBoundingClientRect();
  let diff=0;
  if(r.left<bounds.left+13)diff=r.left-bounds.left-14;
  else if(r.right>bounds.right-13)diff=r.right-bounds.right+14;
  if(diff)stack.scrollBy({left:diff,behavior:instant||reduced.matches?'instant':'smooth'});
}
function select(num,instant=false){
  cards[selected].removeAttribute('aria-current');
  selected=(num+games.length)%games.length;
  const game=games[selected],card=cards[selected];
  card.setAttribute('aria-current','true');
  $('#title').textContent=game.name;
  $('#players-label').textContent=game.players;
  $('#genre').textContent=game.genre;
  $('#caption').textContent=game.description;
  $('#play').href=card.href;
  $('#play').target=card.target;
  $('#play').rel=card.rel;
  $('#play').setAttribute('aria-label','Play now, '+game.name);
  if(island)island.show(game);
  else {
    const pic=new Image();pic.src=game.poster||'./assets/island-'+game.id+'.webp';pic.alt='';
    pic.onerror=()=>{pic.onerror=null;pic.src=card.querySelector('img').src};
    stage.replaceChildren(pic);stage.classList.add('poster');
  }
  fitHeading();
  reveal(selected,instant);
  if(!instant&&!reduced.matches){
    $('#details').animate([{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:220});
    stage.animate([{scale:'.95',opacity:.55},{scale:'1',opacity:1}],{duration:290});
  }
}
$('#next').onclick=()=>select(selected+1);
$('#prev').onclick=()=>select(selected-1);
$('#play').onclick=launch;
$('#home').onclick=e=>{e.preventDefault();select(0);window.scrollTo(0,0)};
$('#about').onclick=()=>bio.showModal();
bio.querySelector('.close').onclick=()=>bio.close();
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||player.open||bio.open)return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();select(selected+(e.key==='ArrowRight'?1:-1));
    if(stack.contains(document.activeElement))cards[selected].focus({preventScroll:true});
  }
});
function launch(event){
  if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
  const a=event.currentTarget;
  if(a.target==='_blank')return;
  event.preventDefault();
  history.pushState({fromStack:true},'',a.hash);route();
}
function closePlayer(){
  if(history.state?.fromStack){history.back()}
  else{history.replaceState(null,'',location.pathname+location.search);route()}
}
player.addEventListener('cancel',e=>{e.preventDefault();closePlayer()});
player.querySelector('.close').onclick=closePlayer;
for(const dialog of [bio,player])dialog.addEventListener('click',e=>{
  const rect=dialog.getBoundingClientRect();
  if(e.target===dialog&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)){
    if(dialog===player)closePlayer();else dialog.close();
  }
});
function start(game){
  if(active!==game||cleanUp)return;
  mount.replaceChildren();
  const controller=new AbortController();
  const stop=gameModules.get(game.id)(mount,controller.signal);
  cleanUp=()=>{controller.abort();stop?.()};
}
// A CDN can serve the old homepage for a newly added script during deployment.
// Check what loaded before mounting, then give stale responses a fresh URL.
async function requireScript(path,ready){
  for(let attempt=0;attempt<3&&!ready();attempt++){
    if(attempt)await new Promise(done=>setTimeout(done,500*attempt));
    const script=document.createElement('script');
    script.src=path+(attempt?'?retry='+Date.now():assetVersion);
    await new Promise(done=>{
      script.onload=script.onerror=done;
      document.head.append(script);
    });
    script.remove();
  }
  if(!ready())throw new Error('Could not load '+path);
}
async function launchGame(game){
  try{
    if(game.id==='sunset-rush')await requireScript('./assets/vendor/three.min.js',()=>!!window.THREE?.PerspectiveCamera);
    await requireScript('./games/'+game.id+'.js',()=>typeof gameModules.get(game.id)==='function');
    start(game);
  }catch(error){
    if(active!==game)return;
    console.warn(error);
    const retry=document.createElement('button');
    retry.className='game-button';
    retry.textContent='Retry';
    retry.onclick=()=>{mount.textContent='Loading…';launchGame(game)};
    mount.replaceChildren('The game couldn’t load. ',retry);
  }
}
function route(){
  const index=games.findIndex(g=>location.hash==='#play/'+g.id&&!g.url);
  if(active===games[index])return;
  cleanUp?.();cleanUp=null;active=null;
  mount.replaceChildren();
  if(index<0){
    if(player.open)player.close();
    document.title='Playstack • Game Portfolio';
    return;
  }
  if(bio.open)bio.close();
  if(selected!==index)select(index,true);
  const game=active=games[index];
  document.title=game.name+' • Playstack';
  $('#game-name').replaceChildren(cards[index].querySelector('img').cloneNode(),game.name);
  mount.textContent='Loading…';
  if(!player.open)player.showModal();
  launchGame(game);
}
try{island=createIsland(stage)}catch(error){console.warn('Using the illustrated island fallback.',error)}
select(0,true);
new ResizeObserver(fitHeading).observe($('#details'));
new ResizeObserver(()=>reveal(selected,true)).observe(stack);
document.fonts.ready.then(fitHeading);
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);
route();
