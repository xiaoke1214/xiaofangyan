
// src/modules/ReviewDetail.js
// 乡语智库——审核员任务详情页
//
// 【真实后端】任务锁定、任务详情、驳回原因、审核提交、音频播放。
// 【临时 Mock 数据】仅审核任务 #3：标准文本、方言文本、ASR 识别文本、质量分、风险分。
//                    真实后端字段优先；字段缺失时才使用 Mock 数据。
// 【临时 Mock 音频】仅审核任务 #3：真实音频加载失败或没有 recording_id 时，
//                    使用 public/mock-audio/task-3.wav 模拟音频文件。
//                    该文件不是后端真实录音，后续接入真实录音后可删除相关代码。
// 【资源管理】离开页面时释放审核锁，并清理音频 Blob URL。

import {
    getReviewQueueDetail,
    decideReviewTask,
    getRejectionCodes,
    loadAudio,
    lockReviewTask,
    unlockReviewTask
} from '../api.js';

// ======================================================
// 【临时 Mock 数据】仅用于审核任务 #3
// 真实后端数据优先，只有对应字段为空时才使用这里的数据。
// ======================================================
const MOCK_DETAIL_3 = {
    standard_text: '今天天气很好，我们一起去公园散步吧。',
    dialect_text: '今朝天气蛮好个，阿拉一道去公园走走。',
    asr_text: '今天天气蛮好，我们一起去公园走走。',
    quality_score: 92,
    risk_score: 8
};

// 【临时 Mock 音频】仅任务 #3 使用。
// 文件需要放在项目 public/mock-audio/task-3.wav。
const MOCK_AUDIO_3 = '/mock-audio/task-3.wav';

// 判断字段是否有真实有效内容。
function hasValue(value) {
    return value !== undefined && value !== null && value !== '';
}

// 真实后端数据优先；任务 #3 缺失字段时才使用 Mock。
function getDetailValue(detail, field, queueId) {
    if (hasValue(detail?.[field])) {
        return detail[field];
    }

    if (String(queueId) === '3') {
        return MOCK_DETAIL_3[field] ?? '-';
    }

    return '-';
}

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

function normalizeList(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.list)) return data.list;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.records)) return data.records;
    return [];
}

function makeIdempotencyKey() {
    return globalThis.crypto?.randomUUID?.()
        || `review-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function renderReviewDetail(queueId) {
    const container = document.createElement('div');
    container.className = 'page-section active';
    container.style.padding = '20px';

    // 当前页面独立管理锁和音频，避免多个页面互相覆盖。
    let isLocked = false;
    let isDestroyed = false;
    let audioUrl = null;
    let isSubmitting = false;

    container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
            <h2 style="margin:0;color:#2c4a36;font-weight:800;">
                审核任务 #${queueId}
            </h2>
            <button id="back-queue"
                style="padding:6px 14px;border:1px solid #ccc;background:#fff;border-radius:6px;cursor:pointer;">
                返回队列
            </button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
            <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 2px 12px rgba(0,0,0,0.04);">
                <h4 style="color:#2c4a36;margin-bottom:12px;">音频播放</h4>
                <audio
                    id="audio-player"
                    controls
                    preload="metadata"
                    style="width:100%;">
                </audio>
                <div id="audio-tip" style="margin-top:10px;color:#666;">
                    正在加载音频……
                </div>
            </div>

            <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 2px 12px rgba(0,0,0,0.04);">
                <h4 style="color:#2c4a36;margin-bottom:12px;">文本信息</h4>
                <div style="margin:8px 0;">
                    <b>标准文本：</b>
                    <div id="text-standard" style="white-space:pre-wrap;">加载中……</div>
                </div>
                <div style="margin:8px 0;">
                    <b>方言文本：</b>
                    <div id="text-dialect" style="white-space:pre-wrap;">加载中……</div>
                </div>
                <div style="margin:8px 0;">
                    <b>ASR识别文本：</b>
                    <div id="text-asr" style="white-space:pre-wrap;">加载中……</div>
                </div>
                <div style="margin:8px 0;">
                    <b>质量分：</b>
                    <span id="score-quality">-</span>
                </div>
                <div style="margin:8px 0;">
                    <b>风险分：</b>
                    <span id="score-risk">-</span>
                </div>
            </div>
        </div>

        <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 2px 12px rgba(0,0,0,0.04);margin-top:16px;">
            <h4 style="color:#2c4a36;margin-bottom:12px;">提交审核结果</h4>

            <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;">
                <label>
                    <input type="radio" name="result" value="pass">
                    通过
                </label>
                <label>
                    <input type="radio" name="result" value="reject">
                    驳回
                </label>
            </div>

            <div id="reject-wrap" style="display:none;">
                <p>驳回原因：</p>
                <select id="reject-code"
                    style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;">
                    <option value="">正在加载驳回原因……</option>
                </select>
            </div>

            <textarea id="reject-desc"
                placeholder="补充说明（可选）"
                style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #ddd;border-radius:6px;margin:10px 0;min-height:80px;"></textarea>

            <div id="detail-status" style="margin:8px 0;color:#84918a;font-size:13px;">
                正在加载任务详情……
            </div>

            <button id="submit-decide"
                disabled
                style="padding:8px 18px;border:none;background:#2c4a36;color:#fff;border-radius:6px;cursor:pointer;opacity:.6;">
                提交结果
            </button>
        </div>
    `;

    const $ = (selector) => container.querySelector(selector);

    const submitButton = $('#submit-decide');
    const detailStatus = $('#detail-status');
    const audioElement = $('#audio-player');

    // 【真实后端】释放当前审核任务锁。
    async function releaseLock() {
        if (!isLocked) return;

        // 先修改本地状态，避免重复发送解锁请求。
        isLocked = false;

        try {
            await unlockReviewTask(queueId);
        } catch (error) {
            console.warn(
                '释放审核任务锁失败，后端锁将在 TTL 到期后自动释放：',
                error
            );
        }
    }

    // 清理音频资源。
    function releaseAudio() {
        audioElement.pause();
        audioElement.removeAttribute('src');
        audioElement.load();

        if (audioUrl) {
            URL.revokeObjectURL(audioUrl);
            audioUrl = null;
        }
    }

    // 【临时 Mock 音频】仅任务 #3 使用本地 WAV 文件。
    // 真实录音加载失败或没有 recording_id 时才调用。
    function playMockAudio() {
        if (String(queueId) !== '3') return false;

        audioElement.src = MOCK_AUDIO_3;
        audioElement.load();

        $('#audio-tip').textContent = '模拟音频已加载，可以播放。';

        return true;
    }

    // 返回审核队列。
    async function backToQueue() {
        await releaseLock();
        releaseAudio();

        const queueMenu = document.querySelector(
            '.my-menu-item[data-route="review-queue"]'
        );

        if (queueMenu) {
            queueMenu.click();
            return;
        }

        const route = window.__routeMap?.['review-queue'];
        const contentArea = document.getElementById('content-area');

        if (route && contentArea) {
            contentArea.replaceChildren(route.render());
        } else {
            alert('无法返回审核队列，请检查 main.js 路由配置。');
        }
    }

    $('#back-queue').onclick = backToQueue;

    // 音频文件加载失败时给出提示。
    audioElement.onerror = () => {
        $('#audio-tip').textContent = '音频文件加载失败，请检查音频文件路径。';
    };

    // 切换通过 / 驳回选项。
    container.querySelectorAll('input[name="result"]').forEach((radio) => {
        radio.onchange = () => {
            $('#reject-wrap').style.display =
                radio.value === 'reject' ? 'block' : 'none';
        };
    });

    // 页面关闭或被路由移除时清理资源。
    async function cleanup() {
        if (isDestroyed) return;

        isDestroyed = true;
        releaseAudio();
        await releaseLock();
    }

    const observer = new MutationObserver(() => {
        if (!container.isConnected && !isDestroyed) {
            observer.disconnect();
            cleanup();
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    window.addEventListener('pagehide', cleanup, { once: true });

    // 提交审核结果。
    submitButton.onclick = async () => {
        if (isSubmitting) return;

        const result = $('input[name="result"]:checked')?.value;

        if (!result) {
            alert('请先选择审核结果！');
            return;
        }

        const payload = {
            decision: result
        };

        if (result === 'reject') {
            const rejectionCode = $('#reject-code').value;
            const rejectionNote = $('#reject-desc').value.trim();

            if (!rejectionCode) {
                alert('请选择驳回原因！');
                return;
            }

            payload.reject_code = rejectionCode;

            if (rejectionNote) {
                payload.note = rejectionNote;
            }
        }

        if (!isLocked) {
            alert('当前任务没有有效的审核锁，请返回队列重新开始审核。');
            return;
        }

        isSubmitting = true;
        submitButton.disabled = true;
        submitButton.textContent = '正在提交……';

        try {
            // 【真实后端】提交审核结果。
            const idempotencyKey = makeIdempotencyKey();

            const response = await decideReviewTask(
                queueId,
                payload,
                idempotencyKey
            );

            getPayload(response);

            // 判决成功后由后端处理任务状态，不再额外解锁。
            isLocked = false;

            alert(result === 'pass' ? '审核通过！' : '驳回结果已提交！');

            releaseAudio();

            observer.disconnect();
            window.removeEventListener('pagehide', cleanup);

            const route = window.__routeMap?.['review-queue'];
            const contentArea = document.getElementById('content-area');

            if (route && contentArea) {
                contentArea.replaceChildren(route.render());
            }
        } catch (error) {
            console.error('提交审核结果失败：', error);
            alert(`提交失败：${error.message}`);

            submitButton.disabled = false;
            submitButton.textContent = '重新提交';
            isSubmitting = false;
        }
    };

    // 加载任务详情：必须先锁单，再获取详情。
    async function loadDetail() {
        try {
            // 【真实后端】第一步：锁单。
            const lockResponse = await lockReviewTask(queueId, 600);
            getPayload(lockResponse);
            isLocked = true;

            if (isDestroyed) {
                await releaseLock();
                return;
            }

            // 【真实后端】第二步：获取任务详情。
            const detailResponse = await getReviewQueueDetail(queueId);
            const detail = getPayload(detailResponse);

            if (!detail || typeof detail !== 'object') {
                throw new Error('后端没有返回有效的任务详情');
            }

            // 真实后端数据优先；任务 #3 缺少字段时使用临时 Mock 数据。
            $('#text-standard').textContent =
                getDetailValue(detail, 'standard_text', queueId);

            $('#text-dialect').textContent =
                getDetailValue(detail, 'dialect_text', queueId);

            $('#text-asr').textContent =
                getDetailValue(detail, 'asr_text', queueId);

            $('#score-quality').textContent =
                getDetailValue(detail, 'quality_score', queueId);

            $('#score-risk').textContent =
                getDetailValue(detail, 'risk_score', queueId);

            // 【真实后端】第三步：获取驳回原因。
            try {
                const codeResponse = await getRejectionCodes();
                const codes = normalizeList(getPayload(codeResponse));
                const select = $('#reject-code');

                select.innerHTML = '';

                if (codes.length) {
                    codes.forEach((item) => {
                        const option = document.createElement('option');
                        option.value = item.code ?? item.value ?? '';
                        option.textContent =
                            item.name ?? item.label ?? option.value;

                        select.appendChild(option);
                    });
                } else {
                    select.innerHTML =
                        '<option value="">后端暂未提供驳回原因</option>';
                }
            } catch (error) {
                console.error('驳回原因加载失败：', error);
                $('#reject-code').innerHTML =
                    '<option value="">驳回原因加载失败</option>';
            }

            // 【真实后端】第四步：获取录音。
            // 真实录音优先；只有任务 #3 才允许使用本地 Mock WAV 文件。
            const recordingId =
                detail.recording_id ?? detail.recording?.recording_id;

            if (recordingId) {
                try {
                    audioUrl = await loadAudio(recordingId);

                    if (isDestroyed) {
                        releaseAudio();
                        return;
                    }

                    audioElement.src = audioUrl;
                    audioElement.load();

                    $('#audio-tip').textContent = '真实音频加载完成，可以播放。';

                } catch (audioError) {
                    console.error('音频加载失败：', audioError);

                    // 【临时 Mock 音频】仅任务 #3 真实录音加载失败时使用。
                    if (!playMockAudio()) {
                        $('#audio-tip').textContent =
                            '音频暂时无法播放，请检查录音接口。';
                    }
                }
            } else {
                // 没有 recording_id 时，任务 #3 使用本地模拟 WAV 文件。
                // 其他任务仍然显示无可播放音频。
                if (!playMockAudio()) {
                    $('#audio-tip').textContent = '暂无可播放音频';
                }
            }

            if (isDestroyed) return;

            detailStatus.textContent = '任务详情加载完成，可以进行审核。';
            detailStatus.style.color = '#3a6b4c';

            submitButton.disabled = false;
            submitButton.style.opacity = '1';

        } catch (error) {
            console.error('加载审核详情失败：', error);

            detailStatus.textContent = `加载失败：${error.message}`;
            detailStatus.style.color = '#c0392b';

            submitButton.disabled = true;

            // 加载详情失败时释放已经取得的锁。
            await releaseLock();
        }
    }

    loadDetail();

    return container;
}
