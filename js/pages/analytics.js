/**
 * Gretex LetterSuite - Analytics & Breakdown Page
 */
import { apiCall } from '../api.js';
import { state } from '../state.js';
import { el, clearNode, showToast } from '../utils/dom.js';

export async function renderAnalytics(container) {
  clearNode(container);
  container.appendChild(el('div', { className: 'card muted-text', textContent: 'Computing analytics…' }));

  try {
    const data = await apiCall('listRecords', {
      orgCode: state.activeOrg,
      letterType: 'ALL',
      status: 'ALL',
      search: ''
    });

    clearNode(container);
    const records = data.records || [];
    const total = records.length;

    const byOrg = {};
    const byType = {};
    const byStatus = { Generated: 0, Pending: 0, Revised: 0 };

    records.forEach((r) => {
      const org = r.Org_Code || 'Unknown';
      const lt = r._letterType || 'Other';
      const st = r.Status || 'Pending';
      byOrg[org] = (byOrg[org] || 0) + 1;
      byType[lt] = (byType[lt] || 0) + 1;
      byStatus[st] = (byStatus[st] || 0) + 1;
    });

    const wrapper = el('div', { className: 'stack-lg' }, [
      el('div', { className: 'kpi-grid' }, [
        metricCard('Total Documents', total),
        metricCard('Completion Rate', total ? `${Math.round(((byStatus.Generated + byStatus.Revised) / total) * 100)}%` : '0%'),
        metricCard('Organizations Active', Object.keys(byOrg).length),
        metricCard('Letter Categories', Object.keys(byType).length)
      ]),
      el('div', { className: 'emp-grid' }, [
        breakdownCard('Volume by Organization', byOrg, total),
        breakdownCard('Volume by Letter Type', byType, total),
        breakdownCard('Status Distribution', byStatus, total)
      ])
    ]);

    container.appendChild(wrapper);
  } catch (err) {
    clearNode(container);
    container.appendChild(el('div', { className: 'form-alert', textContent: err.message }));
    showToast(err.message, 'error');
  }
}

function metricCard(label, value) {
  return el('div', { className: 'kpi-card' }, [
    el('div', { className: 'kpi-label', textContent: label }),
    el('div', { className: 'kpi-value', textContent: String(value) })
  ]);
}

function breakdownCard(title, countsMap, total) {
  const entries = Object.entries(countsMap).sort((a, b) => b[1] - a[1]);
  const rows = el('div', { className: 'form-stack' });

  if (entries.length === 0) {
    rows.appendChild(el('p', { className: 'muted-text', textContent: 'No data available.' }));
  } else {
    entries.forEach(([label, count]) => {
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      rows.appendChild(
        el('div', { className: 'analytics-row' }, [
          el('div', { className: 'analytics-label-row' }, [
            el('span', { textContent: label.replace(/_/g, ' ') }),
            el('span', { className: 'muted-text mono', textContent: `${count} (${pct}%)` })
          ]),
          el('div', { className: 'progress-track' }, [
            el('div', { className: 'progress-fill', style: `width:${pct}%` })
          ])
        ])
      );
    });
  }

  return el('div', { className: 'card form-stack' }, [
    el('h3', { className: 'card-title', textContent: title }),
    rows
  ]);
}
