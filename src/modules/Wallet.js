
// src/modules/Wallet.js
// 乡语智库——审核员钱包收益

// 【真实后端】余额和收益流水来自：
// GET /api/v1/wallet/me
// GET /api/v1/wallet/transactions
//
// 【模拟数据】本页面不使用本地写死的余额或收益流水。

import {
    getWalletMe,
    getWalletTransactions
} from '../api.js';


// HTML 转义，防止后端文本直接插入页面时产生 HTML 注入。
const escapeHtml = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[char]));


// 【真实后端】处理接口返回的数据。
function unwrap(response) {
    if (
        response?.code !== undefined &&
        response.code !== 0 &&
        response.code !== 200 &&
        response.code !== '0' &&
        response.code !== '200'
    ) {
        throw new Error(
            response.message ||
            `接口业务错误：${response.code}`
        );
    }

    return response?.data ?? response;
}


// 【真实后端字段换算】
// 后端金额单位是积分。
// 1 积分 = 0.01 元。
// 这里只转换页面显示，不修改后端数据。
function pointsToYuan(points) {
    const value = Number(points);

    return Number.isFinite(value)
        ? (value / 100).toFixed(2)
        : '--';
}


// ==================================================
// 钱包页面
// ==================================================

export function renderWallet() {
    const container = document.createElement('div');

    container.className = 'page-section active';
    container.style.padding = '20px';

    container.innerHTML = `
      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        margin-bottom:20px;
        gap:12px;
      ">
        <h2 style="
          margin:0;
          color:#2c4a36;
          font-weight:800;
        ">
          我的钱包
        </h2>

        <button
          id="wallet-refresh"
          style="
            padding:7px 14px;
            background:#2c4a36;
            color:#fff;
            border:0;
            border-radius:6px;
            cursor:pointer;
          "
        >
          刷新
        </button>
      </div>

      <!-- 【真实后端】显示当前审核员的可用余额 -->
      <div style="
        background:#fff;
        border-radius:12px;
        padding:20px;
        box-shadow:0 2px 12px rgba(0,0,0,.04);
        margin-bottom:16px;
      ">
        <h4 style="
          color:#2c4a36;
          margin:0 0 8px 0;
        ">
          可用余额
        </h4>

        <div
          style="
            font-size:28px;
            font-weight:bold;
            color:#2c4a36;
          "
          id="wallet-yuan"
        >
          ¥ --
        </div>

        <div style="
          color:#666;
          font-size:14px;
          margin-top:4px;
        ">
          后端余额：
          <span id="wallet-points">--</span>
          积分
          （1 积分 = 0.01 元）
        </div>

        <div
          id="wallet-status"
          style="
            color:#84918a;
            font-size:12px;
            margin-top:8px;
          "
        >
          正在从后端加载余额……
        </div>
      </div>

      <!-- 【真实后端】显示收益流水 -->
      <div style="
        background:#fff;
        border-radius:12px;
        padding:20px;
        box-shadow:0 2px 12px rgba(0,0,0,.04);
        overflow-x:auto;
      ">
        <h4 style="
          color:#2c4a36;
          margin:0 0 12px 0;
        ">
          收益流水
        </h4>

        <table style="
          width:100%;
          border-collapse:collapse;
          min-width:620px;
        ">
          <thead>
            <tr style="background:#f6f8f7;">
              <th style="text-align:left;padding:12px;border-bottom:1px solid #eee;">
                时间
              </th>

              <th style="text-align:left;padding:12px;border-bottom:1px solid #eee;">
                类型
              </th>

              <th style="text-align:left;padding:12px;border-bottom:1px solid #eee;">
                积分变动
              </th>

              <th style="text-align:left;padding:12px;border-bottom:1px solid #eee;">
                折合金额
              </th>

              <th style="text-align:left;padding:12px;border-bottom:1px solid #eee;">
                备注
              </th>
            </tr>
          </thead>

          <tbody id="wallet-table-body">
            <tr>
              <td
                colspan="5"
                style="
                  text-align:center;
                  padding:20px;
                  color:#999;
                "
              >
                正在从后端加载流水……
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    `;


    // 获取页面元素。
    const tbody = container.querySelector(
        '#wallet-table-body'
    );

    const yuanDom = container.querySelector(
        '#wallet-yuan'
    );

    const pointsDom = container.querySelector(
        '#wallet-points'
    );

    const statusDom = container.querySelector(
        '#wallet-status'
    );


    // ==================================================
    // 从真实后端加载钱包数据
    // ==================================================

    async function loadData() {
        statusDom.textContent =
            '正在从后端加载余额……';

        tbody.innerHTML = `
          <tr>
            <td colspan="5" style="
              text-align:center;
              padding:20px;
              color:#999;
            ">
              正在加载……
            </td>
          </tr>
        `;

        try {
            // 【真实后端】
            // GET /api/v1/wallet/me
            const meResponse = await getWalletMe();

            const me = unwrap(meResponse);

            const points = me?.available_points;

            // 显示原始积分。
            pointsDom.textContent =
                Number.isFinite(Number(points))
                    ? Number(points).toLocaleString('zh-CN')
                    : '--';

            // 显示折合人民币金额。
            yuanDom.textContent =
                `¥ ${pointsToYuan(points)}`;

            statusDom.textContent =
                '余额已从后端读取。';


            // 【真实后端】
            // GET /api/v1/wallet/transactions
            const transactionResponse =
                await getWalletTransactions();

            const transactionPayload =
                unwrap(transactionResponse);

            // 兼容常见的后端列表结构。
            const list = Array.isArray(transactionPayload)
                ? transactionPayload
                : (
                    transactionPayload?.list ||
                    transactionPayload?.items ||
                    transactionPayload?.records ||
                    []
                );


            // 后端没有返回流水时，如实显示空状态。
            // 不使用本地假流水填充。
            if (!list.length) {
                tbody.innerHTML = `
                  <tr>
                    <td colspan="5" style="
                      text-align:center;
                      padding:20px;
                      color:#999;
                    ">
                      后端暂未返回收益流水
                    </td>
                  </tr>
                `;

                return;
            }


            // 渲染真实流水。
            tbody.innerHTML = list.map((item) => {

                const change = Number(
                    item.point_change ??
                    item.points_change ??
                    0
                );

                const changeText =
                    Number.isFinite(change)
                        ? `${change > 0 ? '+' : ''}${change}`
                        : (item.point_change ?? '-');

                // 金额展示使用绝对值，
                // 积分变动列负责展示正负方向。
                const moneyText =
                    Number.isFinite(change)
                        ? `¥ ${pointsToYuan(Math.abs(change))}`
                        : '--';

                return `
                  <tr>
                    <td style="
                      padding:12px;
                      border-bottom:1px solid #eee;
                    ">
                      ${escapeHtml(item.created_at || '-')}
                    </td>

                    <td style="
                      padding:12px;
                      border-bottom:1px solid #eee;
                    ">
                      ${escapeHtml(
                          item.type ||
                          item.transaction_type ||
                          '-'
                      )}
                    </td>

                    <td style="
                      padding:12px;
                      border-bottom:1px solid #eee;
                    ">
                      ${escapeHtml(changeText)} 积分
                    </td>

                    <td style="
                      padding:12px;
                      border-bottom:1px solid #eee;
                    ">
                      ${moneyText}
                    </td>

                    <td style="
                      padding:12px;
                      border-bottom:1px solid #eee;
                    ">
                      ${escapeHtml(
                          item.note ||
                          item.description ||
                          '-'
                      )}
                    </td>
                  </tr>
                `;
            }).join('');

        } catch (error) {
            statusDom.textContent =
                `余额加载失败：${error.message}`;

            tbody.innerHTML = `
              <tr>
                <td colspan="5" style="
                  text-align:center;
                  padding:20px;
                  color:#c0392b;
                ">
                  流水加载失败：
                  ${escapeHtml(error.message)}
                </td>
              </tr>
            `;

            console.error(
                '审核员钱包加载失败：',
                error
            );
        }
    }


    // 刷新按钮。
    container.querySelector(
        '#wallet-refresh'
    ).onclick = loadData;


    // 页面打开时自动加载。
    loadData();

    return container;
}
