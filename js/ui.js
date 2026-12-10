/**
 * UI rendering, Carry Forward modal, Inline editing, and Undo toast management.
 */
(function (global) {
  "use strict";

  const PRIORITY_LABELS = {
    high: "High",
    medium: "Medium",
    low: "Low"
  };

  const VIEW_META = {
    daily: {
      title: "Daily Tasks",
      subtitle: "Organize, prioritize, and track your day",
      placeholder: "Add a task for this date...",
      currentBtn: "Today",
      emptyTitle: "No pending tasks for this date",
      emptySubtitle: "Add a task above or carry forward unfinished tasks from a previous day."
    },
    weekly: {
      title: "Weekly Tasks",
      subtitle: "Plan your key goals and deliverables for the week",
      placeholder: "Add a task for this week...",
      currentBtn: "This Week",
      emptyTitle: "No pending tasks for this week",
      emptySubtitle: "Add a weekly task above to stay focused on your week."
    },
    monthly: {
      title: "Monthly Tasks",
      subtitle: "Track larger milestones and monthly objectives",
      placeholder: "Add a task for this month...",
      currentBtn: "This Month",
      emptyTitle: "No pending tasks for this month",
      emptySubtitle: "Add a monthly task above to map out your month."
    }
  };

  const elements = {};
  let undoTimerId = null;
  let activeUndoEntry = null;

  function cacheElements() {
    elements.navTabs = document.querySelectorAll(".nav-tab");
    elements.badgeDaily = document.getElementById("badge-daily");
    elements.badgeWeekly = document.getElementById("badge-weekly");
    elements.badgeMonthly = document.getElementById("badge-monthly");

    elements.viewTitle = document.getElementById("view-title");
    elements.viewSubtitle = document.getElementById("view-subtitle");
    elements.periodLabel = document.getElementById("period-label");
    elements.prevPeriodBtn = document.getElementById("prev-period-btn");
    elements.nextPeriodBtn = document.getElementById("next-period-btn");
    elements.currentPeriodBtn = document.getElementById("current-period-btn");
    elements.datePicker = document.getElementById("date-picker");
    elements.weekPicker = document.getElementById("week-picker");
    elements.monthPicker = document.getElementById("month-picker");

    elements.overviewHeading = document.getElementById("overview-heading");
    elements.overviewCaption = document.getElementById("overview-caption");
    elements.dailyCarryActions = document.getElementById("daily-carry-actions");
    elements.openCarryModalBtn = document.getElementById("open-carry-modal-btn");

    elements.statTotal = document.getElementById("stat-total");
    elements.statCompleted = document.getElementById("stat-completed");
    elements.statPending = document.getElementById("stat-pending");
    elements.progressPercent = document.getElementById("progress-percent");
    elements.progressTrack = document.getElementById("progress-track");
    elements.progressFill = document.getElementById("progress-fill");

    elements.pastDateBanner = document.getElementById("past-date-banner");
    elements.pastBannerMessage = document.getElementById("past-banner-message");
    elements.copyFromViewedDateBtn = document.getElementById("copy-from-viewed-date-btn");

    elements.taskForm = document.getElementById("task-form");
    elements.taskTitleInput = document.getElementById("task-title-input");
    elements.priorityPills = document.querySelectorAll(".priority-pill");
    elements.formFeedback = document.getElementById("form-feedback");

    elements.pendingList = document.getElementById("pending-list");
    elements.completedList = document.getElementById("completed-list");
    elements.pendingCount = document.getElementById("pending-count");
    elements.completedCount = document.getElementById("completed-count");
    elements.pendingEmpty = document.getElementById("pending-empty");
    elements.pendingEmptyTitle = document.getElementById("pending-empty-title");
    elements.pendingEmptySubtitle = document.getElementById("pending-empty-subtitle");
    elements.completedEmpty = document.getElementById("completed-empty");
    elements.dragHint = document.getElementById("drag-hint");

    // Daily notes section
    elements.dailyNotesSection = document.getElementById("daily-notes-section");
    elements.dailyNotesCount = document.getElementById("daily-notes-count");
    elements.dailyNotesDateLabel = document.getElementById("daily-notes-date-label");
    elements.noteForm = document.getElementById("note-form");
    elements.noteContentInput = document.getElementById("note-content-input");
    elements.noteFormFeedback = document.getElementById("note-form-feedback");
    elements.dailyNotesList = document.getElementById("daily-notes-list");
    elements.dailyNotesEmpty = document.getElementById("daily-notes-empty");

    // Carry forward modal
    elements.carryModalBackdrop = document.getElementById("carry-modal-backdrop");
    elements.closeCarryModalBtn = document.getElementById("close-carry-modal-btn");
    elements.cancelCarryBtn = document.getElementById("cancel-carry-btn");
    elements.confirmCarryBtn = document.getElementById("confirm-carry-btn");
    elements.carrySourceDate = document.getElementById("carry-source-date");
    elements.carryTargetDate = document.getElementById("carry-target-date");
    elements.recentDatesRow = document.getElementById("recent-dates-row");
    elements.recentDateChips = document.getElementById("recent-date-chips");
    elements.carrySelectAll = document.getElementById("carry-select-all");
    elements.carrySelectionCount = document.getElementById("carry-selection-count");
    elements.carryTaskList = document.getElementById("carry-task-list");
    elements.carryModalFeedback = document.getElementById("carry-modal-feedback");

    // Toast
    elements.undoToast = document.getElementById("undo-toast");
    elements.toastMessage = document.getElementById("toast-message");
    elements.toastUndoBtn = document.getElementById("toast-undo-btn");
    elements.toastCloseBtn = document.getElementById("toast-close-btn");
  }

  function createSvgIcon(pathMarkup, size = 16) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = pathMarkup;
    return svg;
  }

  function renderPriorityBadge(priority) {
    const badge = document.createElement("span");
    badge.className = `priority-badge priority-${priority}`;

    const dot = document.createElement("span");
    dot.className = `priority-dot priority-${priority}`;

    const label = document.createElement("span");
    label.textContent = PRIORITY_LABELS[priority] || "Medium";

    badge.appendChild(dot);
    badge.appendChild(label);
    return badge;
  }

  /**
   * Renders a single task card (pending or completed, display or edit mode).
   */
  function createTaskCardElement(task, isEditing, handlers) {
    const card = document.createElement("div");
    card.className = `task-card priority-${task.priority}${task.completed ? " is-completed" : ""}`;
    card.dataset.taskId = task.id;

    const canDrag = !task.completed && !isEditing;
    card.draggable = canDrag;
    card.dataset.draggable = canDrag ? "true" : "false";

    if (!task.completed) {
      const handle = document.createElement("button");
      handle.type = "button";
      handle.className = "drag-handle";
      handle.title = "Drag to reorder (or press Up/Down arrows)";
      handle.setAttribute("aria-label", `Reorder ${task.title}`);
      handle.appendChild(
        createSvgIcon(
          '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
          15
        )
      );
      if (isEditing) {
        handle.disabled = true;
        handle.style.opacity = "0.3";
      }
      card.appendChild(handle);
    }

    // Checkbox
    const checkWrap = document.createElement("label");
    checkWrap.className = "task-checkbox-wrap";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute(
      "aria-label",
      task.completed ? `Mark "${task.title}" as unfinished` : `Mark "${task.title}" as completed`
    );
    checkbox.addEventListener("change", () => handlers.onToggle(task.id));
    checkWrap.appendChild(checkbox);
    card.appendChild(checkWrap);

    if (isEditing) {
      const editForm = document.createElement("form");
      editForm.className = "task-edit-form";

      const titleInput = document.createElement("input");
      titleInput.type = "text";
      titleInput.className = "task-edit-input";
      titleInput.value = task.title;
      titleInput.maxLength = 160;
      titleInput.setAttribute("aria-label", "Edit task title");

      const prioSelect = document.createElement("select");
      prioSelect.className = "task-edit-priority";
      prioSelect.setAttribute("aria-label", "Edit task priority");
      ["high", "medium", "low"].forEach((prio) => {
        const opt = document.createElement("option");
        opt.value = prio;
        opt.textContent = PRIORITY_LABELS[prio];
        if (task.priority === prio) opt.selected = true;
        prioSelect.appendChild(opt);
      });

      const editActions = document.createElement("div");
      editActions.className = "task-edit-actions";

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "btn btn-primary btn-sm";
      saveBtn.textContent = "Save";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn btn-secondary btn-sm";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", () => handlers.onCancelEdit());

      editActions.appendChild(saveBtn);
      editActions.appendChild(cancelBtn);

      editForm.addEventListener("submit", (event) => {
        event.preventDefault();
        handlers.onSaveEdit(task.id, titleInput.value, prioSelect.value);
      });

      editForm.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          handlers.onCancelEdit();
        }
      });

      editForm.appendChild(titleInput);
      editForm.appendChild(prioSelect);
      editForm.appendChild(editActions);
      card.appendChild(editForm);

      setTimeout(() => {
        titleInput.focus();
        titleInput.setSelectionRange(titleInput.value.length, titleInput.value.length);
      }, 0);
    } else {
      const main = document.createElement("div");
      main.className = "task-main";

      const titleSpan = document.createElement("span");
      titleSpan.className = "task-title";
      titleSpan.textContent = task.title;

      main.appendChild(titleSpan);
      main.appendChild(renderPriorityBadge(task.priority));
      card.appendChild(main);

      const actions = document.createElement("div");
      actions.className = "task-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "action-btn edit-btn";
      editBtn.title = "Edit task";
      editBtn.setAttribute("aria-label", `Edit "${task.title}"`);
      editBtn.appendChild(
        createSvgIcon(
          '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
          15
        )
      );
      editBtn.addEventListener("click", () => handlers.onStartEdit(task.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "action-btn delete-btn";
      deleteBtn.title = "Delete task";
      deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
      deleteBtn.appendChild(
        createSvgIcon(
          '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
          15
        )
      );
      deleteBtn.addEventListener("click", () => handlers.onDelete(task.id));

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);
      card.appendChild(actions);
    }

    return card;
  }

  function showFormFeedback(message) {
    if (!message) {
      elements.formFeedback.textContent = "";
      elements.formFeedback.classList.add("is-hidden");
    } else {
      elements.formFeedback.textContent = message;
      elements.formFeedback.classList.remove("is-hidden");
    }
  }

  function showNoteFormFeedback(message) {
    if (!message) {
      elements.noteFormFeedback.textContent = "";
      elements.noteFormFeedback.classList.add("is-hidden");
    } else {
      elements.noteFormFeedback.textContent = message;
      elements.noteFormFeedback.classList.remove("is-hidden");
    }
  }

  function createNoteCardElement(note, isEditing, noteHandlers) {
    const card = document.createElement("div");
    card.className = "note-card";
    card.dataset.noteId = note.id;

    if (isEditing) {
      const editForm = document.createElement("form");
      editForm.className = "note-edit-form";

      const textarea = document.createElement("textarea");
      textarea.className = "note-edit-textarea";
      textarea.value = note.content;
      textarea.maxLength = 2000;
      textarea.setAttribute("aria-label", "Edit note content");

      const editActions = document.createElement("div");
      editActions.className = "note-edit-actions";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn btn-secondary btn-sm";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", () => noteHandlers.onCancelEdit());

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "btn btn-primary btn-sm";
      saveBtn.textContent = "Save";

      editActions.appendChild(cancelBtn);
      editActions.appendChild(saveBtn);

      editForm.addEventListener("submit", (event) => {
        event.preventDefault();
        noteHandlers.onSaveEdit(note.id, textarea.value);
      });

      editForm.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          noteHandlers.onCancelEdit();
        } else if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          noteHandlers.onSaveEdit(note.id, textarea.value);
        }
      });

      editForm.appendChild(textarea);
      editForm.appendChild(editActions);
      card.appendChild(editForm);

      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      }, 0);
    } else {
      const main = document.createElement("div");
      main.className = "note-main";

      const contentPara = document.createElement("p");
      contentPara.className = "note-content";
      contentPara.textContent = note.content;

      const metaSpan = document.createElement("span");
      metaSpan.className = "note-meta";
      const timeLabel = new Date(note.updatedAt || note.createdAt).toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit"
      });
      metaSpan.textContent =
        note.updatedAt && note.updatedAt !== note.createdAt
          ? `Edited · ${timeLabel}`
          : `Added · ${timeLabel}`;

      main.appendChild(contentPara);
      main.appendChild(metaSpan);
      card.appendChild(main);

      const actions = document.createElement("div");
      actions.className = "task-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "action-btn edit-btn";
      editBtn.title = "Edit note";
      editBtn.setAttribute("aria-label", "Edit note");
      editBtn.appendChild(
        createSvgIcon(
          '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
          15
        )
      );
      editBtn.addEventListener("click", () => noteHandlers.onStartEdit(note.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "action-btn delete-btn";
      deleteBtn.title = "Delete note";
      deleteBtn.setAttribute("aria-label", "Delete note");
      deleteBtn.appendChild(
        createSvgIcon(
          '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
          15
        )
      );
      deleteBtn.addEventListener("click", () => noteHandlers.onDelete(note.id));

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);
      card.appendChild(actions);
    }

    return card;
  }

  function renderDailyNotes(state, noteHandlers) {
    const isDaily = state.activeCategory === "daily";
    elements.dailyNotesSection.classList.toggle("is-hidden", !isDaily);
    if (!isDaily) return;

    const dateKey = state.selectedPeriods.daily;
    const notes = global.NotesService.getNotes(dateKey);

    elements.dailyNotesCount.textContent = String(notes.length);
    elements.dailyNotesDateLabel.textContent = global.DateUtils.formatDateDisplay(dateKey);
    elements.dailyNotesList.innerHTML = "";

    notes.forEach((note) => {
      const isEditing = state.editingNoteId === note.id;
      elements.dailyNotesList.appendChild(createNoteCardElement(note, isEditing, noteHandlers));
    });

    elements.dailyNotesEmpty.classList.toggle("is-hidden", notes.length > 0);
  }

  function renderNavAndBadges(state) {
    elements.navTabs.forEach((tab) => {
      const isActive = tab.dataset.category === state.activeCategory;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    const dailyStats = global.TaskService.getStats("daily", state.selectedPeriods.daily);
    const weeklyStats = global.TaskService.getStats("weekly", state.selectedPeriods.weekly);
    const monthlyStats = global.TaskService.getStats("monthly", state.selectedPeriods.monthly);

    elements.badgeDaily.textContent = String(dailyStats.pending);
    elements.badgeWeekly.textContent = String(weeklyStats.pending);
    elements.badgeMonthly.textContent = String(monthlyStats.pending);
  }

  function renderPeriodHeader(state) {
    const category = state.activeCategory;
    const periodKey = state.selectedPeriods[category];
    const meta = VIEW_META[category];

    elements.viewTitle.textContent = meta.title;
    elements.viewSubtitle.textContent = meta.subtitle;
    elements.taskTitleInput.placeholder = meta.placeholder;
    elements.currentPeriodBtn.textContent = meta.currentBtn;

    elements.datePicker.classList.toggle("is-hidden", category !== "daily");
    elements.weekPicker.classList.toggle("is-hidden", category !== "weekly");
    elements.monthPicker.classList.toggle("is-hidden", category !== "monthly");

    if (category === "daily") {
      elements.periodLabel.textContent = global.DateUtils.formatDateDisplay(periodKey);
      elements.datePicker.value = periodKey;
      elements.currentPeriodBtn.disabled = periodKey === global.DateUtils.getTodayKey();
    } else if (category === "weekly") {
      elements.periodLabel.textContent = global.DateUtils.formatWeekDisplay(periodKey);
      elements.weekPicker.value = periodKey;
      elements.currentPeriodBtn.disabled = periodKey === global.DateUtils.getCurrentWeekKey();
    } else {
      elements.periodLabel.textContent = global.DateUtils.formatMonthDisplay(periodKey);
      elements.monthPicker.value = periodKey;
      elements.currentPeriodBtn.disabled = periodKey === global.DateUtils.getCurrentMonthKey();
    }
  }

  function renderOverview(state) {
    const category = state.activeCategory;
    const periodKey = state.selectedPeriods[category];
    const stats = global.TaskService.getStats(category, periodKey);

    if (category === "daily") {
      const isToday = periodKey === global.DateUtils.getTodayKey();
      elements.overviewHeading.textContent = isToday
        ? "Today's Overview"
        : `Overview · ${global.DateUtils.formatDateDisplay(periodKey)}`;
      elements.overviewCaption.textContent = isToday
        ? "Summary of your productivity for today"
        : "Summary of tasks for the selected date";
      elements.dailyCarryActions.classList.remove("is-hidden");
    } else if (category === "weekly") {
      const isThisWeek = periodKey === global.DateUtils.getCurrentWeekKey();
      elements.overviewHeading.textContent = isThisWeek
        ? "This Week's Overview"
        : "Selected Week Overview";
      elements.overviewCaption.textContent = global.DateUtils.formatWeekDisplay(periodKey);
      elements.dailyCarryActions.classList.add("is-hidden");
    } else {
      const isThisMonth = periodKey === global.DateUtils.getCurrentMonthKey();
      elements.overviewHeading.textContent = isThisMonth
        ? "This Month's Overview"
        : "Selected Month Overview";
      elements.overviewCaption.textContent = global.DateUtils.formatMonthDisplay(periodKey);
      elements.dailyCarryActions.classList.add("is-hidden");
    }

    elements.statTotal.textContent = String(stats.total);
    elements.statCompleted.textContent = String(stats.completed);
    elements.statPending.textContent = String(stats.pending);
    elements.progressPercent.textContent = `${stats.percentage}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(stats.percentage));
    elements.progressFill.style.width = `${stats.percentage}%`;
    elements.progressFill.classList.toggle("is-complete", stats.total > 0 && stats.percentage === 100);
  }

  function renderPastDateBanner(state, pendingCount) {
    if (state.activeCategory !== "daily") {
      elements.pastDateBanner.classList.add("is-hidden");
      return;
    }

    const viewedDate = state.selectedPeriods.daily;
    const todayKey = global.DateUtils.getTodayKey();

    if (viewedDate < todayKey && pendingCount > 0) {
      elements.pastBannerMessage.textContent = `${pendingCount} unfinished ${
        pendingCount === 1 ? "task" : "tasks"
      } on this previous date. Copying creates new entries for Today without changing originals.`;
      elements.pastDateBanner.classList.remove("is-hidden");
    } else {
      elements.pastDateBanner.classList.add("is-hidden");
    }
  }

  function renderTaskLists(state, handlers) {
    const category = state.activeCategory;
    const periodKey = state.selectedPeriods[category];
    const { pending, completed } = global.TaskService.getTasks(category, periodKey);
    const meta = VIEW_META[category];

    elements.pendingCount.textContent = String(pending.length);
    elements.completedCount.textContent = String(completed.length);

    elements.pendingList.innerHTML = "";
    elements.completedList.innerHTML = "";

    pending.forEach((task) => {
      const isEditing = state.editingTaskId === task.id;
      elements.pendingList.appendChild(createTaskCardElement(task, isEditing, handlers));
    });

    completed.forEach((task) => {
      const isEditing = state.editingTaskId === task.id;
      elements.completedList.appendChild(createTaskCardElement(task, isEditing, handlers));
    });

    elements.pendingEmptyTitle.textContent = meta.emptyTitle;
    elements.pendingEmptySubtitle.textContent = meta.emptySubtitle;
    elements.pendingEmpty.classList.toggle("is-hidden", pending.length > 0);
    elements.dragHint.classList.toggle("is-hidden", pending.length < 2);
    elements.completedEmpty.classList.toggle("is-hidden", completed.length > 0);

    renderPastDateBanner(state, pending.length);
  }

  function renderPrioritySelector(selectedPriority) {
    elements.priorityPills.forEach((pill) => {
      const active = pill.dataset.priority === selectedPriority;
      pill.classList.toggle("is-selected", active);
      pill.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  /**
   * Full UI re-render.
   */
  function renderApp(state, handlers, noteHandlers) {
    renderNavAndBadges(state);
    renderPeriodHeader(state);
    renderOverview(state);
    renderPrioritySelector(state.selectedPriority);
    renderTaskLists(state, handlers);
    renderDailyNotes(state, noteHandlers);
  }

  // =========================================================================
  // Carry Forward Modal
  // =========================================================================

  function updateCarrySelectionSummary() {
    const boxes = Array.from(
      elements.carryTaskList.querySelectorAll('input[type="checkbox"]:not(:disabled)')
    );
    const checkedBoxes = boxes.filter((b) => b.checked);

    elements.carrySelectionCount.textContent = `${checkedBoxes.length} selected`;
    elements.confirmCarryBtn.disabled = checkedBoxes.length === 0;
    elements.carrySelectAll.disabled = boxes.length === 0;
    elements.carrySelectAll.checked = boxes.length > 0 && checkedBoxes.length === boxes.length;
  }

  function renderCarryTaskCandidates() {
    const sourceDate = elements.carrySourceDate.value;
    const targetDate = elements.carryTargetDate.value;

    elements.carryTaskList.innerHTML = "";
    elements.carryModalFeedback.textContent = "";

    // Highlight matching recent chip
    elements.recentDateChips.querySelectorAll(".recent-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.dateKey === sourceDate);
    });

    if (!sourceDate || !targetDate) {
      updateCarrySelectionSummary();
      return;
    }

    if (sourceDate === targetDate) {
      elements.carryTaskList.innerHTML =
        '<div class="empty-state empty-state-subtle"><p class="empty-subtitle">Source and target dates are the same. Choose a different previous date.</p></div>';
      updateCarrySelectionSummary();
      return;
    }

    const candidates = global.TaskService.getCarryForwardCandidates(sourceDate, targetDate);

    if (candidates.length === 0) {
      elements.carryTaskList.innerHTML =
        '<div class="empty-state empty-state-subtle"><p class="empty-subtitle">No unfinished tasks found on the selected source date.</p></div>';
      updateCarrySelectionSummary();
      return;
    }

    candidates.forEach((task) => {
      const row = document.createElement("label");
      row.className = `carry-item${task.isDuplicate ? " is-duplicate" : ""}`;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = task.id;
      checkbox.disabled = task.isDuplicate;
      checkbox.checked = !task.isDuplicate;
      checkbox.addEventListener("change", updateCarrySelectionSummary);

      const title = document.createElement("span");
      title.className = "carry-item-title";
      title.textContent = task.title;

      row.appendChild(checkbox);
      row.appendChild(title);
      row.appendChild(renderPriorityBadge(task.priority));

      if (task.isDuplicate) {
        const dupTag = document.createElement("span");
        dupTag.className = "carry-duplicate-tag";
        dupTag.textContent = "Already in target";
        row.appendChild(dupTag);
      }

      elements.carryTaskList.appendChild(row);
    });

    updateCarrySelectionSummary();
  }

  function renderRecentDateChips(targetDateKey) {
    const previousDates = global.TaskService.getPreviousDatesWithUnfinished(targetDateKey);
    elements.recentDateChips.innerHTML = "";

    if (previousDates.length === 0) {
      elements.recentDatesRow.classList.add("is-hidden");
      return;
    }

    elements.recentDatesRow.classList.remove("is-hidden");
    previousDates.slice(0, 6).forEach(({ dateKey, unfinishedCount }) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "recent-chip";
      chip.dataset.dateKey = dateKey;
      chip.textContent = `${global.DateUtils.formatDateDisplay(dateKey)} (${unfinishedCount})`;
      chip.addEventListener("click", () => {
        elements.carrySourceDate.value = dateKey;
        renderCarryTaskCandidates();
      });
      elements.recentDateChips.appendChild(chip);
    });
  }

  function openCarryModal(sourceDateKey, targetDateKey) {
    const resolvedTarget = targetDateKey || global.DateUtils.getTodayKey();
    let resolvedSource = sourceDateKey;

    if (!resolvedSource) {
      const previousWithPending = global.TaskService.getPreviousDatesWithUnfinished(resolvedTarget);
      resolvedSource =
        previousWithPending.length > 0
          ? previousWithPending[0].dateKey
          : global.DateUtils.shiftDateKey(resolvedTarget, -1);
    }

    elements.carryTargetDate.value = resolvedTarget;
    elements.carrySourceDate.value = resolvedSource;

    renderRecentDateChips(resolvedTarget);
    renderCarryTaskCandidates();
    elements.carryModalBackdrop.classList.remove("is-hidden");
  }

  function closeCarryModal() {
    elements.carryModalBackdrop.classList.add("is-hidden");
  }

  function getSelectedCarryTaskIds() {
    return Array.from(
      elements.carryTaskList.querySelectorAll('input[type="checkbox"]:checked:not(:disabled)')
    ).map((checkbox) => checkbox.value);
  }

  // =========================================================================
  // Undo Toast Notifications
  // =========================================================================

  function hideUndoToast() {
    if (undoTimerId) {
      clearTimeout(undoTimerId);
      undoTimerId = null;
    }
    activeUndoEntry = null;
    elements.undoToast.classList.add("is-hidden");
  }

  function showUndoToast(message, undoEntry) {
    if (undoTimerId) {
      clearTimeout(undoTimerId);
      undoTimerId = null;
    }

    activeUndoEntry = undoEntry || null;
    elements.toastMessage.textContent = message;
    elements.toastUndoBtn.classList.toggle("is-hidden", !activeUndoEntry);
    elements.undoToast.classList.remove("is-hidden");

    undoTimerId = setTimeout(() => {
      hideUndoToast();
    }, 6000);
  }

  function getActiveUndoEntry() {
    return activeUndoEntry;
  }

  global.TaskUI = {
    cacheElements,
    elements,
    renderApp,
    showFormFeedback,
    showNoteFormFeedback,
    openCarryModal,
    closeCarryModal,
    renderRecentDateChips,
    renderCarryTaskCandidates,
    updateCarrySelectionSummary,
    getSelectedCarryTaskIds,
    showUndoToast,
    hideUndoToast,
    getActiveUndoEntry
  };
})(window);
