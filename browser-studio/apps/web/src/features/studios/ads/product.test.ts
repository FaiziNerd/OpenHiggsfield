import { expect, it } from 'vitest';
import { productsFromPage } from './fuobe/product.ts';

it('reads product lists, brands, prices and relative photos without running the page',()=>{
  const data = {'@graph':[{'@type':'Product',name:'Kiln',description:'<b>One</b> cup',brand:{name:'Clay Room'},
    offers:[{price:'15.00',priceCurrency:'EUR'}], image:[{url:'/kiln.png'},'javascript:alert(1)']},
    {'@type':'ProductGroup',name:'Glaze',offers:{lowPrice:0}}]};
  const html='<script type="application/ld+json">{broken</script><script type="application/ld+json">'+JSON.stringify(data)+'</script>';
  const drafts = productsFromPage(html,'https://shop.example.org/products');
  expect(drafts).toHaveLength(2);
  expect(drafts[0]).toMatchObject({name:'Kiln',brand:'Clay Room',description:'One cup',price:15,currency:'EUR',images:['https://shop.example.org/kiln.png']});
  expect(drafts[1]?.price).toBe(0);
});
it('falls back to visible metadata and decodes escaped copy while ignoring empty pages',()=>{
  const html='<title>Daily</title><meta property="og:title" content="Sun &amp; Rain"><meta name="theme-color" content="#dd2288"><meta property="og:image" content="/kit.jpg"><meta property="product:price:amount" content="12,99">';
  expect(productsFromPage(html)[0]).toMatchObject({name:'Sun & Rain',price:12.99,images:[],accent:'#dd2288',url:''});
  expect(productsFromPage('<h1>River vase</h1>')[0]?.name).toBe('River vase');
  expect(productsFromPage('<script>alert(1)</script>')).toEqual([]);
  expect(()=>productsFromPage(' '.repeat(2000001))).toThrow();
});

const page = (product: object) => productsFromPage('<title>Shop</title><script type="application/ld+json">'+JSON.stringify(product)+'</script>','https://shop.example.org/a')[0];
it('decodes names and brands and accepts a full schema.org type',()=>{
  expect(page({'@type':'https://schema.org/Product',name:'Salt &amp; Pepper 12&quot;',brand:{name:'Tom &amp; Co'}}))
    .toMatchObject({name:'Salt & Pepper 12"',brand:'Tom & Co'});
});
it.each([
  ['a price list',{priceSpecification:[{price:'12.50',priceCurrency:'EUR'}]},12.5,'EUR'],
  ['a sale',{priceSpecification:[{price:'20',priceCurrency:'EUR',priceType:'https://schema.org/ListPrice'},{price:'15',priceCurrency:'EUR'}]},15,'EUR'],
  ['a currency beside the list',{priceCurrency:'GBP',priceSpecification:{price:8}},8,'GBP'],
  ['a group of offers',{'@type':'AggregateOffer',offers:[{price:5,priceCurrency:'USD'}]},5,'USD'],
  ['a first offer with no price',[{availability:'OutOfStock'},{price:5,priceCurrency:'USD'}],5,'USD'],
  ['no price',{availability:'InStock',priceCurrency:'USD'},null,'USD'],
])('reads %s',(_,offers,price,currency)=>{
  expect(page({'@type':'Product',name:'Mug',offers})).toMatchObject({price,currency});
});
