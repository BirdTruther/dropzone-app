import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { ArrowRight, LockKeyhole, Heart, ArrowUpRight } from 'lucide-react';
import { authOptions } from '@/lib/auth';
import Demo from '@/components/Demo';
import { contactLink } from '@/lib/contact';
import './home.css';

export const dynamic = 'force-dynamic';

export function generateMetadata() {
  const url = new URL('/', process.env.NEXTAUTH_URL || 'http://localhost:3000');
  const image = new URL('/dropzone-social.jpg', url).href;
  const title = 'Dropzone — Private group chat for your squad';
  const description = 'Keep clips, links and replies together in a free private group. Play archived clips right in the chat, with no automatic expiry.';
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'Dropzone', url, title, description,
      images: [{ url: image, width: 1200, height: 630, alt: 'Dropzone — Your squad. Your clips. No expiry.' }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function Home() {
  if (await getServerSession(authOptions)) redirect('/groups');
  return <div className="home">
    <section className="pitch">
      <div>
        <span className="overline"><LockKeyhole size={15}/> Private group chat</span>
        <h1>Your squad.<br/>Your clips.<br/><em>No expiry.</em></h1>
        <p>Drop a link, share a clip, talk about it together. Keep the highlights and the replies in one place, even after the original clip disappears.</p>
        <a className="start" href="/login?mode=register">Start a free group <ArrowRight size={19}/></a>
        <small>Every feature is free. No card needed.</small>
      </div>
      <Demo/>
    </section>
    <section className="home-row">
      <h2>Still playable next season.</h2>
      <p><a href="https://support.medal.tv/support/solutions/articles/48001259493-expiring-links-clips">Medal Expiring Links</a> last 14 days. <a href="https://streamable.com/pricing">Streamable Free</a> keeps videos for 90. Dropzone puts no timer on posts, uploads or successfully archived clips. Ordinary links still depend on the original site.</p>
    </section>
    <section className="home-row">
      <h2><Heart size={22}/> Thanks, supporters!</h2>
      <div><p>Donations help BirdTruther cover storage and keep Dropzone free for everyone.</p>
      <a href="/donate">Support Dropzone <ArrowUpRight size={16}/></a></div>
    </section>
    <section className="home-row">
      <h2>For communities</h2>
      <div><p>Self-host for personal use or ask BirdTruther about managed hosting and a commercial license.</p>
      <a href={contactLink()}>Contact BirdTruther <ArrowUpRight size={16}/></a></div>
    </section>
  </div>;
}
