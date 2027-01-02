// Fills templates such as "{A} gives {O} to {B}".
export function fill(template, names) {
  const out = pronounce(template, names.pronouns ?? {}).replace(/\{([\w.]+)\}/g, (_, slot) => {
    if (names[slot] === undefined) throw new Error(`No value for {${slot}} in: ${template}`);
    return names[slot];
  });
  return out.replace(/(^|[.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
}

// Turns the second mention of a person in a sentence into a pronoun: "Ana says that she has eaten".
// It does so only where nobody else with that pronoun has been named yet, or, for possessives, anywhere in the sentence.
// "They" keeps the name unless the verb stays the same: "Ana says that they would have come".
const SAME_VERB = /^ (?:would|should|could|will|can|must|might|had|did|never had)\b/;
const SUBJECT = /(\b(?:that|what|when|before|until|where|while|if|whether|because|since|how|why) )\{([A-Z])\}(?= (?!and\b|or\b|to\b|in\b|at\b|on\b|for\b|with\b)[a-z])/g;
const POSSESSIVE = /()\{([A-Z])\}'s(?= (?!is\b|was\b|and\b)[a-z])/g;
function pronounce(template, pronouns) {
  if (template.includes('"')) return template;
  return template.split(/(?<=[.!?]) /).map(sentence => {
    const people = [...new Set([...sentence.matchAll(/\{([A-Z])\}/g)].map(m => m[1]))].filter(v => pronouns[v]);
    const swap = kind => (match, before, v, at, whole) => {
      const own = pronouns[v];
      const earlier = whole.slice(0, at);
      const verb = own && (own.subject !== 'they' || (kind === 'subject' && SAME_VERB.test(whole.slice(at + match.length))));
      const rivals = people.filter(x => x !== v && own && pronouns[x].subject === own.subject);
      const clear = rivals.every(x => kind === 'subject' && !earlier.includes(`{${x}}`));
      return earlier.includes(`{${v}}`) && verb && clear ? before + own[kind] : match;
    };
    return sentence.replace(SUBJECT, swap('subject')).replace(POSSESSIVE, swap('possessive'));
  }).join(' ');
}

export const capital = text => text.replace(/^./u, x => x.toUpperCase());
export const article = noun => (/^[aeiou]/i.test(noun) && !/^(uni|eu)/i.test(noun) ? 'an ' : 'a ') + noun;
export const definite = object => object.replace(/^an? /, 'the ');
export const bare = object => object.replace(/^an? /, '');
