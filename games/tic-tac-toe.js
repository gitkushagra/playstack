gameModules.set('tic-tac-toe',(root)=>{
  root.innerHTML=`
    <div class="modes" role="group" aria-label="Opponent">
      <button data-mode="bot" aria-pressed="true">vs Computer</button>
      <button data-mode="local" aria-pressed="false">2 Players</button>
    </div>
    <p class="game-status" role="status"></p>
    <div class="grid" aria-label="Tic Tac Toe board"></div>
    <button class="game-button">Restart</button>`;
  const grid=root.querySelector('.grid'),status=root.querySelector('.game-status');
  const modes=root.querySelectorAll('.modes button'),restart=root.querySelector('.game-button');
  const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let computer=true,board,turn,finished,thinking;
  const cells=Array.from({length:9},(_,i)=>{
    const cell=document.createElement('button');cell.className='square';
    cell.onclick=()=>move(i);
    grid.append(cell);return cell;
  });
  function refresh(){
    cells.forEach((el,i)=>{
      el.disabled=finished||!!board[i]||computer&&turn==='O';
      el.textContent=el.dataset.mark=board[i];
      el.setAttribute('aria-label',`Row ${Math.floor(i/3)+1}, column ${i%3+1}, ${board[i]||'empty'}`);
    });
    if(!finished)status.textContent=computer?(turn==='X'?'Your turn • X':'Computer’s turn • O'):turn+'’s turn';
    restart.textContent=finished?'Play Again':'Restart';
  }
  function reset(){
    clearTimeout(thinking);
    board=Array(9).fill('');turn='X';finished=false;
    cells.forEach(cell=>cell.classList.remove('win'));
    refresh();
  }
  function bestMove(){
    // Take a win, defend an immediate threat, then favour the centre and corners.
    for(const mark of ['O','X']){
      for(const line of lines){
        const target=line.find(i=>!board[i]);
        if(target!==undefined&&line.filter(i=>board[i]===mark).length===2)return target;
      }
    }
    if(!board[4])return 4;
    let options=[0,2,6,8].filter(i=>!board[i]);
    if(!options.length||Math.random()<.28)options=board.map((v,i)=>i).filter(i=>!board[i]);
    return options[Math.floor(Math.random()*options.length)];
  }
  function move(index){
    if(finished||board[index])return;
    board[index]=turn;
    const line=lines.find(path=>path.every(i=>board[i]===turn));
    if(line||board.every(Boolean)){
      finished=true;
      line?.forEach(i=>cells[i].classList.add('win'));
      status.textContent=!line?'It’s a draw!':computer?(turn==='X'?'You win!':'Computer wins!'):turn+' wins!';
    }else{
      turn=turn==='X'?'O':'X';
      if(computer&&turn==='O')thinking=setTimeout(()=>move(bestMove()),400);
    }
    refresh();
  }
  modes.forEach(el=>el.onclick=()=>{
    const bot=el.dataset.mode==='bot';
    if(computer===bot)return;
    computer=bot;
    modes.forEach(btn=>btn.setAttribute('aria-pressed',btn===el));
    reset();
  });
  restart.onclick=reset;reset();
  return ()=>clearTimeout(thinking);
});
