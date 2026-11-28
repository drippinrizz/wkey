import { parseLightMarkdown, type Inline } from './markdown';

function Inl({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
    </>
  );
}

/** Renders admin-written light markdown as React elements (no raw HTML). */
export function Description({ source }: { source: string }) {
  const blocks = parseLightMarkdown(source);
  return (
    <div className="prose-wk text-[17px]">
      {blocks.map((b, i) =>
        b.type === 'p' ? (
          <p key={i}>
            <Inl parts={b.content} />
          </p>
        ) : b.type === 'h' ? (
          <h3 key={i}>
            <Inl parts={b.content} />
          </h3>
        ) : (
          <ul key={i}>
            {b.items.map((it, j) => (
              <li key={j}>
                <Inl parts={it} />
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
