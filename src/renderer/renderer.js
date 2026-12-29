const state = { selections: [], files: [], apiKey: '' };

const $ = selector => document.querySelector(selector);
const fileList = $('#fileList');
const prompt = $('#prompt');
const result = $('#result');
const status = $('#status');
const runButton = $('#runButton');

async function initialize() {
  state.apiKey = await window.assistant.readApiKey();
  $('#apiKey').value = state.apiKey;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function renderFiles() {
  if (!state.files.length) {
    fileList.innerHTML = '<div class="empty-files">Henüz dosya eklenmedi</div>';
    $('#fileCount').textContent = '';
    return;
  }
  fileList.innerHTML = state.files.map((file, index) => `
    <div class="file-card">
      <div class="file-icon">${file.name.split('.').pop()?.slice(0, 3).toUpper || 'TXT'}</div>
      <div class="file-info">
        <strong title="${escapeHtml(file.name)}">${escapeHtml(file.name.split(/[/\\\\]/).pop())}</strong>
        <span>${formatSize(file.content?.length || 0)} · Okundu</span>
      </div>
      <button class="remove-file" data-index="${index}" title="Dosyayı çıkar">×</button>
    </div>
  `).join('');
  $('#fileCount').textContent = `${state.files.length} dosya bağlamda`;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
}

function markdownToHtml(markdown) {
  let html = escapeHtml(markdown)
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/\n/g, '<br>');
  html = html.replace(/(<li>.*<\/li>)(?:<br>)?/g, '<ul>$1</ul>');
  return html;
}

$('#addFilesButton').addEventListener('click', async () => {
  const selections = await window.assistant.pickFiles();
  if (!selections.length) return;
  state.selections = [...new Set([...state.selections, ...selections])];
  status.className = 'status';
  status.textContent = 'Dosyalar okunuyor…';
  const files = await window.assistant.readFiles(state.selections);
  state.files = files;
  status.className = 'status hidden';
  renderFiles();
});

fileList.addEventListener('click', event => {
  const button = event.target.closest('.remove-file');
  if (!button) return;
  const index = Number(button.dataset.index);
  const removedName = state.files[index]?.name;
  state.files.splice(index, 1);
  state.selections = state.selections.filter(selection => selection !== removedName);
  renderFiles();
});

$('#clearFilesButton').addEventListener('click', () => {
  state.selections = [];
  state.files = [];
  renderFiles();
});

runButton.addEventListener('click', async () => {
  const text = prompt.value.trim();
  if (!text) {
    prompt.focus();
    return;
  }
  if (!state.apiKey) {
    $('#settingsDialog').showModal();
    return;
  }
  runButton.disabled = true;
  status.className = 'status';
  status.textContent = 'Claude düşünüyor…';
  result.innerHTML = '<div class="loading"><span></span><span></span><span></span></div>';
  try {
    const answer = await window.assistant.sendToClaude({
      apiKey: state.apiKey,
      model: $('#model').value,
      prompt: text,
      files: state.files
    });
    result.innerHTML = `<div class="answer">${markdownToHtml(answer)}</div>`;
    $('#resultFooter').classList.remove('hidden');
  } catch (error) {
    result.innerHTML = `<div class="error-box"><strong>Bir hata oluştu</strong><p>${escapeHtml(error.message)}</p></div>`;
  } finally {
    runButton.disabled = false;
    status.className = 'status hidden';
  }
});

prompt.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') runButton.click();
});

$('#settingsButton').addEventListener('click', () => {
  $('#apiKey').value = state.apiKey;
  $('#settingsDialog').showModal();
});

$('#saveKeyButton').addEventListener('click', async event => {
  event.preventDefault();
  const apiKey = $('#apiKey').value.trim();
  try {
    await window.assistant.saveApiKey(apiKey);
    state.apiKey = apiKey;
    $('#settingsDialog').close();
  } catch (error) {
    alert(error.message);
  }
});

$('#getKeyButton').addEventListener('click', () => {
  window.assistant.openLink('https://console.anthropic.com/settings/keys');
});

$('#exportButton').addEventListener('click', () => {
  const answer = $('.answer');
  if (!answer) return;
  window.assistant.exportMarkdown(answer.innerText);
});

initialize();
