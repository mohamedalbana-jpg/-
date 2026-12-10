const scenes = [...document.querySelectorAll('.scene')];
const progress = document.getElementById('progress');
let current = 0;
let timer;

progress.innerHTML = scenes.map(() => '<i></i>').join('');
const dots = [...progress.querySelectorAll('i')];

function showScene(index) {
  current = (index + scenes.length) % scenes.length;
  scenes.forEach((scene, i) => scene.classList.toggle('active', i === current));
  dots.forEach((dot, i) => dot.classList.toggle('active', i === current));
  clearInterval(timer);
  timer = setInterval(nextScene, 9000);
}

function nextScene() {
  showScene(current + 1);
}

document.getElementById('prevScene').addEventListener('click', () => showScene(current - 1));
document.getElementById('nextScene').addEventListener('click', nextScene);
document.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') showScene(current - 1);
  if (event.key === 'ArrowRight') showScene(current + 1);
});

showScene(0);
