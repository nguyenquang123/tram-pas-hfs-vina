// Chart Instances
let modelChartInstance = null;
let lobChartInstance = null;
let stabilityChartInstance = null;
let comparisonChartInstance = null;
let fatigueChartInstance = null;
let boxplotChartInstance = null;
let histogramChartInstance = null;
let scatterChartInstance = null;
let controlChartInstance = null;
let paretoChartInstance = null;

// Global Data
let rawData = [];
let currentFilteredData = [];
let currentCleanData = [];
let _stdNeedsRefresh = false;

// Shared Parsing & Safety Utilities
function parseNumeric(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    let s = String(val).trim();
    if (!s || s === 'null' || s === 'undefined' || s === 'NaN') return 0;
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') < s.lastIndexOf('.')) {
            s = s.replace(/,/g, '');
        } else {
            s = s.replace(/\./g, '').replace(',', '.');
        }
    } else if (s.includes(',')) {
        const commaCount = (s.match(/,/g) || []).length;
        s = commaCount > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
    }
    const num = parseFloat(s);
    return Number.isFinite(num) ? num : 0;
}

function parseExcelDate(val) {
    if (!val) return null;
    if (val instanceof Date) {
        return isNaN(val.getTime()) ? null : val;
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
        const utc = new Date(Math.round((val - 25569) * 86400 * 1000));
        return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(),
            utc.getUTCHours(), utc.getUTCMinutes(), utc.getUTCSeconds());
    }
    if (typeof val === 'string') {
        const s = val.trim();
        if (!s || s === 'null') return null;
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?/);
        if (m) {
            const ms = m[7] ? Number(m[7].padEnd(3, '0')) : 0;
            return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
                Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0), ms);
        }
        const d = new Date(s);
        return isNaN(d.getTime()) ? null : d;
    }
    return null;
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function downsampleIndices(len, maxPoints, mustKeepFn) {
    if (len <= maxPoints) return Array.from({ length: len }, (_, i) => i);
    const keep = new Set([0, len - 1]);
    const step = (len - 1) / (maxPoints - 1);
    for (let i = 0; i < maxPoints; i++) {
        keep.add(Math.round(i * step));
    }
    if (mustKeepFn) {
        for (let i = 0; i < len; i++) {
            if (mustKeepFn(i)) keep.add(i);
        }
    }
    return Array.from(keep).sort((a, b) => a - b);
}

// i18n Translations
const translations = {
    vi: {
        app_title: "ATM Production Analytics",
        export_btn: "Xuất Báo Cáo",
        reset_btn: "Reset Data",
        upload_title: "Upload Production Data",
        upload_desc: "Drag and drop your Excel file (.xlsx) here or click to browse.",
        browse_btn: "Browse File",
        overview_title: "Tổng Quan Sản Lượng Theo Model",
        overview_desc: "Production volume by product code (Mã Sản Phẩm)",
        filter_congdoan: "Công đoạn:",
        filter_line: "Line:",
        filter_masp: "Mã sản phẩm:",
        filter_itemcode: "Tên Model (ITEMCODE):",
        kpi_total: "Total Serials",
        kpi_cycle: "Avg Cycle Time",
        kpi_takt: "Avg Takt Time (LOB)",
        kpi_st: "Avg Standard Time",
        kpi_eff: "Efficiency Rate",
        lob_title: "Line of Balance (LOB)",
        lob_desc: "Average cycle time per workstation",
        stability_title: "Production Stability",
        stability_desc: "Trackout volume by hour of day",
        comparison_title: "Cycle Time vs Total Working Time",
        comparison_desc: "Comparing performance across serials",
        fatigue_title: "Xu Hướng Theo Ca (Fatigue Trend)",
        fatigue_desc: "Cycle Time Tracking over Shift",
        adv_lob_title: "Line of Balance (LOB) - Variation Box Plot",
        adv_lob_desc: "Phân bố thời gian thao tác từng vị trí (Min, Q1, Median, Q3, Max)",
        adv_stability_title: "Process Capability (Histogram)",
        adv_stability_desc: "Tần suất phân phối Cycle Time",
        adv_comparison_title: "Cycle Time vs Standard Time (Scatter)",
        adv_comparison_desc: "Phân tích tương quan giữa kế hoạch và thực tế",
        adv_fatigue_title: "Xu Hướng Thời Gian (X-bar Control Chart)",
        adv_fatigue_desc: "Biến thiên Cycle Time với giới hạn UCL/LCL",
        adv_pareto_title: "Sản Lượng Theo Line (Pareto Chart)",
        adv_pareto_desc: "Quy tắc 80/20 sản lượng các chuyền",
        advanced_analysis_title: "Phân Tích Nâng Cao Six Sigma",
        advanced_analysis_desc: "(Đã tự động loại bỏ các dữ liệu dị biệt - Outliers)",
        fastest_title: "Top 10 Nhanh Nhất",
        th_rank: "Hạng",
        th_worker: "Công Nhân",
        th_sp: "SP",
        th_takt: "Avg Takt",
        slowest_title: "Top 10 Chậm Nhất",
        outliers_title: "Các SP Bất Thường (Outliers)",
        outliers_desc: "Vượt ngưỡng thống kê IQR (Tukey's Fences)",
        th_serial: "Serial",
        th_st: "ST",
        th_actual: "Thực Tế",
        th_status: "Trạng Thái",
        opt_all: "Tất cả",
        chart_prod: "Sản lượng",
        chart_avg_time: "Thời gian TB (phút)",
        chart_avg_takt: "Takt Time trung bình",
        chart_trackout: "Sản phẩm xuất xưởng",
        chart_cycle: "Cycle Time",
        chart_st: "Standard Time (ST)",
        chart_ma: "Trung bình động (5)",
        alert_no_data: "File không hợp lệ hoặc không có dữ liệu.",
        no_outliers: "Không phát hiện bất thường",
        status_over: "Vượt",
        position: "Vị trí"
    },
    ko: {
        app_title: "ATM 생산 분석",
        export_btn: "보고서 내보내기",
        reset_btn: "데이터 초기화",
        upload_title: "생산 데이터 업로드",
        upload_desc: "Excel 파일(.xlsx)을 드래그 앤 드롭하거나 클릭하여 찾아보세요.",
        browse_btn: "파일 찾아보기",
        overview_title: "모델별 생산량 개요",
        overview_desc: "제품 코드별 생산량",
        filter_congdoan: "공정:",
        filter_line: "라인:",
        filter_masp: "제품 코드:",
        filter_itemcode: "모델명 (ITEMCODE):",
        kpi_total: "총 생산량",
        kpi_cycle: "평균 사이클 타임",
        kpi_takt: "평균 택트 타임",
        kpi_st: "평균 표준 시간",
        kpi_eff: "효율성",
        lob_title: "라인 밸런스 (LOB)",
        lob_desc: "작업장별 평균 사이클 타임",
        stability_title: "생산 안정성",
        stability_desc: "시간대별 트랙아웃 물량",
        comparison_title: "사이클 타임 대비 총 작업 시간",
        comparison_desc: "제품별 실적 비교",
        fatigue_title: "교대조별 작업 추이 (피로도 추세)",
        fatigue_desc: "교대조 내 사이클 타임 추적",
        adv_lob_title: "라인 밸런스 - 산포 박스 플롯",
        adv_lob_desc: "위치별 작업 시간 분포 (Min, Q1, Median, Q3, Max)",
        adv_stability_title: "공정 능력 (히스토그램)",
        adv_stability_desc: "사이클 타임 빈도 분포",
        adv_comparison_title: "사이클 타임 대 표준 시간 (산점도)",
        adv_comparison_desc: "계획과 실제 간의 상관관계 분석",
        adv_fatigue_title: "시간 추이 (X-bar 관리도)",
        adv_fatigue_desc: "사이클 타임 변동 및 UCL/LCL 한계선",
        adv_pareto_title: "라인별 생산량 (파레토 차트)",
        adv_pareto_desc: "라인별 생산량 80/20 규칙",
        advanced_analysis_title: "식스 시그마 고급 분석",
        advanced_analysis_desc: "(이상치 데이터는 자동으로 제외되었습니다)",
        fastest_title: "가장 빠른 Top 10",
        th_rank: "순위",
        th_worker: "작업자",
        th_sp: "수량",
        th_takt: "평균 택트",
        slowest_title: "가장 느린 Top 10",
        outliers_title: "비정상 제품 (이상치)",
        outliers_desc: "통계적 임계값(IQR) 초과",
        th_serial: "시리얼",
        th_st: "표준 시간",
        th_actual: "실제 시간",
        th_status: "상태",
        opt_all: "전체",
        chart_prod: "생산량",
        chart_avg_time: "평균 시간 (분)",
        chart_avg_takt: "평균 택트 타임",
        chart_trackout: "트랙아웃 수량",
        chart_cycle: "사이클 타임",
        chart_st: "표준 시간 (ST)",
        chart_ma: "이동 평균 (5)",
        alert_no_data: "잘못된 파일이거나 데이터가 없습니다.",
        no_outliers: "이상 없음",
        status_over: "초과",
        position: "위치"
    }
};

let currentLang = 'vi';
function t(key) { return translations[currentLang][key] || key; }

// DOM Elements
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const uploadView = document.getElementById('upload-view');
const dashboardView = document.getElementById('dashboard-view');
const resetBtn = document.getElementById('reset-btn');
const exportDropdown = document.getElementById('export-dropdown');
const exportToggleBtn = document.getElementById('export-toggle-btn');
const btnPdf = document.getElementById('export-pdf');
const btnExcel = document.getElementById('export-excel');
const btnWord = document.getElementById('export-word');
const btnPpt = document.getElementById('export-ppt');
const langSwitch = document.getElementById('lang-switch');
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');

themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('light-theme');
    const isLight = document.body.classList.contains('light-theme');

    themeIcon.className = isLight ? 'ph ph-moon' : 'ph ph-sun';

    // Update chart text and grid colors
    chartColors.text = isLight ? '#64748b' : '#94a3b8';
    chartColors.grid = isLight ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.1)';
    chartColors.subGrid = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)';
    chartColors.mutedLine = isLight ? 'rgba(100, 116, 139, 0.35)' : 'rgba(255, 255, 255, 0.25)';
    chartColors.mutedFill = isLight ? 'rgba(100, 116, 139, 0.1)' : 'rgba(255, 255, 255, 0.08)';

    commonOptions.color = chartColors.text;
    commonOptions.plugins.legend.labels.color = chartColors.text;
    commonOptions.scales.x.grid.color = chartColors.grid;
    commonOptions.scales.x.ticks.color = chartColors.text;
    commonOptions.scales.y.grid.color = chartColors.grid;
    commonOptions.scales.y.ticks.color = chartColors.text;

    if (rawData.length > 0) {
        if (dashboardView.style.display !== 'none') {
            _stdNeedsRefresh = false;
            renderGlobalOverview();
            applyFilters(false);
        } else {
            _stdNeedsRefresh = true;
        }
    }
    if (typeof refreshNewlineDashboard === 'function') {
        refreshNewlineDashboard();
    }
});

langSwitch.addEventListener('change', (e) => {
    currentLang = e.target.value;
    updateLanguageUI();
    if (rawData.length > 0) {
        const currCongDoan = filterCongDoan.value;
        const currLine = filterLine.value;
        const currMaSP = filterMaSP.value;
        const currItemCode = filterItemCode.value;

        populateFilters();

        filterCongDoan.value = currCongDoan;
        filterLine.value = currLine;
        filterMaSP.value = currMaSP;
        filterItemCode.value = currItemCode;

        if (dashboardView.style.display !== 'none') {
            _stdNeedsRefresh = false;
            renderGlobalOverview();
            applyFilters(false);
        } else {
            _stdNeedsRefresh = true;
        }
    }
});

function updateLanguageUI() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[currentLang][key]) {
            el.textContent = translations[currentLang][key];
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    updateLanguageUI();
});

// Filter Elements
const filterCongDoan = document.getElementById('filter-cong-doan');
const filterLine = document.getElementById('filter-line');
const filterMaSP = document.getElementById('filter-ma-sp');
const filterItemCode = document.getElementById('filter-itemcode');

[filterCongDoan, filterLine, filterMaSP, filterItemCode].forEach(el => {
    el.addEventListener('change', () => applyFilters(false));
});

// Chart Colors
const chartColors = {
    primary: 'rgba(59, 130, 246, 0.8)',
    primaryBorder: 'rgba(59, 130, 246, 1)',
    accent1: 'rgba(139, 92, 246, 0.8)',
    accent1Border: 'rgba(139, 92, 246, 1)',
    accent2: 'rgba(16, 185, 129, 0.8)',
    accent2Border: 'rgba(16, 185, 129, 1)',
    accent3: 'rgba(245, 158, 11, 0.9)',
    success: '#10b981',
    danger: 'rgba(239, 68, 68, 0.8)',
    dangerBorder: 'rgba(239, 68, 68, 1)',
    grid: 'rgba(255, 255, 255, 0.1)',
    subGrid: 'rgba(255, 255, 255, 0.05)',
    mutedLine: 'rgba(255, 255, 255, 0.25)',
    mutedFill: 'rgba(255, 255, 255, 0.08)',
    text: '#94a3b8'
};

// Common Chart Options
const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false, // Tắt hiệu ứng để chống lag với dữ liệu lớn
    elements: {
        point: {
            radius: 0, // Không vẽ chấm tròn mặc định để tối ưu RAM
            hitRadius: 10,
            hoverRadius: 4
        },
        line: {
            tension: 0 // Tắt đường cong bezier để vẽ nhanh hơn
        }
    },
    color: chartColors.text,
    plugins: {
        legend: {
            labels: { color: chartColors.text }
        }
    },
    scales: {
        x: {
            grid: { color: chartColors.grid },
            ticks: { color: chartColors.text }
        },
        y: {
            grid: { color: chartColors.grid },
            ticks: { color: chartColors.text }
        }
    }
};

// Event Listeners
const uploadCard = document.querySelector('.upload-card');

function extractDroppedFile(dt) {
    if (!dt) return null;
    if (dt.files && dt.files.length > 0) return dt.files[0];
    if (dt.items && dt.items.length > 0) {
        for (let i = 0; i < dt.items.length; i++) {
            if (dt.items[i].kind === 'file') {
                const f = dt.items[i].getAsFile();
                if (f) return f;
            }
        }
    }
    return null;
}

function setDropHighlight(active) {
    if (dropZone) dropZone.classList.toggle('dragover', active);
    if (uploadCard) uploadCard.classList.toggle('dragover', active);
}

// Click anywhere inside the dashed upload box to open the file dialog
dropZone.addEventListener('click', (e) => {
    if (!e.target.closest('button')) {
        fileInput.click();
    }
});

['dragenter', 'dragover'].forEach(evtName => {
    window.addEventListener(evtName, (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        if (uploadView && uploadView.style.display !== 'none') {
            setDropHighlight(true);
        }
    });
});

window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget && (!e.clientX && !e.clientY)) {
        setDropHighlight(false);
    }
});

dropZone.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget || !dropZone.contains(e.relatedTarget)) {
        dropZone.classList.remove('dragover');
    }
});

window.addEventListener('drop', (e) => {
    e.preventDefault();
    setDropHighlight(false);
    const file = extractDroppedFile(e.dataTransfer);
    if (file) {
        handleFile(file);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length) {
        const picked = e.target.files[0];
        fileInput.value = '';
        handleFile(picked);
    }
});

function destroyFilteredCharts() {
    [
        [lobChartInstance, v => lobChartInstance = v],
        [stabilityChartInstance, v => stabilityChartInstance = v],
        [comparisonChartInstance, v => comparisonChartInstance = v],
        [fatigueChartInstance, v => fatigueChartInstance = v],
        [boxplotChartInstance, v => boxplotChartInstance = v],
        [histogramChartInstance, v => histogramChartInstance = v],
        [scatterChartInstance, v => scatterChartInstance = v],
        [controlChartInstance, v => controlChartInstance = v],
        [paretoChartInstance, v => paretoChartInstance = v]
    ].forEach(([inst, setter]) => {
        if (inst) { inst.destroy(); setter(null); }
    });
}

function resetAllAppState() {
    rawData = [];
    currentFilteredData = [];
    currentCleanData = [];
    if (modelChartInstance) { modelChartInstance.destroy(); modelChartInstance = null; }
    destroyFilteredCharts();
    if (typeof resetNewlineState === 'function') {
        resetNewlineState();
    } else {
        if (typeof nlData !== 'undefined') nlData = [];
        if (typeof _nlRendered !== 'undefined') _nlRendered = false;
        window._compareData = null;
    }
}

resetBtn.addEventListener('click', () => {
    resetAllAppState();
    dashboardView.style.display = 'none';
    const nlView = document.getElementById('newline-view');
    if (nlView) nlView.style.display = 'none';
    uploadView.style.display = 'block';
    resetBtn.style.display = 'none';
    exportDropdown.style.display = 'none';
    const mainTabs = document.getElementById('main-tabs');
    if (mainTabs) mainTabs.style.display = 'none';
    fileInput.value = '';
});

exportToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    exportDropdown.classList.toggle('active');
});

document.addEventListener('click', (e) => {
    if (exportDropdown && !exportDropdown.contains(e.target)) {
        exportDropdown.classList.remove('active');
    }
});

btnPdf.addEventListener('click', () => {
    exportDropdown.classList.remove('active');
    window.print();
});

btnExcel.addEventListener('click', () => {
    exportDropdown.classList.remove('active');
    exportToExcel();
});

btnWord.addEventListener('click', () => {
    exportDropdown.classList.remove('active');
    exportToWord();
});

btnPpt.addEventListener('click', () => {
    exportDropdown.classList.remove('active');
    exportToPPT();
});

function getExportChartList() {
    const list = [
        { title: t('overview_title'), inst: modelChartInstance },
        { title: t('lob_title'), inst: lobChartInstance },
        { title: t('stability_title'), inst: stabilityChartInstance },
        { title: t('fatigue_title'), inst: fatigueChartInstance },
        { title: t('comparison_title'), inst: comparisonChartInstance },
        { title: t('adv_pareto_title'), inst: paretoChartInstance },
        { title: t('adv_lob_title'), inst: boxplotChartInstance },
        { title: t('adv_stability_title'), inst: histogramChartInstance },
        { title: t('adv_comparison_title'), inst: scatterChartInstance },
        { title: t('adv_fatigue_title'), inst: controlChartInstance }
    ];
    if (typeof nlCharts !== 'undefined' && nlCharts) {
        list.push(
            { title: 'Batch vs Newline Avg CT (by Model)', inst: nlCharts.compare },
            { title: 'Newline Quality', inst: nlCharts.quality },
            { title: 'Batch / Newline Monthly Trend', inst: nlCharts.trend },
            { title: 'GAP Analysis', inst: nlCharts.gap },
            { title: 'Position TT Stability', inst: nlCharts.pos }
        );
    }
    return list.filter(c => c.inst && c.inst.ctx && c.inst.canvas && c.inst.canvas.width > 0 && c.inst.canvas.height > 0);
}

async function exportToExcel() {
    const hasStd = rawData && rawData.length > 0;
    const hasNl = typeof nlData !== 'undefined' && nlData && nlData.length > 0;
    if (!hasStd && !hasNl) return;
    if (typeof ExcelJS === 'undefined') {
        alert("ExcelJS is not loaded!");
        return;
    }

    const loadingOverlay = document.getElementById('loading-overlay');
    const loadingText = loadingOverlay ? loadingOverlay.querySelector('.loading-text') : null;
    if (loadingOverlay) {
        if (loadingText) loadingText.textContent = 'Đang tạo file Excel...';
        loadingOverlay.classList.remove('hidden');
    }

    try {
        const workbook = new ExcelJS.Workbook();

        if (hasStd) {
            const sheetData = workbook.addWorksheet('Raw Data');
            sheetData.columns = [
                { header: 'Serial', key: 'serial', width: 20 },
                { header: 'Công Đoạn', key: 'congDoan', width: 15 },
                { header: 'Line', key: 'line', width: 10 },
                { header: 'Mã Sản Phẩm', key: 'maSP', width: 15 },
                { header: 'Tên Model', key: 'itemCode', width: 25 },
                { header: 'Total Working Time (min)', key: 'totalWorkingTime', width: 25 },
                { header: 'ST (min)', key: 'st', width: 15 }
            ];
            rawData.forEach(item => {
                sheetData.addRow({
                    serial: item.serial,
                    congDoan: item.congDoan,
                    line: item.line,
                    maSP: item.maSP,
                    itemCode: item.itemCode,
                    totalWorkingTime: item.totalWorkingTime,
                    st: item.st
                });
            });
        }

        if (hasNl) {
            const sheetNl = workbook.addWorksheet('Newline CT Data');
            sheetNl.columns = [
                { header: 'Serial No.', key: 'serial', width: 20 },
                { header: 'Model', key: 'model', width: 20 },
                { header: 'Part No.', key: 'partNo', width: 15 },
                { header: 'Line', key: 'line', width: 10 },
                { header: 'Run Form', key: 'runForm', width: 12 },
                { header: 'Newline Status', key: 'newlineStatus', width: 15 },
                { header: 'Total TT', key: 'totalTT', width: 12 },
                { header: 'CT Actual', key: 'ctActual', width: 12 },
                { header: 'Outlier', key: 'outlier', width: 10 },
                { header: 'Status Median', key: 'statusMedian', width: 14 }
            ];
            nlData.forEach(d => {
                sheetNl.addRow({
                    serial: d.serial, model: d.model, partNo: d.partNo, line: d.line,
                    runForm: d.runForm, newlineStatus: d.newlineStatus,
                    totalTT: d.totalTT, ctActual: d.ctActual,
                    outlier: d.outlier, statusMedian: d.statusMedian
                });
            });
        }

        const sheetCharts = workbook.addWorksheet('Charts');
        const charts = getExportChartList();
        charts.forEach((entry, idx) => {
            const base64 = entry.inst.toBase64Image();
            const imageId = workbook.addImage({ base64, extension: 'png' });
            const col = (idx % 2 === 0) ? 1 : 11;
            const row = 1 + Math.floor(idx / 2) * 20;
            sheetCharts.addImage(imageId, { tl: { col, row }, ext: { width: 600, height: 350 } });
        });

        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(new Blob([buffer]), "ATM_Dashboard_Report.xlsx");
    } finally {
        if (loadingOverlay) loadingOverlay.classList.add('hidden');
    }
}

async function exportToPPT() {
    const PptxCtor = window.PptxGenJS || window.pptxgen;
    if (typeof PptxCtor === 'undefined') {
        alert("PptxGenJS is not loaded!");
        return;
    }
    const charts = getExportChartList();
    if (charts.length === 0) {
        alert("Chưa có biểu đồ nào để xuất.");
        return;
    }
    const loadingOverlay = document.getElementById('loading-overlay');
    const loadingText = loadingOverlay ? loadingOverlay.querySelector('.loading-text') : null;
    if (loadingOverlay) {
        if (loadingText) loadingText.textContent = 'Đang tạo file PowerPoint...';
        loadingOverlay.classList.remove('hidden');
    }
    try {
        const pptx = new PptxCtor();
        pptx.layout = 'LAYOUT_WIDE';

        for (let i = 0; i < charts.length; i += 2) {
            const slide = pptx.addSlide();
            const left = charts[i];
            slide.addText(left.title, { x: 0.5, y: 0.3, w: 6, h: 0.5, fontSize: 16, bold: true, color: '363636' });
            slide.addImage({ data: left.inst.toBase64Image(), x: 0.5, y: 0.9, w: 6, h: 3.8 });

            const right = charts[i + 1];
            if (right) {
                slide.addText(right.title, { x: 6.8, y: 0.3, w: 6, h: 0.5, fontSize: 16, bold: true, color: '363636' });
                slide.addImage({ data: right.inst.toBase64Image(), x: 6.8, y: 0.9, w: 6, h: 3.8 });
            }
        }

        await pptx.writeFile({ fileName: 'ATM_Dashboard_Report.pptx' });
    } catch (err) {
        console.error(err);
        alert("Lỗi khi xuất PowerPoint: " + (err && err.message ? err.message : String(err)));
    } finally {
        if (loadingOverlay) loadingOverlay.classList.add('hidden');
    }
}

function exportToWord() {
    const charts = getExportChartList();
    if (charts.length === 0) {
        alert("Chưa có biểu đồ nào để xuất.");
        return;
    }
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>ATM Report</title></head><body>";
    const footer = "</body></html>";

    let imagesHtml = `<h1>${escapeHtml(t('app_title'))}</h1><br>`;
    charts.forEach(c => {
        imagesHtml += `<h2>${escapeHtml(c.title)}</h2><img src="${c.inst.toBase64Image()}" width="600" /><br><br>`;
    });

    const sourceHTML = header + imagesHtml + footer;
    const blob = new Blob(['\uFEFF', sourceHTML], { type: 'application/msword' });
    if (typeof saveAs === 'function') {
        saveAs(blob, 'ATM_Dashboard_Report.doc');
        return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ATM_Dashboard_Report.doc';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// File Handling
function setTabState(targetView, enabled) {
    const btn = document.querySelector(`.tab-btn[data-target="${targetView}"]`);
    if (!btn) return;
    btn.disabled = !enabled;
    btn.title = enabled ? '' : 'File đã tải lên không có dữ liệu cho tab này';
}

function activateTab(viewId) {
    document.querySelectorAll('.tab-btn').forEach(tBtn => {
        tBtn.classList.remove('active');
        tBtn.style.background = 'transparent';
        tBtn.style.color = 'var(--text-color)';
        tBtn.style.border = '1px solid var(--border-color)';
    });
    const targetBtn = document.querySelector(`.tab-btn[data-target="${viewId}"]`);
    if (targetBtn) {
        targetBtn.classList.add('active');
        targetBtn.style.background = 'var(--primary)';
        targetBtn.style.color = 'white';
        targetBtn.style.border = 'none';
    }
    dashboardView.style.display = viewId === 'dashboard-view' ? 'block' : 'none';
    const nlView = document.getElementById('newline-view');
    if (nlView) nlView.style.display = viewId === 'newline-view' ? 'block' : 'none';
    if (viewId === 'dashboard-view' && _stdNeedsRefresh && rawData.length > 0) {
        _stdNeedsRefresh = false;
        renderGlobalOverview();
        applyFilters(false);
    }
}

function applyParsedPayload(payload, loadingOverlay) {
    try {
        if (!payload || !payload.success) {
            console.error(payload && payload.error);
            alert("Lỗi khi đọc file Excel: " + (payload && payload.error ? payload.error : 'Không rõ nguyên nhân'));
            return;
        }
        resetAllAppState();
        const sheets = payload.sheets || {};
        const sheetNames = payload.sheetNames || [];
        const roles = payload.roles || {};

        const rawSheetName = roles.rawSheetName || sheetNames[0];
        if (rawSheetName && sheets[rawSheetName]) {
            processData(sheets[rawSheetName]);
        }

        const ctSheetName = roles.ctSheetName || sheetNames.find(n => n.includes('CT') && n.includes('Median'));
        if (ctSheetName && sheets[ctSheetName] && typeof processNewlineData === 'function') {
            processNewlineData(sheets[ctSheetName]);
        }

        const compareSheetName = roles.compareSheetName || sheetNames.find(n => n.includes('Compare'));
        if (compareSheetName && sheets[compareSheetName]) {
            window._compareData = sheets[compareSheetName];
        }

        const hasStd = rawData.length > 0;
        const hasNl = typeof nlData !== 'undefined' && nlData.length > 0;

        if (!hasStd && !hasNl) {
            const firstCols = (rawSheetName && sheets[rawSheetName] && sheets[rawSheetName][0])
                ? sheets[rawSheetName].slice(0, 5).flat().filter(Boolean).slice(0, 8).join(', ')
                : 'trống';
            alert(`${t('alert_no_data')}\nSheet đọc được: ${sheetNames.join(', ') || 'không có'}\nCần cột Serial & Thời gian (Tìm thấy mẫu: ${firstCols})`);
        } else {
            uploadView.style.display = 'none';
            resetBtn.style.display = 'inline-flex';
            exportDropdown.style.display = 'inline-block';
            const mainTabs = document.getElementById('main-tabs');
            if (mainTabs) mainTabs.style.display = 'flex';

            setTabState('dashboard-view', hasStd);
            setTabState('newline-view', hasNl);

            if (hasStd) {
                activateTab('dashboard-view');
            } else {
                activateTab('newline-view');
                if (typeof renderNewlineDashboard === 'function') renderNewlineDashboard();
            }
        }
    } catch (err) {
        console.error(err);
        alert("Lỗi khi phân tích bảng dữ liệu: " + (err && err.message ? err.message : String(err)));
    } finally {
        if (loadingOverlay) loadingOverlay.classList.add('hidden');
    }
}

function parseWorkbookOnMainThread(buffer, loadingText, loadingOverlay) {
    if (typeof XLSX === 'undefined' || typeof parseWorkbookBuffer !== 'function') {
        if (loadingOverlay) loadingOverlay.classList.add('hidden');
        alert("Không tải được thư viện đọc Excel (SheetJS). Kiểm tra kết nối mạng hoặc thử tải lại trang.");
        return;
    }
    try {
        const result = parseWorkbookBuffer(XLSX, buffer, (msg) => {
            if (loadingText && msg) loadingText.textContent = msg;
        });
        applyParsedPayload({ success: true, ...result }, loadingOverlay);
    } catch (err) {
        applyParsedPayload({ success: false, error: err && err.message ? err.message : String(err) }, loadingOverlay);
    }
}

function handleFile(file) {
    if (!file) return;
    const loadingOverlay = document.getElementById('loading-overlay');
    const loadingText = loadingOverlay ? loadingOverlay.querySelector('.loading-text') : null;
    if (loadingOverlay) {
        if (loadingText) loadingText.textContent = `Đang đọc file "${file.name}" (Vui lòng đợi)...`;
        loadingOverlay.classList.remove('hidden');
    }

    setTimeout(() => {
        const reader = new FileReader();

        reader.onload = function (e) {
            const buffer = e.target.result;
            if (typeof Worker === 'undefined') {
                parseWorkbookOnMainThread(buffer, loadingText, loadingOverlay);
                return;
            }

            let worker;
            try {
                worker = new Worker('worker.js?v=6');
            } catch (err) {
                console.warn('Worker init failed, falling back to main thread:', err);
                parseWorkbookOnMainThread(buffer, loadingText, loadingOverlay);
                return;
            }

            worker.onmessage = function (msgEvent) {
                const payload = msgEvent.data;
                if (payload && payload.type === 'progress') {
                    if (loadingText && payload.message) loadingText.textContent = payload.message;
                    return;
                }
                worker.terminate();
                if (payload && payload.needFallback) {
                    console.warn('Worker dependency unavailable, falling back to main thread:', payload.error);
                    parseWorkbookOnMainThread(buffer, loadingText, loadingOverlay);
                    return;
                }
                applyParsedPayload(payload, loadingOverlay);
            };

            worker.onerror = function (err) {
                console.warn('Worker runtime error, falling back to main thread:', err);
                worker.terminate();
                parseWorkbookOnMainThread(buffer, loadingText, loadingOverlay);
            };

            // Copy via structured clone so buffer stays valid for main-thread fallback if needed
            worker.postMessage(buffer);
        };

        reader.onerror = function () {
            alert("Không thể đọc file đã chọn. Hãy chắc chắn file không bị Excel khóa hoặc hỏng.");
            if (loadingOverlay) loadingOverlay.classList.add('hidden');
        };

        reader.readAsArrayBuffer(file);
    }, 50);
}

// Data Processing
function processData(dataArr) {
    if (!Array.isArray(dataArr) || dataArr.length < 2) {
        return;
    }

    let headerRowIdx = -1;
    const serialKeys = new Set(['serial no.', 'serial no', 'serial / lot', 'serial', 'sn']);
    for (let i = 0; i < Math.min(30, dataArr.length); i++) {
        const r = dataArr[i];
        if (Array.isArray(r) && r.some(c => c !== null && serialKeys.has(String(c).trim().toLowerCase()))) {
            headerRowIdx = i;
            break;
        }
    }
    if (headerRowIdx === -1) return;

    const headers = dataArr[headerRowIdx];
    const colMap = {};
    const lowerMap = {};
    const lineCols = [];

    headers.forEach((header, idx) => {
        if (header === null || header === undefined) return;
        const hStr = String(header).trim();
        if (!hStr) return;
        colMap[hStr] = idx;
        lowerMap[hStr.toLowerCase()] = idx;
    });

    // Prefer explicit position time headers ("thời gian làm việc (N)" or "TT PosN")
    headers.forEach((header, idx) => {
        if (header === null || header === undefined) return;
        const hStr = String(header).trim();
        let m = hStr.match(/^thời gian làm việc\s*\(?(\d+)\)?$/i);
        if (m) {
            const posNum = parseInt(m[1], 10);
            const nameCol = lowerMap[`tên người làm việc (${posNum})`] ?? lowerMap[`tên người làm việc ${posNum}`];
            lineCols.push({
                name: hStr,
                posNum,
                idx,
                workerNameIdx: nameCol !== undefined ? nameCol : (idx + 2)
            });
            return;
        }
        m = hStr.match(/^tt\s*pos(\d+)$/i);
        if (m) {
            const posNum = parseInt(m[1], 10);
            const nameCol = lowerMap[`name pos${posNum}`];
            lineCols.push({
                name: hStr,
                posNum,
                idx,
                workerNameIdx: nameCol !== undefined ? nameCol : (idx + 2)
            });
        }
    });

    // Fallback: legacy merged-header format where "người làm việc theo line1" labels the time column
    if (lineCols.length === 0) {
        headers.forEach((header, idx) => {
            if (header === null || header === undefined) return;
            const hStr = String(header).trim();
            if (hStr.toLowerCase().includes('người làm việc theo line')) {
                const numMatch = hStr.match(/(\d+)/);
                const posNum = numMatch ? parseInt(numMatch[1], 10) : (lineCols.length + 1);
                lineCols.push({ name: hStr, posNum, idx, workerNameIdx: idx + 2 });
            }
        });
    }

    lineCols.sort((a, b) => a.posNum - b.posNum);

    const getCol = (...names) => {
        for (const n of names) {
            if (colMap[n] !== undefined) return colMap[n];
            const lw = n.toLowerCase();
            if (lowerMap[lw] !== undefined) return lowerMap[lw];
        }
        return -1;
    };

    const serialIdx = getCol('Serial NO.', 'Serial No.', 'Serial No', 'Serial / Lot', 'Serial', 'SN');
    const startIdx = getCol('Thời gian bắt đầu sản phẩm', 'Start Time', 'Giờ bắt đầu');
    const endIdx = getCol('Thời gian kết thúc sản xuất', 'End Time', 'Giờ kết thúc', 'Thời gian');
    const stIdx = getCol('ST(phút)', 'ST', 'ST chuẩn (phút)');
    const totalWorkIdx = getCol('Total Working Time (Minute)', 'CT Actual', 'Cycle Time (phút)', 'Cycle Time', 'Actual CT', 'CT');
    const congDoanIdx = getCol('Tên công đoạn', 'Công đoạn');
    const lineIdx = getCol('Line');
    const maSPIdx = getCol('MÃ SẢN PHẨM', 'Part No.', 'Mã hàng / Model', 'Mã hàng');
    const itemCodeIdx = getCol('Tên ITEMCODE', 'Part No. | Name', 'Model');

    if (serialIdx === -1 || totalWorkIdx === -1) return;

    const parsedData = [];

    for (let i = headerRowIdx + 1; i < dataArr.length; i++) {
        const row = dataArr[i];
        if (!Array.isArray(row) || row.length === 0) continue;
        const rawSerial = row[serialIdx];
        if (rawSerial === null || rawSerial === undefined) continue;

        const serial = String(rawSerial).trim();
        if (!serial || serial === 'null' || serial.toLowerCase() === 'serial no.') continue;

        const startTime = startIdx >= 0 ? row[startIdx] : null;
        const endTime = endIdx >= 0 ? row[endIdx] : null;
        const trackoutDate = parseExcelDate(endTime);

        const cleanText = (idx) => {
            if (idx < 0) return 'N/A';
            const v = row[idx];
            if (v === null || v === undefined) return 'N/A';
            const s = String(v).trim();
            return (!s || s === 'null' || s === 'undefined') ? 'N/A' : s;
        };

        const item = {
            serial: serial,
            congDoan: cleanText(congDoanIdx),
            line: cleanText(lineIdx),
            maSP: cleanText(maSPIdx),
            itemCode: cleanText(itemCodeIdx),
            startTime: startTime,
            endTime: trackoutDate,
            trackoutHour: trackoutDate ? trackoutDate.getHours() : null,
            st: stIdx >= 0 ? parseNumeric(row[stIdx]) : 0,
            totalWorkingTime: parseNumeric(row[totalWorkIdx]),
            lineTimes: []
        };

        let totalCycleTime = 0;
        for (let c = 0; c < lineCols.length; c++) {
            const col = lineCols[c];
            const val = parseNumeric(row[col.idx]);
            const rawWorker = row[col.workerNameIdx];
            const wStr = rawWorker != null ? String(rawWorker).trim() : '';
            const workerName = (wStr && wStr !== 'null' && wStr !== 'undefined') ? wStr : '';
            item.lineTimes.push({ posNum: col.posNum, time: val, workerName });
            totalCycleTime += val;
        }

        item.cycleTime = totalCycleTime;
        parsedData.push(item);
    }

    rawData = parsedData;
    if (rawData.length > 0) {
        renderGlobalOverview();
        populateFilters();
        applyFilters(false);
    }
}

function renderGlobalOverview() {
    const modelCounts = {};
    rawData.forEach(item => {
        if (item.maSP && item.maSP !== 'null' && item.maSP !== 'N/A') {
            modelCounts[item.maSP] = (modelCounts[item.maSP] || 0) + 1;
        }
    });
    renderModelChart(modelCounts);
}

function populateFilters() {
    const congDoans = new Set();
    const lines = new Set();
    const maSPs = new Set();
    const itemCodes = new Set();

    rawData.forEach(item => {
        congDoans.add(item.congDoan);
        lines.add(item.line);
        maSPs.add(item.maSP);
        itemCodes.add(item.itemCode);
    });

    const setOptions = (selectEl, set) => {
        selectEl.innerHTML = `<option value="ALL">${t('opt_all')}</option>`;
        Array.from(set).sort().forEach(val => {
            const opt = document.createElement('option');
            opt.value = val;
            opt.textContent = val;
            selectEl.appendChild(opt);
        });
    };

    setOptions(filterCongDoan, congDoans);
    setOptions(filterLine, lines);
    setOptions(filterMaSP, maSPs);
    setOptions(filterItemCode, itemCodes);
}

function applyFilters(switchTab = false) {
    const fCongDoan = filterCongDoan.value;
    const fLine = filterLine.value;
    const fMaSP = filterMaSP.value;
    const fItemCode = filterItemCode.value;

    const filteredData = rawData.filter(item => {
        return (fCongDoan === 'ALL' || item.congDoan === fCongDoan) &&
            (fLine === 'ALL' || item.line === fLine) &&
            (fMaSP === 'ALL' || item.maSP === fMaSP) &&
            (fItemCode === 'ALL' || item.itemCode === fItemCode);
    });

    updateDashboard(filteredData, switchTab);
}


// IQR Outlier Detection (Tukey's Fences)
function getIQRBounds(values) {
    if (values.length < 4) return { lower: 0, upper: Infinity, q1: 0, q3: 0 };

    const sorted = [...values].sort((a, b) => a - b);
    const q1Idx = Math.floor(sorted.length * 0.25);
    const q3Idx = Math.floor(sorted.length * 0.75);

    const q1 = sorted[q1Idx];
    const q3 = sorted[q3Idx];
    const iqr = q3 - q1;

    return {
        lower: Math.max(0, q1 - 1.5 * iqr),
        upper: q3 + 1.5 * iqr,
        q1: q1,
        q3: q3
    };
}

function updateDashboard(dataToRender, switchTab = true) {
    if (dataToRender.length === 0) {
        currentFilteredData = [];
        currentCleanData = [];
        document.getElementById('kpi-total-serials').textContent = 0;
        document.getElementById('kpi-avg-cycle-time').textContent = '0 min';
        document.getElementById('kpi-avg-takt-time').textContent = '0 min';
        document.getElementById('kpi-avg-st').textContent = '0 min';
        document.getElementById('kpi-efficiency').textContent = '0%';
        destroyFilteredCharts();
        ['fastest-table', 'slowest-table', 'outliers-table'].forEach(id => {
            const tb = document.querySelector(`#${id} tbody`);
            if (tb) tb.innerHTML = '';
        });
        return;
    }

    const totalSerials = dataToRender.length;
    let sumCycleTime = 0;
    let sumST = 0;

    const numLines = dataToRender[0].lineTimes.length;
    const posNums = dataToRender[0].lineTimes.map((lt, idx) => lt.posNum || (idx + 1));
    const lobSums = new Array(numLines).fill(0);
    const lobCounts = new Array(numLines).fill(0);
    const workerFreqs = Array.from({ length: numLines }, () => ({}));

    const hourlyCounts = new Array(24).fill(0);

    dataToRender.forEach(item => {
        sumCycleTime += item.totalWorkingTime;
        sumST += item.st;

        item.lineTimes.forEach((line, idx) => {
            if (line.time > 0) {
                lobSums[idx] += line.time;
                lobCounts[idx]++;
                if (line.workerName && line.workerName !== 'null' && line.workerName !== 'undefined') {
                    workerFreqs[idx][line.workerName] = (workerFreqs[idx][line.workerName] || 0) + 1;
                }
            }
        });

        if (item.trackoutHour !== null && !isNaN(item.trackoutHour)) {
            hourlyCounts[item.trackoutHour]++;
        }
    });

    const avgCycleTime = sumCycleTime / totalSerials;
    const avgST = sumST / totalSerials;
    const efficiencyRate = sumCycleTime > 0 ? (sumST / sumCycleTime) * 100 : 0;

    const lobAverages = lobSums.map((sum, idx) => {
        return lobCounts[idx] > 0 ? (sum / lobCounts[idx]) : 0;
    });

    const validLobAvgs = lobAverages.filter(v => v > 0);
    const avgTaktTime = validLobAvgs.length > 0 ? validLobAvgs.reduce((a, b) => a + b, 0) / validLobAvgs.length : 0;

    // Update DOM KPIs
    document.getElementById('kpi-total-serials').textContent = totalSerials.toLocaleString();
    document.getElementById('kpi-avg-cycle-time').textContent = avgCycleTime.toFixed(2) + ' min';
    document.getElementById('kpi-avg-takt-time').textContent = avgTaktTime.toFixed(2) + ' min';
    document.getElementById('kpi-avg-st').textContent = avgST.toFixed(2) + ' min';

    const effEl = document.getElementById('kpi-efficiency');
    effEl.textContent = efficiencyRate.toFixed(1) + '%';
    if (efficiencyRate > 100) effEl.style.color = '#6ee7b7';
    else if (efficiencyRate < 100) effEl.style.color = '#fca5a5';
    else effEl.style.color = chartColors.text;

    if (switchTab) {
        uploadView.style.display = 'none';
        activateTab('dashboard-view');
        resetBtn.style.display = 'inline-flex';
        exportDropdown.style.display = 'inline-block';
        const mainTabs = document.getElementById('main-tabs');
        if (mainTabs) mainTabs.style.display = 'flex';
    }

    // Active position indices (skip completely empty stations like Pos 1..4 when unused)
    const activeIndices = [];
    for (let i = 0; i < numLines; i++) {
        if (lobCounts[i] > 0) activeIndices.push(i);
    }
    const posIndices = activeIndices.length > 0 ? activeIndices : Array.from({ length: numLines }, (_, i) => i);

    // Render Basic Charts
    renderLOBChartBasic(lobAverages, workerFreqs, avgTaktTime, posIndices, posNums);
    renderStabilityChartBasic(hourlyCounts);
    renderComparisonChartBasic(dataToRender);
    renderFatigueChartBasic(dataToRender);

    // Render Advanced Charts with IQR Outlier Filtering
    const allWorkingTimes = dataToRender.map(d => d.totalWorkingTime).filter(t => t > 0);
    const iqrBounds = getIQRBounds(allWorkingTimes);

    currentFilteredData = dataToRender;
    const cleanData = dataToRender.filter(item =>
        item.totalWorkingTime > 0 &&
        item.totalWorkingTime >= iqrBounds.lower &&
        item.totalWorkingTime <= iqrBounds.upper
    );

    currentCleanData = cleanData;
    renderBoxPlotAdvanced(dataToRender, cleanData, workerFreqs, avgTaktTime, posIndices, posNums);
    renderHistogramAdvanced(cleanData);
    renderScatterAdvanced(cleanData);
    renderControlChartAdvanced(cleanData);
    renderParetoChart(dataToRender);

    renderLeaderboards(dataToRender);
    renderOutliers(dataToRender, iqrBounds.upper);
}

// Chart Rendering
function renderModelChart(counts) {
    const ctx = document.getElementById('modelChart').getContext('2d');
    if (modelChartInstance) { modelChartInstance.destroy(); modelChartInstance = null; }

    const labels = Object.keys(counts);
    const data = Object.values(counts);

    // Sort descending
    const sortedIndices = data.map((val, idx) => ({ val, idx })).sort((a, b) => b.val - a.val);
    const sortedLabels = sortedIndices.map(item => labels[item.idx]);
    const sortedData = sortedIndices.map(item => item.val);

    const bgColors = [
        chartColors.primary, chartColors.accent1, chartColors.accent2, chartColors.accent3 || '#f59e0b',
        '#ec4899', '#8b5cf6', '#14b8a6', '#f43f5e'
    ];

    modelChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sortedLabels,
            datasets: [{
                label: t('chart_prod'),
                data: sortedData,
                backgroundColor: sortedLabels.map((_, i) => bgColors[i % bgColors.length]),
                borderWidth: 0,
                borderRadius: 4
            }]
        },
        options: {
            ...commonOptions,
            scales: {
                ...commonOptions.scales,
                y: {
                    ...commonOptions.scales.y,
                    beginAtZero: true,
                    ticks: { precision: 0, color: chartColors.text }
                }
            }
        }
    });
}

function renderParetoChart(dataToRender) {
    const ctx = document.getElementById('paretoChart').getContext('2d');
    if (paretoChartInstance) { paretoChartInstance.destroy(); paretoChartInstance = null; }

    const counts = {};
    dataToRender.forEach(item => {
        if (item.line && item.line !== 'null' && item.line !== 'N/A') {
            counts[item.line] = (counts[item.line] || 0) + 1;
        }
    });

    const labels = Object.keys(counts);
    const data = Object.values(counts);

    if (data.length === 0) return;

    // Sort descending
    const sortedIndices = data.map((val, idx) => ({ val, idx })).sort((a, b) => b.val - a.val);
    const sortedLabels = sortedIndices.map(item => labels[item.idx]);
    const sortedData = sortedIndices.map(item => item.val);

    // Calculate cumulative percentage
    const total = sortedData.reduce((a, b) => a + b, 0);
    let cumSum = 0;
    const cumPerc = sortedData.map(val => {
        cumSum += val;
        return (cumSum / total) * 100;
    });

    paretoChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sortedLabels,
            datasets: [
                {
                    label: 'Cumulative %',
                    type: 'line',
                    data: cumPerc,
                    borderColor: chartColors.accent2,
                    borderWidth: 2,
                    yAxisID: 'y1',
                    pointRadius: 4,
                    pointBackgroundColor: chartColors.accent2,
                    fill: false,
                    tension: 0.1
                },
                {
                    label: t('chart_prod') || 'Sản lượng',
                    type: 'bar',
                    data: sortedData,
                    backgroundColor: chartColors.primary,
                    yAxisID: 'y',
                    borderWidth: 0,
                    borderRadius: 4
                }
            ]
        },
        options: {
            ...commonOptions,
            scales: {
                ...commonOptions.scales,
                y: {
                    ...commonOptions.scales.y,
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: { display: true, text: 'Volume', color: chartColors.text }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    min: 0,
                    max: 100,
                    grid: { drawOnChartArea: false },
                    title: { display: true, text: 'Cumulative %', color: chartColors.text },
                    ticks: { color: chartColors.text, callback: function (value) { return value + '%'; } }
                }
            }
        }
    });
}


function renderLOBChartBasic(data, workerFreqs, taktAvg, posIndices, posNums) {
    const ctx = document.getElementById('lobChart').getContext('2d');
    if (lobChartInstance) { lobChartInstance.destroy(); lobChartInstance = null; }

    const indices = posIndices || data.map((_, i) => i);
    const activeData = indices.map(i => data[i]);
    const labels = indices.map(i => {
        const pNum = posNums ? posNums[i] : (i + 1);
        const freqs = workerFreqs[i];
        let mainWorker = `${t('position')} ${pNum}`;
        if (freqs && Object.keys(freqs).length > 0) {
            const topName = Object.keys(freqs).reduce((a, b) => freqs[a] > freqs[b] ? a : b);
            mainWorker = `Pos ${pNum} · ${topName}`;
        }
        return mainWorker;
    });

    const taktLine = activeData.map(() => taktAvg);
    const threshold = taktAvg * 1.1;
    const bgColors = activeData.map(val => val > threshold ? chartColors.danger : chartColors.primary);
    const borderColors = activeData.map(val => val > threshold ? chartColors.dangerBorder : chartColors.primaryBorder);

    lobChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: t('chart_avg_time'),
                    data: activeData,
                    backgroundColor: bgColors,
                    borderColor: borderColors,
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: t('chart_avg_takt'),
                    data: taktLine,
                    type: 'line',
                    borderColor: chartColors.accent3 || '#f59e0b',
                    borderWidth: 2,
                    pointRadius: 0,
                    borderDash: [5, 5]
                }
            ]
        },
        options: {
            ...commonOptions,
            scales: {
                ...commonOptions.scales,
                y: { ...commonOptions.scales.y, title: { display: true, text: 'Minutes', color: chartColors.text } }
            }
        }
    });
}

function renderStabilityChartBasic(hourlyCounts) {
    const ctx = document.getElementById('stabilityChart').getContext('2d');
    if (stabilityChartInstance) { stabilityChartInstance.destroy(); stabilityChartInstance = null; }

    const labels = Array.from({ length: 24 }, (_, i) => `${i}:00`);

    let startHour = 0, endHour = 23;
    for (let i = 0; i < 24; i++) if (hourlyCounts[i] > 0) { startHour = Math.max(0, i - 1); break; }
    for (let i = 23; i >= 0; i--) if (hourlyCounts[i] > 0) { endHour = Math.min(23, i + 1); break; }

    const displayLabels = labels.slice(startHour, endHour + 1);
    const displayData = hourlyCounts.slice(startHour, endHour + 1);

    stabilityChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: displayLabels,
            datasets: [{
                label: t('chart_trackout'),
                data: displayData,
                backgroundColor: chartColors.accent2,
                borderColor: chartColors.accent2Border,
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            ...commonOptions,
            scales: {
                ...commonOptions.scales,
                y: { ...commonOptions.scales.y, beginAtZero: true, ticks: { stepSize: 1, color: chartColors.text } }
            }
        }
    });
}

function renderComparisonChartBasic(data) {
    const ctx = document.getElementById('comparisonChart').getContext('2d');
    if (comparisonChartInstance) { comparisonChartInstance.destroy(); comparisonChartInstance = null; }

    const displayData = data.slice(-50);
    const labels = displayData.map(d => String(d.serial).length > 4 ? '...' + String(d.serial).slice(-4) : String(d.serial));
    const cycleTimes = displayData.map(d => d.totalWorkingTime);
    const stTimes = displayData.map(d => d.st);

    comparisonChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: t('chart_cycle'),
                    data: cycleTimes,
                    borderColor: chartColors.primary,
                    backgroundColor: chartColors.primary,
                    tension: 0.4,
                    borderWidth: 2,
                    pointRadius: 3
                },
                {
                    label: t('chart_st'),
                    data: stTimes,
                    borderColor: chartColors.accent1,
                    backgroundColor: chartColors.accent1,
                    borderDash: [5, 5],
                    borderWidth: 2,
                    pointRadius: 0
                }
            ]
        },
        options: {
            ...commonOptions,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                ...commonOptions.plugins,
                tooltip: { callbacks: { title: function (context) { return 'Serial: ' + displayData[context[0].dataIndex].serial; } } }
            }
        }
    });
}

function renderFatigueChartBasic(data) {
    const ctx = document.getElementById('fatigueChart').getContext('2d');
    if (fatigueChartInstance) { fatigueChartInstance.destroy(); fatigueChartInstance = null; }

    const sortedData = [...data].filter(d => d.endTime).sort((a, b) => a.endTime - b.endTime);
    if (sortedData.length === 0) return;

    const fullCycleTimes = sortedData.map(d => d.totalWorkingTime);
    const maPeriod = 5;
    const fullMovingAvg = fullCycleTimes.map((val, idx, arr) => {
        if (idx < maPeriod - 1) return null;
        let sum = 0;
        for (let i = 0; i < maPeriod; i++) sum += arr[idx - i];
        return sum / maPeriod;
    });

    const sampledIdx = downsampleIndices(sortedData.length, 1500);
    const sampledRows = sampledIdx.map(i => sortedData[i]);
    const labels = sampledRows.map(d => {
        const hh = String(d.endTime.getHours()).padStart(2, '0');
        const mm = String(d.endTime.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
    });
    const cycleTimes = sampledIdx.map(i => fullCycleTimes[i]);
    const movingAvg = sampledIdx.map(i => fullMovingAvg[i]);

    fatigueChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: t('chart_cycle'),
                    data: cycleTimes,
                    borderColor: chartColors.mutedLine,
                    backgroundColor: chartColors.mutedFill,
                    borderWidth: 1,
                    pointRadius: sampledIdx.length > 300 ? 0 : 2,
                    fill: true
                },
                {
                    label: t('chart_ma'),
                    data: movingAvg,
                    borderColor: chartColors.danger,
                    backgroundColor: chartColors.danger,
                    borderWidth: 2,
                    pointRadius: 0,
                    tension: 0.4
                }
            ]
        },
        options: {
            ...commonOptions,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                ...commonOptions.plugins,
                tooltip: { callbacks: { title: function (context) { return 'Time: ' + labels[context[0].dataIndex] + ' | Serial: ' + sampledRows[context[0].dataIndex].serial; } } }
            }
        }
    });
}


function renderBoxPlotAdvanced(allData, cleanData, workerFreqs, taktAvg, posIndices, posNums) {
    const ctx = document.getElementById('boxplotChart').getContext('2d');
    if (boxplotChartInstance) { boxplotChartInstance.destroy(); boxplotChartInstance = null; }

    if (allData.length === 0) return;
    const numPositions = allData[0].lineTimes.length;
    const indices = posIndices || Array.from({ length: numPositions }, (_, i) => i);
    const rawBuckets = Array.from({ length: numPositions }, () => []);

    cleanData.forEach(item => {
        item.lineTimes.forEach((lineTime, idx) => {
            if (lineTime.time > 0) rawBuckets[idx].push(lineTime.time);
        });
    });

    const boxPlotData = indices.map(i => rawBuckets[i]);
    const labels = indices.map(i => `Pos ${posNums ? posNums[i] : (i + 1)}`);

    boxplotChartInstance = new Chart(ctx, {
        type: 'boxplot',
        data: {
            labels: labels,
            datasets: [{
                label: 'Cycle Time Variation',
                data: boxPlotData,
                backgroundColor: 'rgba(59, 130, 246, 0.5)',
                borderColor: chartColors.primary,
                borderWidth: 1,
                outlierBackgroundColor: chartColors.danger,
                outlierBorderColor: chartColors.danger,
                itemRadius: 2
            }]
        },
        options: {
            ...commonOptions,
            plugins: {
                ...commonOptions.plugins,
                annotation: {
                    annotations: {
                        line1: {
                            type: 'line', yMin: taktAvg, yMax: taktAvg, borderColor: chartColors.danger, borderWidth: 2, borderDash: [5, 5],
                            label: { display: true, content: `Avg Takt: ${taktAvg.toFixed(2)}`, position: 'end', backgroundColor: chartColors.danger }
                        }
                    }
                }
            },
            scales: {
                ...commonOptions.scales,
                y: { ...commonOptions.scales.y, title: { display: true, text: 'Time (min)', color: chartColors.text } }
            }
        }
    });
}

function renderHistogramAdvanced(cleanData) {
    const ctx = document.getElementById('histogramChart').getContext('2d');
    if (histogramChartInstance) { histogramChartInstance.destroy(); histogramChartInstance = null; }

    const cycleTimes = cleanData.map(d => d.totalWorkingTime).filter(t => t > 0);
    if (cycleTimes.length === 0) return;

    let minCT = cycleTimes[0], maxCT = cycleTimes[0];
    for (let i = 1; i < cycleTimes.length; i++) {
        if (cycleTimes[i] < minCT) minCT = cycleTimes[i];
        if (cycleTimes[i] > maxCT) maxCT = cycleTimes[i];
    }

    const numBins = minCT === maxCT ? 1 : 15;
    const binSize = minCT === maxCT ? 1 : (maxCT - minCT) / numBins;
    const bins = Array(numBins).fill(0);
    const binLabels = [];

    for (let i = 0; i < numBins; i++) {
        const start = minCT + i * binSize;
        const end = start + binSize;
        binLabels.push(minCT === maxCT ? `${minCT.toFixed(1)}` : `${start.toFixed(1)}-${end.toFixed(1)}`);
    }

    cycleTimes.forEach(t => {
        let binIdx = minCT === maxCT ? 0 : Math.floor((t - minCT) / binSize);
        if (binIdx >= numBins) binIdx = numBins - 1;
        if (binIdx >= 0) bins[binIdx]++;
    });

    // Calculate Mean and Standard Deviation for Normal Curve
    const N = cycleTimes.length;
    const mean = cycleTimes.reduce((acc, val) => acc + val, 0) / N;
    const variance = cycleTimes.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / N;
    const stdDev = Math.sqrt(variance);

    // Generate Normal Curve points
    const normalCurvePoints = [];
    for (let i = 0; i < numBins; i++) {
        const x = minCT + (i + 0.5) * binSize;
        if (stdDev === 0) {
            normalCurvePoints.push(bins[i]);
        } else {
            const expPart = Math.exp(-0.5 * Math.pow((x - mean) / stdDev, 2));
            const pdf = (1 / (stdDev * Math.sqrt(2 * Math.PI))) * expPart;
            normalCurvePoints.push(pdf * N * binSize);
        }
    }

    histogramChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: binLabels,
            datasets: [
                {
                    label: 'Normal Distribution',
                    data: normalCurvePoints,
                    type: 'line',
                    borderColor: chartColors.primary,
                    backgroundColor: chartColors.primary,
                    borderWidth: 2,
                    pointRadius: 0,
                    tension: 0.4,
                    fill: false
                },
                {
                    label: 'Frequency',
                    data: bins,
                    backgroundColor: chartColors.accent2,
                    borderColor: chartColors.accent2Border,
                    borderWidth: 1,
                    barPercentage: 1.0,
                    categoryPercentage: 1.0
                }
            ]
        },
        options: {
            ...commonOptions,
            scales: {
                ...commonOptions.scales,
                x: { ...commonOptions.scales.x, ticks: { maxRotation: 45, minRotation: 45, color: chartColors.text } },
                y: { ...commonOptions.scales.y, beginAtZero: true, title: { display: true, text: 'Count', color: chartColors.text } }
            }
        }
    });
}


function renderScatterAdvanced(cleanData) {
    const ctx = document.getElementById('scatterChart').getContext('2d');
    if (scatterChartInstance) { scatterChartInstance.destroy(); scatterChartInstance = null; }

    const sampledIdx = downsampleIndices(cleanData.length, 1500);
    const scatterData = sampledIdx.map(i => ({ x: cleanData[i].st, y: cleanData[i].totalWorkingTime, serial: cleanData[i].serial }));

    scatterChartInstance = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Cycle Time vs ST',
                data: scatterData,
                backgroundColor: chartColors.accent1,
                pointRadius: sampledIdx.length > 500 ? 3 : 5,
                pointHoverRadius: 7,
                borderColor: chartColors.accent1,
            }]
        },
        options: {
            ...commonOptions,
            plugins: {
                ...commonOptions.plugins,
                tooltip: { callbacks: { label: function (context) { const pt = context.raw; return `Serial: ${pt.serial} | ST: ${pt.x}, Actual: ${pt.y.toFixed(1)}`; } } }
            },
            scales: {
                x: { type: 'linear', position: 'bottom', title: { display: true, text: 'Standard Time (ST)', color: chartColors.text }, ticks: { color: chartColors.text }, grid: { color: chartColors.subGrid } },
                y: { ...commonOptions.scales.y, title: { display: true, text: 'Actual Cycle Time', color: chartColors.text } }
            }
        }
    });
}

function renderControlChartAdvanced(cleanData) {
    const ctx = document.getElementById('controlChart').getContext('2d');
    if (controlChartInstance) { controlChartInstance.destroy(); controlChartInstance = null; }

    const sortedData = [...cleanData].filter(d => d.endTime).sort((a, b) => a.endTime - b.endTime);
    if (sortedData.length === 0) return;

    const allCycleTimes = sortedData.map(d => d.totalWorkingTime);
    const sum = allCycleTimes.reduce((a, b) => a + b, 0);
    const mean = sum / allCycleTimes.length;
    const variance = allCycleTimes.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / allCycleTimes.length;
    const sigma = Math.sqrt(variance);
    const ucl = mean + 3 * sigma;
    const lcl = Math.max(0, mean - 3 * sigma);

    const sampledIdx = downsampleIndices(sortedData.length, 1500, i => allCycleTimes[i] > ucl || allCycleTimes[i] < lcl);
    const labels = sampledIdx.map(i => {
        const d = sortedData[i];
        const hh = String(d.endTime.getHours()).padStart(2, '0');
        const mm = String(d.endTime.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
    });
    const cycleTimes = sampledIdx.map(i => allCycleTimes[i]);
    const pointColors = cycleTimes.map(val => (val > ucl || val < lcl) ? chartColors.danger : chartColors.primary);

    controlChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Cycle Time',
                data: cycleTimes,
                borderColor: chartColors.primary,
                borderWidth: 1.5,
                pointBackgroundColor: pointColors,
                pointRadius: sampledIdx.length > 300 ? 2 : 4,
                pointBorderColor: pointColors,
                fill: false,
                tension: 0
            }]
        },
        options: {
            ...commonOptions,
            plugins: {
                ...commonOptions.plugins,
                annotation: {
                    annotations: {
                        ucl: { type: 'line', yMin: ucl, yMax: ucl, borderColor: chartColors.danger, borderWidth: 2, borderDash: [5, 5], label: { display: true, content: `UCL (+3σ): ${ucl.toFixed(1)}`, position: 'start', backgroundColor: chartColors.danger } },
                        mean: { type: 'line', yMin: mean, yMax: mean, borderColor: chartColors.success || '#10b981', borderWidth: 2, label: { display: true, content: `Mean (μ): ${mean.toFixed(1)}`, position: 'end', backgroundColor: chartColors.success || '#10b981' } },
                        lcl: { type: 'line', yMin: lcl, yMax: lcl, borderColor: chartColors.danger, borderWidth: 2, borderDash: [5, 5], label: { display: true, content: `LCL (-3σ): ${lcl.toFixed(1)}`, position: 'start', backgroundColor: chartColors.danger } }
                    }
                }
            },
            scales: {
                ...commonOptions.scales,
                y: { ...commonOptions.scales.y, title: { display: true, text: 'Time (min)', color: chartColors.text } }
            }
        }
    });
}

// Render Leaderboards
function renderLeaderboards(data) {
    const workerStats = {};

    data.forEach(item => {
        item.lineTimes.forEach(line => {
            if (line.time > 0 && line.workerName && line.workerName !== 'null' && line.workerName !== 'undefined') {
                if (!workerStats[line.workerName]) {
                    workerStats[line.workerName] = { totalTime: 0, count: 0 };
                }
                workerStats[line.workerName].totalTime += line.time;
                workerStats[line.workerName].count += 1;
            }
        });
    });

    const workerArr = Object.keys(workerStats).map(name => {
        const stats = workerStats[name];
        return {
            name: name,
            count: stats.count,
            avgTime: stats.totalTime / stats.count
        };
    }).filter(w => w.count > 1); // Filter out noise (only 1 product)

    workerArr.sort((a, b) => a.avgTime - b.avgTime); // Fastest first

    const fastestTop10 = workerArr.slice(0, 10);
    const slowestTop10 = workerArr.slice(-10).reverse();

    const populateTable = (tableId, arr) => {
        const tbody = document.querySelector(`#${tableId} tbody`);
        tbody.innerHTML = '';
        arr.forEach((worker, idx) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${idx + 1}</td>
                <td>${escapeHtml(worker.name)}</td>
                <td>${worker.count}</td>
                <td><strong>${worker.avgTime.toFixed(1)}</strong> min</td>
            `;
            tbody.appendChild(tr);
        });
    };

    populateTable('fastest-table', fastestTop10);
    populateTable('slowest-table', slowestTop10);
}

// Render Outliers
function renderOutliers(data, iqrUpper) {
    const tbody = document.querySelector('#outliers-table tbody');
    tbody.innerHTML = '';

    const outliers = data.filter(d => d.totalWorkingTime > iqrUpper);

    // Sort by most severe (highest actual time)
    outliers.sort((a, b) => b.totalWorkingTime - a.totalWorkingTime);

    // Limit to top 15
    const displayOutliers = outliers.slice(0, 15);

    displayOutliers.forEach(item => {
        const statusTxt = item.st > 0
            ? `${escapeHtml(t('status_over'))} ${(item.totalWorkingTime / item.st).toFixed(1)}x`
            : '> IQR';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${escapeHtml(item.serial)}</td>
            <td>${item.st.toFixed(1)}</td>
            <td><strong>${item.totalWorkingTime.toFixed(1)}</strong></td>
            <td><span class="status-badge status-danger">${statusTxt}</span></td>
        `;
        tbody.appendChild(tr);
    });

    if (displayOutliers.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2rem;">${escapeHtml(t('no_outliers'))}</td></tr>`;
    }
}


async function exportChartRawData(chartId) {
    if (typeof ExcelJS === 'undefined') {
        alert("ExcelJS is not loaded!");
        return;
    }

    const advancedCharts = ['boxplotChart', 'histogramChart', 'scatterChart', 'controlChart'];
    let dataToExport = advancedCharts.includes(chartId) ? currentCleanData : currentFilteredData;

    if (!dataToExport || dataToExport.length === 0) {
        alert("No data available for export.");
        return;
    }

    const workbook = new ExcelJS.Workbook();
    const sheetData = workbook.addWorksheet('Chart Raw Data');

    sheetData.columns = [
        { header: 'Serial', key: 'serial', width: 20 },
        { header: 'Công Đoạn', key: 'congDoan', width: 15 },
        { header: 'Line', key: 'line', width: 10 },
        { header: 'Mã Sản Phẩm', key: 'maSP', width: 15 },
        { header: 'Tên Model', key: 'itemCode', width: 25 },
        { header: 'Start Time', key: 'startTime', width: 20 },
        { header: 'End Time', key: 'endTime', width: 20 },
        { header: 'Total Working Time (min)', key: 'totalWorkingTime', width: 25 },
        { header: 'ST (min)', key: 'st', width: 15 }
    ];

    dataToExport.forEach(item => {
        sheetData.addRow({
            serial: item.serial,
            congDoan: item.congDoan,
            line: item.line,
            maSP: item.maSP,
            itemCode: item.itemCode,
            startTime: item.startTime,
            endTime: item.endTime ? item.endTime.toLocaleString() : '',
            totalWorkingTime: item.totalWorkingTime,
            st: item.st
        });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `ATM_Chart_${chartId}_RawData.xlsx`);
}
