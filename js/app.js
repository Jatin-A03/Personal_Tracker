/**
 * Application entry point and state controller.
 */
(function (global) {
  "use strict";

  const state = {
    activeCategory: "daily",
    selectedPeriods: {
      daily: global.DateUtils.getTodayKey(),
      weekly: global.DateUtils.getCurrentWeekKey(),
      monthly: global.DateUtils.getCurrentMonthKey()
    },
    selectedPriority: "medium",
    editingTaskId: null,
    editingNoteId: null
  };

  function getCurrentPeriodKey() {
    return state.selectedPeriods[state.activeCategory];
  }

  const taskHandlers = {
    onToggle(taskId) {
      const category = state.activeCategory;
      const periodKey = getCurrentPeriodKey();
      const result = global.TaskService.toggleTaskCompletion(category, periodKey, taskId);

      if (!result.ok) return;
      if (state.editingTaskId === taskId) {
        state.editingTaskId = null;
      }

      refreshUI();

      const msg = result.task.completed
        ? `Completed "${result.task.title}"`
        : `Marked "${result.task.title}" as pending`;
      global.TaskUI.showUndoToast(msg, result.undoEntry);
    },

    onStartEdit(taskId) {
      state.editingTaskId = taskId;
      global.TaskUI.showFormFeedback("");
      refreshUI();
    },

    onCancelEdit() {
      state.editingTaskId = null;
      refreshUI();
    },

    onSaveEdit(taskId, nextTitle, nextPriority) {
      const category = state.activeCategory;
      const periodKey = getCurrentPeriodKey();
      const result = global.TaskService.updateTask(
        category,
        periodKey,
        taskId,
        nextTitle,
        nextPriority
      );

      if (!result.ok) {
        global.TaskUI.showFormFeedback(result.error);
        return;
      }

      state.editingTaskId = null;
      global.TaskUI.showFormFeedback("");
      refreshUI();
    },

    onDelete(taskId) {
      const category = state.activeCategory;
      const periodKey = getCurrentPeriodKey();
      const result = global.TaskService.deleteTask(category, periodKey, taskId);

      if (!result.ok) return;
      if (state.editingTaskId === taskId) {
        state.editingTaskId = null;
      }

      refreshUI();
      global.TaskUI.showUndoToast(`Deleted "${result.task.title}"`, result.undoEntry);
    }
  };

  const noteHandlers = {
    onStartEdit(noteId) {
      state.editingNoteId = noteId;
      global.TaskUI.showNoteFormFeedback("");
      refreshUI();
    },

    onCancelEdit() {
      state.editingNoteId = null;
      global.TaskUI.showNoteFormFeedback("");
      refreshUI();
    },

    onSaveEdit(noteId, nextContent) {
      const dateKey = state.selectedPeriods.daily;
      const result = global.NotesService.updateNote(dateKey, noteId, nextContent);
      if (!result.ok) {
        global.TaskUI.showNoteFormFeedback(result.error);
        return;
      }
      state.editingNoteId = null;
      global.TaskUI.showNoteFormFeedback("");
      refreshUI();
    },

    onDelete(noteId) {
      const dateKey = state.selectedPeriods.daily;
      const result = global.NotesService.deleteNote(dateKey, noteId);
      if (!result.ok) return;
      if (state.editingNoteId === noteId) {
        state.editingNoteId = null;
      }
      global.TaskUI.showNoteFormFeedback("");
      refreshUI();
    }
  };

  function refreshUI() {
    global.TaskUI.renderApp(state, taskHandlers, noteHandlers);
  }

  function switchCategory(category) {
    if (!global.TaskService.VALID_CATEGORIES.includes(category)) return;
    state.activeCategory = category;
    state.editingTaskId = null;
    state.editingNoteId = null;
    global.TaskUI.showFormFeedback("");
    global.TaskUI.showNoteFormFeedback("");
    global.TaskStorage.savePrefs({ activeCategory: category });
    refreshUI();
  }

  function shiftCurrentPeriod(delta) {
    const category = state.activeCategory;
    const currentKey = state.selectedPeriods[category];

    if (category === "daily") {
      state.selectedPeriods.daily = global.DateUtils.shiftDateKey(currentKey, delta);
    } else if (category === "weekly") {
      state.selectedPeriods.weekly = global.DateUtils.shiftWeekKey(currentKey, delta);
    } else {
      state.selectedPeriods.monthly = global.DateUtils.shiftMonthKey(currentKey, delta);
    }

    state.editingTaskId = null;
    state.editingNoteId = null;
    global.TaskUI.showFormFeedback("");
    global.TaskUI.showNoteFormFeedback("");
    refreshUI();
  }

  function jumpToCurrentPeriod() {
    const category = state.activeCategory;
    if (category === "daily") {
      state.selectedPeriods.daily = global.DateUtils.getTodayKey();
    } else if (category === "weekly") {
      state.selectedPeriods.weekly = global.DateUtils.getCurrentWeekKey();
    } else {
      state.selectedPeriods.monthly = global.DateUtils.getCurrentMonthKey();
    }

    state.editingTaskId = null;
    state.editingNoteId = null;
    global.TaskUI.showFormFeedback("");
    global.TaskUI.showNoteFormFeedback("");
    refreshUI();
  }

  function bindEvents() {
    const ui = global.TaskUI.elements;

    // Navigation Tabs
    ui.navTabs.forEach((tab) => {
      tab.addEventListener("click", () => switchCategory(tab.dataset.category));
    });

    // Period Navigation
    ui.prevPeriodBtn.addEventListener("click", () => shiftCurrentPeriod(-1));
    ui.nextPeriodBtn.addEventListener("click", () => shiftCurrentPeriod(1));
    ui.currentPeriodBtn.addEventListener("click", jumpToCurrentPeriod);

    ui.datePicker.addEventListener("change", () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ui.datePicker.value)) return;
      state.selectedPeriods.daily = ui.datePicker.value;
      state.editingTaskId = null;
      state.editingNoteId = null;
      global.TaskUI.showNoteFormFeedback("");
      refreshUI();
    });

    ui.weekPicker.addEventListener("change", () => {
      if (!/^\d{4}-W\d{2}$/.test(ui.weekPicker.value)) return;
      state.selectedPeriods.weekly = ui.weekPicker.value;
      state.editingTaskId = null;
      refreshUI();
    });

    ui.monthPicker.addEventListener("change", () => {
      if (!/^\d{4}-\d{2}$/.test(ui.monthPicker.value)) return;
      state.selectedPeriods.monthly = ui.monthPicker.value;
      state.editingTaskId = null;
      refreshUI();
    });

    // Priority Selector Pills
    ui.priorityPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        state.selectedPriority = pill.dataset.priority;
        refreshUI();
      });
    });

    // Add Task Form
    ui.taskForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const category = state.activeCategory;
      const periodKey = getCurrentPeriodKey();
      const result = global.TaskService.addTask(
        category,
        periodKey,
        ui.taskTitleInput.value,
        state.selectedPriority
      );

      if (!result.ok) {
        global.TaskUI.showFormFeedback(result.error);
        ui.taskTitleInput.focus();
        return;
      }

      ui.taskTitleInput.value = "";
      global.TaskUI.showFormFeedback("");
      refreshUI();
      ui.taskTitleInput.focus();
    });

    ui.taskTitleInput.addEventListener("input", () => {
      if (!ui.formFeedback.classList.contains("is-hidden")) {
        global.TaskUI.showFormFeedback("");
      }
    });

    // Daily Notes Form
    ui.noteForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const dateKey = state.selectedPeriods.daily;
      const result = global.NotesService.addNote(dateKey, ui.noteContentInput.value);

      if (!result.ok) {
        global.TaskUI.showNoteFormFeedback(result.error);
        ui.noteContentInput.focus();
        return;
      }

      ui.noteContentInput.value = "";
      global.TaskUI.showNoteFormFeedback("");
      refreshUI();
      ui.noteContentInput.focus();
    });

    ui.noteContentInput.addEventListener("input", () => {
      if (!ui.noteFormFeedback.classList.contains("is-hidden")) {
        global.TaskUI.showNoteFormFeedback("");
      }
    });

    ui.noteContentInput.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        ui.noteForm.requestSubmit();
      }
    });

    // Drag-and-drop Reordering (unfinished tasks only)
    global.TaskDragDrop.initPendingDragDrop(ui.pendingList, (orderedIds, focusTaskId) => {
      const category = state.activeCategory;
      const periodKey = getCurrentPeriodKey();
      global.TaskService.reorderPendingTasks(category, periodKey, orderedIds);
      refreshUI();

      if (focusTaskId) {
        const handle = ui.pendingList.querySelector(
          `.task-card[data-task-id="${CSS.escape(focusTaskId)}"] .drag-handle`
        );
        if (handle) handle.focus();
      }
    });

    // Carry Forward Modal Triggers
    ui.openCarryModalBtn.addEventListener("click", () => {
      global.TaskUI.openCarryModal(null, state.selectedPeriods.daily);
    });

    ui.copyFromViewedDateBtn.addEventListener("click", () => {
      global.TaskUI.openCarryModal(state.selectedPeriods.daily, global.DateUtils.getTodayKey());
    });

    ui.closeCarryModalBtn.addEventListener("click", global.TaskUI.closeCarryModal);
    ui.cancelCarryBtn.addEventListener("click", global.TaskUI.closeCarryModal);

    ui.carryModalBackdrop.addEventListener("click", (event) => {
      if (event.target === ui.carryModalBackdrop) {
        global.TaskUI.closeCarryModal();
      }
    });

    ui.carrySourceDate.addEventListener("change", global.TaskUI.renderCarryTaskCandidates);
    ui.carryTargetDate.addEventListener("change", () => {
      global.TaskUI.renderRecentDateChips(ui.carryTargetDate.value);
      global.TaskUI.renderCarryTaskCandidates();
    });

    ui.carrySelectAll.addEventListener("change", () => {
      const checked = ui.carrySelectAll.checked;
      ui.carryTaskList
        .querySelectorAll('input[type="checkbox"]:not(:disabled)')
        .forEach((box) => {
          box.checked = checked;
        });
      global.TaskUI.updateCarrySelectionSummary();
    });

    ui.confirmCarryBtn.addEventListener("click", () => {
      const sourceDate = ui.carrySourceDate.value;
      const targetDate = ui.carryTargetDate.value;
      const selectedIds = global.TaskUI.getSelectedCarryTaskIds();

      if (!sourceDate || !targetDate || selectedIds.length === 0) return;

      const { copiedCount } = global.TaskService.copyTasksToDate(
        sourceDate,
        targetDate,
        selectedIds
      );

      global.TaskUI.closeCarryModal();

      // Switch daily view to targetDate if user copied tasks into Today from a past date banner
      state.selectedPeriods.daily = targetDate;
      state.editingNoteId = null;
      refreshUI();

      if (copiedCount > 0) {
        global.TaskUI.showUndoToast(
          `Copied ${copiedCount} ${copiedCount === 1 ? "task" : "tasks"} to ${global.DateUtils.formatDateDisplay(targetDate)}`,
          null
        );
      }
    });

    // Undo Toast Actions
    ui.toastUndoBtn.addEventListener("click", () => {
      const undoEntry = global.TaskUI.getActiveUndoEntry();
      if (!undoEntry) return;

      const result = global.TaskService.restoreUndo(undoEntry);
      global.TaskUI.hideUndoToast();

      if (result.ok) {
        // Ensure we display the exact category & period where the task was restored
        state.activeCategory = result.category;
        state.selectedPeriods[result.category] = result.periodKey;
        state.editingTaskId = null;
        global.TaskStorage.savePrefs({ activeCategory: result.category });
        refreshUI();
      }
    });

    ui.toastCloseBtn.addEventListener("click", global.TaskUI.hideUndoToast);

    // Escape closes modal
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !ui.carryModalBackdrop.classList.contains("is-hidden")) {
        global.TaskUI.closeCarryModal();
      }
    });
  }

  function init() {
    global.TaskUI.cacheElements();

    const prefs = global.TaskStorage.loadPrefs();
    if (global.TaskService.VALID_CATEGORIES.includes(prefs.activeCategory)) {
      state.activeCategory = prefs.activeCategory;
    }

    bindEvents();
    refreshUI();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
