/**
 * LocalStorage persistence layer.
 * Uses completely separate storage keys for Daily, Weekly, and Monthly tasks
 * to enforce strict data independence across categories.
 */
(function (global) {
  "use strict";

  const STORAGE_KEYS = {
    daily: "cadence_tasks_daily_v1",
    weekly: "cadence_tasks_weekly_v1",
    monthly: "cadence_tasks_monthly_v1",
    prefs: "cadence_ui_prefs_v1"
  };

  /**
   * Safely reads and parses a JSON object from LocalStorage.
   */
  function readStore(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch (error) {
      console.error(`Failed to read LocalStorage key "${key}":`, error);
      return fallback;
    }
  }

  /**
   * Safely serializes and writes a value to LocalStorage.
   */
  function writeStore(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Failed to write LocalStorage key "${key}":`, error);
      return false;
    }
  }

  /**
   * Generates a unique, category-prefixed task ID.
   */
  function generateTaskId(category) {
    const randomPart = Math.random().toString(36).slice(2, 8);
    return `${category}_${Date.now()}_${randomPart}`;
  }

  /**
   * Loads the full map of periodKey -> Task[] for a single category.
   */
  function loadCategoryMap(category) {
    const storageKey = STORAGE_KEYS[category];
    if (!storageKey) {
      throw new Error(`Unknown task category: ${category}`);
    }
    return readStore(storageKey, {});
  }

  /**
   * Saves the full map of periodKey -> Task[] for a single category.
   */
  function saveCategoryMap(category, map) {
    const storageKey = STORAGE_KEYS[category];
    if (!storageKey) {
      throw new Error(`Unknown task category: ${category}`);
    }
    return writeStore(storageKey, map);
  }

  /**
   * Loads tasks for a specific category and periodKey.
   */
  function getPeriodTasks(category, periodKey) {
    const map = loadCategoryMap(category);
    const list = map[periodKey];
    return Array.isArray(list) ? list : [];
  }

  /**
   * Persists tasks for a specific category and periodKey.
   */
  function setPeriodTasks(category, periodKey, tasks) {
    const map = loadCategoryMap(category);
    if (tasks.length === 0) {
      delete map[periodKey];
    } else {
      map[periodKey] = tasks;
    }
    return saveCategoryMap(category, map);
  }

  /**
   * Loads lightweight UI preferences (such as active tab).
   */
  function loadPrefs() {
    return readStore(STORAGE_KEYS.prefs, { activeCategory: "daily" });
  }

  /**
   * Saves UI preferences.
   */
  function savePrefs(prefs) {
    return writeStore(STORAGE_KEYS.prefs, prefs);
  }

  global.TaskStorage = {
    STORAGE_KEYS,
    generateTaskId,
    loadCategoryMap,
    getPeriodTasks,
    setPeriodTasks,
    loadPrefs,
    savePrefs
  };
})(window);
