import { call } from './api.mjs';
import { byId, confirmAction, feedback, node } from './ui.mjs';
import { renderReports } from './reports.mjs';
import { renderRoutes } from './routes.mjs';
import { renderJourney } from './journey.mjs';

const actorHelp = {
  resident: 'Create a report, track its progress or delete it.',
  neighbour: 'Confirm an observation after a reviewer approves it.',
  officer: 'Assign cases in the West ward and record the corrective action.',
  reviewer: 'Approve reports and independently verify or reopen closed cases.',
  outsider: 'East ward officers can view reviewed observations. West ward case actions are restricted.',
  friend: 'See current simulated friend alerts. Revoking access removes this view.',
  parent: 'See simulated Red SOS alerts only when the commuter opted in.',
};
const samples = {
  en: { description: 'A cracked footpath slab is uneven near the metro station entrance.', label: 'Describe the barrier' },
  mr: { description: 'मेट्रो स्थानकाच्या प्रवेशद्वाराजवळ पदपथाची फरशी फुटली आहे आणि पृष्ठभाग असमान आहे.', label: 'अडथळ्याचे वर्णन करा' },
  hi: { description: 'मेट्रो स्टेशन के प्रवेश द्वार के पास फुटपाथ की पटिया टूटी है और सतह ऊबड़-खाबड़ है।', label: 'बाधा का वर्णन करें' },
};

let state;
let useSample = false;
let inFlight = false;
let reportRequestId;

async function mutate(path, body, message, method = 'POST', target = 'feedback') {
  if (inFlight) return false;
  inFlight = true;
  byId('role').disabled = true;
  try {
    state = await call(path, method, body);
    render();
    if (message) feedback(message, '', target);
    return true;
  } catch (error) {
    feedback(navigator.onLine ? error.message : 'Offline. Reconnect and submit again.', 'error', target);
    if (state) byId('role').value = state.actor;
    return false;
  } finally {
    inFlight = false;
    byId('role').disabled = false;
  }
}

function refreshReports() {
  renderReports(state, mutate, openReport);
}

function render() {
  if (byId('role').options.length === 1) {
    byId('role').replaceChildren(...Object.entries(state.actors).map(([value, label]) => {
      const option = node('option', label);
      option.value = value;
      return option;
    }));
  }
  byId('role').disabled = false;
  byId('reset').disabled = false;
  byId('role').value = state.actor;
  byId('new-report').hidden = state.actor !== 'resident';
  byId('new-report').disabled = false;
  byId('note-link').hidden = state.actor !== 'resident';
  byId('expire-reports').hidden = state.actor !== 'resident' || state.reports.length === 0;
  byId('actor-hint').textContent = actorHelp[state.actor];
  byId('draft-help').textContent = state.aiAvailable
    ? 'Gemini can use an image and description to suggest an editable draft.'
    : 'Gemini is unavailable in this workspace. You can review and submit a manual report.';
  byId('draft').disabled = !state.aiAvailable;
  refreshReports();
  const analytics = state.analytics;
  byId('analytics').replaceChildren();
  if (analytics) {
    const mean = analytics.meanTimeToAssignmentMs === null ? 'no assignments yet'
      : Math.round(analytics.meanTimeToAssignmentMs / 1000) + ' s mean to assignment';
    byId('analytics').append(node('p', 'Sandbox totals · ' + analytics.observed
      + ' reviewed · ' + analytics.independentlyResolved + ' independently resolved · ' + mean, 'muted'));
  }
  byId('private-note').hidden = state.actor !== 'resident';
  const savedNote = state.privateNote?.text ?? '';
  if (state.actor !== 'resident' || byId('note-text').dataset.saved !== savedNote) {
    byId('note-text').value = savedNote;
    byId('note-text').dataset.saved = savedNote;
  }
  byId('delete-note').hidden = !state.privateNote;
  renderRoutes(state);
  renderJourney(state, mutate);
}

function encodeImage(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ mimeType: blob.type, data: reader.result.split(',')[1] });
    reader.onerror = () => reject(new Error('The selected image could not be read.'));
    reader.readAsDataURL(blob);
  });
}

byId('locale').addEventListener('change', () => {
  const locale = byId('locale').value;
  byId('description-label').textContent = samples[locale].label;
  byId('description-label').lang = locale;
  byId('description').lang = locale;
});

byId('sample').addEventListener('click', () => {
  byId('description').value = samples[byId('locale').value].description;
  byId('category').value = 'broken_footpath';
  byId('summary').value = '';
  byId('observation').value = '';
  byId('unknowns').value = '';
  byId('image').value = '';
  byId('segment').value = 'station_approach';
  byId('sample-preview').hidden = false;
  byId('image-info').textContent = 'Synthetic footpath illustration selected.';
  useSample = true;
  reportRequestId = undefined;
});

byId('image').addEventListener('change', () => {
  const file = byId('image').files[0];
  useSample = false;
  byId('sample-preview').hidden = true;
  byId('image-info').textContent = file ? file.name : '';
});

byId('draft').addEventListener('click', async () => {
  if (!byId('description').reportValidity() || inFlight) return;
  inFlight = true;
  byId('draft').disabled = true;
  feedback('Generating editable draft…', '', 'report-feedback');
  try {
    let file = byId('image').files[0];
    if (useSample) {
      const response = await fetch('/prototype-assets/footpath-sample.png');
      if (!response.ok) throw new Error('Could not load the sample image.');
      file = await response.blob();
    }
    if (file && (file.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      throw new Error('Use a JPEG, PNG or WebP image up to 2 MB.');
    }
    const result = await call('/draft', 'POST', {
      locale: byId('locale').value,
      description: byId('description').value.trim(),
      ...(file ? { image: await encodeImage(file) } : {}),
    });
    byId('category').value = result.draft.category;
    byId('summary').value = result.draft.summary;
    byId('observation').value = result.draft.observation ?? '';
    byId('unknowns').value = result.draft.unknowns.join(', ');
    feedback('Draft generated by ' + result.model + '. Review and edit before submitting.', '', 'report-feedback');
    byId('category').focus();
  } catch (error) {
    feedback(navigator.onLine ? error.message : 'Offline. Your draft remains in the form.', 'error', 'report-feedback');
  } finally {
    inFlight = false;
    byId('draft').disabled = !state.aiAvailable;
  }
});

byId('report-form').addEventListener('input', () => { reportRequestId = undefined; });
byId('report-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  reportRequestId ??= crypto.randomUUID();
  const ok = await mutate('/reports', {
    requestId: reportRequestId,
    locale: byId('locale').value,
    segment: byId('segment').value,
    category: byId('category').value,
    summary: byId('summary').value.trim() || byId('description').value.trim().slice(0, 480),
    observation: byId('observation').value.trim() || null,
    unknowns: byId('unknowns').value.split(',').map(item => item.trim()).filter(Boolean),
    retentionHours: Number(byId('retention').value),
  }, null, 'POST', 'report-feedback');
  if (ok) {
    clearReportForm();
    byId('report-panel').close();
    byId('report-search').value = '';
    byId('report-filter').value = 'all';
    refreshReports();
    feedback('Report submitted. Switch to the West ward reviewer to review it.', '', 'queue-feedback');
    byId('cases-title').focus();
  }
});

function clearReportForm() {
  byId('report-form').reset();
  byId('locale').dispatchEvent(new Event('change'));
  byId('image-info').textContent = '';
  byId('report-feedback').hidden = true;
  byId('sample-preview').hidden = true;
  useSample = false;
  reportRequestId = undefined;
}

function openReport() {
  if (!state || state.actor !== 'resident' || inFlight) return;
  byId('report-panel').showModal();
}

byId('new-report').addEventListener('click', openReport);
byId('report-search').addEventListener('input', refreshReports);
byId('report-filter').addEventListener('change', refreshReports);
for (const button of document.querySelectorAll('[data-report-filter]')) {
  button.addEventListener('click', () => {
    byId('report-filter').value = button.dataset.reportFilter;
    refreshReports();
    byId('cases-title').focus();
  });
}

const navigation = document.querySelector('.sidebar-nav');
const menuToggle = byId('menu-toggle');
menuToggle.addEventListener('click', () => {
  menuToggle.setAttribute('aria-expanded', String(menuToggle.getAttribute('aria-expanded') === 'false'));
});
function syncNavigation() {
  const current = location.hash || '#overview';
  for (const link of navigation.querySelectorAll('a')) {
    if (link.hash === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
navigation.addEventListener('click', event => {
  if (!event.target.closest('a')) return;
  if (menuToggle.getAttribute('aria-expanded') === 'true') {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.focus({ preventScroll: true });
  }
});
window.addEventListener('hashchange', syncNavigation);
syncNavigation();

byId('role').addEventListener('change', async () => {
  const actor = byId('role').value;
  if (await mutate('/actor', { actor }, 'Active account: ' + state.actors[actor] + '.')) {
    for (const target of ['queue-feedback', 'journey-feedback', 'note-feedback']) byId(target).hidden = true;
  }
});
byId('preference').addEventListener('change', () => renderRoutes(state));
byId('expire-reports').addEventListener('click', () => { void mutate('/simulate-report-expiry', {}, 'Report expiry simulated. Route coverage updated.', 'POST', 'queue-feedback'); });
byId('reset').addEventListener('click', async () => {
  if (!await confirmAction('Reset the workspace?', 'All reports, notes and the simulated journey in this workspace will be removed.', 'Reset workspace')) return;
  if (await mutate('/reset', {}, 'Workspace reset.')) {
    clearReportForm();
    byId('report-search').value = '';
    byId('report-filter').value = 'all';
    byId('note-text').value = '';
    for (const target of ['queue-feedback', 'journey-feedback', 'note-feedback']) byId(target).hidden = true;
    refreshReports();
  }
});
byId('journey-form').addEventListener('submit', (event) => {
  event.preventDefault();
  void mutate('/journey', { shareWithFriend: byId('consent-friend').checked, shareRedWithParent: byId('consent-parent').checked }, 'Simulated journey started.', 'POST', 'journey-feedback');
});
byId('private-note-form').addEventListener('submit', (event) => {
  event.preventDefault();
  void mutate('/private-note', { text: byId('note-text').value.trim() }, 'Private note saved in this sandbox.', 'POST', 'note-feedback');
});
byId('delete-note').addEventListener('click', async () => {
  if (await confirmAction('Delete the private note?', 'The saved note will be removed from this workspace.', 'Delete note')) {
    const ok = await mutate('/private-note', undefined, 'Private note deleted.', 'DELETE', 'note-feedback');
    if (ok) byId('note-text').focus({ preventScroll: true });
  }
});
window.addEventListener('offline', () => feedback('Offline. Report actions require a connection and are never queued.', 'error'));
window.addEventListener('online', () => feedback('Back online. You can retry an unfinished action.'));

call('/state').then((result) => {
  state = result;
  render();
  feedback('Sandbox workspace ready. Synthetic accounts can be switched here.');
}).catch((error) => feedback('Could not open the sandbox. Reload to try again. ' + error.message, 'error'));
