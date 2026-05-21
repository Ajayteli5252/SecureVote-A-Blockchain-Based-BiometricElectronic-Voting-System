// ===================================
// EVM Dashboard - Modern Admin Panel
// ===================================

const socket = io();
let barChart, pieChart, trendChart;
let dashboardData = {
    candidates: [],
    totalVotes: 0,
    lastVoteTime: null,
    refreshInterval: 5000,
    voterStats: { validVotes: 0, multipleVotes: 0, invalidVotes: 0 }
};

// DOM Elements
const darkModeToggle = document.getElementById('darkModeToggle');
const toggleSidebarBtn = document.getElementById('toggleSidebar');
const closeSidebarBtn = document.getElementById('closeSidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const sidebar = document.querySelector('.sidebar');
const menuLinks = document.querySelectorAll('.menu-link');
const serverStatus = document.getElementById('serverStatus');
const serverStatusDot = document.getElementById('serverStatusDot');
const pageTitle = document.getElementById('pageTitle');
const contentSections = document.querySelectorAll('.content-section');
const refreshIntervalInput = document.getElementById('refreshInterval');
const saveSettingsBtn = document.getElementById('saveSettings');
const exportCSVBtn = document.getElementById('exportCSV');
const exportPDFBtn = document.getElementById('exportPDF');
const logoutBtn = document.getElementById('logoutBtn');

// Initialize Dashboard
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 EVM Dashboard Initialized');

    // Load saved settings
    loadSettings();

    // Initialize charts
    initializeCharts();

    // Setup event listeners
    setupEventListeners();

    // Setup Socket.io listeners
    setupSocketListeners();

    // Fetch initial data
    fetchInitialData();

    // Setup auto refresh
    setupAutoRefresh();

    // Apply saved theme
    applySavedTheme();
});

// ===================================
// EVENT LISTENERS
// ===================================

function setupEventListeners() {
    // Dark Mode Toggle
    darkModeToggle.addEventListener('click', toggleDarkMode);

    // Sidebar Toggle
    toggleSidebarBtn.addEventListener('click', () => {
        sidebar.classList.add('active');
        sidebarOverlay.classList.add('active');
    });

    closeSidebarBtn.addEventListener('click', () => {
        sidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
    });

    sidebarOverlay.addEventListener('click', () => {
        sidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
    });

    // Sidebar Menu
    menuLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = link.getAttribute('data-section');
            switchSection(section);

            // Close sidebar on mobile
            if (window.innerWidth <= 768) {
                sidebar.classList.remove('active');
                sidebarOverlay.classList.remove('active');
            }
        });
    });

    // Settings
    saveSettingsBtn.addEventListener('click', saveSettings);

    // Export
    exportCSVBtn.addEventListener('click', exportData('csv'));
    exportPDFBtn.addEventListener('click', exportData('pdf'));

    // Logout
    logoutBtn.addEventListener('click', () => {
        console.log('Logout clicked');
        alert('Logging out...');
        window.location.href = '/';
    });
}

// ===================================
// DARK MODE
// ===================================

function toggleDarkMode() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', isDark);

    // Update icon
    darkModeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';

    // Update charts theme
    updateChartsTheme();
}

function applySavedTheme() {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
        darkModeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    }
}

function updateChartsTheme() {
    const isDark = document.body.classList.contains('dark-mode');
    const textColor = isDark ? '#f8f9fa' : '#212529';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';

    if (barChart) {
        barChart.options.plugins.legend.labels.color = textColor;
        barChart.options.scales.x.ticks.color = textColor;
        barChart.options.scales.y.ticks.color = textColor;
        barChart.options.scales.x.grid.color = gridColor;
        barChart.options.scales.y.grid.color = gridColor;
        barChart.update();
    }

    if (pieChart) {
        pieChart.options.plugins.legend.labels.color = textColor;
        pieChart.update();
    }

    if (trendChart) {
        trendChart.options.plugins.legend.labels.color = textColor;
        trendChart.options.scales.x.ticks.color = textColor;
        trendChart.options.scales.y.ticks.color = textColor;
        trendChart.options.scales.x.grid.color = gridColor;
        trendChart.options.scales.y.grid.color = gridColor;
        trendChart.update();
    }
}

// ===================================
// SECTION SWITCHING
// ===================================

function switchSection(sectionName) {
    // Hide all sections
    contentSections.forEach(section => {
        section.classList.remove('active');
    });

    // Show selected section
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }

    // Update menu active state
    menuLinks.forEach(link => {
        link.parentElement.classList.remove('active');
    });

    const activeLink = document.querySelector(`[data-section="${sectionName}"]`);
    if (activeLink) {
        activeLink.parentElement.classList.add('active');
    }

    // Update page title
    const titles = {
        dashboard: 'Electronic Voting Machine Dashboard',
        results: 'Live Voting Results',
        analytics: 'Analytics & Insights',
        logs: 'Voter Logs',
        status: 'System Health Monitor',
        auth: 'AI Authentication Statistics',
        export: 'Export Data',
        settings: 'System Settings'
    };

    pageTitle.textContent = titles[sectionName] || 'Dashboard';
}

// ===================================
// CHARTS
// ===================================

function initializeCharts() {
    const isDark = document.body.classList.contains('dark-mode');
    const textColor = isDark ? '#f8f9fa' : '#212529';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';

    // Bar Chart
    const barCtx = document.getElementById('barChart')?.getContext('2d');
    if (barCtx) {
        barChart = new Chart(barCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Votes Received',
                    data: [],
                    backgroundColor: [
                        'rgba(13, 110, 253, 0.8)',
                        'rgba(25, 135, 84, 0.8)',
                        'rgba(220, 53, 69, 0.8)',
                        'rgba(255, 193, 7, 0.8)',
                        'rgba(13, 202, 240, 0.8)'
                    ],
                    borderColor: [
                        'rgb(13, 110, 253)',
                        'rgb(25, 135, 84)',
                        'rgb(220, 53, 69)',
                        'rgb(255, 193, 7)',
                        'rgb(13, 202, 240)'
                    ],
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                plugins: {
                    legend: {
                        labels: { color: textColor, font: { size: 13 } }
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        grid: { color: gridColor },
                        ticks: { color: textColor }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { color: textColor }
                    }
                }
            }
        });
    }

    // Pie Chart
    const pieCtx = document.getElementById('pieChart')?.getContext('2d');
    if (pieCtx) {
        pieChart = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: [
                        'rgba(13, 110, 253, 0.8)',
                        'rgba(25, 135, 84, 0.8)',
                        'rgba(220, 53, 69, 0.8)',
                        'rgba(255, 193, 7, 0.8)',
                        'rgba(13, 202, 240, 0.8)'
                    ],
                    borderColor: [
                        'rgb(13, 110, 253)',
                        'rgb(25, 135, 84)',
                        'rgb(220, 53, 69)',
                        'rgb(255, 193, 7)',
                        'rgb(13, 202, 240)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: textColor, font: { size: 13 } }
                    }
                }
            }
        });
    }

    // Trend Chart
    const trendCtx = document.getElementById('trendChart')?.getContext('2d');
    if (trendCtx) {
        trendChart = new Chart(trendCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Votes Over Time',
                    data: [],
                    borderColor: 'rgb(13, 110, 253)',
                    backgroundColor: 'rgba(13, 110, 253, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: 'rgb(13, 110, 253)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: textColor, font: { size: 13 } }
                    }
                },
                scales: {
                    x: {
                        grid: { color: gridColor },
                        ticks: { color: textColor }
                    },
                    y: {
                        beginAtZero: true,
                        grid: { color: gridColor },
                        ticks: { color: textColor }
                    }
                }
            }
        });
    }
}

function updateCharts(candidates) {
    if (!candidates || candidates.length === 0) return;

    // Bar Chart
    if (barChart) {
        barChart.data.labels = candidates.map(c => c.name);
        barChart.data.datasets[0].data = candidates.map(c => c.vote_count || 0);
        barChart.update();
    }

    // Pie Chart
    if (pieChart) {
        pieChart.data.labels = candidates.map(c => c.name);
        pieChart.data.datasets[0].data = candidates.map(c => c.vote_count || 0);
        pieChart.update();
    }
}

// ===================================
// SOCKET.IO LISTENERS
// ===================================

function setupSocketListeners() {
    socket.on('connect', () => {
        console.log('✅ Connected to server');
        updateServerStatus(true);
    });

    socket.on('disconnect', () => {
        console.log('❌ Disconnected from server');
        updateServerStatus(false);
    });

    socket.on('voteUpdated', (data) => {
        console.log('📊 Vote updated:', data);
        refreshDashboard();
        addVoteToLogs(data);
    });

    socket.on('fingerprintScan', (data) => {
        console.log('🔍 Fingerprint scan event received:', data);

        // ✅ VALID vote only → open party selection popup
        if (data.status === 'valid') {
            console.log('✨ Valid scan! Attempting to open popup...');
            // alert('Identity Verified! Opening Vote Popup...'); // Temporary debug alert
            openPartyPopup(data.voter_name || '');
        } else if (data.status === 'multiple') {
            console.warn('⚠️ Duplicate vote attempt detected for:', data.voter_id);
        } else {
            console.error('❌ Invalid scan detected:', data.voter_id);
        }

        // Refresh stats + logs on any scan (Move after popup call)
        refreshDashboard();
        dashboardData.lastVoteTime = new Date();
        updateLastVoteTime();
    });

    socket.on('initialData', (data) => {
        console.log('📥 Initial data received:', data);
        if (data.candidates) {
            dashboardData.candidates = data.candidates;
            updateCandidateDisplay(data.candidates);
        }
    });

    socket.on('statsUpdate', (stats) => {
        console.log('📈 Stats update:', stats);
        updateStatistics(stats);
    });

    socket.on('voterStats', (stats) => {
        console.log('📊 Voter stats:', stats);
        updateVoterStats(stats);
    });

    socket.on('resultsUpdate', (results) => {
        console.log('📋 Results update:', results);
        updateCandidateDisplay(results);
        updateResultsDisplay(results);
    });

    socket.on('votesReset', () => {
        console.log('🔄 Votes reset');
        resetDashboard();
    });
}

function updateServerStatus(connected) {
    if (connected) {
        serverStatus.textContent = '● Online';
        serverStatusDot.classList.add('online');
    } else {
        serverStatus.textContent = '● Offline';
        serverStatusDot.classList.remove('online');
    }
}

// ===================================
// DATA FETCHING
// ===================================

function fetchInitialData() {
    const fetchOpts = { cache: 'no-store' };
    Promise.all([
        fetch('/api/votes/results', fetchOpts).then(r => r.json()),
        fetch('/api/votes/statistics', fetchOpts).then(r => r.json()),
        fetch('/stats', fetchOpts).then(r => r.json()),
        fetch('/logs?limit=50', fetchOpts).then(r => r.json())
    ])
        .then(([resultsRes, statsRes, voterStatsRes, logsRes]) => {
            const candidates = resultsRes.success ? resultsRes.data : [];

            if (resultsRes.success) {
                dashboardData.candidates = resultsRes.data;
                updateCandidateDisplay(resultsRes.data);
                updateCharts(resultsRes.data);
            }
            if (statsRes.success) {
                updateStatistics(statsRes.data);
            }
            // Real voter auth stats from logs table
            if (voterStatsRes && voterStatsRes.validVotes !== undefined) {
                updateVoterStats(voterStatsRes);
                // Update ALL dashboard sections with live data
                updateAllDashboardStats(voterStatsRes, candidates);
            }
            // Real voter logs from logs table
            if (logsRes && logsRes.success) {
                updateLogsTable(logsRes.data);
                // Update Analytics section with real log data
                updateAnalytics(logsRes.data, voterStatsRes, candidates);
            }
        })
        .catch(error => console.error('❌ Error fetching initial data:', error));
}

function fetchVoterStats() {
    fetch('/stats', { cache: 'no-store' })
        .then(r => r.json())
        .then(data => { if (data.validVotes !== undefined) updateVoterStats(data); })
        .catch(err => console.error('Error fetching voter stats:', err));
}

function fetchRecentLogs() {
    fetch('/logs?limit=50', { cache: 'no-store' })
        .then(r => r.json())
        .then(res => { if (res.success) updateLogsTable(res.data); })
        .catch(err => console.error('Error fetching logs:', err));
}

function refreshDashboard() {
    fetchInitialData();
}

// ===================================
// ANALYTICS - Real Data
// ===================================

function updateAnalytics(logs, voterStats, candidates) {
    // --- 1. Trend Chart: Votes over time (group by hour) ---
    if (trendChart && logs && logs.length > 0) {
        const hourMap = {};
        logs.forEach(log => {
            const d = new Date(log.timestamp);
            const key = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' + d.getHours() + ':00';
            hourMap[key] = (hourMap[key] || 0) + 1;
        });
        const sortedKeys = Object.keys(hourMap).reverse();
        trendChart.data.labels = sortedKeys;
        trendChart.data.datasets[0].data = sortedKeys.map(k => hourMap[k]);
        trendChart.update();
    }

    // --- 2. Analytics Stats Panel ---
    const statsDiv = document.getElementById('analyticsStats');
    if (!statsDiv) return;

    const totalScans = logs ? logs.length : 0;
    const validVotes = voterStats ? (voterStats.validVotes || 0) : 0;
    const multipleVotes = voterStats ? (voterStats.multipleVotes || 0) : 0;
    const invalidVotes = voterStats ? (voterStats.invalidVotes || 0) : 0;
    const successRate = totalScans > 0 ? ((validVotes / totalScans) * 100).toFixed(1) : 0;
    const fraudRate = totalScans > 0 ? (((multipleVotes + invalidVotes) / totalScans) * 100).toFixed(1) : 0;

    // Find leading candidate
    let leadingCandidate = '—';
    let maxVotes = 0;
    if (candidates && candidates.length > 0) {
        candidates.forEach(c => {
            if ((c.vote_count || 0) > maxVotes) {
                maxVotes = c.vote_count || 0;
                leadingCandidate = c.name;
            }
        });
    }

    statsDiv.innerHTML = `
        <div class="mb-3 p-3" style="background: linear-gradient(135deg, #0ea5e9, #2563eb); border-radius: 12px; color: white;">
            <div class="d-flex justify-content-between align-items-center">
                <span style="font-size: 0.85rem; opacity: 0.9;"><i class="fas fa-fingerprint me-1"></i> Total Scans</span>
                <span class="fw-bold fs-4">${totalScans}</span>
            </div>
        </div>
        <div class="mb-3 p-3" style="background: linear-gradient(135deg, #10b981, #059669); border-radius: 12px; color: white;">
            <div class="d-flex justify-content-between align-items-center">
                <span style="font-size: 0.85rem; opacity: 0.9;"><i class="fas fa-check-circle me-1"></i> Success Rate</span>
                <span class="fw-bold fs-4">${successRate}%</span>
            </div>
        </div>
        <div class="mb-3 p-3" style="background: linear-gradient(135deg, #f59e0b, #d97706); border-radius: 12px; color: white;">
            <div class="d-flex justify-content-between align-items-center">
                <span style="font-size: 0.85rem; opacity: 0.9;"><i class="fas fa-shield-alt me-1"></i> Fraud Attempts</span>
                <span class="fw-bold fs-4">${fraudRate}%</span>
            </div>
        </div>
        <div class="mb-3 p-3" style="background: linear-gradient(135deg, #8b5cf6, #7c3aed); border-radius: 12px; color: white;">
            <div class="d-flex justify-content-between align-items-center">
                <span style="font-size: 0.85rem; opacity: 0.9;"><i class="fas fa-trophy me-1"></i> Leading</span>
                <span class="fw-bold" style="font-size: 1.1rem;">${leadingCandidate}</span>
            </div>
        </div>
        <div class="p-3" style="background: #f1f5f9; border-radius: 12px;">
            <div class="d-flex justify-content-between mb-2">
                <small class="text-muted">Valid Votes</small>
                <small class="fw-bold text-success">${validVotes}</small>
            </div>
            <div class="d-flex justify-content-between mb-2">
                <small class="text-muted">Multiple Attempts</small>
                <small class="fw-bold text-warning">${multipleVotes}</small>
            </div>
            <div class="d-flex justify-content-between">
                <small class="text-muted">Invalid Scans</small>
                <small class="fw-bold text-danger">${invalidVotes}</small>
            </div>
        </div>
    `;
}

// ===================================
// UI UPDATES
// ===================================

function updateCandidateDisplay(candidates) {
    const container = document.getElementById('candidatesContainer');
    if (!container) return;

    container.innerHTML = '';

    if (!candidates || candidates.length === 0) {
        container.innerHTML = '<div class="col-12"><p class="text-center text-muted">No candidates available</p></div>';
        return;
    }

    // Sort by votes DESC to show leader first
    const sorted = [...candidates].sort((a,b) => (b.vote_count||0) - (a.vote_count||0));

    // Use validVotes from logs as the "Truth" for total count if available
    const totalVotes = (dashboardData.voterStats && dashboardData.voterStats.validVotes) 
        ? dashboardData.voterStats.validVotes 
        : candidates.reduce((sum, c) => sum + (c.vote_count || 0), 0);
    
    const maxVotes = sorted[0].vote_count || 0;

    sorted.forEach((candidate, index) => {
        const voteCount = candidate.vote_count || 0;
        const percentage = totalVotes > 0 ? ((voteCount / totalVotes) * 100).toFixed(1) : 0;
        const isLeader = index === 0 && voteCount > 0;

        const card = document.createElement('div');
        card.className = 'col-md-6 col-lg-3';
        card.innerHTML = `
            <div class="candidate-card ${isLeader ? 'leader-card' : ''}">
                ${isLeader ? '<div class="leader-badge"><i class="fas fa-crown"></i> LEADING</div>' : ''}
                <div class="candidate-header">
                    <div class="candidate-symbol">${candidate.symbol || '○'}</div>
                    <div class="candidate-name">${candidate.name}</div>
                    <div class="candidate-party">${candidate.party || 'Independent'}</div>
                </div>
                <div class="candidate-body">
                    <div class="vote-count">
                        <div class="vote-count-label">Votes</div>
                        <div class="vote-count-value">${voteCount}</div>
                    </div>
                    <div class="vote-percentage">
                        <div class="percentage-value">${percentage}%</div>
                        <div class="percentage-label">Vote Share</div>
                    </div>
                    <div class="progress-bar" style="height: 6px; background: #f1f5f9; border-radius: 10px; overflow: hidden; margin-top: 10px;">
                        <div class="progress-fill" style="width: ${percentage}%; height: 100%; background: ${isLeader ? 'linear-gradient(90deg, #10b981, #059669)' : '#3b82f6'}; border-radius: 10px; transition: width 0.5s ease-in-out;"></div>
                    </div>
                </div>
            </div>
        `;
        container.appendChild(card);
    });

    updateCharts(candidates);
}

function updateResultsDisplay(candidates) {
    const container = document.getElementById('resultsContainer');
    if (!container) return;

    container.innerHTML = '';

    // Sort by votes DESC
    const sorted = [...candidates].sort((a,b) => (b.vote_count||0) - (a.vote_count||0));
    
    // Use validVotes from logs as the "Truth" for total count
    const totalVotes = (dashboardData.voterStats && dashboardData.voterStats.validVotes) 
        ? dashboardData.voterStats.validVotes 
        : sorted.reduce((sum, c) => sum + (c.vote_count || 0), 0);

    sorted.forEach((candidate, index) => {
        const voteCount = candidate.vote_count || 0;
        const percentage = totalVotes > 0 ? ((voteCount / totalVotes) * 100).toFixed(1) : 0;
        const isLeader = index === 0 && voteCount > 0;
        
        // Victory Confidence (Simulated based on lead over next candidate)
        let confidence = 'Low';
        if (isLeader && sorted.length > 1) {
            const gap = voteCount - (sorted[1].vote_count || 0);
            if (gap > 10) confidence = 'Very High';
            else if (gap > 5) confidence = 'Moderate';
        }

        const card = document.createElement('div');
        card.className = 'col-lg-6';
        card.innerHTML = `
            <div class="candidate-card ${isLeader ? 'leader-card-alt' : ''}">
                <div class="candidate-header d-flex justify-content-between align-items-center">
                    <div class="d-flex align-items-center">
                        <div class="candidate-symbol me-3">${candidate.symbol || '○'}</div>
                        <div>
                            <div class="candidate-name fs-5">${candidate.name}</div>
                            <div class="candidate-party small opacity-75">${candidate.party || 'Independent'}</div>
                        </div>
                    </div>
                    ${isLeader ? '<span class="badge bg-success"><i class="fas fa-trophy"></i> LEADER</span>' : `<span class="badge bg-light text-dark">#${index + 1}</span>`}
                </div>
                <div class="candidate-body mt-3">
                    <div class="d-flex justify-content-between mb-1">
                        <span class="text-muted small">Vote Share</span>
                        <span class="fw-bold">${percentage}%</span>
                    </div>
                    <div class="progress mb-3" style="height: 10px; border-radius: 20px;">
                        <div class="progress-bar ${isLeader ? 'bg-success' : 'bg-primary'}" role="progressbar" style="width: ${percentage}%"></div>
                    </div>
                    <div class="d-flex justify-content-around bg-light p-2 rounded-3">
                        <div class="text-center">
                            <div class="small text-muted">Total Votes</div>
                            <div class="fw-bold">${voteCount}</div>
                        </div>
                        <div class="text-center border-start ps-3">
                            <div class="small text-muted">Win Confidence</div>
                            <div class="fw-bold ${isLeader ? 'text-success' : 'text-muted'}">${isLeader ? confidence : '--'}</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

function updateStatistics(stats) {
    if (!stats) return;

    // We prioritize voterStats.validVotes (from logs) over the votes table count
    // to ensure dashboard consistency. If voterStats isn't loaded yet, we use this.
    const currentDisplay = document.getElementById('totalVotes').textContent;
    if (currentDisplay === '0' || currentDisplay === '') {
        document.getElementById('totalVotes').textContent = stats.total_votes || 0;
    }
    dashboardData.totalVotes = stats.total_votes || 0;
}

// Update ALL top stat boxes + system health + auth section with live data
function updateAllDashboardStats(voterStats, candidates) {
    if (!voterStats) return;

    const validVotes = voterStats.validVotes || 0;
    const multipleVotes = voterStats.multipleVotes || 0;
    const invalidVotes = voterStats.invalidVotes || 0;
    const totalScans = validVotes + multipleVotes + invalidVotes;
    const accuracy = totalScans > 0 ? ((validVotes / totalScans) * 100).toFixed(1) : '0';

    // --- Main Page Top Stat Cards ---
    // Now showing ALL valid scans as "Total Votes" to match the voter log section
    const totalVotesEl = document.getElementById('totalVotes');
    if (totalVotesEl) totalVotesEl.textContent = validVotes;

    const totalScansEl = document.getElementById('totalScans');
    if (totalScansEl) totalScansEl.textContent = totalScans;

    const authAccuracyEl = document.getElementById('authAccuracy');
    if (authAccuracyEl) authAccuracyEl.textContent = accuracy + '%';

    // Fetch registered voters count
    fetch('/api/voters', { cache: 'no-store' })
        .then(r => r.json())
        .then(data => {
            const regEl = document.getElementById('registeredVoters');
            if (regEl && data.data) regEl.textContent = data.data.length;
        }).catch(() => { });

    // --- AI Auth Stats Section ---
    const authAccuracyCard = document.getElementById('authAccuracyCard');
    if (authAccuracyCard) authAccuracyCard.textContent = accuracy + '%';

    // --- System Health Section ---
    updateSystemHealth();

    // --- Live Results Section ---
    if (candidates) updateResultsDisplay(candidates);
}

// Update voter auth stats (from /stats endpoint — MySQL logs table)
function updateVoterStats(stats) {
    if (!stats) return;
    dashboardData.voterStats = stats;

    // AI Auth Stats Section IDs
    const validEl = document.getElementById('validVotes');
    const multipleEl = document.getElementById('multipleVotes');
    const invalidEl = document.getElementById('invalidVotes');

    if (validEl) validEl.textContent = stats.validVotes || 0;
    if (multipleEl) multipleEl.textContent = stats.multipleVotes || 0;
    if (invalidEl) invalidEl.textContent = stats.invalidVotes || 0;

    // Voter Logs Section Cards IDs
    const validCountEl = document.getElementById('validCount');
    const multiCountEl = document.getElementById('multiCount');
    const invalidCountEl = document.getElementById('invalidCount');

    if (validCountEl) validCountEl.textContent = stats.validVotes || 0;
    if (multiCountEl) multiCountEl.textContent = stats.multipleVotes || 0;
    if (invalidCountEl) invalidCountEl.textContent = stats.invalidVotes || 0;

    // Security Engine - Blocked Threats
    const blockedThreatsEl = document.getElementById('blockedThreats');
    if (blockedThreatsEl) {
        const threatsCount = (stats.multipleVotes || 0) + (stats.invalidVotes || 0);
        blockedThreatsEl.textContent = threatsCount;
    }
}

// Status badge helper
function statusBadge(status) {
    const map = {
        valid: { color: '#198754', label: '✅ Valid' },
        multiple: { color: '#fd7e14', label: '⚠️ Multiple' },
        invalid: { color: '#dc3545', label: '❌ Invalid' }
    };
    const s = map[status] || { color: '#6c757d', label: status };
    return `<span style="color:${s.color};font-weight:600">${s.label}</span>`;
}

let currentLogs = [];

function updateLogsTable(logs) {
    currentLogs = logs;
    const tbody = document.getElementById('logsTableBody');
    if (!tbody) return;

    if (!logs || logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No votes recorded yet</td></tr>';
        return;
    }

    tbody.innerHTML = logs.map(log => `
        <tr>
            <td class="align-middle">${log.voter_id}</td>
            <td class="align-middle">${log.voter_name || '<span class="text-muted">Unknown</span>'}</td>
            <td class="align-middle">${statusBadge(log.status)}</td>
            <td class="align-middle">${new Date(log.timestamp).toLocaleString()}</td>
            <td class="align-middle text-center">
                <button class="btn btn-sm btn-outline-primary" onclick="window.viewRealVoterDetails(${log.id})">
                    <i class="fas fa-eye"></i> View
                </button>
            </td>
        </tr>
    `).join('');
}

window.viewRealVoterDetails = function (logId) {
    const log = currentLogs.find(l => l.id === logId);
    if (!log) return;

    document.getElementById('detailName').textContent = log.voter_name || 'Unknown';
    document.getElementById('detailId').textContent = log.voter_id || 'N/A';

    // Status formatting
    const statusMap = {
        valid: '<span class="badge bg-success" style="font-size: 0.9rem;">Valid Vote</span>',
        multiple: '<span class="badge bg-warning text-dark" style="font-size: 0.9rem;">Multiple Attempt</span>',
        invalid: '<span class="badge bg-danger" style="font-size: 0.9rem;">Invalid Voter</span>'
    };
    document.getElementById('detailStatus').innerHTML = statusMap[log.status] || `<span class="badge bg-secondary">${log.status}</span>`;

    document.getElementById('detailTime').textContent = new Date(log.timestamp).toLocaleString();

    // Determine attempt count/flag
    let attempts = '1';
    let flag = '<span class="text-muted">None</span>';

    if (log.status === 'multiple') {
        attempts = '2+';
        flag = '<span class="text-warning fw-bold"><i class="fas fa-exclamation-triangle"></i> Duplicate Vote Blocked by System</span>';
    } else if (log.status === 'invalid') {
        attempts = '1';
        flag = '<span class="text-danger fw-bold"><i class="fas fa-ban"></i> Fingerprint Not Found in Citizen Database</span>';
    } else {
        flag = '<span class="text-success fw-bold"><i class="fas fa-check-circle"></i> Vote Successfully Registered</span>';
    }

    document.getElementById('detailAttempts').textContent = attempts;
    document.getElementById('detailFlag').innerHTML = flag;

    // Show modal
    const modalEl = document.getElementById('voterDetailModal');
    const bsModal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
    bsModal.show();
}

function addVoteToLogs(data) {
    dashboardData.lastVoteTime = new Date();
    updateLastVoteTime();
}

function updateLastVoteTime() {
    const lastVoteTimeEl = document.getElementById('lastVoteTime');
    const lastVoteAgoEl = document.getElementById('lastVoteAgo');

    if (dashboardData.lastVoteTime) {
        lastVoteTimeEl.textContent = dashboardData.lastVoteTime.toLocaleTimeString();
        lastVoteAgoEl.textContent = 'just now';
    }
}

function resetDashboard() {
    document.getElementById('totalVotes').textContent = '0';
    document.getElementById('activeDevices').textContent = '0';
    document.getElementById('votingLocations').textContent = '0';
    document.getElementById('candidatesContainer').innerHTML = '';
    document.getElementById('logsTableBody').innerHTML = '<tr><td colspan="5" class="text-center text-muted">No votes recorded yet</td></tr>';

    if (barChart) {
        barChart.data.labels = [];
        barChart.data.datasets[0].data = [];
        barChart.update();
    }
    if (pieChart) {
        pieChart.data.labels = [];
        pieChart.data.datasets[0].data = [];
        pieChart.update();
    }
}

// ===================================
// AUTO REFRESH
// ===================================

function setupAutoRefresh() {
    setInterval(() => {
        if (socket.connected) {
            socket.emit('requestUpdate');
        }
    }, dashboardData.refreshInterval);
}

// ===================================
// SETTINGS
// ===================================

function saveSettings() {
    const refreshInterval = parseInt(refreshIntervalInput.value) * 1000;
    const enableAnimations = document.getElementById('enableAnimations').checked;

    dashboardData.refreshInterval = refreshInterval;
    localStorage.setItem('refreshInterval', refreshInterval);
    localStorage.setItem('enableAnimations', enableAnimations);

    alert('Settings saved successfully!');
}

function loadSettings() {
    const savedInterval = localStorage.getItem('refreshInterval');
    const savedAnimations = localStorage.getItem('enableAnimations');

    if (savedInterval) {
        dashboardData.refreshInterval = parseInt(savedInterval);
        refreshIntervalInput.value = (parseInt(savedInterval) / 1000).toString();
    }

    if (savedAnimations !== null) {
        document.getElementById('enableAnimations').checked = savedAnimations === 'true';
    }
}

// ===================================
// EXPORT DATA
// ===================================

function exportData(format) {
    return () => {
        fetch('/api/votes/recent?limit=1000')
            .then(r => r.json())
            .then(res => {
                if (res.success) {
                    if (format === 'csv') {
                        exportToCSV(res.data);
                    } else if (format === 'pdf') {
                        exportToPDF(res.data);
                    }
                }
            })
            .catch(error => console.error('Error exporting data:', error));
    };
}

function exportToCSV(data) {
    const headers = ['ID', 'Candidate Name', 'Candidate ID', 'Timestamp', 'Device ID', 'Location'];
    const rows = data.map(vote => [
        vote.id,
        vote.candidate_name,
        vote.candidate_id,
        new Date(vote.timestamp).toLocaleString(),
        vote.device_id || 'Unknown',
        vote.location || 'Unknown'
    ]);

    let csv = headers.join(',') + '\n';
    rows.forEach(row => {
        csv += row.map(cell => `"${cell}"`).join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evm-votes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
}

function exportToPDF(data) {
    alert('PDF export requires additional library. For now, use CSV export or implement using a library like jsPDF.');
    // TODO: Implement PDF export using jsPDF library
}

// ===================================
// UTILITY FUNCTIONS
// ===================================

function formatTime(date) {
    if (!date) return '--:--:--';
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

// ===================================
// SYSTEM HEALTH MONITOR (Live)
// ===================================

function updateSystemHealth() {
    // 1. Node.js Server
    fetch('/api/health', { cache: 'no-store' })
        .then(r => r.json())
        .then(data => {
            setHealth('serverHealth', 'serverHealthText', true, 'Online & Running');
        })
        .catch(() => {
            setHealth('serverHealth', 'serverHealthText', false, 'Offline');
        });

    // 2. MySQL Database
    fetch('/api/votes/total', { cache: 'no-store' })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                setHealth('dbHealth', 'dbHealthText', true, 'Connected & Responsive');
            } else {
                setHealth('dbHealth', 'dbHealthText', false, 'Connection Error');
            }
        })
        .catch(() => {
            setHealth('dbHealth', 'dbHealthText', false, 'Disconnected');
        });

    // 3. ESP32 Scanner — check if any scan happened recently
    if (dashboardData.lastVoteTime) {
        const ago = Date.now() - dashboardData.lastVoteTime.getTime();
        if (ago < 300000) { // Last scan within 5 min
            setHealth('esp32Health', 'esp32HealthText', true, 'Active — Last scan ' + Math.round(ago / 1000) + 's ago');
        } else {
            setHealth('esp32Health', 'esp32HealthText', 'warning', 'Idle — No scan in 5+ min');
        }
    } else {
        setHealth('esp32Health', 'esp32HealthText', 'warning', 'Awaiting first scan...');
    }

    // 4. Socket.IO
    if (socket && socket.connected) {
        setHealth('socketHealth', 'socketHealthText', true, 'Connected (Real-time ON)');
    } else {
        setHealth('socketHealth', 'socketHealthText', false, 'Disconnected');
    }
}

function setHealth(dotId, textId, status, text) {
    const dot = document.getElementById(dotId);
    const txt = document.getElementById(textId);
    if (dot) {
        dot.classList.remove('online', 'offline', 'warning-health');
        if (status === true) dot.classList.add('online');
        else if (status === 'warning') dot.classList.add('warning-health');
        else dot.classList.add('offline');
    }
    if (txt) txt.textContent = text;
}

// Initialize on ready
console.log('📊 EVM Dashboard v2.0 - Modern Admin Panel Ready');

// ===================================
// PARTY SELECTION POPUP
// ===================================

const POPUP_DURATION = 20; // seconds
let partyPopupTimer = null;
let partyPopupTick = null;
let partyVoteCast = false;

// Party accent colours (cycles if more than 4 candidates)
const PARTY_COLORS = ['#3b82f6', '#8b5cf6', '#ef4444', '#10b981', '#f59e0b', '#06b6d4'];

function openPartyPopup(voterName) {
    console.log('🔓 Opening Party Selection Popup for:', voterName);
    // alert('VERIFIED: Opening Vote Selection for ' + (voterName || 'Voter')); 
    
    partyVoteCast = false;

    // Set voter name in strip
    const nameEl = document.getElementById('partyVoterName');
    if (nameEl) nameEl.textContent = voterName ? `Voter: ${voterName}` : 'Voter Authenticated';

    // Show overlay — must explicitly set flex so it centers content
    const overlay = document.getElementById('partyPopupOverlay');
    if (!overlay) {
        console.error('❌ partyPopupOverlay element not found!');
        return;
    }
    
    overlay.classList.remove('hiding');
    overlay.style.display = 'flex';
    overlay.style.opacity = '1';
    overlay.style.visibility = 'visible';

    // Load candidates from backend and render buttons
    fetch('/candidates', { cache: 'no-store' })
        .then(r => r.json())
        .then(res => {
            console.log('📦 /candidates response:', res);
            if (res.success && res.data && res.data.length > 0) {
                renderPartyButtons(res.data);
            } else {
                document.getElementById('partyGrid').innerHTML =
                    '<p style="color:#64748b;text-align:center;grid-column:1/-1;padding:20px;">No parties available.</p>';
            }
        })
        .catch(err => {
            console.error('❌ Failed to load candidates:', err);
            document.getElementById('partyGrid').innerHTML =
                '<p style="color:#ef4444;text-align:center;grid-column:1/-1;padding:20px;">Failed to load parties.</p>';
        });

    // Start 20-second countdown
    startPartyTimer();

    // Dismiss button
    document.getElementById('partyDismissBtn').onclick = () => closePartyPopup();
}

function renderPartyButtons(candidates) {
    const grid = document.getElementById('partyGrid');
    if (!grid) { console.error('❌ partyGrid element not found!'); return; }
    grid.innerHTML = '';

    console.log('🗳️ Rendering', candidates.length, 'party buttons:', candidates);

    // Party-specific colour palette
    const partyMeta = {
        'A': { color: '#f97316', bg: 'linear-gradient(135deg,#f97316,#ea580c)', icon: '🅰️' },
        'B': { color: '#3b82f6', bg: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', icon: '🅱️' },
        'C': { color: '#ef4444', bg: 'linear-gradient(135deg,#ef4444,#b91c1c)', icon: '©️' },
        'D': { color: '#10b981', bg: 'linear-gradient(135deg,#10b981,#059669)', icon: '🆔' }
    };
    const fallbackColors = ['#3b82f6', '#8b5cf6', '#ef4444', '#10b981', '#f59e0b', '#06b6d4'];
    const fallbackIcons = ['🗳️', '🏛️', '⭐', '🌿', '🔷', '🎯'];

    candidates.forEach((c, idx) => {
        const meta = partyMeta[c.party] || partyMeta[c.symbol] || {};
        const color = meta.color || fallbackColors[idx % fallbackColors.length];
        const bg = meta.bg || `linear-gradient(135deg,${color},${color}cc)`;
        const icon = meta.icon || fallbackIcons[idx % fallbackIcons.length];

        const btn = document.createElement('button');
        btn.className = 'party-btn';
        btn.id = `partyBtn_${c.id}`;
        btn.style.cssText = `--party-color:${color};`;
        btn.innerHTML = `
            <div class="party-btn-badge" style="background:${bg};width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.6rem;margin-bottom:6px;">${icon}</div>
            <div class="party-btn-abbr" style="font-size:1.1rem;font-weight:800;color:${color};letter-spacing:0.05em;">${c.party || c.symbol || '?'}</div>
            <div class="party-btn-name" style="font-size:0.72rem;font-weight:500;color:#94a3b8;margin-top:2px;line-height:1.3;">${c.name}</div>
        `;
        btn.addEventListener('click', () => castPartyVote(c.id, btn));
        grid.appendChild(btn);
        console.log('✅ Added button for:', c.name);
    });
}

function castPartyVote(candidateId, btnEl) {
    if (partyVoteCast) return; // prevent double click
    partyVoteCast = true;

    // Disable all buttons visually
    document.querySelectorAll('.party-btn').forEach(b => {
        b.style.opacity = '0.4';
        b.style.pointerEvents = 'none';
    });

    // Highlight selected button
    btnEl.style.opacity = '1';
    btnEl.classList.add('voted-success');

    // Send vote to backend
    fetch('/vote-party', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidate_id: candidateId })
    })
        .then(r => r.json())
        .then(res => {
            if (res.success) {
                console.log('✅ Party vote cast:', res.message);
                // Refresh dashboard data immediately
                refreshDashboard();
            } else {
                console.error('❌ Party vote failed:', res.message);
            }
        })
        .catch(err => console.error('❌ /vote-party error:', err))
        .finally(() => {
            // Close popup after 1.5s so user sees the selected state
            setTimeout(() => closePartyPopup(), 1500);
        });
}

function startPartyTimer() {
    // Reset timer bar
    const bar = document.getElementById('partyTimerBar');
    const secEl = document.getElementById('partyTimerSec');
    let remaining = POPUP_DURATION;

    if (bar) bar.style.width = '100%';
    if (secEl) secEl.textContent = remaining;

    // Clear any previous timers
    clearInterval(partyPopupTick);
    clearTimeout(partyPopupTimer);

    partyPopupTick = setInterval(() => {
        remaining--;
        const pct = (remaining / POPUP_DURATION) * 100;

        if (bar) bar.style.width = pct + '%';
        if (secEl) secEl.textContent = remaining;

        // Change bar colour to red in last 5 seconds
        if (remaining <= 5 && bar) {
            bar.style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
        }

        if (remaining <= 0) {
            clearInterval(partyPopupTick);
        }
    }, 1000);

    partyPopupTimer = setTimeout(() => {
        clearInterval(partyPopupTick);
        closePartyPopup();
    }, POPUP_DURATION * 1000);
}

function closePartyPopup() {
    clearInterval(partyPopupTick);
    clearTimeout(partyPopupTimer);

    const overlay = document.getElementById('partyPopupOverlay');
    overlay.classList.add('hiding');
    setTimeout(() => {
        overlay.style.display = 'none';
        overlay.classList.remove('hiding');
        // Reset timer bar colour for next time
        const bar = document.getElementById('partyTimerBar');
        if (bar) bar.style.background = 'linear-gradient(90deg, #3b82f6, #8b5cf6)';
    }, 350);
}

// ===================================
// BLOCKCHAIN FUNCTIONS
// ===================================

async function refreshBlockchain() {
    try {
        // Fetch Status
        const statusRes = await fetch('/api/blockchain/status');
        const statusData = await statusRes.json();

        if (statusData.success) {
            const s = statusData.data;
            if (document.getElementById('bcTotalBlocks')) document.getElementById('bcTotalBlocks').textContent = s.total_blocks;
            if (document.getElementById('bcLastHash')) document.getElementById('bcLastHash').textContent = s.last_block_hash ? s.last_block_hash.substring(0, 24) + '...' : '--';

            const badge = document.getElementById('bcStatusBadge');
            if (badge) {
                if (s.chain_valid) {
                    badge.innerHTML = 'Chain Verified <i class="fas fa-check-circle"></i>';
                    badge.style.color = '#10b981';
                    badge.style.background = 'rgba(16, 185, 129, 0.15)';
                } else {
                    badge.innerHTML = 'TAMPERED DETECTED <i class="fas fa-exclamation-triangle"></i>';
                    badge.style.color = '#ef4444';
                    badge.style.background = 'rgba(239, 68, 68, 0.15)';
                }
            }
        }

        // Fetch Blocks
        const blocksRes = await fetch('/api/blockchain/blocks?limit=10');
        const blocksData = await blocksRes.json();

        if (blocksData.success) {
            const stream = document.getElementById('bcStream');
            if (stream) {
                stream.innerHTML = '';
                blocksData.data.forEach(b => {
                    const blockDiv = document.createElement('div');
                    blockDiv.className = 'bc-block';

                    const dataStr = b.data.type === 'GENESIS'
                        ? 'Genesis Block - System Init'
                        : `Vote cast for ${b.data.candidate} (${b.data.party})`;

                    blockDiv.innerHTML = `
                        <div class="bc-block-num">${b.block_index}</div>
                        <div class="bc-block-details">
                            <span class="bc-block-hash">Hash: ${b.hash}</span>
                            <div style="color: #64748b; font-size: 0.75rem;">Prev: ${b.previous_hash.substring(0, 20)}...</div>
                            <div class="bc-block-data">
                                <i class="fas fa-database"></i> ${dataStr}
                            </div>
                            <div style="text-align: right; font-size: 0.7rem; color: #475569; margin-top: 4px;">
                                ${new Date(b.timestamp).toLocaleString()} | Nonce: ${b.nonce}
                            </div>
                        </div>
                    `;
                    stream.appendChild(blockDiv);
                });
            }
        }
    } catch (err) {
        console.error('❌ Blockchain refresh error:', err);
    }
}

// Update refreshDashboard to include blockchain
const originalRefreshDashboard = refreshDashboard;
refreshDashboard = function () {
    originalRefreshDashboard();
    refreshBlockchain();
};

// Initial load
document.addEventListener('DOMContentLoaded', refreshBlockchain);

