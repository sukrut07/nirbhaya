export const byId = (id) => document.getElementById(id);

export const time = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(value);

export function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function feedback(message, tone = '', target = 'feedback') {
  const status = byId(target);
  status.textContent = message;
  status.dataset.tone = tone;
  status.hidden = false;
}

export function statusTag(text, stateName) {
  const tag = node('span', text, 'tag');
  if (stateName) tag.dataset.state = stateName;
  return tag;
}

export function confirmAction(title, description, action) {
  const dialog = byId('confirmation');
  if (dialog.open) return Promise.resolve(false);
  byId('confirmation-title').textContent = title;
  byId('confirmation-description').textContent = description;
  byId('confirmation-action').textContent = action;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
  });
}

export function actionButton(title, action) {
  const button = node('button', title, 'button quiet');
  button.type = 'button';
  button.addEventListener('click', action);
  return button;
}
