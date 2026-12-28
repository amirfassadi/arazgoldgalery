// Package the local static frontend; never invoke the Windows-only dev runner on VPS.
import { access, cp, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const source = fileURLToPath(new URL('../public/', import.meta.url));
const output = process.env.ARAZ_PACKAGE_OUTPUT_DIR
  ? resolve(process.env.ARAZ_PACKAGE_OUTPUT_DIR)
  : fileURLToPath(new URL('./output/', import.meta.url));
const outputRelativeToSource = relative(source, output);
if (outputRelativeToSource === '' || (!isAbsolute(outputRelativeToSource)
  && outputRelativeToSource !== '..' && !outputRelativeToSource.startsWith(`..${sep}`))) {
  throw new Error('Package output must be outside the frontend source directory.');
}
for (const name of ['index.html', 'app.js', 'styles.css', 'smartcore.css', 'design-manifest.json', 'fonts/vazirmatn-arabic.woff2', 'fonts/vazirmatn-latin.woff2', 'fonts/OFL.txt']) {
  await access(join(source, name));
}
await mkdir(output); // Refuse stale output; CI always has a clean checkout.
await cp(source, output, { recursive: true });
await writeFile(join(output, 'app-config.json'), JSON.stringify({ bffEnabled: false, bffBasePath: '/bff' }) + '\n');
console.log(`Packaged static Araz frontend at ${output}; BFF remains disconnected.`);
