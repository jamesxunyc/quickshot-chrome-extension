(() => {
  const HOST_ID = '__quickshot_overlay_host__';

  // Ensure the listener is only registered once per page load
  if (window.__quickshotInitialized) {
    return;
  }
  window.__quickshotInitialized = true;

  let activeCleanup = null;

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== 'SHOW_CAPTURE' || !message.dataUrl) return;
    if (activeCleanup) {
      activeCleanup();
    }
    showOverlay(message.dataUrl);
  });

  function formatTimestampFilename() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `screenshot-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.png`;
  }

  function showOverlay(dataUrl) {
    const host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;display:block;';
    const shadow = host.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      *, *::before, *::after {
        box-sizing: border-box;
      }
      .root {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        overflow: hidden;
        cursor: crosshair;
        user-select: none;
        -webkit-user-select: none;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .frozen {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: fill;
        pointer-events: none;
        display: block;
      }
      .dim {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.42);
        pointer-events: none;
      }
      .selection {
        position: absolute;
        display: none;
        border: 1.5px solid #ffffff;
        box-shadow: 0 0 0 99999px rgba(0, 0, 0, 0.42);
        pointer-events: none;
      }
      .size-badge {
        position: absolute;
        display: none;
        padding: 2px 6px;
        border-radius: 4px;
        background: rgba(15, 23, 42, 0.85);
        color: #f8fafc;
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        line-height: 1.4;
        pointer-events: none;
        white-space: nowrap;
      }
      .toolbar {
        position: absolute;
        display: none;
        align-items: center;
        gap: 4px;
        padding: 4px;
        border-radius: 8px;
        background: rgba(15, 23, 42, 0.92);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
        cursor: default;
        z-index: 2;
      }
      .btn {
        appearance: none;
        border: none;
        background: transparent;
        color: #f8fafc;
        font-size: 12px;
        font-weight: 500;
        font-family: inherit;
        padding: 6px 10px;
        border-radius: 5px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        line-height: 1;
        transition: background 80ms ease;
      }
      .btn:hover {
        background: rgba(255, 255, 255, 0.14);
      }
      .btn:active {
        background: rgba(255, 255, 255, 0.22);
      }
      .btn.primary {
        background: #2563eb;
      }
      .btn.primary:hover {
        background: #1d4ed8;
      }
      .btn.close {
        padding: 6px 8px;
        color: #cbd5e1;
      }
      .hint {
        position: absolute;
        top: 14px;
        left: 50%;
        transform: translateX(-50%);
        padding: 5px 12px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.85);
        color: #f8fafc;
        font-size: 12px;
        pointer-events: none;
        white-space: nowrap;
      }
      .toast {
        position: absolute;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        padding: 6px 14px;
        border-radius: 999px;
        background: rgba(22, 163, 74, 0.95);
        color: #ffffff;
        font-size: 12px;
        font-weight: 500;
        pointer-events: none;
        display: none;
      }
    `;

    const root = document.createElement('div');
    root.className = 'root';

    const img = document.createElement('img');
    img.className = 'frozen';
    img.src = dataUrl;
    img.draggable = false;

    const dim = document.createElement('div');
    dim.className = 'dim';

    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'Drag to select region · Esc to cancel';

    const selection = document.createElement('div');
    selection.className = 'selection';

    const sizeBadge = document.createElement('div');
    sizeBadge.className = 'size-badge';

    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn primary';
    copyBtn.type = 'button';
    copyBtn.textContent = 'Copy';
    copyBtn.title = 'Copy to clipboard (Ctrl+C / Enter)';

    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn';
    saveBtn.type = 'button';
    saveBtn.textContent = 'Save';
    saveBtn.title = 'Save as PNG (Ctrl+S)';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn close';
    cancelBtn.type = 'button';
    cancelBtn.textContent = '✕';
    cancelBtn.title = 'Cancel (Esc)';

    toolbar.append(copyBtn, saveBtn, cancelBtn);

    const toast = document.createElement('div');
    toast.className = 'toast';

    root.append(img, dim, selection, sizeBadge, toolbar, hint, toast);
    shadow.append(style, root);
    document.documentElement.appendChild(host);

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let rect = null; // { x, y, w, h }
    let rafId = null;
    let pendingPoint = null;
    let closing = false;

    function updateSelectionUI(r) {
      selection.style.display = 'block';
      selection.style.left = `${r.x}px`;
      selection.style.top = `${r.y}px`;
      selection.style.width = `${r.w}px`;
      selection.style.height = `${r.h}px`;

      sizeBadge.style.display = 'block';
      sizeBadge.textContent = `${Math.round(r.w)} × ${Math.round(r.h)}`;
      const badgeTop = r.y >= 24 ? r.y - 22 : r.y + 6;
      sizeBadge.style.left = `${Math.max(4, Math.min(r.x, window.innerWidth - 90))}px`;
      sizeBadge.style.top = `${badgeTop}px`;
    }

    function positionToolbar(r) {
      toolbar.style.display = 'flex';
      const tbWidth = toolbar.offsetWidth || 156;
      const tbHeight = toolbar.offsetHeight || 34;

      const left = Math.max(8, Math.min(r.x + r.w - tbWidth, window.innerWidth - tbWidth - 8));
      let top = r.y + r.h + 8;
      if (top + tbHeight > window.innerHeight - 8) {
        top = r.y - tbHeight - 8;
      }
      if (top < 8) {
        top = Math.max(8, r.y + 8);
      }

      toolbar.style.left = `${left}px`;
      toolbar.style.top = `${top}px`;
    }

    function cropToCanvas() {
      if (!rect || rect.w < 2 || rect.h < 2) return null;
      const rootBounds = root.getBoundingClientRect();
      const scaleX = img.naturalWidth / rootBounds.width;
      const scaleY = img.naturalHeight / rootBounds.height;

      const sx = Math.round(rect.x * scaleX);
      const sy = Math.round(rect.y * scaleY);
      const sw = Math.max(1, Math.round(rect.w * scaleX));
      const sh = Math.max(1, Math.round(rect.h * scaleY));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      return canvas;
    }

    async function handleCopy() {
      if (closing) return;
      const canvas = cropToCanvas();
      if (!canvas) return;
      closing = true;
      toolbar.style.display = 'none';
      sizeBadge.style.display = 'none';

      try {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('Failed to encode PNG');
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast.textContent = 'Copied to clipboard';
        toast.style.display = 'block';
        setTimeout(cleanup, 380);
      } catch (err) {
        console.error('QuickShot copy failed:', err);
        toast.textContent = 'Copy failed';
        toast.style.background = 'rgba(220, 38, 38, 0.95)';
        toast.style.display = 'block';
        closing = false;
        toolbar.style.display = 'flex';
        setTimeout(() => {
          toast.style.display = 'none';
          toast.style.background = '';
        }, 1200);
      }
    }

    function handleSave() {
      if (closing) return;
      const canvas = cropToCanvas();
      if (!canvas) return;
      closing = true;

      const outDataUrl = canvas.toDataURL('image/png');
      chrome.runtime.sendMessage({
        type: 'DOWNLOAD_IMAGE',
        dataUrl: outDataUrl,
        filename: formatTimestampFilename()
      });
      cleanup();
    }

    function onPointerDown(e) {
      if (e.button !== 0 || closing) return;
      if (e.composedPath().includes(toolbar)) return;

      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      rect = { x: startX, y: startY, w: 0, h: 0 };

      hint.style.display = 'none';
      dim.style.display = 'none';
      toolbar.style.display = 'none';
      updateSelectionUI(rect);
      root.setPointerCapture(e.pointerId);
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      pendingPoint = { x: e.clientX, y: e.clientY };
      if (rafId !== null) return;

      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!pendingPoint) return;
        const x = Math.min(startX, pendingPoint.x);
        const y = Math.min(startY, pendingPoint.y);
        const w = Math.abs(pendingPoint.x - startX);
        const h = Math.abs(pendingPoint.y - startY);
        rect = { x, y, w, h };
        updateSelectionUI(rect);
      });
    }

    function onPointerUp(e) {
      if (!isDragging) return;
      isDragging = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }

      const x = Math.min(startX, e.clientX);
      const y = Math.min(startY, e.clientY);
      const w = Math.abs(e.clientX - startX);
      const h = Math.abs(e.clientY - startY);

      if (w < 4 || h < 4) {
        rect = null;
        selection.style.display = 'none';
        sizeBadge.style.display = 'none';
        toolbar.style.display = 'none';
        dim.style.display = 'block';
        hint.style.display = 'block';
        return;
      }

      rect = { x, y, w, h };
      updateSelectionUI(rect);
      positionToolbar(rect);
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cleanup();
      } else if (rect && (e.key === 'Enter' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c'))) {
        e.preventDefault();
        e.stopPropagation();
        handleCopy();
      } else if (rect && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        e.stopPropagation();
        handleSave();
      }
    }

    function onContextMenu(e) {
      e.preventDefault();
      cleanup();
    }

    function cleanup() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerup', onPointerUp);
      root.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', cleanup);
      host.remove();
      if (activeCleanup === cleanup) {
        activeCleanup = null;
      }
    }

    activeCleanup = cleanup;

    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleCopy();
    });
    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleSave();
    });
    cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      cleanup();
    });

    root.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('pointermove', onPointerMove);
    root.addEventListener('pointerup', onPointerUp);
    root.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', cleanup);
  }
})();
