# Task Management Dashboard (Mini Trello)

A complete, production-ready React practice project designed to teach and evaluate core and intermediate React fundamentals in a real-world application.

---

## 📁 Exact Project Structure

```text
D:\task-management-dashboard\
 ├── src/
 │    ├── components/
 │    │    ├── ConfirmModal.jsx    # Delete confirmation modal
 │    │    ├── FilterBar.jsx       # Status, priority & category filters + View toggle
 │    │    ├── Navbar.jsx          # Top navbar with search, theme toggle, and "+ Add Task"
 │    │    ├── Pagination.jsx      # Pagination component for list/table view
 │    │    ├── SearchBar.jsx       # Search input with useRef focus & Ctrl+K shortcut
 │    │    ├── Sidebar.jsx         # Organix navigation menu & category label tags
 │    │    ├── StatCard.jsx        # Summary metrics for total, pending, in-progress & done
 │    │    ├── TaskCard.jsx        # Task card with priority colors, avatars & drag handles
 │    │    ├── TaskForm.jsx        # Controlled modal form with field validation
 │    │    └── Toast.jsx           # Toast notification alert banner
 │    │
 │    ├── pages/
 │    │    ├── Dashboard.jsx       # Kanban board, stat cards, and table view
 │    │    ├── TaskDetails.jsx     # Route for /task/:id with complete task info & editing
 │    │    └── NotFound.jsx        # 404 Not Found page
 │    │
 │    ├── hooks/
 │    │    ├── useLocalStorage.js # Custom hook for localStorage synchronization
 │    │    └── useTasks.js        # Custom hook for task CRUD operations
 │    │
 │    ├── utils/
 │    │    └── taskHelpers.js      # Seed tasks, priority colors, and validator
 │    │
 │    ├── App.jsx                  # Main routing, theme management & lifted state
 │    ├── main.jsx                 # React root & HashRouter setup
 │    └── index.css                # Tailwind CSS styling & custom scrollbars
 ├── README.md                     # Intern guide & 100/100 evaluation checklist
 ├── package.json
 └── vite.config.js
```

---

## 🧠 React Concepts Guide

| React Concept | Where to Use | File Reference |
| :--- | :--- | :--- |
| **JSX** | All components | All `.jsx` files in `src/` |
| **Functional Components** | Dashboard, TaskCard, Navbar, Sidebar, TaskDetails | `src/components/*` & `src/pages/*` |
| **Props** | Pass task data and action handlers to TaskCard and StatCard | `TaskCard.jsx`, `StatCard.jsx`, `FilterBar.jsx` |
| **useState** | Manage tasks, form inputs, active views, and modal states | `TaskForm.jsx`, `Dashboard.jsx`, `App.jsx` |
| **useEffect** | LocalStorage synchronization, dark mode, keyboard shortcuts | `useLocalStorage.js`, `SearchBar.jsx`, `ConfirmModal.jsx` |
| **useRef** | Search input auto-focus (`Ctrl+K` or `/`) | `SearchBar.jsx` |
| **useMemo** | Filtered task calculations, sorting, and dashboard stats | `Dashboard.jsx` |
| **useCallback** | Task action handlers (`addTask`, `updateTask`, `deleteTask`, `moveTaskStatus`) | `useTasks.js`, `App.jsx` |
| **Conditional Rendering** | Empty states, task statuses, validation errors, and modals | `TaskForm.jsx`, `Dashboard.jsx`, `ConfirmModal.jsx` |
| **List Rendering** | Display task cards using `.map()`, columns, category tags | `Dashboard.jsx`, `TaskCard.jsx`, `Sidebar.jsx` |
| **Event Handling** | Add, edit, delete, and HTML5 drag & drop | `TaskCard.jsx`, `TaskForm.jsx`, `Dashboard.jsx` |
| **Controlled Components** | Task Form (Title, Priority, Category, Status, Due Date) | `TaskForm.jsx` |
| **React Router** | Dashboard (`/`), Task Details (`/task/:id`), 404 (`*`) | `App.jsx`, `TaskDetails.jsx`, `NotFound.jsx` |
| **Component Reusability** | Reusable `StatCard`, `TaskCard`, `ConfirmModal`, `Toast`, `Pagination` | `src/components/*` |
| **Lifting State Up** | Centralized tasks, theme, search term, and category filter | `App.jsx` |

---

## 🚀 Running the Project

```powershell
cd D:\task-management-dashboard
npm run dev
```

---

## 📋 Evaluation Checklist (100 / 100)

- [x] Component structure and reusability (15 marks)
- [x] Props and state management (15 marks)
- [x] Hooks implementation (15 marks)
- [x] CRUD functionality (20 marks)
- [x] Search, filter and sorting (10 marks)
- [x] React Router (10 marks)
- [x] UI and responsive design (10 marks)
- [x] Code quality and folder structure (5 marks)
