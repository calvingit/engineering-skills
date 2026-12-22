import {readFileSync} from 'node:fs';

export const readAsset = name => readFileSync(new URL(name, import.meta.url), 'utf8');
export const scriptJSON = data => JSON.stringify(data).replaceAll('<', '\\u003c');
