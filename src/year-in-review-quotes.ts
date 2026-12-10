// Code-owned positive verse set for the year-in-review "A Song for the Road"
// card. The 30 placements come from
// `openspec/changes/archive/2026-12-10-red-book-year-in-review/song-shortlist.md`; no migration is
// required because `goal_content` has no seeded rows.
//
// Goal distances are the verified `frodo-sam` `storyline_goals.distance`
// values (miles x 1.60934, rounded to two decimals). The shortlist carried a
// handful of stale two-decimal values, corrected here against the seeded goal
// rows:
//   - Reach Cerin Amroth...     1458.06 -> 1480.59 (1458.06 is the hill goal)
//   - Camp on west bank...      1588.40 -> 1588.42
//   - pathway to Stone Trolls   5125.77 -> 5125.75
//   - Green Hill Country        5774.33 -> 5774.31
//   - White Ship                6089.76 -> 6089.74
//
// One goal *title* was corrected too: the seeded Moria goal is
// 'Gates of Khazad-dûm (Reach the doors of Moria)' (798 mi), not the short
// 'Gates of Khazad-dûm'. `findVerseGoal` requires exact title equality with a
// seeded goal row, so any goalTitle here must match a seeded title verbatim or
// the verse can never be selected.
//
// A2 (250-500 km) intentionally has no approved verse. The four rejected
// entries are absent: The Fall of Gil-galad, The Lay of Luthien, The Song of
// Nimrodel, and The Song of the Mounds of Mundburg.

export type YearInReviewVersePhase = 'outbound' | 'return';

export type YearInReviewVerseArea =
  | 'A1'
  | 'A2'
  | 'A3'
  | 'A4'
  | 'A5'
  | 'A6'
  | 'A7'
  | 'A8'
  | 'A9';

export interface YearInReviewVerse {
  /** Stable code-owned identity; also the fallback `SongSummary.contentId`. */
  id: number;
  /** Stable, unique selection key. Reused poems at different goals differ. */
  key: string;
  title: string;
  goalTitle: string;
  goalDistance: number;
  excerpt: string;
  attribution: string;
  phase: YearInReviewVersePhase;
  area: YearInReviewVerseArea;
}

export const YEAR_IN_REVIEW_VERSES: readonly YearInReviewVerse[] = [
  {
    id: 1,
    key: 'road-goes-ever-on-and-on-stock-road',
    title: 'The Road Goes Ever On and On',
    goalTitle: 'Reach Stock Road',
    goalDistance: 24.14,
    excerpt:
      'Roads go ever ever on,\nOver rock and under tree,\nBy caves where never sun has shone,\nBy streams that never find the sea.',
    attribution: "Bilbo's walking song",
    phase: 'outbound',
    area: 'A1',
  },
  {
    id: 2,
    key: 'song-of-elbereth-gilthoniel-meet-elves',
    title: 'The Song of Elbereth Gilthoniel',
    goalTitle: 'Meet Elves',
    goalDistance: 65.98,
    excerpt:
      'Snow-white! Snow-white! O Lady clear!\nO Queen beyond the Western Seas!\nO Light to us that wander here\nAmid the world of woven trees!',
    attribution: "Gildor's company",
    phase: 'outbound',
    area: 'A1',
  },
  {
    id: 3,
    key: 'hey-come-derry-dol-old-man-willow',
    title: 'Hey! Come Derry Dol! Hop Along, My Hearties!',
    goalTitle: 'See Old Man Willow',
    goalDistance: 152.89,
    excerpt:
      'Hey! Come derry dol! Hop along, my hearties!\nHobbits! Ponies all! We are fond of parties.',
    attribution: 'Tom Bombadil',
    phase: 'outbound',
    area: 'A1',
  },
  {
    id: 4,
    key: 'ho-tom-bombadil-tom-bombadils-house',
    title: 'Ho! Tom Bombadil',
    goalTitle: "Tom Bombadil's House",
    goalDistance: 157.72,
    excerpt:
      'Ho! Tom Bombadil, Tom Bombadillo!\nBy water, wood and hill, by the reed and willow,\nBy fire, sun and moon, hearken now and hear us!\nCome, Tom Bombadil, for our need is near us!',
    attribution: 'Tom Bombadil',
    phase: 'outbound',
    area: 'A1',
  },
  {
    id: 5,
    key: 'hey-dol-merry-dol-tom-bombadils-house',
    title: 'Hey Dol! Merry Dol! Ring a Dong Dillo!',
    goalTitle: "Tom Bombadil's House",
    goalDistance: 157.72,
    excerpt:
      'Hey dol! merry dol! ring a dong dillo!\nRing a dong! hop along! fal lal the willow!\nTom Bom, jolly Tom, Tom Bombadillo!',
    attribution: 'Tom Bombadil',
    phase: 'outbound',
    area: 'A1',
  },
  {
    id: 6,
    key: 'man-in-the-moon-stayed-up-too-late-bree',
    title: 'The Man in the Moon Stayed Up Too Late',
    goalTitle: 'Reach Bree and meet Strider',
    goalDistance: 217.26,
    excerpt:
      'There is an inn, a merry old inn\nbeneath an old grey hill,\nAnd there they brew a beer so brown\nThat the Man in the Moon himself came down\none night to drink his fill.',
    attribution: 'Bree inn-song',
    phase: 'outbound',
    area: 'A1',
  },
  {
    id: 7,
    key: 'stone-troll-bilbos-trolls',
    title: 'The Stone Troll',
    goalTitle: "Meet Mr. Bilbo's Trolls",
    goalDistance: 630.86,
    excerpt:
      'Troll sat alone on his seat of stone,\nAnd munched and mumbled a bare old bone;\nFor many a year he had gnawed it near,\nFor meat was hard to come by.',
    attribution: "Sam's troll-song",
    phase: 'outbound',
    area: 'A3',
  },
  {
    id: 8,
    key: 'sing-hey-bath-at-close-of-day-rivendell',
    title: 'Sing Hey! for the Bath at Close of Day',
    goalTitle: 'Reach Imladris (Rivendell)',
    goalDistance: 737.08,
    excerpt:
      'Sing hey! for the bath at close of day\nthat washes the weary mud away!\nA loon is he that will not sing:\nO! Water Hot is a noble thing!',
    attribution: "Bilbo's bath song",
    phase: 'outbound',
    area: 'A3',
  },
  {
    id: 9,
    key: 'i-sit-beside-the-fire-and-think-rivendell',
    title: 'I Sit Beside the Fire and Think',
    goalTitle: 'Reach Imladris (Rivendell)',
    goalDistance: 737.08,
    excerpt:
      'I sit beside the fire and think\nof all that I have seen,\nof meadow-flowers and butterflies\nin summers that have been.',
    attribution: "Bilbo's fireside song",
    phase: 'outbound',
    area: 'A3',
  },
  {
    id: 10,
    key: 'all-that-is-gold-does-not-glitter-rivendell',
    title: 'All That Is Gold Does Not Glitter',
    goalTitle: 'Reach Imladris (Rivendell)',
    goalDistance: 737.08,
    excerpt:
      'All that is gold does not glitter,\nNot all those who wander are lost;\nThe old that is strong does not wither,\nDeep roots are not reached by the frost.',
    attribution: "Bilbo's riddle",
    phase: 'outbound',
    area: 'A3',
  },
  {
    id: 11,
    key: 'song-of-durin-doors-of-durin',
    title: 'The Song of Durin',
    goalTitle: 'Gates of Khazad-dûm (Reach the doors of Moria)',
    goalDistance: 1284.25,
    excerpt:
      'The world was young, the mountains green,\nNo stain yet on the Moon was seen,\nNo words were laid on stream or stone\nWhen Durin woke and walked alone.',
    attribution: "Gimli's song of Durin",
    phase: 'outbound',
    area: 'A4',
  },
  {
    id: 12,
    key: 'speak-friend-and-enter-doors-of-durin',
    title: 'Speak, Friend, and Enter',
    goalTitle: 'Gates of Khazad-dûm (Reach the doors of Moria)',
    goalDistance: 1284.25,
    excerpt:
      'Ennyn Durin Aran Moria:\nPedo Mellon a Minno.\nIm Narvi hain echant:\nCelebrimbor o Eregion teithant i thiw hin.',
    attribution: 'The inscription on the Doors of Durin',
    phase: 'outbound',
    area: 'A4',
  },
  {
    id: 13,
    key: 'a-elbereth-gilthoniel-lothlorien',
    title: 'A Elbereth Gilthoniel',
    goalTitle: 'Enter woods of Lothlorien',
    goalDistance: 1375.99,
    excerpt:
      'A Elbereth Gilthoniel,\nsilivren penna míriel\no menel aglar elenath!\nNa-chaered palan-díriel\no galadhremmin ennorath,\nFanuilos, le linnathon\nnef aear, sí nef aearon!',
    attribution: 'Lórien hymn',
    phase: 'outbound',
    area: 'A4',
  },
  {
    id: 14,
    key: 'o-wanderers-in-the-shadowed-land-cerin-amroth',
    title: 'O! Wanderers in the Shadowed Land',
    goalTitle: 'Reach Cerin Amroth and meet Celeborn and Galadriel',
    goalDistance: 1480.59,
    excerpt:
      'O! Wanderers in the shadowed land\ndespair not! For though dark they stand,\nall woods there be must end at last,\nand see the open sun go past.',
    attribution: 'Lórien song',
    phase: 'outbound',
    area: 'A5',
  },
  {
    id: 15,
    key: 'old-walking-song-anduin',
    title: 'The Old Walking Song (Anduin)',
    goalTitle: 'Camp on west bank of river',
    goalDistance: 1588.42,
    excerpt:
      'Still round the corner there may wait\nA new road or a secret gate,\nAnd though we pass them by today,\nTomorrow we may come this way.',
    attribution: 'The walking song',
    phase: 'outbound',
    area: 'A5',
  },
  {
    id: 16,
    key: 'tall-ships-and-tall-kings-dead-marshes',
    title: 'Tall Ships and Tall Kings',
    goalTitle: 'Enter the heart of the Dead Marshes',
    goalDistance: 2286.87,
    excerpt:
      'Tall ships and tall kings\nThree times three,\nWhat brought they from the foundered land\nOver the flowing sea?\nSeven stars and seven stones\nAnd one white tree.',
    attribution: 'The rhyme of lore',
    phase: 'outbound',
    area: 'A6',
  },
  {
    id: 17,
    key: 'oliphaunt-rhyme-ithilien',
    title: 'The Oliphaunt Rhyme (Grey as a Mouse)',
    goalTitle: 'Camp under the holm-oaks in Ithilien',
    goalDistance: 2502.52,
    excerpt:
      'Grey as a mouse,\nBig as a house,\nNose like a snake,\nI make the earth shake,\nAs I tramp through the grass;\nTrees crack as I pass.',
    attribution: "Sam's oliphaunt rhyme",
    phase: 'outbound',
    area: 'A6',
  },
  {
    id: 18,
    key: 'in-western-lands-stagnant-pool',
    title: 'In Western Lands Beneath the Sun',
    goalTitle: 'Stagnant pool of water',
    goalDistance: 2657.02,
    excerpt:
      'In western lands beneath the Sun\nthe flowers may bloom again,\nbut not again may I behold\nthe light upon the rain.',
    attribution: "Frodo's song in Ithilien",
    phase: 'outbound',
    area: 'A6',
  },
  {
    id: 19,
    key: 'when-the-black-breath-blows-henneth-annun',
    title: 'When the Black Breath Blows',
    goalTitle: 'Camp near Henneth Annûn',
    goalDistance: 2953.14,
    excerpt:
      "When the black breath blows\nand death's shadow grows\nand all lights pass,\ncome athelas! come athelas!\nLife to the dying\nIn the king's hand lying!",
    attribution: 'Athelas lore',
    phase: 'return',
    area: 'A7',
  },
  {
    id: 20,
    key: 'sing-now-ye-people-of-the-tower-of-anor',
    title: 'Sing Now, Ye People of the Tower of Anor',
    goalTitle: 'Reach the Gates of Minas Tirith',
    goalDistance: 3056.14,
    excerpt:
      'Sing now, ye people of the Tower of Anor,\nfor the Realm of Sauron is ended for ever,\nand the Dark Tower is thrown down.\nSing and rejoice, ye people of the Tower of Guard!',
    attribution: 'The song of the Tower of Guard',
    phase: 'return',
    area: 'A7',
  },
  {
    id: 21,
    key: 'long-live-the-halflings-minas-tirith',
    title: 'Long Live the Halflings',
    goalTitle: 'Reach the Gates of Minas Tirith',
    goalDistance: 3056.14,
    excerpt:
      'Long live the Halflings! Praise them with great praise!\nIn the battle with the Dark Tower they walked free;\nPraise them with great praise!',
    attribution: 'The praise of the Halflings',
    phase: 'return',
    area: 'A7',
  },
  {
    id: 22,
    key: 'old-walking-song-return-westfold',
    title: 'The Old Walking Song (Return)',
    goalTitle: 'Camp in the Westfold',
    goalDistance: 3693.44,
    excerpt:
      'The Road goes ever on and on\nDown from the door where it began.\nNow far ahead the Road has gone,\nAnd I must follow, if I can.',
    attribution: 'The walking song',
    phase: 'return',
    area: 'A8',
  },
  {
    id: 23,
    key: 'ent-and-the-entwife-treegarth',
    title: 'The Ent and the Entwife',
    goalTitle: 'Treegarth of Orthanc, Isengard is no more',
    goalDistance: 3917.13,
    excerpt:
      'When spring unfolds the beechen leaf, and sap is in the bough;\nWhen light is on the wild-wood stream, and wind is on the brow;\nWhen stride is long, and breath is deep, and keen the mountain-air,\nCome back to me! Come back to me, and say my land is fair!',
    attribution: 'The Ent and the Entwife',
    phase: 'return',
    area: 'A8',
  },
  {
    id: 24,
    key: 'far-over-the-misty-mountains-cold',
    title: 'Far over the Misty Mountains Cold',
    goalTitle: 'Camp in the shadow of the Three Peaks',
    goalDistance: 4807.10,
    excerpt:
      'Far over the misty mountains cold\nTo dungeons deep and caverns old\nWe must away ere break of day\nTo find our long-forgotten gold.',
    attribution: "The dwarves' song",
    phase: 'return',
    area: 'A8',
  },
  {
    id: 25,
    key: 'earendil-was-a-mariner-last-homely-house',
    title: 'Eärendil Was a Mariner',
    goalTitle: 'Reach the Last Homely House',
    goalDistance: 5032.41,
    excerpt:
      'Eärendil was a mariner\nthat tarried in Arvernien;\nhe built a boat of timber felled\nin Nimbrethil to journey in.',
    attribution: "Bilbo's song of Eärendil",
    phase: 'return',
    area: 'A9',
  },
  {
    id: 26,
    key: 'still-round-the-corner-stone-trolls',
    title: 'Still Round the Corner',
    goalTitle: 'Reach pathway to Stone Trolls',
    goalDistance: 5125.75,
    excerpt:
      'Still round the corner there may wait\nA new road or a secret gate,\nAnd though we pass them by today,\nTomorrow we may come this way\nAnd take the hidden paths that run\nTowards the Moon or to the Sun.',
    attribution: 'The walking song',
    phase: 'return',
    area: 'A9',
  },
  {
    id: 27,
    key: 'roads-go-ever-ever-on-green-hill-country',
    title: 'Roads Go Ever Ever On',
    goalTitle: 'Travel through the Green Hill Country',
    goalDistance: 5774.31,
    excerpt:
      'Roads go ever ever on,\nUnder cloud and under star,\nYet feet that wandering have gone\nTurn at last to home afar.',
    attribution: "Bilbo's walking song",
    phase: 'return',
    area: 'A9',
  },
  {
    id: 28,
    key: 'to-the-sea-to-the-sea-white-ship',
    title: 'To the Sea, to the Sea!',
    goalTitle: 'Say farewell. The White Ship sails Into the West',
    goalDistance: 6089.74,
    excerpt:
      'To the Sea, to the Sea! The white gulls are crying,\nThe wind is blowing, and the white foam is flying.\nWest, west away, the round sun is falling.\nGrey ship, grey ship, do you hear them calling?',
    attribution: 'The song of the Grey Havens',
    phase: 'return',
    area: 'A9',
  },
  {
    id: 29,
    key: 'upon-the-hearth-the-fire-is-red-home',
    title: 'Upon the Hearth the Fire is Red',
    goalTitle: 'Sam arrives at Bag End at sunset: Home',
    goalDistance: 6422.88,
    excerpt:
      'Upon the hearth the fire is red,\nBeneath the roof there is a bed;\nBut not yet weary are our feet,\nStill round the corner we may meet\nA sudden tree or standing stone\nThat none have seen but we alone.',
    attribution: 'The walking song',
    phase: 'return',
    area: 'A9',
  },
  {
    id: 30,
    key: 'road-goes-ever-on-home',
    title: 'The Road Goes Ever On',
    goalTitle: 'Sam arrives at Bag End at sunset: Home',
    goalDistance: 6422.88,
    excerpt:
      'The Road goes ever on and on\nOut from the door where it began.\nNow far ahead the Road has gone,\nLet others follow it who can!\nLet them a journey new begin,\nBut I at last with weary feet\nWill turn towards the lighted inn,\nMy evening-rest and sleep to meet.',
    attribution: "Bilbo's walking song",
    phase: 'return',
    area: 'A9',
  },
];
