import { actionButton, byId, confirmAction, node, statusTag, time } from './ui.mjs';
import { categories, locations, statusLabels } from './observations.mjs';

const reportActions = {
  review: 'Approve observation', reject: 'Reject report', confirm: 'Confirm observation', assign: 'Assign case',
  record_action: 'Record corrective action', verify_closure: 'Verify closure', reopen: 'Reopen report',
};

function reportCard(report, mutate) {
  const card = node('article', '', 'case');
  const header = node('div', '', 'case-header');
  const title = node('h3', report.summary);
  title.lang = report.locale;
  header.append(title, statusTag(statusLabels[report.status], report.status));
  card.append(header, node('p', categories[report.category] + ' · ' + locations[report.segment], 'muted'));
  if (report.observation) {
    const observation = node('p', report.observation);
    observation.lang = report.locale;
    card.append(observation);
  }
  if (report.unknowns.length) {
    const unknowns = node('p', 'Uncertain details: ');
    const details = node('span', report.unknowns.join(' · '));
    details.lang = report.locale;
    unknowns.append(details);
    card.append(unknowns);
  }
  const timeline = node('details');
  timeline.append(node('summary', 'Case history'));
  const history = node('ol');
  for (const entry of report.caseTimeline ?? report.timeline) {
    const detail = node('li');
    detail.append(node('span', statusLabels[entry.status] + ' · ' + time(entry.at)));
    if (entry.note) detail.append(node('p', entry.note));
    history.append(detail);
  }
  timeline.append(history);
  card.append(timeline);
  for (const transition of report.actions) {
    const form = node('form');
    let note;
    if (transition.noteRequired) {
      const label = node('label', reportActions[transition.action] + ' — evidence or reason');
      note = node('input');
      note.minLength = 8;
      note.maxLength = 300;
      note.required = true;
      label.append(note);
      form.append(label);
    }
    const button = node('button', reportActions[transition.action], 'button quiet');
    button.type = 'submit';
    form.append(button);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const ok = await mutate('/reports/' + report.id + '/action', {
        action: transition.action, note: note?.value.trim(),
      }, 'Report status updated.', 'POST', 'queue-feedback');
      if (ok) byId('cases-title').focus({ preventScroll: true });
    });
    card.append(form);
  }
  if (report.canDelete) {
    card.append(actionButton('Delete report', async () => {
      if (await confirmAction('Delete this report?', 'Its report and case history will be removed from this workspace.', 'Delete report')) {
        const ok = await mutate('/reports/' + report.id, undefined, 'Report deleted.', 'DELETE', 'queue-feedback');
        if (ok) byId('cases-title').focus({ preventScroll: true });
      }
    }));
  }
  return card;
}

export function renderReports(state, mutate, openReport) {
  if (!state) return;
  const filter = byId('report-filter').value;
  const term = byId('report-search').value.trim().normalize().toLowerCase();
  const counts = { all: state.reports.length, actionable: 0, resolved: 0 };
  const filtered = state.reports.filter(report => {
    if (report.actions.length) counts.actionable++;
    if (report.status === 'resolved') counts.resolved++;
    if (filter === 'actionable' && !report.actions.length) return false;
    if (filter === 'open' && ['resolved', 'rejected', 'expired'].includes(report.status)) return false;
    if (['resolved', 'expired'].includes(filter) && report.status !== filter) return false;
    return !term || [report.summary, locations[report.segment], categories[report.category]]
      .some(value => value.normalize().toLowerCase().includes(term));
  });
  byId('total-count').textContent = counts.all;
  byId('action-count').textContent = counts.actionable;
  byId('resolved-count').textContent = counts.resolved;
  for (const button of document.querySelectorAll('[data-report-filter]')) {
    button.setAttribute('aria-pressed', String(filter === button.dataset.reportFilter));
  }
  const count = byId('report-count');
  count.hidden = !counts.all;
  count.textContent = filtered.length + ' of ' + counts.all + ' reports';
  const list = byId('reports');
  if (filtered.length) {
    list.replaceChildren(...filtered.slice().reverse().map(report => reportCard(report, mutate)));
    return;
  }

  const empty = node('div', '', 'empty-state');
  if (term || filter !== 'all') {
    empty.append(node('p', 'No reports match these filters.', 'empty'));
    empty.append(actionButton('Clear filters', () => {
      byId('report-search').value = '';
      byId('report-filter').value = 'all';
      renderReports(state, mutate, openReport);
      byId('report-search').focus();
    }));
  } else {
    empty.append(node('p', 'No reports are visible to this account.', 'empty'));
    if (state.actor === 'resident') empty.append(actionButton('Create your first report', openReport));
  }
  list.replaceChildren(empty);
}
