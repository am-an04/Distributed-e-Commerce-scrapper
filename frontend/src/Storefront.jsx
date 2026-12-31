import { ArrowUpRight, ArrowRight, TrendingUp, Headphones } from 'lucide-react';

const categories = [
  ['Mobiles', 3, 'Smartphone', '#f1effe'],
  ['Footwear', 1, 'Running shoes', '#fff2e9'],
  ['Watches', 2, 'Smart watch', '#eaf4fa'],
  ['Laptops', 4, 'Laptop', '#edf1fd'],
  ['Headphones', 0, 'Wireless headphones', '#fcf4e7'],
  ['Bags', 5, 'Handbag', '#fff0ed'],
  ['Beauty', 6, 'Skincare', '#fff0f5'],
  ['Speakers', 7, 'Bluetooth speaker', '#e4f6f4'],
  ['Furniture', 8, 'Lounge chair', '#eff5e8']
];

export default function Storefront({ search }) {
  return <>
    <section className="campaign">
      <div className="campaign-copy">
        <span><Headphones size={16}/> Audio spotlight</span>
        <h1>Find your sound.</h1>
        <p>Compare wireless headphones across stores.</p>
        <button className="primary" onClick={() => search('Wireless headphones')}>
          Shop headphones <ArrowRight size={18}/>
        </button>
      </div>
    </section>
    <section className="browse">
      <h2>Shop by category</h2>
      <div className="categories">
        {categories.map(([label, tile, term, color]) =>
          <button key={label} onClick={() => search(term)}>
            <span style={{backgroundColor: color}}>
              <i style={{backgroundPosition: `${(tile % 3)*50}% ${Math.floor(tile / 3)*50}%`}}/>
            </span>
            {label}
          </button>)}
      </div>
    </section>
    <section className="browse">
      <h2><TrendingUp size={23}/> Popular searches</h2>
      <div className="suggestions">
        {['Gaming laptop','Wireless earbuds','Cotton T-shirt','4K smart TV','Running shoes','iPhone','Perfume','Sports watch'].map(term =>
          <button key={term} onClick={() => search(term)}>{term}<ArrowUpRight size={15}/></button>)}
      </div>
    </section>
  </>;
}
