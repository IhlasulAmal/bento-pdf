import './setup-pdf-worker.js';
import { getPDFDocument } from './helpers.js';
import type { PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api';

const isPdfFile = (file: File): boolean =>
  file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

const isImageFile = (file: File): boolean =>
  file.type.startsWith('image/') ||
  /\.(jpe?g|png|webp|gif|bmp|svg)$/i.test(file.name.toLowerCase());

const isPreviewableFile = (file: File): boolean =>
  isPdfFile(file) || isImageFile(file);

const COL_OPTIONS = [1, 2, 3, 4, 5] as const;
const STORAGE_KEY = 'fpc_preview_cols';

function getSavedColumns(): number {
  try {
    const val = Number(localStorage.getItem(STORAGE_KEY));
    if (COL_OPTIONS.includes(val as (typeof COL_OPTIONS)[number])) return val;
  } catch {
    // Ignore storage errors
  }
  return 3;
}

function saveColumns(cols: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(cols));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Initializes an automatic, vertical-scrolling document & image preview panel
 * across all upload tools (PDFs, JPG/PNG/WebP/SVG images, etc.) with a 1-5 column selector.
 */
export function initUploadedPdfPreview(): void {
  const fileDisplayArea = document.getElementById('file-display-area');
  const fallbackHost =
    document.getElementById('drop-zone') ||
    document.getElementById('tool-uploader') ||
    document.getElementById('uploader');
  const anchorEl = fileDisplayArea || fallbackHost;
  if (!anchorEl) return;

  let uploadedFiles: File[] = [];
  let selectedFileIndex = 0;
  let columns = getSavedColumns();
  let isCollapsed = false;
  let activePdfDoc: PDFDocumentProxy | null = null;
  const activeObjectUrls: string[] = [];
  let loadSequence = 0;

  let previewRoot: HTMLDivElement | null = null;
  let fileSelectEl: HTMLSelectElement | null = null;
  let fileNameEl: HTMLSpanElement | null = null;
  let countInfoEl: HTMLSpanElement | null = null;
  let toggleBtn: HTMLButtonElement | null = null;
  let bodyEl: HTMLDivElement | null = null;
  let statusEl: HTMLDivElement | null = null;
  let gridEl: HTMLDivElement | null = null;
  let colButtons: HTMLButtonElement[] = [];

  const revokeUrls = () => {
    while (activeObjectUrls.length > 0) {
      const url = activeObjectUrls.pop();
      if (url) URL.revokeObjectURL(url);
    }
  };

  const destroyActiveDoc = () => {
    if (activePdfDoc) {
      void activePdfDoc.destroy();
      activePdfDoc = null;
    }
  };

  const hidePreview = () => {
    loadSequence++;
    destroyActiveDoc();
    revokeUrls();
    uploadedFiles = [];
    selectedFileIndex = 0;
    if (gridEl) gridEl.innerHTML = '';
    if (previewRoot) previewRoot.hidden = true;
  };

  const applyColumns = (cols: number) => {
    columns = cols;
    saveColumns(cols);
    if (gridEl) {
      gridEl.style.setProperty('--fpc-preview-cols', String(cols));
    }
    colButtons.forEach((btn) => {
      const active = Number(btn.dataset.cols) === cols;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  const ensurePreviewDOM = (): HTMLDivElement => {
    if (previewRoot && document.body.contains(previewRoot)) {
      return previewRoot;
    }

    previewRoot = document.createElement('div');
    previewRoot.id = 'fpc-upload-preview';
    previewRoot.className = 'fpc-upload-preview';
    previewRoot.hidden = true;

    const colButtonsHtml = COL_OPTIONS.map(
      (n) =>
        `<button type="button" class="fpc-preview-col-btn${n === columns ? ' is-active' : ''}" data-cols="${n}" aria-pressed="${n === columns ? 'true' : 'false'}" title="Tampilkan ${n} per baris">${n}</button>`
    ).join('');

    previewRoot.innerHTML = `
      <div class="fpc-upload-preview-header">
        <div class="fpc-upload-preview-title-wrap">
          <span class="fpc-upload-preview-badge">Preview Dokumen</span>
          <span class="fpc-upload-preview-filename" id="fpc-up-filename"></span>
          <select class="fpc-upload-preview-select" id="fpc-up-file-select" hidden aria-label="Pilih dokumen untuk preview"></select>
          <span class="fpc-upload-preview-count" id="fpc-up-count"></span>
        </div>
        <div class="fpc-upload-preview-controls">
          <span class="fpc-preview-col-label">Tampilan:</span>
          <div class="fpc-preview-col-group" role="group" aria-label="Jumlah tampilan per baris">
            ${colButtonsHtml}
          </div>
          <button type="button" class="fpc-upload-preview-toggle" id="fpc-up-toggle">Sembunyikan</button>
        </div>
      </div>
      <div class="fpc-upload-preview-body fpc-upload-preview-scroll" id="fpc-up-body">
        <div class="fpc-upload-preview-status" id="fpc-up-status" hidden></div>
        <div class="fpc-preview-grid" id="fpc-up-grid"></div>
      </div>
    `;

    anchorEl.insertAdjacentElement('afterend', previewRoot);

    fileSelectEl = previewRoot.querySelector('#fpc-up-file-select');
    fileNameEl = previewRoot.querySelector('#fpc-up-filename');
    countInfoEl = previewRoot.querySelector('#fpc-up-count');
    toggleBtn = previewRoot.querySelector('#fpc-up-toggle');
    bodyEl = previewRoot.querySelector('#fpc-up-body');
    statusEl = previewRoot.querySelector('#fpc-up-status');
    gridEl = previewRoot.querySelector('#fpc-up-grid');
    colButtons = Array.from(
      previewRoot.querySelectorAll<HTMLButtonElement>('.fpc-preview-col-btn')
    );

    applyColumns(columns);

    colButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.cols);
        if (!Number.isNaN(val)) applyColumns(val);
      });
    });

    fileSelectEl?.addEventListener('change', () => {
      const idx = Number(fileSelectEl?.value || 0);
      if (!Number.isNaN(idx) && uploadedFiles[idx]) {
        selectedFileIndex = idx;
        void renderCurrentMode();
      }
    });

    toggleBtn?.addEventListener('click', () => {
      isCollapsed = !isCollapsed;
      if (bodyEl) bodyEl.hidden = isCollapsed;
      if (toggleBtn) {
        toggleBtn.textContent = isCollapsed ? 'Tampilkan' : 'Sembunyikan';
      }
    });

    return previewRoot;
  };

  const setStatus = (message: string | null) => {
    if (!statusEl || !gridEl) return;
    if (message) {
      statusEl.textContent = message;
      statusEl.hidden = false;
      gridEl.hidden = true;
    } else {
      statusEl.hidden = true;
      gridEl.hidden = false;
    }
  };

  const renderImagesGrid = (imageFiles: File[]) => {
    if (!gridEl) return;
    loadSequence++;
    destroyActiveDoc();
    revokeUrls();
    gridEl.innerHTML = '';
    setStatus(null);

    if (countInfoEl) {
      countInfoEl.textContent = `${imageFiles.length} gambar`;
    }

    imageFiles.forEach((file, idx) => {
      const url = URL.createObjectURL(file);
      activeObjectUrls.push(url);

      const item = document.createElement('div');
      item.className = 'fpc-preview-item';

      const img = document.createElement('img');
      img.src = url;
      img.alt = file.name;
      img.className = 'fpc-preview-thumb-img';
      img.loading = 'lazy';

      const caption = document.createElement('div');
      caption.className = 'fpc-preview-item-label';
      caption.textContent = `${idx + 1}. ${file.name}`;

      item.append(img, caption);
      gridEl!.appendChild(item);
    });
  };

  const renderPdfAllPages = async (file: File) => {
    if (!gridEl) return;
    const seq = ++loadSequence;
    destroyActiveDoc();
    revokeUrls();
    gridEl.innerHTML = '';
    if (countInfoEl) countInfoEl.textContent = '';
    setStatus('Memuat semua halaman dokumen...');

    try {
      const buffer = await file.arrayBuffer();
      if (seq !== loadSequence) return;

      const doc = await getPDFDocument(new Uint8Array(buffer)).promise;
      if (seq !== loadSequence) {
        void doc.destroy();
        return;
      }

      activePdfDoc = doc;
      if (countInfoEl) {
        countInfoEl.textContent = `${doc.numPages} halaman`;
      }
      setStatus(null);

      for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
        if (seq !== loadSequence) return;

        const page = await doc.getPage(pageNum);
        if (seq !== loadSequence) return;

        const baseVp = page.getViewport({ scale: 1 });
        const targetWidth = 520;
        const scale = Math.min(1.5, Math.max(0.6, targetWidth / baseVp.width));
        const viewport = page.getViewport({ scale });

        const item = document.createElement('div');
        item.className = 'fpc-preview-item';

        const canvas = document.createElement('canvas');
        canvas.className = 'fpc-preview-thumb-canvas';
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));

        const caption = document.createElement('div');
        caption.className = 'fpc-preview-item-label';
        caption.textContent = `Halaman ${pageNum}`;

        item.append(canvas, caption);
        gridEl.appendChild(item);

        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        }
      }
    } catch (err: unknown) {
      if (seq !== loadSequence) return;
      const errObj = err as { name?: string; message?: string };
      if (
        errObj?.name === 'PasswordException' ||
        errObj?.message?.toLowerCase().includes('password')
      ) {
        setStatus(
          'Dokumen PDF ini dilindungi kata sandi — preview tidak tersedia sebelum dibuka.'
        );
      } else {
        setStatus('Preview tidak tersedia untuk file PDF ini.');
      }
    }
  };

  const renderCurrentMode = async () => {
    const pdfFiles = uploadedFiles.filter(isPdfFile);
    const imageFiles = uploadedFiles.filter(isImageFile);

    if (pdfFiles.length > 0) {
      const targetPdf =
        uploadedFiles[selectedFileIndex] &&
        isPdfFile(uploadedFiles[selectedFileIndex])
          ? uploadedFiles[selectedFileIndex]
          : pdfFiles[0];

      if (fileSelectEl && fileNameEl) {
        if (pdfFiles.length > 1) {
          fileSelectEl.innerHTML = '';
          uploadedFiles.forEach((f, idx) => {
            if (!isPdfFile(f)) return;
            const opt = document.createElement('option');
            opt.value = String(idx);
            opt.textContent = f.name;
            fileSelectEl!.appendChild(opt);
          });
          fileSelectEl.value = String(uploadedFiles.indexOf(targetPdf));
          fileSelectEl.hidden = false;
          fileNameEl.hidden = true;
        } else {
          fileSelectEl.hidden = true;
          fileNameEl.hidden = false;
          fileNameEl.textContent = targetPdf.name;
        }
      }
      await renderPdfAllPages(targetPdf);
      return;
    }

    if (imageFiles.length > 0) {
      if (fileSelectEl && fileNameEl) {
        fileSelectEl.hidden = true;
        fileNameEl.hidden = false;
        fileNameEl.textContent =
          imageFiles.length === 1
            ? imageFiles[0].name
            : `${imageFiles.length} file gambar dipilih`;
      }
      renderImagesGrid(imageFiles);
    }
  };

  const handleIncomingFiles = (fileList: FileList | null | undefined) => {
    if (!fileList || fileList.length === 0) return;
    const previewables = Array.from(fileList).filter(isPreviewableFile);
    if (previewables.length === 0) return;

    const fileInput = document.getElementById(
      'file-input'
    ) as HTMLInputElement | null;
    const allowsMultiple = Boolean(fileInput?.multiple);
    const hasExistingDisplay = fileDisplayArea
      ? fileDisplayArea.children.length > 0
      : false;

    if (allowsMultiple && uploadedFiles.length > 0 && hasExistingDisplay) {
      uploadedFiles = [...uploadedFiles, ...previewables];
    } else {
      uploadedFiles = previewables;
      selectedFileIndex = 0;
    }

    const root = ensurePreviewDOM();
    root.hidden = false;
    isCollapsed = false;
    if (bodyEl) bodyEl.hidden = false;
    if (toggleBtn) toggleBtn.textContent = 'Sembunyikan';

    void renderCurrentMode();
  };

  document.addEventListener(
    'change',
    (e) => {
      const target = e.target as HTMLInputElement | null;
      if (target && target.tagName === 'INPUT' && target.type === 'file') {
        handleIncomingFiles(target.files);
      }
    },
    true
  );

  document.addEventListener(
    'drop',
    (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('#drop-zone, #tool-uploader, #upload-area')) {
        handleIncomingFiles(e.dataTransfer?.files);
      }
    },
    true
  );

  if (fileDisplayArea) {
    const observer = new MutationObserver(() => {
      if (fileDisplayArea.children.length === 0 && uploadedFiles.length > 0) {
        hidePreview();
      }
    });
    observer.observe(fileDisplayArea, { childList: true });
  }
}
