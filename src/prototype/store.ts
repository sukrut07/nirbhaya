import { randomUUID } from 'node:crypto';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { newWorkspace, PrototypeError, Workspace } from './workspace';

export interface WorkspaceStore {
  mode: 'memory' | 'firestore';
  open(id: string | undefined, now: number): Promise<{ id: string; workspace: Workspace }>;
  change(id: string, now: number, apply: (workspace: Workspace) => void): Promise<Workspace>;
  ready(): Promise<void>;
}

export class MemoryWorkspaceStore implements WorkspaceStore {
  readonly mode = 'memory';
  private workspaces = new Map<string, Workspace>();

  async open(id: string | undefined, now: number) {
    const existing = id ? this.workspaces.get(id) : undefined;
    if (id && existing && existing.expiresAt > now) return { id, workspace: existing };
    for (const [key, state] of this.workspaces) {
      if (state.expiresAt <= now) this.workspaces.delete(key);
    }
    if (this.workspaces.size >= 500) throw new PrototypeError(503, 'The sandbox is at capacity. Try again later.');
    const newId = randomUUID();
    const workspace = newWorkspace(now);
    this.workspaces.set(newId, workspace);
    return { id: newId, workspace };
  }

  async change(id: string, now: number, apply: (workspace: Workspace) => void) {
    const existing = this.workspaces.get(id);
    if (!existing || existing.expiresAt <= now) throw new PrototypeError(401, 'Your sandbox expired. Reload to start again.');
    const updated = structuredClone(existing);
    apply(updated);
    this.workspaces.set(id, updated);
    return updated;
  }

  async ready() {}
}

export class FirestoreWorkspaceStore implements WorkspaceStore {
  readonly mode = 'firestore';
  private collection;

  constructor(projectId: string) {
    if (projectId === 'nirbhaya-safety-prod') throw new Error('Use a dedicated sandbox Firestore project.');
    const app = getApps().find(item => item.name === 'nirbhaya-prototype')
      ?? initializeApp({ credential: applicationDefault(), projectId }, 'nirbhaya-prototype');
    if (app.options.projectId !== projectId) throw new Error('Prototype Firestore project differs from its configuration.');
    this.collection = getFirestore(app).collection('prototypeWorkspaces');
  }

  async open(id: string | undefined, now: number) {
    if (id) {
      const snapshot = await this.collection.doc(id).get();
      const existing = snapshot.data()?.workspace as Workspace | undefined;
      if (existing && existing.expiresAt > now) return { id, workspace: existing };
    }
    const ref = this.collection.doc(randomUUID());
    const workspace = newWorkspace(now);
    await ref.create({ workspace, deleteAfter: new Date(workspace.expiresAt) });
    return { id: ref.id, workspace };
  }

  async change(id: string, now: number, apply: (workspace: Workspace) => void) {
    const ref = this.collection.doc(id);
    return ref.firestore.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      const workspace = snapshot.data()?.workspace as Workspace | undefined;
      if (!workspace || workspace.expiresAt <= now) throw new PrototypeError(401, 'Your sandbox expired. Reload to start again.');
      apply(workspace);
      transaction.update(ref, { workspace });
      return workspace;
    });
  }

  async ready() {
    await this.collection.select().limit(1).get();
  }
}
