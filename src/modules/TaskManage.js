
// src/modules/TaskManage.js
// 方言收集标注平台——方言内容与任务管理

import {
    getPackages,
    publishPackage,
    pausePackage
} from '../api.js';

// 【真实后端】
// GET /api/v1/admin/packages
// 区域 ID 已由后端确认，选择区域时传递正式 region_id。

let activeTaskManageRefresh = null;

window.addEventListener('admin-region-change', (event) => {
    if (typeof activeTaskManageRefresh === 'function') {
        activeTaskManageRefresh(event.detail?.regionId || '');
    }
});

export function renderTaskManage(initialRegionId = '') {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h2 style="margin:0;color:#2c4a36;font-weight:800;">
                方言内容与任务管理
            </h2>
        </div>

        <div id="task-region-tip" style="color:#909399;font-size:13px;margin-bottom:20px;">
            当前统计范围：全平台
        </div>

        <div style="background:#fff;border-radius:8px;box-shadow:0 2px 8px #00000014;overflow:hidden;">
            <div style="padding:16px;border-bottom:1px solid #eee;display:flex;gap:12px;align-items:center;">
                <input
                    id="search-keyword"
                    placeholder="搜索任务名称"
                    style="padding:6px 10px;border:1px solid #ddd;border-radius:6px;outline:none;"
                >

                <button
                    id="btn-search"
                    style="padding:6px 14px;background:#2c4a36;color:#fff;border:none;border-radius:6px;cursor:pointer;"
                >
                    搜索
                </button>
            </div>

            <div style="overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;">
                    <thead style="background:#f7f9f8;">
                        <tr>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">任务ID</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">任务名称</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">所属区域</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">状态</th>
                            <th style="text-align:left;padding:12px 16px;border-bottom:1px solid #eee;">操作</th>
                        </tr>
                    </thead>

                    <tbody id="task-table-body">
                        <tr>
                            <td colspan="5" style="padding:20px;text-align:center;color:#999;">
                                加载中...
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;

    const tbody = container.querySelector('#task-table-body');
    const keywordInput = container.querySelector('#search-keyword');
    const searchButton = container.querySelector('#btn-search');
    const regionTip = container.querySelector('#task-region-tip');

    let currentRegionId = initialRegionId || '';
    let currentKeyword = '';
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

    function getStatusText(item) {
        if (item.status_text) {
            return escapeHTML(item.status_text);
        }

        const statusMap = {
            draft: '草稿',
            published: '已发布',
            paused: '已暂停'
        };

        return statusMap[item.status] || escapeHTML(item.status || '未知');
    }

    // 【真实后端】
    // 后端字段包括：
    // id、name、description、region_id、region_name、status、
    // target_quantity、collected_quantity、sentence_count、
    // reward_points_normal、reward_points_key 等。
    async function loadList() {
        if (!tbody) return;

        const currentRequest = ++requestVersion;

        updateRegionTip(currentRegionId);

        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="padding:20px;text-align:center;color:#999;">
                    加载中...
                </td>
            </tr>
        `;

        try {
            // 【真实后端】区域筛选使用正式 region_id。
            const filter = {};

            if (currentKeyword) {
                filter.keyword = currentKeyword;
            }

            if (currentRegionId) {
                filter.region_id = currentRegionId;
            }

            const res = await getPackages(filter);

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
                            <td colspan="5" style="padding:20px;text-align:center;color:#999;">
                                暂无任务
                            </td>
                        </tr>
                    `;
                    return;
                }

                tbody.innerHTML = list.map(item => {
                    let actionBtn = '';

                    if (
                        item.status === 'draft' ||
                        item.status === 'paused'
                    ) {
                        actionBtn = `
                            <button
                                data-id="${escapeHTML(item.id)}"
                                class="btn-publish"
                                style="padding:4px 10px;background:#2c4a36;color:#fff;border:none;border-radius:4px;cursor:pointer;"
                            >
                                发布
                            </button>
                        `;
                    } else if (item.status === 'published') {
                        actionBtn = `
                            <button
                                data-id="${escapeHTML(item.id)}"
                                class="btn-pause"
                                style="padding:4px 10px;border:1px solid #2c4a36;color:#2c4a36;background:#fff;border-radius:4px;cursor:pointer;"
                            >
                                暂停
                            </button>
                        `;
                    }

                    return `
                        <tr style="border-bottom:1px solid #eee;">
                            <td style="padding:12px 16px;">
                                ${escapeHTML(item.id)}
                            </td>
                            <td style="padding:12px 16px;">
                                ${escapeHTML(item.name || '-')}
                            </td>
                            <td style="padding:12px 16px;">
                                ${escapeHTML(item.region_name || '-')}
                            </td>
                            <td style="padding:12px 16px;">
                                ${getStatusText(item)}
                            </td>
                            <td style="padding:12px 16px;">
                                <div style="display:flex;gap:8px;">
                                    ${actionBtn || '-'}
                                </div>
                            </td>
                        </tr>
                    `;
                }).join('');

                bindActionButtons();
            } else {
                throw new Error(res.message || '获取任务包列表失败');
            }
        } catch (err) {
            if (
                currentRequest !== requestVersion ||
                !container.isConnected
            ) {
                return;
            }

            console.error('加载任务包列表异常:', err);

            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="padding:20px;text-align:center;color:red;">
                        加载失败：${escapeHTML(err.message || '网络异常')}
                    </td>
                </tr>
            `;
        }
    }

    // 【真实后端】POST /api/v1/admin/packages/{package_id}/publish
    // 【真实后端】POST /api/v1/admin/packages/{package_id}/pause
    function bindActionButtons() {
        tbody.querySelectorAll('.btn-publish').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.id;

                if (!confirm('确认发布这个任务？')) return;

                btn.disabled = true;

                try {
                    await publishPackage(id);
                    alert('发布成功');
                    await loadList();
                } catch (err) {
                    console.error('发布任务包失败:', err);
                    alert(`发布失败：${err.message || '请检查后端接口'}`);
                } finally {
                    btn.disabled = false;
                }
            };
        });

        tbody.querySelectorAll('.btn-pause').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.id;

                if (!confirm('确认暂停这个任务？')) return;

                btn.disabled = true;

                try {
                    await pausePackage(id);
                    alert('暂停成功');
                    await loadList();
                } catch (err) {
                    console.error('暂停任务包失败:', err);
                    alert(`暂停失败：${err.message || '请检查后端接口'}`);
                } finally {
                    btn.disabled = false;
                }
            };
        });
    }

    searchButton.onclick = () => {
        currentKeyword = keywordInput.value.trim();
        loadList();
    };

    keywordInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            currentKeyword = keywordInput.value.trim();
            loadList();
        }
    });

    activeTaskManageRefresh = (regionId) => {
        if (!container.isConnected) {
            activeTaskManageRefresh = null;
            return;
        }

        currentRegionId = regionId || '';
        loadList();
    };

    // 首次进入页面时直接请求，不在请求前检查 container.isConnected。
    loadList();

    return container;
}
