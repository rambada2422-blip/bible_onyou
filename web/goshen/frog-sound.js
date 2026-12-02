/* 출 8장 탐사. 운하의 울음 무리에서 반죽 그릇 속의 한 울음까지 귀를 가까이 댄다. */
(function () {
  'use strict';
  const {createPlayer, addTone, rate}=window.ExpeditionSound;
  const turn=2*Math.PI;
  const reading='아론이 하나님의 명령대로 물 위에 손을 내밀자 개구리들이 올라와 애굽 땅을 덮었어요.';

  // 각 자리에 도착하면 첫 박에서 시작한다. 가까운 울음 사이에 둔 쉼도 악보에 포함한다.
  const places={
    canal:{beat:.58,beats:12,instrument:'bow',footstep:'river',
      notes:[[0,174.61,1.7],[3,261.63,1.2],[6,196,1.7],[9.5,233.08,.9]],
      calls:[[.12,272,.24,.18],[.76,205,.34,.19],[1.62,338,.17,.10],[2.66,258,.32,.16],[4.12,208,.35,.18],[5.30,301,.20,.12],[5.76,230,.25,.14]]},
    lane:{beat:.64,beats:8,instrument:'clay',footstep:'lane',
      notes:[[0,349.23,.42],[1.5,261.63,.6],[3,293.66,.55],[5,196,.9],[7,261.63,.5]],
      calls:[[.59,265,.19,.075],[2.51,243,.25,.07]]},
    yard:{beat:.42,beats:12,instrument:'wood',footstep:'bank',
      notes:[[0,220,.56],[1,329.63,.47],[2.5,293.66,.52],[5,196,.8],[7,311.13,.46],[8,261.63,.61],[10,220,.65]],
      calls:[[.18,268,.26,.16],[1.41,211,.33,.13],[2.04,250,.20,.11],[3.65,281,.29,.15]]},
    bowl:{beat:.87,beats:6,instrument:'clay',footstep:'lane',
      notes:[[0,392,.50],[3.8,293.66,.5]],
      calls:[[.10,193,.38,.39],[.66,161,.31,.31],[2.67,183,.46,.34],[4.20,207,.20,.14]]}
  };

  // 성대의 낮아지는 음높이와 울음주머니의 울림, 목이 떨리는 짧은 맥동.
  function addCroak(wave, start, hz, duration, level) {
    const offset=Math.round(start*rate);
    const count=Math.min(Math.ceil(duration*rate),wave.length-offset);
    let phase=0;
    for (let i=0;i<count;i++) {
      const t=i/rate, fraction=t/duration;
      const envelope=Math.sin(Math.PI*fraction)**.8;
      phase+=turn*hz*(1.24-.51*fraction+.019*Math.sin(22*t))/rate;
      const throat=.52+.48*Math.sin(turn*(24*t+5*t*t));
      const body=.68*Math.sin(phase)+.35*Math.sin(phase*2)+.23*Math.sin(phase*3)+.11*Math.sin(phase*5);
      wave[offset+i]+=level*body*throat*envelope;
    }
  }

  function compose(ctx,region) {
    const place=places[region];
    const buffer=ctx.createBuffer(1,Math.round(place.beats*place.beat*rate),rate);
    const wave=buffer.getChannelData(0);
    for (const [beat,hz,length] of place.notes) {
      addTone(wave,beat*place.beat,length*place.beat,hz,place.instrument,region==='bowl'?.10:.14);
    }
    for (const call of place.calls) addCroak(wave,...call);
    // 운하엔 잔물결과 반복되는 물살, 마당엔 빈 토기 곁에서 들리는 마른 마찰음.
    let smooth=0;
    for(let i=0;i<wave.length;i++){
      const t=i/rate, noise=Math.random()*2-1;
      smooth+=.12*(noise-smooth);
      if(region==='canal'){
        const paddle=t%(3*place.beat);
        const splash=Math.max(0,1-Math.abs(paddle-.23)/.19);
        wave[i]+=(.065+.32*splash*splash)*smooth;
      }else if(region==='yard'){
        const rub=t%(4*place.beat);
        wave[i]+=.17*Math.max(0,1-Math.abs(rub-.47)/.17)*smooth;
      }
      wave[i]*=Math.min(1,t/.012,(wave.length-i-1)/(rate*.036));
    }
    return buffer;
  }

  window.FrogSound={
    reading,
    create:()=>createPlayer({
      regions:places,compose,readingText:reading,footstep:region=>places[region].footstep,
      recording:()=>window.FrogClips?.reading || '../assets/audio/palace/02-02.mp3'
    })
  };
})();
