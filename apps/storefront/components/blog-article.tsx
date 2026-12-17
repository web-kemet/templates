import type { BlogPost } from "../lib/blog";

export function BlogArticle({
  article,
  locale,
}: {
  article: BlogPost;
  locale: "en" | "ar";
}) {
  return (
    <section className="f-section">
      <article className="f-container f-article">
        {article.cover && (
          <img src={article.cover} alt={article[`alt_${locale}`]} />
        )}
        <h2>{article[`title_${locale}`]}</h2>
        <p>
          {article[`author_${locale}`]}
          {article[`author_${locale}`] ? " · " : ""}
          <time dateTime={article.published_at}>
            {new Intl.DateTimeFormat(locale, {
              dateStyle: "long",
              timeZone: "UTC",
            }).format(new Date(article.published_at))}
          </time>
        </p>
        {article[`excerpt_${locale}`] && <p>{article[`excerpt_${locale}`]}</p>}
        <div className="f-article-body">
          {(article[`body_${locale}`] || "")
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
        </div>
        <a href={`/${locale}/blog`}>
          {locale === "ar" ? "العودة للمجلّة" : "Back to journal"}
        </a>
      </article>
    </section>
  );
}
