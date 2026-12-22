/**
 * About page text, taken from Rami's business profile. Edit here and the page updates.
 * Any section left completely empty is not shown on the page.
 * Pictures and brand logos live in /public/about.
 */
export type Brand = {
  name: string;
  logo: string;
  kind: string;
  text: string;
  /** Small label for brands that are not fully launched yet. Leave out once they are. */
  status?: string;
};

export const ABOUT = {
  headline: "Healthy, tasty and affordable, the Rami's way.",
  intro:
    "Rami's is an agro-processing, catering and wellness business in Tamale. We turn Ghanaian produce into food and drinks that are good for you, and we turn what is left over into something useful.",
  heroPhoto: { src: "/about/bottling.webp", alt: "A Rami's team member in gloves and a hairnet bottling pineapple juice" },

  founder: {
    name: "Leatrice Naa Kwarley Richardson",
    role: "Founder & Director",
    /** One or two short paragraphs about the founder. */
    bio: [
      "Leatrice founded Rami's and leads it as director. She holds a BSc in Business Management, with further certificates in development communication, mass media and gender inclusivity.",
      "Under her lead, Rami's has grown from a single kitchen into a family of food, grocery, wellness and composting brands.",
    ] as string[],
    /** Optional photo: put the file in /public (e.g. public/founder.jpg) and write "/founder.jpg" here. */
    photo: "",
  },

  /** How the business began, a few short paragraphs. */
  story: [
    "Rami's Kitchen came first: a restaurant and catering service. As customers asked for more, we reorganised the business around what they needed, and each idea grew into a brand of its own.",
    "What ties them together is food that is gentle on the gut, made with common allergies in mind, and tailored to the person eating it. Nothing goes to waste if we can help it.",
    "We are a registered business with certification from the EPA and the FDA.",
  ] as string[],
  storyPhoto: { src: "/about/drinks.webp", alt: "Calabash bowls of traditional Ghanaian drinks with wooden ladles" },

  mission:
    "To provide healthy, quality, safe and affordable processed foods, drinks and related services, while empowering local communities economically.",
  vision:
    "To be a market leader in the food and beverage industry, with products and services that everyone can afford.",

  /** Growth since the business started. */
  milestones: [
    { value: "500", label: "regular customers, up from 50" },
    { value: "250 L", label: "drinks capacity a day, up from 10\u00a0L" },
    { value: "50 kg", label: "dry foods capacity a day, up from 5\u00a0kg" },
    { value: "40", label: "drink flavours" },
  ],

  brands: [
    { name: "Rami's Kitchen", logo: "/about/kitchen.webp", kind: "Restaurant & catering", text: "Where it all started. Ghanaian dishes and catering for homes, offices and events." },
    { name: "Healthy Basket", logo: "/about/healthy-basket.webp", kind: "Groceries", text: "Our grocery supply service, and the place to find products from across the Rami's family." },
    { name: "CrumbWell", logo: "/about/crumbwell.webp", kind: "High-fibre bakes", text: "Bread and snacks that taste like a treat, baked with plenty of fibre for energy that lasts." },
    { name: "Healthy Balance", logo: "/about/healthy-balance.webp", kind: "Nutrition & wellness", text: "Nutrition consultations and meals planned around special diets, for adults and children." },
    { name: "Lootse", logo: "/about/lootse.webp", kind: "Seafood", text: "Named after the Ga word for fishmonger. All kinds of seafood, sold through Healthy Basket." },
    { name: "Fingaz", logo: "/about/fingaz.webp", kind: "Grills & fries", text: "Spicy, full-flavoured grills and fries. We are still perfecting the recipes.", status: "In development" },
    { name: "GreenGold", logo: "/about/greengold.webp", kind: "Organic compost", text: "Compost made from our own fruit waste, tested over four years.", status: "In development" },
  ] as Brand[],

  /** Product ranges, shown as a wall of logos. */
  products: [
    { name: "Rami's Tropical Twist", logo: "/about/tropical-twist.webp" },
    { name: "Rami's NutriNest", logo: "/about/nutrinest.webp" },
    { name: "Nutricreme", logo: "/about/nutricreme.webp" },
    { name: "Drip", logo: "/about/drip.webp" },
    { name: "Dip nectar, syrups and sweeteners", logo: "/about/dip.webp" },
    { name: "Fruit Powder", logo: "/about/fruit-powder.webp" },
    { name: "Spices", logo: "/about/spices.webp" },
    { name: "CrumbWell Nourish", logo: "/about/crumbwell-nourish.webp" },
    { name: "CrumbWell Daily Fiber", logo: "/about/crumbwell-daily-fiber.webp" },
    { name: "CrumbWell Grain & Balance", logo: "/about/crumbwell-grain-balance.webp" },
    { name: "CrumbWell Bites", logo: "/about/crumbwell-bites.webp" },
    { name: "CrumbWell Craves", logo: "/about/crumbwell-craves.webp" },
  ],

  sustainability: {
    text: [
      "Mango peels and other fruit waste from our kitchen are mixed with poultry droppings and composted into organic manure.",
      "We also make mango butter from mango waste, and we are exploring oil from avocado waste.",
    ],
    photo: { src: "/about/fruit-peels.webp", alt: "A bowl of mango peels saved for composting" },
    /** UN Sustainable Development Goals the business works towards. */
    goals: [
      { n: 1, name: "No poverty" },
      { n: 2, name: "Zero hunger" },
      { n: 3, name: "Good health and well-being" },
      { n: 8, name: "Decent work and economic growth" },
      { n: 9, name: "Industry, innovation and infrastructure" },
      { n: 11, name: "Sustainable cities and communities" },
      { n: 12, name: "Responsible consumption and production" },
    ],
  },

  training: {
    text: "We teach what we know. Rami's has facilitated training and mentoring for small food businesses, women and students, and we run culinary training for regular and special diets.",
    photo: { src: "/about/training.webp", alt: "Trainees in hairnets and gloves preparing drinks together at a workshop" },
    programmes: [
      { name: "HAPPY Project", by: "Mastercard with GEA", topic: "Branding, packaging and cereal processing" },
      { name: "BizBox Project", by: "Mastercard with GEA", topic: "Juice production using indigenous fruits" },
      { name: "WeRise Ghana", by: "", topic: "Branding, marketing and mentorship" },
      { name: "AGI Women's Wing", by: "Northern Women in Business", topic: "Entrepreneurship mentoring for students" },
    ],
  },

  team: {
    text: "We are a team of 22, and most of us are women. We set aside 10% of our jobs for single and nursing mothers.",
    people: [
      { name: "Leatrice Naa Kwarley Richardson", role: "Director" },
      { name: "Bernice Kunortsor", role: "Head of Production" },
      { name: "Clement Boateng", role: "Sales & Marketing" },
      { name: "Winfred Buapim", role: "Administration" },
      { name: "Alex Sabuli", role: "Accounts" },
    ],
  },

  values: [
    "Excellence and professionalism",
    "Innovation and creativity",
    "Integrity and accountability",
    "Collaboration and partnerships",
    "Inclusivity and equity",
    "Impact-driven approach",
    "Sustainability and responsibility",
  ],
};
