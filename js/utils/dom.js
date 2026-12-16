/**
 * Gretex LetterSuite - Safe DOM, Modal & Toast Utilities
 */

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === undefined || val === null) continue;
    if (key === 'className') node.className = val;
    else if (key === 'textContent') node.textContent = val;
    else if (key.startsWith('on') && typeof val === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (key === 'disabled' || key === 'checked' || key === 'required' || key === 'selected') {
      node[key] = Boolean(val);
    } else {
      node.setAttribute(key, String(val));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function clearNode(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = el('div', { className: `toast ${type}`, textContent: message });
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 4200);
}

export function statusPill(status) {
  const normalized = String(status || 'Pending').trim();
  const cls = normalized === 'Generated'
    ? 'status-generated'
    : normalized === 'Revised'
      ? 'status-revised'
      : 'status-pending';
  return el('span', { className: `status-pill ${cls}`, textContent: normalized });
}

export function openModal(title, contentNode) {
  const dialog = document.getElementById('app-modal');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  if (!dialog || !titleEl || !bodyEl) return;

  titleEl.textContent = title;
  clearNode(bodyEl);
  bodyEl.appendChild(contentNode);
  if (!dialog.open) dialog.showModal();
}

export function closeModal() {
  const dialog = document.getElementById('app-modal');
  if (dialog && dialog.open) dialog.close();
}

export function formatDisplayDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function getRecordDisplayName(rec) {
  if (!rec) return '';
  const directKeys = ['Full_Name', 'Full Name', 'Employee_Name', 'Employee Name', 'Candidate_Name', 'Name'];
  for (const k of directKeys) {
    if (rec[k] && String(rec[k]).trim()) return String(rec[k]).trim();
  }
  for (const [k, v] of Object.entries(rec)) {
    if (k.startsWith('_')) continue;
    const lower = k.toLowerCase();
    if (lower.includes('name') && !lower.includes('org') && !lower.includes('sheet') && v && String(v).trim()) {
      return String(v).trim();
    }
  }
  return '';
}

export function getRecordEmpId(rec) {
  if (!rec) return '';
  const keys = ['Emp_ID', 'Employee_ID', 'Employee ID', 'Emp ID'];
  for (const k of keys) {
    if (rec[k] && String(rec[k]).trim()) return String(rec[k]).trim();
  }
  return '';
}
