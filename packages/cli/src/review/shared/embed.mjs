import {readFileSync} from 'node:fs';

export function diagrams(data) {
  if (!data.flow && !data.architecture && !data.sequence && !data.simulation) return '';
  const source = readFileSync(new URL(import.meta.resolve('pele/global')), 'utf8');
  if (/<\/script/i.test(source)) throw Error('Unexpected closing script tag in Pele');
  const license = readFileSync(new URL('./LICENSE',import.meta.resolve('pele/package.json')), 'utf8');
  return '<pre hidden id="pele-license">'+license.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre><script>'+source+'</script>';
}
