import { blogPosts, type BlogPost } from "../lib/blog";
export async function BlogJournal({
  locale,
  home = false,
  page = 1,
}: {
  locale: "en" | "ar";
  home?: boolean;
  page?: number;
}) {
  const ar = locale === "ar";
  let data: { posts: BlogPost[]; count: number } | undefined;
  try {
    data = await blogPosts(home ? 0 : (page - 1) * 12, home ? 3 : 12);
  } catch {}
  if (home && (!data || !data.posts.length)) return null;
  return (
    <section className="f-section">
      <div className="f-container">
        <div className="f-section-heading">
          <h2>{ar ? "من المجلّة" : "From the journal"}</h2>
          {home && (
            <a href={`/${locale}/blog`}>
              {ar ? "جميع المقالات" : "View all posts"}
            </a>
          )}
        </div>
        {!data ? (
          <p role="status">
            {ar
              ? "المجلّة غير متاحة مؤقتاً. حاول لاحقاً."
              : "The journal is temporarily unavailable. Please try again later."}
          </p>
        ) : !data.posts.length ? (
          <p>{ar ? "لم تُنشر مقالات بعد." : "No articles published yet."}</p>
        ) : (
          <>
            <div className="f-journal">
              {data.posts.map((post) => (
                <article key={post.id}>
                  <a href={`/${locale}/blog/${post.slug}`}>
                    {post.cover && (
                      <img
                        src={post.cover}
                        alt={post[`alt_${locale}`]}
                        loading="lazy"
                      />
                    )}
                    <h3>{post[`title_${locale}`]}</h3>
                  </a>
                  <p>{post[`excerpt_${locale}`]}</p>
                  <p>
                    {post[`author_${locale}`] && (
                      <span>{post[`author_${locale}`]} · </span>
                    )}
                    <time dateTime={post.published_at}>
                      {new Intl.DateTimeFormat(locale, {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      }).format(new Date(post.published_at))}
                    </time>
                  </p>
                </article>
              ))}
            </div>
            {!home && (
              <nav
                className="f-blog-pagination"
                aria-label={ar ? "صفحات المقالات" : "Journal pages"}
              >
                {page > 1 && (
                  <a href={`?page=${page - 1}`}>{ar ? "السابق" : "Previous"}</a>
                )}
                {page * 12 < data.count && (
                  <a href={`?page=${page + 1}`}>{ar ? "التالي" : "Next"}</a>
                )}
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  );
}
