export class MockDocumentSnapshot {
  constructor(public id: string, private dataObj?: any) {}
  get exists(): boolean {
    return this.dataObj !== undefined && this.dataObj !== null;
  }
  data(): any {
    return this.dataObj;
  }
}

export class MockQuerySnapshot {
  constructor(public docs: MockDocumentSnapshot[]) {}
  get empty(): boolean {
    return this.docs.length === 0;
  }
  get size(): number {
    return this.docs.length;
  }
}

export class MockCollectionReference {
  constructor(private collectionName: string, private store: Map<string, Map<string, any>>) {}

  private getCollectionStore(): Map<string, any> {
    if (!this.store.has(this.collectionName)) {
      this.store.set(this.collectionName, new Map());
    }
    return this.store.get(this.collectionName)!;
  }

  doc(id?: string) {
    const docId = id || `mock_doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const colStore = this.getCollectionStore();

    return {
      id: docId,
      get: async () => new MockDocumentSnapshot(docId, colStore.get(docId)),
      set: async (data: any) => {
        colStore.set(docId, { ...data });
      },
      update: async (updates: any) => {
        const existing = colStore.get(docId);
        if (!existing) {
          throw new Error(`Document ${docId} does not exist`);
        }
        colStore.set(docId, { ...existing, ...updates });
      },
      delete: async () => {
        colStore.delete(docId);
      },
    };
  }

  where(field: string, op: string, value: any) {
    const colStore = this.getCollectionStore();
    return {
      limit: (n: number) => ({
        get: async () => {
          const matched: MockDocumentSnapshot[] = [];
          for (const [id, data] of colStore.entries()) {
            if (op === '==' && data[field] === value) {
              matched.push(new MockDocumentSnapshot(id, data));
              if (matched.length >= n) break;
            }
          }
          return new MockQuerySnapshot(matched);
        },
      }),
      get: async () => {
        const matched: MockDocumentSnapshot[] = [];
        for (const [id, data] of colStore.entries()) {
          if (op === '==' && data[field] === value) {
            matched.push(new MockDocumentSnapshot(id, data));
          }
        }
        return new MockQuerySnapshot(matched);
      },
    };
  }

  async add(data: any) {
    const id = `mock_doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const colStore = this.getCollectionStore();
    colStore.set(id, { id, ...data });
    return { id };
  }
}

export class MockFirestore {
  private store = new Map<string, Map<string, any>>();

  collection(name: string) {
    return new MockCollectionReference(name, this.store);
  }

  batch() {
    const operations: Array<() => Promise<void>> = [];
    return {
      set: (docRef: any, data: any) => {
        operations.push(async () => {
          await docRef.set(data);
        });
      },
      update: (docRef: any, updates: any) => {
        operations.push(async () => {
          await docRef.update(updates);
        });
      },
      commit: async () => {
        for (const op of operations) {
          await op();
        }
      },
    };
  }

  clear() {
    this.store.clear();
  }
}
