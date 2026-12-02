/* 09 두 목장. palace-cattle-score.py의 빈 마디와 네 발걸음을 모바일 관찰 위치에 맞춰 편곡했다. */
(function () {
  'use strict';
  const {createPlayer,addTone,rate}=window.ExpeditionSound;
  const reading='이튿날 여호와께서 말씀하신 대로 애굽의 가축이 병으로 죽었어요. 이스라엘의 가축은 한 마리도 죽지 않았어요.';
  const places={
    lane:{beat:.58,beats:8,surface:'lane'},
    egypt:{beat:60/68,beats:16,surface:'bank'},
    goshen:{beat:60/84,beats:12,surface:'river'},
    pulley:{beat:.43,beats:12,surface:'lane'},
    court:{surface:'lane'}
  };

  function knock(wave,start,length,pitch,level) {
    const first=Math.round(start*rate),count=Math.min(Math.round(length*rate),wave.length-first);
    for(let i=0;i<count;i++){
      const t=i/rate;
      const phase=2*Math.PI*pitch*(t+.013*(1-Math.exp(-32*t)));
      const contact=Math.sin(phase)+.45*Math.sin(1.78*phase)+.18*Math.sin(2.93*phase);
      const edge=Math.min(1,t/.002,(count-i)/(rate*.012));
      wave[first+i]+=level*contact*Math.exp(-34*t)*edge;
    }
  }

  // A dry wooden hinge has many little releases. A shorter, faster turn sounds like a pulley pawl.
  function timber(wave,start,length,pace,level) {
    const first=Math.round(start*rate),count=Math.min(Math.round(length*rate),wave.length-first);
    let phase=0;
    for(let i=0;i<count;i++){
      const t=i/rate;
      const pressure=Math.sin(Math.PI*i/count);
      const frequency=pace*(1+.86*pressure*pressure);
      phase+=frequency/rate;
      const release=(phase%1)/frequency;
      const ring=Math.sin(2*Math.PI*318*release)+.44*Math.sin(2*Math.PI*587*release);
      wave[first+i]+=level*ring*Math.exp(-105*release)*pressure*pressure;
    }
  }

  function compose(ctx,region){
    const {beat,beats}=places[region];
    const buffer=ctx.createBuffer(1,Math.round(rate*beat*beats),rate);
    const wave=buffer.getChannelData(0);
    function note(at,pitch,length,voice,level){
      addTone(wave,at*beat,length*beat,440*2**((pitch-69)/12),voice,level);
    }
    if(region==='egypt'){
      for(const [bar,bass] of [43,43,41,38].entries()){
        const at=4*bar;
        note(at+.03,bass,.51,'clay',.23);
        note(at+.91,bass+12,.49,'wood',.15);
        note(at+1.59,bass+10,.69,'wood',.13);
        if(bar===0 || bar===3)timber(wave,(at+.14)*beat,.43,27,.16);
      }
    }else if(region==='goshen'){
      for(const [bar,bass] of [43,43,48,50,43,43].entries()){
        const at=2*bar;
        note(at+.07,bass,1.81,'bow',.095);
        for(const [offset,hz,gain] of [[.02,130,.23],[.61,165,.14],[1.05,117,.18],[1.67,156,.12]]){
          knock(wave,(at+offset)*beat,.13,hz,gain);
        }
      }
      for(const [at,pitch,length] of [[.18,67,.64],[1.08,65,.68],[2.02,62,1.48],
          [4.24,64,1.05],[5.64,67,.61],[6.53,69,.92],[8.18,67,.64],[9.07,65,.62],[10.05,62,1.41]]){
        note(at,pitch,length,'bow',.12);
      }
    }else if(region==='pulley'){
      for(const at of [0,4,8]){
        timber(wave,at*beat,.23,42,.13);
        knock(wave,(at+1.52)*beat,.085,226,.16);
        note(at+2,at===4?59:55,.62,'wood',.15);
      }
    }else{
      for(const [at,pitch,length] of [[0,55,.8],[1.75,62,.46],[3,65,.7],[4.5,62,1.2],[6.5,55,.9]]){
        note(at,pitch,length,'wood',.16);
      }
    }
    return buffer;
  }

  function create(){
    const player=createPlayer({regions:places,compose,readingText:reading,footstep:region=>places[region].surface,
      recording:()=>window.CattleClips?.reading||'../assets/audio/palace/05-02.mp3'});
    // The feedback from Pharaoh is a silent listening stop, including while the player walks past it.
    const frame=player.frame,pause=player.pause;
    let panelPaused=true,court=false;
    player.pause=value=>{panelPaused=Boolean(value);pause(panelPaused||court);};
    player.frame=info=>{
      const nextCourt=Object.hasOwn(places,info.region)?info.region==='court':court;
      if(nextCourt===court){frame(info);return;}
      court=nextCourt;
      if(court)pause(true);
      frame(info);
      if(!court)pause(panelPaused);
    };
    return player;
  }
  window.CattleSound={create,reading};
})();
