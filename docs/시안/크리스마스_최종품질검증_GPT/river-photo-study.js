// Local study for the youngest age group. RiverMission owns observations, saves,
// photo hit testing, awards and the onward link. Only the field view is replaced.
window.openRiverPhotoStudy = async function (ui, sound) {
  const gallery = document.createElement('section');
  gallery.className = 'qa-river-places';
  gallery.setAttribute('aria-label', '두 장소 사진 보기');
  const stylesheet = document.createElement('style');
  stylesheet.textContent = `
    .qa-river-places{position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;
      justify-content:safe center;align-items:center;gap:10px;padding:128px 16px 20px;
      background:#e9dfc8;color:#302d25;font-family:inherit}
    .qa-river-places[hidden]{display:none}
    .qa-river-places button{display:grid;grid-template-columns:minmax(0,1fr) auto;
      align-items:center;width:min(100%,440px);min-height:44px;overflow:hidden;background:#fffaf0;
      border:1px solid #a69573;border-radius:12px;color:#302d25;font:inherit;cursor:pointer}
    .qa-river-places img{grid-column:1/-1;width:100%;height:clamp(78px,19dvh,190px);object-fit:cover}
    .qa-river-places strong,.qa-river-places small{padding:8px 12px;text-align:left}
    .qa-river-places small{color:#495d45}.qa-river-places button:focus-visible{outline:4px solid #17624f}
    .qa-photo-mode .gs-controls,.qa-photo-mode #gs-help{display:none}
    @media(max-height:430px) and (min-width:580px){
      .qa-river-places{flex-direction:row;padding:88px 24px 10px}
      .qa-river-places button{max-width:340px}.qa-river-places img{height:110px}}
  `;
  const places = [
    {id:'river', label:'강물 바라보기', src:window.riverStudyWater, alt:'나일강 물이 피로 변한 곳'},
    {id:'bank', label:'파낸 땅 살피기', src:window.RiverPitDetail, alt:'이전 탐사에서 촬영한 강기슭 구덩이 확대 사진'}
  ];
  let mission, act;
  let selected = null;
  let readyForPit = false;
  const buttons = new Map();
  for (const place of places) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.place = place.id;
    const image = new Image();
    image.src = place.src;
    image.alt = place.alt;
    await image.decode();
    const label = document.createElement('strong');
    const status = document.createElement('small');
    label.textContent = place.label;
    button.append(image, label, status);
    gallery.append(button);
    buttons.set(place.id, {image, label, status});
    button.addEventListener('click', () => {
      selected = place.id;
      const pos = RiverScenery.goalSpots[selected];
      mission.frame({...pos, region:selected, near:selected, moving:false});
      act();
    });
  }
  function refresh() {
    const goals = currentGoals.map(g => places.find(p => {
      const spot = RiverScenery.goalSpots[p.id];
      return spot.x === g.x && spot.z === g.z;
    })?.id);
    for (const place of places) {
      const {status, label} = buttons.get(place.id);
      status.textContent = goals.includes(place.id) ? '살펴볼 곳' : '다시 보기';
      label.textContent = place.label;
    }
    if (readyForPit) buttons.get('bank').label.textContent = '구덩이 사진 열기';
  }
  let currentGoals = [];
  const world = {
    setGoals(goals) { currentGoals = goals; refresh(); },
    setPaused(paused) {
      gallery.hidden = paused;
      if (!paused) requestAnimationFrame(refresh);
    },
    project() { return {x:.5,y:.5}; },
    setTier() {}, restore() {}, move() {}, pointTo() {},
    captureEvidence() {
      const src = buttons.get('bank').image;
      const canvas = document.createElement('canvas');
      canvas.width = src.naturalWidth;
      canvas.height = src.naturalHeight;
      canvas.getContext('2d').drawImage(src, 0, 0);
      // Visible inside edge of the pit in the existing river-pit.png photograph.
      const outline = [[.34,.54],[.40,.49],[.55,.48],[.67,.56],[.69,.65],[.60,.73],[.45,.76],[.34,.70],[.30,.62]];
      return {image:canvas.toDataURL('image/jpeg',.85), outline};
    }
  };
  document.head.append(stylesheet);
  const game = document.getElementById('gs-game');
  game.classList.add('qa-photo-mode');
  document.getElementById('goshen-world').after(gallery);
  ui.closePanel();
  mission = RiverMission.start({world,sound,ui:{...ui,hud(patch){
    if (!patch.visible) return ui.hud(patch);
    readyForPit = patch.objective === '오른쪽 강기슭에서 애굽 사람들이 판 땅 찍기';
    const objective = readyForPit ? '구덩이 사진을 열고 파낸 땅을 짚어 봐요'
      : currentGoals.length === 1 ? '남은 장소의 사진을 눌러요' : '사진을 골라 두 장소를 살펴봐요';
    ui.hud({...patch,actor:'휴 · 강기슭 사진',objective});
    refresh();
  },bind(actions){
    act = actions.act;
    ui.bind(actions);
  }}});
  return mission;
};
