const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function testBetterSqlite3() {
  // Clear require cache before testing
  for (const k of Object.keys(require.cache)) {
    if (k.includes('better-sqlite3') || k.includes('bindings')) {
      delete require.cache[k];
    }
  }
  const Database = require('better-sqlite3');
  const db = new Database(':memory:');
  db.prepare('SELECT 1 AS ok').get();
  db.close();
}

try {
  testBetterSqlite3();
  console.log(`[SQLiteCheck] better-sqlite3 ABI OK pour Node ${process.version} (${process.versions.modules}).`);
  process.exit(0);
} catch (err) {
  console.warn(
    `[SQLiteCheck] Binaire better-sqlite3 incompatible avec Node ${process.version} (ABI ${process.versions.modules}) : ${err.message}`
  );
  console.log('[SQLiteCheck] Nettoyage du cache binaire et recompilation/téléchargement prebuild...');

  const buildDir = path.resolve(__dirname, '../node_modules/better-sqlite3/build');
  try {
    if (fs.existsSync(buildDir)) {
      fs.rmSync(buildDir, { recursive: true, force: true });
    }
  } catch (_) {}

  try {
    execSync('npm rebuild better-sqlite3', {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'inherit',
    });
    testBetterSqlite3();
    console.log('[SQLiteCheck] better-sqlite3 reconstruit et validé avec succès !');
    process.exit(0);
  } catch (rebuildErr) {
    console.warn(
      `[SQLiteCheck] Rebuild better-sqlite3 indisponible (${rebuildErr.message}) — le serveur utilisera automatiquement le moteur natif Node (node:sqlite).`
    );
    // Ne jamais bloquer le démarrage : src/database/sqlite.ts bascule automatiquement sur node:sqlite
    process.exit(0);
  }
}
