/* 원정 3D 장면. 렌더 버퍼만 조절한다. 물리 시간, 카메라와 CSS 좌표는 그대로 둔다. */
(function(){
  'use strict';
  const dpr=()=>Math.max(.5,window.devicePixelRatio||1);
  // 저배율 터치는 크기를 조금 키운 버퍼 한 장을 축소한다.
  const touch=()=>window.matchMedia('(any-pointer:coarse)').matches;
  function bind(renderer,canvas,cap=1.5){
    let level=0,last=0,bad=0,good=0,previous=0;
    const full=()=>Math.min(touch()?Math.max(dpr(),1.25):dpr(),cap);
    function set(ratio){
      if(Math.abs(previous-ratio)<.01)return;
      renderer.setPixelRatio(ratio);previous=ratio;
    }
    set(full());
    function frame(){
      const now=performance.now(),dt=now-last;
      if(document.hidden){last=bad=good=0;return;}
      // 단발성 지연이나 모달에서 돌아온 첫 프레임은 품질을 결정하지 않는다.
      if(last&&dt>5&&dt<2200){
        if(dt>55){bad++;good=0;}
        else if(dt<27){bad=Math.max(0,bad-1);good++;}
        else{bad=Math.max(0,bad-1);good=0;}
        if(bad>=5){level=Math.min(2,level+1);bad=good=0;}
        else if(good>=90){level=Math.max(0,level-1);bad=good=0;}
      }else bad=good=0;
      last=now;
      const native=full();
      if(!level){set(native);return;}
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w<2||h<2)return;
      // 낮은 단계에서도 짧은 변은 320px 이상으로 그린다. 오버레이·문자는 CSS 해상도다.
      const shortest=Math.min(1,320/Math.min(w,h));
      const scale=Math.sqrt((level===1?470000:235000)/(w*h));
      set(Math.min(native,Math.max(shortest,Math.min(scale,level===1?1.1:.86))));
    }
    // 수첩 사진은 기존 화질로 한 프레임을 다시 그리고, 다음 일반 프레임에 동적 배율로 복귀한다.
    function photo(){set(full());last=0;}
    return {frame,photo};
  }
  // 고밀도 디스플레이에서는 큰 렌더 버퍼에 다시 다중 표본을 겹치지 않는다.
  window.OnyouFieldResolution={bind,antialias:()=>!touch()&&dpr()<1.4};
})();
