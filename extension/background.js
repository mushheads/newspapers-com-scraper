const ALLOWED_HOST = 'www.newspapers.com';

function isAllowed(url) {
  try { return new URL(url).hostname === ALLOWED_HOST; } catch { return false; }
}

async function capture(tab) {
  if (!tab?.id || !isAllowed(tab.url)) {
    return { ok: false, error: 'Open a Newspapers.com page in the active tab first.' };
  }
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/extractor.js']
    });
    return results?.[0]?.result || { ok: false, error: 'No extraction result was returned.' };
  } catch (error) {
    return { ok: false, error: 'The page could not be inspected. Make sure it is a normal Newspapers.com page.' };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'capture-active-tab') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => capture(tab).then(sendResponse));
    return true;
  }
  if (message?.type === 'save-record') {
    chrome.storage.local.get({ records: [] }).then(({ records }) => {
      const next = records.filter(record => record.id !== message.record.id);
      next.push(message.record);
      return chrome.storage.local.set({ records: next });
    }).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false, error: 'Could not save the record locally.' }));
    return true;
  }
  if (message?.type === 'export-record') {
    exportRecord(message.record, message.format).then(sendResponse);
    return true;
  }
});

chrome.action.onClicked.addListener((tab) => {
  capture(tab).then(result => chrome.storage.local.set({ pendingCapture: result }));
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'capture-ocr') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const result = await capture(tab);
    await chrome.storage.local.set({ pendingCapture: result });
  }
});

async function exportRecord(record, format) {
  const safe = String(record.newspaperTitle || 'newspapers-com').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'newspapers-com';
  const stamp = new Date(record.capturedAt || Date.now()).toISOString().replace(/[:.]/g, '-');
  const filename = `${safe}-${stamp}.${format === 'json' ? 'json' : 'md'}`;
  const body = format === 'json' ? JSON.stringify(record, null, 2) : [
    `# ${record.articleTitle || record.newspaperTitle || 'Newspapers.com capture'}`,
    '',
    `- Newspaper: ${record.newspaperTitle || ''}`,
    `- Publication date: ${record.publicationDate || ''}`,
    `- Page: ${record.pageNumber || ''}`,
    `- Source: ${record.sourceUrl || ''}`,
    `- Captured: ${record.capturedAt || ''}`,
    '',
    '## OCR text',
    '',
    record.ocrText || ''
  ].join('\n');
  const url = 'data:text/plain;charset=utf-8,' + encodeURIComponent(body);
  await chrome.downloads.download({ url, filename, saveAs: true });
  return { ok: true };
}