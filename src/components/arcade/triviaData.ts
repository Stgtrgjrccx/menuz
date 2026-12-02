export type TriviaDifficulty = 'easy' | 'medium' | 'hard';

export interface TriviaQuestion {
  question: string;
  options: string[];
  correct: number;
  fact: string;
}

export const TABLE_TRIVIA_BY_DIFFICULTY: Record<TriviaDifficulty, TriviaQuestion[]> = {
  // 🟢 EASY (Kids 6-12)
  easy: [
    {
      question: 'Which magnificent animal is popularly known as the "King of the Jungle"?',
      options: ['Lion', 'Elephant', 'Tiger', 'Gorilla'],
      correct: 0,
      fact: 'Lions live in family groups called prides and their loud roar can be heard 8 kilometers away!'
    },
    {
      question: 'How many bright colors are there in a standard rainbow?',
      options: ['5 Colors', '6 Colors', '7 Colors', '8 Colors'],
      correct: 2,
      fact: 'The colors in order are Red, Orange, Yellow, Green, Blue, Indigo, and Violet (ROYGBIV)!'
    },
    {
      question: 'Which helpful flying insect makes sweet golden honey?',
      options: ['Butterfly', 'Honeybee', 'Ladybug', 'Dragonfly'],
      correct: 1,
      fact: 'Honeybees visit thousands of flowers to gather nectar and communicate by doing a waggle dance!'
    },
    {
      question: 'Which famous comic superhero wears a red cape and is known as the "Man of Steel"?',
      options: ['Batman', 'Superman', 'Spider-Man', 'Iron Man'],
      correct: 1,
      fact: 'Superman was born on the planet Krypton and was named Kal-El by his parents!'
    },
    {
      question: 'What is the fastest animal on land, capable of sprinting up to 100 km/h?',
      options: ['Kangaroo', 'Cheetah', 'Horse', 'Greyhound'],
      correct: 1,
      fact: 'Cheetahs can accelerate faster than a sports car, reaching top speed in just 3 seconds!'
    },
    {
      question: 'What is the third planet from the Sun and the only home to humans?',
      options: ['Mars', 'Venus', 'Earth', 'Jupiter'],
      correct: 2,
      fact: 'Over 70% of Earth is covered in oceans, which is why it looks like a blue marble from space.'
    },
    {
      question: 'What does a little caterpillar transform into after resting inside a chrysalis?',
      options: ['Beetle', 'Moth', 'Butterfly', 'Grasshopper'],
      correct: 2,
      fact: 'This magical transformation is called metamorphosis!'
    },
    {
      question: 'Which fairy tale character has a wooden nose that grows whenever he tells a lie?',
      options: ['Pinocchio', 'Peter Pan', 'Aladdin', 'Robin Hood'],
      correct: 0,
      fact: 'Pinocchio was carved from wood by the gentle carpenter Geppetto in the classic Italian tale.'
    }
  ],

  // 🟡 MEDIUM (Teens & Family 12-18)
  medium: [
    {
      question: 'What is the capital city of Australia?',
      options: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'],
      correct: 2,
      fact: 'Canberra was purpose-built as a compromise capital between rivals Sydney and Melbourne in 1913!'
    },
    {
      question: 'Which gas do living green plants absorb from the air to perform photosynthesis?',
      options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Helium'],
      correct: 1,
      fact: 'Plants absorb carbon dioxide and release fresh oxygen that humans and animals breathe!'
    },
    {
      question: 'How many players are on the field for one team in a standard regulation soccer match?',
      options: ['9 Players', '10 Players', '11 Players', '12 Players'],
      correct: 2,
      fact: 'Each side plays with 10 outfield players and 1 goalkeeper on the pitch.'
    },
    {
      question: 'Which British author wrote the bestselling fantasy series about Harry Potter?',
      options: ['J.R.R. Tolkien', 'J.K. Rowling', 'C.S. Lewis', 'Roald Dahl'],
      correct: 1,
      fact: 'The seven Harry Potter books have sold over 600 million copies and been translated into 85 languages!'
    },
    {
      question: 'Which planet orbits closest to the Sun in our Solar System?',
      options: ['Venus', 'Mercury', 'Mars', 'Earth'],
      correct: 1,
      fact: 'Mercury takes just 88 Earth days to orbit the Sun, though its surface can reach over 430°C!'
    },
    {
      question: 'Which European country gifted the iconic Statue of Liberty to the United States?',
      options: ['United Kingdom', 'France', 'Spain', 'Italy'],
      correct: 1,
      fact: 'Designed by sculptor Frédéric-Auguste Bartholdi, France gifted the monument in 1886.'
    },
    {
      question: 'What is the primary official language spoken in Brazil?',
      options: ['Spanish', 'Portuguese', 'French', 'English'],
      correct: 1,
      fact: 'Brazil is the only Portuguese-speaking nation in the Americas, colonized by Portugal in 1500.'
    },
    {
      question: 'Which muscular organ in the human body pumps blood through the circulatory system?',
      options: ['Lungs', 'Liver', 'Heart', 'Kidneys'],
      correct: 2,
      fact: 'An adult human heart beats around 100,000 times every day, pumping 7,500 liters of blood!'
    }
  ],

  // 🔴 HARD (Adults 18+)
  hard: [
    {
      question: 'What is the chemical symbol for the precious transition metal Gold on the Periodic Table?',
      options: ['Ag', 'Au', 'Fe', 'Pt'],
      correct: 1,
      fact: 'The symbol "Au" originates from the Latin word "Aurum", which means "shining dawn"!'
    },
    {
      question: 'In which year did the British passenger liner RMS Titanic sink in the North Atlantic?',
      options: ['1908', '1912', '1916', '1920'],
      correct: 1,
      fact: 'The Titanic struck an iceberg on the night of April 14 and sank in the early hours of April 15, 1912.'
    },
    {
      question: 'Which river is internationally recognized as the longest river in the world?',
      options: ['Amazon River', 'Nile River', 'Yangtze River', 'Mississippi River'],
      correct: 1,
      fact: 'Flowing north for approximately 6,650 km, the Nile traverses 11 African nations.'
    },
    {
      question: 'What is the hardest naturally occurring substance known to science on the Mohs scale?',
      options: ['Titanium', 'Quartz', 'Diamond', 'Tungsten'],
      correct: 2,
      fact: 'Diamond achieves the maximum score of 10 on the Mohs scale, formed under extreme mantle pressure.'
    },
    {
      question: 'Who wrote the first computer algorithm in history for Babbage’s Analytical Engine?',
      options: ['Alan Turing', 'Ada Lovelace', 'Grace Hopper', 'Charles Babbage'],
      correct: 1,
      fact: 'Ada Lovelace published the first machine algorithm in 1843, foreseeing computer music and graphics!'
    },
    {
      question: 'What is the official currency denomination of Japan?',
      options: ['Won', 'Yuan', 'Yen', 'Baht'],
      correct: 2,
      fact: 'The Japanese Yen was officially adopted during the Meiji government’s New Currency Act of 1871.'
    },
    {
      question: 'How many total bones make up the skeletal system of a healthy adult human?',
      options: ['198', '206', '214', '222'],
      correct: 1,
      fact: 'Infants are born with roughly 270 bones, which gradually fuse together into 206 by adulthood.'
    },
    {
      question: 'Which theoretical physicist formulated the revolutionary General Theory of Relativity in 1915?',
      options: ['Isaac Newton', 'Niels Bohr', 'Albert Einstein', 'Max Planck'],
      correct: 2,
      fact: 'Einstein showed that gravity is the geometric warping of spacetime caused by mass and energy.'
    }
  ]
};

