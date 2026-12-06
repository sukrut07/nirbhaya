import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { deleteObject, getMetadata, ref, uploadString } from 'firebase/storage';
import { deleteApp, getApps } from 'firebase-admin/app';
import storeModule from '../dist/prototype/store.js';
import stateModule from '../dist/prototype/workspace.js';

const { FirestoreWorkspaceStore } = storeModule;
const { submitReport } = stateModule;

const fixtures = {
  'users/owner': { userId: 'owner', roles: ['user'] },
  'trustedContacts/contact': { userId: 'owner' },
  'infrastructureReports/report': { reporterUserId: 'owner' },
  'civicOrganisations/west': { adminUserIds: ['west'] },
  'civicCases/case': { organisationId: 'west' },
  'prototypeWorkspaces/opaque': { workspace: {} },
  'safetySessions/active': { userId: 'owner', status: 'active', authorizedContactIds: ['friend'] },
  'safetySessions/ended': { userId: 'owner', status: 'completed', authorizedContactIds: ['friend'] },
  'locationUpdates/old': { userId: 'owner', sessionId: 'ended' },
  'conversations/thread': { participantUserIds: ['owner', 'friend'] },
};

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-nirbhaya',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const [name, value] of Object.entries(fixtures)) await setDoc(doc(db, name), value);
  });
});
after(async () => {
  await env?.cleanup();
  const prototypeApp = getApps().find(app => app.name === 'nirbhaya-prototype');
  if (prototypeApp) await deleteApp(prototypeApp);
});

const dbAs = (uid, roles = ['user']) => env.authenticatedContext(uid, { roles }).firestore();

test('profiles restrict private reads and reject self-admin role changes', async () => {
  const owner = doc(dbAs('owner'), 'users/owner');
  await assertSucceeds(getDoc(owner));
  await assertFails(getDoc(doc(dbAs('other'), 'users/owner')));
  await assertFails(updateDoc(owner, { roles: ['admin'] }));
});

test('contacts cannot be reassigned cross-user and can be deleted by their owner', async () => {
  await assertFails(setDoc(doc(dbAs('other'), 'trustedContacts/contact'), { userId: 'other' }));
  await assertSucceeds(deleteDoc(doc(dbAs('owner'), 'trustedContacts/contact')));
});

test('raw reports, civic cases and prototype documents are inaccessible to client SDKs', async () => {
  const west = dbAs('west', ['civic_agent']);
  const east = dbAs('east', ['civic_agent']);
  await assertSucceeds(getDoc(doc(west, 'civicOrganisations/west')));
  await assertFails(getDoc(doc(east, 'civicOrganisations/west')));
  await assertFails(getDoc(doc(west, 'civicCases/case')));
  await assertFails(getDoc(doc(east, 'infrastructureReports/report')));
  await assertFails(getDoc(doc(west, 'prototypeWorkspaces/opaque')));
  await assertFails(setDoc(doc(west, 'prototypeWorkspaces/other'), { workspace: {} }));
});

test('ended journey revokes contact history and civic staff cannot get private sessions', async () => {
  const friend = dbAs('friend');
  await assertSucceeds(getDoc(doc(friend, 'safetySessions/active')));
  await assertFails(getDoc(doc(friend, 'safetySessions/ended')));
  await assertFails(getDoc(doc(friend, 'locationUpdates/old')));
  await assertFails(getDoc(doc(dbAs('west', ['civic_agent']), 'safetySessions/active')));
});

test('message writes require the authorization checks in the server API', async () => {
  const friend = dbAs('friend');
  await assertSucceeds(getDoc(doc(friend, 'conversations/thread')));
  await assertFails(setDoc(doc(friend, 'messages/direct'), { senderId: 'friend', conversationId: 'thread' }));
});

test('private evidence file access is owner-only', async () => {
  const file = 'private_evidence/owner/example.txt';
  const owner = ref(env.authenticatedContext('owner').storage(), file);
  const other = ref(env.authenticatedContext('other').storage(), file);
  await assertSucceeds(uploadString(owner, 'Synthetic note', 'raw', { contentType: 'text/plain' }));
  await assertSucceeds(getMetadata(owner));
  await assertFails(getMetadata(other));
  await assertSucceeds(deleteObject(owner));
});

test('dedicated workspace store persists state and deduplicates concurrent submissions', async () => {
  const store = new FirestoreWorkspaceStore('demo-nirbhaya');
  const now = Date.now();
  await store.ready();
  const { id } = await store.open(undefined, now);
  const data = {
    requestId: randomUUID(), segment: 'station_approach', locale: 'en', category: 'broken_footpath',
    summary: 'Synthetic cracked pavement slab.', observation: null, unknowns: [], retentionHours: 1,
  };
  await Promise.all([
    store.change(id, now, workspace => submitReport(workspace, data, now)),
    store.change(id, now, workspace => submitReport(workspace, data, now)),
  ]);
  const reopened = await new FirestoreWorkspaceStore('demo-nirbhaya').open(id, now + 500);
  if (reopened.id !== id || reopened.workspace.reports.length !== 1) {
    throw new Error('Firestore did not persist one idempotent report.');
  }
});
