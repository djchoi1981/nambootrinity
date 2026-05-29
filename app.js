// Application State
const state = {
  schedules: [],
  transactions: [],
  fileHandle: null,
  fileName: '',
  currentDate: new Date(), // Used for Calendar month
  activeTab: 'dashboard',
  selectedDate: null,      // Used for modals
  editingScheduleId: null, // Track currently edited schedule
  editingTransactionId: null // Track currently edited transaction
};

// Form Category Configuration
const CATEGORIES = {
  '입금': ['회비', '교회지원', '찬조'],
  '지출': ['다과비', '교통비', '입장료', '식대', '기타잡비']
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  initDOMEvents();
  loadLocalBackup();
  renderApp();
  
  // Try to load previous file permission from IndexedDB if possible, 
  // but fallback to LocalStorage is default behavior.
  showToast('프로그램이 시작되었습니다. (로컬 저장소 활성화)');
});

// Load backup data from localStorage
function loadLocalBackup() {
  const savedSchedules = localStorage.getItem('parent_school_schedules');
  const savedTransactions = localStorage.getItem('parent_school_transactions');
  
  if (savedSchedules) state.schedules = JSON.parse(savedSchedules);
  if (savedTransactions) state.transactions = JSON.parse(savedTransactions);
  
  // If local storage is empty, initialize with some sample data so it's not blank at first look
  if (state.schedules.length === 0 && state.transactions.length === 0) {
    loadSampleData();
  }
}

// Save data to localStorage
function saveLocalBackup() {
  localStorage.setItem('parent_school_schedules', JSON.stringify(state.schedules));
  localStorage.setItem('parent_school_transactions', JSON.stringify(state.transactions));
}

// Load sample mock data
function loadSampleData() {
  state.schedules = [
    {
      id: "sample-schedule-1",
      title: "부모학교 개강 모임",
      date: getOffsetDateString(2),
      activityType: "모임",
      description: "2026년도 부모학교 개강 예배 및 오리엔테이션"
    },
    {
      id: "sample-schedule-2",
      title: "가족 봄 소풍 체험학습",
      date: getOffsetDateString(14),
      activityType: "체험학습",
      description: "어린이 대공원 가족 동반 야외 체험활동"
    }
  ];
  state.transactions = [
    {
      id: "sample-tx-1",
      date: getOffsetDateString(2),
      type: "입금",
      category: "교회지원",
      amount: 500000,
      memo: "교회 상반기 부모학교 운영 지원금",
      eventId: "sample-schedule-1"
    },
    {
      id: "sample-tx-2",
      date: getOffsetDateString(2),
      type: "지출",
      category: "다과비",
      amount: 45000,
      memo: "개강 오리엔테이션 음료 및 샌드위치",
      eventId: "sample-schedule-1"
    },
    {
      id: "sample-tx-3",
      date: getOffsetDateString(-5),
      type: "입금",
      category: "회비",
      amount: 30000,
      memo: "김부모 회비 납부",
      eventId: ""
    },
    {
      id: "sample-tx-4",
      date: getOffsetDateString(-2),
      type: "입금",
      category: "찬조",
      amount: 100000,
      memo: "이찬조 집사님 격려금",
      eventId: ""
    },
    {
      id: "sample-tx-5",
      date: getOffsetDateString(14),
      type: "지출",
      category: "입장료",
      amount: 120000,
      memo: "대공원 단체 입장권 예약",
      eventId: "sample-schedule-2"
    },
    {
      id: "sample-tx-6",
      date: getOffsetDateString(14),
      type: "지출",
      category: "식대",
      amount: 220000,
      memo: "참가 가족 점심식사비 예약",
      eventId: "sample-schedule-2"
    }
  ];
  saveLocalBackup();
}

// Utility to get current date offset by N days
function getOffsetDateString(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

// Event Bindings
function initDOMEvents() {
  // Navigation Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tabName = btn.dataset.tab;
      switchTab(tabName);
    });
  });

  // Calendar Navigation
  document.getElementById('btn-prev-month').addEventListener('click', () => {
    state.currentDate.setMonth(state.currentDate.getMonth() - 1);
    renderCalendar();
  });
  document.getElementById('btn-next-month').addEventListener('click', () => {
    state.currentDate.setMonth(state.currentDate.getMonth() + 1);
    renderCalendar();
  });
  document.getElementById('btn-today').addEventListener('click', () => {
    state.currentDate = new Date();
    renderCalendar();
  });

  // Dialog Controls
  document.getElementById('btn-add-schedule').addEventListener('click', () => {
    openScheduleModal();
  });
  document.getElementById('btn-add-transaction').addEventListener('click', () => {
    openTransactionModal();
  });

  // Close Buttons
  document.querySelectorAll('.btn-close-dialog').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.closest('dialog').close();
    });
  });

  // Dynamic Categories based on Type (Income vs Expense)
  const txTypeRadios = document.querySelectorAll('input[name="tx-type"]');
  txTypeRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      updateCategorySelectOptions(radio.value);
    });
  });

  // Form Submissions
  document.getElementById('form-schedule').addEventListener('submit', handleScheduleSubmit);
  document.getElementById('form-transaction').addEventListener('submit', handleTransactionSubmit);

  // File System Access Buttons
  document.getElementById('btn-connect-file-header').addEventListener('click', connectGoogleDriveFile);
  document.getElementById('btn-connect-file-settings').addEventListener('click', connectGoogleDriveFile);
  document.getElementById('btn-create-file').addEventListener('click', createGoogleDriveFile);
  document.getElementById('btn-disconnect-file').addEventListener('click', disconnectFile);
  document.getElementById('btn-manual-download').addEventListener('click', downloadBackupJSON);
  document.getElementById('btn-manual-upload-input').addEventListener('change', uploadBackupJSON);

  // Ledger Filter Events
  document.getElementById('filter-type').addEventListener('change', renderLedger);
  document.getElementById('filter-category').addEventListener('change', renderLedger);
  document.getElementById('filter-search').addEventListener('input', renderLedger);
  
  // Dynamically update filtering options in Ledger View
  document.getElementById('filter-type').addEventListener('change', (e) => {
    const type = e.target.value;
    const catSelect = document.getElementById('filter-category');
    catSelect.innerHTML = '<option value="">전체 분류</option>';
    
    if (type && CATEGORIES[type]) {
      CATEGORIES[type].forEach(cat => {
        catSelect.innerHTML += `<option value="${cat}">${cat}</option>`;
      });
    } else {
      // Show all
      const allCats = [...CATEGORIES['입금'], ...CATEGORIES['지출']];
      allCats.forEach(cat => {
        catSelect.innerHTML += `<option value="${cat}">${cat}</option>`;
      });
    }
    renderLedger();
  });
}

// Tab Swapping
function switchTab(tabName) {
  state.activeTab = tabName;
  
  // Toggle Active Buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  
  // Toggle Active Panes
  document.querySelectorAll('.view-pane').forEach(pane => {
    pane.classList.toggle('active', pane.id === `view-${tabName}`);
  });
  
  renderApp();
}

// Master Render Function
function renderApp() {
  updateSyncStatusUI();
  
  if (state.activeTab === 'dashboard') {
    renderDashboard();
  } else if (state.activeTab === 'calendar') {
    renderCalendar();
  } else if (state.activeTab === 'ledger') {
    renderLedger();
  } else if (state.activeTab === 'settings') {
    renderSettings();
  }
}

// Helper to format currency
function formatKRW(amount) {
  return amount.toLocaleString('ko-KR') + '원';
}

// ==========================================
// FILE SYNC & DRIVE LOGIC (File System Access)
// ==========================================

// Update UI badges based on Sync state
function updateSyncStatusUI() {
  const statusDot = document.getElementById('status-dot');
  const storageText = document.getElementById('storage-text');
  
  if (state.fileHandle) {
    statusDot.className = 'status-dot connected';
    storageText.textContent = `${state.fileName} (연동됨)`;
  } else {
    statusDot.className = 'status-dot local';
    storageText.textContent = '브라우저 로컬 저장소';
  }
}

// Verify File Access Permission
async function verifyPermission(fileHandle, readWrite) {
  const options = {};
  if (readWrite) {
    options.mode = 'readwrite';
  }
  // Check if permission was already granted
  if ((await fileHandle.queryPermission(options)) === 'granted') {
    return true;
  }
  // Request permission
  if ((await fileHandle.requestPermission(options)) === 'granted') {
    return true;
  }
  return false;
}

// Connect to existing JSON file in Google Drive / local folder
async function connectGoogleDriveFile() {
  try {
    const [handle] = await window.showOpenFilePicker({
      types: [{
        description: 'JSON Database File',
        accept: { 'application/json': ['.json'] }
      }],
      excludeAcceptAllOption: true,
      multiple: false
    });
    
    if (await verifyPermission(handle, true)) {
      state.fileHandle = handle;
      state.fileName = handle.name;
      
      // Read file content
      const file = await handle.getFile();
      const content = await file.text();
      
      if (content.trim()) {
        const parsed = JSON.parse(content);
        state.schedules = parsed.schedules || [];
        state.transactions = parsed.transactions || [];
        saveLocalBackup();
        showToast('성공적으로 파일을 연동하고 데이터를 불러왔습니다.');
      } else {
        // Empty file - write current state
        await saveToFile();
        showToast('빈 연동 파일이 생성되었으며, 로컬 데이터를 동구화했습니다.');
      }
      
      renderApp();
    } else {
      showToast('파일 쓰기 권한이 거부되었습니다.', 'error');
    }
  } catch (err) {
    console.error(err);
    if (err.name !== 'AbortError') {
      showToast('파일을 여는 중 에러가 발생했습니다: ' + err.message, 'error');
    }
  }
}

// Create new JSON file in Google Drive / local folder
async function createGoogleDriveFile() {
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: 'parent_school_data.json',
      types: [{
        description: 'JSON Database File',
        accept: { 'application/json': ['.json'] }
      }]
    });
    
    if (await verifyPermission(handle, true)) {
      state.fileHandle = handle;
      state.fileName = handle.name;
      
      await saveToFile();
      showToast('새 연동 파일이 생성되었으며, 데이터를 보존했습니다.');
      renderApp();
    }
  } catch (err) {
    console.error(err);
    if (err.name !== 'AbortError') {
      showToast('파일 생성 중 에러가 발생했습니다: ' + err.message, 'error');
    }
  }
}

// Save Database to File
async function saveToFile() {
  if (!state.fileHandle) {
    saveLocalBackup();
    return;
  }
  
  try {
    const writable = await state.fileHandle.createWritable();
    const data = {
      schedules: state.schedules,
      transactions: state.transactions
    };
    await writable.write(JSON.stringify(data, null, 2));
    await writable.close();
    saveLocalBackup();
  } catch (err) {
    console.error('File auto-save error:', err);
    showToast('구글 드라이브 파일 저장 실패. 로컬에 안전하게 저장되었습니다.', 'error');
  }
}

// Disconnect file
function disconnectFile() {
  state.fileHandle = null;
  state.fileName = '';
  showToast('구글 드라이브 파일 연동을 해제했습니다. (로컬 백업은 유지됨)');
  renderApp();
}

// Download local JSON data backup (Manual export for mobile/fallback)
function downloadBackupJSON() {
  const data = {
    schedules: state.schedules,
    transactions: state.transactions
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `parent_school_backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('백업용 JSON 파일 다운로드가 완료되었습니다.');
}

// Upload backup JSON manually
function uploadBackupJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = async (event) => {
    try {
      const data = JSON.parse(event.target.result);
      if (data.schedules && data.transactions) {
        state.schedules = data.schedules;
        state.transactions = data.transactions;
        await saveToFile();
        showToast('성공적으로 외부 백업 데이터를 불러왔습니다.');
        renderApp();
      } else {
        showToast('올바른 백업 파일 구조가 아닙니다.', 'error');
      }
    } catch (err) {
      showToast('파일 읽기 실패: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
  e.target.value = ''; // Reset file input
}

// Toast message display
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${type === 'success' ? '✓' : '⚠️'}</span> <span>${message}</span>`;
  container.appendChild(toast);
  
  // Trigger animation after DOM insertion
  setTimeout(() => {
    toast.classList.add('show');
  }, 10);
  
  // Remove toast
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3500);
}

// ==========================================
// BUSINESS LOGIC: DASHBOARD
// ==========================================
function renderDashboard() {
  // 1. Calculate Balances
  let totalIncome = 0;
  let totalExpense = 0;
  
  state.transactions.forEach(tx => {
    if (tx.type === '입금') totalIncome += tx.amount;
    else if (tx.type === '지출') totalExpense += tx.amount;
  });
  
  const balance = totalIncome - totalExpense;
  
  document.getElementById('dash-balance').textContent = formatKRW(balance);
  document.getElementById('dash-income').textContent = formatKRW(totalIncome);
  document.getElementById('dash-expense').textContent = formatKRW(totalExpense);
  
  // 2. Nearest Schedule (가장 가까운 일정 안내)
  const todayStr = new Date().toISOString().split('T')[0];
  const upcomingSchedules = state.schedules
    .filter(s => s.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date));
    
  const nearestContainer = document.getElementById('dashboard-nearest-event');
  
  if (upcomingSchedules.length > 0) {
    const nextEvent = upcomingSchedules[0];
    
    // Calculate exact D-day
    const eventDate = new Date(nextEvent.date + 'T00:00:00');
    const today = new Date();
    today.setHours(0,0,0,0);
    eventDate.setHours(0,0,0,0);
    
    const diffTime = eventDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let dDayText = `D-${diffDays}`;
    let todayClass = '';
    if (diffDays === 0) {
      dDayText = 'D-Day (오늘)';
      todayClass = 'd-day-today';
    }
    
    // Sum associated finances for this event
    const linkedTxs = state.transactions.filter(tx => tx.eventId === nextEvent.id);
    let eventIncome = 0;
    let eventExpense = 0;
    linkedTxs.forEach(tx => {
      if (tx.type === '입금') eventIncome += tx.amount;
      else eventExpense += tx.amount;
    });
    
    const badgeClass = nextEvent.activityType === '모임' ? 'meeting' : 'fieldtrip';
    
    nearestContainer.className = `card nearest-event-card ${todayClass}`;
    nearestContainer.innerHTML = `
      <div class="nearest-countdown">${dDayText}</div>
      <div class="nearest-title">${nextEvent.title}</div>
      <span class="badge ${badgeClass}">${nextEvent.activityType}</span>
      <div class="nearest-meta">
        <div class="nearest-meta-item">
          <span>📅</span> <span>${nextEvent.date}</span>
        </div>
        <div class="nearest-meta-item" style="font-size:0.75rem; color:var(--text-muted);">
          <span>📝</span> <span>${nextEvent.description || '상세 내용 없음'}</span>
        </div>
        ${linkedTxs.length > 0 ? `
          <div class="nearest-meta-item" style="margin-top:0.4rem; padding-top:0.4rem; border-top:1px dashed var(--border-color); display:flex; gap:0.5rem;">
            <span class="badge income">입금 +${formatKRW(eventIncome)}</span>
            <span class="badge expense">지출 -${formatKRW(eventExpense)}</span>
          </div>
        ` : `<div style="font-size:0.75rem; color:var(--text-light); margin-top:0.4rem;">연동된 예산 내역이 없습니다.</div>`}
      </div>
    `;
  } else {
    nearestContainer.className = 'card nearest-event-card no-event';
    nearestContainer.innerHTML = `
      <div class="nearest-countdown" style="color:var(--text-light)">종료</div>
      <div class="nearest-title" style="color:var(--text-muted)">예정된 모임이나 활동이 없습니다.</div>
      <div style="font-size:0.8rem; color:var(--text-light); margin-top:0.5rem;">달력 탭에서 새로운 모임 일정을 등록해보세요!</div>
    `;
  }
  
  // 3. Render Recent Transactions
  const recentList = document.getElementById('dashboard-recent-transactions');
  recentList.innerHTML = '';
  
  const sortedTxs = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
    
  if (sortedTxs.length > 0) {
    sortedTxs.forEach(tx => {
      const isIncome = tx.type === '입금';
      const amountClass = isIncome ? 'amount-income' : 'amount-expense';
      const typeSign = isIncome ? '+' : '-';
      
      const li = document.createElement('div');
      li.style.display = 'flex';
      li.style.justify = 'space-between';
      li.style.alignItems = 'center';
      li.style.padding = '0.75rem 0.5rem';
      li.style.borderBottom = '1px solid var(--border-color)';
      li.style.fontSize = '0.85rem';
      li.style.cursor = 'pointer';
      li.addEventListener('click', () => {
        openEditTransactionModal(tx.id);
      });
      
      // Find event name if linked
      let eventTitle = '';
      if (tx.eventId) {
        const ev = state.schedules.find(s => s.id === tx.eventId);
        if (ev) eventTitle = ` (${ev.title})`;
      }
      
      li.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:0.25rem;">
          <div style="font-weight:700; color:var(--text-main);">${tx.memo || tx.category}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">${tx.date} · <span style="font-weight:600; color:var(--primary-dark);">${tx.category}</span>${eventTitle}</div>
        </div>
        <div class="${amountClass}" style="font-size:0.9rem;">
          ${typeSign}${formatKRW(tx.amount)}
        </div>
      `;
      recentList.appendChild(li);
    });
  } else {
    recentList.innerHTML = '<div style="text-align:center; padding:2rem; color:var(--text-light); font-size:0.85rem;">등록된 회비 및 예산 내역이 없습니다.</div>';
  }
}

// ==========================================
// BUSINESS LOGIC: CALENDAR
// ==========================================
function renderCalendar() {
  const year = state.currentDate.getFullYear();
  const month = state.currentDate.getMonth();
  
  // Set Calendar Title
  document.getElementById('calendar-title').textContent = `${year}년 ${month + 1}월`;
  
  const calendarBody = document.getElementById('calendar-grid-body');
  calendarBody.innerHTML = '';
  
  // First day of the month
  const firstDay = new Date(year, month, 1);
  const startingDay = firstDay.getDay(); // 0 is Sunday
  
  // Number of days in current month
  const totalDays = new Date(year, month + 1, 0).getDate();
  
  // Number of days in previous month
  const prevMonthTotalDays = new Date(year, month, 0).getDate();
  
  // Setup Calendar Cells
  let daysArray = [];
  
  // Previous Month's trailing days
  for (let i = startingDay - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthTotalDays - i);
    daysArray.push({
      date: d,
      isCurrentMonth: false,
      dateString: d.toISOString().split('T')[0]
    });
  }
  
  // Current Month's days
  for (let i = 1; i <= totalDays; i++) {
    const d = new Date(year, month, i);
    daysArray.push({
      date: d,
      isCurrentMonth: true,
      dateString: d.toISOString().split('T')[0]
    });
  }
  
  // Next Month's leading days to complete calendar grid rows (typically 42 cells or 35 cells)
  const remainingCells = 42 - daysArray.length;
  // If calendar grid only fits in 35 rows and doesn't spill past 35, we could optimize, 
  // but standard 6-week layout (42 cells) is always safe.
  const targetCellsCount = daysArray.length > 35 ? 42 : 35;
  const nextMonthCells = targetCellsCount - daysArray.length;
  
  for (let i = 1; i <= nextMonthCells; i++) {
    const d = new Date(year, month + 1, i);
    daysArray.push({
      date: d,
      isCurrentMonth: false,
      dateString: d.toISOString().split('T')[0]
    });
  }
  
  // Render cells in DOM
  const todayStr = new Date().toISOString().split('T')[0];
  
  daysArray.forEach(cellData => {
    const cell = document.createElement('div');
    cell.className = 'calendar-cell';
    if (!cellData.isCurrentMonth) cell.classList.add('other-month');
    if (cellData.dateString === todayStr) cell.classList.add('today');
    
    // Add Click listener to register new schedule/transaction
    cell.addEventListener('click', (e) => {
      // If clicked inside a badge or transaction, do not trigger date cell click
      if (e.target.closest('.day-event-badge') || e.target.closest('.day-finance-summary')) {
        return;
      }
      openScheduleModal(cellData.dateString);
    });
    
    // Cell header (Date number)
    const cellHeader = document.createElement('div');
    cellHeader.className = 'day-number-row';
    
    const numSpan = document.createElement('span');
    numSpan.className = 'day-number';
    numSpan.textContent = cellData.date.getDate();
    cellHeader.appendChild(numSpan);
    cell.appendChild(cellHeader);
    
    // Display schedules/events on this day
    const dayEvents = document.createElement('div');
    dayEvents.className = 'day-events';
    
    const daySchedules = state.schedules.filter(s => s.date === cellData.dateString);
    
    daySchedules.forEach(sched => {
      const badge = document.createElement('div');
      badge.className = `day-event-badge ${sched.activityType === '모임' ? 'meeting' : 'fieldtrip'}`;
      badge.textContent = `${sched.activityType === '모임' ? '📁' : '🚌'} ${sched.title}`;
      badge.title = sched.description || sched.title;
      
      badge.addEventListener('click', (e) => {
        e.stopPropagation();
        openEditScheduleModal(sched.id);
      });
      
      dayEvents.appendChild(badge);
    });
    cell.appendChild(dayEvents);
    
    // Calculate finance summary for this specific date
    // Gather all transactions on this day
    const dayTxs = state.transactions.filter(t => t.date === cellData.dateString);
    let dayIncome = 0;
    let dayExpense = 0;
    
    dayTxs.forEach(t => {
      if (t.type === '입금') dayIncome += t.amount;
      else if (t.type === '지출') dayExpense += t.amount;
    });
    
    if (dayIncome > 0 || dayExpense > 0) {
      const financeSummary = document.createElement('div');
      financeSummary.className = 'day-finance-summary';
      
      if (dayIncome > 0) {
        const incSpan = document.createElement('span');
        incSpan.className = 'day-finance-income';
        incSpan.textContent = `+${(dayIncome/1000).toLocaleString('ko-KR')}k`;
        incSpan.title = `입금 합계: ${formatKRW(dayIncome)}`;
        financeSummary.appendChild(incSpan);
      }
      
      if (dayExpense > 0) {
        const expSpan = document.createElement('span');
        expSpan.className = 'day-finance-expense';
        expSpan.textContent = `-${(dayExpense/1000).toLocaleString('ko-KR')}k`;
        expSpan.title = `지출 합계: ${formatKRW(dayExpense)}`;
        financeSummary.appendChild(expSpan);
      }
      
      cell.appendChild(financeSummary);
    }
    
    calendarBody.appendChild(cell);
  });
}

// ==========================================
// BUSINESS LOGIC: LEDGER / FINANCIAL HISTORY
// ==========================================
function renderLedger() {
  const typeFilter = document.getElementById('filter-type').value;
  const categoryFilter = document.getElementById('filter-category').value;
  const searchQuery = document.getElementById('filter-search').value.toLowerCase().trim();
  
  const tbody = document.getElementById('ledger-table-body');
  tbody.innerHTML = '';
  
  // Sort transactions by date descending
  let filteredTxs = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));
  
  // Apply Filter: Type
  if (typeFilter) {
    filteredTxs = filteredTxs.filter(tx => tx.type === typeFilter);
  }
  
  // Apply Filter: Category
  if (categoryFilter) {
    filteredTxs = filteredTxs.filter(tx => tx.category === categoryFilter);
  }
  
  // Apply Filter: Search Memo or Schedule title
  if (searchQuery) {
    filteredTxs = filteredTxs.filter(tx => {
      const memoMatch = tx.memo && tx.memo.toLowerCase().includes(searchQuery);
      const catMatch = tx.category.toLowerCase().includes(searchQuery);
      
      // Try to match event title
      let eventMatch = false;
      if (tx.eventId) {
        const ev = state.schedules.find(s => s.id === tx.eventId);
        if (ev && ev.title.toLowerCase().includes(searchQuery)) {
          eventMatch = true;
        }
      }
      
      return memoMatch || catMatch || eventMatch;
    });
  }
  
  // Calculate aggregate for filtered rows
  let filteredIncome = 0;
  let filteredExpense = 0;
  
  if (filteredTxs.length > 0) {
    filteredTxs.forEach(tx => {
      const isIncome = tx.type === '입금';
      if (isIncome) filteredIncome += tx.amount;
      else filteredExpense += tx.amount;
      
      const tr = document.createElement('tr');
      tr.className = isIncome ? 'tx-row-income' : 'tx-row-expense';
      
      // Find linked schedule info
      let scheduleBadge = '-';
      if (tx.eventId) {
        const ev = state.schedules.find(s => s.id === tx.eventId);
        if (ev) {
          const badgeClass = ev.activityType === '모임' ? 'meeting' : 'fieldtrip';
          scheduleBadge = `<span class="badge ${badgeClass}" title="${ev.description || ''}">${ev.title}</span>`;
        }
      }
      
      tr.innerHTML = `
        <td style="white-space:nowrap; font-weight: 500;">${tx.date}</td>
        <td>${scheduleBadge}</td>
        <td><span class="badge ${isIncome ? 'income' : 'expense'}">${tx.type}</span></td>
        <td style="font-weight: 600; color: var(--primary-dark);">${tx.category}</td>
        <td class="${isIncome ? 'amount-income' : 'amount-expense'}">${isIncome ? '+' : '-'}${formatKRW(tx.amount)}</td>
        <td style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${tx.memo || ''}</td>
        <td>
          <div class="action-buttons" onclick="event.stopPropagation()">
            <button class="btn-small" onclick="openEditTransactionModal('${tx.id}')">수정</button>
            <button class="btn-small danger" onclick="deleteTransaction('${tx.id}')">삭제</button>
          </div>
        </td>
      `;
      
      // Row click opens edit modal
      tr.addEventListener('click', () => {
        openEditTransactionModal(tx.id);
      });
      
      tbody.appendChild(tr);
    });
  } else {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:3rem; color:var(--text-light);">조건에 일치하는 입출금 기록이 없습니다.</td></tr>`;
  }
  
  // Update totals inside Ledger panel
  document.getElementById('ledger-total-income').textContent = formatKRW(filteredIncome);
  document.getElementById('ledger-total-expense').textContent = formatKRW(filteredExpense);
  document.getElementById('ledger-total-balance').textContent = formatKRW(filteredIncome - filteredExpense);
}

// ==========================================
// BUSINESS LOGIC: SETTINGS / EXPORTS
// ==========================================
function renderSettings() {
  const localBackupSize = JSON.stringify(state.schedules).length + JSON.stringify(state.transactions).length;
  document.getElementById('settings-local-bytes').textContent = `${(localBackupSize / 1024).toFixed(2)} KB`;
  document.getElementById('settings-schedule-count').textContent = `${state.schedules.length}개`;
  document.getElementById('settings-transaction-count').textContent = `${state.transactions.length}개`;
}

// ==========================================
// MODAL DIALOGS AND FORMS HANDLING
// ==========================================

// --- Schedule Dialog ---
function openScheduleModal(prefilledDate = null) {
  state.editingScheduleId = null;
  const dialog = document.getElementById('dialog-schedule');
  const form = document.getElementById('form-schedule');
  form.reset();
  
  document.getElementById('schedule-dialog-title').textContent = '새 일정 등록';
  document.getElementById('btn-delete-schedule').style.display = 'none';
  
  // Set date
  const dateInput = document.getElementById('schedule-date');
  dateInput.value = prefilledDate || new Date().toISOString().split('T')[0];
  
  // Render linked transactions (empty for new)
  document.getElementById('schedule-linked-tx-section').style.display = 'none';
  
  dialog.showModal();
}

async function openEditScheduleModal(scheduleId) {
  state.editingScheduleId = scheduleId;
  const sched = state.schedules.find(s => s.id === scheduleId);
  if (!sched) return;
  
  const dialog = document.getElementById('dialog-schedule');
  document.getElementById('schedule-dialog-title').textContent = '일정 수정';
  document.getElementById('btn-delete-schedule').style.display = 'inline-block';
  
  document.getElementById('schedule-title').value = sched.title;
  document.getElementById('schedule-date').value = sched.date;
  
  // Set activity type radio
  const typeRadio = document.querySelector(`input[name="sched-type"][value="${sched.activityType}"]`);
  if (typeRadio) typeRadio.checked = true;
  
  document.getElementById('schedule-desc').value = sched.description || '';
  
  // Load and show linked transactions
  const linkedTxs = state.transactions.filter(t => t.eventId === scheduleId);
  const txContainer = document.getElementById('schedule-linked-tx-list');
  txContainer.innerHTML = '';
  
  if (linkedTxs.length > 0) {
    document.getElementById('schedule-linked-tx-section').style.display = 'block';
    linkedTxs.forEach(tx => {
      const isIncome = tx.type === '입금';
      const item = document.createElement('div');
      item.className = 'tx-list-item';
      item.innerHTML = `
        <span class="badge ${isIncome ? 'income' : 'expense'}">${tx.type}</span>
        <span style="font-weight:600; color:var(--text-medium); flex-grow:1;">[${tx.category}] ${tx.memo || ''}</span>
        <span class="${isIncome ? 'amount-income' : 'amount-expense'}">${isIncome ? '+' : '-'}${formatKRW(tx.amount)}</span>
        <button class="btn-small" type="button" style="margin-left:0.5rem;" onclick="openLinkedTxEdit('${tx.id}')">수정</button>
      `;
      txContainer.appendChild(item);
    });
  } else {
    document.getElementById('schedule-linked-tx-section').style.display = 'none';
  }
  
  dialog.showModal();
}

// Redirect from schedule dialog to edit transaction
function openLinkedTxEdit(txId) {
  document.getElementById('dialog-schedule').close();
  openEditTransactionModal(txId);
}

// Submit Schedule Form
async function handleScheduleSubmit(e) {
  e.preventDefault();
  
  const title = document.getElementById('schedule-title').value.trim();
  const date = document.getElementById('schedule-date').value;
  const activityType = document.querySelector('input[name="sched-type"]:checked').value;
  const description = document.getElementById('schedule-desc').value.trim();
  
  if (!title) {
    showToast('일정 제목을 입력해주세요.', 'error');
    return;
  }
  
  if (state.editingScheduleId) {
    // Modify existing schedule
    const index = state.schedules.findIndex(s => s.id === state.editingScheduleId);
    if (index !== -1) {
      state.schedules[index] = {
        ...state.schedules[index],
        title,
        date,
        activityType,
        description
      };
      
      // Update dates of all linked transactions as well!
      state.transactions.forEach((tx, idx) => {
        if (tx.eventId === state.editingScheduleId) {
          state.transactions[idx].date = date;
        }
      });
      
      showToast('일정이 수정되었습니다.');
    }
  } else {
    // Add new schedule
    const newSched = {
      id: 'schedule_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      title,
      date,
      activityType,
      description
    };
    state.schedules.push(newSched);
    showToast('새 모임 일정이 등록되었습니다.');
  }
  
  await saveToFile();
  document.getElementById('dialog-schedule').close();
  renderApp();
}

// Delete Schedule
async function deleteSchedule() {
  if (!state.editingScheduleId) return;
  
  if (confirm('이 일정을 정말로 삭제하시겠습니까?\n주의: 연결된 입출금 내역의 일정 정보도 해제됩니다.')) {
    // Unlink any transactions associated with this schedule
    state.transactions.forEach((tx, idx) => {
      if (tx.eventId === state.editingScheduleId) {
        state.transactions[idx].eventId = "";
      }
    });
    
    // Remove schedule
    state.schedules = state.schedules.filter(s => s.id !== state.editingScheduleId);
    
    await saveToFile();
    document.getElementById('dialog-schedule').close();
    showToast('일정이 삭제되었습니다.');
    renderApp();
  }
}
window.deleteSchedule = deleteSchedule; // Expose to HTML

// --- Transaction Dialog ---
function openTransactionModal(prefilledDate = null, linkedEventId = "") {
  state.editingTransactionId = null;
  const dialog = document.getElementById('dialog-transaction');
  const form = document.getElementById('form-transaction');
  form.reset();
  
  document.getElementById('tx-dialog-title').textContent = '입출금 등록';
  document.getElementById('btn-delete-transaction').style.display = 'none';
  
  // Set date
  document.getElementById('tx-date').value = prefilledDate || new Date().toISOString().split('T')[0];
  
  // Set default type: 입금
  document.getElementById('tx-type-income').checked = true;
  updateCategorySelectOptions('입금');
  
  // Populates linked event dropdown
  populateEventDropdown(linkedEventId);
  
  dialog.showModal();
}

function openEditTransactionModal(txId) {
  state.editingTransactionId = txId;
  const tx = state.transactions.find(t => t.id === txId);
  if (!tx) return;
  
  const dialog = document.getElementById('dialog-transaction');
  document.getElementById('tx-dialog-title').textContent = '입출금 수정';
  document.getElementById('btn-delete-transaction').style.display = 'inline-block';
  
  document.getElementById('tx-date').value = tx.date;
  document.getElementById('tx-amount').value = tx.amount;
  document.getElementById('tx-memo').value = tx.memo || '';
  
  // Set type radio
  const typeRadio = document.querySelector(`input[name="tx-type"][value="${tx.type}"]`);
  if (typeRadio) typeRadio.checked = true;
  
  // Populate category select options & preselect
  updateCategorySelectOptions(tx.type);
  document.getElementById('tx-category').value = tx.category;
  
  // Populate event dropdown & select
  populateEventDropdown(tx.eventId);
  
  dialog.showModal();
}
window.openEditTransactionModal = openEditTransactionModal; // Expose globally for recent transactions click

// Populate schedule dropdown
function populateEventDropdown(selectedEventId = "") {
  const select = document.getElementById('tx-event');
  select.innerHTML = '<option value="">(연결할 일정 없음)</option>';
  
  // Sort schedules by date descending
  const sortedScheds = [...state.schedules].sort((a, b) => b.date.localeCompare(a.date));
  
  sortedScheds.forEach(sched => {
    const option = document.createElement('option');
    option.value = sched.id;
    option.textContent = `[${sched.date}] ${sched.title}`;
    if (sched.id === selectedEventId) {
      option.selected = true;
    }
    select.appendChild(option);
  });
}

// Update category select dropdown based on 입금 / 지출 radio select
function updateCategorySelectOptions(type) {
  const select = document.getElementById('tx-category');
  select.innerHTML = '';
  
  const categories = CATEGORIES[type] || [];
  categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });
}

// Submit Transaction Form
async function handleTransactionSubmit(e) {
  e.preventDefault();
  
  let date = document.getElementById('tx-date').value;
  const amountStr = document.getElementById('tx-amount').value.trim();
  const type = document.querySelector('input[name="tx-type"]:checked').value;
  const category = document.getElementById('tx-category').value;
  const eventId = document.getElementById('tx-event').value;
  const memo = document.getElementById('tx-memo').value.trim();
  
  if (!amountStr || isNaN(amountStr) || parseFloat(amountStr) <= 0) {
    showToast('올바른 금액을 입력해 주세요.', 'error');
    return;
  }
  
  const amount = parseInt(amountStr, 10);
  
  // If linked to an event, automatically override the transaction date to match the event's date!
  if (eventId) {
    const linkedEvent = state.schedules.find(s => s.id === eventId);
    if (linkedEvent) {
      date = linkedEvent.date;
    }
  }
  
  if (state.editingTransactionId) {
    // Edit existing transaction
    const index = state.transactions.findIndex(t => t.id === state.editingTransactionId);
    if (index !== -1) {
      state.transactions[index] = {
        ...state.transactions[index],
        date,
        amount,
        type,
        category,
        eventId,
        memo
      };
      showToast('입출금 기록이 수정되었습니다.');
    }
  } else {
    // Add new transaction
    const newTx = {
      id: 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      date,
      amount,
      type,
      category,
      eventId,
      memo
    };
    state.transactions.push(newTx);
    showToast('새 입출금 내역이 등록되었습니다.');
  }
  
  await saveToFile();
  document.getElementById('dialog-transaction').close();
  renderApp();
}

// Delete Transaction
async function deleteTransaction(txId = null) {
  const targetId = txId || state.editingTransactionId;
  if (!targetId) return;
  
  if (confirm('이 입출금 기록을 삭제하시겠습니까?')) {
    state.transactions = state.transactions.filter(t => t.id !== targetId);
    await saveToFile();
    
    // Close modal if deleting from inside edit form
    if (state.editingTransactionId === targetId) {
      document.getElementById('dialog-transaction').close();
    }
    
    showToast('기록이 삭제되었습니다.');
    renderApp();
  }
}
window.deleteTransaction = deleteTransaction; // Expose to HTML
