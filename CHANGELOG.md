# Changelog

## v1.02 - December 19, 2026
- Try a sample group and a playable clip from the new home page. Already signed in? You still go straight to your groups.
- Share supported Medal and Streamable clips alongside Facebook, TikTok and POV. Once archived, clips play from Dropzone without an expiry timer.
- Dropzone is free. Optional donations help BirdTruther cover hosting, and supporters can wear a heart beside their name.
- Forgot your password? Request a one-time link by email. It expires in 30 minutes.
- Flag a post or group for admin review. Updated terms and privacy pages explain sharing, storage and takedowns.
- Group and account storage limits and request limits help keep space available for everyone. Admins can see daily activity totals under Stats.

## v1.01 - December 19, 2026
- Facebook and TikTok drops now offer a retry or a link to the original when playback fails. We also improved playback for archived clips.
- Post text without a link and edit your own drops.
- Saved drops now sync across devices. Existing browser bookmarks move to your account when you visit the group.
- Upload a profile photo or use an image URL, and add a short bio. Broken images fall back to initials.
- Invitations show your sign-in status and give new visitors a way to sign up. The group sidebar refreshes across tabs.
- Group requests retry after a temporary gateway error. Reading What's New clears the dot across groups for that release.

## v1.00 - December 19, 2026
- Dropzone has a new look. Switch between groups, activity and your profile from the sidebar on desktop or the bottom bar on mobile.
- Share a link, photo or clip from the bottom of the feed. Add a note before you send it.
- See the two latest replies under each drop. Open the thread to read the rest or add your own.
- Search by person, title, note or URL. Filter a group by links, videos or images.
- Bookmark a drop to find it under Saved in that group. Bookmarks stay in this browser.
- The group directory, invitations, shared links, account settings and admin tools now match the feed.

## v0.99.4 - November 12, 2026
- Feed loads less at once — group feeds now load 25 posts at a time and append older posts as you scroll, instead of loading every post in the group on every load and every 15-second refresh
- Archived Facebook / TikTok / POV videos only start checking once they're near the viewport (about 1200px ahead, roughly the next 2 posts), so the next video is usually ready when you scroll to it without polling every video in the feed on page load
- Video status polling backs off (fast at first, then slower) and stops after about 2 minutes instead of 5, and all polling pauses while the tab is hidden
- Feed images now lazy-load instead of all downloading at once

## v0.99.3 - November 10, 2026
- TikTok video archiving — post a TikTok link and Dropzone downloads it with yt-dlp and transcodes it to standard MP4, just like Facebook videos, instead of loading TikTok's embed iframe (which TikTok was rate-limiting with 429s). Works for tiktok.com, vm.tiktok.com, vt.tiktok.com, and m.tiktok.com links, and plays in the group feed and on share links
- Better fallback when a video download is blocked — if Facebook, POV, or TikTok can't be downloaded (login-only, private, deleted, or rate-limited), the post now shows its link preview (thumbnail, title, and description) with a note and a manual retry, instead of spinning for up to 5 minutes and then showing only an error. A failed download now stops polling right away instead of retrying in a loop
- Configurable upload storage — MAX_UPLOAD_FILE_MB (default 100) and MAX_UPLOAD_TOTAL_GB (default 20) in .env now control the per-file and total upload limits, instead of hard-coded values. The Admin panel shows the current usage and max file size. Archived Facebook / POV / TikTok videos count toward the total, along with user uploads

## v0.99.2 - October 31, 2026
- Public share pages now show the original POV / Facebook link (like the logged-in feed does) with a "View original on POV ↗" link
- POV share pages no longer imply the Dropzone copy expires — the "· expires in X" text from POV's page is stripped from the displayed description, with a note that the original POV link expires after ~8h but the Dropzone backup is kept indefinitely

## v0.99.1 - October 31, 2026
- Fixed POV clips failing to play ("No video with supported format and MIME type found") and not embedding in Discord when viewed or scraped while the clip was still being transcoded — the file is now only served once it's fully written

## v0.99 - October 25, 2026
- POV clip archiving — post a povshare.cc link and Dropzone downloads it right away, so the clip survives POV's ~8 hour expiry
- Archived POV clips are transcoded to standard MP4, so they play in browsers and embed in Discord even when the original file doesn't
- POV clips now play in the group feed and on share links, just like Facebook videos

## v0.98 - September 21, 2026
- Rotated NextAuth, internal API, and VAPID push secrets
- Fixed push notifications silently breaking forever after a VAPID key rotation — devices with a stale subscription now detect the mismatch and silently re-subscribe instead of failing every send with no cleanup
- Added a one-time dismissible banner for existing push users confirming the automatic re-activation

## v0.97 - September 20, 2026
- Leave Group — members can now leave a group themselves; an owner leaving hands ownership to the next-longest member, or deletes the group if they're the last one in it
- Fixed a server error on video/media HEAD requests that was spamming logs and occasionally breaking Discord/iMessage link previews
- Closed a hardcoded fallback secret on the internal cleanup endpoint
- Removed a leftover JXR diagnostic endpoint

## v0.96 - August 7, 2026 
- Group invite links — share one link and friends join with a single tap
- Add members by name — group owners and admins can add people directly
- Public groups — browse and join open groups from the Groups page
- Short invite codes — easy to type when joining from another device

## v0.95 - August 7, 2026 
- Fixed comments — threads load and posting works again
- Fixed notifications — comment and reaction alerts now arrive as expected

## v0.93 - July 30, 2026 
- Docker Image added
- Full PWA support on IOS
- Fully restored link sharing embedding
- Possible correction to push notifications

## v0.92 - July 1, 2026
- Confirmed basic gif support 🎞️
- Added Copy/Paste - no need to upload. 

## v0.91 — May 26, 2026

### Share Links
- Images and videos shared via a Dropzone link now embed properly in Discord and iMessage
- Previously, shared images and videos would show a blank or broken preview when pasted into Discord or iMessage — this is now fixed
- All existing share links are fixed automatically — no need to re-share anything
- **Note:** If you already pasted a link into Discord before today, you may need to re-paste it to see the updated preview (Discord caches old previews)

### Image Uploads
- Fixed Windows HDR screenshots (.jxr files) failing to upload — these now convert correctly

---

## v0.90 — May 24, 2026

### Notifications
- Notification badge in the header now decreases immediately when you mark an individual notification as read — no longer requires "Mark all read" to clear the count
- Notification badge stays in sync across the app in real time

### Bug Fixes
- Fixed uploaded video progress bar and spinner using the wrong brand color

---

## v0.89.0 — May 17, 2026

### Facebook Video Embeds
- Facebook video links now embed directly in the feed via server-side `yt-dlp` download
- Supports all Facebook video URL formats: `/videos/`, `/reel/`, `/share/r/`, `/share/v/`, `fb.watch` short links
- **Click-to-load** — videos do not auto-download on page load; a "Load Facebook video" card is shown until the user taps it
- Download states: idle → loading spinner → native video player (or error fallback with retry)
- Videos are downloaded once and cached — subsequent views by any user are instant with no re-download
- ffmpeg re-encodes all output to **H.264 + AAC** for guaranteed browser-native playback (no plugins required)
- `-movflags +faststart` applied so video begins playing before the full file is served
- `ffprobe` validates every downloaded file is a real playable video before caching it
- Partial or corrupt cached files (under 100 KB or failing ffprobe) are automatically deleted and re-attempted
- Login-walled videos show a clear "This video requires a Facebook login" message instead of a generic error
- Fallback "View on Facebook ↗" link card shown on any unrecoverable error, with a ↻ Retry button
- `yt-dlp` and `ffmpeg` installed in the Docker runner stage via `apk`

### Storage & Persistence
- Uploaded files (manual uploads + Facebook videos) now persist across container restarts and rebuilds
- Switched from Docker named volume to a **host bind mount** (`./uploads`) so files live at a real path on the host
- Facebook videos and all user uploads survive `docker compose down` and `updatedropzone` without re-downloading
- `./uploads/` directory on the host serves as the single source of truth for all stored media

### Build Fixes
- Added `npx prisma generate` to the Dockerfile builder stage — fixes `PrismaClient` type errors when new models are added to `schema.prisma` without a rebuild
- `yt-dlp` command switched from shell string join to `execFileAsync` with an args array — fixes argument quoting issues that previously prevented ffmpeg post-processing from running

## v0.85.0 — May 12, 2026
- Added notification preferences — per-type Push and In-App toggles in Profile → Notifications
- Notification types: New drop, Reaction, Comment, Mention — each independently controllable
- Toggles save instantly with a subtle ✓ confirmation; opt-out model (all on by default for existing users)
- Added @mention support in comments — type @ to open a member autocomplete dropdown
- Mentions render as highlighted @name chips in submitted comments
- Mentioned users receive a dedicated `mention` notification (respects their mention prefs)
- Mentions are validated server-side — only actual group members can be mentioned
- Self-mentions silently ignored
- Added GET /api/user endpoint to load notification prefs
- Added GET /api/groups/[id]/members endpoint for mention autocomplete

## v0.8.0 — May 11, 2026
- Added comments on posts — each post now has a collapsible 💬 comment thread
- Comment authors, post authors, and group admins/owners can delete any comment
- Post authors receive an in-app notification when someone comments on their drop
- Comments display relative timestamps (e.g. "2 hours ago") with full date on hover via `<time>` element
- Extracted shared `timeAgo` utility (`src/lib/timeAgo.ts`) used across posts and comments
- Comment input supports Enter to send and Shift+Enter for newlines
- Optimistic UI — comment appears instantly while the request is in flight

## v0.7.0 — May 10, 2026
- Added Web Push notifications — users are now notified about new drops and reactions even when the app is closed
- Push opt-in toggle added to Profile → Notifications tab
- Push subscriptions stored per-device in the database (PushSubscription model)
- Notifications automatically trigger a push via VAPID/web-push when created
- Expired or revoked push subscriptions are automatically cleaned up (410 Gone handling)
- VAPID key placeholders added to `.env.example` with setup instructions
- Push notifications work on desktop browsers and Android Chrome; iOS 16.4+ supported when installed as PWA

## v0.6.0 — May 7, 2026
- Added share link feature — generate a public, tokenized share URL for any post
- Share links load a clean public preview page with the image, video, author info, and note
- Images and videos embedded via Open Graph meta tags — links embed natively in Discord
- Share page includes a "Join dropzone to see more →" CTA linking back to the app
- Share tokens are stored in the database and support optional expiry (currently indefinite)

## v0.5.0 — May 7, 2026
- Removed 7-day upload expiry — files are now kept indefinitely
- Added PWA support with `manifest.json` for install-to-home-screen
- Added full icon set (favicon, apple-touch-icon, android-chrome) using custom dropzone logo
- Updated header: lowercase 'dropzone' branding with new logo replacing paperclip icon
- Added `apple-mobile-web-app-capable` and `theme-color` meta tags for clean iOS standalone mode
- Added `updatedropzone` server script for one-command deployments
- Fixed mobile responsiveness verified on iPhone 17

## v0.4.0 — May 6, 2026
- Added profile picture avatars beside usernames in posts
- Improved TikTok embeds — clean player, no white background, no suggested videos
- Fixed TikTok short links (vm.tiktok.com) failing to load

## v0.3.0 — May 6, 2026
- TikTok videos now embed directly in the feed
- Added fallback link card when embed fails
- Support for vm.tiktok.com, vt.tiktok.com, and m.tiktok.com short links

## v0.2.0 — May 5, 2026
- Added file upload support (images and videos)
- Posts now show expiry countdown for uploaded files
- Added delete button on your own posts
- Reaction counts now display inline on emoji buttons

## v0.1.0 — May 4, 2026
- Initial launch of Dropzone
- Group creation and invite system
- Link dropping with Open Graph preview cards
- Embeds for YouTube, Spotify, Twitter/X, Twitch, Facebook
- Emoji reactions on posts
- Auto-refresh feed every 15 seconds
