// === DOM REFERENCES ===
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const formatSelect = document.getElementById('formatSelect');
const qualityControl = document.getElementById('qualityControl');
const qualitySlider = document.getElementById('qualitySlider');
const qualityValue = document.getElementById('qualityValue');
const filesList = document.getElementById('filesList');
const batchActions = document.getElementById('batchActions');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const clearAllBtn = document.getElementById('clearAllBtn');
const statusBar = document.getElementById('statusBar');
const statusText = document.getElementById('statusText');
const themeToggle = document.getElementById('themeToggle');

// === STATE ===
let files = []; // Array of { file, converted, blob, originalSize, convertedSize, status }
const MAX_FILES = 10;
const SUPPORTED_FORMATS = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/avif'];

// === UTILITY FUNCTIONS ===

/**
 * Formats file size to human-readable string
 */
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Generates a filename with the new extension
 */
function getConvertedFilename(originalName, newFormat) {
  const baseName = originalName.replace(/\.[^/.]+$/, '');
  const extension = newFormat === 'jpeg' ? 'jpg' : newFormat;
  return `${baseName}.${extension}`;
}

/**
 * Sets status message with optional type
 */
function setStatus(message, type = 'info') {
  statusBar.style.display = 'block';
  statusBar.className = 'status-bar';
  if (type) {
    statusBar.classList.add(`status-bar--${type}`);
  }
  statusText.textContent = message;
}

/**
 * Clears status bar
 */
function clearStatus() {
  statusBar.style.display = 'none';
  statusText.textContent = '';
}

// === IMAGE CONVERSION ===

/**
 * Converts an image file to the specified format
 */
async function convertImage(file, format, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const img = new Image();
      
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          
          const mimeType = `image/${format}`;
          const qualityValue = ['jpeg', 'webp'].includes(format) ? quality / 100 : undefined;
          
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error('Conversion failed'));
              }
            },
            mimeType,
            qualityValue
          );
        } catch (err) {
          reject(err);
        }
      };
      
      img.onerror = () => {
        reject(new Error('Failed to load image'));
      };
      
      img.src = e.target.result;
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    reader.readAsDataURL(file);
  });
}

/**
 * Processes a single file
 */
async function processFile(fileObj) {
  const format = formatSelect.value;
  const quality = parseInt(qualitySlider.value);
  
  const fileIndex = files.indexOf(fileObj);
  
  try {
    // Update status to processing
    fileObj.status = 'processing';
    renderFiles();
    
    // Convert the image
    const blob = await convertImage(fileObj.file, format, quality);
    
    // Update file object with conversion results
    fileObj.converted = true;
    fileObj.blob = blob;
    fileObj.originalSize = fileObj.file.size;
    fileObj.convertedSize = blob.size;
    fileObj.status = 'success';
    fileObj.convertedFilename = getConvertedFilename(fileObj.file.name, format);
    
    renderFiles();
  } catch (err) {
    fileObj.status = 'error';
    fileObj.errorMessage = err.message;
    renderFiles();
  }
}

/**
 * Processes all files
 */
async function processAllFiles() {
  for (const fileObj of files) {
    if (fileObj.status !== 'success') {
      await processFile(fileObj);
    }
  }
}

// === FILE HANDLING ===

/**
 * Validates and adds files to the queue
 */
function handleFiles(selectedFiles) {
  const validFiles = Array.from(selectedFiles).filter(file => {
    if (!SUPPORTED_FORMATS.includes(file.type)) {
      setStatus(`${file.name} is not a supported format`, 'error');
      return false;
    }
    return true;
  });
  
  const totalFiles = files.length + validFiles.length;
  if (totalFiles > MAX_FILES) {
    setStatus(`Maximum ${MAX_FILES} files allowed. ${totalFiles - MAX_FILES} files were skipped.`, 'error');
    validFiles.splice(MAX_FILES - files.length);
  }
  
  validFiles.forEach(file => {
    files.push({
      file,
      converted: false,
      blob: null,
      originalSize: 0,
      convertedSize: 0,
      status: 'pending',
      convertedFilename: ''
    });
  });
  
  if (validFiles.length > 0) {
    renderFiles();
    processAllFiles();
    clearStatus();
  }
}

/**
 * Renders the files list
 */
function renderFiles() {
  if (files.length === 0) {
    filesList.style.display = 'none';
    batchActions.style.display = 'none';
    return;
  }
  
  filesList.style.display = 'block';
  batchActions.style.display = 'flex';
  
  filesList.innerHTML = files.map((fileObj, index) => {
    const statusClass = fileObj.status === 'success' ? 'success' : 
                       fileObj.status === 'processing' ? 'processing' : 
                       fileObj.status === 'error' ? 'error' : '';
    
    const statusText = fileObj.status === 'success' ? '✓ Converted' :
                      fileObj.status === 'processing' ? '⋯ Converting' :
                      fileObj.status === 'error' ? '✗ Failed' :
                      '⋯ Pending';
    
    const comparisonHTML = fileObj.converted ? `
      <div class="file-item__comparison">
        <span class="file-item__size">${formatFileSize(fileObj.originalSize)}</span>
        <span class="file-item__arrow">→</span>
        <span class="file-item__size">${formatFileSize(fileObj.convertedSize)}</span>
        ${fileObj.convertedSize < fileObj.originalSize ? 
          `<span style="color: var(--success)">(-${Math.round((1 - fileObj.convertedSize / fileObj.originalSize) * 100)}%)</span>` :
          `<span style="color: var(--error)">(+${Math.round((fileObj.convertedSize / fileObj.originalSize - 1) * 100)}%)</span>`
        }
      </div>
    ` : '';
    
    const actionsHTML = fileObj.status === 'success' ? `
      <button class="file-item__btn file-item__btn--primary" data-action="download" data-index="${index}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        Download
      </button>
    ` : fileObj.status === 'processing' ? `
      <button class="file-item__btn" disabled>
        <span class="spinner"></span>
        Converting...
      </button>
    ` : '';
    
    return `
      <div class="file-item">
        <div class="file-item__header">
          <div class="file-item__info">
            <div class="file-item__name" title="${fileObj.file.name}">${fileObj.file.name}</div>
            <div class="file-item__meta">${formatFileSize(fileObj.file.size)} • ${fileObj.file.type.split('/')[1].toUpperCase()}</div>
          </div>
          <span class="file-item__status file-item__status--${statusClass}">
            ${fileObj.status === 'processing' ? '<span class="spinner"></span>' : ''}
            ${statusText}
          </span>
        </div>
        ${comparisonHTML}
        <div class="file-item__actions">
          ${actionsHTML}
          <button class="file-item__btn" data-action="remove" data-index="${index}">Remove</button>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Downloads a single converted file
 */
function downloadFile(index) {
  const fileObj = files[index];
  if (!fileObj.blob) return;
  
  const url = URL.createObjectURL(fileObj.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileObj.convertedFilename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Removes a file from the queue
 */
function removeFile(index) {
  files.splice(index, 1);
  renderFiles();
  
  if (files.length === 0) {
    clearStatus();
  }
}

/**
 * Clears all files
 */
function clearAll() {
  files = [];
  renderFiles();
  clearStatus();
}

// === ZIP GENERATION ===

/**
 * Creates a minimal ZIP file from multiple files
 * This is a simplified ZIP implementation without compression (STORE method)
 */
async function createZIP(fileObjects) {
  const encoder = new TextEncoder();
  const chunks = [];
  const centralDirectory = [];
  let offset = 0;
  
  for (const fileObj of fileObjects) {
    if (!fileObj.blob) continue;
    
    const filename = fileObj.convertedFilename;
    const filenameBytes = encoder.encode(filename);
    const data = new Uint8Array(await fileObj.blob.arrayBuffer());
    
    // Local file header
    const localHeader = new Uint8Array(30 + filenameBytes.length);
    const view = new DataView(localHeader.buffer);
    
    view.setUint32(0, 0x04034b50, true);  // Local file header signature
    view.setUint16(4, 20, true);           // Version needed to extract (2.0)
    view.setUint16(6, 0, true);            // General purpose bit flag
    view.setUint16(8, 0, true);            // Compression method (0 = store)
    view.setUint16(10, 0, true);           // File last modification time
    view.setUint16(12, 0, true);           // File last modification date
    view.setUint32(14, crc32(data), true); // CRC-32
    view.setUint32(18, data.length, true); // Compressed size
    view.setUint32(22, data.length, true); // Uncompressed size
    view.setUint16(26, filenameBytes.length, true); // Filename length
    view.setUint16(28, 0, true);           // Extra field length
    
    localHeader.set(filenameBytes, 30);
    
    chunks.push(localHeader);
    chunks.push(data);
    
    // Central directory header
    const cdHeader = new Uint8Array(46 + filenameBytes.length);
    const cdView = new DataView(cdHeader.buffer);
    
    cdView.setUint32(0, 0x02014b50, true);  // Central directory header signature
    cdView.setUint16(4, 20, true);           // Version made by
    cdView.setUint16(6, 20, true);           // Version needed to extract
    cdView.setUint16(8, 0, true);            // General purpose bit flag
    cdView.setUint16(10, 0, true);           // Compression method
    cdView.setUint16(12, 0, true);           // File last modification time
    cdView.setUint16(14, 0, true);           // File last modification date
    cdView.setUint32(16, crc32(data), true); // CRC-32
    cdView.setUint32(20, data.length, true); // Compressed size
    cdView.setUint32(24, data.length, true); // Uncompressed size
    cdView.setUint16(28, filenameBytes.length, true); // Filename length
    cdView.setUint16(30, 0, true);           // Extra field length
    cdView.setUint16(32, 0, true);           // File comment length
    cdView.setUint16(34, 0, true);           // Disk number start
    cdView.setUint16(36, 0, true);           // Internal file attributes
    cdView.setUint32(38, 0, true);           // External file attributes
    cdView.setUint32(42, offset, true);      // Relative offset of local header
    
    cdHeader.set(filenameBytes, 46);
    
    centralDirectory.push(cdHeader);
    
    offset += localHeader.length + data.length;
  }
  
  // Central directory
  const cdStart = offset;
  centralDirectory.forEach(cd => chunks.push(cd));
  
  const cdSize = centralDirectory.reduce((sum, cd) => sum + cd.length, 0);
  
  // End of central directory record
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  
  eocdView.setUint32(0, 0x06054b50, true);  // End of central directory signature
  eocdView.setUint16(4, 0, true);            // Number of this disk
  eocdView.setUint16(6, 0, true);            // Disk where central directory starts
  eocdView.setUint16(8, centralDirectory.length, true);  // Number of central directory records on this disk
  eocdView.setUint16(10, centralDirectory.length, true); // Total number of central directory records
  eocdView.setUint32(12, cdSize, true);      // Size of central directory
  eocdView.setUint32(16, cdStart, true);     // Offset of start of central directory
  eocdView.setUint16(20, 0, true);           // ZIP file comment length
  
  chunks.push(eocd);
  
  return new Blob(chunks, { type: 'application/zip' });
}

/**
 * CRC32 calculation for ZIP file
 */
function crc32(data) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/**
 * Downloads all converted files as a ZIP
 */
async function downloadAll() {
  const convertedFiles = files.filter(f => f.converted && f.blob);
  
  if (convertedFiles.length === 0) {
    setStatus('No files to download', 'error');
    return;
  }
  
  setStatus('Creating ZIP archive...', 'info');
  
  try {
    const zipBlob = await createZIP(convertedFiles);
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `converted-images-${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    
    setStatus(`Downloaded ${convertedFiles.length} file(s) as ZIP`, 'success');
    setTimeout(clearStatus, 3000);
  } catch (err) {
    setStatus('Failed to create ZIP: ' + err.message, 'error');
  }
}

// === EVENT LISTENERS ===

// Drop zone click
dropZone.addEventListener('click', () => {
  fileInput.click();
});

// File input change
fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) {
    handleFiles(e.target.files);
  }
  // Reset input so the same file can be selected again
  e.target.value = '';
});

// Drag and drop
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drop-zone--dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drop-zone--dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drop-zone--dragover');
  
  if (e.dataTransfer.files.length > 0) {
    handleFiles(e.dataTransfer.files);
  }
});

// Format selection
formatSelect.addEventListener('change', () => {
  const format = formatSelect.value;
  const showQuality = ['jpeg', 'webp'].includes(format);
  qualityControl.style.display = showQuality ? 'flex' : 'none';
  
  // Re-process all files with new format
  if (files.length > 0) {
    files.forEach(f => {
      f.converted = false;
      f.status = 'pending';
    });
    renderFiles();
    processAllFiles();
  }
});

// Quality slider
qualitySlider.addEventListener('input', (e) => {
  qualityValue.textContent = e.target.value;
});

qualitySlider.addEventListener('change', () => {
  // Re-process all files with new quality
  if (files.length > 0) {
    files.forEach(f => {
      f.converted = false;
      f.status = 'pending';
    });
    renderFiles();
    processAllFiles();
  }
});

// Event delegation for file item buttons (download/remove)
filesList.addEventListener('click', (e) => {
  const button = e.target.closest('[data-action]');
  if (!button) return;
  
  const action = button.dataset.action;
  const index = parseInt(button.dataset.index);
  
  if (action === 'download') {
    downloadFile(index);
  } else if (action === 'remove') {
    removeFile(index);
  }
});

// Batch actions
downloadAllBtn.addEventListener('click', downloadAll);
clearAllBtn.addEventListener('click', clearAll);

// === THEME MANAGEMENT ===

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

function loadTheme() {
  chrome.storage.local.get('theme', ({ theme }) => {
    if (theme) {
      applyTheme(theme);
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyTheme(prefersDark ? 'dark' : 'light');
    }
  });
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'light' ? 'dark' : 'light';
  applyTheme(next);
  chrome.storage.local.set({ theme: next });
}

themeToggle.addEventListener('click', toggleTheme);

// === INITIALIZATION ===

function init() {
  loadTheme();
  
  // Set initial quality slider visibility
  const format = formatSelect.value;
  const showQuality = ['jpeg', 'webp'].includes(format);
  qualityControl.style.display = showQuality ? 'flex' : 'none';
}

init();