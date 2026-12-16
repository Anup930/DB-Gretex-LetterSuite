/**
 * Gretex LetterSuite - Super Admin: Organizations & Template Mappings Page
 */
import { apiCall } from '../api.js';
import { state, isSuperAdmin } from '../state.js';
import { el, clearNode, showToast } from '../utils/dom.js';
import { addActivityLog } from '../utils/activityLog.js';

export async function renderOrgsTemplates(container, onConfigUpdated) {
  clearNode(container);

  if (!isSuperAdmin()) {
    container.appendChild(el('div', { className: 'form-alert', textContent: 'Access denied: Super Admin role required.' }));
    return;
  }

  const wrapper = el('div', { className: 'stack-lg' });
  container.appendChild(wrapper);

  function renderAll() {
    clearNode(wrapper);
    wrapper.appendChild(buildOrgsSection());
    wrapper.appendChild(buildConfigsSection());
  }

  function buildOrgsSection() {
    const orgCodeInput = el('input', { id: 'org-code', placeholder: 'e.g., GRETEX_TECH', required: true });
    const orgNameInput = el('input', { id: 'org-name', placeholder: 'e.g., Gretex Tech Pvt Ltd', required: true });
    const parentFolderInput = el('input', { id: 'org-parent-folder', placeholder: 'Optional Gretex Root Drive Folder ID (auto-creates subfolders)' });
    const outputRootInput = el('input', { id: 'org-output-root', placeholder: 'Output_Root_Folder_ID (if not auto-provisioning)' });
    const submitOrgBtn = el('button', { type: 'submit', className: 'btn btn-primary', textContent: 'Save Organization' });

    const orgForm = el('form', {
      className: 'form-stack',
      onsubmit: async (e) => {
        e.preventDefault();
        submitOrgBtn.disabled = true;
        try {
          await apiCall('upsertOrg', {
            orgCode: orgCodeInput.value.trim(),
            orgName: orgNameInput.value.trim(),
            parentDriveFolderId: parentFolderInput.value.trim(),
            outputRootFolderId: outputRootInput.value.trim(),
            status: 'Active'
          });
          const refreshed = await apiCall('bootstrap', {});
          state.orgs = refreshed.orgs || [];
          state.configs = refreshed.configs || [];
          if (onConfigUpdated) onConfigUpdated();
          addActivityLog('Organization Saved', `Saved organization ${orgCodeInput.value.trim().toUpperCase()}`, 'success');
          showToast('Organization saved.', 'success');
          renderAll();
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          submitOrgBtn.disabled = false;
        }
      }
    }, [
      el('div', { className: 'form-grid' }, [
        el('div', { className: 'field' }, [el('label', { for: 'org-code', textContent: 'Org Code' }), orgCodeInput]),
        el('div', { className: 'field' }, [el('label', { for: 'org-name', textContent: 'Organization Name' }), orgNameInput]),
        el('div', { className: 'field' }, [el('label', { for: 'org-parent-folder', textContent: 'Parent Gretex Drive Folder ID (Auto-provision)' }), parentFolderInput]),
        el('div', { className: 'field' }, [el('label', { for: 'org-output-root', textContent: 'Or Output Root Folder ID' }), outputRootInput])
      ]),
      el('div', { className: 'row-actions' }, [submitOrgBtn])
    ]);

    const tbody = el('tbody');
    state.orgs.forEach((o) => {
      tbody.appendChild(
        el('tr', {}, [
          el('td', { className: 'mono', textContent: o.orgCode }),
          el('td', { textContent: o.orgName }),
          el('td', { className: 'mono', textContent: o.outputRootFolderId || '—' }),
          el('td', { textContent: o.status })
        ])
      );
    });

    return el('div', { className: 'card form-stack' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', textContent: 'Organizations (Orgs_Master)' })
      ]),
      orgForm,
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { textContent: 'Org Code' }),
              el('th', { textContent: 'Name' }),
              el('th', { textContent: 'Output Root Folder ID' }),
              el('th', { textContent: 'Status' })
            ])
          ]),
          tbody
        ])
      ])
    ]);
  }

  function buildConfigsSection() {
    const cfgOrgSelect = el('select', { id: 'cfg-org' },
      state.orgs.map((o) => el('option', { value: o.orgCode, textContent: o.orgCode }))
    );
    const cfgLetterInput = el('input', { id: 'cfg-letter-type', placeholder: 'e.g., Offer_Letters or Relieving_Letters', required: true });
    const cfgSheetInput = el('input', { id: 'cfg-sheet-tab', placeholder: 'e.g., Offer_Letters (defaults to Letter Type)' });
    const cfgDocInput = el('input', { id: 'cfg-template-id', placeholder: 'Google Doc Template ID', required: true });
    const cfgOutInput = el('input', { id: 'cfg-output-id', placeholder: 'Optional Output Folder ID override' });
    const saveCfgBtn = el('button', { type: 'submit', className: 'btn btn-primary', textContent: 'Save Template Mapping' });

    const cfgForm = el('form', {
      className: 'form-stack',
      onsubmit: async (e) => {
        e.preventDefault();
        saveCfgBtn.disabled = true;
        try {
          await apiCall('upsertConfig', {
            orgCode: cfgOrgSelect.value,
            letterType: cfgLetterInput.value.trim(),
            sheetTabName: cfgSheetInput.value.trim() || cfgLetterInput.value.trim(),
            templateDocId: cfgDocInput.value.trim(),
            outputFolderId: cfgOutInput.value.trim(),
            status: 'Active'
          });
          const refreshed = await apiCall('bootstrap', {});
          state.orgs = refreshed.orgs || [];
          state.configs = refreshed.configs || [];
          if (onConfigUpdated) onConfigUpdated();
          addActivityLog('Template Mapping Saved', `Mapped ${cfgOrgSelect.value} / ${cfgLetterInput.value.trim()}`, 'success');
          showToast('Template mapping saved.', 'success');
          renderAll();
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          saveCfgBtn.disabled = false;
        }
      }
    }, [
      el('div', { className: 'form-grid' }, [
        el('div', { className: 'field' }, [el('label', { for: 'cfg-org', textContent: 'Organization' }), cfgOrgSelect]),
        el('div', { className: 'field' }, [el('label', { for: 'cfg-letter-type', textContent: 'Letter Type' }), cfgLetterInput]),
        el('div', { className: 'field' }, [el('label', { for: 'cfg-sheet-tab', textContent: 'Sheet Tab Name' }), cfgSheetInput]),
        el('div', { className: 'field' }, [el('label', { for: 'cfg-template-id', textContent: 'Google Doc Template ID' }), cfgDocInput]),
        el('div', { className: 'field' }, [el('label', { for: 'cfg-output-id', textContent: 'Output Folder ID (Optional)' }), cfgOutInput])
      ]),
      el('div', { className: 'row-actions' }, [saveCfgBtn])
    ]);

    const tbody = el('tbody');
    state.configs.forEach((c) => {
      tbody.appendChild(
        el('tr', {}, [
          el('td', { className: 'mono', textContent: c.orgCode }),
          el('td', { textContent: c.letterType }),
          el('td', { className: 'mono', textContent: c.sheetTabName }),
          el('td', { className: 'mono', textContent: c.templateDocId || 'Missing!' }),
          el('td', { textContent: c.status })
        ])
      );
    });

    return el('div', { className: 'card form-stack' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', textContent: 'Letter Template Mappings (Config_Master)' })
      ]),
      cfgForm,
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { textContent: 'Org' }),
              el('th', { textContent: 'Letter Type' }),
              el('th', { textContent: 'Sheet Tab' }),
              el('th', { textContent: 'Template Doc ID' }),
              el('th', { textContent: 'Status' })
            ])
          ]),
          tbody
        ])
      ])
    ]);
  }

  renderAll();
}
