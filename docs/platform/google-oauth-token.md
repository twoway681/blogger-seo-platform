# Why the Google token dies, and what has to be true for it to stop

Written 22 December 2026, while publishing was down for the second time in four days: the refresh
token was refused with `invalid_grant` at 09:08 that morning, after publishing normally at 22:20 the
night before. Nothing in this file needs the app to be up; it is about the Google Cloud project the
app signs in with.

## The short answer

The rule that matters: a project whose user type is **External** and whose publishing status is
**Testing** is issued a refresh token that expires **7 days after the user consents**, unless the app
asks only for `openid`, `email` and `profile`. We ask for Blogger and Search Console as well, so if
our project is in Testing then every consent we get has a seven-day fuse on it, and when the fuse
burns out every Google call in the app fails at once with `invalid_grant` while the app itself looks
healthy.

Whether our project is in Testing is the one thing this file cannot tell you from the code: the
publishing status is only visible in the console (Google Auth Platform -> Audience, or APIs & Services
-> OAuth consent screen), and it is the first thing to look at. Everything else here holds either
way.

There are two ways out, and only one of them is quick:

1. **Publish the app.** One setting, no review, and the seven-day rule stops applying.
2. **Move to a Personal-mode client.** No expiry at all and no warning screen, but it is a new OAuth
   client: a new client id and secret, a new consent, and a code change in the deployment's
   environment. Existing projects cannot be converted - Personal mode is only offered when the
   project is created.

## What has to be true for the token to stop dying

All five, together:

1. The OAuth consent screen's **publishing status is In production** (External user type), or the
   project's user type is **Personal**. Not Testing.
2. The account that publishes is the account that owns the blogs - `repallervishnu@gmail.com` - and
   it is listed as a test user if the app is still in Testing.
3. The consent covers **both** scopes we use: `.../auth/blogger` and `.../auth/webmasters`. A consent
   that grants only one of them signs in and then fails on the other.
4. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the Vercel environment are the same client the
   consent was given to, and `BASE_URL` still matches the redirect URI registered on that client
   (`https://blogsmith-app.vercel.app/auth/google/callback`).
5. The owner has not removed the app's access from their Google Account, and has not changed that
   account's password. Either revokes every refresh token for the client.

## The scopes we ask for

`server/config.js`, `google.scopes`:

| Scope | Why the app needs it | Google's classification |
| --- | --- | --- |
| `openid`, `email`, `profile` | who is signed in | non-sensitive |
| `https://www.googleapis.com/auth/blogger` | create and update posts, read the post list, pages | sensitive (user data) |
| `https://www.googleapis.com/auth/webmasters` | Search Console: sitemaps, URL inspection, the daily snapshot | sensitive (user data) |

Google decides the category and shows it in the console next to each scope. Because two of ours are
sensitive, an app used by the general public would need OAuth verification. Ours is used by one
person, which is the case the 100-user cap and the unverified screen exist for.

## Fix 1, the quick one: publish the app

In the Google Cloud console, with the project that holds the OAuth client selected:

1. Open **APIs & Services → OAuth consent screen**. In the newer console this page is called **Google
   Auth Platform**; either name leads to the same screens.
2. Open **Audience**. It shows the user type (External) and the publishing status (Testing).
3. If **Publish app** is greyed out, go to **Branding** and fill what it asks for: app name, user
   support email, developer contact email. Then come back.
4. Press **Publish app** and confirm. The status becomes **In production**.

What changes: the seven-day expiry no longer applies, so the token keeps working until something
revokes it. What does not change: until the app is verified, the consent screen shows Google's
"Google hasn't verified this app" warning, which the owner clicks through with **Advanced → Go to
<app> (unsafe)**, and new users are capped at 100 - irrelevant for one person. Publishing itself
submits nothing and needs no review; verification is a separate process, and Google says a project
"may be subject to verification before ... it may request authorization of sensitive or restricted
scopes", so if a sensitive scope is refused after publishing, that sentence is the reason and
verification is the path.

## Fix 2, the clean one: a Personal-mode client

Google's Personal mode is made for exactly this shape of app: one person, their own account.

- It limits authorisation to the single Google Account that created the project.
- It needs no OAuth verification and shows no unverified-app screen.
- It is **not subject to the 100-user cap or the 7-day test-user token expiry**.

The catch, from Google's own page: *"existing External or Internal apps cannot be switched to
Personal mode"*. So this means a new project, a new OAuth client, and then:

1. Create the project in Personal mode through the onboarding page, and create a web-application
   OAuth client in it.
2. Register the redirect URI `https://blogsmith-app.vercel.app/auth/google/callback`.
3. Enable the Blogger API v3 and the Search Console API on the new project.
4. Replace `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel, redeploy, then sign in once more.
5. Re-mint every desk token (see below): they carry the old refresh token.

## Failure modes, and what each one looks like

The app passes Google's own message through, so the error names the cause if you know the map.

| What the app says | What it means | What fixes it |
| --- | --- | --- |
| `token refresh failed: invalid_grant` | the refresh token is dead: Testing expiry, owner revoked access, password change, six months unused, or more than 100 refresh tokens issued for this client and user (the oldest are invalidated) | reconnect Google; then stop it recurring with Fix 1 or 2 |
| `invalid_client` | the client id or secret in the environment is not the one the token was issued to (usually a redeploy with different env) | put the right pair back, or consent again against the current pair |
| `redirect_uri_mismatch` | the redirect URI the app sends is not registered on the client - `BASE_URL` changed, or the client was created without it | register the exact URI |
| `access_denied` | the owner declined, or something blocks the app: Advanced Protection on the account, or a Workspace admin policy | unblock, or use an account that allows it |
| a screen saying Google has not verified the app | not an error: the unverified warning while the app is unverified | click Advanced, then Go to the app; or verify |
| `Request had insufficient authentication scopes` | consent was granted without `webmasters` or `blogger` | consent again, accepting both |

## What the app does with the token, in code

- The refresh token lives on the user row and is the single credential every Google call uses.
- `GET /auth/google` re-consents and replaces it. That is the Reconnect card's button.
- A desk token (`server/lib/session.js`, `createDeskToken`) **seals the refresh token inside
  itself**. Its thirty-day expiry is therefore only a ceiling: a desk token cannot outlive the Google
  token it was minted from, and when the owner reconnects, every desk token minted before that moment
  still carries the dead one and has to be minted again.
- `GET /api/blogs` is the cheapest call that proves the token works: 200 with a list means Google
  accepted it, 502 `invalid_grant` means it is dead. `/healthz` proves nothing here - it does not
  touch Google.

## Why this morning may not be the seven-day rule

The last consent we know of was on 19 December, after the previous revocation. Seven days from then
is 26 December, but the token was still publishing at 22:20 on 21 December and dead by 09:08 on 22
December. So for this particular failure the seven-day expiry is a suspect, not a verdict. The
candidates that fit a token dying mid-week, with the app publishing normally hours before:

- the owner removed the app's access from their Google Account (Security → Third-party apps), or
  changed that account's password;
- a second consent elsewhere issued a newer token, and the older one was invalidated;
- Google itself revoked it after a security signal on the account.

The way to tell them apart: Google Account → **Security → Your connections to third-party apps**
shows whether the app still holds access. If it is gone from that list, it was revoked from the
account side, and publishing the app will not prevent the next one - only the owner not revoking it
will.

## How to prove it is fixed

1. Sign in once through `/auth/google` (the Reconnect card).
2. `GET /api/blogs` returns 200 with the two blogs, not 502.
3. Mint a desk token for each blog and give it to the desk that uses it.
4. Watch it for longer than seven days: the real test is that the token still works on day eight.

## Sources

- Refresh-token expiry in Testing mode, and the `openid`/`email`/`profile` exception:
  https://developers.google.com/identity/protocols/oauth2
- Publishing status, the 100 test-user cap, Personal mode's exemptions:
  https://support.google.com/cloud/answer/15549945
- User types, including "existing External or Internal apps cannot be switched to Personal mode":
  https://support.google.com/cloud/answer/13464323
- Verification requirements for sensitive and restricted scopes:
  https://support.google.com/cloud/answer/9110914
- App states, verification and the unverified screen in production:
  https://developers.google.com/identity/protocols/oauth2/production-readiness/overview
