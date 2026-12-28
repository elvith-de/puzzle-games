import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const gridSizes = new Set([6, 8, 10, 12, 14]);

function readValue(args, index, option) {
  const value = args[index + 1];
  if (!value) {
    throw new Error(`${option} benötigt einen Wert.`);
  }
  return value;
}

function parseFormats(value) {
  return value.split(',').map((entry) => {
    const match = /^(\d+)x(\d+)$/.exec(entry);
    if (!match) {
      throw new Error(`Ungültiges Format: ${entry}`);
    }
    const rows = Number(match[1]);
    const columns = Number(match[2]);
    if (!gridSizes.has(rows) || !gridSizes.has(columns)) {
      throw new Error(`Ungültiges Format: ${entry}`);
    }
    return { rows, columns };
  });
}

function parseArguments(args) {
  const options = {
    check: false,
    directory: path.join(projectRoot, 'public', 'catalog'),
    formats: undefined,
    puzzlesPerGroup: undefined,
    seedPrefix: undefined,
    help: false,
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--check') {
      options.check = true;
    } else if (argument === '--help') {
      options.help = true;
    } else if (argument === '--directory') {
      options.directory = path.resolve(projectRoot, readValue(args, index, argument));
      index += 1;
    } else if (argument === '--formats') {
      options.formats = parseFormats(readValue(args, index, argument));
      index += 1;
    } else if (argument === '--per-group') {
      options.puzzlesPerGroup = Number(readValue(args, index, argument));
      index += 1;
    } else if (argument === '--seed-prefix') {
      options.seedPrefix = readValue(args, index, argument);
      index += 1;
    } else {
      throw new Error(`Unbekannte Option: ${argument}`);
    }
  }

  return options;
}

async function readActualFiles(directory) {
  const files = new Map();
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') {
      return files;
    }
    throw error;
  }

  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.json')) {
      const content = await readFile(path.join(directory, entry.name), 'utf8');
      files.set(entry.name, content);
    }
  }
  return files;
}

function compareFiles(expectedFiles, actualFiles) {
  const differences = [];
  const expectedPaths = new Set(expectedFiles.map((file) => file.path));

  for (const file of expectedFiles) {
    const actual = actualFiles.get(file.path);
    if (actual === undefined) {
      differences.push(`${file.path}: fehlt`);
    } else if (actual !== file.content) {
      differences.push(`${file.path}: Inhalt ist veraltet`);
    }
  }
  for (const actualPath of actualFiles.keys()) {
    if (!expectedPaths.has(actualPath)) {
      differences.push(`${actualPath}: unerwartete Datei`);
    }
  }
  return differences;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(
      'Nutzung: node tools/run-catalog.mjs [--check] [--directory PFAD] [--formats 6x6,6x8] [--per-group 10] [--seed-prefix catalog-v1]',
    );
    return;
  }

  const server = await createServer({
    root: projectRoot,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  });

  try {
    const { generateCatalogFiles } = await server.ssrLoadModule('/tools/generate-catalog.ts');
    const { validateCatalogFiles } = await server.ssrLoadModule('/tools/validate-catalog.ts');
    const files = generateCatalogFiles(
      {
        formats: options.formats,
        puzzlesPerGroup: options.puzzlesPerGroup,
        seedPrefix: options.seedPrefix,
      },
      (completed, total) => {
        console.log(`Katalog: ${completed}/${total} Gruppen`);
      },
    );
    const validationErrors = validateCatalogFiles(files);
    if (validationErrors.length > 0) {
      throw new Error(`Katalogvalidierung fehlgeschlagen:\n${validationErrors.join('\n')}`);
    }

    const actualFiles = await readActualFiles(options.directory);
    if (options.check) {
      const differences = compareFiles(files, actualFiles);
      if (differences.length > 0) {
        throw new Error(`Katalog ist veraltet:\n${differences.join('\n')}`);
      }
      console.log(`Katalog ist aktuell: ${files.length} JSON-Dateien.`);
      return;
    }

    await mkdir(options.directory, { recursive: true });
    const expectedPaths = new Set(files.map((file) => file.path));
    for (const actualPath of actualFiles.keys()) {
      if (!expectedPaths.has(actualPath)) {
        await rm(path.join(options.directory, actualPath));
      }
    }
    for (const file of files) {
      await writeFile(path.join(options.directory, file.path), file.content, 'utf8');
    }
    console.log(`Katalog erzeugt: ${files.length} JSON-Dateien.`);
  } finally {
    await server.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
