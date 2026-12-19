import Link from 'next/link';
import ChangelogButton from './ChangelogModal';

export default function Footer() {
  return (
    <footer className="site-footer">
      <nav aria-label="About Dropzone">
        <Link href="/privacy">Privacy Policy</Link>
        <Link href="/terms">Terms of Service</Link>
        <Link href="/data-deletion">Data Deletion</Link>
        <ChangelogButton/>
      </nav>
      <small>© {new Date().getFullYear()} Dropzone</small>
    </footer>
  );
}
