import { ImageOff } from 'lucide-react';
import { useState } from 'react';

function Photo({ sources, title, eager }) {
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  if (!sources[index]) return <span className="missing-photo" role="img" aria-label="Photo unavailable">
    <ImageOff size={24}/><span>Photo unavailable</span>
  </span>;
  return <>
    {!loaded && <span className="photo-loading" aria-hidden="true"/>}
    <img key={sources[index]} src={sources[index]} alt={title}
      className="max-h-full max-w-full object-contain" decoding="async"
      loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'}
      referrerPolicy="no-referrer" style={{opacity: loaded ? 1 : 0}}
      onLoad={event => {
        if (event.currentTarget.naturalWidth <= 2) setIndex(index + 1);
        else setLoaded(true);
      }}
      onError={() => setIndex(index + 1)} />
  </>;
}

export default function ProductImage({ product, eager = false }) {
  const sources = [...new Set([product.image, ...(product.imageAlternates || [])].filter(Boolean))];
  return <Photo key={JSON.stringify(sources)} sources={sources} title={product.title} eager={eager}/>;
}
