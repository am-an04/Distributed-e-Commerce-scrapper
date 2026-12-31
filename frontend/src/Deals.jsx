import { Heart, ShoppingCart, ExternalLink, Star, ImageOff } from 'lucide-react';
import { useState } from 'react';

const money = amount => amount.toLocaleString('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0});

function ProductImage({product}) {
  const [broken, setBroken] = useState(false);
  return product.image && !broken
    ? <img loading="lazy" src={product.image} alt={product.title} onError={() => setBroken(true)} />
    : <ImageOff size={32} color="#8590a5" aria-label="No product image"/>;
}

export default function Deals({items, saved, toggle, add, lowest}) {
  return <div className="catalog">
    {items.map(item => {
      const liked = saved.some(entry => entry.url === item.url);
      return <article className="deal" key={item.url}>
        <div className="visual">
          <ProductImage product={item}/>
          {lowest === item.price && <small>Lowest price</small>}
          <button aria-label={liked ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={liked} onClick={() => toggle(item)}>
            <Heart size={19} fill={liked ? 'currentColor' : 'none'}/>
          </button>
        </div>
        <div className="details">
          <div className="seller">{item.store}
            {item.rating > 0 && <span><Star size={13} fill="currentColor"/>{item.rating}</span>}
          </div>
          <h3><a href={item.url} rel="noopener noreferrer" target="_blank">{item.title}</a></h3>
          <div className="price"><b>{money(item.price)}</b>
            {item.originalPrice > item.price && <del>{money(item.originalPrice)}</del>}
            {item.discount > 0 && <small>{item.discount}% off</small>}
          </div>
          <div className="buy">
            <a className="primary" href={item.url} rel="noopener noreferrer" target="_blank">View deal <ExternalLink size={15}/></a>
            <button aria-label="Add to cart" title="Add to cart" onClick={() => add(item)}><ShoppingCart size={18}/></button>
          </div>
        </div>
      </article>;
    })}
  </div>;
}
