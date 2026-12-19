'use client';
import { useState } from 'react';
import { Lock, UserPlus, ArrowRight, CheckCircle2, Send } from 'lucide-react';

export default function Demo() {
  const [source, setSource] = useState('POV');
  const [invite, setInvite] = useState(false);
  const [posted, setPosted] = useState(true);
  return <section className="squad" aria-label="Sample group">
    <header><Lock size={15}/> Night Shift <small>Demo</small>
      <button onClick={() => setInvite(!invite)}><UserPlus size={16}/>{invite ? 'Back' : 'Invite'}</button>
    </header>
    {invite ? <div className="sample-invite">
      <span className="overline">Preview an invite</span>
      <h2>Join Night Shift</h2>
      <p>Send a private link to your squad. Friends can create a free account and join straight from the invite.</p>
      <code>/join/NIGHTSHIFT</code>
      <button onClick={() => setInvite(false)}>Join demo group <ArrowRight size={16}/></button>
    </div> : <>
      <div className="msg"><b>J</b><strong>Jet</strong><small>9:41 PM</small></div>
      <div className="clip">
        <p>Last second overtake 🏁</p>
        {posted ? <>
          <video controls playsInline poster="/night-run.jpg" preload="metadata" src="/night-run.mp4" aria-label="Silent arcade race, a last-second overtake"/>
          <div className="source"><CheckCircle2 size={15}/> {source} · Archived <button onClick={() => setPosted(false)}>Try a link</button></div>
          <div className="reply"><span>🔥 4</span> <strong>Nova</strong> that was CLOSE</div>
        </> : <div className="sample-invite">
          <p>Pick a sample link to turn it into a playable clip.</p>
          {['POV', 'TikTok', 'Facebook', 'Medal', 'Streamable'].map(site => <button key={site} onClick={() => {
            setSource(site); setPosted(true);
          }}>{site} · Night race <Send size={14}/></button>)}
        </div>}
      </div>
    </>}
    <footer>Paste a supported TikTok, Facebook, POV, Medal or Streamable clip to play it here.</footer>
  </section>;
}
