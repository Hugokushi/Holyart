// Persistência via Firebase Realtime Database
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-analytics.js";
import { getDatabase, ref, set, onValue } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-database.js";

// Sua configuração do Firebase (restaurada)
const firebaseConfig = {
  apiKey: "AIzaSyCE7G9TiBwTch3T4gNZ-G6Wdf-CNL1bAYg",
  authDomain: "holyart-c3d61.firebaseapp.com",
  databaseURL: "https://holyart-c3d61-default-rtdb.firebaseio.com",
  projectId: "holyart-c3d61",
  storageBucket: "holyart-c3d61.firebasestorage.app",
  messagingSenderId: "22242293304",
  appId: "1:22242293304:web:4bca9c8cc0dd9d777858cd",
  measurementId: "G-8ZSRD40HBM"
};

const app = initializeApp(firebaseConfig);
try {
  getAnalytics(app);
} catch (e) {
  console.warn('Analytics init falhou (provavelmente rodando em http):', e.message);
}

const db = getDatabase(app);
const projectsRef = ref(db, 'projects');

document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.tab-button');
  const pages = document.querySelectorAll('.page');
  const openModalBtn = document.getElementById('openModalBtn');
  const modalOverlay = document.getElementById('modalOverlay');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const cancelModalBtn = document.getElementById('cancelModalBtn');
  const addProjectForm = document.getElementById('addProjectForm');
  const projectName = document.getElementById('projectName');
  const projectDate = document.getElementById('projectDate');
  const projectPrice = document.getElementById('projectPrice');
  const drinkImage = document.getElementById('drinkImage');
  const imagePreview = document.getElementById('imagePreview');
  const projectGrid = document.getElementById('projectGrid');
  const editModeBtn = document.getElementById('editModeBtn');
  const editModalOverlay = document.getElementById('editModalOverlay');
  const closeEditModalBtn = document.getElementById('closeEditModalBtn');
  const deleteSelectedBtn = document.getElementById('deleteSelectedBtn');
  const editList = document.getElementById('editList');
  const miniModalOverlay = document.getElementById('miniModalOverlay');
  const closeMiniModalBtn = document.getElementById('closeMiniModalBtn');
  const miniModalDecreaseBtn = document.getElementById('miniModalDecreaseBtn');
  const miniModalTitle = document.getElementById('miniModalTitle');
  const miniModalInfo = document.getElementById('miniModalInfo');
  const miniModalCount = document.getElementById('miniModalCount');
  const progressList = document.getElementById('progressList');
  const totalProjects = document.getElementById('totalProjects');
  const completedProjects = document.getElementById('completedProjects');
  const inProgressProjects = document.getElementById('inProgressProjects');
  const generatePdfBtn = document.getElementById('generatePdfBtn');
  const generateEstoquePdfBtn = document.getElementById('generateEstoquePdfBtn');
  
  const togglePdfSelectBtn = document.getElementById('togglePdfSelectBtn');
  const deleteSelectedPdfsBtn = document.getElementById('deleteSelectedPdfsBtn');

  let isLoggedIn = false;
  const loginBtn = document.getElementById('loginBtn');
  const loginModalOverlay = document.getElementById('loginModalOverlay');
  const closeLoginModalBtn = document.getElementById('closeLoginModalBtn');
  const cancelLoginBtn = document.getElementById('cancelLoginBtn');
  const loginForm = document.getElementById('loginForm');
  const loginUsername = document.getElementById('loginUsername');
  const loginPassword = document.getElementById('loginPassword');

  function saveProjects() {
    const data = {};
    projects.forEach((project) => {
      data[project.id] = project;
    });
    return set(projectsRef, data).catch((error) => {
      console.error('Erro ao salvar no Firebase:', error);
    });
  }

  function watchProjects() {
    onValue(projectsRef, (snapshot) => {
      const data = snapshot.val();
      projects = data ? Object.values(data) : [];
      renderHomeProjects();
      renderEstoqueGrid();
      updateStats();
      renderProgressList();
      renderEditList();
    }, (error) => {
      console.error('Erro ao carregar dados do Firebase:', error);
    });
  }

  let projects = [];
  let currentMiniProjectId = null;
  let currentMiniAction = null;
  let currentAddStockProjectId = null;
  const DAILY_MOVEMENTS_KEY = 'holyartDailyMovements';
  const PDF_HISTORY_KEY = 'holyartPdfHistory';
  let dailyMovements = { date: getTodayKey(), items: {} };
  let pdfHistory = [];
  let pdfSelectMode = false;

  function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function formatBrazilianDate(dateString) {
    const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
    if (Number.isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('pt-BR');
  }

  function loadDailyMovements() {
    const stored = localStorage.getItem(DAILY_MOVEMENTS_KEY);
    if (!stored) {
      resetDailyMovements();
      return;
    }

    try {
      const parsed = JSON.parse(stored);
      if (parsed.date !== getTodayKey()) {
        resetDailyMovements();
      } else {
        dailyMovements = parsed;
      }
    } catch (error) {
      console.error('Erro ao carregar movimentos diários:', error);
      resetDailyMovements();
    }
  }

  function saveDailyMovements() {
    localStorage.setItem(DAILY_MOVEMENTS_KEY, JSON.stringify(dailyMovements));
  }

  function resetDailyMovements() {
    dailyMovements = {
      date: getTodayKey(),
      items: {},
    };
    saveDailyMovements();
  }

  function ensureTodayMovements() {
    const today = getTodayKey();
    if (dailyMovements.date !== today) {
      resetDailyMovements();
      return true;
    }
    return false;
  }

  function loadPdfHistory() {
    const stored = localStorage.getItem(PDF_HISTORY_KEY);
    if (!stored) {
      pdfHistory = [];
      return;
    }

    try {
      pdfHistory = JSON.parse(stored) || [];
    } catch (error) {
      console.error('Erro ao carregar histórico de PDFs:', error);
      pdfHistory = [];
    }
  }

  function savePdfHistory() {
    localStorage.setItem(PDF_HISTORY_KEY, JSON.stringify(pdfHistory));
  }

  function addPdfHistoryRecord(record) {
    const clonedRecord = {
      ...record,
      movements: record.movements.map((item) => ({ ...item })),
    };
    pdfHistory.unshift(clonedRecord);
    savePdfHistory();
    renderPdfHistoryList();
  }

  function updateDailyMovement(project, soldDelta = 0, lostDelta = 0) {
    ensureTodayMovements();
    const id = project.id.toString();
    const item = dailyMovements.items[id] || {
      id,
      name: project.name,
      price: project.price,
      imageSrc: project.imageSrc,
      sold: 0,
      lost: 0,
    };

    item.sold = Math.max(0, item.sold + soldDelta);
    item.lost = Math.max(0, item.lost + lostDelta);

    if (item.sold === 0 && item.lost === 0) {
      delete dailyMovements.items[id];
    } else {
      dailyMovements.items[id] = item;
    }

    saveDailyMovements();
  }

  function renderPdfHistoryList() {
    const pdfHistoryList = document.getElementById('pdfHistoryList');
    if (!pdfHistoryList) return;

    pdfHistoryList.innerHTML = '';

    if (!pdfHistory.length) {
      pdfHistoryList.innerHTML = '<p class="empty-state">Nenhum PDF gerado ainda.</p>';
      return;
    }

    pdfHistory.forEach((record) => {
      const item = document.createElement('div');
      item.className = 'progress-item';
      const checkboxHtml = pdfSelectMode ? `<input type="checkbox" class="pdf-select-checkbox" data-id="${record.id}" />` : '';
      const openBtnHtml = pdfSelectMode ? '' : `<button class="btn btn-primary btn-small open-pdf-btn" data-id="${record.id}" type="button">Abrir PDF</button>`;

      item.innerHTML = `
        <div>${checkboxHtml}</div>
        <div class="progress-info">
          <strong>${formatBrazilianDate(record.date)} ${new Date(record.createdAt).toLocaleTimeString('pt-BR')}</strong>
          <span>${record.movements.length} produtos</span>
        </div>
        <div>
          ${openBtnHtml}
        </div>
      `;

      const openButton = item.querySelector('.open-pdf-btn');
      if (openButton) openButton.addEventListener('click', () => openPdfHistory(record.id));
      pdfHistoryList.appendChild(item);
    });
  }

  function openPdfHistory(recordId) {
    const record = pdfHistory.find((item) => item.id === recordId);
    if (!record) return;
    const pdfBlob = createPdfBlob(record.movements, record.date);
    const pdfUrl = URL.createObjectURL(pdfBlob);
    window.open(pdfUrl, '_blank');
  }

  function showPage(pageId) {
    pages.forEach((page) => {
      page.classList.toggle('active', page.id === `${pageId}-page`);
    });
    tabs.forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.page === pageId);
    });
    
    if (pageId === 'andamento') {
      updateStats();
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => showPage(tab.dataset.page));
  });

  function openModal() {
    modalOverlay.classList.remove('hidden');
    projectName.value = '';
    projectDate.value = '';
    projectPrice.value = '';
    drinkImage.value = '';
    imagePreview.innerHTML = '<span>Nenhuma imagem selecionada</span>';
    projectName.focus();
  }

  function closeModal() {
    modalOverlay.classList.add('hidden');
  }

  function updateImagePreview() {
    const file = drinkImage.files[0];
    if (!file) {
      imagePreview.innerHTML = '<span>Nenhuma imagem selecionada</span>';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      imagePreview.innerHTML = `<img src="${event.target.result}" alt="Prévia do produto" />`;
    };
    reader.readAsDataURL(file);
  }

  function openEditModal() {
    editModalOverlay.classList.remove('hidden');
    renderEditList();
  }

  function closeEditModal() {
    editModalOverlay.classList.add('hidden');
  }

  function openMiniModal(projectId, actionType) {
    currentMiniProjectId = projectId;
    currentMiniAction = actionType;
    miniModalOverlay.classList.remove('hidden');
    updateMiniModal();
  }

  function closeMiniModal() {
    currentMiniProjectId = null;
    currentMiniAction = null;
    miniModalOverlay.classList.add('hidden');
  }

  function openAddStockModal(projectId) {
    currentAddStockProjectId = projectId;
    addStockInput.value = '1';
    addStockModalOverlay.classList.remove('hidden');
    addStockInput.focus();
  }

  function closeAddStockModal() {
    currentAddStockProjectId = null;
    addStockModalOverlay.classList.add('hidden');
  }

  function updateMiniModal() {
    const project = projects.find((item) => item.id.toString() === currentMiniProjectId);
    if (!project) return;

    const count = currentMiniAction === 'adjust-retiradas'
      ? parseInt(project.retiradas || 0, 10)
      : parseInt(project.perdidas || 0, 10);

    miniModalTitle.textContent = currentMiniAction === 'adjust-retiradas'
      ? 'Ajustar produtos vendidos'
      : 'Ajustar produtos perdidos';

    miniModalInfo.textContent = currentMiniAction === 'adjust-retiradas'
      ? `Reduza a quantidade de itens vendidos para ${project.name}.`
      : `Reduza a quantidade de produtos perdidos para ${project.name}.`;

    miniModalCount.textContent = count;
    miniModalDecreaseBtn.disabled = count <= 0;
  }

  function confirmAndDelete(ids) {
    if (!ids.length) return;
    const names = projects
      .filter((project) => ids.includes(project.id.toString()))
      .map((project) => project.name)
      .join(', ');

    if (!confirm(`Excluir ${ids.length} produto(s)?\n${names}`)) {
      return;
    }

    projects = projects.filter((project) => !ids.includes(project.id.toString()));
    saveProjects();
    renderHomeProjects();
    renderEstoqueGrid();
    updateStats();
    renderProgressList();
    renderEditList();
  }

  function createProjectCard(project) {
    const quantity = parseInt(project.date, 10) || 0;
    const retiradas = parseInt(project.retiradas, 10) || 0;
    const perdidas = parseInt(project.perdidas, 10) || 0;
    const remaining = Math.max(quantity - (retiradas + perdidas), 0);
    const isSoldOut = retiradas + perdidas >= quantity && quantity > 0;

    const card = document.createElement('article');
    card.className = `project-card${isSoldOut ? ' sold-out' : ''}`;

    const disabledAddAttr = (isSoldOut || !isLoggedIn) ? 'disabled' : '';
    const disabledSubtractAttr = !isLoggedIn ? 'disabled' : '';

    card.innerHTML = `
      <img src="${project.imageSrc}" alt="Imagem de ${project.name}" style="width: 100%; border-radius: 18px; object-fit: cover; min-height: 180px;" />
      ${isSoldOut ? '<span class="sold-out-badge">Esgotado</span>' : ''}
      <div class="project-header">
        <h3>${project.name}</h3>
        <div class="project-meta">
          <span class="project-date">📊</span>
          <span class="project-quantity">Qtd ${remaining}</span>
        </div>
      </div>
      <div class="project-actions-row">
        <div class="project-action-group">
          <div class="action-label">Vendidos</div>
          <div class="action-buttons-row">
            <button class="btn btn-primary btn-small btn-plus add-retirada" data-id="${project.id}" type="button" ${disabledAddAttr}>+</button>
            <span class="action-count">${retiradas}</span>
            <button class="btn btn-danger btn-small btn-minus subtract-retirada" data-id="${project.id}" type="button" ${disabledSubtractAttr}>-</button>
          </div>
        </div>
        <div class="project-action-group">
          <div class="action-label">Perdidos</div>
          <div class="action-buttons-row">
            <button class="btn btn-warning btn-small btn-plus add-perdida" data-id="${project.id}" type="button" ${disabledAddAttr}>+</button>
            <span class="action-count">${perdidas}</span>
            <button class="btn btn-danger btn-small btn-minus subtract-perdida" data-id="${project.id}" type="button" ${disabledSubtractAttr}>-</button>
          </div>
        </div>
      </div>
    `;

    const retiradaBtn = card.querySelector('.add-retirada');
    const perdaBtn = card.querySelector('.add-perdida');
    const subtractRetiradaBtn = card.querySelector('.subtract-retirada');
    const subtractPerdaBtn = card.querySelector('.subtract-perdida');

    retiradaBtn.addEventListener('click', () => {
      if (!isLoggedIn) return;
      project.retiradas = (parseInt(project.retiradas, 10) || 0) + 1;
      updateDailyMovement(project, 1, 0);
      saveProjects();
      renderHomeProjects();
      renderEstoqueGrid();
      updateStats();
      renderProgressList();
    });

    subtractRetiradaBtn.addEventListener('click', () => {
      if (!isLoggedIn) return;
      const current = parseInt(project.retiradas, 10) || 0;
      if (current > 0) {
        project.retiradas = current - 1;
        updateDailyMovement(project, -1, 0);
      }
      saveProjects();
      renderHomeProjects();
      renderEstoqueGrid();
      updateStats();
      renderProgressList();
    });

    perdaBtn.addEventListener('click', () => {
      if (!isLoggedIn) return;
      project.perdidas = (parseInt(project.perdidas, 10) || 0) + 1;
      updateDailyMovement(project, 0, 1);
      saveProjects();
      renderHomeProjects();
      renderEstoqueGrid();
      updateStats();
      renderProgressList();
    });

    subtractPerdaBtn.addEventListener('click', () => {
      if (!isLoggedIn) return;
      const current = parseInt(project.perdidas, 10) || 0;
      if (current > 0) {
        project.perdidas = current - 1;
        updateDailyMovement(project, 0, -1);
      }
      saveProjects();
      renderHomeProjects();
      renderEstoqueGrid();
      updateStats();
      renderProgressList();
    });

    return card;
  }

  function renderProjects() {
    // legacy - not used
  }

  function renderHomeProjects() {
    projectGrid.innerHTML = '';
    const homeProjects = projects.filter((p) => p.origin === 'estoque');
    if (homeProjects.length === 0) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'empty-state-card';
      emptyCard.innerHTML = '<p>Nenhum produto criado ainda. Comece adicionando um novo produto no Estoque!</p>';
      projectGrid.appendChild(emptyCard);
      return;
    }

    homeProjects.forEach((project) => projectGrid.appendChild(createProjectCard(project)));
  }

  function renderEstoqueGrid() {
    const estoqueList = document.getElementById('estoqueList');
    if (!estoqueList) return;
    estoqueList.innerHTML = '';
    const estoqueProjects = projects.filter((p) => p.origin === 'estoque');
    if (estoqueProjects.length === 0) {
      estoqueList.innerHTML = '<p class="empty-state">Nenhum produto no estoque. Adicione um novo produto.</p>';
      return;
    }

    estoqueProjects.forEach((project) => {
      const quantity = parseInt(project.date, 10) || 0;
      const retiradas = parseInt(project.retiradas, 10) || 0;
      const perdidas = parseInt(project.perdidas, 10) || 0;
      const remaining = Math.max(quantity - (retiradas + perdidas), 0);
      const item = document.createElement('div');
      item.className = 'progress-item';
      item.innerHTML = `
        <img src="${project.imageSrc}" alt="${project.name}" />
        <div class="progress-info">
          <strong>${project.name}</strong>
          <span>Quantidade: ${remaining}</span>
        </div>
        <div>
          <button class="btn btn-primary btn-small btn-add-stock" data-id="${project.id}" type="button">Adicionar</button>
        </div>
      `;

      const addStockBtn = item.querySelector('.btn-add-stock');
      addStockBtn.addEventListener('click', () => {
        openAddStockModal(project.id);
      });

      estoqueList.appendChild(item);
    });
  }

  function createEstoquePdfBlob(projectsList) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    let y = 20;
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(16);
    doc.text('Lista de Estoque', pageWidth / 2, y, { align: 'center' });
    y += 12;

    doc.setFontSize(11);
    const lineHeight = 12;

    projectsList.forEach((project, idx) => {
      const name = project.name || '';
      const quantity = parseInt(project.date, 10) || 0;

      if (y > doc.internal.pageSize.getHeight() - 40) {
        doc.addPage();
        y = 20;
      }

      // try to add image if present
      try {
        if (project.imageSrc) {
          const imgFormat = project.imageSrc.startsWith('data:image/png') ? 'PNG' : 'JPEG';
          doc.addImage(project.imageSrc, imgFormat, 20, y - 6, 24, 24);
        }
      } catch (e) {
        // ignore image errors and continue
      }

      doc.text(`${idx + 1}. ${name}`, 50, y + 6);
      doc.text(`Quantidade: ${quantity}`, pageWidth - 60, y + 6, { align: 'right' });
      y += lineHeight;
    });

    return doc.output('blob');
  }

  function generateEstoquePdf() {
    const estoqueProjects = projects.filter((p) => p.origin === 'estoque');
    if (!estoqueProjects.length) {
      alert('Nenhum produto no estoque para gerar o PDF.');
      return;
    }

    const projectsCopy = estoqueProjects.map((p) => ({ ...p }));
    const blob = createEstoquePdfBlob(projectsCopy);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  }

  function renderProgressList() {
    ensureTodayMovements();
    progressList.innerHTML = '';
    const movedProducts = Object.values(dailyMovements.items).filter((item) => item.sold > 0 || item.lost > 0);

    if (movedProducts.length === 0) {
      progressList.innerHTML = '<p class="empty-state">Nenhum produto vendido ou perdido ainda.</p>';
      return;
    }

    movedProducts.forEach((itemData) => {
      const soldTotal = (itemData.sold * parseFloat(itemData.price || 0)).toFixed(2);
      const lostTotal = (itemData.lost * parseFloat(itemData.price || 0)).toFixed(2);
      const item = document.createElement('div');
      item.className = 'progress-item';
      item.innerHTML = `
        <img src="${itemData.imageSrc}" alt="${itemData.name}" />
        <div class="progress-info">
          <strong>${itemData.name}</strong>
          <span>Valor: R$ ${parseFloat(itemData.price || 0).toFixed(2)}</span>
          <span>Vendidos: ${itemData.sold} • Total vendido: <span class="highlight-green">R$ ${soldTotal}</span></span>
          <span>Perdidos: ${itemData.lost} • Total perdido: <span class="highlight-red">R$ ${lostTotal}</span></span>
        </div>
      `;
      progressList.appendChild(item);
    });
  }

  function renderEditList() {
    editList.innerHTML = '';

    if (projects.length === 0) {
      editList.innerHTML = '<p class="empty-state">Nenhum produto cadastrado ainda.</p>';
      return;
    }

    projects.forEach((project) => {
      const item = document.createElement('div');
      item.className = 'edit-item';
      item.innerHTML = `
        <label>
          <input type="checkbox" data-id="${project.id}" />
        </label>
        <div class="edit-item-info">
          <strong>${project.name}</strong>
          ${(() => {
            const quantity = parseInt(project.date, 10) || 0;
            const retiradas = parseInt(project.retiradas, 10) || 0;
            const perdidas = parseInt(project.perdidas, 10) || 0;
            const remaining = Math.max(quantity - (retiradas + perdidas), 0);
            return `<span>${remaining} latas</span>`;
          })()}
        </div>
      `;
      editList.appendChild(item);
    });
  }

  function createPdfBlob(movements, reportDate) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    let yPosition = 20;
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(18);
    doc.text('Relatório de Produtos', pageWidth / 2, yPosition, { align: 'center' });
    yPosition += 15;

    doc.setFontSize(10);
    doc.text(`Data: ${formatBrazilianDate(reportDate)}`, 20, yPosition);
    yPosition += 15;

    doc.setFontSize(12);
    doc.text('Lista de Produtos com movimentação:', 20, yPosition);
    yPosition += 10;

    doc.setFontSize(10);
    const lineHeight = 8;
    const leftMargin = 20;
    const rightMargin = pageWidth - 20;

    movements.forEach((item, index) => {
      const soldTotal = (item.sold * parseFloat(item.price || 0)).toFixed(2);
      const lostTotal = (item.lost * parseFloat(item.price || 0)).toFixed(2);

      if (yPosition > doc.internal.pageSize.getHeight() - 20) {
        doc.addPage();
        yPosition = 20;
      }

      doc.setFont(undefined, 'bold');
      doc.text(`${index + 1}. ${item.name}`, leftMargin, yPosition);
      doc.setFont(undefined, 'normal');
      doc.text(`Valor: R$ ${parseFloat(item.price || 0).toFixed(2)} | Vendidos: ${item.sold} | Total vendido: R$ ${soldTotal}`, leftMargin, yPosition + lineHeight);
      doc.text(`Perdidos: ${item.lost} | Total perdido: R$ ${lostTotal}`, leftMargin, yPosition + lineHeight * 2);
      yPosition += lineHeight * 3;
    });

    yPosition += 5;
    if (yPosition > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.text('Resumo Geral:', leftMargin, yPosition);
    yPosition += lineHeight + 2;

    const totalSoldItems = movements.reduce((sum, item) => sum + (parseInt(item.sold || 0, 10)), 0);
    const totalSoldValue = movements.reduce((sum, item) => sum + ((parseInt(item.sold || 0, 10) * parseFloat(item.price || 0)) || 0), 0).toFixed(2);
    const totalLostValue = movements.reduce((sum, item) => sum + ((parseInt(item.lost || 0, 10) * parseFloat(item.price || 0)) || 0), 0).toFixed(2);

    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    doc.text(`   Total de produtos vendidos: ${totalSoldItems}`, leftMargin, yPosition);
    yPosition += lineHeight;
    doc.text(`   Valor total vendido: R$ ${totalSoldValue}`, leftMargin, yPosition);
    yPosition += lineHeight;
    doc.text(`   Valor total perdido: R$ ${totalLostValue}`, leftMargin, yPosition);

    return doc.output('blob');
  }

  function generatePdf() {
    ensureTodayMovements();
    const movements = Object.values(dailyMovements.items)
      .filter((item) => item.sold > 0 || item.lost > 0)
      .map((item) => ({ ...item }));

    if (movements.length === 0) {
      alert('Nenhum movimento registrado no dia para gerar o PDF.');
      return;
    }

    const reportDate = dailyMovements.date;
    const pdfBlob = createPdfBlob(movements, reportDate);
    const pdfUrl = URL.createObjectURL(pdfBlob);
    window.open(pdfUrl, '_blank');

    addPdfHistoryRecord({
      id: `pdf-${Date.now()}`,
      date: reportDate,
      createdAt: new Date().toISOString(),
      movements,
    });
  }

  function updateStats() {
    ensureTodayMovements();
    const totalSold = Object.values(dailyMovements.items).reduce((sum, item) => sum + (parseInt(item.sold || 0, 10)), 0);
    const totalLost = Object.values(dailyMovements.items).reduce((sum, item) => sum + (parseInt(item.lost || 0, 10)), 0);
    const totalQuantity = projects.reduce((sum, p) => sum + parseInt(p.date, 10), 0);

    totalProjects.textContent = totalSold;
    completedProjects.textContent = totalLost;
    if (inProgressProjects) inProgressProjects.textContent = totalQuantity;
  }

  addProjectForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = projectName.value.trim();
    const quantity = projectDate.value;
    const price = parseFloat(projectPrice.value).toFixed(2);
    const file = drinkImage.files[0];

    if (!name || !quantity || !price || !file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      projects.push({
        id: Date.now(),
        name,
        date: quantity,
        price,
        imageSrc: event.target.result,
        status: 'em-estoque',
        origin: 'estoque',
        retiradas: 0,
        perdidas: 0,
      });

      saveProjects();
      renderHomeProjects();
      renderEstoqueGrid();
      updateStats();
      renderProgressList();
      closeModal();
    };
    reader.readAsDataURL(file);
  });

  drinkImage.addEventListener('change', updateImagePreview);
  openModalBtn.addEventListener('click', openModal);
  closeModalBtn.addEventListener('click', closeModal);
  cancelModalBtn.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (event) => {
    if (event.target === modalOverlay) {
      closeModal();
    }
  });

  editModeBtn.addEventListener('click', openEditModal);
  closeEditModalBtn.addEventListener('click', closeEditModal);
  generatePdfBtn.addEventListener('click', generatePdf);
  generateEstoquePdfBtn?.addEventListener('click', generateEstoquePdf);
  togglePdfSelectBtn?.addEventListener('click', () => {
    pdfSelectMode = !pdfSelectMode;
    if (pdfSelectMode) {
      deleteSelectedPdfsBtn.style.display = 'inline-block';
      togglePdfSelectBtn.textContent = 'Cancelar';
    } else {
      deleteSelectedPdfsBtn.style.display = 'none';
      togglePdfSelectBtn.textContent = 'Selecionar';
    }
    renderPdfHistoryList();
  });

  deleteSelectedPdfsBtn?.addEventListener('click', () => {
    const checked = Array.from(document.querySelectorAll('.pdf-select-checkbox'))
      .filter((cb) => cb.checked)
      .map((cb) => cb.dataset.id);

    if (!checked.length) {
      alert('Nenhum PDF selecionado.');
      return;
    }

    if (!confirm(`Excluir ${checked.length} PDF(s)?`)) return;

    pdfHistory = pdfHistory.filter((r) => !checked.includes(r.id));
    savePdfHistory();
    pdfSelectMode = false;
    deleteSelectedPdfsBtn.style.display = 'none';
    togglePdfSelectBtn.textContent = 'Selecionar';
    renderPdfHistoryList();
  });
  deleteSelectedBtn.addEventListener('click', () => {
    const selectedIds = Array.from(editList.querySelectorAll('input[type="checkbox"]'))
      .filter((checkbox) => checkbox.checked)
      .map((checkbox) => checkbox.dataset.id);
    confirmAndDelete(selectedIds);
  });

  closeMiniModalBtn.addEventListener('click', closeMiniModal);
  miniModalOverlay.addEventListener('click', (event) => {
    if (event.target === miniModalOverlay) {
      closeMiniModal();
    }
  });

  miniModalDecreaseBtn.addEventListener('click', () => {
    const project = projects.find((item) => item.id.toString() === currentMiniProjectId);
    if (!project || !currentMiniAction) return;

    if (currentMiniAction === 'adjust-retiradas') {
      const current = parseInt(project.retiradas || 0, 10);
      if (current > 0) {
        project.retiradas = current - 1;
        updateDailyMovement(project, -1, 0);
      }
    }

    if (currentMiniAction === 'adjust-perdidas') {
      const current = parseInt(project.perdidas || 0, 10);
      if (current > 0) {
        project.perdidas = current - 1;
        updateDailyMovement(project, 0, -1);
      }
    }

    saveProjects();
    renderHomeProjects();
    renderEstoqueGrid();
    updateStats();
    renderProgressList();
    renderEditList();
    updateMiniModal();
  });

  closeAddStockModalBtn.addEventListener('click', closeAddStockModal);
  cancelAddStockBtn.addEventListener('click', closeAddStockModal);
  addStockModalOverlay.addEventListener('click', (event) => {
    if (event.target === addStockModalOverlay) {
      closeAddStockModal();
    }
  });

  confirmAddStockBtn.addEventListener('click', () => {
    if (!currentAddStockProjectId) return;
    const addAmount = parseInt(addStockInput.value, 10);
    if (isNaN(addAmount) || addAmount <= 0) {
      alert("Por favor, insira uma quantidade válida.");
      return;
    }

    const project = projects.find(p => p.id.toString() === currentAddStockProjectId.toString());
    if (project) {
      const currentQty = parseInt(project.date, 10) || 0;
      project.date = (currentQty + addAmount).toString();
      
      saveProjects();
      renderHomeProjects();
      renderEstoqueGrid();
      updateStats();
      renderProgressList();
      renderEditList();
    }
    closeAddStockModal();
  });

  function openLoginModal() {
    loginModalOverlay.classList.remove('hidden');
    loginUsername.value = '';
    loginPassword.value = '';
    loginUsername.focus();
  }

  function closeLoginModal() {
    loginModalOverlay.classList.add('hidden');
  }

  loginBtn.addEventListener('click', openLoginModal);
  closeLoginModalBtn.addEventListener('click', closeLoginModal);
  cancelLoginBtn.addEventListener('click', closeLoginModal);
  loginModalOverlay.addEventListener('click', (event) => {
    if (event.target === loginModalOverlay) closeLoginModal();
  });

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (loginUsername.value === 'holyart' && loginPassword.value === 'holyart') {
      isLoggedIn = true;
      document.body.classList.add('logged-in');
      closeLoginModal();
      renderHomeProjects(); 
    } else {
      alert('Usuário ou senha incorretos.');
    }
  });

  loadDailyMovements();
  loadPdfHistory();
  renderPdfHistoryList();
  watchProjects();
});
