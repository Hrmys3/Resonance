// Portable, single-file preview. The regular production pipeline remains Vite.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let ts;
try {
    ts = require('typescript');
} catch {
    if (!process.env.RESONANCE_TYPESCRIPT)
        throw new Error(
            'Install dependencies first, or set RESONANCE_TYPESCRIPT to a local TypeScript compiler.',
        );
    ts = require(process.env.RESONANCE_TYPESCRIPT);
}
const root = path.resolve(import.meta.dirname, '..');
function files(dir) {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((e) =>
            e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
        );
}
const modules = files(path.join(root, 'src')).filter((f) => f.endsWith('.ts'));
const imports = {
    three: 'https://cdn.jsdelivr.net/npm/three@0.181.0/build/three.module.js',
    'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.181.0/examples/jsm/',
    'lil-gui': 'https://cdn.jsdelivr.net/npm/lil-gui@0.20.0/dist/lil-gui.esm.js',
};
let errors = 0;
for (const file of modules) {
    const relative = path.relative(path.join(root, 'src'), file).replaceAll(path.sep, '/');
    let source = fs
        .readFileSync(file, 'utf8')
        .replace(/import\s+['"]\.\/style\.css['"];?/g, '')
        .replaceAll('import.meta.env.DEV', 'false');
    source = source.replace(
        /(from\s*|import\s*\()(['"])(\.[^'"]+)\2/g,
        (_, prefix, quote, specifier) => {
            const alias = path.posix
                .normalize(path.posix.join(path.posix.dirname(relative), specifier))
                .replace(/\.ts$/, '');
            return `${prefix}${quote}resonance/${alias}${quote}`;
        },
    );
    const result = ts.transpileModule(source, {
        compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
            strict: true,
        },
        fileName: file,
        reportDiagnostics: true,
    });
    for (const d of result.diagnostics ?? []) {
        if (d.category === ts.DiagnosticCategory.Error) {
            console.error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
            errors++;
        }
    }
    imports[`resonance/${relative.replace(/\.ts$/, '')}`] =
        'data:text/javascript;base64,' + Buffer.from(result.outputText).toString('base64');
}
if (errors) throw new Error(`${errors} TypeScript syntax errors`);
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(
    '</head>',
    `<style>${fs.readFileSync(path.join(root, 'src/style.css'), 'utf8')}</style></head>`,
);
html = html.replace(
    '<script type="module" src="/src/main.ts"></script>',
    `<script type="importmap">${JSON.stringify({ imports })}</script><script type="module">import('resonance/main').catch(error=>{console.error(error);document.getElementById('app').innerHTML='<section class="error"><h1>RESONANCE</h1><p>The preview needs an internet connection to load Three.js. Reconnect and reload, or run the Vite project locally.</p></section>';});</script>`,
);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
fs.writeFileSync(path.join(root, 'Resonance.html'), html);
console.log(
    `Exported ${modules.length} modules, 0 syntax diagnostics. Resonance.html uses pinned CDN dependencies.`,
);
