/**
 * Gretex LetterSuite - Templates Gallery Page
 */
import { state } from '../state.js';
import { el, clearNode } from '../utils/dom.js';

export async function renderTemplates(container, navigateTo) {
  clearNode(container);

  const configs = state.configs.filter((c) => {
    if (state.activeOrg !== 'ALL' && c.orgCode !== state.activeOrg) return false;
    return String(c.status || 'Active').toLowerCase() === 'active';
  });

  const wrapper = el('div', { className: 'stack-lg' }, [
    el('div', { className: 'card' }, [
      el('div', { className: 'card-header', style: 'margin-bottom:0;' }, [
        el('div', {}, [
          el('h3', { className: 'card-title', textContent: 'Master Letter Templates' }),
          el('span', {
            className: 'muted-text',
            textContent: `${configs.length} active template${configs.length === 1 ? '' : 's'} configured (${state.activeOrg})`
          })
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          textContent: 'Generate Letter',
          onclick: () => navigateTo && navigateTo('generate')
        })
      ])
    ])
  ]);

  if (configs.length === 0) {
    wrapper.appendChild(el('div', {
      className: 'card muted-text',
      textContent: 'No active templates found for the selected organization.'
    }));
    container.appendChild(wrapper);
    return;
  }

  const grid = el('div', { className: 'emp-grid' });
  configs.forEach((cfg) => {
    const docUrl = cfg.templateDocId
      ? `https://docs.google.com/document/d/${encodeURIComponent(cfg.templateDocId)}/edit`
      : '';

    grid.appendChild(
      el('div', { className: 'card form-stack' }, [
        el('div', { className: 'card-header', style: 'margin-bottom:0;' }, [
          el('div', {}, [
            el('div', { className: 'emp-org-pill', textContent: cfg.orgCode }),
            el('h4', {
              className: 'card-title',
              style: 'margin-top:8px;',
              textContent: cfg.letterType.replace(/_/g, ' ')
            })
          ]),
          el('span', { className: 'status-pill status-generated', textContent: cfg.status })
        ]),
        el('div', { className: 'muted-text mono', textContent: `Sheet: ${cfg.sheetTabName}` }),
        el('div', {
          className: 'muted-text mono',
          textContent: cfg.templateDocId ? `Doc ID: ${cfg.templateDocId.slice(0, 18)}…` : 'Doc ID: Not configured'
        }),
        el('div', { className: 'row-actions', style: 'margin-top:auto;' }, [
          docUrl
            ? el('a', {
                href: docUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
                className: 'btn btn-secondary btn-sm',
                textContent: 'Open Google Doc'
              })
            : el('span', { className: 'muted-text', textContent: 'Template ID missing' }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            textContent: 'Use Template',
            onclick: () => navigateTo && navigateTo('generate')
          })
        ])
      ])
    );
  });

  wrapper.appendChild(grid);
  container.appendChild(wrapper);
}
