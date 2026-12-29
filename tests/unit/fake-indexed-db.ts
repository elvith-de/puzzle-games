type Handler = () => void;

export class FakeRequest {
  result: unknown;
  error: Error | null = null;
  onsuccess: Handler | null = null;
  onerror: Handler | null = null;
}

export class FakeOpenRequest extends FakeRequest {
  onupgradeneeded: ((event: { oldVersion: number; newVersion: number }) => void) | null = null;
  onblocked: Handler | null = null;
  transaction: FakeTransaction | null = null;
}

export class FakeTransaction {
  oncomplete: Handler | null = null;
  onabort: Handler | null = null;

  constructor(private readonly db: FakeDatabase) {}

  objectStore(name: string): FakeObjectStore {
    const store = this.db.stores.get(name);
    if (!store) {
      throw new Error(`Object Store fehlt: ${name}`);
    }
    store.transaction = this;
    return store;
  }

  complete(): void {
    this.oncomplete?.();
  }

  abort(): void {
    queueMicrotask(() => this.onabort?.());
  }
}

export class FakeObjectStore {
  readonly records = new Map<string, unknown>();
  transaction: FakeTransaction | null = null;

  constructor(
    readonly name: string,
    readonly keyPath: string,
  ) {}

  get(key: string): FakeRequest {
    const request = new FakeRequest();
    queueMicrotask(() => {
      request.result = structuredClone(this.records.get(key));
      request.onsuccess?.();
    });
    return request;
  }

  put(record: unknown): FakeRequest {
    const request = new FakeRequest();
    queueMicrotask(() => {
      const key = (record as Record<string, unknown>)[this.keyPath];
      if (typeof key !== 'string') {
        request.error = new Error('Schlüssel fehlt.');
        request.onerror?.();
        this.transaction?.abort();
        return;
      }
      this.records.set(key, structuredClone(record));
      request.result = key;
      request.onsuccess?.();
      this.transaction?.complete();
    });
    return request;
  }
}

export class FakeDatabase {
  readonly stores = new Map<string, FakeObjectStore>();
  readonly objectStoreNames = {
    contains: (name: string) => this.stores.has(name),
  };
  onversionchange: Handler | null = null;
  closed = false;

  constructor(
    readonly name: string,
    public version: number,
  ) {}

  createObjectStore(name: string, options: { keyPath: string }): FakeObjectStore {
    const store = new FakeObjectStore(name, options.keyPath);
    this.stores.set(name, store);
    return store;
  }

  transaction(name: string, _mode: string): FakeTransaction {
    const transaction = new FakeTransaction(this);
    transaction.objectStore(name);
    return transaction;
  }

  close(): void {
    this.closed = true;
  }

  seed(storeName: string, key: string, record: unknown): void {
    const store = this.stores.get(storeName);
    if (!store) {
      throw new Error(`Object Store fehlt: ${storeName}`);
    }
    store.records.set(key, structuredClone(record));
  }

  getRaw(storeName: string, key: string): unknown {
    return structuredClone(this.stores.get(storeName)?.records.get(key));
  }
}

export class FakeIndexedDbFactory {
  readonly databases = new Map<string, FakeDatabase>();
  readonly openCalls: { name: string; version: number }[] = [];

  open(name: string, version: number): FakeOpenRequest {
    const request = new FakeOpenRequest();
    this.openCalls.push({ name, version });
    queueMicrotask(() => {
      let db = this.databases.get(name);
      const oldVersion = db?.version ?? 0;
      if (db && version < oldVersion) {
        request.error = new Error('VersionError');
        request.onerror?.();
        return;
      }
      if (!db) {
        db = new FakeDatabase(name, 0);
        this.databases.set(name, db);
      }
      request.result = db;
      request.transaction = new FakeTransaction(db);
      if (oldVersion < version) {
        request.onupgradeneeded?.({ oldVersion, newVersion: version });
      }
      db.version = version;
      request.onsuccess?.();
    });
    return request;
  }

  asFactory(): IDBFactory {
    return this as unknown as IDBFactory;
  }

  getDatabase(name: string): FakeDatabase {
    const db = this.databases.get(name);
    if (!db) {
      throw new Error(`Datenbank fehlt: ${name}`);
    }
    return db;
  }
}
