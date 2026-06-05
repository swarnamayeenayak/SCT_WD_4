// ===== STATE =====
let lists = JSON.parse(localStorage.getItem('sct_lists')) || [
  { id: 'default', name: 'Personal' },
  { id: 'work',    name: 'Work'     },
];

let tasks = JSON.parse(localStorage.getItem('sct_tasks')) || [];

let activeListId = 'all';
let editingTaskId = null;
let currentFilter = 'all';

// ===== SAVE =====
function save() {
  localStorage.setItem('sct_lists', JSON.stringify(lists));
  localStorage.setItem('sct_tasks', JSON.stringify(tasks));
}

// ===== ID GENERATOR =====
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ===== DATE HELPERS =====
function formatDatetime(dtStr) {
  if (!dtStr) return null;
  const d = new Date(dtStr);
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

function isOverdue(dtStr) {
  if (!dtStr) return false;
  return new Date(dtStr) < new Date();
}

// ===== RENDER LISTS (Sidebar) =====
function renderLists() {
  const nav = document.getElementById('list-nav');
  nav.innerHTML = '';

  // "All Tasks" entry
  const allItem = document.createElement('li');
  allItem.dataset.id = 'all';
  allItem.className = activeListId === 'all' ? 'active' : '';
  const allCount = tasks.filter(t => !t.completed).length;
  allItem.innerHTML = `<i class="fa fa-layer-group" style="color:var(--accent);font-size:0.82rem"></i>
    All Tasks <span class="list-count">${allCount}</span>`;
  allItem.addEventListener('click', () => { activeListId = 'all'; renderAll(); });
  nav.appendChild(allItem);

  // User lists
  lists.forEach(list => {
    const li = document.createElement('li');
    li.dataset.id = list.id;
    li.className = activeListId === list.id ? 'active' : '';
    const count = tasks.filter(t => t.listId === list.id && !t.completed).length;
    li.innerHTML = `<i class="fa fa-list" style="font-size:0.78rem"></i>
      ${escHtml(list.name)}
      <span class="list-count">${count}</span>
      <button class="delete-list-btn" title="Delete list" data-id="${list.id}"><i class="fa fa-trash"></i></button>`;

    li.addEventListener('click', (e) => {
      if (e.target.closest('.delete-list-btn')) return;
      activeListId = list.id;
      renderAll();
    });

    li.querySelector('.delete-list-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(`Delete list "${list.name}"? Tasks in it won't be deleted.`)) {
        lists = lists.filter(l => l.id !== list.id);
        if (activeListId === list.id) activeListId = 'all';
        save();
        renderAll();
      }
    });

    nav.appendChild(li);
  });
}

// ===== RENDER TASKS =====
function getFilteredTasks() {
  let filtered = activeListId === 'all'
    ? [...tasks]
    : tasks.filter(t => t.listId === activeListId);

  if (currentFilter === 'active')    filtered = filtered.filter(t => !t.completed);
  if (currentFilter === 'completed') filtered = filtered.filter(t => t.completed);

  return filtered;
}

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('empty-state');
  const filtered = getFilteredTasks();

  list.innerHTML = '';

  if (filtered.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  filtered.forEach(task => {
    const li = document.createElement('li');
    li.className = `task-item ${task.completed ? 'completed' : ''} priority-${task.priority}`;
    li.dataset.id = task.id;

    const overdue = !task.completed && isOverdue(task.datetime);
    const dtDisplay = task.datetime
      ? `<span class="task-datetime ${overdue ? 'overdue' : ''}">
           <i class="fa fa-clock"></i>${formatDatetime(task.datetime)}${overdue ? ' · Overdue' : ''}
         </span>`
      : '';

    const priorityTag = task.priority !== 'normal'
      ? `<span class="priority-tag ${task.priority}">${task.priority}</span>`
      : '';

    li.innerHTML = `
      <div class="task-check" data-id="${task.id}">
        <i class="fa fa-check check-icon"></i>
      </div>
      <div class="task-body">
        <span class="task-title">${escHtml(task.title)}</span>
        <div class="task-meta-row">
          ${dtDisplay}
          ${priorityTag}
        </div>
      </div>
      <div class="task-actions">
        <button class="edit-btn" title="Edit" data-id="${task.id}"><i class="fa fa-pen"></i></button>
        <button class="delete-btn" title="Delete" data-id="${task.id}"><i class="fa fa-trash"></i></button>
      </div>`;

    // Toggle complete
    li.querySelector('.task-check').addEventListener('click', () => toggleComplete(task.id));

    // Edit
    li.querySelector('.edit-btn').addEventListener('click', () => openEditModal(task.id));

    // Delete
    li.querySelector('.delete-btn').addEventListener('click', () => deleteTask(task.id));

    list.appendChild(li);
  });
}

// ===== PROGRESS BAR =====
function renderProgress() {
  const scopedTasks = activeListId === 'all'
    ? tasks
    : tasks.filter(t => t.listId === activeListId);

  const total = scopedTasks.length;
  const done  = scopedTasks.filter(t => t.completed).length;
  const pct   = total === 0 ? 0 : Math.round((done / total) * 100);

  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('progress-text').textContent  = `${done} / ${total} done`;

  const pending = tasks.filter(t => !t.completed).length;
  document.getElementById('pending-count').textContent = pending;
}

// ===== ACTIVE TITLE =====
function renderTitle() {
  const titleEl = document.getElementById('active-list-title');
  if (activeListId === 'all') {
    titleEl.textContent = 'All Tasks';
  } else {
    const list = lists.find(l => l.id === activeListId);
    titleEl.textContent = list ? list.name : 'Tasks';
  }
}

// ===== RENDER ALL =====
function renderAll() {
  renderLists();
  renderTasks();
  renderProgress();
  renderTitle();
}

// ===== ADD TASK =====
function addTask() {
  const input    = document.getElementById('task-input');
  const datetime = document.getElementById('task-datetime').value;
  const priority = document.getElementById('task-priority').value;

  const title = input.value.trim();
  if (!title) { input.focus(); return; }

  const task = {
    id:        uid(),
    title,
    datetime:  datetime || null,
    priority,
    listId:    activeListId === 'all' ? (lists[0]?.id || null) : activeListId,
    completed: false,
    createdAt: Date.now(),
  };

  tasks.unshift(task);
  save();

  input.value = '';
  document.getElementById('task-datetime').value = '';
  document.getElementById('task-priority').value = 'normal';

  renderAll();
}

// ===== TOGGLE COMPLETE =====
function toggleComplete(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  save();
  renderAll();
}

// ===== DELETE TASK =====
function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  save();
  renderAll();
}

// ===== EDIT MODAL =====
function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingTaskId = id;

  document.getElementById('edit-task-input').value = task.title;
  document.getElementById('edit-datetime').value   = task.datetime || '';
  document.getElementById('edit-priority').value   = task.priority;

  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('edit-task-input').focus();
}

function closeEditModal() {
  editingTaskId = null;
  document.getElementById('modal-overlay').classList.add('hidden');
}

function saveEdit() {
  if (!editingTaskId) return;
  const task = tasks.find(t => t.id === editingTaskId);
  if (!task) return;

  const newTitle = document.getElementById('edit-task-input').value.trim();
  if (!newTitle) return;

  task.title    = newTitle;
  task.datetime = document.getElementById('edit-datetime').value || null;
  task.priority = document.getElementById('edit-priority').value;

  save();
  closeEditModal();
  renderAll();
}

// ===== ADD LIST =====
function showNewListForm() {
  document.getElementById('new-list-form').classList.remove('hidden');
  document.getElementById('new-list-input').focus();
}

function hideNewListForm() {
  document.getElementById('new-list-form').classList.add('hidden');
  document.getElementById('new-list-input').value = '';
}

function confirmAddList() {
  const input = document.getElementById('new-list-input');
  const name  = input.value.trim();
  if (!name) return;

  const list = { id: uid(), name };
  lists.push(list);
  activeListId = list.id;
  save();
  hideNewListForm();
  renderAll();
}

// ===== TODAY DATE =====
function setTodayDate() {
  const el = document.getElementById('today-date');
  el.textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', month: 'long', day: 'numeric',
  });
}

// ===== ESCAPE HTML =====
function escHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

// ===== EVENT LISTENERS =====
document.getElementById('add-task-btn').addEventListener('click', addTask);

document.getElementById('task-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTask();
});

document.getElementById('add-list-btn').addEventListener('click', showNewListForm);
document.getElementById('confirm-list-btn').addEventListener('click', confirmAddList);
document.getElementById('cancel-list-btn').addEventListener('click', hideNewListForm);

document.getElementById('new-list-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') confirmAddList();
  if (e.key === 'Escape') hideNewListForm();
});

document.getElementById('filter-select').addEventListener('change', (e) => {
  currentFilter = e.target.value;
  renderTasks();
  renderProgress();
});

document.getElementById('save-edit-btn').addEventListener('click', saveEdit);
document.getElementById('cancel-edit-btn').addEventListener('click', closeEditModal);

document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === document.getElementById('modal-overlay')) closeEditModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeEditModal();
});

// ===== INIT =====
setTodayDate();
renderAll();