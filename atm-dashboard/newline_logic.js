// ============================================================
// Newline Efficiency Dashboard — Production-Style Logic
// Reads pre-computed data from "CT (Median method)" sheet
// ============================================================

// Global storage for parsed CT data
let nlData = [];        // Array of row objects from CT sheet
let nlCharts = {};      // Chart instances for cleanup
let _nlRendered = false;

const MAX_POS = 15;

function resetNewlineState() {
    nlData = [];
    _nlRendered = false;
    window._compareData = null;
    Object.keys(nlCharts).forEach(k => destroyChart(k));
}

function refreshNewlineDashboard() {
    if (!nlData || nlData.length === 0) return;
    const nlView = document.getElementById('newline-view');
    if (nlView && nlView.style.display !== 'none') {
        _nlRendered = false;
        renderNewlineDashboard();
    } else {
        _nlRendered = false;
    }
}

// ============================================================
// 1. Parse the CT (Median method) sheet
// ============================================================
function processNewlineData(sheetArr) {
    if (!Array.isArray(sheetArr) || sheetArr.length < 2) return;

    // Find header row (contains 'Serial No.')
    let headerIdx = -1;
    for (let i = 0; i < Math.min(15, sheetArr.length); i++) {
        const row = sheetArr[i];
        if (Array.isArray(row) && row.some(c => c !== null && String(c).trim().toLowerCase() === 'serial no.')) {
            headerIdx = i;
            break;
        }
    }
    if (headerIdx === -1) return;

    const headers = sheetArr[headerIdx];
    const colIdx = {};
    const posColIdx = new Array(MAX_POS).fill(-1);

    headers.forEach((h, idx) => {
        if (h === null || h === undefined) return;
        const key = String(h).trim().toLowerCase();
        colIdx[key] = idx;
        const posMatch = key.match(/^tt\s*pos(\d+)$/);
        if (posMatch) {
            const p = parseInt(posMatch[1], 10) - 1;
            if (p >= 0 && p < MAX_POS) posColIdx[p] = idx;
        }
    });

    const getCol = (...candidates) => {
        for (const c of candidates) {
            if (colIdx[c] !== undefined) return colIdx[c];
        }
        return -1;
    };

    const cSerial = getCol('serial no.');
    const cStart = getCol('start time');
    const cEnd = getCol('end time');
    const cModel = getCol('model');
    const cPartNo = getCol('part no.');
    const cPartName = getCol('part no. | name');
    const cLine = getCol('line');
    const cTotalTT = getCol('total tt');
    const cCtActual = getCol('ct actual');
    const cGap = getCol('gap');
    const cOutlier = getCol('outlier');
    const cMedianCT = getCol('median ct final');
    const cStatusMedian = Object.keys(colIdx).find(k => k.startsWith('status median')) ? colIdx[Object.keys(colIdx).find(k => k.startsWith('status median'))] : -1;
    const cActualPos = getCol('actual pos');
    const cSumPos = getCol('∑ pos');
    const cApplying = getCol('applying');
    const cRunForm = getCol('run form');
    const cNlStatus = getCol('newline status');

    if (cSerial === -1 || cCtActual === -1) return;

    nlData = [];
    _nlRendered = false;

    for (let i = headerIdx + 1; i < sheetArr.length; i++) {
        const r = sheetArr[i];
        if (!Array.isArray(r) || r[cSerial] === null || r[cSerial] === undefined) continue;
        const serial = String(r[cSerial]).trim();
        if (!serial || serial === 'null' || serial.toLowerCase() === 'serial no.') continue;

        const startDate = cStart >= 0 ? parseExcelDate(r[cStart]) : null;
        const endDate = cEnd >= 0 ? parseExcelDate(r[cEnd]) : null;
        const applyDate = cApplying >= 0 ? parseExcelDate(r[cApplying]) : null;

        const posTTs = [];
        for (let p = 0; p < MAX_POS; p++) {
            const pIdx = posColIdx[p];
            posTTs.push(pIdx >= 0 ? parseNumeric(r[pIdx]) : 0);
        }

        nlData.push({
            serial,
            startDate,
            endDate,
            model: cModel >= 0 && r[cModel] != null ? String(r[cModel]).trim() : '',
            partNo: cPartNo >= 0 && r[cPartNo] != null ? String(r[cPartNo]).trim() : '',
            partNoName: cPartName >= 0 && r[cPartName] != null ? String(r[cPartName]).trim() : '',
            line: cLine >= 0 && r[cLine] != null ? String(r[cLine]).trim() : '',
            totalTT: cTotalTT >= 0 ? parseNumeric(r[cTotalTT]) : 0,
            ctActual: parseNumeric(r[cCtActual]),
            gap: cGap >= 0 ? parseNumeric(r[cGap]) : 0,
            outlier: cOutlier >= 0 && r[cOutlier] != null ? String(r[cOutlier]).trim() : '',
            medianCT: cMedianCT >= 0 ? parseNumeric(r[cMedianCT]) : 0,
            statusMedian: cStatusMedian >= 0 && r[cStatusMedian] != null ? String(r[cStatusMedian]).trim() : '',
            actualPos: cActualPos >= 0 ? (parseInt(r[cActualPos], 10) || 0) : 0,
            sumPos: cSumPos >= 0 ? (parseInt(r[cSumPos], 10) || 0) : 0,
            runForm: cRunForm >= 0 && r[cRunForm] != null ? String(r[cRunForm]).trim() : '',
            newlineStatus: cNlStatus >= 0 && r[cNlStatus] != null ? String(r[cNlStatus]).trim() : '',
            applyDate,
            posTTs
        });
    }

    console.log(`[Newline] Parsed ${nlData.length} rows from CT sheet`);
}

// ============================================================
// 2. Tab switching logic
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.tab-btn').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const target = e.target.closest('button');
            if (!target || target.disabled) return;

            const viewId = target.getAttribute('data-target');
            if (typeof activateTab === 'function') {
                activateTab(viewId);
            }

            if (viewId === 'newline-view' && nlData.length > 0) {
                renderNewlineDashboard();
            }
        });
    });
});

// ============================================================
// 3. Render the full Newline Dashboard
// ============================================================
function renderNewlineDashboard() {
    if (_nlRendered) return;
    _nlRendered = true;

    // --- Filter valid data ---
    const valid = nlData.filter(d => d.outlier === 'Within' && d.statusMedian === 'Within');
    const batch = valid.filter(d => d.runForm === 'Batch');
    const newline = valid.filter(d => d.runForm === 'Newline');
    const newlineOK = newline.filter(d => d.newlineStatus === 'OK');
    const newlineErr = newline.filter(d => d.newlineStatus === 'Error');

    // --- KPIs ---
    const totalSerial = nlData.length;
    const validCount = valid.length;
    const medianCTs = valid.map(d => d.ctActual).sort((a, b) => a - b);
    let medianCT = 0;
    if (medianCTs.length > 0) {
        const mid = Math.floor(medianCTs.length / 2);
        medianCT = medianCTs.length % 2 === 0 ? (medianCTs[mid - 1] + medianCTs[mid]) / 2 : medianCTs[mid];
    }
    const batchAvg = batch.length > 0 ? batch.reduce((s, d) => s + d.ctActual, 0) / batch.length : 0;
    const nlAvg = newlineOK.length > 0 ? newlineOK.reduce((s, d) => s + d.ctActual, 0) / newlineOK.length : 0;
    const reduction = batchAvg > 0 ? ((batchAvg - nlAvg) / batchAvg * 100) : 0;
    const nlRate = totalSerial > 0 ? (nlData.filter(d => d.runForm === 'Newline').length / totalSerial * 100) : 0;

    setText('nl-total', totalSerial.toLocaleString());
    setText('nl-valid', validCount.toLocaleString());
    setText('nl-median', medianCT.toFixed(1) + ' min');
    const redEl = document.getElementById('nl-reduction');
    if (redEl) {
        redEl.textContent = reduction.toFixed(1) + '%';
        redEl.style.color = reduction > 0 ? '#10b981' : '#ef4444';
    }
    setText('nl-adoption', nlRate.toFixed(1) + '%');

    // --- Charts ---
    renderCompareChart(valid);
    renderQualityChart(newlineOK.length, newlineErr.length);
    renderTrendChart();
    renderGapChart(valid);
    renderPosChart(newline);
    renderSummaryTable();
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

// ============================================================
// 4. Chart: Batch vs Newline by Model (Horizontal Bar)
// ============================================================
function renderCompareChart(valid) {
    destroyChart('compare');
    const ctx = document.getElementById('nl-compare-chart');
    if (!ctx) return;

    const models = {};
    valid.forEach(d => {
        const name = d.model || d.partNoName || 'Unknown';
        if (!models[name]) models[name] = { bS: 0, bC: 0, nS: 0, nC: 0 };
        if (d.runForm === 'Batch') { models[name].bS += d.ctActual; models[name].bC++; }
        else if (d.runForm === 'Newline' && d.newlineStatus === 'OK') { models[name].nS += d.ctActual; models[name].nC++; }
    });

    let pairs = Object.entries(models).filter(([, v]) => v.bC > 0 && v.nC > 0);
    if (pairs.length === 0) {
        pairs = Object.entries(models).filter(([, v]) => v.bC > 0 || v.nC > 0);
    }

    const entries = pairs
        .map(([k, v]) => ({
            model: k,
            batchAvg: v.bC > 0 ? Number((v.bS / v.bC).toFixed(1)) : null,
            nlAvg: v.nC > 0 ? Number((v.nS / v.nC).toFixed(1)) : null
        }))
        .sort((a, b) => (b.batchAvg || 0) - (a.batchAvg || 0))
        .slice(0, 15);

    nlCharts.compare = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: entries.map(e => e.model.length > 20 ? e.model.substring(0, 20) + '…' : e.model),
            datasets: [
                { label: 'Batch Avg CT', data: entries.map(e => e.batchAvg), backgroundColor: 'rgba(148,163,184,0.7)', borderRadius: 4 },
                { label: 'Newline Avg CT', data: entries.map(e => e.nlAvg), backgroundColor: 'rgba(56,189,248,0.8)', borderRadius: 4 }
            ]
        },
        options: {
            ...baseOpts(),
            indexAxis: 'y',
            plugins: { legend: { labels: { color: chartColors.text } } }
        }
    });
}

// ============================================================
// 5. Chart: Newline Quality (Donut)
// ============================================================
function renderQualityChart(okCount, errCount) {
    destroyChart('quality');
    const ctx = document.getElementById('nl-quality-chart');
    if (!ctx) return;

    nlCharts.quality = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['OK (Đủ vị trí)', 'Error (Thiếu vị trí)'],
            datasets: [{ data: [okCount, errCount], backgroundColor: ['#10b981', '#ef4444'], borderWidth: 0, cutout: '65%' }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, animation: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: chartColors.text, padding: 16, font: { size: 13 } } },
                tooltip: {
                    callbacks: {
                        label: (ctx) => {
                            const total = okCount + errCount;
                            const pct = total > 0 ? (ctx.raw / total * 100).toFixed(1) : 0;
                            return `${ctx.label}: ${ctx.raw.toLocaleString()} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

// ============================================================
// 6. Chart: Monthly Trend (Stacked Bar by Production Start Month)
// ============================================================
function renderTrendChart() {
    destroyChart('trend');
    const ctx = document.getElementById('nl-trend-chart');
    if (!ctx) return;

    const months = {};
    nlData.forEach(d => {
        const refDate = (d.startDate && !isNaN(d.startDate.getTime())) ? d.startDate : d.applyDate;
        if (!refDate || isNaN(refDate.getTime())) return;
        const key = refDate.getFullYear() + '-' + String(refDate.getMonth() + 1).padStart(2, '0');
        if (!months[key]) months[key] = { batch: 0, newline: 0 };
        if (d.runForm === 'Batch') months[key].batch++;
        else if (d.runForm === 'Newline') months[key].newline++;
    });

    const sorted = Object.keys(months).sort();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const labels = sorted.map(k => { const [y, m] = k.split('-'); return monthNames[parseInt(m, 10) - 1] + ' ' + y.slice(2); });

    const opts = baseOpts();
    nlCharts.trend = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: 'Batch', data: sorted.map(k => months[k].batch), backgroundColor: 'rgba(148,163,184,0.6)', borderRadius: 3 },
                { label: 'Newline', data: sorted.map(k => months[k].newline), backgroundColor: 'rgba(56,189,248,0.8)', borderRadius: 3 }
            ]
        },
        options: {
            ...opts,
            scales: {
                x: { ...opts.scales.x, stacked: true },
                y: { ...opts.scales.y, stacked: true }
            }
        }
    });
}

// ============================================================
// 7. Chart: GAP Analysis (Horizontal Bar by category)
// ============================================================
function renderGapChart(valid) {
    destroyChart('gap');
    const ctx = document.getElementById('nl-gap-chart');
    if (!ctx) return;

    const buckets = [
        { label: 'GAP < −20', color: '#475569', count: 0, match: g => g < -20 },
        { label: 'Quên MES (−20~−5)', color: '#64748b', count: 0, match: g => g >= -20 && g < -5 },
        { label: 'Nhanh hơn (−5~0)', color: '#10b981', count: 0, match: g => g >= -5 && g < 0 },
        { label: 'Khớp chuẩn (0)', color: '#38bdf8', count: 0, match: g => g === 0 },
        { label: 'Chậm nhẹ (0~15)', color: '#f59e0b', count: 0, match: g => g > 0 && g < 15 },
        { label: 'Quên nghỉ (15~40)', color: '#f97316', count: 0, match: g => g >= 15 && g < 40 },
        { label: 'Quên ăn trưa (40~100)', color: '#ef4444', count: 0, match: g => g >= 40 && g < 100 },
        { label: 'Quên tan ca (≥100)', color: '#7f1d1d', count: 0, match: g => g >= 100 }
    ];

    valid.forEach(d => {
        const g = d.gap;
        for (const b of buckets) {
            if (b.match(g)) { b.count++; break; }
        }
    });

    const visible = buckets.filter((b, idx) => idx !== 0 || b.count > 0);

    nlCharts.gap = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: visible.map(b => b.label),
            datasets: [{ data: visible.map(b => b.count), backgroundColor: visible.map(b => b.color), borderRadius: 4 }]
        },
        options: { ...baseOpts(), indexAxis: 'y', plugins: { legend: { display: false } } }
    });
}

// ============================================================
// 8. Chart: Position TT Stability (Overlaid Avg Bar + ± Std Dev Band)
// ============================================================
function renderPosChart(newlineRows) {
    destroyChart('pos');
    const ctx = document.getElementById('nl-pos-chart');
    if (!ctx) return;

    const posStats = Array.from({ length: MAX_POS }, () => []);
    newlineRows.forEach(d => {
        if (d.outlier !== 'Within') return;
        d.posTTs.forEach((tt, idx) => {
            if (tt > 0 && tt < 200) posStats[idx].push(tt);
        });
    });

    const labels = [];
    const avgData = [];
    const stdData = [];
    const counts = [];

    posStats.forEach((arr, idx) => {
        if (arr.length < 3) return;
        const avg = arr.reduce((s, v) => s + v, 0) / arr.length;
        const variance = arr.reduce((s, v) => s + Math.pow(v - avg, 2), 0) / arr.length;
        const std = Math.sqrt(variance);
        labels.push('Pos ' + (idx + 1));
        avgData.push(Number(avg.toFixed(2)));
        stdData.push(Number(std.toFixed(2)));
        counts.push(arr.length);
    });

    const errorBars = avgData.map((avg, i) => [
        Number(Math.max(0, avg - stdData[i]).toFixed(2)),
        Number((avg + stdData[i]).toFixed(2))
    ]);

    nlCharts.pos = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Avg TT (min)',
                    data: avgData,
                    backgroundColor: 'rgba(6,182,212,0.7)',
                    borderRadius: 4,
                    barPercentage: 0.55,
                    grouped: false,
                    order: 2
                },
                {
                    label: '± Std Dev',
                    type: 'bar',
                    data: errorBars,
                    backgroundColor: 'rgba(251,146,60,0.35)',
                    borderColor: 'rgba(251,146,60,0.85)',
                    borderWidth: 1.5,
                    barPercentage: 0.28,
                    grouped: false,
                    order: 1
                }
            ]
        },
        options: {
            ...baseOpts(),
            plugins: {
                legend: { labels: { color: chartColors.text } },
                tooltip: {
                    callbacks: {
                        afterBody: (items) => {
                            const i = items[0]?.dataIndex;
                            return i !== undefined ? [`Samples: ${counts[i].toLocaleString()}`, `Std Dev: ±${stdData[i].toFixed(2)} min`] : [];
                        }
                    }
                }
            }
        }
    });
}

// ============================================================
// 9. Summary Table from Compare sheet or computed data
// ============================================================
function renderSummaryTable() {
    const tbody = document.querySelector('#nl-summary-table tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (window._compareData && window._compareData.length > 5) {
        const cData = window._compareData;
        let hIdx = -1;
        for (let i = 0; i < Math.min(10, cData.length); i++) {
            if (Array.isArray(cData[i]) && cData[i].some(c => c !== null && String(c).includes('Part No.'))) {
                hIdx = i;
                break;
            }
        }
        if (hIdx === -1) return;

        const hdrs = cData[hIdx];
        const cmap = {};
        hdrs.forEach((h, idx) => {
            if (h !== null && h !== undefined) cmap[String(h).trim().toLowerCase()] = idx;
        });

        const cMonth = cmap['month'] ?? -1;
        const cPart = cmap['part no.'] ?? 1;
        const cName = cmap['part no. | name'] ?? (cPart + 1);
        const cBatchAvg = cmap['batch avg ct'] ?? (cName + 1);
        const cNlAvg = cmap['newline avg ct'] ?? (cBatchAvg + 1);
        const cRed = cmap['ct reduction'] ?? (cNlAvg + 1);
        const cRedPct = cmap['ct reduction %'] ?? (cRed + 1);
        const cSBatch = cmap['sample batch'] ?? (cRedPct + 1);
        const cSNl = cmap['sample newline'] ?? (cSBatch + 1);

        for (let i = hIdx + 1; i < cData.length; i++) {
            const r = cData[i];
            if (!Array.isArray(r) || !r[cPart]) continue;

            let monthStr = '—';
            if (cMonth >= 0 && r[cMonth]) {
                const md = parseExcelDate(r[cMonth]);
                if (md) {
                    monthStr = md.getFullYear() + '-' + String(md.getMonth() + 1).padStart(2, '0');
                } else {
                    monthStr = String(r[cMonth]).trim();
                }
            }

            const partNo = String(r[cPart] || '').trim();
            const rawName = String(r[cName] || '').trim();
            const name = rawName.includes(' | ') ? rawName.split(' | ').pop() : rawName;
            const batchAvg = parseNumeric(r[cBatchAvg]);
            const nlAvg = parseNumeric(r[cNlAvg]);
            const reduction = parseNumeric(r[cRed]);
            const reductionPct = parseNumeric(r[cRedPct]);
            const sBatch = parseInt(r[cSBatch], 10) || 0;
            const sNl = parseInt(r[cSNl], 10) || 0;
            const isGood = reduction > 0;

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escapeHtml(monthStr)}</td>
                <td style="font-family:monospace;">${escapeHtml(partNo)}</td>
                <td>${escapeHtml(name)}</td>
                <td>${batchAvg.toFixed(1)}</td>
                <td>${nlAvg.toFixed(1)}</td>
                <td style="color:${isGood ? '#10b981' : '#ef4444'}">${isGood ? '↓ ' : '↑ '}${Math.abs(reduction).toFixed(1)}</td>
                <td style="font-weight:600; color:${isGood ? '#10b981' : '#ef4444'}">${isGood ? '+' : ''}${(reductionPct * 100).toFixed(1)}%</td>
                <td>${sBatch.toLocaleString()}</td>
                <td>${sNl.toLocaleString()}</td>
                <td><span style="padding:2px 8px; border-radius:4px; font-size:0.75rem; font-weight:600; background:${isGood ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)'}; color:${isGood ? '#10b981' : '#ef4444'}">${isGood ? '✓ Improved' : '✗ Worse'}</span></td>
            `;
            tbody.appendChild(tr);
        }
    } else {
        const parts = {};
        nlData.filter(d => d.outlier === 'Within' && d.statusMedian === 'Within').forEach(d => {
            if (!parts[d.partNo]) parts[d.partNo] = { name: d.model, bS: 0, bC: 0, nS: 0, nC: 0 };
            if (d.runForm === 'Batch') { parts[d.partNo].bS += d.ctActual; parts[d.partNo].bC++; }
            else if (d.runForm === 'Newline' && d.newlineStatus === 'OK') { parts[d.partNo].nS += d.ctActual; parts[d.partNo].nC++; }
        });

        Object.entries(parts)
            .filter(([, v]) => v.bC > 0 && v.nC > 0)
            .sort((a, b) => (b[1].bS / b[1].bC) - (a[1].bS / a[1].bC))
            .forEach(([partNo, v]) => {
                const bAvg = v.bS / v.bC;
                const nAvg = v.nS / v.nC;
                const red = bAvg - nAvg;
                const pct = bAvg > 0 ? red / bAvg : 0;
                const isGood = red > 0;
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>All</td>
                    <td style="font-family:monospace;">${escapeHtml(partNo)}</td>
                    <td>${escapeHtml(v.name)}</td>
                    <td>${bAvg.toFixed(1)}</td>
                    <td>${nAvg.toFixed(1)}</td>
                    <td style="color:${isGood ? '#10b981' : '#ef4444'}">${isGood ? '↓ ' : '↑ '}${Math.abs(red).toFixed(1)}</td>
                    <td style="font-weight:600; color:${isGood ? '#10b981' : '#ef4444'}">${isGood ? '+' : ''}${(pct * 100).toFixed(1)}%</td>
                    <td>${v.bC.toLocaleString()}</td>
                    <td>${v.nC.toLocaleString()}</td>
                    <td><span style="padding:2px 8px; border-radius:4px; font-size:0.75rem; font-weight:600; background:${isGood ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)'}; color:${isGood ? '#10b981' : '#ef4444'}">${isGood ? '✓ Improved' : '✗ Worse'}</span></td>
                `;
                tbody.appendChild(tr);
            });
    }
}

// ============================================================
// Helpers
// ============================================================
function baseOpts() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { labels: { color: chartColors.text } } },
        scales: {
            x: { grid: { color: chartColors.grid }, ticks: { color: chartColors.text, maxRotation: 45 } },
            y: { grid: { color: chartColors.grid }, ticks: { color: chartColors.text } }
        }
    };
}

function destroyChart(key) {
    if (nlCharts[key]) { nlCharts[key].destroy(); nlCharts[key] = null; }
}
