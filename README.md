# TaskFlow — Modern To-Do List Application

A clean, responsive, and accessible To-Do List web application built with **HTML5**, **CSS3**, and **Vanilla JavaScript**, featuring persistent browser **LocalStorage** and a **Light / Dark theme** toggle.

---

## Features

- **Add Tasks**: Create tasks via the **Add Task** button or by pressing `Enter`, with validation that rejects empty or whitespace-only inputs.
- **Complete Tasks**: Toggle completion status with an accessible checkbox; completed tasks display a line-through style and update all statistics automatically.
- **Inline Edit**: Edit existing tasks directly inside the list with **Save** (`Enter`) and **Cancel** (`Escape`) controls, preventing empty task names.
- **Safe Deletion**: Delete individual tasks or clear all completed tasks through an accessible confirmation modal before permanent removal.
- **Task Filters**: Switch seamlessly between **All Tasks**, **Active Tasks**, and **Completed Tasks**.
- **Live Statistics & Progress**: Real-time counts for **Total Tasks**, **Completed Tasks**, **Pending Tasks**, **Completion Percentage**, and an animated progress bar.
- **LocalStorage Persistence**: Automatically saves tasks and theme preferences in `localStorage` and safely recovers from missing or corrupted data.
- **Timestamps**: Records and formats each task's creation date and time.
- **Light & Dark Themes**: Toggle between light and dark dashboards with system preference detection (`prefers-color-scheme`).
- **Responsive & Accessible**: Adapts cleanly across desktop, tablet, and mobile viewports with keyboard navigation and ARIA attributes.

---

## Project Structure

```text
to-do-list/
├── index.html   # Semantic HTML5 structure and accessible modal markup
├── style.css    # CSS3 custom properties, light/dark themes, animations, and responsive rules
├── script.js    # Modular Vanilla JS state management, DOM rendering, and LocalStorage persistence
└── README.md    # Project overview and setup instructions
```

---

## Security & Code Quality Highlights

- **XSS Prevention**: All user-entered task text is rendered using `textContent` and `document.createElement` / `document.createElementNS` (no `innerHTML` for user data).
- **Input Validation**: Inputs are trimmed, checked for non-empty content, and capped at 200 characters.
- **Defensive Storage Handling**: `localStorage` reads and writes are wrapped in `try/catch` blocks, and loaded records are schema-validated before rendering.
- **Zero External Dependencies**: Pure HTML5, CSS3, and Vanilla JS—works offline and directly from `file://` or any static HTTP server.

---

## Getting Started

1. Clone or download this project folder.
2. Open `index.html` directly in any modern web browser, **or** serve it locally with any static file server:
   ```bash
   # Using Python 3
   python -m http.server 8080
   ```
   Then visit `http://localhost:8080` in your browser.

---

## Browser Compatibility

Works in all modern desktop and mobile browsers (Chrome, Edge, Firefox, Safari) supporting ES6+, CSS Custom Properties, `Intl.DateTimeFormat`, and `localStorage`.
