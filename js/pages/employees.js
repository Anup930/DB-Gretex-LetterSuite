/**
 * Gretex LetterSuite - Employees Directory (Card View -> Click to View All Letters)
 */
import { apiCall } from '../api.js';
import { state } from '../state.js';
import {
  el,
  clearNode,
  statusPill,
  openModal,
  formatDisplayDate,
  showToast,
  getRecordDisplayName,
  getRecordEmpId
} from '../utils/dom.js';
import { createLiveLogWidget } from '../utils/activityLog.js';

export async function renderEmployees(container, navigateTo) {
  clearNode(container);
  container.appendChild(el('div', { className: 'card muted-text', textContent: 'Loading employee directory…' }));

  try {
    const data = await apiCall('listRecords', {
      orgCode: state.activeOrg,
      letterType: 'ALL',
      status: 'ALL',
      search: state.searchQuery
    });

    const records = data.records || [];
    const employees = groupRecordsByEmployee(records);

    const renderDirectory = () => {
      clearNode(container);

      const headerCard = el('div', { className: 'card' }, [
        el('div', { className: 'card-header', style: 'margin-bottom:0;' }, [
          el('div', {}, [
            el('h3', { className: 'card-title', textContent: 'Employee Directory' }),
            el('span', {
              className: 'muted-text',
              textContent: `${employees.length} employee${employees.length === 1 ? '' : 's'} • ${records.length} letter${records.length === 1 ? '' : 's'} (${state.activeOrg}) • Click any card to view all letters`
            })
          ]),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            textContent: '+ Add / Generate Letter',
            onclick: () => navigateTo && navigateTo('generate')
          })
        ])
      ]);

      const wrapper = el('div', { className: 'stack-lg' }, [headerCard]);

      if (employees.length === 0) {
        wrapper.appendChild(el('div', {
          className: 'card muted-text',
          textContent: 'No employees found for the current organization or search filter.'
        }));
        container.appendChild(wrapper);
        return;
      }

      const grid = el('div', { className: 'emp-grid' });
      employees.forEach((emp) => {
        grid.appendChild(buildEmployeeSummaryCard(emp, () => renderEmployeeDetail(emp)));
      });

      wrapper.appendChild(grid);
      container.appendChild(wrapper);
    };

    const renderEmployeeDetail = (emp) => {
      clearNode(container);

      const backBtn = el('button', {
        type: 'button',
        className: 'btn btn-secondary btn-sm',
        textContent: '← Back to Employees',
        onclick: renderDirectory
      });

      const initials = getInitials(emp.name);
      const profileBanner = el('div', { className: 'card emp-detail-banner' }, [
        el('div', { className: 'row-actions', style: 'justify-content:space-between; width:100%;' }, [
          el('div', { className: 'emp-card-header' }, [
            el('div', { className: 'emp-avatar emp-avatar-lg', textContent: initials }),
            el('div', { className: 'emp-identity' }, [
              el('div', { className: 'emp-name-row' }, [
                el('h3', { className: 'emp-detail-name', textContent: emp.name }),
                el('span', { className: 'emp-org-pill', textContent: emp.orgCode })
              ]),
              el('div', {
                className: 'emp-sub',
                textContent: [
                  emp.empId ? `Employee ID: ${emp.empId}` : '',
                  emp.designation,
                  emp.department
                ].filter(Boolean).join(' • ') || 'Employee Profile'
              }),
              emp.email ? el('div', { className: 'emp-email', textContent: emp.email }) : null
            ])
          ]),
          el('div', { className: 'row-actions' }, [
            el('span', {
              className: 'emp-total-pill',
              textContent: `${emp.files.length} Total Letter${emp.files.length === 1 ? '' : 's'}`
            }),
            backBtn
          ])
        ])
      ]);

      const empLogHost = el('div');
      const tbody = el('tbody');
      emp.files.forEach((file) => {
        const pdfAction = file.PDF_URL
          ? el('a', {
              href: file.PDF_URL,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'btn btn-primary btn-sm',
              textContent: 'Open PDF'
            })
          : null;

        const genBtn = el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          textContent: file.PDF_URL ? 'Regenerate' : 'Generate PDF',
          onclick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            btn.textContent = 'Working…';
            clearNode(empLogHost);
            const label = getRecordEmpId(file) || emp.name;
            const liveLog = createLiveLogWidget(`${file.PDF_URL ? 'Regenerating' : 'Generating'} ${label}`);
            empLogHost.appendChild(liveLog.element);
            liveLog.addStep(`Working on ${(file._letterType || 'Letter').replace(/_/g, ' ')} for ${emp.name}…`, 'running');
            const timer = setTimeout(() => {
              liveLog.addStep('Checking letter & exporting PDF to Google Drive…', 'running');
            }, 1100);

            try {
              const res = await apiCall('generateLetters', {
                orgCode: file.Org_Code,
                letterType: file._letterType,
                uids: [file.UID]
              });
              clearTimeout(timer);
              const item = res.results[0];
              if (!item || !item.ok) throw new Error(item?.error || 'Generation failed');
              liveLog.finishSuccess(`Letter for ${label} created successfully!`);
              showToast(`Letter for ${label} (${item.status}) ready!`, 'success');
              await renderEmployees(container, navigateTo);
            } catch (err) {
              clearTimeout(timer);
              liveLog.finishError(err.message);
              showToast(err.message, 'error');
              btn.disabled = false;
              btn.textContent = file.PDF_URL ? 'Regenerate' : 'Generate PDF';
            }
          }
        });

        const detailsBtn = el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          textContent: 'Details',
          onclick: () => openFileDetailsModal(file)
        });

        tbody.appendChild(
          el('tr', {}, [
            el('td', { className: 'mono', textContent: getRecordEmpId(file) || '—' }),
            el('td', { textContent: (file._letterType || 'Letter').replace(/_/g, ' ') }),
            el('td', {}, [statusPill(file.Status)]),
            el('td', { className: 'mono', textContent: `v${file.Version || 0}` }),
            el('td', { textContent: formatDisplayDate(file.Generated_At) }),
            el('td', {}, [
              el('div', { className: 'row-actions' }, [
                ...(pdfAction ? [pdfAction] : []),
                genBtn,
                detailsBtn
              ])
            ])
          ])
        );
      });

      const lettersCard = el('div', { className: 'card form-stack' }, [
        el('div', { className: 'card-header', style: 'margin-bottom:0;' }, [
          el('h4', { className: 'card-title', textContent: `All Letters & Documents (${emp.files.length})` }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            textContent: '+ Issue New Letter',
            onclick: () => navigateTo && navigateTo('generate')
          })
        ]),
        el('div', { className: 'table-wrap' }, [
          el('table', { className: 'data-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                el('th', { textContent: 'Emp ID' }),
                el('th', { textContent: 'Letter Type' }),
                el('th', { textContent: 'Status' }),
                el('th', { textContent: 'Version' }),
                el('th', { textContent: 'Generated Date' }),
                el('th', { textContent: 'Actions' })
              ])
            ]),
            tbody
          ])
        ])
      ]);

      container.appendChild(el('div', { className: 'stack-lg' }, [profileBanner, empLogHost, lettersCard]));
    };

    renderDirectory();
  } catch (err) {
    clearNode(container);
    container.appendChild(el('div', { className: 'form-alert', textContent: err.message }));
    showToast(err.message, 'error');
  }
}

function getInitials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'E';
}

function groupRecordsByEmployee(records) {
  const map = new Map();

  records.forEach((rec) => {
    const org = String(rec.Org_Code || '').trim();
    const empId = getRecordEmpId(rec);
    const name = getRecordDisplayName(rec);
    const email = String(rec.Email || '').trim();

    const key = empId
      ? `${org}::${empId.toLowerCase()}`
      : email
        ? `${org}::${email.toLowerCase()}`
        : `${org}::${(name || rec.UID || '').toLowerCase()}`;

    if (!map.has(key)) {
      map.set(key, {
        key,
        orgCode: org,
        empId,
        name: name || 'Unnamed Employee',
        email,
        designation: String(rec.Designation || '').trim(),
        department: String(rec.Department || '').trim(),
        files: []
      });
    }

    const group = map.get(key);
    if (group.name === 'Unnamed Employee' && name) group.name = name;
    if (!group.designation && rec.Designation) group.designation = String(rec.Designation).trim();
    if (!group.department && rec.Department) group.department = String(rec.Department).trim();
    if (!group.email && rec.Email) group.email = String(rec.Email).trim();
    group.files.push(rec);
  });

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function buildEmployeeSummaryCard(emp, onOpen) {
  const initials = getInitials(emp.name);
  const subParts = [];
  if (emp.empId) subParts.push(`Employee ID: ${emp.empId}`);
  if (emp.designation) subParts.push(emp.designation);
  if (emp.department) subParts.push(emp.department);

  const previewTags = emp.files.slice(0, 3).map((f) =>
    el('span', {
      className: 'emp-mini-tag',
      textContent: (f._letterType || 'Letter').replace(/_/g, ' ')
    })
  );
  if (emp.files.length > 3) {
    previewTags.push(el('span', { className: 'emp-mini-tag', textContent: `+${emp.files.length - 3} more` }));
  }

  return el('article', {
    className: 'emp-card emp-card-clickable',
    role: 'button',
    tabindex: '0',
    onclick: onOpen,
    onkeydown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpen();
      }
    }
  }, [
    el('div', { className: 'emp-card-header' }, [
      el('div', { className: 'emp-avatar', textContent: initials }),
      el('div', { className: 'emp-identity' }, [
        el('div', { className: 'emp-name-row' }, [
          el('h4', { className: 'emp-name', textContent: emp.name }),
          el('span', { className: 'emp-org-pill', textContent: emp.orgCode })
        ]),
        el('div', {
          className: 'emp-sub',
          textContent: subParts.length > 0 ? subParts.join(' • ') : (emp.email || 'Employee Record')
        }),
        emp.email && subParts.length > 0
          ? el('div', { className: 'emp-email', textContent: emp.email })
          : null
      ])
    ]),
    el('div', { className: 'emp-mini-tags' }, previewTags),
    el('div', { className: 'emp-card-footer' }, [
      el('span', {
        className: 'emp-total-pill',
        textContent: `${emp.files.length} Letter${emp.files.length === 1 ? '' : 's'}`
      }),
      el('span', { className: 'emp-open-hint', textContent: 'View All Letters →' })
    ])
  ]);
}

function openFileDetailsModal(rec) {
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
  list.appendChild(el('div', { className: 'table-wrap' }, [el('table', { className: 'data-table' }, [tbody])]));
  const label = getRecordEmpId(rec) || getRecordDisplayName(rec) || 'Employee';
  openModal(`${label} — ${(rec._letterType || '').replace(/_/g, ' ')}`, list);
}
