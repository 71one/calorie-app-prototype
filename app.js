const STORAGE_KEY = "calorie-app-prototype-v1";
const meals = ["早餐", "午餐", "晚餐", "加餐"];

const defaultFoods = [
  { name: "米饭", calories: 116, protein: 2.6, carbs: 25.9, fat: 0.3 },
  { name: "鸡胸肉", calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  { name: "鸡蛋", calories: 143, protein: 12.6, carbs: 1.1, fat: 9.5 },
  { name: "牛奶", calories: 54, protein: 3.4, carbs: 5, fat: 3.2 },
  { name: "燕麦", calories: 389, protein: 16.9, carbs: 66.3, fat: 6.9 },
  { name: "香蕉", calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3 },
  { name: "西兰花", calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4 },
  { name: "三文鱼", calories: 208, protein: 20, carbs: 0, fat: 13 },
  { name: "牛肉", calories: 250, protein: 26, carbs: 0, fat: 15 },
  { name: "苹果", calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2 }
];

const defaultState = {
  profile: {
    gender: "female",
    age: 28,
    height: 168,
    weight: 62,
    targetWeight: 58,
    activity: 1.375,
    goal: "lose"
  },
  foods: defaultFoods,
  diary: {},
  weights: {}
};

let state = loadState();
let activeDate = toDateInputValue(new Date());
let currentView = "dashboard";

const $ = (id) => document.getElementById(id);

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return structuredClone(defaultState);
    return {
      ...structuredClone(defaultState),
      ...saved,
      profile: { ...defaultState.profile, ...saved.profile },
      foods: saved.foods?.length ? saved.foods : defaultFoods,
      diary: saved.diary || {},
      weights: saved.weights || {}
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function toDateInputValue(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatDateLabel(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" });
}

function ensureDay(date = activeDate) {
  if (!state.diary[date]) {
    state.diary[date] = { foods: [], exercises: [], water: 0 };
  }
  return state.diary[date];
}

function calculateTargets() {
  const p = state.profile;
  const bmr =
    p.gender === "male"
      ? 10 * p.weight + 6.25 * p.height - 5 * p.age + 5
      : 10 * p.weight + 6.25 * p.height - 5 * p.age - 161;
  const tdee = bmr * Number(p.activity);
  const adjustment = p.goal === "lose" ? -450 : p.goal === "gain" ? 300 : 0;
  const target = Math.max(1200, Math.round(tdee + adjustment));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), target };
}

function getFood(name) {
  return state.foods.find((food) => food.name === name);
}

function scaledNutrition(food, grams) {
  const factor = grams / 100;
  return {
    calories: Math.round(food.calories * factor),
    protein: round(food.protein * factor),
    carbs: round(food.carbs * factor),
    fat: round(food.fat * factor)
  };
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function getDayTotals(date = activeDate) {
  const day = ensureDay(date);
  return day.foods.reduce(
    (totals, item) => {
      totals.calories += item.calories;
      totals.protein += item.protein;
      totals.carbs += item.carbs;
      totals.fat += item.fat;
      return totals;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function getBurned(date = activeDate) {
  return ensureDay(date).exercises.reduce((sum, item) => sum + Number(item.calories), 0);
}

function getGoalLabel() {
  const labels = { lose: "减脂目标", maintain: "维持目标", gain: "增肌目标" };
  return labels[state.profile.goal];
}

function bindEvents() {
  $("activeDate").value = activeDate;
  $("activeDate").addEventListener("change", (event) => {
    activeDate = event.target.value;
    render();
  });

  $("prevDay").addEventListener("click", () => shiftDay(-1));
  $("nextDay").addEventListener("click", () => shiftDay(1));

  document.querySelectorAll(".nav-tab").forEach((button) => {
    button.addEventListener("click", () => {
      currentView = button.dataset.view;
      render();
    });
  });

  $("quickAddForm").addEventListener("submit", (event) => {
    event.preventDefault();
    addFoodEntry($("quickFood").value.trim(), Number($("quickGrams").value), $("quickMeal").value);
    $("quickFood").value = "";
    $("quickGrams").value = 100;
  });

  $("fillBreakfast").addEventListener("click", () => {
    addFoodEntry("鸡蛋", 50, "早餐", false);
    addFoodEntry("牛奶", 250, "早餐", false);
    addFoodEntry("燕麦", 40, "早餐", false);
    saveState();
    render();
  });

  $("clearDay").addEventListener("click", () => {
    state.diary[activeDate] = { foods: [], exercises: [], water: 0 };
    saveState();
    render();
  });

  $("exerciseForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("exerciseName").value.trim() || "运动";
    const calories = Math.max(0, Number($("exerciseCalories").value));
    ensureDay().exercises.push({ id: crypto.randomUUID(), name, calories });
    $("exerciseName").value = "";
    saveState();
    render();
  });

  $("addWater").addEventListener("click", () => {
    ensureDay().water += 1;
    saveState();
    render();
  });

  $("removeWater").addEventListener("click", () => {
    ensureDay().water = Math.max(0, ensureDay().water - 1);
    saveState();
    render();
  });

  $("foodSearch").addEventListener("input", renderFoods);

  $("foodForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const food = {
      name: $("foodName").value.trim(),
      calories: Number($("foodCalories").value),
      protein: Number($("foodProtein").value),
      carbs: Number($("foodCarbs").value),
      fat: Number($("foodFat").value)
    };
    if (!food.name) return;
    state.foods = state.foods.filter((item) => item.name !== food.name).concat(food);
    event.target.reset();
    $("foodProtein").value = 0;
    $("foodCarbs").value = 0;
    $("foodFat").value = 0;
    saveState();
    render();
  });

  $("weightForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const weight = Number($("weightInput").value);
    if (!weight) return;
    state.weights[activeDate] = weight;
    state.profile.weight = weight;
    saveState();
    render();
  });

  $("profileForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.profile = {
      gender: $("gender").value,
      age: Number($("age").value),
      height: Number($("height").value),
      weight: Number($("weight").value),
      targetWeight: Number($("targetWeight").value),
      activity: Number($("activity").value),
      goal: $("goal").value
    };
    saveState();
    render();
  });
}

function shiftDay(days) {
  const date = new Date(`${activeDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  activeDate = toDateInputValue(date);
  $("activeDate").value = activeDate;
  render();
}

function addFoodEntry(name, grams, meal, shouldRender = true) {
  const food = getFood(name);
  if (!food || !grams) return;
  const nutrition = scaledNutrition(food, grams);
  ensureDay().foods.push({
    id: crypto.randomUUID(),
    meal,
    name: food.name,
    grams,
    ...nutrition
  });
  saveState();
  if (shouldRender) render();
}

function removeFood(id) {
  ensureDay().foods = ensureDay().foods.filter((item) => item.id !== id);
  saveState();
  render();
}

function removeExercise(id) {
  ensureDay().exercises = ensureDay().exercises.filter((item) => item.id !== id);
  saveState();
  render();
}

function render() {
  ensureDay();
  renderNavigation();
  renderTopbar();
  renderProfile();
  renderSummary();
  renderMeals();
  renderExercises();
  renderFoods();
  renderHistory();
  renderCharts();
}

function renderNavigation() {
  document.querySelectorAll(".nav-tab").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === currentView);
  });
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  $(`${currentView}View`).classList.add("active");
  const titles = {
    dashboard: "今日总览",
    diary: "饮食记录",
    foods: "食物数据库",
    weight: "体重追踪",
    history: "历史记录",
    profile: "用户资料"
  };
  $("viewTitle").textContent = titles[currentView];
}

function renderTopbar() {
  $("todayLabel").textContent = formatDateLabel(activeDate);
  $("activeDate").value = activeDate;
}

function renderProfile() {
  const p = state.profile;
  $("gender").value = p.gender;
  $("age").value = p.age;
  $("height").value = p.height;
  $("weight").value = p.weight;
  $("targetWeight").value = p.targetWeight;
  $("activity").value = String(p.activity);
  $("goal").value = p.goal;

  const targets = calculateTargets();
  $("bmrText").textContent = `${targets.bmr} kcal`;
  $("tdeeText").textContent = `${targets.tdee} kcal`;
  $("targetText").textContent = `${targets.target} kcal`;
  $("sideTarget").textContent = `${targets.target} kcal`;
  $("sideGoal").textContent = getGoalLabel();
  $("targetWeightText").textContent = `${p.targetWeight} kg`;
}

function renderSummary() {
  const totals = getDayTotals();
  const burned = getBurned();
  const { target } = calculateTargets();
  const remaining = target + burned - totals.calories;
  const water = ensureDay().water;
  const progress = Math.min(160, Math.round((totals.calories / target) * 100));

  $("consumedCalories").textContent = totals.calories;
  $("remainingCalories").textContent = remaining;
  $("burnedCalories").textContent = burned;
  $("waterCount").textContent = water;
  $("ringCalories").textContent = totals.calories;
  $("proteinText").textContent = `${round(totals.protein)}g`;
  $("carbsText").textContent = `${round(totals.carbs)}g`;
  $("fatText").textContent = `${round(totals.fat)}g`;
  $("progressText").textContent = `${progress}%`;

  const latestWeight = getLatestWeight();
  $("latestWeight").textContent = latestWeight ? `${latestWeight} kg` : "-- kg";
  $("weightInput").value = state.weights[activeDate] || state.profile.weight || "";
}

function renderMeals() {
  const container = $("mealList");
  container.innerHTML = "";
  const day = ensureDay();

  meals.forEach((meal) => {
    const entries = day.foods.filter((item) => item.meal === meal);
    const calories = entries.reduce((sum, item) => sum + item.calories, 0);
    const template = $("mealTemplate").content.cloneNode(true);
    template.querySelector("h4").textContent = meal;
    template.querySelector(".meal-heading span").textContent = `${calories} kcal`;
    const itemContainer = template.querySelector(".meal-items");

    if (!entries.length) {
      itemContainer.innerHTML = '<div class="empty-state">还没有记录</div>';
    } else {
      entries.forEach((entry) => {
        const row = document.createElement("div");
        row.className = "meal-item";
        row.innerHTML = `
          <div>
            <strong>${escapeHtml(entry.name)}</strong>
            <small>${entry.grams}g · 蛋白 ${entry.protein}g · 碳水 ${entry.carbs}g · 脂肪 ${entry.fat}g</small>
          </div>
          <strong>${entry.calories} kcal</strong>
          <button class="remove-button" type="button" aria-label="删除">x</button>
        `;
        row.querySelector("button").addEventListener("click", () => removeFood(entry.id));
        itemContainer.appendChild(row);
      });
    }

    container.appendChild(template);
  });
}

function renderExercises() {
  const container = $("exerciseList");
  container.innerHTML = "";
  const exercises = ensureDay().exercises;
  if (!exercises.length) {
    container.innerHTML = '<div class="empty-state">还没有运动记录</div>';
    return;
  }
  exercises.forEach((exercise) => {
    const row = document.createElement("div");
    row.className = "exercise-item";
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(exercise.name)}</strong>
        <small>运动消耗</small>
      </div>
      <div>
        <strong>${exercise.calories} kcal</strong>
        <button class="remove-button" type="button" aria-label="删除">x</button>
      </div>
    `;
    row.querySelector("button").addEventListener("click", () => removeExercise(exercise.id));
    container.appendChild(row);
  });
}

function renderFoods() {
  const list = $("foodTable");
  const query = $("foodSearch").value.trim().toLowerCase();
  const foods = state.foods.filter((food) => food.name.toLowerCase().includes(query));
  list.innerHTML = "";

  $("foodSuggestions").innerHTML = state.foods
    .map((food) => `<option value="${escapeHtml(food.name)}"></option>`)
    .join("");

  foods.forEach((food) => {
    const row = document.createElement("div");
    row.className = "food-row";
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(food.name)}</strong>
        <small>${food.calories} kcal / 100g · 蛋白 ${food.protein}g · 碳水 ${food.carbs}g · 脂肪 ${food.fat}g</small>
      </div>
      <button type="button" aria-label="添加 ${escapeHtml(food.name)}">+</button>
    `;
    row.querySelector("button").addEventListener("click", () => {
      currentView = "dashboard";
      $("quickFood").value = food.name;
      $("quickGrams").focus();
      render();
    });
    list.appendChild(row);
  });
}

function renderHistory() {
  const container = $("historyGrid");
  container.innerHTML = "";
  const { target } = calculateTargets();
  getDateRange(14).forEach((date) => {
    const totals = getDayTotals(date);
    const day = ensureDay(date);
    const status = totals.calories === 0 ? "未记录" : Math.abs(totals.calories - target) <= 150 ? "接近目标" : totals.calories > target ? "超出目标" : "低于目标";
    const card = document.createElement("button");
    card.className = "history-card";
    card.type = "button";
    card.innerHTML = `
      <span>${formatDateLabel(date)}</span>
      <strong>${totals.calories} kcal</strong>
      <small>${day.foods.length} 条饮食 · ${day.exercises.length} 条运动 · ${day.water} 杯水</small>
      <span class="status">${status}</span>
    `;
    card.addEventListener("click", () => {
      activeDate = date;
      currentView = "diary";
      render();
    });
    container.appendChild(card);
  });
}

function renderCharts() {
  drawCalorieRing();
  drawTrendChart();
  drawWeightChart();
}

function drawCalorieRing() {
  const canvas = $("calorieRing");
  const context = canvas.getContext("2d");
  const { target } = calculateTargets();
  const totals = getDayTotals();
  const ratio = Math.min(1.35, totals.calories / target);
  const center = canvas.width / 2;
  const radius = 86;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineWidth = 18;
  context.lineCap = "round";
  context.strokeStyle = "#e5ece8";
  context.beginPath();
  context.arc(center, center, radius, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = ratio <= 1 ? "#257c5b" : "#d95d48";
  context.beginPath();
  context.arc(center, center, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ratio));
  context.stroke();
  if (ratio > 1) {
    context.strokeStyle = "#d95d48";
    context.globalAlpha = 0.32;
    context.beginPath();
    context.arc(center, center, radius + 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(0.35, ratio - 1));
    context.stroke();
    context.globalAlpha = 1;
  }
}

function drawTrendChart() {
  const dates = getDateRange(7);
  const { target } = calculateTargets();
  const calories = dates.map((date) => getDayTotals(date).calories);
  drawLineChart($("trendChart"), {
    labels: dates.map((date) => date.slice(5)),
    series: [
      { name: "热量", values: calories, color: "#257c5b" },
      { name: "目标", values: dates.map(() => target), color: "#d29a31" }
    ],
    suffix: "kcal"
  });
}

function drawWeightChart() {
  const dates = getDateRange(14);
  const values = dates.map((date) => state.weights[date] || null);
  drawLineChart($("weightChart"), {
    labels: dates.map((date) => date.slice(5)),
    series: [{ name: "体重", values, color: "#3e6aa8" }],
    suffix: "kg"
  });
}

function drawLineChart(canvas, options) {
  const context = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const padding = { left: 56, right: 28, top: 24, bottom: 42 };
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  const rawValues = options.series.flatMap((serie) => serie.values).filter((value) => value !== null && !Number.isNaN(value));
  if (!rawValues.length) {
    context.fillStyle = "#667085";
    context.font = "16px Microsoft YaHei, Arial";
    context.fillText("暂无数据", padding.left, height / 2);
    return;
  }

  const min = Math.min(...rawValues);
  const max = Math.max(...rawValues);
  const range = Math.max(1, max - min);
  const low = Math.max(0, min - range * 0.18);
  const high = max + range * 0.18;

  context.strokeStyle = "#d9e0df";
  context.lineWidth = 1;
  context.fillStyle = "#667085";
  context.font = "12px Microsoft YaHei, Arial";

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + ((height - padding.top - padding.bottom) / 4) * i;
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
    const value = Math.round(high - ((high - low) / 4) * i);
    context.fillText(`${value}`, 12, y + 4);
  }

  const xFor = (index) => padding.left + ((width - padding.left - padding.right) / Math.max(1, options.labels.length - 1)) * index;
  const yFor = (value) => height - padding.bottom - ((value - low) / (high - low)) * (height - padding.top - padding.bottom);

  options.series.forEach((serie) => {
    context.strokeStyle = serie.color;
    context.lineWidth = 3;
    context.beginPath();
    let started = false;
    serie.values.forEach((value, index) => {
      if (value === null || Number.isNaN(value)) return;
      const x = xFor(index);
      const y = yFor(value);
      if (!started) {
        context.moveTo(x, y);
        started = true;
      } else {
        context.lineTo(x, y);
      }
    });
    context.stroke();

    serie.values.forEach((value, index) => {
      if (value === null || Number.isNaN(value)) return;
      const x = xFor(index);
      const y = yFor(value);
      context.fillStyle = serie.color;
      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fill();
    });
  });

  context.fillStyle = "#667085";
  options.labels.forEach((label, index) => {
    const x = xFor(index);
    context.fillText(label, x - 14, height - 14);
  });

  let legendX = padding.left;
  options.series.forEach((serie) => {
    context.fillStyle = serie.color;
    context.fillRect(legendX, 8, 10, 10);
    context.fillStyle = "#1f2933";
    context.fillText(serie.name, legendX + 16, 18);
    legendX += 72;
  });
}

function getDateRange(days) {
  const result = [];
  const end = new Date(`${activeDate}T00:00:00`);
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(end);
    date.setDate(end.getDate() - i);
    result.push(toDateInputValue(date));
  }
  return result;
}

function getLatestWeight() {
  const entries = Object.entries(state.weights).sort(([a], [b]) => a.localeCompare(b));
  return entries.length ? entries[entries.length - 1][1] : state.profile.weight;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

bindEvents();
render();
