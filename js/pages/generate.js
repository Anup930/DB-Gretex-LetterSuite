/**
 * Gretex LetterSuite - Generate Letter Page (Single Entry & Bulk CSV/XLSX Import)
 */
import { apiCall } from '../api.js';
import { CONFIG } from '../config.js';
import { state, getUniqueLetterTypes } from '../state.js';
import { el, clearNode, showToast } from '../utils/dom.js';
import { downloadCsvTemplate, parseSpreadsheetFile } from '../utils/csv.js';
import { createLiveLogWidget } from '../utils/activityLog.js';

export async function renderGenerate(container) {
  clearNode(container);

  const orgs = state.orgs;
  if (orgs.length === 0) {
    container.appendChild(el('div', { className: 'form-alert', textContent: 'No organizations available for your account.' }));
    return;
  }

  let selectedOrg = state.activeOrg !== 'ALL' ? state.activeOrg : orgs[0].orgCode;
  let letterTypes = getUniqueLetterTypes(selectedOrg);
  let selectedLetterType = letterTypes[0] || '';
  let currentMode = 'single'; // 'single' | 'bulk'
  let currentSchema = null;
  let parsedBulkRows = [];

  const wrapper = el('div', { className: 'stack-lg' });

  // Top Selection Bar
  const orgSelect = el('select', { id: 'gen-org-select' },
    orgs.map((o) => el('option', { value: o.orgCode, textContent: `${o.orgCode} — ${o.orgName}`, selected: o.orgCode === selectedOrg }))
  );

  const letterSelect = el('select', { id: 'gen-letter-select' });
  const syncLetterSelect = () => {
    clearNode(letterSelect);
    letterTypes = getUniqueLetterTypes(selectedOrg);
    if (!letterTypes.includes(selectedLetterType)) {
      selectedLetterType = letterTypes[0] || '';
    }
    letterTypes.forEach((lt) => {
      letterSelect.appendChild(el('option', { value: lt, textContent: lt, selected: lt === selectedLetterType }));
    });
  };
  syncLetterSelect();

  const singleTabBtn = el('button', { type: 'button', className: 'tab-btn active', textContent: 'Single Record' });
  const bulkTabBtn = el('button', { type: 'button', className: 'tab-btn', textContent: 'Bulk CSV / Excel Import' });

  const selectorCard = el('div', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('h3', { className: 'card-title', textContent: '1. Select Organization & Letter Type' }),
      el('div', { className: 'tabs' }, [singleTabBtn, bulkTabBtn])
    ]),
    el('div', { className: 'form-grid' }, [
      el('div', { className: 'field' }, [
        el('label', { for: 'gen-org-select', textContent: 'Organization' }),
        orgSelect
      ]),
      el('div', { className: 'field' }, [
        el('label', { for: 'gen-letter-select', textContent: 'Letter Type' }),
        letterSelect
      ])
    ])
  ]);

  const workspaceArea = el('div');
  wrapper.appendChild(selectorCard);
  wrapper.appendChild(workspaceArea);
  container.appendChild(wrapper);

  async function loadSchemaAndRender() {
    clearNode(workspaceArea);
    if (!selectedLetterType) {
      workspaceArea.appendChild(el('div', {
        className: 'form-alert',
        textContent: `No active letter templates configured for ${selectedOrg}. Ask a Super Admin to configure Config_Master.`
      }));
      return;
    }

    workspaceArea.appendChild(el('div', { className: 'card muted-text', textContent: 'Loading dynamic sheet columns…' }));
    try {
      if (!state.schemasCache[selectedLetterType]) {
        state.schemasCache[selectedLetterType] = await apiCall('getSchema', { letterType: selectedLetterType });
      }
      currentSchema = state.schemasCache[selectedLetterType];
      renderActiveMode();
    } catch (err) {
      clearNode(workspaceArea);
      workspaceArea.appendChild(el('div', { className: 'form-alert', textContent: err.message }));
    }
  }

  function renderActiveMode() {
    clearNode(workspaceArea);
    if (!currentSchema) return;

    if (currentMode === 'single') {
      renderSingleForm();
    } else {
      renderBulkImport();
    }
  }

  function renderSingleForm() {
    const dataCols = currentSchema.dataColumns || [];
    const inputs = {};

    const fieldsGrid = el('div', { className: 'form-grid' });
    dataCols.forEach((col) => {
      const lower = col.toLowerCase();
      const inputType = lower.includes('email') ? 'email' : 'text';
      const placeholder = (lower.includes('date') || lower.includes('from'))
        ? 'e.g., 10th Jul 2026'
        : `Enter ${col.replace(/_/g, ' ')}`;
      const inputEl = el('input', {
        id: `field-${col}`,
        name: col,
        type: inputType,
        placeholder
      });
      inputs[col] = inputEl;
      fieldsGrid.appendChild(
        el('div', { className: 'field' }, [
          el('label', { for: `field-${col}`, textContent: col.replace(/_/g, ' ') }),
          inputEl
        ])
      );
    });

    const resultBox = el('div', { className: 'hidden' });
    const saveOnlyBtn = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'Save as Pending' });
    const saveAndGenBtn = el('button', { type: 'submit', className: 'btn btn-primary', textContent: 'Save & Generate PDF' });

    const submitRecord = async (generateNow) => {
      const row = {};
      dataCols.forEach((col) => {
        row[col] = inputs[col].value.trim();
      });

      saveOnlyBtn.disabled = true;
      saveAndGenBtn.disabled = true;
      clearNode(resultBox);
      resultBox.className = '';

      const liveLog = createLiveLogWidget(
        generateNow ? `Generating ${selectedLetterType.replace(/_/g, ' ')}` : `Saving ${selectedLetterType.replace(/_/g, ' ')} Record`
      );
      resultBox.appendChild(liveLog.element);

      try {
        liveLog.addStep(`Saving recipient record to ${selectedOrg} sheet…`, 'running');
        const createdRes = await apiCall('createRecords', {
          orgCode: selectedOrg,
          letterType: selectedLetterType,
          rows: [row]
        });

        const uid = createdRes.created[0].uid;
        const empLabel = row.Emp_ID || row.Employee_ID || row.Full_Name || row.Employee_Name || row.Name || 'record';
        liveLog.markStepDone(null, `Record for ${empLabel} saved to ${createdRes.sheetTabName}.`);

        if (!generateNow) {
          liveLog.finishSuccess(`Record for ${empLabel} saved successfully (Status: Pending).`);
          showToast(`Saved record for ${empLabel} as Pending.`, 'success');
          form.reset();
          return;
        }

        liveLog.addStep('Working on letter template & replacing placeholders…', 'running');
        const checkTimer = setTimeout(() => {
          liveLog.addStep('Checking letter & exporting PDF to Google Drive…', 'running');
        }, 1200);

        const genRes = await apiCall('generateLetters', {
          orgCode: selectedOrg,
          letterType: selectedLetterType,
          uids: [uid]
        });
        clearTimeout(checkTimer);

        const item = genRes.results[0];
        if (!item || !item.ok) {
          throw new Error(item?.error || 'PDF generation failed.');
        }

        liveLog.markStepDone(null, `PDF exported & saved to Google Drive (v${item.version}).`);
        liveLog.finishSuccess(
          `Letter for ${empLabel} created successfully!`,
          el('a', {
            href: item.pdfUrl,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn-primary btn-sm',
            textContent: 'Open / Download PDF'
          })
        );
        showToast(`Letter for ${empLabel} created successfully!`, 'success');
        form.reset();
      } catch (err) {
        liveLog.finishError(err.message);
        showToast(err.message, 'error');
      } finally {
        saveOnlyBtn.disabled = false;
        saveAndGenBtn.disabled = false;
      }
    };

    saveOnlyBtn.addEventListener('click', () => submitRecord(false));

    const form = el('form', {
      className: 'card form-stack',
      onsubmit: (e) => {
        e.preventDefault();
        submitRecord(true);
      }
    }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', textContent: `2. Recipient Details (${selectedOrg} • ${selectedLetterType})` }),
        el('span', { className: 'muted-text', textContent: `${dataCols.length} dynamic fields` })
      ]),
      fieldsGrid,
      el('div', { className: 'row-actions' }, [saveAndGenBtn, saveOnlyBtn])
    ]);

    workspaceArea.appendChild(form);
    workspaceArea.appendChild(resultBox);
  }

  function renderBulkImport() {
    const dataCols = currentSchema.dataColumns || [];
    parsedBulkRows = [];

    const previewWrap = el('div');
    const progressWrap = el('div', { className: 'card hidden' });
    const progressBar = el('div', { className: 'progress-fill' });
    const progressLabel = el('div', { className: 'muted-text', textContent: 'Preparing…' });
    progressWrap.appendChild(el('div', { className: 'form-stack' }, [
      progressLabel,
      el('div', { className: 'progress-track' }, [progressBar])
    ]));

    const fileInput = el('input', {
      id: 'bulk-file-input',
      type: 'file',
      accept: '.csv,.xlsx,.xls'
    });

    const downloadBtn = el('button', {
      type: 'button',
      className: 'btn btn-secondary',
      textContent: 'Download Sample CSV Template',
      onclick: () => {
        downloadCsvTemplate(`${selectedOrg}_${selectedLetterType}_Template.csv`, dataCols);
        showToast('Sample CSV template downloaded.', 'success');
      }
    });

    const saveBulkBtn = el('button', {
      type: 'button',
      className: 'btn btn-secondary',
      textContent: 'Save Rows Only (Pending)',
      disabled: true
    });

    const saveAndGenBulkBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      textContent: 'Save & Generate PDFs in Batches',
      disabled: true
    });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (!file) return;
      clearNode(previewWrap);

      try {
        const parsed = await parseSpreadsheetFile(file);
        if (parsed.rows.length === 0) {
          throw new Error('The uploaded file has no data rows.');
        }

        // Normalize rows to expected schema columns
        parsedBulkRows = parsed.rows.map((r) => {
          const obj = {};
          dataCols.forEach((col) => {
            obj[col] = r[col] !== undefined ? r[col] : '';
          });
          return obj;
        });

        saveBulkBtn.disabled = false;
        saveAndGenBulkBtn.disabled = false;

        // Render preview table (first 10 rows)
        const previewCols = dataCols.slice(0, 6);
        const tbody = el('tbody');
        parsedBulkRows.slice(0, 10).forEach((r, idx) => {
          tbody.appendChild(
            el('tr', {}, [
              el('td', { textContent: String(idx + 1) }),
              ...previewCols.map((c) => el('td', { textContent: r[c] || '—' }))
            ])
          );
        });

        previewWrap.appendChild(
          el('div', { className: 'card form-stack' }, [
            el('div', { className: 'card-header' }, [
              el('h4', { className: 'card-title', textContent: `Preview (${parsedBulkRows.length} rows ready)` }),
              el('span', { className: 'muted-text', textContent: 'Showing up to first 10 rows' })
            ]),
            el('div', { className: 'table-wrap' }, [
              el('table', { className: 'data-table' }, [
                el('thead', {}, [
                  el('tr', {}, [
                    el('th', { textContent: '#' }),
                    ...previewCols.map((c) => el('th', { textContent: c }))
                  ])
                ]),
                tbody
              ])
            ])
          ])
        );
      } catch (err) {
        parsedBulkRows = [];
        saveBulkBtn.disabled = true;
        saveAndGenBulkBtn.disabled = true;
        previewWrap.appendChild(el('div', { className: 'form-alert', textContent: err.message }));
      }
    });

    const bulkLogHost = el('div');

    async function runBulk(generatePdfs) {
      if (parsedBulkRows.length === 0) return;
      saveBulkBtn.disabled = true;
      saveAndGenBulkBtn.disabled = true;
      progressWrap.classList.remove('hidden');
      clearNode(bulkLogHost);

      const liveLog = createLiveLogWidget(`Bulk ${generatePdfs ? 'Save & Generate' : 'Import'} (${parsedBulkRows.length} rows)`);
      bulkLogHost.appendChild(liveLog.element);

      const allUids = [];
      const saveBatchSize = CONFIG.BULK_SAVE_BATCH_SIZE;
      const genBatchSize = CONFIG.BULK_GENERATE_BATCH_SIZE;

      try {
        // Phase 1: Save rows in batches
        for (let i = 0; i < parsedBulkRows.length; i += saveBatchSize) {
          const chunk = parsedBulkRows.slice(i, i + saveBatchSize);
          const rangeLabel = `${i + 1}–${Math.min(i + chunk.length, parsedBulkRows.length)}`;
          progressLabel.textContent = `Saving records ${rangeLabel} of ${parsedBulkRows.length}…`;
          liveLog.addStep(`Saving batch ${rangeLabel} to ${selectedOrg}…`, 'running');
          const res = await apiCall('createRecords', {
            orgCode: selectedOrg,
            letterType: selectedLetterType,
            rows: chunk
          });
          res.created.forEach((c) => allUids.push(c.uid));
          liveLog.markStepDone(null, `Saved batch ${rangeLabel} (${res.created.length} records).`);
          const pct = generatePdfs
            ? Math.round((allUids.length / parsedBulkRows.length) * 35)
            : Math.round((allUids.length / parsedBulkRows.length) * 100);
          progressBar.style.width = `${pct}%`;
        }

        if (!generatePdfs) {
          liveLog.finishSuccess(`All ${allUids.length} records saved as Pending!`);
          showToast(`Saved ${allUids.length} records as Pending.`, 'success');
          progressLabel.textContent = `Completed: ${allUids.length} records saved.`;
          return;
        }

        // Phase 2: Generate PDFs in safe batches
        let successCount = 0;
        let failCount = 0;
        for (let i = 0; i < allUids.length; i += genBatchSize) {
          const uidBatch = allUids.slice(i, i + genBatchSize);
          const rangeLabel = `${i + 1}–${Math.min(i + uidBatch.length, allUids.length)}`;
          progressLabel.textContent = `Generating PDFs ${rangeLabel} of ${allUids.length}…`;
          liveLog.addStep(`Working on & checking letters ${rangeLabel}…`, 'running');
          const genRes = await apiCall('generateLetters', {
            orgCode: selectedOrg,
            letterType: selectedLetterType,
            uids: uidBatch
          });
          genRes.results.forEach((r) => {
            if (r.ok) successCount++;
            else failCount++;
          });
          liveLog.markStepDone(null, `Batch ${rangeLabel} exported (${uidBatch.length} processed).`);
          const pct = 35 + Math.round(((i + uidBatch.length) / allUids.length) * 65);
          progressBar.style.width = `${pct}%`;
        }

        progressLabel.textContent = `Completed: ${successCount} PDFs generated, ${failCount} failed.`;
        liveLog.finishSuccess(`Bulk job completed: ${successCount} letters created successfully${failCount ? `, ${failCount} failed` : ''}!`);
        showToast(`Bulk job finished: ${successCount} generated, ${failCount} failed.`, failCount > 0 ? 'error' : 'success');
      } catch (err) {
        progressLabel.textContent = `Stopped with error: ${err.message}`;
        liveLog.finishError(err.message);
        showToast(err.message, 'error');
      } finally {
        saveBulkBtn.disabled = false;
        saveAndGenBulkBtn.disabled = false;
      }
    }

    saveBulkBtn.addEventListener('click', () => runBulk(false));
    saveAndGenBulkBtn.addEventListener('click', () => runBulk(true));

    const bulkCard = el('div', { className: 'card form-stack' }, [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title', textContent: `2. Bulk Import (${selectedOrg} • ${selectedLetterType})` }),
        downloadBtn
      ]),
      el('div', { className: 'field' }, [
        el('label', { for: 'bulk-file-input', textContent: 'Upload CSV or Excel (.csv, .xlsx, .xls)' }),
        fileInput
      ]),
      el('div', { className: 'row-actions' }, [saveAndGenBulkBtn, saveBulkBtn])
    ]);

    workspaceArea.appendChild(bulkCard);
    workspaceArea.appendChild(progressWrap);
    workspaceArea.appendChild(bulkLogHost);
    workspaceArea.appendChild(previewWrap);
  }

  orgSelect.addEventListener('change', () => {
    selectedOrg = orgSelect.value;
    syncLetterSelect();
    loadSchemaAndRender();
  });

  letterSelect.addEventListener('change', () => {
    selectedLetterType = letterSelect.value;
    loadSchemaAndRender();
  });

  singleTabBtn.addEventListener('click', () => {
    currentMode = 'single';
    singleTabBtn.classList.add('active');
    bulkTabBtn.classList.remove('active');
    renderActiveMode();
  });

  bulkTabBtn.addEventListener('click', () => {
    currentMode = 'bulk';
    bulkTabBtn.classList.add('active');
    singleTabBtn.classList.remove('active');
    renderActiveMode();
  });

  await loadSchemaAndRender();
}
