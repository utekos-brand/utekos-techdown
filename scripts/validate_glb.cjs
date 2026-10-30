const fs = require('node:fs');
const path = require('node:path');
const validator = require('gltf-validator');
async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Expected GLB path');
  const report = await validator.validateBytes(new Uint8Array(fs.readFileSync(file)), {
    uri: path.basename(file), maxIssues: 100,
  });
  fs.writeFileSync(path.join(path.dirname(file), 'gltf-validation.json'), JSON.stringify(report, null, 2));
  console.log(`glTF: ${report.issues.numErrors} errors, ${report.issues.numWarnings} warnings`);
  if (report.issues.numErrors || report.issues.numWarnings) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 1; });
