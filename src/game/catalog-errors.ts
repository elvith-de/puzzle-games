export class CatalogLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogLoadError';
  }
}

export class CatalogEmptyError extends CatalogLoadError {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogEmptyError';
  }
}
