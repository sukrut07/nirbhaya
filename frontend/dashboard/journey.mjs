import { actionButton, byId, node, time } from './ui.mjs';

const journeyActions = {
  heartbeat: 'Record heartbeat', check_in: 'Check in', yellow: 'Yellow Ping', red: 'Red SOS',
  expected_shutdown: 'Expected offline window', simulate_timeout: 'Simulate missed check-in',
  simulate_expiry: 'Simulate session expiry', reconnect: 'Reconnect', revoke_location: 'Revoke location permission',
  revoke_friend: 'Revoke trusted friend', end: 'End journey', acknowledge: 'Acknowledge latest alert',
};

export function renderJourney(state, mutate) {
  const view = state.journey;
  const container = byId('journey');
  byId('journey-form').hidden = state.actor !== 'resident' || view?.status === 'active';
  container.replaceChildren();
  if (!view) {
    container.append(node('p', 'No simulated journey is visible to this account.', 'empty'));
    return;
  }
  container.append(node('p', 'Journey ' + view.status + (view.connectionLost ? ' · connection lost' : ''), 'tag'));
  if (view.lastLocationAt) container.append(node('p', 'Last-known location timestamp: ' + time(view.lastLocationAt), 'muted'));
  if (view.expectedOfflineUntil) container.append(node('p', 'Expected offline until ' + time(view.expectedOfflineUntil), 'muted'));
  if (view.checkInDueAt) container.append(node('p', 'Check-in due ' + time(view.checkInDueAt), 'muted'));
  if (view.alerts.length) {
    const list = node('ul');
    for (const alert of view.alerts) {
      const title = alert.level === 'yellow' ? 'Yellow Ping' : 'Red SOS';
      list.append(node('li', title + ' · ' + state.actors[alert.recipient] + ' · ' + (alert.acknowledged ? 'Acknowledged' : 'Simulated pending acknowledgement')));
    }
    container.append(list);
  }
  const choices = state.actor === 'resident' && view.status === 'active'
    ? Object.keys(journeyActions).filter(action => action !== 'acknowledge')
    : view.alerts.some(alert => !alert.acknowledged) && state.actor !== 'resident' ? ['acknowledge'] : [];
  if (choices.length) {
    const buttons = node('div', '', 'actions');
    for (const action of choices) {
      buttons.append(actionButton(journeyActions[action], () => {
        void mutate('/journey/action', { action, requestId: crypto.randomUUID() }, 'Simulated journey updated.', 'POST', 'journey-feedback');
      }));
    }
    container.append(buttons);
  }
}
