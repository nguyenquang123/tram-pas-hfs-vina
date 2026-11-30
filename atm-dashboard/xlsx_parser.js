// Shared workbook parser for Web Worker and main-thread fallback

function ensureSheetRef(sheet) {
    if (!sheet || (sheet['!ref'] && sheet['!ref'] !== 'A1')) return;
    let maxR = 0, maxC = 0, found = false;
    for (const k of Object.keys(sheet)) {
        if (k[0] === '!') continue;
        const pos = XLSX.utils.decode_cell(k);
        if (pos.r > maxR) maxR = pos.r;
        if (pos.c > maxC) maxC = pos.c;
        found = true;
    }
    if (found) {
        sheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
    }
}

function decodeTextBytes(bytes) {
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
    const start = (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) ? 3 : 0;
    return new TextDecoder('utf-8').decode(bytes.subarray(start));
}

function getPreviewRows(XLSXLib, sheet, maxRows, maxCols) {
    if (!sheet || !sheet['!ref']) return [];
    const full = XLSXLib.utils.decode_range(sheet['!ref']);
    const previewRange = {
        s: { r: full.s.r, c: full.s.c },
        e: { r: Math.min(full.e.r, full.s.r + maxRows), c: Math.min(full.e.c, full.s.c + maxCols) }
    };
    return XLSXLib.utils.sheet_to_json(sheet, { header: 1, range: previewRange, defval: null, blankrows: false });
}

function rowContains(rows, needle) {
    const target = needle.toLowerCase();
    return rows.some(r => Array.isArray(r) && r.some(c => c !== null && String(c).trim().toLowerCase() === target));
}

function parseWorkbookBuffer(XLSXLib, buffer, onProgress) {
    if (onProgress) onProgress('Đang giải nén dữ liệu...');
    const data = new Uint8Array(buffer);
    const isZip = data.length >= 2 && data[0] === 0x50 && data[1] === 0x4B;
    const isOle2 = data.length >= 4 && data[0] === 0xD0 && data[1] === 0xCF && data[2] === 0x11 && data[3] === 0xE0;

    // Decode non-binary text formats before SheetJS so UTF-8 CSV without BOM keeps Vietnamese headers
    const workbook = (isZip || isOle2)
        ? XLSXLib.read(data, { type: 'array', cellDates: true, cellStyles: false, cellNF: false, cellHTML: false })
        : XLSXLib.read(decodeTextBytes(data), { type: 'string', cellDates: true, cellStyles: false, cellNF: false, cellHTML: false });

    const sheetNames = workbook.SheetNames || [];
    const sheets = {};
    let rawSheetName = null;
    let ctSheetName = null;
    let compareSheetName = null;

    for (const name of sheetNames) {
        const sheet = workbook.Sheets[name];
        ensureSheetRef(sheet);
        if (!sheet || !sheet['!ref']) continue;

        const preview = getPreviewRows(XLSXLib, sheet, 25, 45);
        const isCT = (name.includes('CT') && name.includes('Median')) ||
            (rowContains(preview, 'Serial No.') && rowContains(preview, 'Run Form') && rowContains(preview, 'CT Actual'));
        const isCompare = name.includes('Compare') ||
            (rowContains(preview, 'Batch Avg CT') && rowContains(preview, 'Newline Avg CT'));
        const isRaw = (rowContains(preview, 'Serial NO.') || rowContains(preview, 'Serial / Lot') || rowContains(preview, 'Serial No')) &&
            (rowContains(preview, 'Total Working Time (Minute)') || rowContains(preview, 'Tên công đoạn') || rowContains(preview, 'Cycle Time (phút)') || rowContains(preview, 'CT Actual'));

        if (isCT && !ctSheetName) ctSheetName = name;
        else if (isCompare && !compareSheetName) compareSheetName = name;
        else if (isRaw && !rawSheetName) rawSheetName = name;
    }

    if (!rawSheetName && !ctSheetName && !compareSheetName && sheetNames.length > 0) {
        rawSheetName = sheetNames[0];
    }

    const targets = [
        { key: 'raw', name: rawSheetName },
        { key: 'ct', name: ctSheetName },
        { key: 'compare', name: compareSheetName }
    ].filter(t => t.name && workbook.Sheets[t.name]);

    for (const t of targets) {
        if (onProgress) onProgress(`Đang đọc sheet "${t.name}"...`);
        sheets[t.name] = XLSXLib.utils.sheet_to_json(workbook.Sheets[t.name], {
            header: 1,
            defval: null,
            blankrows: false
        });
    }

    return { sheets, sheetNames, roles: { rawSheetName, ctSheetName, compareSheetName } };
}
