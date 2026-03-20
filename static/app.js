/* ============================================
   MEDIA ANALYZER — Frontend Application Logic
   ============================================ */

(function () {
    'use strict';

    // --- DOM References ---
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const filePreview = document.getElementById('filePreview');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const removeFile = document.getElementById('removeFile');
    const modelSelect = document.getElementById('modelSelect');
    const fpsGroup = document.getElementById('fpsGroup');
    const fpsInput = document.getElementById('fpsInput');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const btnText = analyzeBtn.querySelector('.btn-text');
    const btnLoader = analyzeBtn.querySelector('.btn-loader');
    const progressText = document.getElementById('progressText');
    const resultsSection = document.getElementById('resultsSection');
    const resultsTitle = document.getElementById('resultsTitle');
    const resultsContainer = document.getElementById('resultsContainer');

    let selectedFile = null;

    // --- Utility: Format bytes ---
    function formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    // --- Utility: Format timestamp ---
    function formatTimestamp(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(1);
        return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
    }

    // --- Utility: Is video file ---
    function isVideo(file) {
        return file && file.type.startsWith('video/');
    }

    // --- Toast notification ---
    function showToast(message) {
        let toast = document.querySelector('.toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add('visible');
        setTimeout(() => toast.classList.remove('visible'), 2500);
    }

    // --- File Selection ---
    function selectFile(file) {
        const ext = file.name.split('.').pop().toLowerCase();
        const allowed = ['jpg', 'jpeg', 'png', 'mp4'];
        if (!allowed.includes(ext)) {
            showToast('Unsupported format. Use JPG, PNG, or MP4.');
            return;
        }

        selectedFile = file;
        fileName.textContent = file.name;
        fileSize.textContent = formatBytes(file.size);
        dropZone.style.display = 'none';
        filePreview.style.display = 'flex';
        analyzeBtn.disabled = false;

        // Show FPS setting only for video
        fpsGroup.style.display = isVideo(file) ? 'block' : 'none';
    }

    function clearFile() {
        selectedFile = null;
        fileInput.value = '';
        dropZone.style.display = 'block';
        filePreview.style.display = 'none';
        fpsGroup.style.display = 'none';
        analyzeBtn.disabled = true;
    }

    // --- Drag & Drop ---
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });
    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) {
            selectFile(e.dataTransfer.files[0]);
        }
    });
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) {
            selectFile(fileInput.files[0]);
        }
    });
    removeFile.addEventListener('click', clearFile);

    // --- Upload & Analyze ---
    analyzeBtn.addEventListener('click', async () => {
        if (!selectedFile) return;

        // Loading state
        analyzeBtn.disabled = true;
        analyzeBtn.classList.add('loading');
        btnText.style.display = 'none';
        btnLoader.style.display = 'flex';
        progressText.textContent = isVideo(selectedFile) ? 'Extracting frames & analyzing...' : 'Analyzing image...';
        resultsSection.style.display = 'none';
        resultsContainer.innerHTML = '';

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('model', modelSelect.value);
        formData.append('fps', fpsInput.value);

        try {
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Upload failed');
            }

            renderResults(data);
        } catch (err) {
            // Show error prominently in the results section
            resultsContainer.innerHTML = `
                <div class="result-card" style="border-color: rgba(248,113,113,0.3);">
                    <div class="result-card-header" style="background: rgba(248,113,113,0.06);">
                        <span class="timestamp-badge" style="background: linear-gradient(135deg, #f87171, #ef4444);">Error</span>
                        <span class="frame-label">Processing Failed</span>
                    </div>
                    <div style="padding: 24px;">
                        <div class="text-block">
                            <h4 style="color: #f87171;">Error Details</h4>
                            <div class="content-text">${escapeHtml(err.message)}</div>
                        </div>
                        <p style="color: var(--text-muted); font-size: 0.8rem; margin-top: 16px;">Check the server terminal for full error logs.</p>
                    </div>
                </div>
            `;
            resultsTitle.textContent = 'Analysis Failed';
            resultsSection.style.display = 'block';
            resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            console.error(err);
        } finally {
            analyzeBtn.disabled = false;
            analyzeBtn.classList.remove('loading');
            btnText.style.display = 'inline';
            btnLoader.style.display = 'none';
        }
    });

    // --- Render Results ---
    function renderResults(data) {
        resultsContainer.innerHTML = '';

        if (data.type === 'image') {
            resultsTitle.textContent = 'Image Analysis Result';
            resultsContainer.appendChild(createImageResultCard(data));
        } else if (data.type === 'video') {
            resultsTitle.textContent = `Video Analysis — ${data.total_frames} Frames`;
            data.frames.forEach((frame, index) => {
                resultsContainer.appendChild(createVideoFrameCard(frame, index));
            });
        }

        resultsSection.style.display = 'block';
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // --- Create Image Result Card ---
    function createImageResultCard(data) {
        const card = document.createElement('div');
        card.className = 'result-card image-only';
        card.innerHTML = `
            <div class="result-card-body">
                <div class="result-image-wrap">
                    <img class="result-image" src="${data.image_url}" alt="Uploaded image" loading="lazy">
                </div>
                <div class="result-text-wrap">
                    <div class="text-block">
                        <h4>Generated Prompt</h4>
                        <div class="content-text">${escapeHtml(data.prompt)}</div>
                    </div>
                </div>
            </div>
            <div class="action-buttons">
                <button class="btn-action" data-action="copy-prompt" title="Copy prompt to clipboard">
                    ${copyIcon()} Copy Prompt
                </button>
                <button class="btn-action" data-action="copy-image" title="Copy image to clipboard">
                    ${imageIcon()} Copy Image
                </button>
                <button class="btn-action" data-action="download-image" title="Download image">
                    ${downloadIcon()} Download Image
                </button>
            </div>
        `;

        // Attach handlers
        attachActionHandlers(card, data.prompt, data.image_url);
        return card;
    }

    // --- Create Video Frame Card ---
    function createVideoFrameCard(frame, index) {
        const card = document.createElement('div');
        card.className = 'result-card';
        card.style.animationDelay = `${index * 0.08}s`;

        const hasError = !!frame.error;

        if (hasError) {
            card.style.borderColor = 'rgba(251, 191, 36, 0.3)';
            card.innerHTML = `
                <div class="result-card-header" style="background: rgba(251,191,36,0.06);">
                    <span class="timestamp-badge" style="background: linear-gradient(135deg, #fbbf24, #f59e0b);">⚠ Error</span>
                    <span class="frame-label">Frame ${index + 1}</span>
                </div>
                <div style="padding: 24px;">
                    <div class="text-block">
                        <h4 style="color: #fbbf24;">Analysis Failed for This Frame</h4>
                        <div class="content-text">${escapeHtml(frame.error)}</div>
                    </div>
                    <p style="color: var(--text-muted); font-size: 0.8rem; margin-top: 12px;">Other frames were processed successfully.</p>
                </div>
            `;
            return card;
        }

        card.innerHTML = `
            <div class="result-card-header">
                <span class="timestamp-badge">${formatTimestamp(frame.timestamp)}</span>
                <span class="frame-label">Frame ${index + 1}</span>
            </div>
            <div class="result-card-body">
                <div class="result-image-wrap">
                    <img class="result-image" src="${frame.image_url}" alt="Frame at ${formatTimestamp(frame.timestamp)}" loading="lazy">
                </div>
                <div class="result-text-wrap">
                    <div class="text-block">
                        <h4>SEALCaM Analysis</h4>
                        <div class="content-text">${escapeHtml(frame.analysis_report)}</div>
                    </div>
                    <div class="text-block">
                        <h4>Generated Prompt</h4>
                        <div class="content-text">${escapeHtml(frame.prompt)}</div>
                    </div>
                </div>
            </div>
            <div class="action-buttons">
                <button class="btn-action" data-action="copy-prompt" title="Copy prompt to clipboard">
                    ${copyIcon()} Copy Prompt
                </button>
                <button class="btn-action" data-action="copy-image" title="Copy image to clipboard">
                    ${imageIcon()} Copy Image
                </button>
                <button class="btn-action" data-action="download-image" title="Download image">
                    ${downloadIcon()} Download Image
                </button>
            </div>
        `;

        attachActionHandlers(card, frame.prompt, frame.image_url);
        return card;
    }

    // --- Attach Action Button Handlers ---
    function attachActionHandlers(card, promptText, imageUrl) {
        const buttons = card.querySelectorAll('.btn-action');

        buttons.forEach(btn => {
            btn.addEventListener('click', async () => {
                const action = btn.dataset.action;

                if (action === 'copy-prompt') {
                    await copyPrompt(btn, promptText);
                } else if (action === 'copy-image') {
                    await copyImage(btn, imageUrl);
                } else if (action === 'download-image') {
                    downloadImage(imageUrl);
                }
            });
        });
    }

    // --- Copy Prompt ---
    async function copyPrompt(btn, text) {
        try {
            await navigator.clipboard.writeText(text);
            flashCopied(btn, 'Copied!');
            showToast('Prompt copied to clipboard');
        } catch (err) {
            showToast('Failed to copy prompt');
            console.error(err);
        }
    }

    // --- Copy Image to Clipboard ---
    async function copyImage(btn, imageUrl) {
        try {
            const response = await fetch(imageUrl);
            const blob = await response.blob();

            // Convert to PNG for clipboard compatibility
            const canvas = document.createElement('canvas');
            const img = new Image();
            img.crossOrigin = 'anonymous';

            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = reject;
                img.src = imageUrl;
            });

            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            canvas.getContext('2d').drawImage(img, 0, 0);

            const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));

            await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': pngBlob })
            ]);

            flashCopied(btn, 'Copied!');
            showToast('Image copied to clipboard');
        } catch (err) {
            showToast('Failed to copy image — try downloading instead');
            console.error(err);
        }
    }

    // --- Download Image ---
    function downloadImage(imageUrl) {
        const a = document.createElement('a');
        a.href = imageUrl;
        a.download = imageUrl.split('/').pop() || 'frame.jpg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast('Download started');
    }

    // --- Flash "Copied" state ---
    function flashCopied(btn, text) {
        const original = btn.innerHTML;
        btn.classList.add('copied');
        btn.innerHTML = `${checkIcon()} ${text}`;
        setTimeout(() => {
            btn.classList.remove('copied');
            btn.innerHTML = original;
        }, 2000);
    }

    // --- Escape HTML ---
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text || '';
        return div.innerHTML;
    }

    // --- SVG Icons ---
    function copyIcon() {
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>`;
    }

    function imageIcon() {
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`;
    }

    function downloadIcon() {
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
    }

    function checkIcon() {
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
    }

})();
