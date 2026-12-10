# Cadence — Personal Task & Productivity Tracker

A clean, responsive personal task management website built with **HTML**, **CSS**, and **vanilla JavaScript** using browser `localStorage` for persistent, offline-ready storage.

## Features

- **Daily, Weekly, and Monthly Views**: Separate tabs for managing tasks across daily dates, ISO weeks, and calendar months.
- **Strict Category Independence**: Daily, weekly, and monthly tasks are stored in separate `localStorage` keys with distinct IDs so actions in one category never affect another.
- **Productivity Overview Dashboard**: Real-time Total, Completed, and Pending task counts, completion percentage, and animated progress bar for the currently selected date, week, or month.
- **Task Priorities**: Subtle, consistent **High**, **Medium**, and **Low** priority indicators selectable during creation and editing, and preserved when copying tasks.
- **Pending & Completed Separation**: Unfinished tasks stay at the top; checking a task automatically moves it to the Completed section below, and unchecking moves it back.
- **Drag-and-Drop Reordering**: Reorder unfinished tasks via desktop drag-and-drop, touch pointer drag on mobile/tablet, or keyboard `ArrowUp` / `ArrowDown` on the drag handle. Order is preserved across refreshes.
- **Previous Day Carry-Forward**: Navigate to past dates or open the **Carry Forward Tasks** modal to copy individual or all unfinished tasks as brand-new entries without altering originals or creating duplicates.
- **Safe Undo Toast**: Temporary notification with an **Undo** button after completing, uncompleting, or deleting a task, restoring the exact title, priority, section, relative order, and original date/period.

## Project Structure

```text
Task tracker/
├── index.html          # Semantic HTML layout, modal, and toast structure
├── css/
│   └── styles.css      # Design tokens, responsive layout, cards, and animations
├── js/
│   ├── dateUtils.js    # Timezone-safe date, ISO week, and month helpers
│   ├── storage.js      # Separate LocalStorage persistence per category
│   ├── taskService.js  # Task CRUD, ordering, stats, carry-forward, and undo logic
│   ├── dragDrop.js     # Desktop HTML5, touch pointer, and keyboard reordering
│   ├── ui.js           # DOM rendering, inline editing, modal, and undo toast
│   └── app.js          # Application state and event wiring
└── README.md           # Documentation and local run instructions
```

## Running Locally

Because the app uses plain HTML, CSS, and vanilla JavaScript with no build step or backend, you can run it in either of two ways:

### Option 1: Open Directly in a Browser
1. Open `index.html` directly in your preferred modern browser (Chrome, Edge, Firefox, or Safari).

### Option 2: Serve with a Local Static Server (Recommended)
Run any static file server from the project root (`d:\My_project\Task tracker`), for example:

```powershell
# Using Python 3
python -m http.server 8080
```

Then visit `http://localhost:8080` in your browser.
