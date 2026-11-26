/* Scattergories Trainer — category lists.
   Each list has 12 categories, in the spirit of the official Scattergories lists.
   Add your own list by appending to ST_LISTS (12 category names, each with a
   matching entry in the answer bank in js/answers-*.js). */
window.ST_LISTS = [
  { name: "List 1 — classics", categories: [
    "Animal", "Boy's name", "U.S. city", "Thing that is cold", "Insect", "TV show",
    "Thing found in the ocean", "President", "Vegetable", "Thing in a kitchen",
    "City or country", "Car model"
  ]},
  { name: "List 2 — around the house", categories: [
    "Girl's name", "Fruit", "Musical act", "Article of clothing", "Furniture", "Tree",
    "Drink", "Toy", "Famous athlete", "River or lake", "Body part", "Sandwich"
  ]},
  { name: "List 3 — daily life", categories: [
    "Occupation", "Dessert", "Movie", "Thing in a bathroom", "Bird", "Color",
    "College major", "Holiday", "Thing at a party", "Vegetable", "U.S. city", "Animal"
  ]},
  { name: "List 4 — names & places", categories: [
    "Girl's name", "City or country", "Musical instrument", "School subject", "Famous athlete",
    "Insect", "Thing in a refrigerator", "Emotion or personality trait", "Occupation", "Tree",
    "TV show", "Candy or sweets"
  ]},
  { name: "List 5 — gadgets & games", categories: [
    "Boy's name", "City or country", "Song", "Tool or hardware", "Video game",
    "Gemstone or rock", "Drink", "Weather word", "Appliance", "Fruit", "Sport", "Landmark"
  ]},
  { name: "List 6 — culture", categories: [
    "Movie", "Bird", "Thing you wear on your feet", "Book or author", "Reptile or amphibian",
    "Thing in a park", "Mythological creature", "Article of clothing", "Board or card game",
    "Occupation", "Tree", "Body part"
  ]},
  { name: "List 7 — misc mix", categories: [
    "Animal", "Fruit", "Hobby", "Thing in a kitchen", "City or country", "TV show",
    "Emotion or personality trait", "Toy", "Drink", "President", "Musical instrument",
    "Thing found in the ocean"
  ]},
  { name: "List 8 — wildcard", categories: [
    "Girl's name", "Sport", "Movie", "Insect", "Appliance", "River or lake", "Color",
    "Sandwich", "Occupation", "Gemstone or rock", "Toy", "Weather word"
  ]}
];

/* All unique categories across every list — used by Endless mode. */
window.ST_ALL_CATEGORIES = (() => {
  const seen = new Set();
  window.ST_LISTS.forEach(l => l.categories.forEach(c => seen.add(c)));
  return Array.from(seen);
})();
