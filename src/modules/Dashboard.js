
// src/modules/Dashboard.js
// 方言收集标注平台——数据看板

import { getDashboardStats } from '../api.js';

// 【真实后端】
// 区域 ID 已由后端确认：河北省 130000，张家口市 130700。
// 选择区域时传递正式 region_id；全平台时不传 region_id。

// 当前数据看板的刷新方法。
// 使用统一事件监听，避免每次进入页面都重复注册 window 事件。
let activeDashboardRefresh = null;

window.addEventListener('admin-region-change', (event) => {
    if (typeof activeDashboardRefresh === 'function') {
        activeDashboardRefresh(event.detail?.regionId || '');
    }
});

export function renderDashboard(initialRegionId = '') {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <style>
            .my-dashboard-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 12px;
            }

            .my-dashboard-title {
                margin: 0;
                color: #2c4a36;
                font-size: 22px;
                font-weight: 700;
            }

            .my-dashboard-region-tip {
                color: #909399;
                font-size: 13px;
                margin-bottom: 24px;
            }

            .my-grid {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 20px;
                margin-bottom: 24px;
            }

            .my-card {
                background: #fff;
                padding: 24px;
                border-radius: 12px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.04);
                text-align: center;
                border: 1px solid #eef2f0;
                transition: transform 0.2s, box-shadow 0.2s;
            }

            .my-card:hover {
                transform: translateY(-3px);
                box-shadow: 0 8px 25px rgba(94, 140, 114, 0.15);
            }

            .my-card h3 {
                margin: 0 0 12px 0;
                font-size: 14px;
                color: #7a8f82;
                font-weight: 500;
            }

            .my-card .number {
                font-size: 32px;
                font-weight: 800;
                color: #3a6b4c;
            }

            .my-table-card {
                background: #fff;
                border-radius: 12px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.04);
                padding: 24px;
                border: 1px solid #eef2f0;
            }

            .my-table-title {
                font-size: 16px;
                font-weight: 700;
                color: #2c4a36;
                margin-bottom: 16px;
            }

            .my-table {
                width: 100%;
                border-collapse: collapse;
                text-align: left;
            }

            .my-table th {
                padding: 14px;
                background: #f8faf9;
                color: #5E8C72;
                font-weight: 600;
                font-size: 14px;
                border-bottom: 2px solid #eef2f0;
            }

            .my-table td {
                padding: 14px;
                border-bottom: 1px solid #eef2f0;
                color: #333;
                font-size: 14px;
            }

            .my-table tr:last-child td {
                border-bottom: none;
            }

            .tag-warn {
                background: #fdf6ec;
                color: #e6a23c;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
            }

            .tag-danger {
                background: #fef0f0;
                color: #f56c6c;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
            }

            .tag-ok {
                background: #f0f9eb;
                color: #67c23a;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
            }

            @media (max-width: 1000px) {
                .my-grid {
                    grid-template-columns: repeat(2, 1fr);
                }
            }

            @media (max-width: 600px) {
                .my-grid {
                    grid-template-columns: 1fr;
                }
            }
        </style>

        <div class="my-dashboard-header">
            <h2 class="my-dashboard-title">数据看板</h2>
        </div>

        <div class="my-dashboard-region-tip" id="dashboard-region-tip">
            当前统计范围：全平台
        </div>

        <div class="my-grid">
            <div class="my-card">
                <h3>今日采集量</h3>
                <div class="number" id="stat-today">--</div>
            </div>

            <div class="my-card">
                <h3>累计语料数</h3>
                <div class="number" id="stat-total">--</div>
            </div>

            <div class="my-card">
                <h3>活跃用户数</h3>
                <div class="number" id="stat-users">--</div>
            </div>

            <div class="my-card">
                <h3>数据合格率</h3>
                <div class="number" id="stat-rate">--</div>
            </div>
        </div>

        <div class="my-table-card">
            <div class="my-table-title">待处理业务概览</div>

            <table class="my-table">
                <thead>
                    <tr>
                        <th>业务类型</th>
                        <th>待处理数量</th>
                        <th>状态</th>
                    </tr>
                </thead>

                <tbody>
                    <tr>
                        <td>待审核语音</td>
                        <td id="stat-pending-audio" style="font-weight:bold;">--</td>
                        <td><span class="tag-warn">需尽快处理</span></td>
                    </tr>

                    <tr>
                        <td>待审核提现</td>
                        <td id="stat-pending-money" style="font-weight:bold;">--</td>
                        <td><span class="tag-danger">需人工审核</span></td>
                    </tr>

                    <tr>
                        <td>AI服务异常</td>
                        <td id="stat-ai-error" style="font-weight:bold;">--</td>
                        <td>
                            <span class="tag-ok" id="stat-ai-status">--</span>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    const setText = (id, text) => {
        const el = container.querySelector(`#${id}`);
        if (el) el.innerText = text;
    };

    function updateRegionTip(regionId) {
        const tip = container.querySelector('#dashboard-region-tip');
        if (!tip) return;

        tip.innerText = regionId
            ? '当前统计范围：已选择区域'
            : '当前统计范围：全平台';
    }

    // 【真实后端】
    // GET /api/v1/admin/dashboard/stats
    // 字段：recordings_today、total_recordings、active_users、
    // approval_rate_pct、pending_reviews、pending_withdrawals、
    // ai_service_error_count。
    let requestVersion = 0;

    async function fetchStats(regionId = '') {
        const currentRequest = ++requestVersion;

        updateRegionTip(regionId);

        const statIds = [
            'stat-today',
            'stat-total',
            'stat-users',
            'stat-rate',
            'stat-pending-audio',
            'stat-pending-money',
            'stat-ai-error'
        ];

        statIds.forEach(id => setText(id, '加载中...'));

        const aiStatusEl = container.querySelector('#stat-ai-status');
        if (aiStatusEl) {
            aiStatusEl.innerText = '加载中';
            aiStatusEl.className = 'tag-warn';
        }

        try {
            // 【真实后端】区域 ID 已确认。
            // 全平台不传 region_id，选择区域时传递正式 ID。
            const params = regionId
                ? { region_id: regionId }
                : {};

            const res = await getDashboardStats(params);

            // 忽略旧请求，防止切换区域后旧数据覆盖新数据。
            if (
                currentRequest !== requestVersion ||
                !container.isConnected
            ) {
                return;
            }

            if (
                (res.code === 0 || res.code === 200) &&
                res.data
            ) {
                const data = res.data;

                const formatNum = (num) => {
                    const value = Number(num);
                    return Number.isFinite(value)
                        ? value.toLocaleString()
                        : '0';
                };

                setText('stat-today', formatNum(data.recordings_today));
                setText('stat-total', formatNum(data.total_recordings));
                setText('stat-users', formatNum(data.active_users));

                const rate = Number(data.approval_rate_pct);
                setText(
                    'stat-rate',
                    `${Number.isFinite(rate) ? rate.toFixed(1) : '0.0'}%`
                );

                setText(
                    'stat-pending-audio',
                    `${formatNum(data.pending_reviews)} 条`
                );

                setText(
                    'stat-pending-money',
                    `${formatNum(data.pending_withdrawals)} 笔`
                );

                const aiError = Number(data.ai_service_error_count) || 0;
                setText('stat-ai-error', `${aiError} 次`);

                if (aiStatusEl) {
                    if (aiError > 0) {
                        aiStatusEl.innerText = '异常';
                        aiStatusEl.className = 'tag-danger';
                    } else {
                        aiStatusEl.innerText = '正常';
                        aiStatusEl.className = 'tag-ok';
                    }
                }
            } else {
                throw new Error(res.message || '看板接口返回数据异常');
            }
        } catch (error) {
            if (
                currentRequest !== requestVersion ||
                !container.isConnected
            ) {
                return;
            }

            console.error('加载看板数据异常:', error);

            statIds.forEach(id => setText(id, '加载失败'));

            if (aiStatusEl) {
                aiStatusEl.innerText = '数据获取失败';
                aiStatusEl.className = 'tag-danger';
            }
        }
    }

    activeDashboardRefresh = (regionId) => {
        if (!container.isConnected) {
            activeDashboardRefresh = null;
            return;
        }

        fetchStats(regionId || '');
    };

    // 初次进入页面，根据 main.js 传入的区域 ID 请求数据。
    fetchStats(initialRegionId || '');

    return container;
}
