
// src/main.js
// 方言收集标注平台——前端入口与路由管理

import { renderLogin } from './modules/Login.js';
import { renderDashboard } from './modules/Dashboard.js';
import { renderUserManage } from './modules/UserManage.js';
import { renderTaskManage } from './modules/TaskManage.js';
import { renderAuditManage } from './modules/AuditManage.js';
import { renderWithdrawManage } from './modules/WithdrawManage.js';
import { renderDatasetManage } from './modules/DatasetManage.js';
import { renderSystemManage } from './modules/SystemManage.js';
import { renderReviewQueue } from './modules/ReviewQueue.js';
import { renderReviewDetail } from './modules/ReviewDetail.js';
import { renderWallet } from './modules/Wallet.js';
import { RegionSelect } from './modules/RegionSelect.js';

const app = document.getElementById('app');

// 当前待打开的审核任务 ID。
let currentReviewQueueId = null;

export const globalState = {
    admin_token: localStorage.getItem('admin_token') || null,
    reviewer_token: localStorage.getItem('reviewer_token') || null,
    user: JSON.parse(localStorage.getItem('user') || 'null'),

    // 【前端模拟数据/待接入】
    // 全局区域筛选状态。
    // 空字符串代表全平台，不限制区域。
    // 当前区域 ID 来自前端本地选项，正式 region_id 尚未与后端清单核对。
    regionId: '',
};

// ===================== 管理员路由 =====================

const adminRoutes = {
    dashboard: {
        name: '数据看板',
        render: () => renderDashboard(globalState.regionId)
    },

    user: {
        name: '用户与角色管理',
        render: () => renderUserManage(globalState.regionId)
    },

    task: {
        name: '方言内容与任务管理',
        render: () => renderTaskManage(globalState.regionId)
    },

    audit: {
        name: '语料审核管理',
        render: () => renderAuditManage(globalState.regionId)
    },

    // 【真实后端已对接】提现管理接口。
    // 当前后端未确认提现接口支持 region_id，因此不传全局区域参数。
    withdraw: {
        name: '激励结算与提现管理',
        render: renderWithdrawManage
    },

    // 【真实后端已对接】数据集列表支持 region_id。
    // 将全局区域 ID 传入数据集模块。
    dataset: {
        name: '数据资产与数据集管理',
        render: () => renderDatasetManage(globalState.regionId)
    },

    // 【真实后端已对接】模型管理、模型状态切换、系统监控。
    // 系统管理属于全局配置，不跟随区域筛选。
    system: {
        name: '模型与系统管理',
        render: renderSystemManage
    }
};

// ===================== 审核员路由 =====================

// 审核员左侧菜单路由。
const reviewerRoutes = {
    'review-queue': {
        name: '审核任务大厅',
        render: renderReviewQueue
    },

    wallet: {
        name: '我的收益',
        render: renderWallet
    }
};

// 审核员实际路由。
// review-detail 不放进左侧菜单，只能通过点击“开始审核”进入。
function getReviewerRoutes() {
    return {
        ...reviewerRoutes,

        'review-detail': {
            name: '审核任务详情',
            render: () => {
                if (currentReviewQueueId === null) {
                    throw new Error('没有指定审核任务 ID');
                }

                return renderReviewDetail(currentReviewQueueId);
            }
        }
    };
}

// ===================== 应用初始化 =====================

export function initApp() {
    const hasAdmin = !!globalState.admin_token;
    const hasReviewer = !!globalState.reviewer_token;

    // 有 Token 但没有用户信息，退出登录。
    if ((hasAdmin || hasReviewer) && !globalState.user) {
        logout();
        return;
    }

    if (!hasAdmin && !hasReviewer) {
        app.innerHTML = '';
        app.appendChild(renderLogin(handleLoginSuccess));
    } else {
        renderMainLayout();
    }
}

// ===================== 登录成功处理 =====================

function handleLoginSuccess(token, userInfo) {
    // 每次登录默认恢复全平台。
    globalState.regionId = '';

    globalState.user = userInfo;
    localStorage.setItem('user', JSON.stringify(userInfo));

    const roles = userInfo.roles || [];

    if (roles.includes('admin')) {
        globalState.admin_token = token;
        globalState.reviewer_token = null;

        localStorage.setItem('admin_token', token);
        localStorage.removeItem('reviewer_token');

    } else if (roles.includes('reviewer')) {
        globalState.reviewer_token = token;
        globalState.admin_token = null;

        localStorage.setItem('reviewer_token', token);
        localStorage.removeItem('admin_token');

    } else {
        alert('未知角色，请联系管理员');
        return;
    }

    renderMainLayout();
}

// ===================== 退出登录 =====================

export function logout() {
    globalState.admin_token = null;
    globalState.reviewer_token = null;
    globalState.user = null;

    // 退出登录时恢复全平台默认状态。
    globalState.regionId = '';

    localStorage.removeItem('admin_token');
    localStorage.removeItem('reviewer_token');
    localStorage.removeItem('user');

    currentReviewQueueId = null;
    initApp();
}

// ===================== 主界面布局 =====================

function renderMainLayout() {
    const roles = globalState.user?.roles || [];
    const isAdmin = roles.includes('admin');
    const isReviewer = roles.includes('reviewer');

    let menuRoutes = {};
    let currentRoutes = {};

    if (isAdmin) {
        menuRoutes = adminRoutes;
        currentRoutes = adminRoutes;

    } else if (isReviewer) {
        menuRoutes = reviewerRoutes;
        currentRoutes = getReviewerRoutes();
    }

    const menuHtml = Object.keys(menuRoutes)
        .map(key => `
            <div class="my-menu-item" data-route="${key}">
                ${menuRoutes[key].name}
            </div>
        `)
        .join('');

    app.innerHTML = `
        <style>
            body {
                margin: 0;
                font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
                background: #f4f7f6;
            }

            .my-navbar {
                background: #fff;
                height: 64px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 0 24px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.05);
            }

            .my-logo {
                font-size: 20px;
                font-weight: 800;
                color: #2c4a36;
            }

            .my-main-body {
                display: flex;
                height: calc(100vh - 64px);
            }

            .my-menu {
                width: 240px;
                background: #fff;
                margin: 16px;
                border-radius: 12px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.03);
                padding: 12px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }

            .my-menu-item {
                padding: 14px 18px;
                color: #555;
                cursor: pointer;
                font-size: 15px;
                font-weight: 500;
                border-radius: 8px;
            }

            .my-menu-item:hover {
                background: #f8faf9;
                color: #2c4a36;
            }

            .my-menu-item.active {
                background: #f0f9eb;
                color: #3a6b4c;
                font-weight: bold;
            }

            .my-content {
                flex: 1;
                padding: 16px 16px 16px 0;
                overflow-y: auto;
                min-width: 0;
            }
        </style>

        <div class="my-navbar">
            <div style="display:flex;align-items:center;gap:24px;">
                <div class="my-logo">方言收集标注平台</div>

                ${isAdmin ? `
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="font-size:13px;color:#666;white-space:nowrap;">
                            数据区域：
                        </span>
                        <div id="global-region-container"></div>
                    </div>
                ` : ''}
            </div>

            <div style="display:flex;align-items:center;gap:15px;">
                <span style="font-size:14px;color:#666;">
                    让方言有声，让乡音有迹。
                </span>

                <button id="logout-btn"
                    style="padding:6px 16px;border:none;background:#fef0f0;color:#f56c6c;border-radius:6px;cursor:pointer;">
                    退出登录
                </button>
            </div>
        </div>

        <div class="my-main-body">
            <div class="my-menu" id="sidebar-menu">
                ${menuHtml}
            </div>

            <div class="my-content" id="content-area"></div>
        </div>
    `;

    document.getElementById('logout-btn').onclick = logout;

    // 【前端模拟数据/待接入】
    // 管理员后台显示全局区域选择器。
    // 区域选项来自 RegionSelect.js 本地数据，尚未与后端正式 region_id 清单核对。
    // 审核员工作台不显示区域选择器。
    if (isAdmin) {
        const regionContainer = document.getElementById('global-region-container');

        if (regionContainer) {
            const regionSelect = RegionSelect((regionId) => {
                globalState.regionId = regionId || '';

                // 通知当前页面全局区域发生变化。
                // 支持区域筛选的业务模块监听此事件并重新请求数据。
                window.dispatchEvent(new CustomEvent('admin-region-change', {
                    detail: {
                        regionId: globalState.regionId
                    }
                }));
            });

            regionContainer.appendChild(regionSelect.element);
        }
    }

    // 保存当前角色对应的所有路由。
    window.__routeMap = currentRoutes;

    // 审核员进入审核详情页。
    // 点击开始审核时，先记录 queueId，再切换到详情页。
    window.__goReviewDetail = (queueId) => {
        if (!isReviewer) {
            alert('当前账号不是审核员，无法进入审核详情页。');
            return;
        }

        if (queueId === null || queueId === undefined || queueId === '') {
            alert('审核任务 ID 不正确。');
            return;
        }

        currentReviewQueueId = queueId;
        switchPage('review-detail');
    };

    // 左侧菜单只显示 menuRoutes，不显示隐藏的详情路由。
    document.querySelectorAll('.my-menu-item').forEach(item => {
        item.onclick = () => {
            switchPage(item.getAttribute('data-route'));
        };
    });

    // 默认进入当前角色的第一个菜单。
    const firstRoute = Object.keys(menuRoutes)[0];

    if (firstRoute) {
        switchPage(firstRoute);
    }
}

// ===================== 页面切换 =====================

function switchPage(routeKey) {
    const contentArea = document.getElementById('content-area');

    if (!contentArea) return;

    const routeMap = window.__routeMap || {};
    const route = routeMap[routeKey];

    if (!route) {
        console.error('未找到页面路由：', routeKey);
        return;
    }

    try {
        document.querySelectorAll('.my-menu-item').forEach(el => {
            el.classList.remove('active');
        });

        document.querySelector(
            `.my-menu-item[data-route="${routeKey}"]`
        )?.classList.add('active');

        // 移除旧页面，触发旧页面资源清理。
        contentArea.innerHTML = '';

        const pageContent = route.render();

        if (pageContent && pageContent instanceof Node) {
            contentArea.appendChild(pageContent);
        } else {
            contentArea.innerHTML = `
                <div style="padding:20px;color:red;">
                    该页面渲染失败，请检查页面代码。
                </div>
            `;
        }

    } catch (error) {
        console.error('切换页面出错：', error);

        contentArea.innerHTML = `
            <div style="padding:20px;color:red;">
                页面加载异常：${error.message}
            </div>
        `;
    }
}

initApp();
