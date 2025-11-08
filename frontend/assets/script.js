// frontend/assets/script.js
let selectedElem = null;
let pages = [{ id: 'home', title: 'Home', elements: [] }];
let currentPage = 'home';

const canvas = document.getElementById('canvas');
const pageSelect = document.getElementById('pageSelect');
const designPrompt = document.getElementById('designPrompt');
const generatedCode = document.getElementById('generatedCode');
const preview = document.getElementById('preview');

function init() {
  document.querySelectorAll('.draggable').forEach(d => {
    d.addEventListener('dragstart', ev => {
      ev.dataTransfer.setData('text/plain', d.dataset.type);
    });
  });

  document.getElementById('addPageBtn').addEventListener('click', addPage);
  document.getElementById('generateFrontendBtn').addEventListener('click', generateFrontend);
  document.getElementById('generateBackendBtn')?.addEventListener('click', generateBackend);
  document.getElementById('generateDatabaseBtn')?.addEventListener('click', generateDatabase);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      showSection(btn.dataset.target);
    });
  });

  pageSelect.addEventListener('change', e => {
    currentPage = e.target.value;
    renderCanvas();
  });

  // Property inputs - update on change for live preview
  document.getElementById('propText')?.addEventListener('input', () => {
    if (!selectedElem) return;
    selectedElem.innerText = document.getElementById('propText').value;
  });

  document.getElementById('propColor')?.addEventListener('input', () => {
    if (!selectedElem) return;
    selectedElem.style.color = document.getElementById('propColor').value;
  });

  document.getElementById('propBgColor')?.addEventListener('input', () => {
    if (!selectedElem) return;
    selectedElem.style.backgroundColor = document.getElementById('propBgColor').value;
  });

  document.getElementById('propFontSize')?.addEventListener('input', () => {
    if (!selectedElem) return;
    selectedElem.style.fontSize = document.getElementById('propFontSize').value + 'px';
  });

  document.getElementById('propWidth')?.addEventListener('input', () => {
    if (!selectedElem) return;
    const val = document.getElementById('propWidth').value;
    selectedElem.style.width = val ? (val.includes('px') || val === 'auto' ? val : val + 'px') : 'auto';
  });

  document.getElementById('propHeight')?.addEventListener('input', () => {
    if (!selectedElem) return;
    const val = document.getElementById('propHeight').value;
    selectedElem.style.height = val ? (val.includes('px') || val === 'auto' ? val : val + 'px') : 'auto';
  });

  document.getElementById('propPadding')?.addEventListener('input', () => {
    if (!selectedElem) return;
    selectedElem.style.padding = document.getElementById('propPadding').value || '0';
  });

  document.getElementById('propMargin')?.addEventListener('input', () => {
    if (!selectedElem) return;
    selectedElem.style.margin = document.getElementById('propMargin').value || '0';
  });

  document.getElementById('applyProps')?.addEventListener('click', applyInspector);
  document.getElementById('deleteElem')?.addEventListener('click', deleteSelected);
  populatePages();
  renderCanvas();
}

function showSection(id) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('show'));
  document.getElementById(id).classList.add('show');
}

function allowDrop(ev) { ev.preventDefault(); }
function drop(ev) {
  ev.preventDefault();
  const type = ev.dataTransfer.getData('text/plain');
  if (!type) return;

  const id = 'el_' + Date.now();
  const elem = createElement(type, id);
  const page = pages.find(p => p.id === currentPage);

  page.elements.push({
    id, type, props: {
      text: elem.innerText || elem.textContent || '',
      color: '#000000',
      backgroundColor: window.getComputedStyle(elem).backgroundColor || '#ffffff',
      fontSize: window.getComputedStyle(elem).fontSize || '16px',
      width: 'auto',
      height: 'auto',
      padding: window.getComputedStyle(elem).padding || '0',
      margin: window.getComputedStyle(elem).margin || '0'
    }
  });
  renderCanvas();
}

function createElement(type, id) {
  let el = document.createElement('div');
  el.className = 'elem';
  el.dataset.id = id;
  el.dataset.type = type;

  // Set default content and styles based on type
  if (type === 'header') {
    el.innerText = 'Heading';
    el.style.fontSize = '24px';
    el.style.fontWeight = 'bold';
  } else if (type === 'paragraph') {
    el.innerText = 'Some paragraph text';
  } else if (type === 'button') {
    el.innerText = 'Click me';
    el.style.padding = '10px 20px';
    el.style.backgroundColor = '#2563eb';
    el.style.color = 'white';
    el.style.borderRadius = '6px';
    el.style.cursor = 'pointer';
    el.style.display = 'inline-block';
  } else if (type === 'image') {
    el.innerText = '[Image Placeholder]';
    el.style.minHeight = '150px';
    el.style.backgroundColor = '#e5e7eb';
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
  } else if (type === 'form') {
    el.innerHTML = '<div style="padding:10px; border:1px dashed #ccc; border-radius:4px;">Form: Name, Email, Message</div>';
  } else if (type === 'input') {
    el.innerHTML = '<input type="text" placeholder="Input field" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;" />';
  } else if (type === 'textarea') {
    el.innerHTML = '<textarea placeholder="Textarea field" style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px; min-height:80px;"></textarea>';
  } else if (type === 'select') {
    el.innerHTML = '<select style="width:100%; padding:8px; border:1px solid #ddd; border-radius:4px;"><option>Option 1</option><option>Option 2</option></select>';
  } else if (type === 'card') {
    el.innerHTML = '<div style="padding:16px; border:1px solid #ddd; border-radius:8px; background:white; box-shadow:0 2px 4px rgba(0,0,0,0.1);"><h3>Card Title</h3><p>Card content goes here</p></div>';
  } else if (type === 'list') {
    el.innerHTML = '<ul style="padding-left:20px;"><li>List item 1</li><li>List item 2</li><li>List item 3</li></ul>';
  }

  el.addEventListener('click', e => {
    e.stopPropagation();
    selectElement(el);
  });
  return el;
}

function renderCanvas() {
  canvas.innerHTML = '';
  const page = pages.find(p => p.id === currentPage);

  if (page.elements.length === 0) {
    // Show placeholder if no elements
    const placeholder = document.createElement('div');
    placeholder.className = 'canvas-placeholder';
    placeholder.innerHTML = `
      <div class="placeholder-icon">🎯</div>
      <div class="placeholder-text">Drag elements from the left sidebar</div>
      <div class="placeholder-hint">to build your website visually</div>
    `;
    canvas.appendChild(placeholder);
  } else {
    // Remove any existing placeholder
    const existingPlaceholder = canvas.querySelector('.canvas-placeholder');
    if (existingPlaceholder) {
      existingPlaceholder.remove();
    }

    page.elements.forEach(meta => {
      const el = createElement(meta.type, meta.id);
      el.dataset.id = meta.id;

      // Apply all saved properties
      if (meta.props.color) el.style.color = meta.props.color;
      if (meta.props.backgroundColor) el.style.backgroundColor = meta.props.backgroundColor;
      if (meta.props.fontSize) el.style.fontSize = meta.props.fontSize;
      if (meta.props.width) el.style.width = meta.props.width;
      if (meta.props.height) el.style.height = meta.props.height;
      if (meta.props.padding) el.style.padding = meta.props.padding;
      if (meta.props.margin) el.style.margin = meta.props.margin;
      if (meta.props.text) el.innerText = meta.props.text;

      canvas.appendChild(el);
      el.addEventListener('click', e => { e.stopPropagation(); selectElement(el); });
    });

    // Update live preview with current canvas
    updatePreviewFromCanvas();
  }
  clearInspector();
}

// Generate preview HTML from canvas elements
function updatePreviewFromCanvas() {
  const page = pages.find(p => p.id === currentPage);
  if (!page || page.elements.length === 0) return;

  let html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Preview</title><style>';

  // Generate CSS from elements
  page.elements.forEach(meta => {
    const id = meta.id;
    html += `#${id} {`;
    if (meta.props.color) html += `color: ${meta.props.color};`;
    if (meta.props.backgroundColor) html += `background-color: ${meta.props.backgroundColor};`;
    if (meta.props.fontSize) html += `font-size: ${meta.props.fontSize};`;
    if (meta.props.width && meta.props.width !== 'auto') html += `width: ${meta.props.width};`;
    if (meta.props.height && meta.props.height !== 'auto') html += `height: ${meta.props.height};`;
    if (meta.props.padding) html += `padding: ${meta.props.padding};`;
    if (meta.props.margin) html += `margin: ${meta.props.margin};`;
    html += '}';
  });

  html += '</style></head><body>';

  // Generate HTML from elements
  page.elements.forEach(meta => {
    const tag = meta.type === 'header' ? 'h1' :
      meta.type === 'paragraph' ? 'p' :
        meta.type === 'button' ? 'button' :
          meta.type === 'image' ? 'img' :
            meta.type === 'form' ? 'form' :
              meta.type === 'input' ? 'input' :
                meta.type === 'textarea' ? 'textarea' :
                  meta.type === 'select' ? 'select' :
                    meta.type === 'card' ? 'div' :
                      meta.type === 'list' ? 'ul' : 'div';

    html += `<${tag} id="${meta.id}">`;
    if (meta.props.text && !['input', 'img', 'textarea'].includes(meta.type)) {
      html += meta.props.text;
    }
    html += `</${tag}>`;
  });

  html += '</body></html>';

  updateLivePreview(html);
}

function selectElement(el) {
  selectedElem = el;
  const inspectorPanel = document.getElementById('inspectorPanel');
  const inspectorEmpty = document.getElementById('inspectorEmpty');
  const inspector = document.getElementById('inspector');

  // Show inspector panel
  if (inspectorPanel) {
    inspectorPanel.classList.add('active');
  }

  if (!inspectorEmpty || !inspector) return;

  inspectorEmpty.style.display = 'none';
  inspector.style.display = 'block';

  const computed = window.getComputedStyle(el);
  document.getElementById('propType').innerText = el.dataset.type;

  // Get text content (handle HTML elements)
  const textContent = el.innerText || el.textContent || '';
  document.getElementById('propText').value = textContent;

  document.getElementById('propColor').value = rgbToHex(computed.color || '#000000');
  document.getElementById('propBgColor').value = rgbToHex(computed.backgroundColor || '#ffffff');

  const fontSize = parseInt(computed.fontSize) || 16;
  document.getElementById('propFontSize').value = fontSize;

  document.getElementById('propWidth').value = computed.width === 'auto' ? 'auto' : computed.width;
  document.getElementById('propHeight').value = computed.height === 'auto' ? 'auto' : computed.height;
  document.getElementById('propPadding').value = computed.padding || '0';
  document.getElementById('propMargin').value = computed.margin || '0';

  // Add visual selection indicator
  document.querySelectorAll('.elem').forEach(e => e.classList.remove('selected'));
  el.classList.add('selected');
}

function applyInspector() {
  if (!selectedElem) return;
  const page = pages.find(p => p.id === currentPage);
  const meta = page.elements.find(e => e.id === selectedElem.dataset.id);
  if (!meta) return;

  // Update all properties
  meta.props.text = document.getElementById('propText').value;
  meta.props.color = document.getElementById('propColor').value;
  meta.props.backgroundColor = document.getElementById('propBgColor').value;
  meta.props.fontSize = document.getElementById('propFontSize').value + 'px';
  meta.props.width = document.getElementById('propWidth').value;
  meta.props.height = document.getElementById('propHeight').value;
  meta.props.padding = document.getElementById('propPadding').value;
  meta.props.margin = document.getElementById('propMargin').value;

  // Apply to element
  selectedElem.innerText = meta.props.text;
  selectedElem.style.color = meta.props.color;
  selectedElem.style.backgroundColor = meta.props.backgroundColor;
  selectedElem.style.fontSize = meta.props.fontSize;
  selectedElem.style.width = meta.props.width || 'auto';
  selectedElem.style.height = meta.props.height || 'auto';
  selectedElem.style.padding = meta.props.padding || '0';
  selectedElem.style.margin = meta.props.margin || '0';

  // Update preview
  updatePreviewFromCanvas();
}

function deleteSelected() {
  if (!selectedElem) return;
  const page = pages.find(p => p.id === currentPage);
  page.elements = page.elements.filter(e => e.id !== selectedElem.dataset.id);
  selectedElem = null;
  renderCanvas();
}

function clearInspector() {
  selectedElem = null;
  const inspectorPanel = document.getElementById('inspectorPanel');
  const inspectorEmpty = document.getElementById('inspectorEmpty');
  const inspector = document.getElementById('inspector');

  if (inspectorEmpty) inspectorEmpty.style.display = 'block';
  if (inspector) inspector.style.display = 'none';

  // Hide inspector panel if no element selected
  if (inspectorPanel) {
    inspectorPanel.classList.remove('active');
  }

  // Remove selection indicator
  document.querySelectorAll('.elem').forEach(e => e.classList.remove('selected'));
}

function addPage() {
  const id = 'page_' + Date.now();
  pages.push({ id, title: 'Page ' + (pages.length + 1), elements: [] });
  populatePages();
  pageSelect.value = id;
  currentPage = id;
  renderCanvas();
}

function populatePages() {
  pageSelect.innerHTML = '';
  pages.forEach(p => {
    const opt = document.createElement('option'); opt.value = p.id; opt.innerText = p.title;
    pageSelect.appendChild(opt);
  });
}

function rgbToHex(rgb) {
  const m = rgb.match(/\d+/g);
  if (!m) return '#000000';
  return "#" + m.slice(0, 3).map(x => parseInt(x).toString(16).padStart(2, '0')).join('');
}

function applyPreset(name) {
  if (name === 'modern') {
    document.getElementById('designPrompt').value = 'Modern, minimal, spacious layout, neutral colors';
  } else if (name === 'playful') {
    document.getElementById('designPrompt').value = 'Playful, bright colors, rounded buttons';
  } else {
    document.getElementById('designPrompt').value = 'Calm, soft tones, gentle spacing';
  }
}

// Refresh preview
function refreshPreview() {
  const previewIframe = document.getElementById('livePreview');
  if (previewIframe && previewIframe.srcdoc) {
    previewIframe.srcdoc = previewIframe.srcdoc; // Reload
  }
}

// Toggle preview fullscreen
let isFullscreen = false;
function togglePreviewSize() {
  const previewSection = document.querySelector('.preview-section');
  const canvasSection = document.querySelector('.canvas-section');

  if (!isFullscreen) {
    canvasSection.style.display = 'none';
    previewSection.style.flex = '1';
    isFullscreen = true;
  } else {
    canvasSection.style.display = 'flex';
    previewSection.style.flex = '1';
    isFullscreen = false;
  }
}

// Update live preview
function updateLivePreview(htmlContent) {
  const previewIframe = document.getElementById('livePreview');
  if (previewIframe && htmlContent) {
    previewIframe.srcdoc = htmlContent;
    previewIframe.classList.add('active');
  }
}

// Generation calls to backend
async function generateFrontend() {
  const page = pages.find(p => p.id === currentPage);
  const payload = { prompt: designPrompt.value, page: currentPage, pages };

  const htmlEl = document.getElementById('frontendHtmlCode');
  const cssEl = document.getElementById('frontendCssCode');
  const jsEl = document.getElementById('frontendJsCode');
  const previewIframe = document.getElementById('livePreview');

  htmlEl.innerText = 'Generating...';
  cssEl.innerText = 'Generating...';
  jsEl.innerText = 'Generating...';

  const res = await fetch('/generate/frontend', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  if (!res.ok) {
    htmlEl.innerText = 'Generation failed';
    return;
  }

  const data = await res.json();
  const code = data.code || {};

  // Format and display code with diff indicators
  if (code['main.html']) {
    htmlEl.innerText = formatCodeAsDiff(code['main.html'], 'html');
    updateFileStats(htmlEl.closest('.file-change-item'), code['main.html'].split('\n').length, 0);
  }
  if (code['style.css']) {
    cssEl.innerText = formatCodeAsDiff(code['style.css'], 'css');
    updateFileStats(cssEl.closest('.file-change-item'), code['style.css'].split('\n').length, 0);
  }
  if (code['script.js']) {
    jsEl.innerText = formatCodeAsDiff(code['script.js'], 'js');
    updateFileStats(jsEl.closest('.file-change-item'), code['script.js'].split('\n').length, 0);
  }

  // Update live preview
  if (data.preview_html) {
    updateLivePreview(data.preview_html);
  } else if (code['main.html']) {
    // Create preview from HTML
    updateLivePreview(code['main.html']);
  }

  // Show frontend review section
  showReviewSection('frontend');
  updateReviewFileCount();
}

async function generateBackend() {
  const payload = { prompt: '', pages };
  const backendCodeEl = document.getElementById('backendCode');
  backendCodeEl.innerText = 'Generating...';

  const res = await fetch('/generate/backend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  const code = data.code || {};

  // Format backend code
  let backendCode = '';
  if (typeof code === 'object' && code !== null) {
    // If code is an object with file keys
    if (code['app.py']) {
      backendCode = code['app.py'];
    } else {
      // Get first file or stringify
      const firstKey = Object.keys(code)[0];
      backendCode = code[firstKey] || JSON.stringify(code, null, 2);
    }
  } else if (typeof code === 'string') {
    backendCode = code;
  } else {
    backendCode = JSON.stringify(data, null, 2);
  }

  backendCodeEl.innerText = formatCodeAsDiff(backendCode, 'python');
  const lineCount = backendCode.split('\n').length;
  updateFileStats(backendCodeEl.closest('.file-change-item'), lineCount, 0);

  // Show backend review section
  showReviewSection('backend');
  updateReviewFileCount();
}

async function generateDatabase() {
  const payload = { prompt: '', pages };
  const databaseCodeEl = document.getElementById('databaseCode');
  const visualContainer = document.getElementById('databaseVisualContainer');
  const treeEl = document.getElementById('databaseTree');

  databaseCodeEl.innerText = 'Generating database schema from your frontend design...';
  visualContainer.style.display = 'none';

  try {
    const res = await fetch('/generate/database', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    // Format and display SQL schema
    const schema = data.schema || '';
    databaseCodeEl.innerText = formatCodeAsDiff(schema, 'sql');
    updateFileStats(databaseCodeEl.closest('.file-change-item'), schema.split('\n').length, 0);

    // Parse and display visual tree if schema data is available
    if (data.schema_tree || data.schema) {
      const treeData = data.schema_tree || parseSchemaToTree(data.schema);
      if (treeData) {
        renderDatabaseTree(treeData, treeEl);
        visualContainer.style.display = 'block';
      }
    }

    // Show database review section
    showReviewSection('database');
    updateReviewFileCount();
  } catch (err) {
    databaseCodeEl.innerText = 'Error: ' + err.message;
  }
}

function parseSchemaToTree(schemaText) {
  // Parse SQL CREATE TABLE statements into tree structure
  const tables = [];
  const tableRegex = /CREATE TABLE\s+(\w+)\s*\(([^)]+)\)/gi;
  let match;

  while ((match = tableRegex.exec(schemaText)) !== null) {
    const tableName = match[1];
    const columnsText = match[2];
    const columns = [];

    // Parse columns
    const columnLines = columnsText.split(',').map(s => s.trim()).filter(s => s);
    columnLines.forEach(line => {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 2) {
        const colName = parts[0];
        const colType = parts.slice(1).join(' ');
        columns.push({ name: colName, type: colType, isPrimaryKey: line.toUpperCase().includes('PRIMARY KEY') });
      }
    });

    tables.push({ name: tableName, columns });
  }

  return tables.length > 0 ? { tables } : null;
}

function renderDatabaseTree(treeData, container) {
  if (!treeData || !treeData.tables) return;

  container.innerHTML = '';

  treeData.tables.forEach((table, idx) => {
    const tableNode = document.createElement('div');
    tableNode.className = 'tree-table';

    const tableHeader = document.createElement('div');
    tableHeader.className = 'tree-table-header';
    tableHeader.innerHTML = `<span class="tree-icon">🗃️</span><strong>${table.name}</strong>`;
    tableNode.appendChild(tableHeader);

    const columnsList = document.createElement('div');
    columnsList.className = 'tree-columns';

    table.columns.forEach(col => {
      const colNode = document.createElement('div');
      colNode.className = 'tree-column' + (col.isPrimaryKey ? ' primary-key' : '');
      colNode.innerHTML = `
        <span class="tree-connector"></span>
        <span class="column-name">${col.name}</span>
        <span class="column-type">${col.type}</span>
        ${col.isPrimaryKey ? '<span class="pk-badge">PK</span>' : ''}
      `;
      columnsList.appendChild(colNode);
    });

    tableNode.appendChild(columnsList);
    container.appendChild(tableNode);
  });
}

// Toggle main section (Frontend/Backend/Database)
function toggleMainSection(element) {
  const sectionItem = element.closest('.main-section-item');
  const section = sectionItem.dataset.section;

  // Toggle collapsed state
  sectionItem.classList.toggle('collapsed');

  // Set active state
  document.querySelectorAll('.section-header').forEach(h => h.classList.remove('active'));
  element.classList.add('active');

  // Show corresponding review section
  showReviewSection(section);

  // If Frontend, show canvas and elements
  if (section === 'frontend') {
    document.getElementById('canvas').style.display = 'block';
    document.querySelector('.file-explorer').style.display = 'flex';
  }
}

// Show review section based on selected main section
function showReviewSection(section) {
  // Hide all review sections
  document.querySelectorAll('.review-section').forEach(s => {
    s.classList.add('collapsed');
  });

  // Show selected review section
  const reviewSection = document.getElementById(section + 'Review');
  if (reviewSection) {
    reviewSection.classList.remove('collapsed');
  }
}

// Show backend section
function showBackendSection() {
  toggleMainSection(document.querySelector('[data-section="backend"] .section-header'));
  generateBackend();
}

// Show database section
function showDatabaseSection() {
  toggleMainSection(document.querySelector('[data-section="database"] .section-header'));
  generateDatabase();
}

// Toggle folder expand/collapse
function toggleFolder(element) {
  const folderItem = element.closest('.folder-item');
  folderItem.classList.toggle('collapsed');
}

// Toggle review section
function toggleReviewSection(element) {
  const reviewSection = element.closest('.review-section');
  reviewSection.classList.toggle('collapsed');
}

// Toggle file change item
function toggleFileChange(element) {
  const fileChangeItem = element.closest('.file-change-item');
  fileChangeItem.classList.toggle('collapsed');
}

// Format code with diff indicators (like screenshot)
function formatCodeAsDiff(code, language) {
  if (!code) return '';

  const lines = code.split('\n');
  return lines.map(line => {
    // Add + for new lines (simplified - in real scenario would compare with original)
    return `+ ${line}`;
  }).join('\n');
}

// Update file change stats
function updateFileStats(fileElement, added, removed) {
  const statsEl = fileElement.querySelector('.change-stats');
  if (statsEl) {
    statsEl.textContent = `+${added} -${removed}`;
  }
}

// Update review file count
function updateReviewFileCount() {
  const fileItems = document.querySelectorAll('.file-change-item');
  const count = fileItems.length;
  const countEl = document.getElementById('reviewFileCount');
  if (countEl) {
    countEl.textContent = `${count} Files`;
  }
}

// Undo all changes
function undoAll() {
  document.querySelectorAll('.file-change-content pre').forEach(pre => {
    pre.textContent = '';
  });
  document.querySelectorAll('.change-stats').forEach(stats => {
    stats.textContent = '+0 -0';
  });
  updateReviewFileCount();
}

// Keep all changes
function keepAll() {
  // In a real app, this would save the changes
  console.log('Keeping all changes');
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  // Expand Frontend section by default
  const frontendSection = document.querySelector('[data-section="frontend"]');
  if (frontendSection) {
    frontendSection.classList.remove('collapsed');
    frontendSection.querySelector('.section-header').classList.add('active');
    showReviewSection('frontend');
  }

  // Initialize review file count
  updateReviewFileCount();
});

window.addEventListener('click', (e) => {
  // Only clear inspector if clicking outside elements
  if (!e.target.closest('.elem') && !e.target.closest('.inspector-panel')) {
    // Don't clear if clicking in inspector
    if (!e.target.closest('#inspector')) {
      // clearInspector(); // Commented out to keep inspector visible when clicking canvas
    }
  }
});
init();
