/**
 * Core task management service.
 * Handles CRUD operations, ordering, priority validation, overview stats,
 * previous-day carry-forward, duplicate prevention, and safe Undo snapshots.
 */
(function (global) {
  "use strict";

  const VALID_CATEGORIES = ["daily", "weekly", "monthly"];
  const VALID_PRIORITIES = ["high", "medium", "low"];

  function normalizeTitle(title) {
    return String(title || "").trim().replace(/\s+/g, " ");
  }

  function titleKey(title) {
    return normalizeTitle(title).toLowerCase();
  }

  function sanitizePriority(priority) {
    return VALID_PRIORITIES.includes(priority) ? priority : "medium";
  }

  function cloneTask(task) {
    return { ...task };
  }

  /**
   * Splits and sorts tasks for a given category and period:
   * - Unfinished tasks sorted by `order` ascending
   * - Completed tasks sorted by `completedAt` descending
   */
  function splitAndSortTasks(rawTasks) {
    const pending = rawTasks
      .filter((t) => !t.completed)
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const completed = rawTasks
      .filter((t) => Boolean(t.completed))
      .slice()
      .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));

    return { pending, completed };
  }

  /**
   * Re-indexes `order` sequentially (0..n-1) on pending tasks.
   */
  function normalizePendingOrder(pendingTasks) {
    return pendingTasks.map((task, idx) => ({
      ...task,
      order: idx
    }));
  }

  function persistSplit(category, periodKey, pending, completed) {
    const normalizedPending = normalizePendingOrder(pending);
    const combined = [...normalizedPending, ...completed];
    global.TaskStorage.setPeriodTasks(category, periodKey, combined);
    return { pending: normalizedPending, completed };
  }

  /**
   * Returns sorted pending & completed task lists for a category + period.
   */
  function getTasks(category, periodKey) {
    const raw = global.TaskStorage.getPeriodTasks(category, periodKey);
    return splitAndSortTasks(raw);
  }

  /**
   * Computes dashboard overview metrics for a category + period.
   */
  function getStats(category, periodKey) {
    const { pending, completed } = getTasks(category, periodKey);
    const total = pending.length + completed.length;
    const completedCount = completed.length;
    const pendingCount = pending.length;
    const percentage = total === 0 ? 0 : Math.round((completedCount / total) * 100);

    return {
      total,
      completed: completedCount,
      pending: pendingCount,
      percentage
    };
  }

  /**
   * Adds a new task to the specified category and period.
   * Prevents empty titles and accidental duplicate titles in the same period.
   */
  function addTask(category, periodKey, rawTitle, rawPriority) {
    if (!VALID_CATEGORIES.includes(category)) {
      return { ok: false, error: "Invalid task category." };
    }

    const title = normalizeTitle(rawTitle);
    if (!title) {
      return { ok: false, error: "Please enter a task title." };
    }

    const { pending, completed } = getTasks(category, periodKey);
    const candidateKey = titleKey(title);
    const hasDuplicate = [...pending, ...completed].some(
      (task) => titleKey(task.title) === candidateKey
    );

    if (hasDuplicate) {
      return {
        ok: false,
        error: "A task with this title already exists in this period."
      };
    }

    const newTask = {
      id: global.TaskStorage.generateTaskId(category),
      title,
      priority: sanitizePriority(rawPriority),
      completed: false,
      order: pending.length,
      createdAt: Date.now(),
      completedAt: null
    };

    const nextPending = [...pending, newTask];
    persistSplit(category, periodKey, nextPending, completed);

    return { ok: true, task: newTask };
  }

  /**
   * Updates an existing task's title and priority while preserving order & status.
   */
  function updateTask(category, periodKey, taskId, rawTitle, rawPriority) {
    const title = normalizeTitle(rawTitle);
    if (!title) {
      return { ok: false, error: "Task title cannot be empty." };
    }

    const { pending, completed } = getTasks(category, periodKey);
    const allTasks = [...pending, ...completed];
    const target = allTasks.find((t) => t.id === taskId);

    if (!target) {
      return { ok: false, error: "Task not found." };
    }

    const candidateKey = titleKey(title);
    const duplicate = allTasks.some(
      (t) => t.id !== taskId && titleKey(t.title) === candidateKey
    );
    if (duplicate) {
      return {
        ok: false,
        error: "Another task with this title already exists in this period."
      };
    }

    const priority = sanitizePriority(rawPriority);
    const updateMatch = (t) => (t.id === taskId ? { ...t, title, priority } : t);

    const nextPending = pending.map(updateMatch);
    const nextCompleted = completed.map(updateMatch);
    persistSplit(category, periodKey, nextPending, nextCompleted);

    return { ok: true, task: { ...target, title, priority } };
  }

  /**
   * Toggles a task between pending and completed, returning an Undo entry.
   */
  function toggleTaskCompletion(category, periodKey, taskId) {
    const { pending, completed } = getTasks(category, periodKey);
    const pendingIdx = pending.findIndex((t) => t.id === taskId);
    const completedIdx = completed.findIndex((t) => t.id === taskId);

    if (pendingIdx === -1 && completedIdx === -1) {
      return { ok: false, error: "Task not found." };
    }

    if (pendingIdx !== -1) {
      const originalTask = cloneTask(pending[pendingIdx]);
      const updatedTask = {
        ...originalTask,
        completed: true,
        completedAt: Date.now()
      };

      const nextPending = pending.filter((t) => t.id !== taskId);
      const nextCompleted = [updatedTask, ...completed];
      persistSplit(category, periodKey, nextPending, nextCompleted);

      return {
        ok: true,
        task: updatedTask,
        undoEntry: {
          action: "complete",
          category,
          periodKey,
          wasCompleted: false,
          originalIndex: pendingIdx,
          taskSnapshot: originalTask
        }
      };
    } else {
      const originalTask = cloneTask(completed[completedIdx]);
      const updatedTask = {
        ...originalTask,
        completed: false,
        completedAt: null,
        order: pending.length
      };

      const nextCompleted = completed.filter((t) => t.id !== taskId);
      const nextPending = [...pending, updatedTask];
      persistSplit(category, periodKey, nextPending, nextCompleted);

      return {
        ok: true,
        task: updatedTask,
        undoEntry: {
          action: "uncomplete",
          category,
          periodKey,
          wasCompleted: true,
          originalIndex: completedIdx,
          taskSnapshot: originalTask
        }
      };
    }
  }

  /**
   * Deletes a task and returns an Undo entry capturing its section, order, and metadata.
   */
  function deleteTask(category, periodKey, taskId) {
    const { pending, completed } = getTasks(category, periodKey);
    const pendingIdx = pending.findIndex((t) => t.id === taskId);
    const completedIdx = completed.findIndex((t) => t.id === taskId);

    if (pendingIdx === -1 && completedIdx === -1) {
      return { ok: false, error: "Task not found." };
    }

    const wasCompleted = completedIdx !== -1;
    const originalIndex = wasCompleted ? completedIdx : pendingIdx;
    const originalTask = cloneTask(wasCompleted ? completed[completedIdx] : pending[pendingIdx]);

    const nextPending = pending.filter((t) => t.id !== taskId);
    const nextCompleted = completed.filter((t) => t.id !== taskId);
    persistSplit(category, periodKey, nextPending, nextCompleted);

    return {
      ok: true,
      task: originalTask,
      undoEntry: {
        action: "delete",
        category,
        periodKey,
        wasCompleted,
        originalIndex,
        taskSnapshot: originalTask
      }
    };
  }

  /**
   * Restores a task using an Undo entry into its exact original category, period,
   * section, title, priority, and relative order.
   */
  function restoreUndo(undoEntry) {
    if (!undoEntry || !undoEntry.taskSnapshot) {
      return { ok: false };
    }

    const { category, periodKey, wasCompleted, originalIndex, taskSnapshot } = undoEntry;
    const { pending, completed } = getTasks(category, periodKey);

    // Remove any existing copy with the same ID before restoring
    const cleanPending = pending.filter((t) => t.id !== taskSnapshot.id);
    const cleanCompleted = completed.filter((t) => t.id !== taskSnapshot.id);

    const restoredTask = cloneTask(taskSnapshot);

    if (wasCompleted) {
      const targetIdx = Math.min(Math.max(0, originalIndex), cleanCompleted.length);
      cleanCompleted.splice(targetIdx, 0, restoredTask);
    } else {
      const targetIdx = Math.min(Math.max(0, originalIndex), cleanPending.length);
      cleanPending.splice(targetIdx, 0, restoredTask);
    }

    persistSplit(category, periodKey, cleanPending, cleanCompleted);
    return { ok: true, category, periodKey };
  }

  /**
   * Persists a new ordering of unfinished tasks based on an array of task IDs.
   */
  function reorderPendingTasks(category, periodKey, orderedIds) {
    const { pending, completed } = getTasks(category, periodKey);
    const pendingById = new Map(pending.map((task) => [task.id, task]));

    const reordered = [];
    const seen = new Set();

    orderedIds.forEach((id) => {
      const task = pendingById.get(id);
      if (task && !seen.has(id)) {
        reordered.push(task);
        seen.add(id);
      }
    });

    // Safety fallback: append any pending tasks not in orderedIds
    pending.forEach((task) => {
      if (!seen.has(task.id)) {
        reordered.push(task);
      }
    });

    persistSplit(category, periodKey, reordered, completed);
    return reordered;
  }

  /**
   * Finds all previous daily dates (earlier than targetDateKey) that have unfinished tasks.
   */
  function getPreviousDatesWithUnfinished(targetDateKey) {
    const dailyMap = global.TaskStorage.loadCategoryMap("daily");
    const dates = Object.keys(dailyMap)
      .filter((dateKey) => dateKey < targetDateKey)
      .filter((dateKey) => {
        const list = Array.isArray(dailyMap[dateKey]) ? dailyMap[dateKey] : [];
        return list.some((task) => !task.completed);
      })
      .sort((a, b) => (a > b ? -1 : 1));

    return dates.map((dateKey) => {
      const list = dailyMap[dateKey];
      const unfinishedCount = list.filter((t) => !t.completed).length;
      return { dateKey, unfinishedCount };
    });
  }

  /**
   * Returns unfinished tasks from sourceDateKey annotated with whether they
   * already exist on targetDateKey (to prevent duplicates).
   */
  function getCarryForwardCandidates(sourceDateKey, targetDateKey) {
    const { pending: sourcePending } = getTasks("daily", sourceDateKey);
    const { pending: targetPending, completed: targetCompleted } = getTasks("daily", targetDateKey);

    const existingTargetTitles = new Set(
      [...targetPending, ...targetCompleted].map((t) => titleKey(t.title))
    );

    return sourcePending.map((task) => ({
      ...task,
      isDuplicate: existingTargetTitles.has(titleKey(task.title))
    }));
  }

  /**
   * Copies selected unfinished tasks from sourceDateKey to targetDateKey as new entries.
   * Never modifies or deletes original tasks on sourceDateKey.
   */
  function copyTasksToDate(sourceDateKey, targetDateKey, selectedTaskIds) {
    if (sourceDateKey === targetDateKey) {
      return { copiedCount: 0, skippedCount: selectedTaskIds.length };
    }

    const selectedSet = new Set(selectedTaskIds);
    const { pending: sourcePending } = getTasks("daily", sourceDateKey);
    const { pending: targetPending, completed: targetCompleted } = getTasks("daily", targetDateKey);

    const existingTitles = new Set(
      [...targetPending, ...targetCompleted].map((t) => titleKey(t.title))
    );

    const newEntries = [];
    let skippedCount = 0;

    sourcePending.forEach((sourceTask) => {
      if (!selectedSet.has(sourceTask.id)) return;

      const key = titleKey(sourceTask.title);
      if (existingTitles.has(key)) {
        skippedCount += 1;
        return;
      }

      existingTitles.add(key);
      newEntries.push({
        id: global.TaskStorage.generateTaskId("daily"),
        title: sourceTask.title,
        priority: sanitizePriority(sourceTask.priority),
        completed: false,
        order: targetPending.length + newEntries.length,
        createdAt: Date.now(),
        completedAt: null
      });
    });

    if (newEntries.length > 0) {
      persistSplit("daily", targetDateKey, [...targetPending, ...newEntries], targetCompleted);
    }

    return {
      copiedCount: newEntries.length,
      skippedCount
    };
  }

  global.TaskService = {
    VALID_CATEGORIES,
    VALID_PRIORITIES,
    getTasks,
    getStats,
    addTask,
    updateTask,
    toggleTaskCompletion,
    deleteTask,
    restoreUndo,
    reorderPendingTasks,
    getPreviousDatesWithUnfinished,
    getCarryForwardCandidates,
    copyTasksToDate
  };
})(window);
