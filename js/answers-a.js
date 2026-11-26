/* Answer bank — people & places.
   Tier 1 = the answers everyone thinks of first (share them and you score 0).
   Tier 2 = solid, slightly less obvious.
   Tier 3 = rare answers — these are what win rounds. */
window.ST_ANSWERS = window.ST_ANSWERS || {};
Object.assign(window.ST_ANSWERS, {

  "Boy's name": {
    t1: ["John", "James", "Michael", "David", "Chris", "Robert", "Daniel", "Matt", "Tom", "Peter"],
    t2: ["Brian", "Kevin", "Ryan", "Justin", "Brandon", "Trevor", "Marcus", "Derek", "Colin", "Shane"],
    t3: ["Ambrose", "Augustus", "Benedict", "Cassius", "Dashiell", "Ignatius", "Leopold", "Montgomery", "Percival", "Thaddeus"]
  },

  "Girl's name": {
    t1: ["Sarah", "Emily", "Jessica", "Ashley", "Amanda", "Megan", "Rachel", "Laura", "Katie", "Anna"],
    t2: ["Brenda", "Cynthia", "Donna", "Gloria", "Heather", "Irene", "Jasmine", "Nicole", "Paige", "Teresa"],
    t3: ["Anastasia", "Beatrix", "Clementine", "Delphine", "Evangeline", "Genevieve", "Imogen", "Juliana", "Marigold", "Ophelia"]
  },

  "Famous athlete": {
    t1: ["LeBron James", "Messi", "Serena Williams", "Tom Brady", "Michael Jordan", "Cristiano Ronaldo", "Simone Biles", "Usain Bolt", "Tiger Woods", "Kobe Bryant"],
    t2: ["Babe Ruth", "Wayne Gretzky", "Michael Phelps", "Roger Federer", "Shaquille O'Neal", "Steph Curry", "Aaron Rodgers", "Kevin Durant", "Mike Tyson", "Venus Williams"],
    t3: ["Annika Sorenstam", "Bo Jackson", "Greg LeMond", "Johan Cruyff", "Katarina Witt", "Martina Navratilova", "Nadia Comaneci", "Pele", "Wilt Chamberlain", "Teofilo Stevenson"]
  },

  "President": {
    t1: ["Lincoln", "Washington", "Obama", "Kennedy", "Roosevelt", "Trump", "Biden", "Reagan", "Clinton", "Carter"],
    t2: ["Adams", "Eisenhower", "Truman", "Nixon", "Jefferson", "Ford", "Jackson", "Monroe", "Polk", "Wilson"],
    t3: ["Arthur", "Buchanan", "Coolidge", "Fillmore", "Garfield", "Harding", "Hayes", "Pierce", "Taft", "Tyler"]
  },

  "U.S. city": {
    t1: ["Austin", "Boston", "Chicago", "Dallas", "Denver", "Houston", "Las Vegas", "Miami", "New York", "Seattle"],
    t2: ["Atlanta", "Baltimore", "Cleveland", "Detroit", "Kansas City", "Memphis", "Nashville", "Phoenix", "Portland", "Tampa"],
    t3: ["Anchorage", "Boise", "Chattanooga", "Duluth", "El Paso", "Fresno", "Gary", "Helena", "Irvine", "Juneau"]
  },

  "City or country": {
    t1: ["France", "Japan", "Canada", "London", "Paris", "Tokyo", "Italy", "Spain", "Egypt", "India"],
    t2: ["Brazil", "Greece", "Norway", "Vienna", "Berlin", "Madrid", "Warsaw", "Lisbon", "Dublin", "Cairo"],
    t3: ["Andorra", "Bhutan", "Djibouti", "Estonia", "Fiji", "Kiribati", "Lesotho", "Malta", "Tonga", "Zambia"]
  },

  "River or lake": {
    t1: ["Nile", "Amazon", "Mississippi", "Colorado", "Thames", "Danube", "Hudson", "Missouri", "Seine", "Volga"],
    t2: ["Erie", "Huron", "Michigan", "Ontario", "Rhine", "Tigris", "Loire", "Delaware", "Potomac", "Euphrates"],
    t3: ["Allegheny", "Brahmaputra", "Dnieper", "Elbe", "Kariba", "Orinoco", "Platte", "Tahoe", "Yangtze", "Zambezi"]
  },

  "Landmark": {
    t1: ["Eiffel Tower", "Statue of Liberty", "Big Ben", "Golden Gate Bridge", "Taj Mahal", "Great Wall of China", "Mount Rushmore", "Empire State Building", "Grand Canyon", "Hollywood Sign"],
    t2: ["Stonehenge", "Colosseum", "Christ the Redeemer", "Sydney Opera House", "Mount Everest", "Niagara Falls", "Times Square", "Buckingham Palace", "Louvre", "Kremlin"],
    t3: ["Angkor Wat", "Brandenburg Gate", "Hagia Sophia", "Machu Picchu", "Neuschwanstein Castle", "Petra", "Table Mountain", "Wailing Wall", "Chichen Itza", "Dome of the Rock"]
  },

  "Thing found in the ocean": {
    t1: ["Fish", "Shark", "Whale", "Dolphin", "Crab", "Jellyfish", "Octopus", "Starfish", "Seaweed", "Coral"],
    t2: ["Clam", "Lobster", "Squid", "Eel", "Sponge", "Sea anemone", "Barracuda", "Manta ray", "Plankton", "Trench"],
    t3: ["Anglerfish", "Barnacle", "Cuttlefish", "Driftwood", "Isopod", "Nudibranch", "Pipefish", "Ribbon weed", "Sargassum", "Wrasse"]
  }

});
