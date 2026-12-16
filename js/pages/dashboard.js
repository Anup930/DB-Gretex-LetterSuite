/**
 * Gretex LetterSuite - Dashboard Page
 */
import { apiCall } from '../api.js';
import { state } from '../state.js';
import { el, clearNode, statusPill, formatDisplayDate, showToast, getRecordDisplayName, getRecordEmpId } from '../utils/dom.js';

export async function renderDashboard(container, navigateTo) {
  clearNode(container);

  const loading = el('div', { className: 'card muted-text', textContent: 'Loading dashboard metrics…' });
  container.appendChild(loading);

  try {
    const data = await apiCall('listRecords', {
      orgCode: state.activeOrg,
      letterType: 'ALL',
      status: 'ALL',
      search: state.searchQuery
    });

    clearNode(container);

    const { stats, records } = data;
    const wrapper = el('div', { className: 'stack-lg' });

    // KPI Cards
    const kpiGrid = el('div', { className: 'kpi-grid' }, [
      kpiCard('Total Records', stats.total),
      kpiCard('Generated PDFs', stats.generated),
      kpiCard('Pending Generation', stats.pending),
      kpiCard('Revised Letters', stats.revised)
    ]);
    wrapper.appendChild(kpiGrid);

    // Quick Actions Card
    const actionsCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', textContent: 'Quick Actions' }),
        el('span', { className: 'muted-text', textContent: `Scope: ${state.activeOrg}` })
      ]),
      el('div', { className: 'row-actions' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          textContent: '+ Generate New Letter',
          onclick: () => navigateTo('generate')
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-secondary',
          textContent: 'View All Records & History',
          onclick: () => navigateTo('records')
        })
      ])
    ]);
    wrapper.appendChild(actionsCard);

    // Recent Activity Table
    const recent = records.slice(0, 8);
    const tableCard = el('div', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', textContent: 'Recent Letters' }),
        el('span', { className: 'muted-text', textContent: `Showing ${recent.length} of ${records.length}` })
      ])
    ]);

    if (recent.length === 0) {
      tableCard.appendChild(el('p', { className: 'muted-text', textContent: 'No letter records found for the current filter.' }));
    } else {
      const tbody = el('tbody');
      recent.forEach((rec) => {
        const displayName = getRecordDisplayName(rec) || '—';
        const empId = getRecordEmpId(rec) || '—';
        const pdfAction = rec.PDF_URL
          ? el('a', {
              href: rec.PDF_URL,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'btn btn-secondary btn-sm',
              textContent: 'Open PDF'
            })
          : el('span', { className: 'muted-text', textContent: 'Not generated' });

        tbody.appendChild(
          el('tr', {}, [
            el('td', { className: 'mono', textContent: rec.UID || '' }),
            el('td', { textContent: rec.Org_Code || '' }),
            el('td', { textContent: rec._letterType || '' }),
            el('td', { textContent: displayName }),
            el('td', { className: 'mono', textContent: empId }),
            el('td', {}, [statusPill(rec.Status)]),
            el('td', { textContent: formatDisplayDate(rec.Generated_At) }),
            el('td', {}, [pdfAction])
          ])
        );
      });

      const table = el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { textContent: 'UID' }),
              el('th', { textContent: 'Org' }),
              el('th', { textContent: 'Letter Type' }),
              el('th', { textContent: 'Recipient' }),
              el('th', { textContent: 'Emp ID' }),
              el('th', { textContent: 'Status' }),
              el('th', { textContent: 'Generated' }),
              el('th', { textContent: 'Document' })
            ])
          ]),
          tbody
        ])
      ]);
      tableCard.appendChild(table);
    }

    wrapper.appendChild(tableCard);
    container.appendChild(wrapper);
  } catch (err) {
    clearNode(container);
    container.appendChild(el('div', { className: 'form-alert', textContent: err.message }));
    showToast(err.message, 'error');
  }
}

function kpiCard(label, value) {
  return el('div', { className: 'kpi-card' }, [
    el('div', { className: 'kpi-label', textContent: label }),
    el('div', { className: 'kpi-value', textContent: String(value ?? 0) })
  ]);
}
