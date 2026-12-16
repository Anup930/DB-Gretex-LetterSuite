/**
 * Gretex LetterSuite - Live Activity Log & Step Tracker
 */
import { el, clearNode, openModal } from './dom.js';

const LOG_STORAGE_KEY = 'gls_activity_logs';
const MAX_LOGS = 40;

function loadStoredLogs() {
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredLogs(logs) {
  try {
    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(logs.slice(0, MAX_LOGS)));
  } catch {
    // Ignore storage quota errors
  }
}

let logs = loadStoredLogs();

export function getActivityLogs() {
  return logs;
}

export function clearActivityLogs() {
  logs = [];
  saveStoredLogs(logs);
  updateLogsBadge();
}

export function addActivityLog(actionTitle, detail, status = 'success') {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    actionTitle,
    detail,
    status
  };
  logs.unshift(entry);
  if (logs.length > MAX_LOGS) logs = logs.slice(0, MAX_LOGS);
  saveStoredLogs(logs);
  updateLogsBadge();
  return entry;
}

export function updateLogsBadge() {
  const badge = document.getElementById('logs-count-badge');
  if (!badge) return;
  badge.textContent = String(logs.length);
  badge.classList.toggle('hidden', logs.length === 0);
}

/**
 * Creates an animated live step-by-step log card for in-page operations.
 * @param {string} title
 * @return {{ element: HTMLElement, addStep: Function, completeLastStep: Function, finishSuccess: Function, finishError: Function }}
 */
export function createLiveLogWidget(title) {
  const stepsHost = el('div', { className: 'live-log-steps' });
  const headerBadge = el('span', { className: 'live-log-badge running', textContent: 'Working…' });
  const footerHost = el('div', { className: 'live-log-footer hidden' });

  const card = el('div', { className: 'card live-log-card' }, [
    el('div', { className: 'card-header', style: 'margin-bottom:10px;' }, [
      el('div', { className: 'row-actions' }, [
        el('span', { className: 'status-dot', 'aria-hidden': 'true' }),
        el('h4', { className: 'card-title', textContent: title })
      ]),
      headerBadge
    ]),
    stepsHost,
    footerHost
  ]);

  let activeStepEl = null;

  function addStep(message, state = 'running') {
    if (activeStepEl && activeStepEl.dataset.state === 'running') {
      markStepDone(activeStepEl);
    }
    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const iconEl = el('span', { className: 'step-icon', textContent: state === 'running' ? '●' : state === 'done' ? '✓' : '✕' });
    const row = el('div', { className: `live-log-step is-${state}`, 'data-state': state }, [
      iconEl,
      el('span', { className: 'step-msg', textContent: message }),
      el('span', { className: 'step-time mono', textContent: timeStr })
    ]);
    stepsHost.appendChild(row);
    activeStepEl = row;
    return row;
  }

  function markStepDone(stepEl, updatedText) {
    const target = stepEl || activeStepEl;
    if (!target) return;
    target.className = 'live-log-step is-done';
    target.dataset.state = 'done';
    const icon = target.querySelector('.step-icon');
    if (icon) icon.textContent = '✓';
    if (updatedText) {
      const msg = target.querySelector('.step-msg');
      if (msg) msg.textContent = updatedText;
    }
  }

  function finishSuccess(summaryText, actionNode = null) {
    if (activeStepEl && activeStepEl.dataset.state === 'running') {
      markStepDone(activeStepEl);
    }
    headerBadge.className = 'live-log-badge success';
    headerBadge.textContent = 'Completed';
    const dot = card.querySelector('.status-dot');
    if (dot) dot.classList.add('done');

    clearNode(footerHost);
    footerHost.className = 'live-log-footer is-success';
    footerHost.appendChild(el('span', { textContent: summaryText }));
    if (actionNode) footerHost.appendChild(actionNode);

    addActivityLog(title, summaryText, 'success');
  }

  function finishError(errorMessage) {
    if (activeStepEl && activeStepEl.dataset.state === 'running') {
      activeStepEl.className = 'live-log-step is-error';
      activeStepEl.dataset.state = 'error';
      const icon = activeStepEl.querySelector('.step-icon');
      if (icon) icon.textContent = '✕';
    }
    headerBadge.className = 'live-log-badge error';
    headerBadge.textContent = 'Failed';

    clearNode(footerHost);
    footerHost.className = 'live-log-footer is-error';
    footerHost.appendChild(el('span', { textContent: errorMessage }));

    addActivityLog(title, errorMessage, 'error');
  }

  return { element: card, addStep, markStepDone, finishSuccess, finishError };
}

export function openActivityLogsModal() {
  const wrap = el('div', { className: 'form-stack' });
  const current = getActivityLogs();

  const topActions = el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
    el('span', { className: 'muted-text', textContent: `${current.length} recent activity event${current.length === 1 ? '' : 's'}` }),
    current.length > 0
      ? el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          textContent: 'Clear Logs',
          onclick: () => {
            clearActivityLogs();
            openActivityLogsModal();
          }
        })
      : null
  ]);
  wrap.appendChild(topActions);

  if (current.length === 0) {
    wrap.appendChild(el('p', { className: 'muted-text', textContent: 'No activity recorded yet in this session.' }));
  } else {
    const list = el('div', { className: 'live-log-steps' });
    current.forEach((item) => {
      const stateCls = item.status === 'error' ? 'is-error' : 'is-done';
      const icon = item.status === 'error' ? '✕' : '✓';
      list.appendChild(
        el('div', { className: `live-log-step ${stateCls}` }, [
          el('span', { className: 'step-icon', textContent: icon }),
          el('div', { style: 'flex:1; min-width:0;' }, [
            el('div', { style: 'font-weight:600; font-size:13px;', textContent: item.actionTitle }),
            el('div', { className: 'muted-text', textContent: item.detail })
          ]),
          el('span', { className: 'step-time mono', textContent: item.time })
        ])
      );
    });
    wrap.appendChild(list);
  }

  openModal('Activity & Process Logs', wrap);
}
