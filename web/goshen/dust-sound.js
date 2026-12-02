/* 출 8:16–19. 휴가 걷는 자리, 렌즈를 쓰는 자리, 두루마리를 읽는 자리에 따라 소리가 바뀐다. */
(function () {
  'use strict';
  const {createPlayer,addTone,rate}=window.ExpeditionSound;
  const reading='하나님의 명령대로 아론이 지팡이로 땅의 티끌을 치자, 아주 작은 벌레인 이가 사람과 가축에게 올랐어요.';

  // [시작 박, MIDI 음높이, 길이(박)]. 골목과 왕궁 사이 음형은 같고 박과 악기가 변한다.
  const places={
    lane:{beat:.57,beats:8,voice:'wood',surface:'lane',
      notes:[[0,62,.65],[1,65,.52],[2,69,1],[4.5,60,.60],[6,65,1]],
      brushes:[[3.1,.31,.046],[7,.41,.039]]},
    soil:{beat:.40,beats:20,voice:'bow',surface:'bank',notes:[],brushes:[]},
    lens:{beat:.50,beats:10,voice:'clay',surface:'bank',
      notes:[[0,74,.38],[3,69,.34],[8,72,.30]],
      brushes:[[.24,.075,.20],[.54,.10,.15],[1.82,.23,.22],[4.2,.13,.19],[4.65,.12,.14],[7,.25,.21]]},
    bench:{beat:.46,beats:12,voice:'clay',surface:'bank',
      notes:[[0,65,1],[1.5,72,.8],[3,69,.95],[5.5,62,.6],[7,65,.7],[9,72,1.2]],
      brushes:[[2.34,.16,.06],[8,.27,.08]]},
    court:{beat:.79,beats:8,voice:'bow',surface:'lane',
      notes:[[0,50,2.35],[1.5,57,1],[3.5,53,1.75],[5.5,48,2.25]],
      brushes:[]}
  };
  const hz=pitch=>440*Math.pow(2,(pitch-69)/12);

  function brush(wave,at,duration,level) {
    const start=Math.round(at*rate),samples=Math.min(Math.round(duration*rate),wave.length-start);
    let low=0,high=0;
    for(let i=0;i<samples;i++){
      const noise=Math.random()*2-1;
      high+=.55*(noise-high);low+=.16*(noise-low);
      const pressure=Math.sin(Math.PI*i/samples)*(.72+.28*Math.sin(2*Math.PI*14*i/rate));
      wave[start+i]+=(high-low)*pressure*level;
    }
  }

  function compose(ctx,region) {
    const place=places[region],beat=place.beat;
    const buffer=ctx.createBuffer(1,Math.round(place.beats*beat*rate),rate);
    const wave=buffer.getChannelData(0);
    function note(offset,pitch,length,voice,level){
      addTone(wave,offset*beat,length*beat,hz(pitch),voice,level);
    }
    if(region==='soil'){
      // 기존 목자의 우리 악보(palace-dust-score.py) 첫 네 마디. 5/8박의 짧은 두 마찰음과 긴 응답.
      for(const [bar,bass] of [50,50,48,53].entries()){
        const first=bar*5;
        brush(wave,(first+.02)*beat,.21,.33);
        if(bar!==3)brush(wave,(first+.74)*beat,.12,.24);
        brush(wave,(first+2.62)*beat,.36,.35);
        note(first+.18,bass,1.5,'bow',.16);
        note(first+1.8,bass+7,1.15,'wood',.18);
        if(bar%2===0){
          note(first+3.27,bass+15,1.3,'wood',.16);
          note(first+4.16,bass+14,.78,'wood',.13);
        }else note(first+2.85,bass+12,2.05,'bow',.09);
      }
    }else{
      for(const [offset,pitch,length] of place.notes){
        note(offset,pitch,length,place.voice,region==='lens'?.09:.16);
      }
      for(const [offset,seconds,level] of place.brushes)brush(wave,offset*beat,seconds,level);
      if(region==='court'){
        note(0,38,.52,'wood',.23);
        note(3.5,41,.58,'wood',.19);
      }
    }
    return buffer;
  }

  window.DustSound={
    reading,
    create:()=>createPlayer({regions:places,compose,readingText:reading,
      footstep:region=>places[region].surface,
      recording:()=>window.DustClips?.reading||'../assets/audio/palace/03-01.mp3'
    })
  };
})();
