# Author page (one per blog)

The byline on every post links to `/p/author.html` on the same blog. That page is the one
Google's attribution guidance asks for: the reader can find out who or what is making the
claim, without leaving the site.

Both pages are Blogger **pages** (not posts), created by hand in Blogger's page editor in
HTML view, because the Blogger API exposes pages but the app has no author-page route yet.
The HTML that was published is kept here so the page can be rebuilt or corrected without
guessing what it said:

- `ai-pulse.html` -> https://blogsmithai.blogspot.com/p/author.html
- `setve-guides.html` -> https://setveguides.blogspot.com/p/author.html

Rules the pages follow, and must keep following:

- No invented person. The byline is the publication's name and the page says the writing is
  done by an AI assistant, not a reporter.
- No invented credentials, no stock photo of a person, no "our team of experts".
- Nothing that contradicts the About pages or the directory submissions, which already say
  the posts are researched and drafted with software.
- What it can and cannot do is stated plainly: it reads primary documents, it does not do
  interviews, and it does not claim expertise it does not have.

If the byline text or the author page URL changes, change `AUTHOR_PAGE_PATH` in
`server/seo/byline.js` and the page path in Blogger together: the byline link is built from
that constant, so a rename on one side alone breaks every byline on the blog.
