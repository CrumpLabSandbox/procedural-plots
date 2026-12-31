// Fills templates such as "{A} gives {O} to {B}".
export function fill(template, names) {
  const out = template.replace(/\{([\w.]+)\}/g, (_, slot) => {
    if (names[slot] === undefined) throw new Error(`No value for {${slot}} in: ${template}`);
    return names[slot];
  });
  return out.replace(/(^|[.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
}

export const article = noun => (/^[aeiou]/i.test(noun) && !/^(uni|eu)/i.test(noun) ? 'an ' : 'a ') + noun;
export const definite = object => object.replace(/^an? /, 'the ');
export const bare = object => object.replace(/^an? /, '');
