(() => {
  const textOf = (element) => (element?.innerText || element?.textContent || '').trim();
  const visible = (element) => {
    if (!element) return false;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
  };
  const challenge = /verify you are human|browser validation|just a moment|captcha|cloudflare|troubleshoot/i.test(document.body?.innerText || '') ||
    /\/signin|\/login/i.test(location.pathname);

  if (challenge) return { ok: false, status: 'challenge_detected', error: 'A login or verification page is active. Complete it manually, then try again.' };

  const candidates = [...document.querySelectorAll('[class*="ocr" i], [id*="ocr" i], [data-testid*="ocr" i], [aria-label*="article text" i], [class*="article-text" i]')]
    .filter(visible)
    .map(textOf)
    .filter(text => text.length > 20);

  const ocrText = candidates.sort((a, b) => b.length - a.length)[0] || '';
  if (!ocrText) return { ok: false, status: 'ocr_not_visible', error: 'Open “Show Article Text” manually so the OCR is visible, then capture again.' };

  const title = document.querySelector('meta[property="og:title"]')?.content ||
    document.querySelector('h1')?.innerText?.trim() || '';
  const body = document.body.innerText;
  const dateMatch = body.match(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}\b/);
  const pageMatch = body.match(/\bpage\s+(\d+)\b/i);
  const newspaperTitle = document.querySelector('[class*="publication" i], [data-testid*="publication" i]')?.innerText?.trim() || '';
  const normalize = value => value.replace(/\r/g, '').replace(/[\t ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

  return {
    ok: true,
    status: 'success',
    record: {
      id: crypto.randomUUID(),
      capturedAt: new Date().toISOString(),
      sourceUrl: location.href,
      newspaperTitle: normalize(newspaperTitle),
      publicationDate: dateMatch?.[0] || '',
      pageNumber: pageMatch?.[1] || '',
      articleTitle: normalize(title),
      location: '',
      ocrText: normalize(ocrText),
      extractionStatus: 'success',
      notes: ''
    }
  };
})();