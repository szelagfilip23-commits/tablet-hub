// Współrzędne geograficzne do pogody (obecnie: okolice Rawy Mazowieckiej)
const LAT = 51.67088237185126;
const LON = 20.36516393815088;

// --- 1. ZEGAR I DATA ---
function updateClock() {
  const now = new Date();
  
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('clock').textContent = `${hours}:${minutes}`;

  const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
  document.getElementById('date').textContent = now.toLocaleDateString('pl-PL', options);
}

updateClock();
setInterval(updateClock, 1000); // Odświeżanie co 1 sekundę (lekkie dla 2GB RAM)

// --- 2. POGODA (Open-Meteo API - bez klucza API) ---
function getWeatherDescription(code) {
  if (code === 0) return 'Bezchmurnie';
  if (code <= 3) return 'Lekkie zachmurzenie';
  if (code <= 48) return 'Mgła';
  if (code <= 67) return 'Deszcz';
  if (code <= 77) return 'Śnieg';
  if (code <= 82) return 'Przelotne opady';
  if (code >= 95) return 'Burza';
  return 'Pochmurno';
}

async function fetchWeather() {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current_weather=true`;
    const response = await fetch(url);
    const data = await response.json();
    
    const temp = Math.round(data.current_weather.temperature);
    const code = data.current_weather.weathercode;
    
    document.getElementById('temp').textContent = `${temp}°C`;
    document.getElementById('weather-desc').textContent = getWeatherDescription(code);
  } catch (error) {
    document.getElementById('weather-desc').textContent = 'Brak połączenia z pogodą';
  }
}

fetchWeather();
setInterval(fetchWeather, 1800000); // Odświeżanie pogody co 30 minut

// --- 3. NOTATNIK / LISTA ZADAŃ ---
const taskInput = document.getElementById('task-input');
const addBtn = document.getElementById('add-btn');
const taskList = document.getElementById('task-list');

// Wczytanie zapisanych zadań z pamięci przeglądarki
let tasks = JSON.parse(localStorage.getItem('tablet_tasks')) || [];

function saveAndRender() {
  localStorage.setItem('tablet_tasks', JSON.stringify(tasks));
  renderTasks();
}

function renderTasks() {
  taskList.innerHTML = '';
  tasks.forEach((task, index) => {
    const li = document.createElement('li');
    li.className = `task-item ${task.done ? 'done' : ''}`;
    
    const span = document.createElement('span');
    span.className = 'task-text';
    span.textContent = task.text;
    // Kliknięcie w tekst odznacza/zaznacza zadanie
    span.onclick = () => {
      tasks[index].done = !tasks[index].done;
      saveAndRender();
    };

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = 'Usuń';
    delBtn.onclick = () => {
      tasks.splice(index, 1);
      saveAndRender();
    };

    li.appendChild(span);
    li.appendChild(delBtn);
    taskList.appendChild(li);
  });
}

function addTask() {
  const text = taskInput.value.trim();
  if (text !== '') {
    tasks.push({ text: text, done: false });
    taskInput.value = '';
    saveAndRender();
  }
}

addBtn.addEventListener('click', addTask);
taskInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') addTask();
});

renderTasks();