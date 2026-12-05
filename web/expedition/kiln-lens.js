// The explorers inspect the loose material already on the ground in the approved film frame.
window.KilnLens = (() => {
  const source = './assets/palace-watch/kiln-ash-pile.jpg';
  const clamp = value => Math.max(0, Math.min(1, value));
  function create(age, onFound) {
    const box = document.createElement('div');
    box.className = 'kiln-lens';
    const instruction = document.createElement('p');
    instruction.textContent = '관측틀을 옮겨 화덕 곁 바닥에 쌓인 것을 살펴보세요.';
    const frame = document.createElement('button');
    frame.type = 'button';
    frame.className = 'kiln-lens-frame';
    frame.setAttribute('aria-label', '관측틀. 화덕은 왼쪽 위, 바닥에 쌓인 더미는 오른쪽 아래에 있습니다. 방향키로 움직이고 Enter로 기록합니다.');
    const photo = document.createElement('img');
    photo.src = source;
    photo.alt = '';
    photo.draggable = false;
    const lens = document.createElement('span');
    lens.className = 'kiln-lens-glass';
    lens.setAttribute('aria-hidden','true');
    const detail = document.createElement('img');
    detail.src = source;
    detail.alt = '';
    detail.draggable = false;
    lens.append(detail);
    frame.append(photo,lens);
    const controls = document.createElement('div');
    controls.className = 'kiln-lens-controls';
    const status = document.createElement('span');
    status.setAttribute('role','status');
    const record = document.createElement('button');
    record.type = 'button';
    record.textContent = '이 자리 기록';
    const target = document.createElement('button');
    target.type = 'button';
    target.textContent = '바닥으로 조준';
    controls.append(target,record,status);
    box.append(instruction,frame,controls);

    let x = .3, y = .47, active = null, moved = false, finished = false;
    let startX = 0, startY = 0;
    function draw() {
      const w = frame.clientWidth, h = frame.clientHeight;
      lens.style.left = x * 100 + '%';
      lens.style.top = y * 100 + '%';
      // Match the exact pixel under the rim at a higher magnification.
      detail.style.width = w * 2.25 + 'px';
      detail.style.height = h * 2.25 + 'px';
      detail.style.left = (lens.clientWidth / 2 - x * w * 2.25) + 'px';
      detail.style.top = (lens.clientHeight / 2 - y * h * 2.25) + 'px';
    }
    function moveAt(event) {
      const r = frame.getBoundingClientRect();
      x = clamp((event.clientX - r.left) / r.width);
      y = clamp((event.clientY - r.top) / r.height);
      draw();
    }
    function inspect(event) {
      const rx = [.23,.19,.17][age], ry = [.18,.15,.13][age];
      if (((x-.73)/rx)**2 + ((y-.83)/ry)**2 > 1) {
        status.textContent = '바닥에 쌓인 자리로 조금 더 옮겨 보세요.';
        return;
      }
      if (finished) return;
      finished = true;
      // A delayed tap from this frame must not choose a picture in the next dialog.
      if (event?.type==='pointerup') {
        const field=box.closest('section'), guard=new AbortController();
        const cx=event.clientX, cy=event.clientY;
        field.addEventListener('click', e => {
          if (e.detail && Math.hypot(e.clientX-cx,e.clientY-cy)<14) {
            e.preventDefault(); e.stopImmediatePropagation(); guard.abort();
          }
        }, {capture:true,signal:guard.signal});
        field.addEventListener('pointerdown',()=>guard.abort(),{capture:true,once:true,signal:guard.signal});
        setTimeout(()=>guard.abort(),350);
      }
      onFound();
    }
    frame.onpointerdown = event => {
      if (!event.isPrimary) return;
      active=event.pointerId; moved=false; startX=event.clientX; startY=event.clientY;
      frame.setPointerCapture(active); moveAt(event);
    };
    frame.onpointermove = event => {
      if (event.pointerId!==active) return;
      moved ||= Math.hypot(event.clientX-startX,event.clientY-startY)>6;
      moveAt(event);
    };
    frame.onpointerup = event => {
      if (event.pointerId!==active) return;
      moveAt(event); active=null;
      if (moved || event.pointerType==='touch') inspect(event);
    };
    frame.onpointercancel = () => { active=null; };
    frame.onclick = inspect;
    frame.onkeydown = event => {
      const dir = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if (!dir) return;
      event.preventDefault();
      x=clamp(x+.09*dir[0]); y=clamp(y+.09*dir[1]); draw();
    };
    function control(button, action) {
      let start=null;
      button.onpointerdown=e=>{ if(e.isPrimary&&e.pointerType==='touch') start=[e.clientX,e.clientY]; };
      button.onpointercancel=()=>{start=null;};
      button.onpointerup=e=>{
        const down=start; start=null;
        if(down && e.isPrimary && Math.hypot(e.clientX-down[0],e.clientY-down[1])<8) action(e);
      };
      button.onclick=action;
    }
    control(target, () => { x = .73; y = .83; draw(); status.textContent='화덕 곁 바닥이 관측틀 안에 보여요.'; });
    control(record, inspect);
    photo.onload = draw;
    if (typeof ResizeObserver !== 'undefined') {
      const resize = new ResizeObserver(() => {
        if (frame.isConnected) draw(); else resize.disconnect();
      });
      resize.observe(frame);
    }
    requestAnimationFrame(draw);
    return box;
  }
  return {create};
})();
