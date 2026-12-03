
// src/modules/AuditManage.js
// 方言收集标注平台——管理员语料审核管理
//
// 【真实后端】
// GET /api/v1/admin/review/queue
// 支持 region_id、status、package_id 等筛选参数。
//
// 【真实后端】
// GET /api/v1/admin/review/queue/{queue_id}/detail：查看审核详情
// POST /api/v1/admin/review/queue/{queue_id}/assign：分配审核任务
//
// 【权限说明】
// 管理员只能查看审核队列、查看详情和分配任务。
// 管理员不能执行通过、驳回、跳过操作，判决由审核员完成。

import { getAdminReviewQueue } from '../api.js';

// 【真实后端】
// 区域 ID 已由后端确认，选择区域时传递正式 region_id。

let activeAuditManageRefresh = null;

window.addEventListener('admin-region-change', (event) => {
    if (typeof activeAuditManageRefresh === 'function') {
        activeAuditManageRefresh(event.detail?.regionId || '');
    }
});

export function renderAuditManage(initialRegionId = '') {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h2 style="margin:0;color:#2c4a36;font-weight:800;">
                语料审核管理
            </h2>
        </div>

        <div id="audit-region-tip" style="color:#909399;font-size:13px;margin-bottom:20px;">
            当前统计范围：全平台
        </div>

        <div style="background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.04);padding:24px;overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;text-align:left;">
                <thead>
                    <tr style="background:#f8faf9;color:#5E8C72;font-size:14px;">
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">队列ID</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">录音ID</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">发音人</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">任务包</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">AI结果</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">状态</th>
                    </tr>
                </thead>

                <tbody id="audit-table-body">
                    <tr>
                        <td colspan="6" style="text-align:center;padding:20px;">
                            正在加载审核队列...
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    const tbody = container.querySelector('#audit-table-body');
    const regionTip = container.querySelector('#audit-region-tip');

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

    function updateRegionTip(regionId) {
        if (!regionTip) return;

        regionTip.innerText = regionId
            ? '当前统计范围：已选择区域'
            : '当前统计范围：全平台';
    }

    function getStatusInfo(status) {
        const statusMap = {
            pending: {
                text: '待审核',
                background: '#fdf6ec',
                color: '#e6a23c'
            },
            approved: {
                text: '已通过',
                background: '#f0f9eb',
                color: '#67c23a'
            },
            rejected: {
                text: '已驳回',
                background: '#fef0f0',
                color: '#f56c6c'
            },
            skipped: {
                text: '已跳过',
                background: '#f4f4f5',
                color: '#909399'
            },
            ai_rejected: {
                text: 'AI判定不合格',
                background: '#fef0f0',
                color: '#f56c6c'
            }
        };

        return statusMap[status] || {
            text: status || '未知',
            background: '#f4f4f5',
            color: '#909399'
        };
    }

    // 【真实后端】
    // GET /api/v1/admin/review/queue
    // 字段：queue_id、recording_id、task_instance_id、speaker_id、
    // priority、recording_status、auto_decision、quality_score、
    // risk_score、status、package_id、package_name、
    // assigned_to、created_at、assigned_at。
    async function loadQueue() {
        if (!tbody) return;

        const currentRequest = ++requestVersion;

        updateRegionTip(currentRegionId);

        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align:center;padding:20px;color:#999;">
                    正在加载审核队列...
                </td>
            </tr>
        `;

        try {
            // 【真实后端】区域筛选使用正式 region_id。
            const params = {};

            if (currentRegionId) {
                params.region_id = currentRegionId;
            }

            const res = await getAdminReviewQueue(params);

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
                const list = Array.isArray(res.data.items)
                    ? res.data.items
                    : [];

                if (list.length === 0) {
                    tbody.innerHTML = `
                        <tr>
                            <td colspan="6" style="text-align:center;color:#999;padding:20px;">
                                暂无审核任务
                            </td>
                        </tr>
                    `;
                    return;
                }

                tbody.innerHTML = list.map(item => {
                    const statusInfo = getStatusInfo(item.status);

                    const qualityScore = item.quality_score ?? '-';
                    const riskScore = item.risk_score ?? '-';

                    const aiDecision = item.auto_decision
                        ? escapeHTML(item.auto_decision)
                        : '暂无结果';

                    return `
                        <tr style="border-bottom:1px solid #eef2f0;">
                            <td style="padding:14px;color:#333;">
                                ${escapeHTML(item.queue_id)}
                            </td>

                            <td style="padding:14px;color:#666;">
                                ${escapeHTML(item.recording_id ?? '-')}
                            </td>

                            <td style="padding:14px;color:#666;">
                                ${escapeHTML(item.speaker_id ?? '-')}
                            </td>

                            <td style="padding:14px;color:#666;">
                                ${escapeHTML(item.package_name || item.package_id || '-')}
                            </td>

                            <td style="padding:14px;color:#666;">
                                <div>AI结果：${aiDecision}</div>
                                <div style="font-size:12px;color:#999;margin-top:4px;">
                                    质量：${escapeHTML(qualityScore)}
                                    |
                                    风险：${escapeHTML(riskScore)}
                                </div>
                            </td>

                            <td style="padding:14px;">
                                <span style="
                                    padding:4px 8px;
                                    border-radius:4px;
                                    font-size:12px;
                                    background:${statusInfo.background};
                                    color:${statusInfo.color};
                                ">
                                    ${escapeHTML(statusInfo.text)}
                                </span>
                            </td>
                        </tr>
                    `;
                }).join('');
            } else {
                throw new Error(res.message || '获取审核队列失败');
            }
        } catch (error) {
            if (
                currentRequest !== requestVersion ||
                !container.isConnected
            ) {
                return;
            }

            console.error('加载审核队列失败:', error);

            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;color:red;padding:20px;">
                        加载失败：${escapeHTML(error.message || '网络异常，请检查后端')}
                    </td>
                </tr>
            `;
        }
    }

    activeAuditManageRefresh = (regionId) => {
        if (!container.isConnected) {
            activeAuditManageRefresh = null;
            return;
        }

        currentRegionId = regionId || '';
        loadQueue();
    };

    // 初次进入页面时读取 main.js 传入的区域 ID。
    loadQueue();

    return container;
}
