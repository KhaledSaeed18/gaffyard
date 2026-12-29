/** A plural or a select of a message, with the names of its forms. */
interface Choice {
  readonly argument: string;
  readonly type: 'cardinal' | 'ordinal' | 'select';
  /** What a plural takes off its count before it chooses a form. */
  readonly offset: number;
  readonly forms: readonly string[];
}

function typeOf(name: string | undefined): Choice['type'] {
  if (name === 'select') {
    return 'select';
  }
  return name === 'plural' ? 'cardinal' : 'ordinal';
}

/** Each plural and select of a message in ICU format, also of one inside another. */
export function choicesOf(text: string): Choice[] {
  return [...text.matchAll(/\{\s*(\w+)\s*,\s*(plural|selectordinal|select)\s*,/g)].map((match) => {
    let depth = 0;
    let names = '';
    for (const character of text.slice(match.index + match[0].length)) {
      if (character === '}') {
        depth -= 1;
      }
      if (depth < 0) {
        break;
      }
      if (depth === 0) {
        names += character === '}' ? ' ' : character.replace('{', ' ');
      }
      if (character === '{') {
        depth += 1;
      }
    }
    const offset = /offset:\s*([+-]?\d+)/;
    return {
      argument: match[1] ?? '',
      type: typeOf(match[2]),
      offset: Number(offset.exec(names)?.[1] ?? 0),
      forms: names
        .replace(offset, '')
        .split(/\s+/)
        .filter((name) => name !== ''),
    };
  });
}
