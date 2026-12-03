
// src/modules/ReviewQueue.js
// 乡语智库——审核员任务大厅
//
// 【真实后端】审核任务列表由 GET /review/queue 获取。
// 【真实后端】点击开始审核后进入独立详情页，由 ReviewDetail.js 负责锁单。
// 【真实后端】区域名称、区域 ID 和任务状态均读取后端返回值。
// 【不使用模拟数据】接口没有返回的数据不自行编造。

import { getReviewQueue } from '../api.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));

function getPayload(response) {
    if (
        response?.code !== undefined &&
        response.code !== 0 &&
        response.code !== 200
    ) {
        throw new Error(response.message || `接口业务错误：${response.code}`);
    }

    return response?.data ?? response;
}

function normalizeList(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.list)) return payload.list;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.records)) return payload.records;

    return [];
}

function getStatusText(status) {
    const statusMap = {
        pending: '待审核',
        approved: '已通过',
        rejected: '已驳回',
        skipped: '已跳过'
    };

    return statusMap[status] || status || '后端未返回';
}

export function renderReviewQueue() {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:20px;">
            <div>
                <h2 style="margin:0;color:#2c4a36;font-weight:800;">
                    审核工作台 - 我的待审核语料
                </h2>

                <div style="margin-top:6px;color:#84918a;font-size:13px;">
                    点击开始审核进入独立详情页，审核前系统会自动锁定任务。
                </div>
            </div>

            <button id="btn-refresh"
                style="padding:7px 14px;background:#2c4a36;color:#fff;border:0;border-radius:6px;cursor:pointer;">
                刷新列表
            </button>
        </div>

        <div style="background:#fff;border-radius:8px;box-shadow:0 2px 8px #00000014;overflow:hidden;">
            <div style="padding:16px;border-bottom:1px solid #eee;display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
                <input id="search-keyword"
                    placeholder="搜索队列 ID / 录音 ID"
                    style="padding:7px 10px;border:1px solid #ddd;border-radius:6px;outline:none;min-width:220px;">

                <button id="btn-search"
                    style="padding:7px 14px;background:#2c4a36;color:#fff;border:0;border-radius:6px;cursor:pointer;">
                    搜索
                </button>

                <span style="color:#999;font-size:12px;">
                    区域筛选暂不启用：审核员队列接口尚未确认支持 region_id 筛选。
                </span>
            </div>

            <div style="overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;min-width:760px;">
                    <thead style="background:#f7f9f8;">
                        <tr>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">队列 ID</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">录音 ID</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">所属区域</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">区域 ID</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">状态</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">操作</th>
                        </tr>
                    </thead>

                    <tbody id="audit-table-body">
                        <tr>
                            <td colspan="6" style="padding:20px;text-align:center;color:#999;">
                                正在从后端加载任务……
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;

    const tbody = container.querySelector('#audit-table-body');
    const searchInput = container.querySelector('#search-keyword');

    let allTasks = [];
    let isLoading = false;

    // 根据状态生成操作按钮。
    function renderRows(rows) {
        if (!rows.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding:20px;text-align:center;color:#999;">
                        暂无符合条件的任务（此处不展示本地模拟数据）
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = '';

        rows.forEach((item) => {
            const queueId = item.queue_id ?? item.id;
            const recordingId = item.recording_id ?? '-';
            const regionName =
                item.region_name ??
                item.region?.name ??
                '后端未返回';

            const regionId =
                item.region_id ??
                item.region?.id ??
                '后端未返回';

            const status = item.status;
            const statusText = getStatusText(status);

            const canReview = status === 'pending';

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid #eee';

            tr.innerHTML = `
                <td style="padding:12px 16px;">
                    ${escapeHtml(queueId)}
                </td>

                <td style="padding:12px 16px;">
                    ${escapeHtml(recordingId)}
                </td>

                <td style="padding:12px 16px;">
                    ${escapeHtml(regionName)}
                </td>

                <td style="padding:12px 16px;">
                    ${escapeHtml(regionId)}
                </td>

                <td style="padding:12px 16px;">
                    ${escapeHtml(statusText)}
                </td>

                <td style="padding:12px 16px;">
                    ${
                        canReview
                            ? `
                                <button
                                    class="btn-start"
                                    data-qid="${escapeHtml(queueId)}"
                                    style="padding:5px 12px;border:1px solid #2c4a36;color:#2c4a36;background:#fff;border-radius:4px;cursor:pointer;">
                                    开始审核
                                </button>
                            `
                            : `
                                <button disabled
                                    style="padding:5px 12px;border:1px solid #ddd;color:#999;background:#f5f5f5;border-radius:4px;cursor:not-allowed;">
                                    不可审核
                                </button>
                            `
                    }
                </td>
            `;

            tbody.appendChild(tr);
        });

        tbody.querySelectorAll('.btn-start').forEach((button) => {
            button.onclick = () => {
                startReview(button.dataset.qid, button);
            };
        });
    }

    // 搜索队列 ID 或录音 ID。
    function applySearch() {
        const keyword = searchInput.value.trim().toLowerCase();

        const filtered = !keyword
            ? allTasks
            : allTasks.filter((item) => {
                const queueId = String(
                    item.queue_id ?? item.id ?? ''
                ).toLowerCase();

                const recordingId = String(
                    item.recording_id ?? ''
                ).toLowerCase();

                return (
                    queueId.includes(keyword) ||
                    recordingId.includes(keyword)
                );
            });

        renderRows(filtered);
    }

    // 【真实后端】加载审核员任务列表。
    async function loadList() {
        if (isLoading) return;

        isLoading = true;

        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="padding:20px;text-align:center;color:#999;">
                    正在从后端加载任务……
                </td>
            </tr>
        `;

        try {
            const response = await getReviewQueue();
            allTasks = normalizeList(getPayload(response));

            // 检查后端返回的区域字段。
            allTasks.forEach((item) => {
                if (
                    item.region_id === undefined ||
                    item.region_name === undefined
                ) {
                    console.warn(
                        '该任务缺少所属区域字段，请联系后端检查 queue_id：',
                        item.queue_id ?? item.id
                    );
                }
            });

            applySearch();

        } catch (error) {
            console.error('加载审核队列失败：', error);

            allTasks = [];

            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding:20px;text-align:center;color:#c0392b;">
                        加载失败：${escapeHtml(error.message)}
                    </td>
                </tr>
            `;
        } finally {
            isLoading = false;
        }
    }

    // 点击开始审核，进入独立审核详情页。
    // 锁单和详情加载统一由 ReviewDetail.js 负责，避免重复锁单。
    function startReview(queueId, button) {
        if (button.disabled) return;

        button.disabled = true;
        button.textContent = '正在进入……';

        try {
            if (typeof window.__goReviewDetail !== 'function') {
                throw new Error('详情页路由未初始化，请检查 main.js');
            }

            window.__goReviewDetail(queueId);

        } catch (error) {
            console.error('进入审核详情页失败：', error);
            alert(`进入审核详情页失败：${error.message}`);

            button.disabled = false;
            button.textContent = '开始审核';
        }
    }

    container.querySelector('#btn-refresh').onclick = loadList;
    container.querySelector('#btn-search').onclick = applySearch;

    searchInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            applySearch();
        }
    });

    loadList();

    return container;
}
