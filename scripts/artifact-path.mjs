import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', 'artifacts');

export function artifactPath(...parts) {
    const destination = path.join(root, ...parts);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    return destination;
}
