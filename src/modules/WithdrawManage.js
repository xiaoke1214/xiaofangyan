
// src/modules/WithdrawManage.js
// 方言收集标注平台——激励结算与提现管理
//
// 【真实后端】
// GET  /api/v1/admin/withdrawals
// POST /api/v1/admin/withdrawals/{id}/approve
// POST /api/v1/admin/withdrawals/{id}/pay
// POST /api/v1/admin/withdrawals/{id}/reject
// GET  /api/v1/admin/withdrawals/summary
// GET  /api/v1/admin/withdrawals/reconciliation
// GET  /api/v1/admin/system/reward-rules
//
// 【数据来源说明】
// 提现列表、金额、用户 ID、状态等均来自真实后端。
// 提现汇总和对账明细均来自真实后端。
// 激励规则通过真实后端接口读取，不使用模拟数据。
// 激励规则目前只展示后端实际返回内容，暂不提供编辑保存。
// 本页面不创建模拟提现记录。
// 后端尚未确认提现接口支持 region_id，因此本页面暂不使用区域筛选。

import {
    getWithdrawalList,
    approveWithdrawal,
    payWithdrawal,
    rejectWithdrawal,
    getWithdrawalSummary,
    getWithdrawalReconciliation,
    getRewardRules
} from '../api.js';

import { showModal } from './Modal.js';

export function renderWithdrawManage() {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <h2 style="margin:0; color:#2c4a36; font-weight:800;">激励结算与提现管理</h2>
        </div>

        <div style="display:flex; gap:12px; margin-bottom:16px; flex-wrap:wrap;">
            <button id="btn-reward-rules"
                style="padding:6px 14px; border:1px solid #2c4a36; color:#2c4a36; background:#fff; border-radius:6px; cursor:pointer;">
                激励规则
            </button>

            <button id="btn-summary"
                style="padding:6px 14px; border:1px solid #2c4a36; color:#2c4a36; background:#fff; border-radius:6px; cursor:pointer;">
                提现汇总
            </button>

            <button id="btn-reconciliation"
                style="padding:6px 14px; border:1px solid #2c4a36; color:#2c4a36; background:#fff; border-radius:6px; cursor:pointer;">
                对账明细
            </button>
        </div>

        <div style="background:#fff; border-radius:8px; box-shadow:0 2px 8px #00000014; overflow:hidden;">
            <div style="padding:16px; border-bottom:1px solid #eee; display:flex; gap:12px; align-items:center;">
                <input
                    id="search-keyword"
                    placeholder="搜索用户ID"
                    style="padding:6px 10px; border:1px solid #ddd; border-radius:6px; outline:none;"
                >

                <button id="btn-search"
                    style="padding:6px 14px; background:#2c4a36; color:#fff; border:none; border-radius:6px; cursor:pointer;">
                    搜索
                </button>
            </div>

            <div style="overflow-x:auto;">
                <table style="width:100%; border-collapse:collapse;">
                    <thead style="background:#f7f9f8;">
                        <tr>
                            <th style="text-align:left; padding:12px 16px; border-bottom:1px solid #eee;">提现ID</th>
                            <th style="text-align:left; padding:12px 16px; border-bottom:1px solid #eee;">用户ID</th>
                            <th style="text-align:left; padding:12px 16px; border-bottom:1px solid #eee;">金额</th>
                            <th style="text-align:left; padding:12px 16px; border-bottom:1px solid #eee;">状态</th>
                            <th style="text-align:left; padding:12px 16px; border-bottom:1px solid #eee;">操作</th>
                        </tr>
                    </thead>

                    <tbody id="withdraw-table-body">
                        <tr>
                            <td colspan="5" style="padding:20px; text-align:center; color:#999;">
                                加载中...
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;

    const tbody = container.querySelector('#withdraw-table-body');
    const searchInput = container.querySelector('#search-keyword');

    let currentFilter = {};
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
    // 加载提现列表。
    async function loadList(filter = {}) {
        currentFilter = { ...filter };

        const currentRequest = ++requestVersion;

        if (!container.isConnected) return;

        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="padding:20px; text-align:center; color:#999;">
                    加载中...
                </td>
            </tr>
        `;

        try {
            // 【真实后端】GET /admin/withdrawals
            const res = await getWithdrawalList(currentFilter);

            // 忽略过期请求。
            if (currentRequest !== requestVersion || !container.isConnected) {
                return;
            }

            if (!res || (res.code !== 0 && res.code !== 200)) {
                throw new Error(res?.message || '获取提现记录失败');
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
                        <td colspan="5" style="padding:20px; text-align:center; color:#999;">
                            暂无提现记录
                        </td>
                    </tr>
                `;
                return;
            }

            tbody.innerHTML = '';

            list.forEach(item => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = '1px solid #eee';

                // 【真实后端】根据后端确认的 status 字段判断操作。
                let actionHtml = '';

                if (item.status === 'pending_approve') {
                    actionHtml = `
                        <button data-id="${escapeHTML(item.id)}" class="btn-approve"
                            style="padding:4px 8px; background:#2c4a36; color:#fff; border:none; border-radius:4px; cursor:pointer;">
                            审核通过
                        </button>

                        <button data-id="${escapeHTML(item.id)}" class="btn-reject"
                            style="padding:4px 8px; background:#b84242; color:#fff; border:none; border-radius:4px; cursor:pointer;">
                            驳回
                        </button>
                    `;
                } else if (item.status === 'approved') {
                    actionHtml = `
                        <button data-id="${escapeHTML(item.id)}" class="btn-pay"
                            style="padding:4px 8px; background:#2c4a36; color:#fff; border:none; border-radius:4px; cursor:pointer;">
                            标记已打款
                        </button>
                    `;
                }

                // 【真实后端】使用后端确认的字段：
                // id、user_id、rmb_amount、status。
                tr.innerHTML = `
                    <td style="padding:12px 16px;">
                        ${escapeHTML(item.id ?? '-')}
                    </td>

                    <td style="padding:12px 16px;">
                        ${escapeHTML(item.user_id ?? '-')}
                    </td>

                    <td style="padding:12px 16px;">
                        ¥${escapeHTML(item.rmb_amount ?? 0)}
                    </td>

                    <td style="padding:12px 16px;">
                        ${escapeHTML(item.status_text || item.status || '-')}
                    </td>

                    <td style="padding:12px 16px;">
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            ${actionHtml}
                        </div>
                    </td>
                `;

                tbody.appendChild(tr);
            });

            // 审核通过
            tbody.querySelectorAll('.btn-approve').forEach(btn => {
                btn.onclick = async () => {
                    const id = btn.dataset.id;

                    if (!confirm('确认审核通过？')) return;

                    try {
                        // 【真实后端】
                        await approveWithdrawal(id);

                        alert('审核成功');
                        loadList(currentFilter);
                    } catch (error) {
                        alert('审核失败：' + error.message);
                    }
                };
            });

            // 驳回提现
            tbody.querySelectorAll('.btn-reject').forEach(btn => {
                btn.onclick = async () => {
                    const id = btn.dataset.id;
                    const reason = prompt('输入驳回原因：');

                    if (!reason || !reason.trim()) return;

                    try {
                        // 【真实后端】
                        await rejectWithdrawal(id, reason.trim());

                        alert('已驳回');
                        loadList(currentFilter);
                    } catch (error) {
                        alert('驳回失败：' + error.message);
                    }
                };
            });

            // 标记已打款
            tbody.querySelectorAll('.btn-pay').forEach(btn => {
                btn.onclick = async () => {
                    const id = btn.dataset.id;

                    if (!confirm('确认标记已打款？')) return;

                    try {
                        // 【真实后端】
                        await payWithdrawal(id);

                        alert('标记打款完成');
                        loadList(currentFilter);
                    } catch (error) {
                        alert('打款操作失败：' + error.message);
                    }
                };
            });

        } catch (err) {
            if (currentRequest !== requestVersion || !container.isConnected) {
                return;
            }

            console.error('加载提现列表失败：', err);

            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="padding:20px; text-align:center; color:red;">
                        加载失败：${escapeHTML(err.message || '网络异常')}
                    </td>
                </tr>
            `;
        }
    }

    // 搜索用户 ID。
    container.querySelector('#btn-search').onclick = () => {
        const keyword = searchInput.value.trim();

        currentFilter = keyword ? { keyword } : {};
        loadList(currentFilter);
    };

    // 【真实后端】读取激励规则。
    // 当前只展示真实接口返回的数据，不猜测字段，不提供虚假的保存功能。
    container.querySelector('#btn-reward-rules').onclick = async () => {
        try {
            const btn = container.querySelector('#btn-reward-rules');
            btn.disabled = true;
            btn.textContent = '加载中...';

            // 【真实后端】GET /admin/system/reward-rules
            const res = await getRewardRules();

            if (!res || (res.code !== 0 && res.code !== 200)) {
                throw new Error(res?.message || '获取激励规则失败');
            }

            // 只展示后端实际返回的数据。
            const rulesData = res.data ?? {};

            showModal(
                '激励规则',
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
                            以下内容来自真实后端接口。
                            当前先查看规则数据，待确认字段结构后再设计编辑和保存功能。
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
                        ">${escapeHTML(JSON.stringify(rulesData, null, 2))}</pre>
                    </div>
                `
            );

        } catch (error) {
            console.error('获取激励规则失败：', error);
            alert('获取激励规则失败：' + error.message);
        } finally {
            const btn = container.querySelector('#btn-reward-rules');

            if (btn) {
                btn.disabled = false;
                btn.textContent = '激励规则';
            }
        }
    };

    // 【真实后端】提现汇总。
    container.querySelector('#btn-summary').onclick = async () => {
        try {
            const res = await getWithdrawalSummary();

            if (!res || (res.code !== 0 && res.code !== 200)) {
                throw new Error(res?.message || '获取提现汇总失败');
            }

            const d = res.data || {};

            // 注意：以下字段名暂按 pending、approved、paid、rejected 展示，
            // 最终以真实汇总接口返回字段为准。
            showModal(
                '提现汇总统计',
                `
                    <div style="line-height:2;">
                        <p>待审核：${escapeHTML(d.pending ?? 0)}</p>
                        <p>已通过待打款：${escapeHTML(d.approved ?? 0)}</p>
                        <p>已完成：${escapeHTML(d.paid ?? 0)}</p>
                        <p>已驳回：${escapeHTML(d.rejected ?? 0)}</p>
                    </div>
                `
            );

        } catch (error) {
            alert('获取提现汇总失败：' + error.message);
        }
    };

    // 【真实后端】提现对账明细。
    container.querySelector('#btn-reconciliation').onclick = async () => {
        try {
            const res = await getWithdrawalReconciliation();

            if (!res || (res.code !== 0 && res.code !== 200)) {
                throw new Error(res?.message || '获取对账明细失败');
            }

            // 【真实后端】读取后端实际返回的数据。
            const d = res.data || {};

            const dateFrom = d.date_from
                ? String(d.date_from).slice(0, 10)
                : '-';

            const dateTo = d.date_to
                ? String(d.date_to).slice(0, 10)
                : '-';

            const discrepancyCount = Number(d.discrepancy_count ?? 0);
            const matchedTransactions = Number(d.matched_transactions ?? 0);
            const paidWithdrawals = Number(d.paid_withdrawals ?? 0);

            const hasDiscrepancy = discrepancyCount > 0;

            showModal(
                '提现对账明细',
                `
                    <div style="line-height:1.8;">

                        <div style="
                            background:#f5f8f6;
                            padding:14px;
                            border-radius:8px;
                            margin-bottom:18px;
                        ">
                            <div style="color:#888;font-size:13px;">对账周期</div>
                            <div style="font-weight:600;color:#2c4a36;">
                                ${escapeHTML(dateFrom)} 至 ${escapeHTML(dateTo)}
                            </div>
                        </div>

                        <div style="
                            display:grid;
                            grid-template-columns:1fr 1fr;
                            gap:12px;
                            margin-bottom:18px;
                        ">
                            <div style="
                                background:#f5f8f6;
                                padding:18px 12px;
                                border-radius:8px;
                                text-align:center;
                            ">
                                <div style="
                                    color:#2c4a36;
                                    font-size:28px;
                                    font-weight:800;
                                ">
                                    ${escapeHTML(paidWithdrawals)}
                                </div>
                                <div style="color:#888;font-size:13px;">
                                    已打款提现
                                </div>
                            </div>

                            <div style="
                                background:#f5f8f6;
                                padding:18px 12px;
                                border-radius:8px;
                                text-align:center;
                            ">
                                <div style="
                                    color:#2c4a36;
                                    font-size:28px;
                                    font-weight:800;
                                ">
                                    ${escapeHTML(matchedTransactions)}
                                </div>
                                <div style="color:#888;font-size:13px;">
                                    匹配成功交易
                                </div>
                            </div>

                            <div style="
                                background:#f5f8f6;
                                padding:18px 12px;
                                border-radius:8px;
                                text-align:center;
                                grid-column:1 / -1;
                            ">
                                <div style="
                                    color:${hasDiscrepancy ? '#b84242' : '#2c8a56'};
                                    font-size:28px;
                                    font-weight:800;
                                ">
                                    ${escapeHTML(discrepancyCount)}
                                </div>
                                <div style="color:#888;font-size:13px;">
                                    对账差异数量
                                </div>
                            </div>
                        </div>

                        <div style="
                            padding:12px;
                            border-radius:8px;
                            background:${hasDiscrepancy ? '#fff3f0' : '#edf7f0'};
                            color:${hasDiscrepancy ? '#b84242' : '#287746'};
                            text-align:center;
                            font-weight:700;
                        ">
                            ${hasDiscrepancy ? '发现对账差异，请及时核查' : '对账完成，未发现差异'}
                        </div>

                        ${
                            Array.isArray(d.discrepancies) && d.discrepancies.length > 0
                                ? `
                                    <div style="margin-top:18px;">
                                        <div style="font-weight:700;margin-bottom:8px;">
                                            差异记录
                                        </div>
                                        <pre style="
                                            white-space:pre-wrap;
                                            word-break:break-all;
                                            font-size:12px;
                                            background:#f7f7f7;
                                            padding:12px;
                                            border-radius:6px;
                                        ">${escapeHTML(JSON.stringify(d.discrepancies, null, 2))}</pre>
                                    </div>
                                `
                                : ''
                        }

                    </div>
                `
            );

        } catch (error) {
            alert('获取提现对账明细失败：' + error.message);
        }
    };

    // 首次进入页面，加载真实提现数据。
    loadList();

    return container;
}
