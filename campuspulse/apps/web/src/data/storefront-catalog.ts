export interface StorefrontRestaurant {
  slug: string;
  name: string;
  cuisines: string[];
  rating: number;
  deliveryMins: string;
  minMins: number;
  distanceKm: string;
  area: string;
  costForTwo: number;
  offer: string;
  vegOnly: boolean;
  groupOrderReady: boolean;
  image: string;
  featuredDishes: Array<{
    name: string;
    price: number;
    isVeg: boolean;
    description: string;
  }>;
}

export interface FoodCategory {
  label: string;
  query: string;
  image: string;
}

export interface InstamartTile {
  name: string;
  category: string;
  pack: string;
  price: number;
  mrp: number;
  eta: string;
  image: string;
}

export const STOREFRONT_CATEGORIES: FoodCategory[] = [
  { label: 'North Indian', query: 'Paneer', image: '/images/plate-curry.jpg' },
  { label: 'Pizzas', query: 'Pizza', image: '/images/plate-pizza.jpg' },
  { label: 'Biryani', query: 'Biryani', image: '/images/plate-biryani.jpg' },
  { label: 'Samosas', query: 'Samosa', image: '/images/plate-samosa.jpg' },
  { label: 'South Indian', query: 'Dosa', image: '/images/meal-dosa.jpg' },
  { label: 'Noodles', query: 'Noodles', image: '/images/instamart-noodles.jpg' },
  { label: 'Bowls', query: 'Bowl', image: '/images/plate-bowl.jpg' },
  { label: 'Chai & Snacks', query: 'Chai', image: '/images/instamart-chai.jpg' },
];

export const STOREFRONT_RESTAURANTS: StorefrontRestaurant[] = [
  {
    slug: 'spice-courtyard',
    name: 'Spice Courtyard',
    cuisines: ['North Indian', 'Thalis', 'Paneer'],
    rating: 4.5,
    deliveryMins: '20-25 mins',
    minMins: 20,
    distanceKm: '1.4 km',
    area: 'NH-44 Campus Strip',
    costForTwo: 300,
    offer: 'ITEMS AT ₹125',
    vegOnly: false,
    groupOrderReady: true,
    image: '/images/card-butter-paneer.jpg',
    featuredDishes: [
      { name: 'Paneer Thali', price: 140, isVeg: true, description: 'Paneer butter masala, dal tadka, jeera rice, and 3 rotis' },
      { name: 'Butter Paneer & Naan', price: 165, isVeg: true, description: 'Silky makhani gravy with char-grilled paneer cubes and butter naan' },
      { name: 'Paneer Biryani Combo', price: 170, isVeg: true, description: 'Aromatic paneer biryani served with raita and gulab jamun' },
      { name: 'Butter Chicken Thali', price: 180, isVeg: false, description: 'Creamy butter chicken, 2 butter naan, salad, and papad' },
    ],
  },
  {
    slug: 'hearth-oven-pizza',
    name: 'Hearth & Crust Pizza',
    cuisines: ['Pizzas', 'Italian', 'Garlic Bread'],
    rating: 4.6,
    deliveryMins: '25-30 mins',
    minMins: 25,
    distanceKm: '2.0 km',
    area: 'Atlas Road',
    costForTwo: 340,
    offer: 'FREE DELIVERY',
    vegOnly: true,
    groupOrderReady: true,
    image: '/images/card-pizza-rich.jpg',
    featuredDishes: [
      { name: 'Wood-Fired Margherita', price: 169, isVeg: true, description: 'Hand-stretched sourdough crust, San Marzano tomato sauce, basil & mozzarella' },
      { name: 'Farmhouse Paneer Pizza', price: 219, isVeg: true, description: 'Spiced paneer tikka, bell peppers, crisp onions, and jalapeños' },
      { name: 'Cheesy Garlic Bread', price: 129, isVeg: true, description: 'Toasted herb loaf stuffed with roasted garlic butter and cheese' },
    ],
  },
  {
    slug: 'biryani-junction',
    name: 'Biryani Junction',
    cuisines: ['Hyderabadi', 'Biryani', 'Mughlai'],
    rating: 4.4,
    deliveryMins: '22-28 mins',
    minMins: 22,
    distanceKm: '1.8 km',
    area: 'Murthal Link Road',
    costForTwo: 320,
    offer: 'BULK TIER ₹125',
    vegOnly: false,
    groupOrderReady: true,
    image: '/images/card-biryani-rich.jpg',
    featuredDishes: [
      { name: 'Subz Dum Biryani', price: 135, isVeg: true, description: 'Slow-steamed vegetable biryani with mirchi ka salan & raita' },
      { name: 'Mushroom Masala Biryani', price: 150, isVeg: true, description: 'Spiced button mushroom biryani with cooling cucumber raita' },
      { name: 'Egg Dum Biryani', price: 145, isVeg: false, description: 'Fragrant dum biryani with 2 boiled masala eggs and salan' },
      { name: 'Hyderabadi Chicken Biryani', price: 180, isVeg: false, description: 'Classic chicken dum biryani with raita and mirchi ka salan' },
    ],
  },
  {
    slug: 'campus-tandoor-house',
    name: 'Campus Tandoor House',
    cuisines: ['Bowls', 'Tandoor', 'Samosas'],
    rating: 4.3,
    deliveryMins: '18-24 mins',
    minMins: 18,
    distanceKm: '2.1 km',
    area: 'Kundli Gate Road',
    costForTwo: 280,
    offer: '₹50 OFF ABOVE ₹199',
    vegOnly: false,
    groupOrderReady: true,
    image: '/images/card-paneer-bowl.jpg',
    featuredDishes: [
      { name: 'Paneer Tikka Rice Bowl', price: 155, isVeg: true, description: 'Smoky grilled paneer tikka over saffron rice with mint chutney' },
      { name: 'Dal Makhani Combo', price: 135, isVeg: true, description: 'Slow-cooked dal makhani with 2 tandoori rotis and onions' },
      { name: 'Crispy Punjabi Samosa (2)', price: 48, isVeg: true, description: 'Flaky spiced potato pastry served with tamarind & mint chutneys' },
      { name: 'Chicken Tikka Rice Bowl', price: 175, isVeg: false, description: 'Chargrilled chicken tikka over herb rice with makhani sauce' },
    ],
  },
  {
    slug: 'south-express-kitchen',
    name: 'South Express Kitchen',
    cuisines: ['South Indian', 'Dosa', 'Tiffin'],
    rating: 4.6,
    deliveryMins: '15-20 mins',
    minMins: 15,
    distanceKm: '1.1 km',
    area: 'Rishihood Market',
    costForTwo: 240,
    offer: '20% OFF UPTO ₹60',
    vegOnly: false,
    groupOrderReady: true,
    image: '/images/meal-dosa.jpg',
    featuredDishes: [
      { name: 'Masala Dosa Combo', price: 130, isVeg: true, description: 'Crisp masala dosa with sambar, coconut chutney, and filter coffee' },
      { name: 'Idli Vada Combo', price: 120, isVeg: true, description: '3 soft idlis, 1 medu vada, hot sambar, and dual chutneys' },
      { name: 'Bisi Bele Bath Box', price: 130, isVeg: true, description: 'Karnataka-style spiced lentil rice with boondi and raita' },
      { name: 'Chettinad Chicken Rice', price: 160, isVeg: false, description: 'Peppery Chettinad chicken gravy served with ghee rice' },
    ],
  },
  {
    slug: 'noodle-bowl-co',
    name: 'Noodle & Bowl Co.',
    cuisines: ['Chinese', 'Noodles', 'Rice Bowls'],
    rating: 4.2,
    deliveryMins: '20-26 mins',
    minMins: 20,
    distanceKm: '1.6 km',
    area: 'Sector 14 Plaza',
    costForTwo: 260,
    offer: 'ITEMS AT ₹120',
    vegOnly: false,
    groupOrderReady: true,
    image: '/images/instamart-noodles.jpg',
    featuredDishes: [
      { name: 'Veg Hakka Noodles Combo', price: 125, isVeg: true, description: 'Wok-tossed veg hakka noodles with dry veg manchurian' },
      { name: 'Chilli Paneer Fried Rice', price: 155, isVeg: true, description: 'Classic chilli paneer gravy served over veg fried rice' },
      { name: 'Schezwan Veg Rice Bowl', price: 120, isVeg: true, description: 'Fiery schezwan rice tossed with crisp seasonal vegetables' },
    ],
  },
  {
    slug: 'chai-tiffin-point',
    name: 'Chai & Tiffin Point',
    cuisines: ['Beverages', 'Chai', 'Snacks'],
    rating: 4.7,
    deliveryMins: '15-20 mins',
    minMins: 15,
    distanceKm: '0.9 km',
    area: 'North Gate Lane',
    costForTwo: 180,
    offer: '₹40 OFF ABOVE ₹149',
    vegOnly: true,
    groupOrderReady: false,
    image: '/images/instamart-chai.jpg',
    featuredDishes: [
      { name: 'Kulhad Masala Chai Flask', price: 99, isVeg: true, description: 'Fresh cardamom-ginger chai flask serving 3 cups' },
      { name: 'Bun Maska & Chai Combo', price: 89, isVeg: true, description: 'Toasted sweet bun with whipped butter and spiced chai' },
    ],
  },
  {
    slug: 'sattvik-rasoi',
    name: 'Sattvik Rasoi',
    cuisines: ['Pure Veg', 'Jain', 'Homestyle'],
    rating: 4.5,
    deliveryMins: '22-27 mins',
    minMins: 22,
    distanceKm: '1.9 km',
    area: 'Sikka Colony',
    costForTwo: 250,
    offer: 'ITEMS AT ₹119',
    vegOnly: true,
    groupOrderReady: false,
    image: '/images/meal-jain.jpg',
    featuredDishes: [
      { name: 'Jain Yellow Dal Thali', price: 129, isVeg: true, description: 'No-onion no-garlic yellow dal, jeera rice, 3 phulkas, sabzi' },
      { name: 'Shahi Paneer Khichdi', price: 145, isVeg: true, description: 'Mild spiced paneer khichdi topped with fresh ghee & papad' },
    ],
  },
];

export const INSTAMART_CATALOG: InstamartTile[] = [
  { name: 'Instant Masala Noodles', category: 'Snacks', pack: 'Pack of 4', price: 56, mrp: 60, eta: '9 mins', image: '/images/instamart-noodles.jpg' },
  { name: 'Toned Fresh Milk', category: 'Dairy', pack: '1 L bottle', price: 54, mrp: 58, eta: '8 mins', image: '/images/instamart-milk.jpg' },
  { name: 'Digestive Biscuits', category: 'Snacks', pack: '250 g pack', price: 42, mrp: 50, eta: '9 mins', image: '/images/instamart-biscuits.jpg' },
  { name: 'Packaged Drinking Water', category: 'Beverages', pack: '6 × 1 L', price: 114, mrp: 120, eta: '10 mins', image: '/images/instamart-water.jpg' },
  { name: 'Fresh Farm Produce Box', category: 'Fruits & Veg', pack: '1.5 kg combo', price: 149, mrp: 190, eta: '11 mins', image: '/images/instamart-produce.jpg' },
  { name: 'Masala Chai & Sugar Kit', category: 'Breakfast', pack: '500 g set', price: 165, mrp: 185, eta: '10 mins', image: '/images/instamart-chai.jpg' },
];
