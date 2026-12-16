/**
 * Gretex LetterSuite - Records & History Page
 */
import { apiCall } from '../api.js';
import { state, getUniqueLetterTypes } from '../state.js';
import { el, clearNode, statusPill, openModal, formatDisplayDate, showToast, getRecordDisplayName, getRecordEmpId } from '../utils/dom.js';
import { createLiveLogWidget } from '../utils/activityLog.js';

export async function renderRecords(container) {
  clearNode(container);

  let selectedLetterType = 'ALL';
  let selectedStatus = 'ALL';

  const letterTypes = getUniqueLetterTypes(state.activeOrg);
  const letterFilter = el('select', { id: 'rec-letter-filter', className: 'select-compact' }, [
    el('option', { value: 'ALL', textContent: 'All Letter Types' }),
    ...letterTypes.map((lt) => el('option', { value: lt, textContent: lt }))
  ]);

  const statusFilter = el('select', { id: 'rec-status-filter', className: 'select-compact' }, [
    el('option', { value: 'ALL', textContent: 'All Statuses' }),
    el('option', { value: 'Generated', textContent: 'Generated' }),
    el('option', { value: 'Pending', textContent: 'Pending' }),
    el('option', { value: 'Revised', textContent: 'Revised' })
  ]);

  const refreshBtn = el('button', { type: 'button', className: 'btn btn-secondary btn-sm', textContent: 'Refresh' });

  const filterBar = el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('h3', { className: 'card-title', textContent: 'Filter Records' }),
      el('div', { className: 'row-actions' }, [letterFilter, statusFilter, refreshBtn])
    ])
  ]);

  const liveLogHost = el('div');
  const tableHost = el('div');
  const wrapper = el('div', { className: 'stack-lg' }, [filterBar, liveLogHost, tableHost]);
  container.appendChild(wrapper);

  async function loadTable() {
    clearNode(tableHost);
    tableHost.appendChild(el('div', { className: 'card muted-text', textContent: 'Loading records…' }));

    try {
      const data = await apiCall('listRecords', {
        orgCode: state.activeOrg,
        letterType: selectedLetterType,
        status: selectedStatus,
        search: state.searchQuery
      });

      clearNode(tableHost);
      const records = data.records || [];

      if (records.length === 0) {
        tableHost.appendChild(el('div', { className: 'card muted-text', textContent: 'No matching records found.' }));
        return;
      }

      const tbody = el('tbody');
      records.forEach((rec) => {
        const displayName = getRecordDisplayName(rec) || '—';
        const empId = getRecordEmpId(rec) || '—';
        const genBtn = el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          textContent: rec.PDF_URL ? 'Regenerate' : 'Generate PDF',
          onclick: async () => {
            genBtn.disabled = true;
            genBtn.textContent = 'Working…';
            clearNode(liveLogHost);
            const label = empId !== '—' ? empId : displayName;
            const liveLog = createLiveLogWidget(`${rec.PDF_URL ? 'Regenerating' : 'Generating'} ${label}`);
            liveLogHost.appendChild(liveLog.element);
            liveLog.addStep(`Working on ${rec._letterType.replace(/_/g, ' ')} for ${displayName}…`, 'running');
            const timer = setTimeout(() => {
              liveLog.addStep('Checking letter & exporting PDF to Google Drive…', 'running');
            }, 1100);

            try {
              const res = await apiCall('generateLetters', {
                orgCode: rec.Org_Code,
                letterType: rec._letterType,
                uids: [rec.UID]
              });
              clearTimeout(timer);
              const item = res.results[0];
              if (!item || !item.ok) throw new Error(item?.error || 'Generation failed.');
              liveLog.markStepDone(null, `PDF exported to Google Drive (v${item.version}).`);
              liveLog.finishSuccess(
                `Letter for ${label} created successfully!`,
                el('a', {
                  href: item.pdfUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: 'btn btn-primary btn-sm',
                  textContent: 'Open PDF'
                })
              );
              showToast(`Letter for ${label} (${item.status}) ready!`, 'success');
              await loadTable();
            } catch (err) {
              clearTimeout(timer);
              liveLog.finishError(err.message);
              showToast(err.message, 'error');
              genBtn.disabled = false;
              genBtn.textContent = rec.PDF_URL ? 'Regenerate' : 'Generate PDF';
            }
          }
        });

        const viewBtn = el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          textContent: 'Details',
          onclick: () => openRecordDetailsModal(rec)
        });

        const pdfLink = rec.PDF_URL
          ? el('a', {
              href: rec.PDF_URL,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'btn btn-secondary btn-sm',
              textContent: 'PDF'
            })
          : null;

        tbody.appendChild(
          el('tr', {}, [
            el('td', { className: 'mono', textContent: empId }),
            el('td', { textContent: rec.Org_Code || '' }),
            el('td', { textContent: rec._letterType || '' }),
            el('td', { textContent: displayName }),
            el('td', {}, [statusPill(rec.Status)]),
            el('td', { textContent: `v${rec.Version || 0}` }),
            el('td', { textContent: formatDisplayDate(rec.Generated_At) }),
            el('td', {}, [
              el('div', { className: 'row-actions' }, [
                ...(pdfLink ? [pdfLink] : []),
                genBtn,
                viewBtn
              ])
            ])
          ])
        );
      });

      tableHost.appendChild(
        el('div', { className: 'table-wrap' }, [
          el('table', { className: 'data-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                el('th', { textContent: 'Emp ID' }),
                el('th', { textContent: 'Org' }),
                el('th', { textContent: 'Letter Type' }),
                el('th', { textContent: 'Recipient' }),
                el('th', { textContent: 'Status' }),
                el('th', { textContent: 'Ver' }),
                el('th', { textContent: 'Generated' }),
                el('th', { textContent: 'Actions' })
              ])
            ]),
            tbody
          ])
        ])
      );
    } catch (err) {
      clearNode(tableHost);
      tableHost.appendChild(el('div', { className: 'form-alert', textContent: err.message }));
    }
  }

  letterFilter.addEventListener('change', () => {
    selectedLetterType = letterFilter.value;
    loadTable();
  });

  statusFilter.addEventListener('change', () => {
    selectedStatus = statusFilter.value;
    loadTable();
  });

  refreshBtn.addEventListener('click', loadTable);

  await loadTable();
}

function openRecordDetailsModal(rec) {
  const list = el('div', { className: 'form-stack' });

  if (rec.PDF_URL) {
    list.appendChild(
      el('div', { className: 'row-actions' }, [
        el('a', {
          href: rec.PDF_URL,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-primary',
          textContent: 'Open PDF in Google Drive'
        })
      ])
    );
  }

  const tbody = el('tbody');
  Object.entries(rec).forEach(([k, v]) => {
    if (k.startsWith('_') || k === 'UID') return;
    tbody.appendChild(
      el('tr', {}, [
        el('th', { textContent: k }),
        el('td', { textContent: v === '' ? '—' : String(v) })
      ])
    );
  });

  list.appendChild(
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'data-table' }, [tbody])
    ])
  );

  const label = getRecordEmpId(rec) || getRecordDisplayName(rec) || rec._letterType;
  openModal(`${label} (${rec._letterType})`, list);
}
