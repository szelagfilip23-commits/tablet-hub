// --- PLAN LEKCJI DO DZIENNIKA (podmień tu swoje przedmioty w razie potrzeby) ---
const TIMETABLE = {
  "Poniedziałek": ["Język polski", "Edukacja zdrowotna", "Biologia", "Biologia", "WF", "Biznes", "Projektowanie stron internetowych", "Informatyka"],
  "Wtorek": ["Ekspolatcja urzadzeń technniki komputerowej", "Ekspolatcja urzadzeń technniki komputerowej", "Systemy operacyjne", "Systemy operacyjne", "Administracja sieci", "Eksplotacja urządzeń śieciowych", "Eksplotacja urządzeń śieciowych"],
  "Środa": ["Matemtyka", "Język Rosyjski", "Język polski", "Język polski", "Wychowanie Fizyczne", "Lokalne sieci komputerowe", "Lokalne sieci komputerowe", "Administracja sieci", "Administracja sieci"],
  "Czwartek": ["Geografia", "Matematyka", "Wychowanie Fizyczne", "Język Rosyjski", "Język angielski", "Edukacja obywatelska",],
  "Piątek": ["Zajęcia z wychowawcą", "Historia", "Matentyka", "Wychowanie fizyczne", "Geografia", "Język angielski"]
};

const DAYS_ORDER = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek"];

// --- NAWIGACJA I PRZESUWANIE EKRANÓW ---
const stageTrack = document.getElementById("stage-track");
const stageViewport = document.getElementById("stage-viewport");
const navBtns = document.querySelectorAll(".nav-btn");

let currentScreen = 1; // 0: Aplikacje, 1: Główny, 2: Notatnik, 3: Zadania
let touchStartX = 0;
let touchStartY = 0;

function goToScreen(index) {
  currentScreen = Math.max(0, Math.min(3, index));
  stageTrack.style.transform = `translateX(-${currentScreen * 25}%)`;
  navBtns.forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.screen) === currentScreen);
  });
}

navBtns.forEach((btn) => {
  btn.addEventListener("click", () => goToScreen(Number(btn.dataset.screen)));
});

stageViewport.addEventListener("touchstart", (e) => {
  if (e.touches.length !== 1) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });

stageViewport.addEventListener("touchend", (e) => {
  if (!e.changedTouches.length) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;

  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    if (dx < 0) goToScreen(currentScreen + 1);
    else goToScreen(currentScreen - 1);
  }
}, { passive: true });

// --- DZIENNIK I ALARM (WIDOKI WEWNĄTRZ APLIKACJI) ---
const appsGrid = document.getElementById("apps-grid");
const diaryView = document.getElementById("diary-view");
const alarmView = document.getElementById("alarm-view");
const openDiaryBtn = document.getElementById("open-diary-btn");
const openAlarmBtn = document.getElementById("open-alarm-btn");
const backButtons = document.querySelectorAll(".back-to-apps");

const dayTabsEl = document.getElementById("day-tabs");
const scheduleListEl = document.getElementById("schedule-list");
const todayDayLabel = document.getElementById("today-day-label");

let selectedDay = "Poniedziałek";

function getPolishWeekdayName(dateObj = new Date()) {
  const jsDay = dateObj.getDay();
  if (jsDay >= 1 && jsDay <= 5) return DAYS_ORDER[jsDay - 1];
  return "Poniedziałek";
}

function renderTimetable() {
  dayTabsEl.innerHTML = "";
  DAYS_ORDER.forEach((day) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "day-tab" + (day === selectedDay ? " active" : "");
    tab.textContent = day;
    tab.addEventListener("click", () => {
      selectedDay = day;
      renderTimetable();
    });
    dayTabsEl.appendChild(tab);
  });

  const lessons = TIMETABLE[selectedDay] || [];
  scheduleListEl.innerHTML = "";
  lessons.forEach((subject, idx) => {
    const row = document.createElement("div");
    row.className = "lesson-row";
    row.innerHTML = `<span><span class="lesson-num">${idx + 1}.</span>${subject}</span>`;
    scheduleListEl.appendChild(row);
  });
}

function showAppsGrid() {
  diaryView.classList.add("hidden");
  alarmView.classList.add("hidden");
  appsGrid.classList.remove("hidden");
}

openDiaryBtn.addEventListener("click", () => {
  const realDay = new Date().getDay();
  todayDayLabel.textContent =
    realDay >= 1 && realDay <= 5
      ? `Dzisiaj: ${DAYS_ORDER[realDay - 1]}`
      : "Weekend – podgląd planu tygodniowego";
  selectedDay = getPolishWeekdayName();
  renderTimetable();
  appsGrid.classList.add("hidden");
  alarmView.classList.add("hidden");
  diaryView.classList.remove("hidden");
});

openAlarmBtn.addEventListener("click", () => {
  appsGrid.classList.add("hidden");
  diaryView.classList.add("hidden");
  alarmView.classList.remove("hidden");
});

backButtons.forEach((btn) => btn.addEventListener("click", showAppsGrid));

// --- ALARM (Z DŹWIĘKIEM PRZEZ WEB AUDIO API) ---
const alarmTimeInput = document.getElementById("alarm-time-input");
const alarmToggleBtn = document.getElementById("alarm-toggle-btn");
const alarmTestBtn = document.getElementById("alarm-test-btn");
const alarmStatusText = document.getElementById("alarm-status-text");
const alarmTileSub = document.getElementById("alarm-tile-sub");

const ALARM_KEY = "tablet_hub_alarm_v1";
let alarmState = JSON.parse(localStorage.getItem(ALARM_KEY) || '{"enabled":false,"time":"06:30"}');
let alarmAudioCtx = null;
let alarmBeepInterval = null;
let lastAlarmMinuteKey = "";

function saveAlarm() {
  localStorage.setItem(ALARM_KEY, JSON.stringify(alarmState));
}

function updateAlarmUI() {
  alarmTimeInput.value = alarmState.time || "06:30";
  if (alarmState.enabled) {
    alarmToggleBtn.textContent = "Wyłącz alarm";
    alarmStatusText.textContent = `Alarm aktywny na godzinę ${alarmState.time}`;
    alarmTileSub.textContent = `Aktywny: ${alarmState.time}`;
  } else {
    alarmToggleBtn.textContent = "Włącz alarm";
    alarmStatusText.textContent = "Alarm jest wyłączony.";
    alarmTileSub.textContent = "Wyłączony";
  }
}

function startAlarmSound() {
  stopAlarmSound();
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!alarmAudioCtx) alarmAudioCtx = new AudioCtx();
    if (alarmAudioCtx.state === "suspended") alarmAudioCtx.resume();

    const beep = () => {
      const osc = alarmAudioCtx.createOscillator();
      const gain = alarmAudioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, alarmAudioCtx.currentTime);
      gain.gain.setValueAtTime(0.001, alarmAudioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.35, alarmAudioCtx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, alarmAudioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(alarmAudioCtx.destination);
      osc.start();
      osc.stop(alarmAudioCtx.currentTime + 0.38);
    };

    beep();
    alarmBeepInterval = setInterval(beep, 700);
  } catch {
    // Brak wsparcia dźwięku – modal i tak się pojawi
  }
}

function stopAlarmSound() {
  if (alarmBeepInterval) {
    clearInterval(alarmBeepInterval);
    alarmBeepInterval = null;
  }
}

alarmTimeInput.addEventListener("change", () => {
  alarmState.time = alarmTimeInput.value || "06:30";
  saveAlarm();
  updateAlarmUI();
});

alarmToggleBtn.addEventListener("click", () => {
  alarmState.time = alarmTimeInput.value || "06:30";
  alarmState.enabled = !alarmState.enabled;
  saveAlarm();
  updateAlarmUI();
});

alarmTestBtn.addEventListener("click", () => {
  startAlarmSound();
  triggerOverlayAlert({
    id: "__ALARM_TEST__",
    badge: "ALARM / BUDZIK",
    time: alarmTimeInput.value || clockEl.textContent,
    title: "Test alarmu – kliknij, aby wyłączyć dźwięk",
    buttonText: "✓ Wyłącz alarm"
  });
});

// --- ZEGAR, DATA I PRZYCIEMNIANIE 22:00 - 04:00 ---
const clockEl = document.getElementById("clock");
const dateEl = document.getElementById("date");
const nightDimmer = document.getElementById("night-dimmer");
const nightModeLabel = document.getElementById("night-mode-label");
const testNightBtn = document.getElementById("test-night-btn");

let manualNightPreview = false;

function isNightSchedule(hour) {
  return hour >= 22 || hour < 4;
}

function updateClockAndNightMode() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  clockEl.textContent = `${hh}:${mm}`;

  dateEl.textContent = now.toLocaleDateString("pl-PL", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });

  const autoNight = isNightSchedule(now.getHours());
  const nightActive = manualNightPreview || autoNight;
  nightDimmer.classList.toggle("active", nightActive);

  if (manualNightPreview) {
    nightModeLabel.textContent = "Podgląd przyciemnienia nocnego (włączony ręcznie)";
  } else if (autoNight) {
    nightModeLabel.textContent = "Tryb nocny aktywny (22:00–04:00)";
  } else {
    nightModeLabel.textContent = "Tryb dzienny (przyciemnia 22:00, rozjaśnia 04:00)";
  }
}

testNightBtn.addEventListener("click", () => {
  manualNightPreview = !manualNightPreview;
  testNightBtn.textContent = manualNightPreview ? "Wyłącz podgląd" : "Podgląd nocy";
  updateClockAndNightMode();
});

// --- POGODA (Open-Meteo: Rawa Mazowiecka) ---
const tempEl = document.getElementById("weather-temp");
const descEl = document.getElementById("weather-desc");

function mapWeatherCode(code) {
  if (code === 0) return "Bezchmurnie";
  if ([1, 2].includes(code)) return "Częściowe zachmurzenie";
  if (code === 3) return "Pochmurno";
  if ([45, 48].includes(code)) return "Mgła";
  if ([51, 53, 55, 61, 63, 65].includes(code)) return "Deszcz";
  if ([71, 73, 75, 77].includes(code)) return "Śnieg";
  if ([95, 96, 99].includes(code)) return "Burza";
  return "Zmienna pogoda";
}

async function loadWeather() {
  try {
    const url =
      "https://api.open-meteo.com/v1/forecast?latitude=51.7667&longitude=20.25&current=temperature_2m,weather_code&timezone=Europe%2FWarsaw";
    const res = await fetch(url);
    const data = await res.json();
    const t = Math.round(data.current.temperature_2m);
    const code = data.current.weather_code;
    tempEl.textContent = `${t}°C`;
    descEl.textContent = mapWeatherCode(code);
  } catch {
    descEl.textContent = "Brak połączenia z pogodą";
  }
}

// --- NOTATNIK ---
const notesArea = document.getElementById("notes-area");
const notesStatus = document.getElementById("notes-status");
const NOTES_KEY = "tablet_hub_notes_v1";

notesArea.value = localStorage.getItem(NOTES_KEY) || "";
notesArea.addEventListener("input", () => {
  localStorage.setItem(NOTES_KEY, notesArea.value);
  notesStatus.textContent = "Zapisano";
  clearTimeout(notesArea._t);
  notesArea._t = setTimeout(() => {
    notesStatus.textContent = "Zapisuje się automatycznie";
  }, 1200);
});

// --- ZADANIA NA GODZINĘ + BLOKUJĄCY MODAL ---
const taskForm = document.getElementById("task-form");
const taskTitleInput = document.getElementById("task-title");
const taskTimeInput = document.getElementById("task-time");
const taskListEl = document.getElementById("task-list");
const testAlertBtn = document.getElementById("test-alert-btn");

const alertBackdrop = document.getElementById("task-alert-backdrop");
const alertSweep = document.getElementById("task-alert-sweep");
const alertBadgeEl = document.getElementById("alert-badge");
const alertTimeEl = document.getElementById("alert-task-time");
const alertTitleEl = document.getElementById("alert-task-title");
const alertDoneBtn = document.getElementById("alert-done-btn");

const TASKS_KEY = "tablet_hub_tasks_v1";
let tasks = JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");
let activeAlertId = null;
let lastTriggeredMinuteKey = "";

function saveTasks() {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderTasks() {
  const sorted = [...tasks].sort((a, b) => a.time.localeCompare(b.time));
  taskListEl.innerHTML = "";

  if (!sorted.length) {
    taskListEl.innerHTML = `<li class="muted">Brak zaplanowanych zadań na konkretną godzinę.</li>`;
    return;
  }

  sorted.forEach((task) => {
    const li = document.createElement("li");
    li.className = "task-item" + (task.done ? " done" : "");

    const left = document.createElement("div");
    left.innerHTML = `<span class="task-time-badge">${task.time}</span><span class="task-name">${escapeHtml(task.title)}</span>`;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "delete-btn";
    delBtn.textContent = "Usuń";
    delBtn.addEventListener("click", () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      saveTasks();
      renderTasks();
    });

    li.appendChild(left);
    li.appendChild(delBtn);
    taskListEl.appendChild(li);
  });
}

function triggerOverlayAlert({ id, badge, time, title, buttonText }) {
  if (activeAlertId !== null) return;
  activeAlertId = id;
  alertBadgeEl.textContent = badge || "PRZYPOMNIENIE ZADANIA";
  alertTimeEl.textContent = time;
  alertTitleEl.textContent = title;
  alertDoneBtn.textContent = buttonText || "✓ Zrobione";

  alertBackdrop.classList.remove("hidden", "show", "animating");
  void alertBackdrop.offsetWidth;
  alertBackdrop.classList.add("animating");

  requestAnimationFrame(() => {
    alertBackdrop.classList.add("show");
  });
}

alertDoneBtn.addEventListener("click", () => {
  stopAlarmSound();
  if (
    activeAlertId &&
    activeAlertId !== "__TEST__" &&
    activeAlertId !== "__ALARM__" &&
    activeAlertId !== "__ALARM_TEST__"
  ) {
    tasks = tasks.map((t) => (t.id === activeAlertId ? { ...t, done: true } : t));
    saveTasks();
    renderTasks();
  }
  activeAlertId = null;
  alertBackdrop.classList.remove("show", "animating");
  alertBackdrop.classList.add("hidden");
});

alertBackdrop.addEventListener("click", (e) => {
  if (e.target === alertBackdrop || e.target === alertSweep) {
    e.stopPropagation();
  }
});

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = taskTitleInput.value.trim();
  const time = taskTimeInput.value;
  if (!title || !time) return;

  tasks.push({
    id: String(Date.now()) + Math.random().toString(16).slice(2, 6),
    title,
    time,
    done: false
  });
  saveTasks();
  renderTasks();
  taskTitleInput.value = "";
});

testAlertBtn.addEventListener("click", () => {
  triggerOverlayAlert({
    id: "__TEST__",
    badge: "PRZYPOMNIENIE ZADANIA",
    time: clockEl.textContent,
    title: "Przykładowe zadanie – kliknij ptaszek, aby odblokować ekran",
    buttonText: "✓ Zrobione"
  });
});

function checkTimers() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const currentHM = `${hh}:${mm}`;
  const minuteKey = `${now.toDateString()}_${currentHM}`;

  // Sprawdzanie alarmu
  if (alarmState.enabled && alarmState.time === currentHM && minuteKey !== lastAlarmMinuteKey) {
    lastAlarmMinuteKey = minuteKey;
    startAlarmSound();
    triggerOverlayAlert({
      id: "__ALARM__",
      badge: "ALARM / BUDZIK",
      time: currentHM,
      title: "Pobudka! Kliknij przycisk poniżej, aby wyłączyć alarm.",
      buttonText: "✓ Wyłącz alarm"
    });
    return;
  }

  // Sprawdzanie zadań na godzinę
  if (minuteKey === lastTriggeredMinuteKey) return;

  const dueTask = tasks.find((t) => !t.done && t.time === currentHM);
  if (dueTask) {
    lastTriggeredMinuteKey = minuteKey;
    triggerOverlayAlert({
      id: dueTask.id,
      badge: "PRZYPOMNIENIE ZADANIA",
      time: dueTask.time,
      title: dueTask.title,
      buttonText: "✓ Zrobione"
    });
  }
}

// Start
updateClockAndNightMode();
updateAlarmUI();
renderTasks();
loadWeather();
setInterval(updateClockAndNightMode, 1000);
setInterval(checkTimers, 1000);
setInterval(loadWeather, 15 * 60 * 1000);
