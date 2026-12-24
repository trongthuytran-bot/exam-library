import { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

type Token =
  | { kind: 'text'; value: string }
  | { kind: 'inline'; value: string }
  | { kind: 'display'; value: string };

const MATH_TOKEN_RE = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$)/g;

function tokenizeMath(input: string): Token[] {
  if (!input.includes('$') && !input.includes('\\(') && !input.includes('\\[')) {
    return [{ kind: 'text', value: input }];
  }

  const tokens: Token[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(MATH_TOKEN_RE)) {
    const raw = match[0];
    const start = match.index ?? 0;

    if (start > lastIndex) {
      tokens.push({ kind: 'text', value: input.slice(lastIndex, start) });
    }

    if (raw.startsWith('$$') && raw.endsWith('$$')) {
      tokens.push({ kind: 'display', value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith('\\[') && raw.endsWith('\\]')) {
      tokens.push({ kind: 'display', value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith('\\(') && raw.endsWith('\\)')) {
      tokens.push({ kind: 'inline', value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith('$') && raw.endsWith('$')) {
      tokens.push({ kind: 'inline', value: raw.slice(1, -1).trim() });
    } else {
      tokens.push({ kind: 'text', value: raw });
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < input.length) {
    tokens.push({ kind: 'text', value: input.slice(lastIndex) });
  }

  return tokens;
}

export function MathText({ text, className }: MathTextProps) {
  const rendered = useMemo(() => {
    const tokens = tokenizeMath(text);
    return tokens.map((token, idx) => {
      if (token.kind === 'text') {
        return { kind: 'text' as const, key: idx, content: token.value };
      }
      const html = katex.renderToString(token.value, {
        displayMode: token.kind === 'display',
        throwOnError: false,
        strict: false,
        trust: false,
        maxExpand: 1000,
        maxSize: 10,
      });
      return { kind: token.kind, key: idx, content: html };
    });
  }, [text]);

  return (
    <span className={className}>
      {rendered.map((item) => {
        if (item.kind === 'text') {
          return <span key={item.key}>{item.content}</span>;
        }
        if (item.kind === 'display') {
          return (
            <span
              key={item.key}
              className="math-scroll-block"
              dangerouslySetInnerHTML={{ __html: item.content }}
            />
          );
        }
        return (
          <span
            key={item.key}
            className="math-scroll-inline"
            dangerouslySetInnerHTML={{ __html: item.content }}
          />
        );
      })}
    </span>
  );
}
