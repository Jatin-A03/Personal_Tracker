/**
 * Daily Notes management service.
 * Stores all notes separately in LocalStorage under "productivity_notes"
 * so existing task data remains completely untouched.
 */
(function (global) {
  "use strict";

  const NOTES_STORAGE_KEY = "productivity_notes";

  function readNotesMap() {
    try {
      const raw = global.localStorage.getItem(NOTES_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      console.error(`Failed to read LocalStorage key "${NOTES_STORAGE_KEY}":`, error);
      return {};
    }
  }

  function writeNotesMap(map) {
    try {
      global.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(map));
      return true;
    } catch (error) {
      console.error(`Failed to write LocalStorage key "${NOTES_STORAGE_KEY}":`, error);
      return false;
    }
  }

  function generateNoteId() {
    const randomPart = Math.random().toString(36).slice(2, 8);
    return `note_${Date.now()}_${randomPart}`;
  }

  function normalizeContent(content) {
    return String(content || "").trim();
  }

  /**
   * Returns all notes for a given YYYY-MM-DD dateKey.
   */
  function getNotes(dateKey) {
    const map = readNotesMap();
    const list = map[dateKey];
    return Array.isArray(list) ? list.map((note) => ({ ...note })) : [];
  }

  /**
   * Adds a new note for the specified dateKey.
   */
  function addNote(dateKey, rawContent) {
    const content = normalizeContent(rawContent);
    if (!content) {
      return { ok: false, error: "Please write a note before adding." };
    }

    const map = readNotesMap();
    const existing = Array.isArray(map[dateKey]) ? map[dateKey] : [];
    const now = Date.now();

    const newNote = {
      id: generateNoteId(),
      content,
      createdAt: now,
      updatedAt: now
    };

    map[dateKey] = [...existing, newNote];
    writeNotesMap(map);

    return { ok: true, note: newNote };
  }

  /**
   * Updates an existing note's content for the specified dateKey.
   */
  function updateNote(dateKey, noteId, rawContent) {
    const content = normalizeContent(rawContent);
    if (!content) {
      return { ok: false, error: "Note content cannot be empty." };
    }

    const map = readNotesMap();
    const existing = Array.isArray(map[dateKey]) ? map[dateKey] : [];
    const target = existing.find((n) => n.id === noteId);

    if (!target) {
      return { ok: false, error: "Note not found." };
    }

    const updatedNote = {
      ...target,
      content,
      updatedAt: Date.now()
    };

    map[dateKey] = existing.map((n) => (n.id === noteId ? updatedNote : n));
    writeNotesMap(map);

    return { ok: true, note: updatedNote };
  }

  /**
   * Deletes a note for the specified dateKey.
   */
  function deleteNote(dateKey, noteId) {
    const map = readNotesMap();
    const existing = Array.isArray(map[dateKey]) ? map[dateKey] : [];
    const target = existing.find((n) => n.id === noteId);

    if (!target) {
      return { ok: false, error: "Note not found." };
    }

    const nextList = existing.filter((n) => n.id !== noteId);
    if (nextList.length === 0) {
      delete map[dateKey];
    } else {
      map[dateKey] = nextList;
    }

    writeNotesMap(map);
    return { ok: true, note: target };
  }

  global.NotesService = {
    NOTES_STORAGE_KEY,
    getNotes,
    addNote,
    updateNote,
    deleteNote
  };
})(window);
