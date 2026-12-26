const $ = id => document.getElementById(id);
let current;

function setStatus(text, good = false) {
  $('status').textContent = text;
  $('status').style.color = good ? '#176b36' : '#8a1c1c';
}

function fill(record) {
  current = record;
  for (const key of ['newspaperTitle','publicationDate','pageNumber','articleTitle','location','notes','ocrText']) $(key).value = record[key] || '';
  $('review').hidden = false;
}

$('capture').addEventListener('click', async () => {
  setStatus('Inspecting the active page…');
  const result = await chrome.runtime.sendMessage({ type: 'capture-active-tab' });
  if (!result?.ok) return setStatus(result?.error || 'Capture failed.');
  fill(result.record);
  setStatus('Review the capture before saving.', true);
});

$('review').addEventListener('submit', async event => {
  event.preventDefault();
  const record = { ...current };
  for (const key of ['newspaperTitle','publicationDate','pageNumber','articleTitle','location','notes','ocrText']) record[key] = $(key).value.trim();
  const result = await chrome.runtime.sendMessage({ type: 'save-record', record });
  setStatus(result?.ok ? 'Saved locally.' : result?.error, !!result?.ok);
});

for (const format of ['json','markdown']) $(format).addEventListener('click', async () => {
  if (!current) return setStatus('Capture and review a record first.');
  const record = { ...current };
  for (const key of ['newspaperTitle','publicationDate','pageNumber','articleTitle','location','notes','ocrText']) record[key] = $(key).value.trim();
  const result = await chrome.runtime.sendMessage({ type: 'export-record', record, format });
  setStatus(result?.ok ? 'Export started.' : 'Export failed.', !!result?.ok);
});