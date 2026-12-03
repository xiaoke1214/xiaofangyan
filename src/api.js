
// src/api.js

const BASE_URL = 'https://noncondensible-emanatively-dalilah.ngrok-free.dev/api/v1';

export async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': '1',
    ...options.headers,
  };

  // 区分两套 token：admin_token 管理员，reviewer_token 审核员
  let token;

  if (path.startsWith('/admin/')) {
    token = localStorage.getItem('admin_token');
  } else {
    token = localStorage.getItem('reviewer_token');
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let url = `${BASE_URL}${path}`;

  // params 自动拼接 URL 参数
  if (options.params) {
    const search = new URLSearchParams(options.params).toString();

    if (search) {
      url += (url.includes('?') ? '&' : '?') + search;
    }

    delete options.params;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    // 捕获 ngrok 拦截页（HTML）
    const contentType = response.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      console.error('[API] 拦截/非json返回，status:', response.status);
      throw new Error('ngrok安全拦截，接口无法访问');
    }

    const data = await response.json();

    // 401 未授权 / Token 过期
    if (response.status === 401 || data.code === 10104) {
      console.warn('[API] Token失效 401');

      if (path.startsWith('/admin/')) {
        localStorage.removeItem('admin_token');
      } else {
        localStorage.removeItem('reviewer_token');
      }

      alert('登录已过期，请重新登录');
      window.location.reload();

      return;
    }

    return data;

  } catch (error) {
    console.error('网络请求错误:', error);
    throw error;
  }
}

// ===================== 1. 基础与登录 =====================

// 【真实后端已对接】管理员/审核员登录
export const login = (phone, password) =>
  request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
  });

// ===================== 2. 数据看板 =====================

// 【真实后端已对接】数据看板统计，支持区域参数
export const getDashboardStats = (params) =>
  request('/admin/dashboard/stats', { params });

// ===================== 3. 用户管理 =====================

// 【真实后端已对接】用户列表，支持区域参数
export const getUserList = (params) =>
  request('/admin/users', { params });

// 【真实后端已对接】用户资料
export const getUserProfile = (userId) =>
  request(`/admin/users/${userId}/profile`);

// 【真实后端已对接】用户角色查询
export const getUserRoles = (userId) =>
  request(`/admin/users/${userId}/roles`);

// 【真实后端已对接】设置用户角色
export const setUserRoles = (userId, body) =>
  request(`/admin/users/${userId}/roles`, {
    method: 'POST',
    body: JSON.stringify(body),
  });

// 【真实后端已对接】删除用户角色
export const deleteUserRole = (userId, roleId) =>
  request(`/admin/users/${userId}/roles/${roleId}`, {
    method: 'DELETE',
  });

// 【真实后端已对接】修改用户状态
export const patchUserStatus = (userId, body) =>
  request(`/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });

// ===================== 4. 任务包管理 =====================

// 【真实后端已对接】任务包列表，支持区域参数
export const getPackages = (params) =>
  request('/admin/packages', { params });

// 【真实后端已对接】修改任务包
export const updatePackage = (id, body) =>
  request(`/admin/packages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });

// 【真实后端已对接】发布任务包
export const publishPackage = (id) =>
  request(`/admin/packages/${id}/publish`, {
    method: 'POST',
  });

// 【真实后端已对接】暂停任务包
export const pausePackage = (id) =>
  request(`/admin/packages/${id}/pause`, {
    method: 'POST',
  });

// ===================== 5. 提现管理 =====================

// 【真实后端已对接】提现列表
export const getWithdrawals = (params) =>
  request('/admin/withdrawals', { params });

// 【真实后端已对接】审核提现申请
export const approveWithdrawal = (id) =>
  request(`/admin/withdrawals/${id}/approve`, {
    method: 'POST',
  });

// 【真实后端已对接】支付提现申请
export const payWithdrawal = (id) =>
  request(`/admin/withdrawals/${id}/pay`, {
    method: 'POST',
  });

// 【真实后端已对接】驳回提现申请
export const rejectWithdrawal = (id, reason) =>
  request(`/admin/withdrawals/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });

// 【真实后端已对接】提现汇总
export const getWithdrawalSummary = () =>
  request('/admin/withdrawals/summary');

// 【真实后端已对接】提现对账
export const getWithdrawalReconciliation = () =>
  request('/admin/withdrawals/reconciliation');

// 【真实后端已对接】获取激励规则
// 注意：接口是否正常可用取决于后端服务；此前联调出现过 HTTP 500/CORS 问题。
export const getRewardRules = () =>
  request('/admin/system/reward-rules');

// ===================== 6. 数据集与模型管理 =====================

// 【真实后端已对接】数据集列表，支持区域参数
export const getDatasets = (params) =>
  request('/admin/datasets', { params });

// 【真实后端已对接】AI 模型列表
export const getAIModels = (params) =>
  request('/admin/ai-models', { params });

// 【真实后端已对接】切换 AI 模型状态
export const toggleAiModel = (id) =>
  request(`/admin/ai-models/${id}/toggle`, {
    method: 'POST',
  });

// 【真实后端已对接】系统运行监控
export const getSystemMonitor = () =>
  request('/admin/system/monitor');

// ===================== 7. 管理员审核队列 =====================

// 【真实后端已对接】管理员审核队列，支持区域参数
export const getAdminReviewQueue = (params) =>
  request('/admin/review/queue', { params });

// 【真实后端已对接】管理员查看审核任务详情
export const getAdminReviewQueueDetail = (queueId) =>
  request(`/admin/review/queue/${queueId}/detail`);

// 【真实后端已对接】管理员分配审核任务
export const assignReviewTask = (queueId, assigned_to) =>
  request(`/admin/review/queue/${queueId}/assign`, {
    method: 'POST',
    body: JSON.stringify({ assigned_to }),
  });

// ===================== 8. 审核员端接口 =====================

// 【真实后端已对接】审核员任务队列
export const getReviewQueue = (params) =>
  request('/review/queue', { params });

// 【真实后端已对接】锁定审核任务
export const lockReviewTask = (queueId, ttl = 600) =>
  request(`/review/queue/${queueId}/lock`, {
    method: 'POST',
    body: JSON.stringify({ ttl }),
  });

// 【真实后端已对接】释放审核任务
export const unlockReviewTask = (queueId) =>
  request(`/review/queue/${queueId}/unlock`, {
    method: 'POST',
  });

// 【真实后端已对接】审核员查看任务详情
export const getReviewQueueDetail = (queueId) =>
  request(`/review/queue/${queueId}/detail`);

// 【真实后端已对接】审核提交，支持 Idempotency-Key
export const decideReviewTask = (queueId, body, idempotencyKey) =>
  request(`/review/queue/${queueId}/decide`, {
    method: 'POST',
    headers: idempotencyKey
      ? { 'Idempotency-Key': idempotencyKey }
      : {},
    body: JSON.stringify(body),
  });

// 【真实后端已对接】获取驳回原因
export const getRejectionCodes = () =>
  request('/review/rejection-codes');

// 【真实后端已对接】获取审核员钱包信息
export const getWalletMe = () =>
  request('/wallet/me');

// 【真实后端已对接】获取审核员钱包流水
export const getWalletTransactions = () =>
  request('/wallet/transactions');

// ===================== 9. 区域数据 =====================

// 【前端模拟数据/待接入】
// 后端暂不提供 regions 接口。
// 当前区域选项由前端 RegionSelect.js 本地维护。
// 正式 region_id 清单尚未与后端核对。
export const getRegions = () =>
  Promise.resolve({ data: [] });

// ===================== 10. 音频加载 =====================

// 【真实后端已对接】审核员音频加载
export async function loadAudio(
  recordingId,
  token = localStorage.getItem('reviewer_token')
) {
  if (!recordingId) {
    throw new Error('缺少录音 ID，无法加载音频');
  }

  if (!token) {
    throw new Error('缺少审核员登录 Token，请重新登录');
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'ngrok-skip-browser-warning': '1',
  };

  // 第一步：向后端获取短时效预签名 URL
  const res = await fetch(
    `${BASE_URL}/review/recordings/${recordingId}/play`,
    { headers }
  );

  if (!res.ok) {
    throw new Error(`获取音频地址失败：HTTP ${res.status}`);
  }

  const responseData = await res.json();

  if (!responseData.data?.url) {
    throw new Error('后端没有返回有效的音频地址');
  }

  // 第二步：下载音频，预签名 URL 请求不携带 Authorization
  const audioRes = await fetch(responseData.data.url, {
    headers: {
      'ngrok-skip-browser-warning': '1',
    },
  });

  if (!audioRes.ok) {
    throw new Error(`下载录音失败：HTTP ${audioRes.status}`);
  }

  const blob = await audioRes.blob();

  return URL.createObjectURL(blob);
}

// ===================== 11. 兼容别名 =====================

export const getWithdrawalList = getWithdrawals;

export const toggleAIModel = toggleAiModel;

export const getReviewDetail = getReviewQueueDetail;

export const getAIModelsList = getAIModels;
