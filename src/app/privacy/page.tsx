import { contactLink } from '@/lib/contact';
export const dynamic = 'force-dynamic';

export default function Privacy() {
  return <div className="policy-page">
    <h1>Privacy Policy</h1>
    <p>Updated December 19, 2026 · Dropzone by BirdTruther</p>
    <h2>What we store</h2>
    <p>We store account and profile details, password hashes, group membership, posts, bookmarks, replies, reactions, reports and notification settings. We use session cookies for sign-in and browser storage for preferences. If you enable push, we store a subscription to send updates.</p>
    <h2>Who can see it</h2>
    <p>Groups are private by default. Members can see your profile, badge, email and posts. Owners can make groups public for anyone with an account to join. Anyone with an invitation can see the invite preview. Anyone with a share link can see that post and its media. Site admins can access content and review reports.</p>
    <h2>External services</h2>
    <p>We contact source sites for link previews and supported clip archives. External images, embeds and links may share your IP address with their providers. Our mail service receives your address to deliver password resets. Optional donations take you to the payment provider, which handles your payment details.</p>
    <h2>Usage and retention</h2>
    <p>We keep daily totals for signups, groups, invite joins, archived clips and donation clicks without individual browsing histories or third-party analytics. Temporary rate limits use keyed hashes of account, network or email identifiers. Posts and media have no automatic expiry. Removing a post may leave cached files or copies shared elsewhere.</p>
    <h2>Your choices</h2>
    <p>Manage notifications, edit your profile or delete your account in profile settings. For data requests or content removal, <a href={contactLink()}>contact BirdTruther</a>.</p>
  </div>;
}
