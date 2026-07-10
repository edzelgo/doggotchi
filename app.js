/* ============================================================
   DogGotchi — a Tamagotchi-style dog walk tracker
   Combined logic: a live "need" meter that drains over time,
   plus scheduled walk times that spike the need when they pass.
   ============================================================ */

const STORE_KEY = 'doggotchi.v1';
const $ = (sel) => document.querySelector(sel);

/* ---------- State ---------- */
const defaultState = () => ({
  dogName: 'Buddy',
  walkTimes: ['08:00', '13:00', '19:00'], // scheduled targets (HH:MM, sorted)
  intervalHours: 6,                        // gets restless this long after a walk
  lastWalk: Date.now(),                    // timestamp of most recent walk
  history: [],                             // array of timestamps (newest last)
  notifications: false,
  sound: true,
  createdAt: Date.now(),
});

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    return Object.assign(defaultState(), JSON.parse(raw));
  } catch {
    return defaultState();
  }
}
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
}

/* ---------- Time helpers ---------- */
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function pad(n) { return String(n).padStart(2, '0'); }
function fmtClock(d) { return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }

// "HH:MM" applied to a given date's day -> timestamp
function timeOnDay(hhmm, baseDate) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(baseDate);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

// Nearest future scheduled walk (timestamp) from `now`.
function nextScheduled(now) {
  const today = new Date(now);
  const candidates = [];
  for (const t of state.walkTimes) {
    candidates.push(timeOnDay(t, today));
    candidates.push(timeOnDay(t, new Date(now + DAY))); // tomorrow's copy
  }
  const future = candidates.filter((ts) => ts > now).sort((a, b) => a - b);
  return future.length ? future[0] : null;
}

// Most recent scheduled time that has already passed (timestamp), else null.
function lastScheduledBefore(now) {
  const candidates = [];
  for (const t of state.walkTimes) {
    candidates.push(timeOnDay(t, new Date(now)));
    candidates.push(timeOnDay(t, new Date(now - DAY))); // yesterday's copy
  }
  const past = candidates.filter((ts) => ts <= now).sort((a, b) => b - a);
  return past.length ? past[0] : null;
}

/* ---------- Core: how badly does the dog need a walk? (0–100) ---------- */
function computeNeed(now) {
  // 1) Time-based drain since last walk.
  const elapsed = now - state.lastWalk;
  const base = clamp((elapsed / (state.intervalHours * HOUR)) * 100, 0, 100);

  // 2) Schedule-based spike: if a scheduled walk passed since we last walked,
  //    the dog is "due" — need ramps from 50 up to 100 over 2 hours overdue.
  let scheduled = 0;
  if (state.walkTimes.length) {
    const lastSched = lastScheduledBefore(now);
    if (lastSched !== null && lastSched > state.lastWalk) {
      const overdue = now - lastSched;
      scheduled = clamp(50 + (overdue / (2 * HOUR)) * 50, 50, 100);
    } else {
      // Anticipation: within 20 min before an upcoming scheduled walk.
      const next = nextScheduled(now);
      if (next !== null) {
        const until = next - now;
        if (until < 20 * 60 * 1000) {
          scheduled = clamp(45 - (until / (20 * 60 * 1000)) * 45, 0, 45);
        }
      }
    }
  }
  return Math.round(Math.max(base, scheduled));
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/* ---------- Mood tiers ---------- */
const MOODS = [
  { max: 25,  key: 'happy',     msg: ['Tail wagging! 🐾', 'So happy right now!', 'Best day ever!'] },
  { max: 50,  key: 'good',      msg: ['Feeling good 🙂', 'Chilling out.', 'All good here.'] },
  { max: 75,  key: 'antsy',     msg: ['Getting restless… 👀', 'Hmm, walkies soon?', 'A bit antsy.'] },
  { max: 92,  key: 'need',      msg: ['I really need to go out! 🚪', 'Walk me pleaaase!', 'Gotta go, gotta go!'] },
  { max: 101, key: 'desperate', msg: ['WALK ME NOW! 🚨', 'Emergency!! 🥺', 'Can’t hold it!!'] },
];
function moodFor(need) {
  return MOODS.find((m) => need < m.max) || MOODS[MOODS.length - 1];
}
// Pick a stable-ish message so it doesn't flicker every tick.
let lastMoodKey = null, lastMsg = '';
function moodMessage(mood) {
  if (mood.key !== lastMoodKey) {
    lastMoodKey = mood.key;
    lastMsg = mood.msg[Math.floor(Math.random() * mood.msg.length)];
  }
  return lastMsg;
}

/* ---------- Rendering ---------- */
const dogEl = $('#dog').parentElement.parentElement; // dogWrap for mood classes
const moodClasses = ['mood-happy', 'mood-good', 'mood-antsy', 'mood-need', 'mood-desperate'];

function meterColor(need) {
  if (need < 50) return 'var(--ok)';
  if (need < 75) return 'var(--warn)';
  return 'var(--bad)';
}

function humanCountdown(ms) {
  if (ms <= 0) return 'now';
  const h = Math.floor(ms / HOUR);
  const m = Math.floor((ms % HOUR) / (60 * 1000));
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function renderMain(now) {
  const need = computeNeed(now);
  const mood = moodFor(need);

  // dog mood classes
  const wrap = $('#dogWrap');
  moodClasses.forEach((c) => wrap.classList.remove(c));
  wrap.classList.add('mood-' + mood.key);

  $('#moodMsg').textContent = moodMessage(mood);
  $('#dogNameLabel').textContent = state.dogName || 'Dog';
  $('#clock').textContent = fmtClock(new Date(now));

  const fill = $('#meterFill');
  fill.style.width = need + '%';
  fill.style.background = meterColor(need);
  $('#meterPct').textContent = need + '%';

  // next scheduled walk line
  const next = nextScheduled(now);
  if (next !== null && state.walkTimes.length) {
    const d = new Date(next);
    $('#nextWalk').textContent = `Next walk: ${fmtClock(d)} (in ${humanCountdown(next - now)})`;
  } else {
    $('#nextWalk').textContent = 'No scheduled walks — using the timer only.';
  }
}

function fmtDayTime(ts) {
  const d = new Date(ts);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const yest = new Date(Date.now() - DAY);
  const isYest = d.toDateString() === yest.toDateString();
  const day = isToday ? 'Today' : isYest ? 'Yesterday' : `${d.getMonth() + 1}/${d.getDate()}`;
  return `${day} ${fmtClock(d)}`;
}

function walksToday() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  return state.history.filter((ts) => ts >= start.getTime()).length;
}

// Streak = consecutive days (ending today or yesterday) with >=1 walk.
function computeStreak() {
  if (!state.history.length) return 0;
  const days = new Set(state.history.map((ts) => new Date(ts).toDateString()));
  let streak = 0;
  let cursor = new Date(); cursor.setHours(0, 0, 0, 0);
  // allow today to be missing (streak continues from yesterday)
  if (!days.has(cursor.toDateString())) cursor = new Date(cursor.getTime() - DAY);
  while (days.has(cursor.toDateString())) {
    streak++;
    cursor = new Date(cursor.getTime() - DAY);
  }
  return streak;
}

function renderStats() {
  const target = state.walkTimes.length || 0;
  $('#stWalksToday').textContent = target ? `${walksToday()}/${target}` : String(walksToday());
  $('#stStreak').textContent = computeStreak();
  $('#stTotal').textContent = state.history.length;
  $('#stLast').textContent = state.history.length ? fmtClock(new Date(state.lastWalk)) : '—';

  const list = $('#historyList');
  if (!state.history.length) {
    list.innerHTML = '<li class="muted">No walks yet.</li>';
    return;
  }
  const recent = state.history.slice(-12).reverse();
  list.innerHTML = recent.map((ts) => `<li><span>🦮 walked</span><span>${fmtDayTime(ts)}</span></li>`).join('');
}

/* ---------- Settings view ---------- */
function renderSettings() {
  $('#setName').value = state.dogName;
  $('#setInterval').value = state.intervalHours;
  $('#intervalLabel').textContent = state.intervalHours;
  $('#setNotif').checked = state.notifications;
  $('#setSound').checked = state.sound;
  renderTimeChips();
  updateNotifHint();
}
function renderTimeChips() {
  const wrap = $('#timesList');
  if (!state.walkTimes.length) {
    wrap.innerHTML = '<span class="muted tiny">No scheduled times.</span>';
    return;
  }
  wrap.innerHTML = state.walkTimes
    .map((t, i) => `<span class="time-chip">${t}<button data-i="${i}" aria-label="remove ${t}">×</button></span>`)
    .join('');
  wrap.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => {
      state.walkTimes.splice(Number(b.dataset.i), 1);
      saveState(); renderTimeChips(); renderMain(Date.now());
    });
  });
}
function updateNotifHint() {
  const hint = $('#notifHint');
  if (!('Notification' in window)) {
    hint.textContent = 'This browser does not support notifications.';
  } else if (Notification.permission === 'denied') {
    hint.textContent = 'Notifications are blocked in your browser settings.';
  } else {
    hint.textContent = 'Reminders fire while the app is open. Keep it added to your home screen for best results.';
  }
}

/* ---------- Actions ---------- */
function doWalk() {
  const now = Date.now();
  state.lastWalk = now;
  state.history.push(now);
  if (state.history.length > 500) state.history = state.history.slice(-500);
  saveState();

  lastMoodKey = null; // refresh message
  const wrap = $('#dogWrap');
  wrap.classList.add('celebrate');
  setTimeout(() => wrap.classList.remove('celebrate'), 800);

  playJingle();
  toast(`${state.dogName} got walked! 🎉`);
  renderMain(now);
  renderStats();
  notifiedFor.clear(); // reset reminder debounce
}

/* ---------- View switching ---------- */
function showView(name) {
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.dataset.view !== name; });
  $('#btnStats').classList.toggle('is-active', name === 'stats');
  $('#btnSettings').classList.toggle('is-active', name === 'settings');
  if (name === 'stats') renderStats();
  if (name === 'settings') renderSettings();
}

/* ---------- Notifications ---------- */
const notifiedFor = new Set(); // debounce keys so we don't spam
async function enableNotifications() {
  if (!('Notification' in window)) return false;
  let perm = Notification.permission;
  if (perm === 'default') perm = await Notification.requestPermission();
  return perm === 'granted';
}
function fireNotification(title, body) {
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => {
        reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'doggotchi-walk', renotify: true });
      });
    } else {
      new Notification(title, { body, icon: 'icons/icon-192.png' });
    }
  } catch {}
}

// Check whether we should remind the user (called each tick).
function checkReminders(now) {
  if (!state.notifications || Notification.permission !== 'granted') return;

  // Remind when a scheduled walk has just passed (within its "hour" bucket).
  const lastSched = lastScheduledBefore(now);
  if (lastSched !== null && lastSched > state.lastWalk && now - lastSched < 90 * 60 * 1000) {
    const key = 'sched-' + lastSched;
    if (!notifiedFor.has(key)) {
      notifiedFor.add(key);
      fireNotification(`🦮 ${state.dogName} is due for a walk!`, `It's past ${fmtClock(new Date(lastSched))} — time to head out.`);
      return;
    }
  }
  // Also remind when need hits the "desperate" tier (timer path, no schedule).
  const need = computeNeed(now);
  if (need >= 92) {
    const bucket = Math.floor((now - state.lastWalk) / HOUR); // one per hour max
    const key = 'need-' + bucket;
    if (!notifiedFor.has(key)) {
      notifiedFor.add(key);
      fireNotification(`🚨 ${state.dogName} really needs a walk!`, `The walk meter is at ${need}%.`);
    }
  }
}

/* ---------- Sound (Web Audio) ---------- */
let audioCtx = null;
function beep(freq, dur = 0.12, type = 'square', when = 0, gain = 0.06) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime + when;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t); osc.stop(t + dur);
  } catch {}
}
function playClick() { beep(440, 0.06, 'square', 0, 0.04); }
function playJingle() {
  beep(523, 0.12, 'square', 0);
  beep(659, 0.12, 'square', 0.12);
  beep(784, 0.18, 'square', 0.24);
}

/* ---------- Toast ---------- */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => { el.hidden = true; }, 300);
  }, 2200);
}

/* ---------- Wire up events ---------- */
function bindEvents() {
  $('#btnWalk').addEventListener('click', () => { playClick(); doWalk(); showView('main'); });
  $('#btnStats').addEventListener('click', () => { playClick(); toggleView('stats'); });
  $('#btnSettings').addEventListener('click', () => { playClick(); toggleView('settings'); });

  function toggleView(name) {
    const current = [...document.querySelectorAll('.view')].find((v) => !v.hidden);
    showView(current && current.dataset.view === name ? 'main' : name);
  }

  // Settings inputs
  $('#setName').addEventListener('input', (e) => {
    state.dogName = e.target.value.trim() || 'Buddy';
    saveState(); $('#dogNameLabel').textContent = state.dogName;
  });
  $('#setInterval').addEventListener('input', (e) => {
    state.intervalHours = Number(e.target.value);
    $('#intervalLabel').textContent = state.intervalHours;
    saveState(); renderMain(Date.now());
  });
  $('#addTimeBtn').addEventListener('click', () => {
    const val = $('#newTime').value;
    if (!val) return;
    if (!state.walkTimes.includes(val)) {
      state.walkTimes.push(val);
      state.walkTimes.sort();
      saveState(); renderTimeChips(); renderMain(Date.now());
    }
  });
  $('#setSound').addEventListener('change', (e) => {
    state.sound = e.target.checked; saveState();
    if (state.sound) playClick();
  });
  $('#setNotif').addEventListener('change', async (e) => {
    if (e.target.checked) {
      const ok = await enableNotifications();
      state.notifications = ok;
      e.target.checked = ok;
      if (ok) { fireNotification('Reminders on 🐾', `We'll nudge you when ${state.dogName} needs a walk.`); }
      else { toast('Notifications not allowed'); }
    } else {
      state.notifications = false;
    }
    saveState(); updateNotifHint();
  });
  $('#resetBtn').addEventListener('click', () => {
    if (confirm('Reset DogGotchi? This clears all walk history and settings.')) {
      state = defaultState();
      saveState();
      lastMoodKey = null; notifiedFor.clear();
      renderSettings(); renderMain(Date.now()); renderStats();
      showView('main');
      toast('Fresh start! 🐶');
    }
  });

  // Tap the dog to give it attention (little wag + click)
  $('#stage').addEventListener('click', () => { playClick(); pet(); });
}

let petCooldown = false;
function pet() {
  if (petCooldown) return;
  petCooldown = true;
  const wrap = $('#dogWrap');
  wrap.classList.add('celebrate');
  setTimeout(() => { wrap.classList.remove('celebrate'); petCooldown = false; }, 800);
  beep(660, 0.08, 'sine', 0, 0.05);
}

/* ---------- PWA install prompt ---------- */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  $('#installBtn').hidden = false;
});
$('#installBtn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('#installBtn').hidden = true;
});
window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; });

/* ---------- Main loop ---------- */
function tick() {
  const now = Date.now();
  // only re-render the main view heavy bits if visible; countdown always cheap
  renderMain(now);
  checkReminders(now);
}

/* ---------- Boot ---------- */
function boot() {
  bindEvents();
  renderMain(Date.now());
  showView('main');
  tick();
  setInterval(tick, 1000);

  // Re-sync immediately when app regains focus (e.g. reopened on phone)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { lastMoodKey = null; tick(); renderStats(); }
  });

  // Register service worker for offline + installability
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
boot();
