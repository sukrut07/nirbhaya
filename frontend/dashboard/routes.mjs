import { byId, node, statusTag, time } from './ui.mjs';
import { categories, locations, statusLabels } from './observations.mjs';

export function renderRoutes(state) {
  if (!state) return;
  const preference = byId('preference').value;
  const relevant = {
    all: Object.keys(categories),
    access: ['broken_footpath', 'access_barrier', 'transit'],
    lighting: ['broken_streetlight'],
  }[preference];
  const confirmed = new Set(['confirmed', 'assigned', 'action_recorded', 'resolved', 'reopened']);
  const segments = Object.entries(locations);
  let observed = 0;
  const cards = segments.map(([segment, label]) => {
    const reports = state.reports.filter(report => report.segment === segment && relevant.includes(report.category)
      && confirmed.has(report.status)).reverse();
    const latest = reports.find(report => report.status !== 'resolved') ?? reports[0];
    const card = node('article');
    card.append(node('h3', label), statusTag(latest ? statusLabels[latest.status] : 'Unknown · no current verified observation', latest?.status));
    if (latest) {
      observed++;
      const description = node('p', latest.summary, 'muted');
      description.lang = latest.locale;
      card.append(description, node('p', 'Updated ' + time(latest.timeline.at(-1).at), 'muted'));
    }
    return card;
  });
  byId('route-coverage').textContent = observed + ' of ' + segments.length + ' segments with current observations';
  byId('routes').replaceChildren(...cards);
}
