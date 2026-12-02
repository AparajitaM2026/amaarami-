import ReactMarkdown from "react-markdown";

const COMPONENTS = {
  h2: (props) => <h2 className="mt-6 font-display text-[20px] font-semibold text-ink" {...props} />,
  h3: (props) => <h3 className="mt-5 font-display text-[17px] font-semibold text-ink" {...props} />,
  p: (props) => <p className="mt-3 text-[15px] leading-relaxed text-ink-muted" {...props} />,
  ul: (props) => <ul className="mt-3 list-disc space-y-1.5 ps-5 text-[15px] text-ink-muted" {...props} />,
  ol: (props) => <ol className="mt-3 list-decimal space-y-1.5 ps-5 text-[15px] text-ink-muted" {...props} />,
  li: (props) => <li className="leading-relaxed" {...props} />,
  strong: (props) => <strong className="font-semibold text-ink" {...props} />,
  a: ({ href, ...props }) => (
    <a href={href} className="text-brand underline underline-offset-4" rel="noreferrer" {...props} />
  ),
  code: (props) => <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[13px] text-ink" {...props} />,
};

/** Help article body, written in Markdown by staff. */
export function ArticleBody({ markdown }) {
  return (
    <div className="max-w-prose">
      <ReactMarkdown components={COMPONENTS}>{markdown ?? ""}</ReactMarkdown>
    </div>
  );
}

export default ArticleBody;