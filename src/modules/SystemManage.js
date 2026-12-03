
// src/modules/SystemManage.js
// 方言收集标注平台——模型与系统管理
//
// 【真实后端】
// GET  /api/v1/admin/ai-models
// POST /api/v1/admin/ai-models/{model_id}/toggle
// GET  /api/v1/admin/system/monitor
//
// 【数据来源说明】
// AI 模型列表、模型状态均来自真实后端。
// 模型启用/停用操作调用真实后端接口。
// 系统运行监控读取真实后端返回的数据。
// 模型详情使用模型列表接口返回的数据，不假设存在独立详情接口。
// 本页面不创建模拟模型数据。
// 本页面属于全局系统管理，不使用区域筛选。

import {
    getAIModels,
    toggleAiModel,
    getSystemMonitor
} from '../api.js';

import { showModal } from './Modal.js';

export function renderSystemManage() {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            flex-wrap:wrap;
            gap:12px;
            margin-bottom:20px;
        ">
            <h2 style="margin:0;color:#2c4a36;font-weight:800;">
                模型与系统管理
            </h2>

            <button id="btn-system-monitor"
                style="
                    padding:8px 16px;
                    background:#2c4a36;
                    color:#fff;
                    border:none;
                    border-radius:6px;
                    cursor:pointer;
                ">
                系统运行监控
            </button>
        </div>

        <div style="
            background:#fff;
            border-radius:8px;
            box-shadow:0 2px 8px #00000014;
            overflow:hidden;
        ">
            <div style="
                padding:16px;
                border-bottom:1px solid #eee;
                display:flex;
                justify-content:space-between;
                align-items:center;
            ">
                <h3 style="margin:0;color:#2c4a36;font-size:16px;">
                    AI 模型管理
                </h3>

                <button id="btn-refresh-models"
                    style="
                        padding:6px 12px;
                        border:1px solid #2c4a36;
                        color:#2c4a36;
                        background:#fff;
                        border-radius:6px;
                        cursor:pointer;
                    ">
                    刷新列表
                </button>
            </div>

            <div style="overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;">
                    <thead style="background:#f7f9f8;">
                        <tr>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">
                                模型ID
                            </th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">
                                模型名称
                            </th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">
                                状态
                            </th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">
                                操作
                            </th>
                        </tr>
                    </thead>

                    <tbody id="model-table-body">
                        <tr>
                            <td colspan="4" style="padding:20px;text-align:center;color:#999;">
                                加载中...
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;

    const tbody = container.querySelector('#model-table-body');

    let requestVersion = 0;

    // 转义后端返回的文本，避免直接拼接 HTML。
    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    // 【真实后端】
    // 获取 AI 模型列表。
    async function loadList() {
        const currentRequest = ++requestVersion;

        if (!container.isConnected) return;

        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="padding:20px;text-align:center;color:#999;">
                    加载中...
                </td>
            </tr>
        `;

        try {
            // 【真实后端】GET /admin/ai-models
            const res = await getAIModels();

            // 忽略过期请求。
            if (currentRequest !== requestVersion || !container.isConnected) {
                return;
            }

            if (!res || (res.code !== 0 && res.code !== 200)) {
                throw new Error(res?.message || '获取 AI 模型列表失败');
            }

            // 【真实后端】
            // 兼容 data 为数组和 data.items 为分页数组两种结构。
            const list = Array.isArray(res.data)
                ? res.data
                : Array.isArray(res.data?.items)
                    ? res.data.items
                    : [];

            if (list.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="4" style="padding:20px;text-align:center;color:#999;">
                            暂无模型数据
                        </td>
                    </tr>
                `;
                return;
            }

            tbody.innerHTML = '';

            list.forEach(item => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = '1px solid #eee';

                // 【真实后端】使用模型列表实际返回的字段。
                tr.innerHTML = `
                    <td style="padding:12px 16px;">
                        ${escapeHTML(item.id ?? '-')}
                    </td>

                    <td style="padding:12px 16px;">
                        ${escapeHTML(item.name ?? '-')}
                    </td>

                    <td style="padding:12px 16px;">
                        ${escapeHTML(item.status_text || item.status || '-')}
                    </td>

                    <td style="padding:12px 16px;">
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                            <button
                                data-id="${escapeHTML(item.id)}"
                                class="btn-toggle"
                                style="
                                    padding:4px 8px;
                                    background:#2c4a36;
                                    color:#fff;
                                    border:none;
                                    border-radius:4px;
                                    cursor:pointer;
                                ">
                                切换状态
                            </button>

                            <button
                                data-id="${escapeHTML(item.id)}"
                                class="btn-detail"
                                style="
                                    padding:4px 8px;
                                    background:#666;
                                    color:#fff;
                                    border:none;
                                    border-radius:4px;
                                    cursor:pointer;
                                ">
                                查看详情
                            </button>
                        </div>
                    </td>
                `;

                tbody.appendChild(tr);
            });

            // 查看模型详情。
            // 【真实后端】使用模型列表已经返回的数据，不调用虚构的详情接口。
            tbody.querySelectorAll('.btn-detail').forEach(btn => {
                btn.onclick = () => {
                    const id = btn.dataset.id;

                    const item = list.find(
                        model => String(model.id) === String(id)
                    );

                    if (!item) {
                        alert('未找到该模型的信息');
                        return;
                    }

                    showModal(
                        'AI 模型详情',
                        `
                            <div style="line-height:1.8;">
                                <pre style="
                                    white-space:pre-wrap;
                                    word-break:break-all;
                                    max-height:420px;
                                    overflow-y:auto;
                                    background:#f7f7f7;
                                    padding:14px;
                                    border-radius:8px;
                                    font-size:13px;
                                ">${escapeHTML(JSON.stringify(item, null, 2))}</pre>
                            </div>
                        `
                    );
                };
            });

            // 切换模型状态。
            tbody.querySelectorAll('.btn-toggle').forEach(btn => {
                btn.onclick = async () => {
                    const id = btn.dataset.id;

                    if (!confirm('确认切换该模型的启用状态？')) {
                        return;
                    }

                    btn.disabled = true;

                    try {
                        // 【真实后端】
                        // POST /admin/ai-models/{model_id}/toggle
                        const res = await toggleAiModel(id);

                        if (!res || (res.code !== 0 && res.code !== 200)) {
                            throw new Error(res?.message || '模型状态切换失败');
                        }

                        alert('模型状态切换成功');

                        // 重新读取真实模型列表。
                        await loadList();

                    } catch (error) {
                        alert('模型状态切换失败：' + error.message);
                        btn.disabled = false;
                    }
                };
            });

        } catch (err) {
            if (currentRequest !== requestVersion || !container.isConnected) {
                return;
            }

            console.error('加载 AI 模型失败：', err);

            tbody.innerHTML = `
                <tr>
                    <td colspan="4" style="padding:20px;text-align:center;color:red;">
                        加载失败：${escapeHTML(err.message || '网络异常')}
                    </td>
                </tr>
            `;
        }
    }

    // 【真实后端】
    // 查看系统运行监控。
    container.querySelector('#btn-system-monitor').onclick = async () => {
        const btn = container.querySelector('#btn-system-monitor');

        try {
            btn.disabled = true;
            btn.textContent = '加载中...';

            // GET /admin/system/monitor
            const res = await getSystemMonitor();

            if (!res || (res.code !== 0 && res.code !== 200)) {
                throw new Error(res?.message || '获取系统监控信息失败');
            }

            // 只展示后端实际返回的数据，不猜测监控字段。
            const monitorData = res.data ?? {};

            showModal(
                '系统运行监控',
                `
                    <div style="line-height:1.8;">
                        <div style="
                            background:#f5f8f6;
                            padding:12px 14px;
                            border-radius:8px;
                            margin-bottom:14px;
                            color:#52665a;
                            font-size:13px;
                        ">
                            以下信息来自真实后端系统监控接口。
                        </div>

                        <pre style="
                            white-space:pre-wrap;
                            word-break:break-all;
                            overflow-x:auto;
                            max-height:420px;
                            overflow-y:auto;
                            font-size:13px;
                            background:#f7f7f7;
                            padding:14px;
                            border-radius:8px;
                            color:#333;
                        ">${escapeHTML(JSON.stringify(monitorData, null, 2))}</pre>
                    </div>
                `
            );

        } catch (error) {
            console.error('获取系统监控失败：', error);
            alert('获取系统监控失败：' + error.message);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = '系统运行监控';
            }
        }
    };

    // 刷新模型列表。
    container.querySelector('#btn-refresh-models').onclick = () => {
        loadList();
    };

    // 首次进入页面，加载真实模型数据。
    loadList();

    return container;
}
