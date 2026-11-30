let workerLoadError = null;
try {
    importScripts('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
} catch (err) {
    workerLoadError = (err && err.message) ? err.message : 'Unable to load SheetJS inside Worker';
}
try {
    importScripts('xlsx_parser.js?v=1');
} catch (err) {
    workerLoadError = workerLoadError || ((err && err.message) ? err.message : 'Unable to load parser inside Worker');
}

self.onmessage = function(e) {
    if (workerLoadError || typeof XLSX === 'undefined' || typeof parseWorkbookBuffer !== 'function') {
        self.postMessage({
            type: 'done',
            success: false,
            needFallback: true,
            error: workerLoadError || 'Worker dependencies not loaded'
        });
        return;
    }
    try {
        const result = parseWorkbookBuffer(XLSX, e.data, (message) => {
            self.postMessage({ type: 'progress', message });
        });
        self.postMessage({ type: 'done', success: true, ...result });
    } catch (err) {
        self.postMessage({ type: 'done', success: false, error: err && err.message ? err.message : String(err) });
    }
};
