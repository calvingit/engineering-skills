export const start = '<!-- engineering-skills:generated:start -->';
export const end = '<!-- engineering-skills:generated:end -->';

export function stripGenerated(source) {
  const first = source.indexOf(start);
  const last = source.indexOf(end);
  if (first === -1 && last === -1) return source;
  if (first < 0 || last < first || first !== source.lastIndexOf(start) || last !== source.lastIndexOf(end))
    throw Error('Malformed generated region');
  return source.slice(0,first) + source.slice(last+end.length);
}
