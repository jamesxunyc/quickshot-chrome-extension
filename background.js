const RESTRICTED_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'edge://',
  'about:',
  'view-source:',
  'https://chrome.google.com/webstore',
  'https://chromewebstore.google.com'
];

function isRestrictedUrl(url) {
  if (!url) return true;
  return RESTRICTED_PREFIXES.some((prefix) => url.startsWith(prefix));
}

async function triggerCapture(tab) {
  if (!tab || tab.id == null || isRestrictedUrl(tab.url)) {
    return;
  }

  try {
    // Run screenshot capture and content script injection in parallel for minimum latency
    const [dataUrl] = await Promise.all([
      chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }),
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      })
    ]);

    await chrome.tabs.sendMessage(tab.id, {
      type: 'SHOW_CAPTURE',
      dataUrl
    });
  } catch (err) {
    console.error('QuickShot capture failed:', err);
  }
}

chrome.action.onClicked.addListener((tab) => {
  triggerCapture(tab);
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'capture-region') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  triggerCapture(tab);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'DOWNLOAD_IMAGE' && message.dataUrl) {
    chrome.downloads.download(
      {
        url: message.dataUrl,
        filename: message.filename || 'screenshot.png',
        saveAs: true
      },
      (downloadId) => {
        if (chrome.runtime.lastError) {
          sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          sendResponse({ ok: true, downloadId });
        }
      }
    );
    return true; // keep message channel open for async sendResponse
  }
  return false;
});
