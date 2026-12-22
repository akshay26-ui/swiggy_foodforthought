import { createHash } from 'node:crypto';
import type { MealSlot, UserRole, VegNonVegSplit } from '@campuspulse/shared';

export const DEMO_PASSWORD = 'demo1234';
export const DEMO_CAMPUS = 'Rishihood University, Sonipat';

/**
 * Generates a deterministic UUID-shaped identifier from a seed key so
 * repeated seed runs always target the same primary keys and stay idempotent.
 */
export function makeSeedId(key: string): string {
  const hash = createHash('sha256').update(`campuspulse:${key}`).digest('hex');
  const timeLow = hash.slice(0, 8);
  const timeMid = hash.slice(8, 12);
  const timeHiAndVersion = `4${hash.slice(13, 16)}`;
  const variantNibble = (
    (parseInt(hash.slice(16, 17), 16) & 0x3) |
    0x8
  ).toString(16);
  const clockSeq = `${variantNibble}${hash.slice(17, 20)}`;
  const node = hash.slice(20, 32);
  return `${timeLow}-${timeMid}-${timeHiAndVersion}-${clockSeq}-${node}`;
}

export interface SeedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  campus: string;
}

export interface SeedMeal {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  price: number;
  isVeg: boolean;
  portion: string;
}

export interface SeedRestaurant {
  id: string;
  name: string;
  rating: string;
  capacity: number;
  isSimulated: true;
  meals: SeedMeal[];
}

export interface SeedEvent {
  id: string;
  organiserId: string;
  name: string;
  venue: string;
  eventDate: Date;
  status: 'DRAFT';
  config: {
    budgetPerPerson: number;
    expectedParticipants: number;
    targetParticipants: number;
    minThreshold: number;
    selectionDeadline: Date;
    autoOrderEnabled: boolean;
    vegNonvegSplit: VegNonVegSplit;
    deliveryTime: string;
    sponsorContribution: number;
  };
  mealSlot: {
    id: string;
    slot: MealSlot;
    deliveryTime: string;
  };
}

export interface SeedPantryGroup {
  id: string;
  name: string;
  ownerId: string;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    reorderPoint: number;
    unit: string;
  }>;
}

const STUDENT_NAMES = [
  'Rohan Sharma',
  'Priya Nair',
  'Karan Verma',
  'Ananya Iyer',
  'Siddharth Patel',
  'Neha Gupta',
  'Vikram Rao',
  'Sneha Joshi',
  'Aditya Kulkarni',
  'Meera Reddy',
  'Arjun Malhotra',
  'Divya Menon',
  'Rahul Bansal',
  'Kavya Deshmukh',
  'Nikhil Kapoor',
  'Tanvi Agarwal',
  'Harsh Jain',
  'Pooja Bhat',
  'Varun Saxena',
  'Riya Chatterjee',
  'Akash Tiwari',
  'Shreya Mishra',
  'Manish Yadav',
  'Ishita Sen',
  'Gaurav Sinha',
  'Nandini Bose',
  'Kunal Chopra',
  'Aishwarya Pillai',
  'Devansh Dubey',
  'Simran Kaur',
  'Pranav Hegde',
  'Aditi Khanna',
  'Tushar Arora',
  'Bhavna Krishnan',
  'Sagar Mehta',
  'Pallavi Gokhale',
  'Yash Srivastava',
  'Kritika Ghosh',
  'Mohit Pandey',
  'Sanya Thakur',
];

export const SEED_ORGANISER: SeedUser = {
  id: makeSeedId('user:organiser:1'),
  name: 'Aarav Mehta',
  email: 'organiser@campuspulse.demo',
  role: 'ORGANISER',
  campus: DEMO_CAMPUS,
};

export const SEED_CAPTAINS: SeedUser[] = [
  {
    id: makeSeedId('user:captain:1'),
    name: 'Kabir Nair',
    email: 'captain1@campuspulse.demo',
    role: 'CAPTAIN',
    campus: DEMO_CAMPUS,
  },
  {
    id: makeSeedId('user:captain:2'),
    name: 'Anjali Verma',
    email: 'captain2@campuspulse.demo',
    role: 'CAPTAIN',
    campus: DEMO_CAMPUS,
  },
];

export const SEED_ADMIN: SeedUser = {
  id: makeSeedId('user:admin:1'),
  name: 'CampusPulse Admin',
  email: 'admin@campuspulse.demo',
  role: 'ADMIN',
  campus: DEMO_CAMPUS,
};

export const SEED_PANTRY_MANAGER: SeedUser = {
  id: makeSeedId('user:pantry-manager:1'),
  name: 'Maya Rao (Pantry Manager)',
  email: 'pantry@campuspulse.demo',
  role: 'PANTRY_MANAGER',
  campus: DEMO_CAMPUS,
};

export const SEED_STUDENTS: SeedUser[] = STUDENT_NAMES.map((name, index) => {
  const num = String(index + 1).padStart(2, '0');
  return {
    id: makeSeedId(`user:student:${num}`),
    name,
    email: `student${num}@campuspulse.demo`,
    role: 'STUDENT',
    campus: DEMO_CAMPUS,
  };
});

export const SEED_USERS: SeedUser[] = [
  SEED_ORGANISER,
  ...SEED_CAPTAINS,
  SEED_PANTRY_MANAGER,
  SEED_ADMIN,
  ...SEED_STUDENTS,
];

function buildRestaurant(
  slug: string,
  name: string,
  rating: string,
  capacity: number,
  meals: Array<{
    key: string;
    name: string;
    description: string;
    price: number;
    isVeg: boolean;
    portion: string;
  }>,
): SeedRestaurant {
  const restaurantId = makeSeedId(`restaurant:${slug}`);
  return {
    id: restaurantId,
    name,
    rating,
    capacity,
    isSimulated: true,
    meals: meals.map((meal) => ({
      id: makeSeedId(`meal:${slug}:${meal.key}`),
      restaurantId,
      name: meal.name,
      description: meal.description,
      price: meal.price,
      isVeg: meal.isVeg,
      portion: meal.portion,
    })),
  };
}

export const SEED_RESTAURANTS: SeedRestaurant[] = [
  buildRestaurant('spice-courtyard', 'Spice Courtyard', '4.50', 250, [
    {
      key: 'paneer-thali',
      name: 'Paneer Thali',
      description: 'Paneer butter masala, dal tadka, jeera rice, and 3 rotis',
      price: 140,
      isVeg: true,
      portion: 'Regular (450g)',
    },
    {
      key: 'masala-dosa-combo',
      name: 'Masala Dosa Combo',
      description: 'Crisp masala dosa with sambar, coconut chutney, and drink',
      price: 130,
      isVeg: true,
      portion: 'Combo (1 dosa + 2 sides)',
    },
    {
      key: 'paneer-biryani-combo',
      name: 'Paneer Biryani Combo',
      description: 'Aromatic paneer biryani served with raita and gulab jamun',
      price: 170,
      isVeg: true,
      portion: 'Large (500g)',
    },
    {
      key: 'chicken-curry-bowl',
      name: 'Chicken Curry Bowl',
      description: 'Homestyle chicken curry paired with steamed basmati rice',
      price: 165,
      isVeg: false,
      portion: 'Regular (450g)',
    },
    {
      key: 'butter-chicken-thali',
      name: 'Butter Chicken Thali',
      description: 'Creamy butter chicken, 2 butter naan, salad, and papad',
      price: 180,
      isVeg: false,
      portion: 'Large (500g)',
    },
  ]),
  buildRestaurant('campus-tandoor', 'Campus Tandoor House', '4.30', 200, [
    {
      key: 'dal-makhani-combo',
      name: 'Dal Makhani Combo',
      description: 'Slow-cooked dal makhani with 2 tandoori rotis and onions',
      price: 135,
      isVeg: true,
      portion: 'Regular (400g)',
    },
    {
      key: 'kadai-paneer-bowl',
      name: 'Kadai Paneer Bowl',
      description: 'Spiced kadai paneer with bell peppers and jeera pulao',
      price: 155,
      isVeg: true,
      portion: 'Regular (420g)',
    },
    {
      key: 'veg-seekh-roll',
      name: 'Tandoori Veg Wrap Meal',
      description: 'Smoky veg seekh wrap with mint dip and masala fries',
      price: 125,
      isVeg: true,
      portion: 'Combo (1 wrap + fries)',
    },
    {
      key: 'chicken-tikka-bowl',
      name: 'Chicken Tikka Rice Bowl',
      description:
        'Chargrilled chicken tikka over herb rice with makhani sauce',
      price: 175,
      isVeg: false,
      portion: 'Large (480g)',
    },
    {
      key: 'egg-curry-thali',
      name: 'Masala Egg Curry Thali',
      description: 'Two-egg masala curry, steamed rice, 2 chapatis, and pickle',
      price: 145,
      isVeg: false,
      portion: 'Regular (450g)',
    },
  ]),
  buildRestaurant('south-express', 'South Express Kitchen', '4.60', 180, [
    {
      key: 'idli-vada-combo',
      name: 'Idli Vada Combo',
      description: '3 soft idlis, 1 medu vada, hot sambar, and dual chutneys',
      price: 120,
      isVeg: true,
      portion: 'Combo (4 pieces)',
    },
    {
      key: 'bisi-bele-bath',
      name: 'Bisi Bele Bath Box',
      description: 'Karnataka-style spiced lentil rice with boondi and raita',
      price: 130,
      isVeg: true,
      portion: 'Regular (400g)',
    },
    {
      key: 'uttapam-platter',
      name: 'Onion Uttapam Platter',
      description: 'Two thick uttapams topped with onions, chillies, and sides',
      price: 140,
      isVeg: true,
      portion: 'Regular (2 uttapams)',
    },
    {
      key: 'chettinad-chicken-rice',
      name: 'Chettinad Chicken Rice',
      description: 'Peppery Chettinad chicken gravy served with ghee rice',
      price: 160,
      isVeg: false,
      portion: 'Regular (450g)',
    },
    {
      key: 'malabar-egg-parotta',
      name: 'Malabar Egg Roast Combo',
      description: '2 flaky parottas with spiced Kerala egg roast gravy',
      price: 150,
      isVeg: false,
      portion: 'Combo (2 parottas)',
    },
  ]),
  buildRestaurant('biryani-junction', 'Biryani Junction', '4.40', 220, [
    {
      key: 'veg-dum-biryani',
      name: 'Subz Dum Biryani',
      description:
        'Slow-steamed vegetable biryani with mirchi ka salan & raita',
      price: 135,
      isVeg: true,
      portion: 'Regular (450g)',
    },
    {
      key: 'mushroom-biryani',
      name: 'Mushroom Masala Biryani',
      description: 'Spiced button mushroom biryani with cooling cucumber raita',
      price: 150,
      isVeg: true,
      portion: 'Regular (460g)',
    },
    {
      key: 'egg-dum-biryani',
      name: 'Egg Dum Biryani',
      description: 'Fragrant dum biryani with 2 boiled masala eggs and salan',
      price: 145,
      isVeg: false,
      portion: 'Regular (480g)',
    },
    {
      key: 'hyderabadi-chicken-biryani',
      name: 'Hyderabadi Chicken Biryani',
      description: 'Classic chicken dum biryani with raita and mirchi ka salan',
      price: 180,
      isVeg: false,
      portion: 'Large (520g)',
    },
    {
      key: 'chicken-keema-pulao',
      name: 'Chicken Keema Pulao',
      description: 'Minced spiced chicken cooked with long-grain basmati rice',
      price: 165,
      isVeg: false,
      portion: 'Regular (460g)',
    },
  ]),
  buildRestaurant('noodle-bowl-co', 'Noodle & Bowl Co.', '4.20', 160, [
    {
      key: 'hakka-noodles-manchurian',
      name: 'Veg Hakka Noodles Combo',
      description: 'Wok-tossed veg hakka noodles with dry veg manchurian',
      price: 125,
      isVeg: true,
      portion: 'Combo (420g)',
    },
    {
      key: 'chilli-paneer-rice',
      name: 'Chilli Paneer Fried Rice',
      description: 'Classic chilli paneer gravy served over veg fried rice',
      price: 155,
      isVeg: true,
      portion: 'Regular (450g)',
    },
    {
      key: 'schezwan-veg-bowl',
      name: 'Schezwan Veg Rice Bowl',
      description: 'Fiery schezwan rice tossed with crisp seasonal vegetables',
      price: 120,
      isVeg: true,
      portion: 'Regular (400g)',
    },
    {
      key: 'chilli-chicken-noodles',
      name: 'Chilli Chicken Noodle Box',
      description: 'Garlic noodles paired with spicy chilli chicken bites',
      price: 170,
      isVeg: false,
      portion: 'Large (480g)',
    },
    {
      key: 'chicken-fried-rice',
      name: 'Pepper Chicken Fried Rice',
      description: 'High-protein chicken fried rice with black pepper sauce',
      price: 160,
      isVeg: false,
      portion: 'Regular (450g)',
    },
  ]),
];

const hackNightId = makeSeedId('event:hacknight-2027');

export const SEED_EVENT: SeedEvent = {
  id: hackNightId,
  organiserId: SEED_ORGANISER.id,
  name: 'HackNight 2027',
  venue: 'North Gate Auditorium, Rishihood University',
  // 15 Feb 2027 20:45 IST (15:15 UTC)
  eventDate: new Date('2027-02-15T15:15:00.000Z'),
  status: 'DRAFT',
  config: {
    budgetPerPerson: 150,
    expectedParticipants: 150,
    targetParticipants: 150,
    minThreshold: 50,
    // 15 Feb 2027 19:00 IST (13:30 UTC)
    selectionDeadline: new Date('2027-02-15T13:30:00.000Z'),
    autoOrderEnabled: true,
    vegNonvegSplit: { veg: 90, nonVeg: 60 },
    deliveryTime: '20:45',
    sponsorContribution: 0,
  },
  mealSlot: {
    id: makeSeedId('meal-slot:hacknight-2027:dinner'),
    slot: 'DINNER',
    deliveryTime: '20:45',
  },
};

const hostelPantryId = makeSeedId('pantry-group:hostel-pantry');

export const SEED_PANTRY_GROUP: SeedPantryGroup = {
  id: hostelPantryId,
  name: 'Hostel Pantry',
  ownerId: SEED_ORGANISER.id,
  items: [
    {
      id: makeSeedId('pantry-item:hostel-pantry:maggi'),
      name: 'Maggi',
      quantity: 8,
      reorderPoint: 3,
      unit: 'packets',
    },
    {
      id: makeSeedId('pantry-item:hostel-pantry:milk'),
      name: 'Milk',
      quantity: 1,
      reorderPoint: 3,
      unit: 'litre',
    },
    {
      id: makeSeedId('pantry-item:hostel-pantry:biscuits'),
      name: 'Biscuits',
      quantity: 12,
      reorderPoint: 4,
      unit: 'packets',
    },
    {
      id: makeSeedId('pantry-item:hostel-pantry:water'),
      name: 'Water',
      quantity: 4,
      reorderPoint: 6,
      unit: 'bottles',
    },
  ],
};
