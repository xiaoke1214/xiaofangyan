
// src/modules/DatasetManage.js
// 方言收集标注平台——数据资产与数据集管理
//
// 【真实后端】
// GET /api/v1/admin/datasets
//
// 数据集列表、版本、语料数量、生成时间和状态均来自真实后端。
// 本页面不创建模拟数据集。
//
// 【待接入】
// 数据集构建和导出流程需要进一步确认请求参数及返回结构。
// 在流程确认前，不伪造构建或导出成功状态。

import { getDatasets } from '../api.js';

// 【真实后端】
// 区域 ID 已由后端确认，选择区域时传递正式 region_id。

let activeDatasetRefresh = null;

// 监听管理端顶部区域选择变化。
if (!window.__datasetRegionListenerRegistered) {
    window.addEventListener('admin-region-change', (event) => {
        if (typeof activeDatasetRefresh === 'function') {
            activeDatasetRefresh(event.detail?.regionId || '');
        }
    });

    window.__datasetRegionListenerRegistered = true;
}

export function renderDatasetManage(initialRegionId = '') {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            margin-bottom:20px;
        ">
            <h2 style="margin:0;color:#2c4a36;font-weight:800;">
                数据资产与数据集管理
            </h2>
        </div>

        <div style="
            background:#fff;
            border-radius:12px;
            box-shadow:0 4px 20px rgba(0,0,0,0.04);
            padding:24px;
        ">
            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                flex-wrap:wrap;
                gap:12px;
                margin-bottom:16px;
            ">
                <div style="font-size:13px;color:#7a8f82;">
                    数据区域由页面顶部的全局区域选择器控制
                </div>

                <button id="btn-refresh-datasets"
                    style="
                        padding:7px 14px;
                        border:1px solid #5E8C72;
                        background:#fff;
                        color:#5E8C72;
                        border-radius:6px;
                        cursor:pointer;
                    ">
                    刷新列表
                </button>
            </div>

            <div style="overflow-x:auto;">
                <table style="
                    width:100%;
                    border-collapse:collapse;
                    text-align:left;
                    min-width:760px;
                ">
                    <thead>
                        <tr style="
                            background:#f8faf9;
                            color:#5E8C72;
                            font-size:14px;
                        ">
                            <th style="padding:14px;border-bottom:2px solid #eef2f0;">数据集名称</th>
                            <th style="padding:14px;border-bottom:2px solid #eef2f0;">版本</th>
                            <th style="padding:14px;border-bottom:2px solid #eef2f0;">包含语料数</th>
                            <th style="padding:14px;border-bottom:2px solid #eef2f0;">生成时间</th>
                            <th style="padding:14px;border-bottom:2px solid #eef2f0;">状态</th>
                            <th style="padding:14px;border-bottom:2px solid #eef2f0;">操作</th>
                        </tr>
                    </thead>

                    <tbody id="dataset-table-body">
                        <tr>
                            <td colspan="6" style="text-align:center;padding:20px;color:#999;">
                                正在加载数据集...
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div style="
                margin-top:20px;
                padding:15px;
                background:#f8faf9;
                border-radius:8px;
                font-size:13px;
                color:#7a8f82;
                line-height:1.8;
            ">
                <b>说明：</b>
                系统已按说话人维度进行训练集 / 验证集 / 测试集划分，
                避免数据泄漏。
            </div>
        </div>
    `;

    const tbody = container.querySelector('#dataset-table-body');
    const refreshButton = container.querySelector('#btn-refresh-datasets');

    let currentRegionId = initialRegionId || '';
    let requestVersion = 0;

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    function getStatusHTML(status) {
        const statusText = String(status ?? '-');

        const statusStyles = {
            ready: 'background:#f0f9eb;color:#67c23a;',
            building: 'background:#ecf5ff;color:#409eff;',
            failed: 'background:#fef0f0;color:#f56c6c;'
        };

        const style = statusStyles[statusText] ||
            'background:#f5f5f5;color:#666;';

        return `
            <span style="
                ${style}
                padding:4px 8px;
                border-radius:4px;
                font-size:12px;
            ">
                ${escapeHTML(statusText)}
            </span>
        `;
    }

    // 【真实后端】GET /api/v1/admin/datasets
    async function loadDatasets(regionId = currentRegionId) {
        currentRegionId = regionId || '';

        const currentRequest = ++requestVersion;

        if (!tbody) return;

        // 不在请求前检查 container.isConnected。
        // render 函数首次执行时，容器可能尚未插入 DOM。
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align:center;padding:20px;color:#999;">
                    正在加载数据集...
                </td>
            </tr>
        `;

        try {
            // 【真实后端】全平台不传 region_id。
            const params = {};

            if (currentRegionId) {
                params.region_id = currentRegionId;
            }

            const res = await getDatasets(params);

            if (
                currentRequest !== requestVersion ||
                !container.isConnected
            ) {
                return;
            }

            if (!res || (res.code !== 0 && res.code !== 200)) {
                throw new Error(res?.message || '获取数据集失败');
            }

            const list = res.data?.items;

            if (!Array.isArray(list)) {
                throw new Error('数据集返回格式不正确，未找到 items 数组');
            }

            if (list.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" style="text-align:center;color:#999;padding:20px;">
                            暂无数据集
                        </td>
                    </tr>
                `;
                return;
            }

            tbody.innerHTML = list.map(item => `
                <tr style="border-bottom:1px solid #eef2f0;">
                    <td style="padding:14px;color:#333;">
                        ${escapeHTML(item.name ?? '-')}
                    </td>

                    <td style="padding:14px;color:#666;">
                        ${escapeHTML(item.version ?? '-')}
                    </td>

                    <td style="padding:14px;color:#666;">
                        ${escapeHTML(item.total_recordings ?? 0)} 条
                    </td>

                    <td style="padding:14px;color:#666;">
                        ${escapeHTML(item.created_at ?? '-')}
                    </td>

                    <td style="padding:14px;">
                        ${getStatusHTML(item.status)}
                    </td>

                    <td style="padding:14px;">
                        <button
                            type="button"
                            disabled
                            title="当前暂不可导出"
                            style="
                                padding:6px 12px;
                                border:1px solid #ccc;
                                background:#f5f5f5;
                                color:#999;
                                border-radius:4px;
                                cursor:not-allowed;
                            ">
                            导出
                        </button>
                    </td>
                </tr>
            `).join('');

        } catch (error) {
            if (
                currentRequest !== requestVersion ||
                !container.isConnected
            ) {
                return;
            }

            console.error('加载数据集失败：', error);

            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;color:red;padding:20px;">
                        加载失败：${escapeHTML(error.message || '网络异常')}
                    </td>
                </tr>
            `;
        }
    }

    refreshButton.onclick = () => {
        loadDatasets(currentRegionId);
    };

    activeDatasetRefresh = (regionId) => {
        loadDatasets(regionId || '');
    };

    // 初次进入页面，根据 main.js 传入的区域 ID 加载真实数据。
    loadDatasets(currentRegionId);

    return container;
}
