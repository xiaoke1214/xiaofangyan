
// src/modules/UserManage.js
// 方言收集标注平台——用户与角色管理

import { getUserList } from '../api.js';
import { showModal } from './Modal.js';

// 【真实后端】
// GET /api/v1/admin/users
// 区域 ID 已由后端确认，选择区域时传递正式 region_id。

let activeUserManageRefresh = null;

window.addEventListener('admin-region-change', (event) => {
    if (typeof activeUserManageRefresh === 'function') {
        activeUserManageRefresh(event.detail?.regionId || '');
    }
});

export function renderUserManage(initialRegionId = '') {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h2 style="margin:0;color:#2c4a36;font-weight:800;">用户与角色管理</h2>
        </div>

        <div id="user-region-tip" style="color:#909399;font-size:13px;margin-bottom:20px;">
            当前统计范围：全平台
        </div>

        <div style="background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.04);padding:24px;overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;text-align:left;">
                <thead>
                    <tr style="background:#f8faf9;color:#5E8C72;font-size:14px;">
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">用户ID</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">手机号</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">方言区域</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">实名状态</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">角色</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">账号状态</th>
                        <th style="padding:14px;border-bottom:2px solid #eef2f0;">操作</th>
                    </tr>
                </thead>

                <tbody id="user-table-body">
                    <tr>
                        <td colspan="7" style="text-align:center;padding:20px;">
                            正在加载用户列表...
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    const tbody = container.querySelector('#user-table-body');
    const regionTip = container.querySelector('#user-region-tip');

    let requestVersion = 0;

    function updateRegionTip(regionId) {
        if (!regionTip) return;

        regionTip.innerText = regionId
            ? '当前统计范围：已选择区域'
            : '当前统计范围：全平台';
    }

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
    // 用户列表字段：id、nickname、phone_masked、status、roles、
    // real_name_status、real_name_masked、real_name_verified、
    // region_id、region_name 等。
    async function loadUserList(regionId = '') {
        if (!tbody) return;

        const currentRequest = ++requestVersion;

        updateRegionTip(regionId);

        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center;padding:20px;">
                    正在加载用户列表...
                </td>
            </tr>
        `;

        try {
            // 【真实后端】全平台不传 region_id。
            const params = regionId
                ? { region_id: regionId }
                : {};

            const res = await getUserList(params);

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
                            <td colspan="7" style="text-align:center;color:#999;padding:20px;">
                                暂无用户数据
                            </td>
                        </tr>
                    `;
                    return;
                }

                tbody.innerHTML = list.map(item => {
                    const realNameVerified = item.real_name_verified === true;

                    const realNameTag = realNameVerified
                        ? `<span style="padding:4px 8px;border-radius:4px;font-size:12px;background:#f0f9eb;color:#67c23a;">已认证</span>`
                        : `<span style="padding:4px 8px;border-radius:4px;font-size:12px;background:#fdf6ec;color:#e6a23c;">未认证</span>`;

                    const statusTag = item.status === 'active'
                        ? `<span style="padding:4px 8px;border-radius:4px;font-size:12px;background:#f0f9eb;color:#67c23a;">正常</span>`
                        : item.status === 'frozen'
                            ? `<span style="padding:4px 8px;border-radius:4px;font-size:12px;background:#fef0f0;color:#f56c6c;">已冻结</span>`
                            : `<span style="padding:4px 8px;border-radius:4px;font-size:12px;background:#f4f4f5;color:#909399;">${escapeHTML(item.status || '未知')}</span>`;

                    const roleText = Array.isArray(item.roles)
                        ? item.roles.map(role => escapeHTML(role)).join('、')
                        : '无';

                    return `
                        <tr style="border-bottom:1px solid #eef2f0;">
                            <td style="padding:14px;color:#333;">
                                ${escapeHTML(item.id)}
                            </td>
                            <td style="padding:14px;color:#666;">
                                ${escapeHTML(item.phone_masked || '-')}
                            </td>
                            <td style="padding:14px;color:#666;">
                                ${escapeHTML(item.region_name || '-')}
                            </td>
                            <td style="padding:14px;">
                                ${realNameTag}
                            </td>
                            <td style="padding:14px;color:#666;">
                                ${roleText}
                            </td>
                            <td style="padding:14px;">
                                ${statusTag}
                            </td>
                            <td style="padding:14px;">
                                <button
                                    class="btn-detail"
                                    data-id="${escapeHTML(item.id)}"
                                    style="padding:6px 12px;border:1px solid #5E8C72;background:#fff;color:#5E8C72;border-radius:4px;cursor:pointer;"
                                >
                                    详情
                                </button>
                            </td>
                        </tr>
                    `;
                }).join('');

            } else if (res.code === 10104) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" style="text-align:center;color:red;padding:20px;">
                            登录状态已过期，请重新登录
                        </td>
                    </tr>
                `;
            } else {
                throw new Error(res.message || '获取用户列表失败');
            }
        } catch (error) {
            if (
                currentRequest !== requestVersion ||
                !container.isConnected
            ) {
                return;
            }

            console.error('加载用户列表异常:', error);

            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;color:red;padding:20px;">
                        加载用户列表失败，请检查网络或后端服务
                    </td>
                </tr>
            `;
        }
    }

    // 区域变化时重新请求当前页面数据。
    activeUserManageRefresh = (regionId) => {
        if (!container.isConnected) {
            activeUserManageRefresh = null;
            return;
        }

        loadUserList(regionId || '');
    };

    // 初次进入页面时读取 main.js 传入的区域 ID。
    loadUserList(initialRegionId || '');

    return container;
}
