(() => {
  "use strict";

  const STORAGE_KEYS = {
    TASKS: "taskflow_tasks_v1",
    THEME: "taskflow_theme_v1"
  };

  const MAX_TASK_LENGTH = 200;
  const VALID_FILTERS = new Set(["all", "active", "completed"]);

  /** @type {{ tasks: Array<{id: string, text: string, completed: boolean, createdAt: string}>, filter: string, editingId: string | null }} */
  const state = {
    tasks: [],
    filter: "all",
    editingId: null
  };

  /** @type {{ onConfirm: (() => void) | null, lastFocused: HTMLElement | null }} */
  const modalState = {
    onConfirm: null,
    lastFocused: null
  };

  // DOM References
  const dom = {
    html: document.documentElement,
    themeToggle: document.getElementById("theme-toggle"),
    themeLabel: document.getElementById("theme-label"),
    taskForm: document.getElementById("task-form"),
    taskInput: document.getElementById("task-input"),
    formFeedback: document.getElementById("form-feedback"),
    filterButtons: Array.from(document.querySelectorAll(".filter-btn")),
    clearCompletedBtn: document.getElementById("clear-completed-btn"),
    taskList: document.getElementById("task-list"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyMessage: document.getElementById("empty-message"),
    statTotal: document.getElementById("stat-total"),
    statCompleted: document.getElementById("stat-completed"),
    statPending: document.getElementById("stat-pending"),
    statPercentage: document.getElementById("stat-percentage"),
    progressCaption: document.getElementById("progress-caption"),
    progressBarRole: document.getElementById("progress-bar-role"),
    progressFill: document.getElementById("progress-fill"),
    confirmModal: document.getElementById("confirm-modal"),
    confirmTitle: document.getElementById("confirm-title"),
    confirmDescription: document.getElementById("confirm-description"),
    confirmCancelBtn: document.getElementById("confirm-cancel-btn"),
    confirmAcceptBtn: document.getElementById("confirm-accept-btn")
  };

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */

  /**
   * Generates a unique ID for each task, with a safe fallback if crypto.randomUUID
   * is unavailable in the current environment.
   */
  function generateUniqueId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  /**
   * Validates and normalizes user task text.
   * @param {string} rawText
   * @returns {{ valid: boolean, text: string, error: string }}
   */
  function validateTaskText(rawText) {
    if (typeof rawText !== "string") {
      return { valid: false, text: "", error: "Invalid task input." };
    }
    const trimmed = rawText.trim();
    if (trimmed.length === 0) {
      return { valid: false, text: "", error: "Please enter a task before saving." };
    }
    if (trimmed.length > MAX_TASK_LENGTH) {
      return {
        valid: false,
        text: trimmed.slice(0, MAX_TASK_LENGTH),
        error: `Task cannot exceed ${MAX_TASK_LENGTH} characters.`
      };
    }
    return { valid: true, text: trimmed, error: "" };
  }

  /**
   * Formats an ISO timestamp into a concise readable date and time.
   * @param {string} isoString
   * @returns {string}
   */
  function formatDateTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return "Just now";
    }
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }).format(date);
  }

  /**
   * Creates an inline SVG element safely without innerHTML.
   * @param {Array<{ tag: string, attrs: Record<string, string> }>} shapes
   * @returns {SVGSVGElement}
   */
  function createSvgIcon(shapes) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    shapes.forEach(({ tag, attrs }) => {
      const el = document.createElementNS(svgNS, tag);
      Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, value);
      });
      svg.appendChild(el);
    });

    return svg;
  }

  /* --------------------------------------------------------------------------
     LocalStorage Persistence (Safe Read / Write)
     -------------------------------------------------------------------------- */

  function loadTasksFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed
        .filter((item) => {
          return (
            item &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            item.id.trim().length > 0 &&
            typeof item.text === "string" &&
            item.text.trim().length > 0 &&
            typeof item.completed === "boolean"
          );
        })
        .map((item) => ({
          id: item.id,
          text: item.text.trim().slice(0, MAX_TASK_LENGTH),
          completed: item.completed,
          createdAt:
            typeof item.createdAt === "string" && !Number.isNaN(Date.parse(item.createdAt))
              ? item.createdAt
              : new Date().toISOString()
        }));
    } catch {
      return [];
    }
  }

  function saveTasksToStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  }

  /* --------------------------------------------------------------------------
     Theme Management
     -------------------------------------------------------------------------- */

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      if (saved === "light" || saved === "dark") {
        return saved;
      }
    } catch {
      // Ignore storage read error
    }
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    dom.html.setAttribute("data-theme", resolved);

    const isDark = resolved === "dark";
    dom.themeToggle.setAttribute("aria-pressed", String(isDark));
    dom.themeToggle.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
    dom.themeLabel.textContent = isDark ? "Light Mode" : "Dark Mode";

    try {
      localStorage.setItem(STORAGE_KEYS.THEME, resolved);
    } catch {
      // Ignore storage write error
    }
  }

  function toggleTheme() {
    const current = dom.html.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  }

  /* --------------------------------------------------------------------------
     Task State Operations
     -------------------------------------------------------------------------- */

  function addTask(rawText) {
    const validation = validateTaskText(rawText);
    if (!validation.valid) {
      setFormFeedback(validation.error);
      dom.taskInput.focus();
      return false;
    }

    const newTask = {
      id: generateUniqueId(),
      text: validation.text,
      completed: false,
      createdAt: new Date().toISOString()
    };

    state.tasks.unshift(newTask);
    saveTasksToStorage();
    setFormFeedback("");
    dom.taskInput.value = "";
    render();
    return true;
  }

  function toggleTaskCompletion(taskId) {
    const target = state.tasks.find((task) => task.id === taskId);
    if (!target) {
      return;
    }
    target.completed = !target.completed;
    saveTasksToStorage();
    render();
  }

  function startEditingTask(taskId) {
    state.editingId = taskId;
    render();

    const editInput = dom.taskList.querySelector(".task-edit-input");
    if (editInput) {
      editInput.focus();
      const length = editInput.value.length;
      editInput.setSelectionRange(length, length);
    }
  }

  function cancelEditingTask() {
    state.editingId = null;
    render();
  }

  function saveEditedTask(taskId, rawText, errorElement, inputElement) {
    const validation = validateTaskText(rawText);
    if (!validation.valid) {
      if (errorElement) {
        errorElement.textContent = validation.error;
      }
      if (inputElement) {
        inputElement.classList.add("is-invalid");
        inputElement.focus();
      }
      return false;
    }

    const target = state.tasks.find((task) => task.id === taskId);
    if (target) {
      target.text = validation.text;
      saveTasksToStorage();
    }
    state.editingId = null;
    render();
    return true;
  }

  function deleteTask(taskId) {
    state.tasks = state.tasks.filter((task) => task.id !== taskId);
    if (state.editingId === taskId) {
      state.editingId = null;
    }
    saveTasksToStorage();
    render();
  }

  function clearCompletedTasks() {
    state.tasks = state.tasks.filter((task) => !task.completed);
    saveTasksToStorage();
    render();
  }

  function setFilter(nextFilter) {
    if (!VALID_FILTERS.has(nextFilter)) {
      return;
    }
    state.filter = nextFilter;
    state.editingId = null;
    render();
  }

  function getFilteredTasks() {
    if (state.filter === "active") {
      return state.tasks.filter((task) => !task.completed);
    }
    if (state.filter === "completed") {
      return state.tasks.filter((task) => task.completed);
    }
    return state.tasks;
  }

  /* --------------------------------------------------------------------------
     Confirmation Modal
     -------------------------------------------------------------------------- */

  function openConfirmModal({ title, description, confirmLabel, onConfirm }) {
    modalState.lastFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalState.onConfirm = onConfirm;

    dom.confirmTitle.textContent = title;
    dom.confirmDescription.textContent = description;
    dom.confirmAcceptBtn.textContent = confirmLabel || "Delete";

    dom.confirmModal.hidden = false;
    dom.confirmCancelBtn.focus();
  }

  function closeConfirmModal() {
    dom.confirmModal.hidden = true;
    modalState.onConfirm = null;
    if (modalState.lastFocused && typeof modalState.lastFocused.focus === "function") {
      modalState.lastFocused.focus();
    }
    modalState.lastFocused = null;
  }

  function requestDeleteTask(task) {
    openConfirmModal({
      title: "Delete Task?",
      description: `Are you sure you want to permanently delete "${task.text}"? This action cannot be undone.`,
      confirmLabel: "Delete Task",
      onConfirm: () => deleteTask(task.id)
    });
  }

  function requestClearCompleted() {
    const completedCount = state.tasks.filter((task) => task.completed).length;
    if (completedCount === 0) {
      return;
    }
    const label = completedCount === 1 ? "1 completed task" : `${completedCount} completed tasks`;
    openConfirmModal({
      title: "Clear Completed Tasks?",
      description: `This will permanently remove ${label}. Active tasks will remain untouched.`,
      confirmLabel: "Clear All",
      onConfirm: clearCompletedTasks
    });
  }

  /* --------------------------------------------------------------------------
     UI Rendering
     -------------------------------------------------------------------------- */

  function setFormFeedback(message) {
    dom.formFeedback.textContent = message;
    dom.taskInput.classList.toggle("is-invalid", Boolean(message));
  }

  function renderStats() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((task) => task.completed).length;
    const pending = total - completed;
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

    dom.statTotal.textContent = String(total);
    dom.statCompleted.textContent = String(completed);
    dom.statPending.textContent = String(pending);
    dom.statPercentage.textContent = `${percentage}%`;

    dom.progressCaption.textContent = `${completed} of ${total} completed`;
    dom.progressBarRole.setAttribute("aria-valuenow", String(percentage));
    dom.progressFill.style.width = `${percentage}%`;

    dom.clearCompletedBtn.disabled = completed === 0;
  }

  function renderFilterButtons() {
    dom.filterButtons.forEach((button) => {
      const isActive = button.dataset.filter === state.filter;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  function renderEmptyState(filteredCount) {
    if (filteredCount > 0) {
      dom.emptyState.hidden = true;
      return;
    }

    dom.emptyState.hidden = false;

    if (state.tasks.length === 0) {
      dom.emptyTitle.textContent = "No tasks yet";
      dom.emptyMessage.textContent =
        "Add your first task above to get started and track your progress.";
      return;
    }

    if (state.filter === "active") {
      dom.emptyTitle.textContent = "All caught up!";
      dom.emptyMessage.textContent =
        "You have no active tasks remaining. Great job staying on top of your work.";
      return;
    }

    if (state.filter === "completed") {
      dom.emptyTitle.textContent = "No completed tasks yet";
      dom.emptyMessage.textContent =
        "Check off a task from your list to see your completed accomplishments here.";
    }
  }

  function createEditView(task) {
    const form = document.createElement("form");
    form.className = "task-edit-form";
    form.noValidate = true;

    const row = document.createElement("div");
    row.className = "task-edit-row";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "task-edit-input";
    input.value = task.text;
    input.maxLength = MAX_TASK_LENGTH;
    input.setAttribute("aria-label", "Edit task description");

    const actions = document.createElement("div");
    actions.className = "task-edit-actions";

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "btn btn-primary btn-sm";
    saveBtn.textContent = "Save";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn btn-secondary btn-sm";
    cancelBtn.textContent = "Cancel";

    const errorEl = document.createElement("p");
    errorEl.className = "task-edit-error";
    errorEl.setAttribute("role", "alert");

    input.addEventListener("input", () => {
      if (errorEl.textContent) {
        errorEl.textContent = "";
        input.classList.remove("is-invalid");
      }
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelEditingTask();
      }
    });

    cancelBtn.addEventListener("click", () => {
      cancelEditingTask();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      saveEditedTask(task.id, input.value, errorEl, input);
    });

    actions.append(saveBtn, cancelBtn);
    row.append(input, actions);
    form.append(row, errorEl);

    return form;
  }

  function createTaskElement(task) {
    const li = document.createElement("li");
    li.className = `task-item${task.completed ? " is-completed" : ""}`;
    li.dataset.taskId = task.id;

    if (state.editingId === task.id) {
      li.appendChild(createEditView(task));
      return li;
    }

    const main = document.createElement("div");
    main.className = "task-main";

    const checkboxWrap = document.createElement("div");
    checkboxWrap.className = "task-checkbox-wrap";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute(
      "aria-label",
      `Mark "${task.text}" as ${task.completed ? "pending" : "completed"}`
    );
    checkbox.addEventListener("change", () => toggleTaskCompletion(task.id));

    checkboxWrap.appendChild(checkbox);

    const content = document.createElement("div");
    content.className = "task-content";

    const textEl = document.createElement("p");
    textEl.className = "task-text";
    textEl.textContent = task.text;

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const statusBadge = document.createElement("span");
    statusBadge.className = `task-badge ${
      task.completed ? "task-badge--completed" : "task-badge--pending"
    }`;
    statusBadge.textContent = task.completed ? "Completed" : "Pending";

    const timeEl = document.createElement("time");
    timeEl.dateTime = task.createdAt;
    timeEl.textContent = `Added ${formatDateTime(task.createdAt)}`;

    meta.append(statusBadge, timeEl);
    content.append(textEl, meta);
    main.append(checkboxWrap, content);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "icon-btn icon-btn--edit";
    editBtn.title = "Edit task";
    editBtn.setAttribute("aria-label", `Edit "${task.text}"`);
    editBtn.appendChild(
      createSvgIcon([
        { tag: "path", attrs: { d: "M12 20h9" } },
        { tag: "path", attrs: { d: "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" } }
      ])
    );
    editBtn.addEventListener("click", () => startEditingTask(task.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "icon-btn icon-btn--delete";
    deleteBtn.title = "Delete task";
    deleteBtn.setAttribute("aria-label", `Delete "${task.text}"`);
    deleteBtn.appendChild(
      createSvgIcon([
        { tag: "polyline", attrs: { points: "3 6 5 6 21 6" } },
        { tag: "path", attrs: { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" } },
        { tag: "path", attrs: { d: "M10 11v6" } },
        { tag: "path", attrs: { d: "M14 11v6" } },
        { tag: "path", attrs: { d: "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" } }
      ])
    );
    deleteBtn.addEventListener("click", () => requestDeleteTask(task));

    actions.append(editBtn, deleteBtn);
    li.append(main, actions);

    return li;
  }

  function renderTaskList() {
    const filteredTasks = getFilteredTasks();
    const fragment = document.createDocumentFragment();

    filteredTasks.forEach((task) => {
      fragment.appendChild(createTaskElement(task));
    });

    dom.taskList.replaceChildren(fragment);
    renderEmptyState(filteredTasks.length);
  }

  function render() {
    renderStats();
    renderFilterButtons();
    renderTaskList();
  }

  /* --------------------------------------------------------------------------
     Event Listeners & Initialization
     -------------------------------------------------------------------------- */

  function bindEvents() {
    dom.themeToggle.addEventListener("click", toggleTheme);

    dom.taskForm.addEventListener("submit", (event) => {
      event.preventDefault();
      addTask(dom.taskInput.value);
    });

    dom.taskInput.addEventListener("input", () => {
      if (dom.formFeedback.textContent) {
        setFormFeedback("");
      }
    });

    dom.filterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        setFilter(button.dataset.filter || "all");
      });
    });

    dom.clearCompletedBtn.addEventListener("click", requestClearCompleted);

    dom.confirmCancelBtn.addEventListener("click", closeConfirmModal);

    dom.confirmAcceptBtn.addEventListener("click", () => {
      const action = modalState.onConfirm;
      closeConfirmModal();
      if (typeof action === "function") {
        action();
      }
    });

    dom.confirmModal.addEventListener("click", (event) => {
      if (event.target === dom.confirmModal) {
        closeConfirmModal();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !dom.confirmModal.hidden) {
        closeConfirmModal();
      }
    });
  }

  function init() {
    applyTheme(getPreferredTheme());
    state.tasks = loadTasksFromStorage();
    bindEvents();
    render();
  }

  init();
})();
