#!/usr/bin/env node
/**
 * Packt den fertigen PWA-Build (dist/) zusammen mit Server- und Startskripten
 * als Termux-Paket nach releases/jahresurlaub-termux.tar.gz.
 *
 * Aufruf: npm run bundle:termux  (baut zuerst die PWA)
 */
import { execFileSync } from 'node:child_process';
import { chmod, cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const releasesDir = path.join(root, 'releases');
const bundleName = 'jahresurlaub-termux';
const bundleDir = path.join(releasesDir, bundleName);
const archivePath = path.join(releasesDir, `${bundleName}.tar.gz`);

async function fileExists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const requiredDistFiles = ['index.html', 'sw.js', 'manifest.webmanifest'];
  for (const file of requiredDistFiles) {
    if (!(await fileExists(path.join(distDir, file)))) {
      throw new Error(
        `PWA-Build unvollständig (${file} fehlt). Bitte zuerst "npm run build" ausführen.`,
      );
    }
  }

  await mkdir(releasesDir, { recursive: true });
  await rm(bundleDir, { recursive: true, force: true });
  await rm(archivePath, { force: true });

  await cp(distDir, path.join(bundleDir, 'dist'), { recursive: true });

  const termuxFiles = ['serve.py', 'start.sh', 'stop.sh', 'README.txt'];
  for (const file of termuxFiles) {
    await cp(path.join(root, 'termux', file), path.join(bundleDir, file));
  }

  await chmod(path.join(bundleDir, 'serve.py'), 0o755);
  await chmod(path.join(bundleDir, 'start.sh'), 0o755);
  await chmod(path.join(bundleDir, 'stop.sh'), 0o755);

  await writeFile(
    path.join(bundleDir, 'VERSION.txt'),
    [
      'Jahresurlaub-Planer – Termux-Paket',
      `Erstellt: ${new Date().toISOString()}`,
      '',
      'Start:  bash ~/jahresurlaub-termux/start.sh',
      'Stopp:  bash ~/jahresurlaub-termux/stop.sh',
      'Adresse: http://localhost:8080/',
      '',
    ].join('\n'),
    'utf8',
  );

  execFileSync('tar', ['-czf', archivePath, '-C', releasesDir, bundleName], {
    stdio: 'inherit',
  });

  const archiveStat = await stat(archivePath);
  const sizeKiB = (archiveStat.size / 1024).toFixed(1);
  console.log(`\nTermux-Paket erstellt: ${path.relative(root, archivePath)} (${sizeKiB} KiB)`);
  console.log(`Entpackt:              ${path.relative(root, bundleDir)}`);
  console.log('\nAuf dem Smartphone in Termux:');
  console.log('  pkg install python');
  console.log('  tar -xzf ~/storage/downloads/jahresurlaub-termux.tar.gz -C ~');
  console.log('  bash ~/jahresurlaub-termux/start.sh');
}

main().catch((error) => {
  console.error(`\nFehler beim Erstellen des Termux-Pakets: ${error.message}`);
  process.exitCode = 1;
});
