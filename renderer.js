// --- Sound effects ---
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new AudioCtx();
  return audioCtx;
}

function playStartSound() {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
    osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.4);
  } catch (_) {}
}

function playEndSound() {
  try {
    const ctx = getAudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'triangle';
      const t = ctx.currentTime + i * 0.2;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  } catch (_) {}
}

// --- DOM elements ---
const elMinutes = document.getElementById('minutes');
const elSeconds = document.getElementById('seconds');
const elProgress = document.getElementById('progress-ring');
const elSession = document.getElementById('session-count');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const tabs = document.querySelectorAll('.tab');
const btnTop = document.getElementById('btn-top');
const btnMin = document.getElementById('btn-min');
const btnClose = document.getElementById('btn-close');

const setWork = document.getElementById('set-work');
const setShort = document.getElementById('set-short');
const setLong = document.getElementById('set-long');
const setInterval = document.getElementById('set-interval');

// --- State ---
const CIRCUMFERENCE = 2 * Math.PI * 90; // ~565.48

let mode = 'work';
let durations = {
  work: 25 * 60,
  shortBreak: 1 * 60,
  longBreak: 15 * 60,
};
let longBreakInterval = 4;
let timeLeft = durations.work;
let totalTime = durations.work;
let timerId = null;
let sessionCount = 0;
let isRunning = false;

// --- Init ---
elProgress.style.strokeDasharray = CIRCUMFERENCE;
elProgress.style.strokeDashoffset = '0';
updateDisplay();

// --- Tab switching ---
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    if (isRunning) return; // lock during run
    tabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    mode = tab.dataset.mode;
    resetTimer();
  });
});

// --- Settings ---
function readSettings() {
  durations.work = Math.max(1, parseInt(setWork.value) || 25) * 60;
  durations.shortBreak = Math.max(1, parseInt(setShort.value) || 1) * 60;
  durations.longBreak = Math.max(1, parseInt(setLong.value) || 15) * 60;
  longBreakInterval = Math.max(1, parseInt(setInterval.value) || 4);
}

[setWork, setShort, setLong, setInterval].forEach((input) => {
  input.addEventListener('change', () => {
    readSettings();
    resetTimer();
  });
});

// --- Timer logic ---
function resetTimer() {
  pauseTimer();
  timeLeft = durations[mode];
  totalTime = durations[mode];
  updateDisplay();
  elProgress.style.transition = 'none';
  elProgress.style.strokeDashoffset = '0';
  elProgress.classList.toggle('break', mode !== 'work');
}

function toggleTimer() {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function startTimer() {
  readSettings();
  if (!timerId) {
    timeLeft = durations[mode];
    totalTime = durations[mode];
  }
  isRunning = true;
  btnStart.classList.add('hidden');
  btnPause.classList.remove('hidden');

  elProgress.style.transition = 'none';
  updateProgressRing();

  playStartSound();

  timerId = setInterval(tick, 1000);
}

function pauseTimer() {
  isRunning = false;
  clearInterval(timerId);
  timerId = null;
  btnStart.classList.remove('hidden');
  btnPause.classList.add('hidden');
}

function tick() {
  timeLeft--;
  updateDisplay();
  updateProgressRing();

  if (timeLeft <= 0) {
    finishSession();
  }
}

function updateDisplay() {
  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;
  elMinutes.textContent = String(m).padStart(2, '0');
  elSeconds.textContent = String(s).padStart(2, '0');
}

function updateProgressRing() {
  const offset = CIRCUMFERENCE * (1 - timeLeft / totalTime);
  elProgress.style.transition = 'stroke-dashoffset 1s linear';
  elProgress.style.strokeDashoffset = offset;
}

function finishSession() {
  clearInterval(timerId);
  timerId = null;
  isRunning = false;
  btnStart.classList.remove('hidden');
  btnPause.classList.add('hidden');

  if (mode === 'work') {
    sessionCount++;
    elSession.textContent = `已完成: ${sessionCount} 个番茄`;
  }

  playEndSound();

  // Notify
  const titles = { work: '🍅 工作完成！', shortBreak: '☕ 短休息结束', longBreak: '🌴 长休息结束' };
  const bodies = { work: '干得漂亮！休息一下吧。', shortBreak: '休息结束，继续加油！', longBreak: '充分休息完毕，开始工作吧！' };
  if (window.electronAPI) {
    window.electronAPI.notify({ title: titles[mode], body: bodies[mode] });
  }

  // Auto switch
  if (mode === 'work') {
    if (sessionCount % longBreakInterval === 0) {
      switchMode('longBreak');
    } else {
      switchMode('shortBreak');
    }
    startTimer();
  } else {
    switchMode('work');
    updateDisplay();
  }
}

function switchMode(newMode) {
  mode = newMode;
  tabs.forEach((t) => t.classList.remove('active'));
  const target = document.querySelector(`.tab[data-mode="${newMode}"]`);
  if (target) target.classList.add('active');
  timeLeft = durations[mode];
  totalTime = durations[mode];

  elProgress.style.transition = 'none';
  elProgress.style.strokeDashoffset = '0';
  elProgress.classList.toggle('break', mode !== 'work');
}

// --- Button events ---
btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', () => {
  pauseTimer();
  timeLeft = durations[mode];
  totalTime = durations[mode];
  updateDisplay();
  elProgress.style.transition = 'none';
  elProgress.style.strokeDashoffset = '0';
});

// --- Title bar ---
btnTop.addEventListener('click', () => {
  btnTop.classList.toggle('active');
  const on = btnTop.classList.contains('active');
  btnTop.style.color = on ? '#e94560' : '#aaa';
  if (window.electronAPI) window.electronAPI.alwaysOnTop(on);
});

btnMin.addEventListener('click', () => {
  if (window.electronAPI) window.electronAPI.minimize();
});

btnClose.addEventListener('click', () => {
  if (window.electronAPI) window.electronAPI.close();
});

// --- Init display ---
readSettings();
resetTimer();
