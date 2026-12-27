gameModules.set('memory',root=>{
  root.innerHTML=`
    <div class="score"><span id="pairs">Pairs 0 / 8</span><span id="moves">0 moves</span></div>
    <div class="grid memory" aria-label="Memory board"></div>
    <p class="game-status" role="status"></p>
    <button class="game-button">Shuffle</button>`;
  const grid=root.querySelector('.grid'),status=root.querySelector('.game-status');
  const reset=root.querySelector('.game-button');
  const icons=['apple','ring','snake','coin','cross','bat','bricks','card'].map(name=>({
    name,src:makeIcon({art:[[name]]})
  }));
  let first,waiting,timer,moves,pairs;
  function stats(){
    root.querySelector('#pairs').textContent='Pairs '+pairs+' / 8';
    root.querySelector('#moves').textContent=moves+(moves===1?' move':' moves');
    if(pairs===8){status.textContent='All pairs matched!';reset.textContent='Play Again'}
  }
  function hide(el){
    el.textContent='?';el.disabled=false;el.className='card';
    el.setAttribute('aria-label','Flip card '+el.dataset.slot);
  }
  function flip(card,icon){
    if(waiting||card.disabled)return;
    card.disabled=true;card.classList.add('flipped');
    const pic=new Image();pic.src=icon.src;pic.alt=icon.name;
    card.setAttribute('aria-label',icon.name);card.replaceChildren(pic);
    if(!first){first={card,icon};return}
    const prev=first.card;
    moves++;
    if(icon===first.icon){
      pairs++;prev.className=card.className='card found';
    }else{
      waiting=true;
      timer=setTimeout(()=>{hide(prev);hide(card);waiting=false},740);
    }
    first=null;stats();
  }
  function shuffle(){
    clearTimeout(timer);first=null;waiting=false;moves=pairs=0;
    grid.replaceChildren();status.textContent='';reset.textContent='Shuffle';stats();
    const deck=icons.concat(icons);
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];
    }
    deck.forEach((icon,i)=>{
      const card=document.createElement('button');
      card.dataset.slot=i+1;hide(card);card.onclick=()=>flip(card,icon);grid.append(card);
    });
  }
  reset.onclick=shuffle;shuffle();
  return ()=>clearTimeout(timer);
});
