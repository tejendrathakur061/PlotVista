import propertyImage1 from '@/assets/img 1.avif';
import propertyImage2 from '@/assets/img 2.avif';
import propertyImage3 from '@/assets/img 3.avif';

export const properties = [
  {
    id: 1,
    title: 'The Malibu Cliff House',
    location: 'Malibu, California',
    price: '$4,250,000',
    beds: 5,
    baths: 4,
    area: 4200,
    tag: 'For Sale',
    intent: 'buy',
    image: propertyImage1,
  },
  {
    id: 2,
    title: 'Aspen Glass Retreat',
    location: 'Aspen, Colorado',
    price: '$3,180,000',
    beds: 4,
    baths: 3,
    area: 3600,
    tag: 'Featured',
    intent: 'buy',
    image: propertyImage2,
  },
  {
    id: 3,
    title: 'Lake Como Villa',
    location: 'Lake Como, Italy',
    price: '$6,900,000',
    beds: 6,
    baths: 5,
    area: 5800,
    tag: 'New',
    intent: 'buy',
    image: propertyImage3,
  },
];
