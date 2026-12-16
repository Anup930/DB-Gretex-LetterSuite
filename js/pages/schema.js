/**
 * Gretex LetterSuite - Super Admin: Schema & Dynamic Columns Page
 */
import { apiCall } from '../api.js';
import { state, getUniqueLetterTypes, isSuperAdmin } from '../state.js';
import { el, clearNode, showToast } from '../utils/dom.js';
import { addActivityLog } from '../utils/activityLog.js';

export async function renderSchema(container) {
  clearNode(container);

  if (!isSuperAdmin()) {
    container.appendChild(el('div', { className: 'form-alert', textContent: 'Access denied: Super Admin role required.' }));
    return;
  }

  const letterTypes = getUniqueLetterTypes('ALL');
  if (letterTypes.length === 0) {
    container.appendChild(el('div', { className: 'card muted-text', textContent: 'No letter types configured in Config_Master yet.' }));
    return;
  }

  let selectedLetterType = letterTypes[0];

  const letterSelect = el('select', { id: 'schema-letter-select' },
    letterTypes.map((lt) => el('option', { value: lt, textContent: lt }))
  );

  const schemaHost = el('div');
  const wrapper = el('div', { className: 'stack-lg' }, [
    el('div', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', textContent: 'Manage Letter Sheet Schema' }),
        el('span', { className: 'muted-text', textContent: 'Add columns without touching backend code' })
      ]),
      el('div', { className: 'field', style: 'max-width: 340px;' }, [
        el('label', { for: 'schema-letter-select', textContent: 'Select Letter Type' }),
        letterSelect
      ])
    ]),
    schemaHost
  ]);

  container.appendChild(wrapper);

  async function loadSchemaView() {
    clearNode(schemaHost);
    schemaHost.appendChild(el('div', { className: 'card muted-text', textContent: 'Loading columns…' }));

    try {
      const schema = await apiCall('getSchema', { letterType: selectedLetterType });
      state.schemasCache[selectedLetterType] = schema;
      renderSchemaDetails(schema);
    } catch (err) {
      clearNode(schemaHost);
      schemaHost.appendChild(el('div', { className: 'form-alert', textContent: err.message }));
    }
  }

  function renderSchemaDetails(schema) {
    clearNode(schemaHost);

    const colNameInput = el('input', {
      id: 'new-col-name',
      type: 'text',
      placeholder: 'e.g., Joining_Bonus or Notice_Period',
      required: true
    });

    const addBtn = el('button', { type: 'submit', className: 'btn btn-primary', textContent: 'Add Column to Sheet' });

    const addForm = el('form', {
      className: 'card form-stack',
      onsubmit: async (e) => {
        e.preventDefault();
        const colName = colNameInput.value.trim();
        if (!colName) return;

        addBtn.disabled = true;
        try {
          const updated = await apiCall('addColumn', {
            letterType: selectedLetterType,
            columnName: colName
          });
          state.schemasCache[selectedLetterType] = updated;
          addActivityLog('Schema Column Added', `Added ${updated.placeholderTag} to ${updated.sheetTabName}`, 'success');
          showToast(`Added "${updated.addedColumn}". Use ${updated.placeholderTag} in Google Docs.`, 'success');
          renderSchemaDetails(updated);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          addBtn.disabled = false;
        }
      }
    }, [
      el('div', { className: 'card-header' }, [
        el('h4', { className: 'card-title', textContent: `Add New Column to "${schema.sheetTabName}"` })
      ]),
      el('div', { className: 'row-actions' }, [
        el('div', { className: 'field', style: 'flex:1; min-width:240px;' }, [
          el('label', { for: 'new-col-name', textContent: 'Column Header Name (letters, numbers, underscores)' }),
          colNameInput
        ]),
        addBtn
      ])
    ]);

    const identityChips = (schema.identityColumns || []).map((c) =>
      el('span', { className: 'col-chip system' }, [
        el('span', { textContent: c }),
        el('span', { className: 'tag-copy', textContent: `{${c}}` })
      ])
    );

    const dataChips = (schema.dataColumns || []).map((c) =>
      el('span', { className: 'col-chip' }, [
        el('span', { textContent: c }),
        el('span', { className: 'tag-copy', textContent: `{${c}}` })
      ])
    );

    const systemChips = (schema.systemColumns || []).map((c) =>
      el('span', { className: 'col-chip system', textContent: c })
    );

    const columnsCard = el('div', { className: 'card form-stack' }, [
      el('div', { className: 'card-header' }, [
        el('h4', { className: 'card-title', textContent: `Current Columns (${schema.headers.length})` }),
        el('span', { className: 'muted-text', textContent: `Sheet Tab: ${schema.sheetTabName}` })
      ]),
      el('div', { className: 'field' }, [
        el('label', { textContent: 'Identity Columns (Auto-managed)' }),
        el('div', { className: 'chip-list' }, identityChips)
      ]),
      el('div', { className: 'field' }, [
        el('label', { textContent: 'Dynamic Data Columns & Google Doc Placeholders' }),
        el('div', { className: 'chip-list' }, dataChips)
      ]),
      el('div', { className: 'field' }, [
        el('label', { textContent: 'System Tracking Columns (Right-side metadata)' }),
        el('div', { className: 'chip-list' }, systemChips)
      ])
    ]);

    schemaHost.appendChild(addForm);
    schemaHost.appendChild(columnsCard);
  }

  letterSelect.addEventListener('change', () => {
    selectedLetterType = letterSelect.value;
    loadSchemaView();
  });

  await loadSchemaView();
}
