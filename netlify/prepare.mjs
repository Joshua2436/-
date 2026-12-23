// Only the Netlify build output gets the retention policy. Keep the source page
// and Cloudflare build unchanged. Fail the build if the sharing UI has moved.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export function prepare(html) {
  const change = (from, to) => {
    if (html.split(from).length !== 2) throw new Error('Check sharing UI near ' + from);
    html = html.replace(from, () => to);
  };
  change('生成链接会将贺卡保存在云端。', '链接自创建起 15 天有效。到期后无法查看，系统会定期删除云端祝福和所选照片的压缩副本。');
  change("if (response.status === 404) throw new Error('missing');",
    "if (response.status === 410) throw new Error('expired');\n      if (response.status === 404) throw new Error('missing');");
  change("const missing = error.message === 'missing';",
    "const expired = error.message === 'expired';\n    const missing = expired || error.message === 'missing';");
  change("missing ? '找不到这封贺卡'", "expired ? '这封贺卡已过期' : missing ? '找不到这封贺卡'");
  change('let previousBody, previousLink;', 'let previousBody, previousLink, previousExpiry = 0;');
  change('if (body === previousBody) return previousLink;',
    'if (body === previousBody && Date.now() < previousExpiry) return previousLink;');
  change('previousBody = body;', "previousExpiry = Number(result.headers.get('X-Card-Expires'));\n      previousBody = body;");
  return html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = new URL('../public/index.html', import.meta.url);
  await writeFile(page, prepare(await readFile(page, 'utf8')));
}
