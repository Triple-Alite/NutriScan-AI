import type { NutritionCatalogFood } from '../shared/types.ts';

const WEST_AFRICAN_REF = 'West African Food Composition Table (FAO / INFOODS)';
const USDA_REF = 'USDA FoodData Central Reference';

export const NUTRITION_CATALOG: NutritionCatalogFood[] = [
  {
    id: 'jollof-rice',
    name: 'Jollof Rice (Nigerian Style)',
    aliases: ['jollof', 'nigerian jollof rice', 'party jollof', 'smoky jollof'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 250,
    servingUnit: 'g',
    calories: 385,
    protein: 7.4,
    carbohydrates: 58.2,
    fat: 13.1,
    fibre: 2.6,
    sugar: 4.8,
    sodium: 590,
    saturatedFat: 2.4,
    vitaminsAndMinerals: [
      { name: 'Vitamin A', quantity: 145, unit: 'µg' },
      { name: 'Vitamin C', quantity: 14, unit: 'mg' },
      { name: 'Iron', quantity: 1.8, unit: 'mg' },
      { name: 'Potassium', quantity: 295, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Parboiled long-grain rice simmered in blended Roma tomatoes, red bell peppers (tatashe), Scotch bonnet, onions, stock, and vegetable oil.',
    preparationSummary: 'Braised / simmered in spiced tomato-pepper reduction',
    imageUrl: '/src/assets/images/scanner_demo_jollof_1796382185239.jpg',
  },
  {
    id: 'fried-rice-nigerian',
    name: 'Fried Rice (Nigerian Style)',
    aliases: ['nigerian fried rice', 'fried rice', 'vegetable fried rice'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 250,
    servingUnit: 'g',
    calories: 410,
    protein: 9.2,
    carbohydrates: 56.4,
    fat: 15.6,
    fibre: 3.1,
    sugar: 3.2,
    sodium: 640,
    saturatedFat: 3.1,
    vitaminsAndMinerals: [
      { name: 'Vitamin A', quantity: 210, unit: 'µg' },
      { name: 'Iron', quantity: 2.1, unit: 'mg' },
      { name: 'Potassium', quantity: 280, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Seasoned parboiled rice stir-fried with carrots, green peas, sweet corn, spring onions, curry, thyme, and optional diced liver or shrimp.',
    preparationSummary: 'Stir-fried in stock and vegetable oil with mixed vegetables',
  },
  {
    id: 'egusi-soup',
    name: 'Egusi Soup (Melon Seed & Spinach)',
    aliases: ['egusi', 'melon seed soup', 'egusi and vegetable'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 240,
    servingUnit: 'g',
    calories: 445,
    protein: 21.5,
    carbohydrates: 11.4,
    fat: 35.8,
    fibre: 4.9,
    sugar: 2.8,
    sodium: 620,
    saturatedFat: 9.2,
    vitaminsAndMinerals: [
      { name: 'Vitamin A', quantity: 390, unit: 'µg' },
      { name: 'Calcium', quantity: 148, unit: 'mg' },
      { name: 'Iron', quantity: 4.2, unit: 'mg' },
      { name: 'Zinc', quantity: 2.9, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Protein- and lipid-rich ground melon seeds simmered with palm oil, leafy greens (ugwu or spinach), crayfish, and assorted meat or fish.',
    preparationSummary: 'Simmered melon seed emulsion with red palm oil and leafy greens',
    imageUrl: '/src/assets/images/explorer_nigerian_egusi_1796382186528.jpg',
  },
  {
    id: 'amala-and-ewedu',
    name: 'Amala and Ewedu Soup',
    aliases: ['amala', 'ewedu', 'amala and ewedu', 'amala & ewedu', 'gbegiri'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 380,
    servingUnit: 'g',
    calories: 430,
    protein: 11.8,
    carbohydrates: 82.0,
    fat: 6.4,
    fibre: 7.2,
    sugar: 2.1,
    sodium: 480,
    saturatedFat: 1.5,
    vitaminsAndMinerals: [
      { name: 'Vitamin C', quantity: 28, unit: 'mg' },
      { name: 'Calcium', quantity: 165, unit: 'mg' },
      { name: 'Iron', quantity: 4.8, unit: 'mg' },
      { name: 'Potassium', quantity: 610, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Yam flour swallow (amala) paired with jute mallow leaf soup (ewedu), typically served alongside pepper stew or gbegiri.',
    preparationSummary: 'Steamed reconstituted yam flour swallow with whisked jute leaves',
  },
  {
    id: 'pounded-yam',
    name: 'Pounded Yam (Iyan)',
    aliases: ['pounded yam', 'iyan', 'yam swallow'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 280,
    servingUnit: 'g',
    calories: 330,
    protein: 4.3,
    carbohydrates: 77.6,
    fat: 0.5,
    fibre: 4.6,
    sugar: 1.4,
    sodium: 25,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 980, unit: 'mg' },
      { name: 'Vitamin C', quantity: 19, unit: 'mg' },
      { name: 'Vitamin B6', quantity: 0.45, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Boiled white yam pounded into a smooth, elastic staple paired with Nigerian soups such as egusi, okra, or efo riro.',
    preparationSummary: 'Boiled and pounded white yam tuber without added oil',
    imageUrl: '/src/assets/images/explorer_nigerian_egusi_1796382186528.jpg',
  },
  {
    id: 'moi-moi',
    name: 'Moi Moi (Steamed Bean Pudding)',
    aliases: ['moi moi', 'moin moin', 'steamed bean pudding'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 180,
    servingUnit: 'g',
    calories: 255,
    protein: 14.2,
    carbohydrates: 26.8,
    fat: 9.8,
    fibre: 5.8,
    sugar: 2.9,
    sodium: 390,
    saturatedFat: 1.9,
    vitaminsAndMinerals: [
      { name: 'Folate', quantity: 142, unit: 'µg' },
      { name: 'Iron', quantity: 3.1, unit: 'mg' },
      { name: 'Magnesium', quantity: 68, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Savory steamed pudding made from peeled black-eyed peas or brown beans blended with red bell pepper, onions, and light oil.',
    preparationSummary: 'Steamed in leaves or ramekins; nutrient-dense plant protein',
    imageUrl: '/src/assets/images/about_wellness_bowl_1796382187011.jpg',
  },
  {
    id: 'akara',
    name: 'Akara (Fried Bean Cakes)',
    aliases: ['akara', 'kosai', 'bean fritters'],
    category: 'snack',
    region: 'Nigerian & West African',
    servingSize: 120,
    servingUnit: 'g',
    calories: 285,
    protein: 11.4,
    carbohydrates: 24.0,
    fat: 16.2,
    fibre: 4.5,
    sugar: 2.1,
    sodium: 310,
    saturatedFat: 2.8,
    vitaminsAndMinerals: [
      { name: 'Folate', quantity: 115, unit: 'µg' },
      { name: 'Iron', quantity: 2.6, unit: 'mg' },
      { name: 'Potassium', quantity: 340, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Whipped, peeled cowpea batter seasoned with onion and pepper, deep-fried until crisp outside and airy inside.',
    preparationSummary: 'Deep-fried whipped bean batter',
  },
  {
    id: 'beans-and-plantain',
    name: 'Beans and Fried Plantain (Ewa & Dodo)',
    aliases: ['beans and plantain', 'ewa riro and dodo', 'ewa agoyin', 'beans and dodo'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 320,
    servingUnit: 'g',
    calories: 515,
    protein: 17.8,
    carbohydrates: 79.4,
    fat: 14.5,
    fibre: 12.6,
    sugar: 14.2,
    sodium: 440,
    saturatedFat: 3.6,
    vitaminsAndMinerals: [
      { name: 'Iron', quantity: 4.5, unit: 'mg' },
      { name: 'Potassium', quantity: 820, unit: 'mg' },
      { name: 'Folate', quantity: 195, unit: 'µg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Stewed honey beans (oloyin) rich in soluble fibre and plant protein served with pan-fried ripe sweet plantains.',
    preparationSummary: 'Stewed legumes paired with pan-fried ripe plantains',
  },
  {
    id: 'suya',
    name: 'Beef Suya (Spiced Peanut Skewers)',
    aliases: ['suya', 'beef suya', 'chicken suya', 'tsire'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 150,
    servingUnit: 'g',
    calories: 365,
    protein: 31.2,
    carbohydrates: 8.6,
    fat: 22.8,
    fibre: 2.1,
    sugar: 1.8,
    sodium: 540,
    saturatedFat: 6.4,
    vitaminsAndMinerals: [
      { name: 'Iron', quantity: 3.4, unit: 'mg' },
      { name: 'Zinc', quantity: 5.8, unit: 'mg' },
      { name: 'Niacin', quantity: 7.5, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Thinly sliced lean beef coated in roasted groundnut spice blend (yaji) with ginger, garlic, and cayenne, grilled over open embers.',
    preparationSummary: 'Char-grilled with roasted peanut yaji rub',
  },
  {
    id: 'yam-porridge',
    name: 'Yam Porridge (Asaro)',
    aliases: ['yam porridge', 'asaro', 'yam pottage'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 300,
    servingUnit: 'g',
    calories: 415,
    protein: 7.8,
    carbohydrates: 72.5,
    fat: 11.2,
    fibre: 5.8,
    sugar: 4.5,
    sodium: 520,
    saturatedFat: 4.2,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 890, unit: 'mg' },
      { name: 'Vitamin A', quantity: 260, unit: 'µg' },
      { name: 'Vitamin C', quantity: 21, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'White yam cubes simmered in tomato-pepper base, red palm oil, smoked fish, and leafy greens until creamy.',
    preparationSummary: 'One-pot simmered and lightly mashed yam stew',
  },
  {
    id: 'garri-and-soup',
    name: 'Garri (Eba) and Vegetable Soup',
    aliases: ['garri', 'eba', 'garri and soup', 'eba and okra', 'eba and efo riro'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 380,
    servingUnit: 'g',
    calories: 495,
    protein: 14.5,
    carbohydrates: 84.0,
    fat: 12.0,
    fibre: 6.1,
    sugar: 3.1,
    sodium: 560,
    saturatedFat: 3.8,
    vitaminsAndMinerals: [
      { name: 'Vitamin A', quantity: 310, unit: 'µg' },
      { name: 'Calcium', quantity: 135, unit: 'mg' },
      { name: 'Iron', quantity: 3.3, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Roasted fermented cassava granules (garri) steeped in hot water to form eba, accompanied by vegetable or okra soup.',
    preparationSummary: 'Fermented cassava swallow with simmered green soup',
  },
  {
    id: 'fufu-cassava',
    name: 'Fufu (Fermented Cassava Swallow)',
    aliases: ['fufu', 'cassava fufu', 'akpu', 'loi loi'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 280,
    servingUnit: 'g',
    calories: 365,
    protein: 1.6,
    carbohydrates: 88.2,
    fat: 0.4,
    fibre: 3.4,
    sugar: 1.8,
    sodium: 18,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 420, unit: 'mg' },
      { name: 'Vitamin C', quantity: 12, unit: 'mg' },
      { name: 'Calcium', quantity: 36, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Smooth pounded fermented cassava dough traditionally paired with ogbono, egusi, or banga soup.',
    preparationSummary: 'Boiled and pounded fermented cassava paste',
  },
  {
    id: 'eba-garri',
    name: 'Eba (Garri Swallow Only)',
    aliases: ['eba', 'yellow eba', 'white eba', 'garri swallow'],
    category: 'ingredient',
    region: 'Nigerian & West African',
    servingSize: 260,
    servingUnit: 'g',
    calories: 350,
    protein: 1.3,
    carbohydrates: 84.5,
    fat: 0.6,
    fibre: 3.1,
    sugar: 1.2,
    sodium: 14,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Calcium', quantity: 44, unit: 'mg' },
      { name: 'Iron', quantity: 1.9, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Steeped cassava flakes (white or red-palm-oil-tinted yellow garri) forming a dense carbohydrate swallow.',
    preparationSummary: 'Hydrated roasted cassava granules',
  },
  {
    id: 'ogbono-soup',
    name: 'Ogbono Soup (Wild Mango Seed)',
    aliases: ['ogbono', 'ogbono soup', 'draw soup', 'apon'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 240,
    servingUnit: 'g',
    calories: 420,
    protein: 18.2,
    carbohydrates: 12.6,
    fat: 33.4,
    fibre: 4.4,
    sugar: 2.0,
    sodium: 580,
    saturatedFat: 11.5,
    vitaminsAndMinerals: [
      { name: 'Vitamin A', quantity: 340, unit: 'µg' },
      { name: 'Calcium', quantity: 132, unit: 'mg' },
      { name: 'Iron', quantity: 3.6, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Ground African wild mango seeds (Irvingia gabonensis) simmered with palm oil, leafy greens, okra, and meat or fish.',
    preparationSummary: 'Simmered mucilaginous seed soup with palm oil and greens',
  },
  {
    id: 'efo-riro',
    name: 'Efo Riro (Nigerian Spinach Stew)',
    aliases: ['efo riro', 'efo', 'spinach stew', 'vegetable soup'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 240,
    servingUnit: 'g',
    calories: 325,
    protein: 19.4,
    carbohydrates: 10.2,
    fat: 23.1,
    fibre: 5.4,
    sugar: 4.1,
    sodium: 540,
    saturatedFat: 6.8,
    vitaminsAndMinerals: [
      { name: 'Vitamin A', quantity: 580, unit: 'µg' },
      { name: 'Iron', quantity: 5.1, unit: 'mg' },
      { name: 'Vitamin C', quantity: 32, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Amaranth or spinach greens braised in red bell pepper, locust beans (iru), palm oil, and smoked fish or lean meat.',
    preparationSummary: 'Braised leafy greens in pepper-locust bean reduction',
  },
  {
    id: 'ofada-rice-ayamase',
    name: 'Ofada Rice & Ayamase Sauce',
    aliases: ['ofada rice', 'ofada', 'ayamase', 'designer stew'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 300,
    servingUnit: 'g',
    calories: 510,
    protein: 16.5,
    carbohydrates: 58.0,
    fat: 23.4,
    fibre: 3.9,
    sugar: 3.5,
    sodium: 610,
    saturatedFat: 7.1,
    vitaminsAndMinerals: [
      { name: 'Magnesium', quantity: 74, unit: 'mg' },
      { name: 'Iron', quantity: 2.6, unit: 'mg' },
      { name: 'Vitamin B6', quantity: 0.38, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Unpolished heritage Nigerian brown rice served with green bell pepper and locust bean (iru) sauce.',
    preparationSummary: 'Boiled heritage whole-grain rice with simmered green pepper sauce',
  },
  {
    id: 'pepper-soup',
    name: 'Nigerian Pepper Soup (Fish / Lean Meat)',
    aliases: ['pepper soup', 'catfish pepper soup', 'goat meat pepper soup'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 300,
    servingUnit: 'g',
    calories: 215,
    protein: 26.8,
    carbohydrates: 4.2,
    fat: 9.8,
    fibre: 1.1,
    sugar: 1.0,
    sodium: 590,
    saturatedFat: 2.9,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 460, unit: 'mg' },
      { name: 'Selenium', quantity: 32, unit: 'µg' },
      { name: 'Iron', quantity: 2.2, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Light aromatic broth spiced with uda, uziza, calabash nutmeg (ehuru), and fresh fish or lean goat meat without added palm oil.',
    preparationSummary: 'Water-based spiced broth simmered gently',
  },
  {
    id: 'pap-akamu',
    name: 'Pap / Ogi / Akamu (Fermented Corn Porridge)',
    aliases: ['pap', 'ogi', 'akamu', 'koko'],
    category: 'meal',
    region: 'Nigerian & West African',
    servingSize: 250,
    servingUnit: 'ml',
    calories: 148,
    protein: 2.4,
    carbohydrates: 32.5,
    fat: 0.8,
    fibre: 1.2,
    sugar: 1.5,
    sodium: 8,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Folate', quantity: 24, unit: 'µg' },
      { name: 'Magnesium', quantity: 26, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Smooth fermented maize porridge commonly paired with akara or moi moi for breakfast (values prior to added sugar or milk).',
    preparationSummary: 'Whisked fermented maize starch in boiling water',
  },
  {
    id: 'roasted-plantain-bole',
    name: 'Roasted Plantain (Bole)',
    aliases: ['bole', 'boli', 'roasted plantain'],
    category: 'snack',
    region: 'Nigerian & West African',
    servingSize: 150,
    servingUnit: 'g',
    calories: 192,
    protein: 1.9,
    carbohydrates: 48.0,
    fat: 0.5,
    fibre: 3.4,
    sugar: 21.0,
    sodium: 6,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 685, unit: 'mg' },
      { name: 'Vitamin C', quantity: 21, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Char-roasted ripe or semi-ripe plantain cooked without frying oil, offering potassium and complex carbohydrates.',
    preparationSummary: 'Dry charcoal or oven roasted without added oil',
  },
  {
    id: 'fried-plantain',
    name: 'Fried Ripe Plantain (Dodo)',
    aliases: ['plantain', 'dodo', 'fried plantain', 'sweet plantain'],
    category: 'ingredient',
    region: 'Nigerian & West African',
    servingSize: 120,
    servingUnit: 'g',
    calories: 245,
    protein: 1.4,
    carbohydrates: 41.2,
    fat: 9.6,
    fibre: 2.8,
    sugar: 18.4,
    sodium: 12,
    saturatedFat: 1.5,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 490, unit: 'mg' },
      { name: 'Vitamin C', quantity: 16, unit: 'mg' },
      { name: 'Vitamin B6', quantity: 0.31, unit: 'mg' },
    ],
    source: WEST_AFRICAN_REF,
    description:
      'Sliced ripe yellow plantains shallow-fried in vegetable oil until caramelized.',
    preparationSummary: 'Shallow-fried ripe plantain slices',
  },
  {
    id: 'mango',
    name: 'Mango (Fresh Ripe)',
    aliases: ['mango', 'fresh mango', 'mangoes'],
    category: 'fruit',
    region: 'Nigerian & West African',
    servingSize: 165,
    servingUnit: 'g',
    calories: 99,
    protein: 1.4,
    carbohydrates: 24.7,
    fat: 0.6,
    fibre: 2.6,
    sugar: 22.5,
    sodium: 2,
    saturatedFat: 0.2,
    vitaminsAndMinerals: [
      { name: 'Vitamin C', quantity: 60.1, unit: 'mg' },
      { name: 'Vitamin A', quantity: 89, unit: 'µg' },
      { name: 'Folate', quantity: 71, unit: 'µg' },
      { name: 'Potassium', quantity: 277, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Whole sliced ripe mango, rich in vitamin C, beta-carotene, and hydrating natural fruit sugars.',
    preparationSummary: 'Raw fresh fruit (1 cup cubed)',
    imageUrl: '/src/assets/images/explorer_tropical_fruits_1796382187246.jpg',
  },
  {
    id: 'watermelon',
    name: 'Watermelon (Fresh)',
    aliases: ['watermelon', 'melon slices'],
    category: 'fruit',
    region: 'International',
    servingSize: 200,
    servingUnit: 'g',
    calories: 60,
    protein: 1.2,
    carbohydrates: 15.1,
    fat: 0.3,
    fibre: 0.8,
    sugar: 12.4,
    sodium: 2,
    saturatedFat: 0.0,
    vitaminsAndMinerals: [
      { name: 'Vitamin C', quantity: 16.2, unit: 'mg' },
      { name: 'Vitamin A', quantity: 56, unit: 'µg' },
      { name: 'Potassium', quantity: 224, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'High-water-content tropical fruit providing hydration, lycopene, and light natural carbohydrates.',
    preparationSummary: 'Raw fresh wedges',
    imageUrl: '/src/assets/images/explorer_tropical_fruits_1796382187246.jpg',
  },
  {
    id: 'pawpaw',
    name: 'Pawpaw / Papaya (Fresh)',
    aliases: ['pawpaw', 'papaya', 'fresh pawpaw'],
    category: 'fruit',
    region: 'Nigerian & West African',
    servingSize: 160,
    servingUnit: 'g',
    calories: 69,
    protein: 0.8,
    carbohydrates: 17.3,
    fat: 0.4,
    fibre: 2.7,
    sugar: 12.5,
    sodium: 13,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Vitamin C', quantity: 97.4, unit: 'mg' },
      { name: 'Folate', quantity: 59, unit: 'µg' },
      { name: 'Potassium', quantity: 291, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Vibrant orange tropical papaya rich in vitamin C, digestive enzymes (papain), and dietary fibre.',
    preparationSummary: 'Raw fresh sliced fruit',
    imageUrl: '/src/assets/images/explorer_tropical_fruits_1796382187246.jpg',
  },
  {
    id: 'banana',
    name: 'Banana (Medium Ripe)',
    aliases: ['banana', 'bananas'],
    category: 'fruit',
    region: 'International',
    servingSize: 118,
    servingUnit: 'g',
    calories: 105,
    protein: 1.3,
    carbohydrates: 27.0,
    fat: 0.4,
    fibre: 3.1,
    sugar: 14.4,
    sodium: 1,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 422, unit: 'mg' },
      { name: 'Vitamin B6', quantity: 0.43, unit: 'mg' },
      { name: 'Vitamin C', quantity: 10.3, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Convenient whole fruit offering potassium, vitamin B6, and steady carbohydrate energy.',
    preparationSummary: 'Raw peeled whole fruit',
    imageUrl: '/src/assets/images/explorer_tropical_fruits_1796382187246.jpg',
  },
  {
    id: 'orange',
    name: 'Sweet Orange (Fresh)',
    aliases: ['orange', 'oranges', 'citrus'],
    category: 'fruit',
    region: 'International',
    servingSize: 131,
    servingUnit: 'g',
    calories: 62,
    protein: 1.2,
    carbohydrates: 15.4,
    fat: 0.2,
    fibre: 3.1,
    sugar: 12.2,
    sodium: 0,
    saturatedFat: 0.0,
    vitaminsAndMinerals: [
      { name: 'Vitamin C', quantity: 69.7, unit: 'mg' },
      { name: 'Folate', quantity: 39, unit: 'µg' },
      { name: 'Calcium', quantity: 52, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Fresh citrus fruit delivering bioavailable vitamin C, soluble pectin fibre, and potassium.',
    preparationSummary: 'Raw peeled segments',
  },
  {
    id: 'avocado',
    name: 'Avocado (Fresh Sliced)',
    aliases: ['avocado', 'butter pear', 'pear'],
    category: 'fruit',
    region: 'International',
    servingSize: 100,
    servingUnit: 'g',
    calories: 160,
    protein: 2.0,
    carbohydrates: 8.5,
    fat: 14.7,
    fibre: 6.7,
    sugar: 0.7,
    sodium: 7,
    saturatedFat: 2.1,
    vitaminsAndMinerals: [
      { name: 'Potassium', quantity: 485, unit: 'mg' },
      { name: 'Folate', quantity: 81, unit: 'µg' },
      { name: 'Vitamin E', quantity: 2.1, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Creamy fruit abundant in heart-supportive monounsaturated fats, potassium, and dietary fibre.',
    preparationSummary: 'Raw sliced fresh avocado',
  },
  {
    id: 'spinach-steamed',
    name: 'Steamed Leafy Greens (Spinach / Efo)',
    aliases: ['spinach', 'efo', 'ugwu', 'leafy greens', 'steamed greens', 'kale'],
    category: 'vegetable',
    region: 'International',
    servingSize: 100,
    servingUnit: 'g',
    calories: 23,
    protein: 3.0,
    carbohydrates: 3.8,
    fat: 0.3,
    fibre: 2.4,
    sugar: 0.4,
    sodium: 70,
    saturatedFat: 0.0,
    vitaminsAndMinerals: [
      { name: 'Vitamin A', quantity: 524, unit: 'µg' },
      { name: 'Iron', quantity: 3.6, unit: 'mg' },
      { name: 'Calcium', quantity: 136, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Nutrient-dense dark green leaves offering iron, folate, vitamin K, and antioxidants with minimal calories.',
    preparationSummary: 'Lightly steamed without heavy oil',
  },
  {
    id: 'tomato-cucumber-salad',
    name: 'Fresh Tomato & Cucumber Salad',
    aliases: ['salad', 'cucumber tomato salad', 'fresh salad', 'vegetable salad'],
    category: 'vegetable',
    region: 'International',
    servingSize: 140,
    servingUnit: 'g',
    calories: 32,
    protein: 1.3,
    carbohydrates: 6.4,
    fat: 0.4,
    fibre: 1.8,
    sugar: 3.8,
    sodium: 18,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Vitamin C', quantity: 18.5, unit: 'mg' },
      { name: 'Potassium', quantity: 285, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Crisp raw cucumbers, cherry tomatoes, and red onion providing hydration and fresh micronutrients.',
    preparationSummary: 'Raw tossed vegetables without creamy dressing',
  },
  {
    id: 'okra-fresh',
    name: 'Okra (Cooked / Okro)',
    aliases: ['okra', 'okro', 'okro soup', 'ladies fingers'],
    category: 'vegetable',
    region: 'Nigerian & West African',
    servingSize: 120,
    servingUnit: 'g',
    calories: 40,
    protein: 2.3,
    carbohydrates: 8.4,
    fat: 0.3,
    fibre: 3.8,
    sugar: 2.9,
    sodium: 8,
    saturatedFat: 0.1,
    vitaminsAndMinerals: [
      { name: 'Vitamin C', quantity: 19.6, unit: 'mg' },
      { name: 'Calcium', quantity: 92, unit: 'mg' },
      { name: 'Folate', quantity: 55, unit: 'µg' },
    ],
    source: USDA_REF,
    description:
      'Soluble-fibre-rich green pods widely enjoyed across West African and global kitchens.',
    preparationSummary: 'Simmered or lightly steamed okra pods',
  },
  {
    id: 'grilled-salmon',
    name: 'Grilled Herb Salmon Fillet',
    aliases: ['salmon', 'grilled salmon', 'baked salmon', 'salmon fillet'],
    category: 'ingredient',
    region: 'International',
    servingSize: 150,
    servingUnit: 'g',
    calories: 312,
    protein: 33.4,
    carbohydrates: 0.0,
    fat: 18.6,
    fibre: 0.0,
    sugar: 0.0,
    sodium: 92,
    saturatedFat: 3.8,
    vitaminsAndMinerals: [
      { name: 'Vitamin D', quantity: 14.2, unit: 'µg' },
      { name: 'Vitamin B12', quantity: 4.8, unit: 'µg' },
      { name: 'Potassium', quantity: 545, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Oily fish rich in complete protein, omega-3 fatty acids, vitamin D, and selenium.',
    preparationSummary: 'Pan-seared or oven-grilled fillet',
  },
  {
    id: 'roasted-chicken-thigh',
    name: 'Roasted Chicken Thigh',
    aliases: ['chicken', 'roasted chicken', 'grilled chicken', 'chicken thigh'],
    category: 'ingredient',
    region: 'International',
    servingSize: 135,
    servingUnit: 'g',
    calories: 278,
    protein: 28.4,
    carbohydrates: 0.5,
    fat: 17.5,
    fibre: 0.0,
    sugar: 0.0,
    sodium: 210,
    saturatedFat: 4.9,
    vitaminsAndMinerals: [
      { name: 'Niacin', quantity: 8.1, unit: 'mg' },
      { name: 'Zinc', quantity: 2.7, unit: 'mg' },
      { name: 'Iron', quantity: 1.4, unit: 'mg' },
    ],
    source: USDA_REF,
    description:
      'Herb-seasoned roasted chicken thigh providing high biological-value protein and B vitamins.',
    preparationSummary: 'Oven-roasted with herbs',
  },
  {
    id: 'boiled-white-rice',
    name: 'Boiled White Rice',
    aliases: ['white rice', 'steamed rice', 'boiled rice', 'rice'],
    category: 'ingredient',
    region: 'International',
    servingSize: 200,
    servingUnit: 'g',
    calories: 260,
    protein: 5.4,
    carbohydrates: 56.4,
    fat: 0.6,
    fibre: 0.8,
    sugar: 0.1,
    sodium: 2,
    saturatedFat: 0.2,
    vitaminsAndMinerals: [
      { name: 'Manganese', quantity: 0.9, unit: 'mg' },
      { name: 'Folate', quantity: 6, unit: 'µg' },
    ],
    source: USDA_REF,
    description:
      'Plain steamed long-grain white rice, serving as a neutral carbohydrate base.',
    preparationSummary: 'Boiled in water without added oil',
  },
];

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function matchFoodToCatalog(foodName: string): NutritionCatalogFood | null {
  const q = normalize(foodName);
  if (!q) return null;

  // 1. Exact name or alias match
  for (const food of NUTRITION_CATALOG) {
    if (normalize(food.name) === q) return food;
    if (food.aliases.some((a) => normalize(a) === q)) return food;
  }

  // 2. Strong substring match (avoid weak partial false positives)
  for (const food of NUTRITION_CATALOG) {
    const foodNorm = normalize(food.name);
    if (q.length >= 4 && (foodNorm.includes(q) || q.includes(foodNorm))) {
      return food;
    }
    for (const alias of food.aliases) {
      const aliasNorm = normalize(alias);
      if (aliasNorm.length >= 4 && (q.includes(aliasNorm) || aliasNorm.includes(q))) {
        return food;
      }
    }
  }

  return null;
}

export async function searchNutritionFoods(
  query: string,
  category?: string
): Promise<{
  results: NutritionCatalogFood[];
  usdaChecked: boolean;
}> {
  const q = normalize(query);
  const localMatches = NUTRITION_CATALOG.filter((food) => {
    if (category && category !== 'all' && food.category !== category) {
      return false;
    }
    if (!q) return true;
    return (
      normalize(food.name).includes(q) ||
      food.aliases.some((a) => normalize(a).includes(q)) ||
      normalize(food.description).includes(q) ||
      normalize(food.region).includes(q)
    );
  });

  // Optional live USDA FoodData Central lookup when USDA_API_KEY is configured and local matches are sparse
  const usdaKey = (process.env.USDA_API_KEY || '').trim();
  if (usdaKey && q.length >= 2 && localMatches.length < 4) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(
        usdaKey
      )}&query=${encodeURIComponent(query)}&pageSize=4`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (resp.ok) {
        const data = (await resp.json()) as {
          foods?: Array<{
            fdcId: number;
            description: string;
            foodCategory?: string;
            foodNutrients?: Array<{
              nutrientName: string;
              value: number;
              unitName: string;
            }>;
          }>;
        };

        const usdaMapped: NutritionCatalogFood[] = (data.foods || [])
          .filter((f) => f.description && Array.isArray(f.foodNutrients))
          .map((f) => {
            const findN = (substr: string): number | null => {
              const hit = f.foodNutrients?.find((n) =>
                n.nutrientName.toLowerCase().includes(substr.toLowerCase())
              );
              return typeof hit?.value === 'number' ? Number(hit.value.toFixed(1)) : null;
            };
            return {
              id: `usda-${f.fdcId}`,
              name: f.description,
              aliases: [],
              category: 'ingredient',
              region: 'International',
              servingSize: 100,
              servingUnit: 'g',
              calories: findN('Energy') ?? 0,
              protein: findN('Protein') ?? 0,
              carbohydrates: findN('Carbohydrate') ?? 0,
              fat: findN('Total lipid') ?? 0,
              fibre: findN('Fiber') ?? 0,
              sugar: findN('Sugars'),
              sodium: findN('Sodium'),
              saturatedFat: findN('Fatty acids, total saturated'),
              vitaminsAndMinerals: [],
              source: `USDA FoodData Central (FDC #${f.fdcId})`,
              description: `Reference composition per 100g from USDA FoodData Central (${f.foodCategory || 'General'}).`,
              preparationSummary: 'Standard 100g USDA reference weight',
            };
          });

        return {
          results: [...localMatches, ...usdaMapped],
          usdaChecked: true,
        };
      }
    } catch {
      // Gracefully fall back to curated catalog without fabricating matches
    }
  }

  return {
    results: localMatches,
    usdaChecked: false,
  };
}
