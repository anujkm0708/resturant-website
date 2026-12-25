export default {
  site: {
    name: "Tavola",
    location: "New Delhi, India",
    hours: "Daily · Noon to 11 PM",
    phone: "",
    whatsapp: "",
    zomato: "",
    swiggy: "",
    instagram: "",
    story:
      "Our kitchen starts early, with flour on the counter and tomatoes simmering on the stove. By evening the tables fill with shared plates, conversation and one last spoonful of tiramisu.",
    offer:
      "Weekday lunch · Enjoy a complimentary espresso with any main course, Monday to Friday until 3 PM.",
  },
  slides: [
    ["Fresh pasta.", "Slow evenings.", "Pappardelle al Pomodoro", "hero"],
    ["Wood-fired.", "Made to share.", "Margherita", "pizza"],
    ["Stay a little", "longer.", "The dining room", "room"],
  ].map(([title, accent, caption, image]) => ({
    title,
    accent,
    caption,
    image,
  })),
  menu: [
    [
      "Burrata Caprese",
      "Starters",
      495,
      "Creamy burrata, cherry tomatoes, basil and extra virgin olive oil",
      "burrata",
    ],
    [
      "Margherita",
      "Pizza",
      625,
      "San Marzano tomatoes, fresh mozzarella and basil",
      "pizza",
    ],
    [
      "Pappardelle al Pomodoro",
      "Pasta",
      595,
      "Hand-cut ribbons, slow-cooked tomato sauce and vegetarian hard cheese",
      "hero",
    ],
    [
      "Tiramisu",
      "Desserts",
      365,
      "Espresso, mascarpone, egg and dark cocoa",
      "sweet",
    ],
    [
      "Grilled Sea Bass",
      "Mains",
      895,
      "Lemon, garlic and seasonal vegetables",
      "fish",
    ],
    [
      "Wild Mushroom Risotto",
      "Mains",
      675,
      "Arborio rice, roasted mushrooms and thyme",
      "rice",
    ],
  ].map(([name, category, price, description, image], i) => ({
    name,
    category,
    price,
    description,
    image,
    vegetarian: ![3, 4].includes(i),
    available: true,
  })),
  gallery: [
    { name: "The dining room", image: "room" },
    { name: "From the oven", image: "pizza" },
    { name: "Dessert", image: "sweet" },
  ],
  reviews: [
    {
      name: "Mira",
      quote:
        "The pasta was silky and the sauce tasted like summer. We ordered a second plate for the table.",
    },
    {
      name: "Arjun",
      quote: "A lovely spot for a long dinner. Save room for the tiramisu.",
    },
  ],
};
