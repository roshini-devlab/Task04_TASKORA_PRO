// ==========================================
// TASKORA PRO — TASK MANAGEMENT SYSTEM
// ==========================================

const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "taskoraProTasks";
const THEME_KEY = "taskoraProTheme";

let tasks = loadTasks();
let activeFilter = "all";
let activeStatus = "all";
let editingId = null;
let toastTimer;
let focusSeconds = 25 * 60;
let focusInterval = null;
let focusRunning = false;

// ==========================================
// STORAGE
// ==========================================

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

// ==========================================
// DATE HELPERS
// ==========================================

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
  if (!dateString) return "No due date";

  const date = new Date(dateString + "T00:00:00");

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function dateLabel(task) {
  if (!task.date) return "No date";

  const today = localDateString();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = localDateString(tomorrowDate);

  if (task.date === today) return "Today";
  if (task.date === tomorrow) return "Tomorrow";

  return formatDate(task.date);
}

function isOverdue(task) {
  return !task.completed && task.date && task.date < localDateString();
}

// ==========================================
// INITIAL DISPLAY
// ==========================================

function init() {
  const savedTheme = localStorage.getItem(THEME_KEY);

  if (savedTheme === "light") {
    document.body.classList.add("light");
  }

  $("todayLabel").textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  renderAll();
}

function renderAll() {
  renderTasks();
  renderStats();
  renderUpcoming();
  updateFocusOptions();
}

// ==========================================
// TASK FILTERING
// ==========================================

function getFilteredTasks() {
  let result = [...tasks];

  if (activeFilter === "today") {
    result = result.filter((t) => t.date === localDateString());
  } else if (activeFilter === "upcoming") {
    result = result.filter(
      (t) => !t.completed && t.date && t.date > localDateString(),
    );
  } else if (activeFilter === "completed") {
    result = result.filter((t) => t.completed);
  } else if (["Study", "Work", "Personal", "Other"].includes(activeFilter)) {
    result = result.filter((t) => t.category === activeFilter);
  }

  if (activeStatus === "pending") {
    result = result.filter((t) => !t.completed);
  } else if (activeStatus === "completed") {
    result = result.filter((t) => t.completed);
  }

  const search = $("searchInput").value.trim().toLowerCase();

  if (search) {
    result = result.filter(
      (t) =>
        t.title.toLowerCase().includes(search) ||
        (t.description || "").toLowerCase().includes(search) ||
        t.category.toLowerCase().includes(search),
    );
  }

  const sort = $("sortSelect").value;

  if (sort === "date") {
    result.sort((a, b) =>
      (a.date || "9999-99-99").localeCompare(b.date || "9999-99-99"),
    );
  } else if (sort === "priority") {
    const order = { High: 0, Medium: 1, Low: 2 };
    result.sort((a, b) => order[a.priority] - order[b.priority]);
  } else if (sort === "title") {
    result.sort((a, b) => a.title.localeCompare(b.title));
  } else {
    result.sort((a, b) => b.createdAt - a.createdAt);
  }

  return result;
}

function renderTasks() {
  const list = $("taskList");
  const filtered = getFilteredTasks();

  list.innerHTML = "";

  $("emptyState").classList.toggle("show", filtered.length === 0);

  const titles = {
    all: "All tasks",
    today: "Today's tasks",
    upcoming: "Upcoming tasks",
    completed: "Completed tasks",
    Study: "Study collection",
    Work: "Work collection",
    Personal: "Personal collection",
    Other: "Other tasks",
  };

  $("listTitle").innerHTML =
    `${titles[activeFilter] || "All tasks"}<span class="heading-dot">.</span>`;

  $("allCount").textContent = tasks.length;

  filtered.forEach((task) => {
    const item = document.createElement("article");
    item.className = `task-item ${task.completed ? "is-complete" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "check-task";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", "Mark task complete");
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const details = document.createElement("div");

    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = task.title;

    details.appendChild(title);

    if (task.description) {
      const description = document.createElement("div");
      description.className = "task-description";
      description.textContent = task.description;
      details.appendChild(description);
    }

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const category = document.createElement("span");
    category.className = "tag";
    category.textContent = task.category;

    const priority = document.createElement("span");
    priority.className = `tag priority-${task.priority.toLowerCase()}`;
    priority.textContent = task.priority + " priority";

    const due = document.createElement("span");
    due.className = "task-date";
    due.textContent = dateLabel(task) + (task.time ? " · " + task.time : "");

    if (isOverdue(task)) {
      due.textContent += " · Overdue";
    }

    meta.append(category, priority, due);
    details.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const edit = document.createElement("button");
    edit.className = "task-action";
    edit.textContent = "✎";
    edit.title = "Edit task";
    edit.setAttribute("aria-label", "Edit " + task.title);
    edit.addEventListener("click", () => openEditModal(task.id));

    const remove = document.createElement("button");
    remove.className = "task-action";
    remove.textContent = "×";
    remove.title = "Delete task";
    remove.setAttribute("aria-label", "Delete " + task.title);
    remove.addEventListener("click", () => deleteTask(task.id));

    actions.append(edit, remove);
    item.append(checkbox, details, actions);
    list.appendChild(item);
  });
}

// ==========================================
// DASHBOARD STATISTICS
// ==========================================

function renderStats() {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const rate = total ? Math.round((completed / total) * 100) : 0;

  $("totalStat").textContent = total;
  $("completedStat").textContent = completed;
  $("pendingStat").textContent = pending;
  $("rateStat").textContent = rate + "%";

  const today = localDateString();

  const todayTasks = tasks.filter((t) => t.date === today);
  const todayCompleted = todayTasks.filter((t) => t.completed).length;

  const todayRate = todayTasks.length
    ? Math.round((todayCompleted / todayTasks.length) * 100)
    : 0;

  $("ringPercent").textContent = todayRate + "%";
  $("todayProgress").textContent = `${todayCompleted} / ${todayTasks.length}`;

  $("progressRing").style.background =
    `conic-gradient(var(--accent) ${todayRate * 3.6}deg, var(--panel-2) 0deg)`;

  $("progressBar").style.width = todayRate + "%";

  if (!todayTasks.length) {
    $("progressMessage").textContent = "Add a task to shape your day.";
  } else if (todayRate === 100) {
    $("progressMessage").textContent = "Wonderful. You completed today's list!";
  } else if (todayRate >= 50) {
    $("progressMessage").textContent = "You're making lovely progress.";
  } else {
    $("progressMessage").textContent = "One step at a time. Keep going.";
  }
}

// ==========================================
// UPCOMING TASKS
// ==========================================

function renderUpcoming() {
  const container = $("upcomingList");
  container.innerHTML = "";

  const upcoming = tasks
    .filter((t) => !t.completed && t.date)
    .sort((a, b) => {
      const aKey = a.date + (a.time || "23:59");
      const bKey = b.date + (b.time || "23:59");
      return aKey.localeCompare(bKey);
    })
    .slice(0, 4);

  if (!upcoming.length) {
    container.innerHTML =
      '<p class="no-upcoming">Your schedule is clear. Add a task to plan ahead.</p>';
    return;
  }

  upcoming.forEach((task) => {
    const item = document.createElement("div");
    item.className = "upcoming-item";

    const date = document.createElement("div");
    date.className = "upcoming-date";

    const dateObj = new Date(task.date + "T00:00:00");
    date.textContent = dateObj.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    });

    const info = document.createElement("div");
    info.className = "upcoming-info";

    const name = document.createElement("strong");
    name.textContent = task.title;

    const small = document.createElement("small");
    small.textContent = task.category + (task.time ? " · " + task.time : "");

    info.append(name, small);
    item.append(date, info);
    container.appendChild(item);
  });
}

// ==========================================
// CREATE TASK
// ==========================================

function openCreateModal() {
  editingId = null;
  $("taskForm").reset();
  $("taskId").value = "";
  $("modalTitle").innerHTML = 'Create a task<span class="heading-dot">.</span>';
  $("saveBtn").textContent = "Save task ↗";
  $("taskModal").classList.add("open");
  $("taskTitle").focus();
}

function openEditModal(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;

  editingId = id;

  $("taskId").value = task.id;
  $("taskTitle").value = task.title;
  $("taskDescription").value = task.description || "";
  $("taskCategory").value = task.category;
  $("taskPriority").value = task.priority;
  $("taskDate").value = task.date || "";
  $("taskTime").value = task.time || "";

  $("modalTitle").innerHTML = 'Edit task<span class="heading-dot">.</span>';
  $("saveBtn").textContent = "Update task ↗";
  $("taskModal").classList.add("open");
  $("taskTitle").focus();
}

function closeModal() {
  $("taskModal").classList.remove("open");
}

$("taskForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const title = $("taskTitle").value.trim();

  if (!title) {
    showToast("Please enter a task title.");
    return;
  }

  const data = {
    title,
    description: $("taskDescription").value.trim(),
    category: $("taskCategory").value,
    priority: $("taskPriority").value,
    date: $("taskDate").value,
    time: $("taskTime").value,
  };

  if (editingId) {
    const task = tasks.find((t) => t.id === editingId);

    if (task) {
      Object.assign(task, data);
      showToast("Task updated successfully!");
    }
  } else {
    tasks.push({
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()) + Math.random().toString(16).slice(2),
      ...data,
      completed: false,
      createdAt: Date.now(),
      completedAt: null,
    });

    showToast("A new task has been added!");
  }

  saveTasks();
  closeModal();
  renderAll();
});

// ==========================================
// COMPLETE TASK
// ==========================================

function toggleTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;

  task.completed = !task.completed;
  task.completedAt = task.completed ? Date.now() : null;

  saveTasks();
  renderAll();

  showToast(
    task.completed
      ? "Wonderful! Task completed."
      : "Task moved back to pending.",
  );
}

// ==========================================
// DELETE TASK
// ==========================================

function deleteTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;

  if (!confirm(`Delete "${task.title}"?`)) return;

  tasks = tasks.filter((t) => t.id !== id);

  saveTasks();
  renderAll();
  showToast("Task deleted.");
}

// ==========================================
// NAVIGATION AND FILTERS
// ==========================================

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    activeStatus = "all";

    document.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.classList.toggle("active", btn === button);
    });

    document.querySelectorAll("[data-status]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.status === "all");
    });

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.classList.toggle("active", btn === button);
    });

    $("searchInput").value = "";
    renderTasks();

    $("sidebar").classList.remove("open");
  });
});

document.querySelectorAll("[data-status]").forEach((button) => {
  button.addEventListener("click", () => {
    activeStatus = button.dataset.status;

    document.querySelectorAll("[data-status]").forEach((btn) => {
      btn.classList.toggle("active", btn === button);
    });

    renderTasks();
  });
});

$("searchInput").addEventListener("input", renderTasks);
$("sortSelect").addEventListener("change", renderTasks);

// ==========================================
// THEME SWITCH
// ==========================================

$("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("light");

  const theme = document.body.classList.contains("light") ? "light" : "dark";

  localStorage.setItem(THEME_KEY, theme);
  $("themeBtn").textContent = theme === "light" ? "☾" : "☼";
  showToast(
    theme === "light"
      ? "Light appearance enabled."
      : "Dark appearance enabled.",
  );
});

$("themeBtn").textContent = document.body.classList.contains("light")
  ? "☾"
  : "☼";

// ==========================================
// FOCUS MODE
// ==========================================

function updateFocusOptions() {
  const select = $("focusTaskSelect");
  const previous = select.value;

  select.innerHTML = "";

  const pending = tasks.filter((t) => !t.completed);

  if (!pending.length) {
    const option = document.createElement("option");
    option.textContent = "No pending tasks";
    option.value = "";
    select.appendChild(option);
    return;
  }

  pending.forEach((task) => {
    const option = document.createElement("option");
    option.value = task.id;
    option.textContent = task.title;
    select.appendChild(option);
  });

  if (pending.some((t) => t.id === previous)) {
    select.value = previous;
  }
}

function updateFocusClock() {
  const minutes = Math.floor(focusSeconds / 60);
  const seconds = focusSeconds % 60;

  $("focusClock").textContent =
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

function stopFocusTimer() {
  clearInterval(focusInterval);
  focusInterval = null;
  focusRunning = false;
  $("focusStart").textContent = "Start focus";
}

function startFocusTimer() {
  if (focusRunning) {
    stopFocusTimer();
    return;
  }

  if (!$("focusTaskSelect").value) {
    showToast("Add a pending task first.");
    return;
  }

  if (focusSeconds <= 0) {
    focusSeconds = 25 * 60;
  }

  focusRunning = true;
  $("focusStart").textContent = "Pause";

  focusInterval = setInterval(() => {
    focusSeconds--;
    updateFocusClock();

    if (focusSeconds <= 0) {
      stopFocusTimer();
      showToast("Focus session complete. Well done!");
      $("focusStart").textContent = "Start again";
    }
  }, 1000);
}

$("focusBtn").addEventListener("click", () => {
  updateFocusOptions();
  $("focusOverlay").classList.add("open");
  $("sidebar").classList.remove("open");
});

$("closeFocus").addEventListener("click", () => {
  $("focusOverlay").classList.remove("open");
  stopFocusTimer();
});

$("focusStart").addEventListener("click", startFocusTimer);

$("focusReset").addEventListener("click", () => {
  stopFocusTimer();
  focusSeconds = 25 * 60;
  updateFocusClock();
  showToast("Focus timer reset.");
});

// ==========================================
// MOBILE MENU
// ==========================================

$("menuBtn").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
});

document.addEventListener("click", (event) => {
  if (
    window.innerWidth <= 780 &&
    !$("sidebar").contains(event.target) &&
    !$("menuBtn").contains(event.target)
  ) {
    $("sidebar").classList.remove("open");
  }
});

// ==========================================
// MODAL CONTROLS
// ==========================================

$("addBtn").addEventListener("click", openCreateModal);
$("emptyAddBtn").addEventListener("click", openCreateModal);
$("closeModal").addEventListener("click", closeModal);
$("cancelBtn").addEventListener("click", closeModal);

$("taskModal").addEventListener("click", (event) => {
  if (event.target === $("taskModal")) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    $("focusOverlay").classList.remove("open");
    stopFocusTimer();
  }
});

// ==========================================
// NOTIFICATION SYSTEM
// ==========================================

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

// ==========================================
// START APPLICATION
// ==========================================

updateFocusClock();
init();
