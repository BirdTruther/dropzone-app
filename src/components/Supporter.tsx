import { Heart } from 'lucide-react';

export default function Supporter() {
  return <span title="Supporter" aria-label="Supporter" role="img" style={{ color:'#ff9eb9', display:'inline-flex', marginLeft:5, verticalAlign:'middle' }}>
    <Heart size={14} fill="currentColor"/>
  </span>;
}
