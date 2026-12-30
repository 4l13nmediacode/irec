# iREC

See what your friends watch, and tell them what to watch next. It has sign-in, invite links,
search, watched and ratings, To watch, custom lists, suggestions (including private ones), and watch groups.

With no accounts connected, the site runs as a **demo** with made-up friends. Follow these steps to make it real.
Use a **new** Supabase project and a **new** Vercel project, so your trivia site isn't touched.

## 1. Database (Supabase)
1. Make a new project called `irec`.
2. Open **SQL Editor**, paste in everything from `supabase/schema.sql`, and press **Run**. Do this once.
   Then do the same with `supabase/2.0-groups.sql`.
3. Go to **Authentication > Sign In / Providers > Email** and turn **Confirm email** off.
   Supabase's built-in email is only meant for testing, so confirmation emails wouldn't reach your friends.
4. Find your **Project URL** and your **publishable key** (called the `anon` key in some projects) in the project's API settings.
   Never use the secret or `service_role` key in this app.

## 2. Movies and posters (TMDB)
Make a free account at themoviedb.org, then go to **Settings > API** and ask for a key for personal use.
Copy the long one, called **API Read Access Token**.

## 3. Put it online (GitHub and Vercel)
1. Make a new private GitHub repo called `irec` and upload everything in this folder.
2. In Vercel, choose **Add New > Project** and pick that repo. Vercel recognizes Vite by itself.
3. Under **Environment Variables**, add these three:

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | your Project URL |
| `VITE_SUPABASE_KEY` | your publishable (anon) key |
| `TMDB_TOKEN` | the TMDB token |

4. Press **Deploy**. If you add or change a value later, redeploy to make it count.

Then sign up on the live site, make an invite link on the Friends page, and text it to someone.

## Good to know
- **Forgot password doesn't exist yet.** It needs an email service connected to Supabase. Add one before inviting lots of people.
- **Anyone who finds the site can make an account**, but they see nothing until someone accepts them as a friend.
- **Invite links** work for 14 days and up to 25 people. Whoever opens one can become your friend.
- **If iREC ever makes money**, TMDB requires a paid agreement.

## For developers
`npm install`, then `npm run dev` for the demo. `vercel dev` also runs the movie search.
`npm test` checks the search. `tests/privacy.sql` and `tests/groups.sql` check the database rules on a throwaway Postgres (never run them on the real database).
