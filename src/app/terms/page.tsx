import { contactLink } from '@/lib/contact';
export const dynamic = 'force-dynamic';

export default function TermsPage() {
  return <div className="policy-page">
    <h1>Terms of Service</h1>
    <p>Updated December 19, 2026 · Dropzone by BirdTruther</p>
    <h2>Using Dropzone</h2>
    <p>Dropzone is free for people 13 and older. Keep your login and private invitations safe. Groups start private. Only share posts outside the group with permission.</p>
    <h2>Share responsibly</h2>
    <p>Share only content you have permission to post, store and share. Follow the rules of the original service. You keep your rights and allow us to host, convert and display your posts for the people you share with. Do not post illegal content, harassment, spam, malware or private information without consent.</p>
    <h2>Storage and moderation</h2>
    <p>Uploads and supported clip archives have no automatic expiry. Storage and request limits apply to everyone. Source sites can block access or remove a clip before it is archived. Keep your own backups. We may remove content or accounts for abuse.</p>
    <h2>Reports and takedowns</h2>
    <p>Use the flag on a group or post, or <a href={contactLink()}>contact BirdTruther</a> with the link, your contact details and the reason for removal. We review reports and honor valid takedown requests.</p>
    <h2>Optional support</h2>
    <p>Donations go through an external provider. Supporter badges are cosmetic. For managed hosting or commercial licensing, <a href={contactLink()}>contact BirdTruther</a>.</p>
  </div>;
}
