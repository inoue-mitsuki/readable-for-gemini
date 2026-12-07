import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const output = 'gemini/dist';
const chatgptSelector = '[data-markdown-text-style="assistant-message"]:not([data-message-author-role="user"] *)';
const geminiSelector = 'model-response .presented-response-container message-content :is(.markdown, .markdown-main-panel):not(user-query *, [hidden] *, [aria-hidden="true"] *)';

await mkdir(join(output, 'icons'), { recursive: true });
await build({
  entryPoints: ['src/content.js'],
  outfile: join(output, 'content.js'),
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome114'],
  define: { READABLE_ANSWER_SELECTOR: JSON.stringify(geminiSelector) },
});
const css = await readFile('src/styles.css', 'utf8');
if (!css.includes(chatgptSelector)) throw new Error('Cannot adapt the shared heading styles');
await writeFile(join(output, 'styles.css'), css.replaceAll(chatgptSelector, geminiSelector));
await copyFile('gemini/manifest.json', join(output, 'manifest.json'));
for (const size of [16, 32, 48, 128]) {
  const icon = `icon-${size}.png`;
  await copyFile(join('assets/icons', icon), join(output, 'icons', icon));
}
