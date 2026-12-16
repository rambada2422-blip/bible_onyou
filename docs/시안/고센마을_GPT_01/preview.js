'use strict';

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
document.body.classList.toggle('player', params.get('player') === '1');

const scenes = [
  {
    title: '고센의 저녁', art: 'village', view: '마을 전경', spot: [56, 61],
    alt: '흙집 사이로 저녁빛이 비치고 가족 곁을 지나 짐 진 사람이 모퉁이로 걸어간다.',
    before: 'village-390x844', source: '제작 브랜치 · 첫 진입',
    note: '제작판은 땅 터치와 금빛 표식으로 첫 걸음을 안내한다. 개선 시안은 같은 자리에 사람의 움직임과 열려 있는 골목을 놓는다.'
  },
  {
    title: '벽돌 마당', art: 'yard', view: '일꾼이 도는 모퉁이', spot: [46, 45],
    alt: '두 일꾼이 짐을 지고 청록 천을 건 집 옆으로 돈다. 벽돌 뒤로 감독이 멀리 서 있다.',
    before: 'village-observation', source: '제작 브랜치 · 첫 관찰',
    note: '제작판의 첫 관찰은 수레에 관한 선택 창을 연다. 시안에서는 짐을 진 일꾼을 본 자리가 수첩에 남는다. 배치도에서 같은 모퉁이를 찾아볼 수 있다.'
  },
  {
    title: '수첩 속 벽돌 모형', art: 'notebook', view: '종이 모형의 재질 시안', spot: [37, 66],
    alt: '펼친 수첩 위의 종이 집, 바퀴 달린 나무 수레, 네모난 흙 작업대와 둥근 받침 위 벽돌.',
    before: 'model-help', source: 'main c110a56 · 도움 3단계',
    note: '최신 퍼즐의 모형 표시와 한 칸 도움을 유지한다. 시안에서는 같은 집을 종이 모형으로 확대해 보여 준다. 시제품에서는 모퉁이의 한 번 밀기만 연출한다.'
  }
];

// Three authored positions illustrate a single corner. The game owns movement and saves.
const poses = [
  {cart: [4,4], kid: [3,4], goal: '수레를 집 앞까지 한 칸 밀어 봐요.', action: '집 앞으로 한 칸 밀기'},
  {cart: [5,4], kid: [4,4], goal: '집 앞의 수레를 북쪽 줄로 옮겨 봐요.', action: '한 칸 밀기'},
  {cart: [5,3], kid: [5,4], goal: '수레가 집 옆 줄로 들어섰어요.', action: '마당 다시 보기'}
];
const hints = [
  null,
  {cell: [7,3], color: '#ffdb82', shape: 'M0 -13 26 0 0 13 -26 0Z', text: '목적지는 벽돌이 놓인 자리예요.'},
  {cell: [6,4], color: '#ffb178', shape: 'M-24 0 -24 -3 -4 -13 M4 -13 24 -3 24 0', text: '바로 앞의 집이 길을 막고 있어요.'},
  {cell: [5,5], color: '#93e2cb', shape: 'M-21 0a21 9 0 1 0 42 0a21 9 0 1 0 -42 0', text: '고리 친 한 칸에 서서 북쪽으로 밀어요.'}
];
const selectedScene = Number(params.get('scene'));
let scene = scenes[selectedScene] ? selectedScene : 0;
let comparing = false;
let visited = false;
let observed = false;
let modelRecorded = false;
let yardPlan = false;
let example = false;
let overlay = false;
let south = false;
let step = 1;
let hintLevel = 0;

function position(element, [column, row]) {
  const x = 290 + (column - row) * 32;
  const y = 58 + (column + row) * 16;
  element.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
}

function stampRecord() {
  const record = byId('record').parentElement;
  record.classList.remove('new');
  requestAnimationFrame(() => record.classList.add('new'));
}

function selectScene(index, focus = false) {
  scene = index;
  yardPlan = false;
  example = false;
  overlay = false;
  step = 1;
  hintLevel = 0;
  south = false;
  byId('feedback').textContent = '';
  render();
  if (focus && !comparing) byId('title').focus({preventScroll: true});
}

function drawBoard() {
  const boardVisible = yardPlan || example;
  byId('slice').hidden = !overlay;
  byId('board').classList.toggle('detail', example);
  byId('board').hidden = !boardVisible;
  byId('art').hidden = boardVisible;
  byId('floor').src = 'art/' + (example ? 'model' : 'yard') + '-layout.svg';
  byId('figures').toggleAttribute('hidden', !example);
  position(byId('cart'), poses[step].cart);
  position(byId('avatar'), south ? [5,5] : poses[step].kid);

  const hint = hints[hintLevel];
  byId('marker').toggleAttribute('hidden', !hint);
  if (hint) {
    position(byId('marker'), hint.cell);
    byId('rim').setAttribute('d', hint.shape);
    byId('mark').setAttribute('d', hint.shape);
    byId('mark').setAttribute('stroke', hint.color);
  }
}

function currentAction() {
  if (scene === 0) return {goal: '짐을 진 사람이 어느 길로 가는지 살펴봐요.', action: '골목으로 걷기'};
  if (scene === 1 && observed) return {goal: '같은 모퉁이를 수첩에서 찾아봐요.', action: '수첩 펼치기'};
  if (scene === 1) return {goal: '일꾼이 어디에서 방향을 바꾸는지 살펴봐요.', action: '모퉁이 살피기'};
  if (example) return poses[step];
  return {goal: '수첩을 펴고 마당에서 본 집을 찾아봐요.', action: '모형 펼치기'};
}

function render() {
  const current = scenes[scene];
  document.querySelectorAll('[data-scene]').forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === scene));
  });
  if (comparing) {
    byId('before-label').textContent = current.source + ' · 390×844';
    byId('before').src = 'captures/' + current.before + '.jpg';
    const reviewMoment = scene === 2 ? '&moment=help' : '';
    byId('after').src = 'index.html?player=1&scene=' + scene + reviewMoment;
    byId('compare-note').textContent = current.note;
    return;
  }

  byId('context').textContent = scene === 2 ? '탐험대 이야기 · 수첩 속 모형' : '탐험대 이야기 · 출 1:8–14 배경';
  byId('title').textContent = current.title;
  byId('art').src = 'art/' + current.art + '.webp';
  byId('art').alt = current.alt;
  let view = current.view;
  if (yardPlan) view = '마당 배치도 · 북쪽 ↗';
  if (example) view = '모퉁이 한 번 밀기 · 조작 예시';
  if (overlay) view = '왼쪽은 실제 마당 · 오른쪽은 수첩';
  byId('viewname').textContent = view;
  byId('layout').hidden = scene !== 1 && !(example && observed);
  byId('layout').textContent = example
    ? (overlay ? '모형만 보기' : '마당 겹쳐 보기')
    : (yardPlan ? '마당 그림 보기' : '배치도 보기');

  const {goal, action} = currentAction();
  byId('goal').textContent = goal;
  byId('action-name').textContent = action;
  const spot = byId('spot');
  spot.setAttribute('aria-label', action);
  spot.style.left = current.spot[0] + '%';
  spot.style.top = current.spot[1] + '%';
  spot.hidden = example || yardPlan;

  byId('stance').hidden = !example || step !== 1;
  byId('west').setAttribute('aria-pressed', String(!south));
  byId('south').setAttribute('aria-pressed', String(south));
  byId('skip').hidden = scene !== 1 || observed;
  byId('help').hidden = !example;
  byId('help').disabled = step !== 1;
  byId('help').textContent = hintLevel ? '도움 ' + hintLevel + '/3' : '도움';
  byId('undo').hidden = !example;
  byId('undo').disabled = step === 0;
  let record = '수첩에 남긴 장소가 없어요.';
  if (visited) record = '수첩에 남긴 장소 · 마을 입구';
  if (observed) record = '수첩에 남긴 장소 · 벽돌 마당의 모퉁이';
  if (modelRecorded && scene === 2) record = '모형 기록 · 집 옆으로 옮긴 수레';
  byId('record').textContent = record;
  drawBoard();
}

function act() {
  const feedback = byId('feedback');
  overlay = false;
  feedback.textContent = '';
  if (scene === 0) {
    visited = true;
    selectScene(1, true);
    stampRecord();
    return;
  }
  if (scene === 1) {
    if (observed) return selectScene(2, true);
    observed = true;
    feedback.textContent = '청록 천이 걸린 집 옆에서 짐 진 사람이 돌아갔어요.';
    stampRecord();
  } else if (!example) {
    example = true;
    feedback.textContent = observed
      ? '청록 천이 걸린 바로 그 집이에요.'
      : '둥근 받침이 목적지예요. 도움이 필요하면 아래 단추를 눌러요.';
  } else if (step === 1 && !south) {
    feedback.textContent = '집 앞에 수레가 멈췄어요. 설 자리를 바꿔 볼까요?';
  } else if (step < 2) {
    step++;
    hintLevel = 0;
    south = false;
    if (step === 2) {
      modelRecorded = true;
      stampRecord();
      feedback.textContent = '모형에서 한 번 밀어 봤어요. 되돌리면 다른 자리도 볼 수 있어요.';
    }
  } else {
    return selectScene(1, true);
  }
  render();
}

byId('action').onclick = byId('spot').onclick = act;
byId('layout').onclick = () => {
  if (example) overlay = !overlay;
  else yardPlan = !yardPlan;
  render();
};
byId('skip').onclick = () => selectScene(2, true);
byId('help').onclick = () => {
  overlay = false;
  hintLevel = Math.min(hints.length - 1, hintLevel + 1);
  byId('feedback').textContent = hints[hintLevel].text;
  render();
};
for (const [id, isSouth] of [['west', false], ['south', true]]) {
  byId(id).onclick = () => {
    overlay = false;
    south = isSouth;
    byId('feedback').textContent = '';
    render();
  };
}
byId('undo').onclick = () => {
  overlay = false;
  south = false;
  step = Math.max(0, step - 1);
  hintLevel = 0;
  byId('feedback').textContent = '바로 전 모형 배치로 돌아왔어요.';
  render();
};
byId('compare').onclick = () => {
  comparing = !comparing;
  byId('play').hidden = comparing;
  byId('comparison').hidden = !comparing;
  byId('compare').setAttribute('aria-pressed', String(comparing));
  byId('compare').textContent = comparing ? '시안으로 돌아가기' : '화면 비교';
  render();
};
document.querySelectorAll('[data-scene]').forEach((button, index) => {
  button.onclick = () => selectScene(index);
});
if (scene === 2 && params.get('moment') === 'help') {
  example = true;
  hintLevel = 3;
  byId('feedback').textContent = hints[hintLevel].text;
}
render();
