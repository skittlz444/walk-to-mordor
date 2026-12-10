# A Song for the Road — final verse set

All 30 placements are approved and kept at their original approved goals. The four rejected entries (The Fall of Gil-galad, The Lay of Lúthien, The Song of Nimrodel, The Song of the Mounds of Mundburg) are removed. **No approved poem was re-placed to fill a gap.**

The set is **code-owned** in `src/year-in-review-quotes.ts` because `goal_content` has no seeded rows. An authored `goal_content` row may supply the body when present; otherwise the code-owned excerpt is used. Distances are `frodo-sam` `storyline_goals.distance` values (miles × 1.60934, 2 dp). Pippin-only goals are not candidates.

## Selection rule

- Eligible when the goal is inside the user's year range: `goal.distance > startKm && goal.distance <= endKm`.
- Pick one entry deterministically from `hash("<userId>:<year>") % eligible.length`; stable across reloads.
- If no eligible verse exists, omit the card and renumber the flow.
- Cap at 3 verses on one goal.
- Reusing a poem at a different goal is allowed; code keys must be distinct.

## Coverage areas

| Area | Range | Goal |
|---|---|---|
| A1 | 0–250 km | Shire / Old Forest / Barrow-downs / Bree |
| A2 | 250–500 km | Midgewater / Weathertop |
| A3 | 500–750 km | Trollshaws / Rivendell |
| A4 | 750–1,400 km | Hollin / Moria / Lórien |
| A5 | 1,400–2,200 km | Anduin / Rauros / Ithilien |
| A6 | 2,200–2,900 km | Dead Marshes / Shelob / Mordor |
| A7 | 2,900–3,600 km | Cormallen / Minas Tirith / Gondor |
| A8 | 3,600–5,000 km | Rohan / Isengard / Eregion return |
| A9 | 5,000–6,422.88 km | Shire return / Grey Havens / Bag End |

## Verse set

| # | Verse title | Goal title | Goal distance (km) | Area | Phase | Tone |
|---|---|---|---|---|---|---|
| 1 | The Road Goes Ever On and On | Reach Stock Road | 24.14 | A1 | outbound | hopeful |
| 2 | The Song of Elbereth Gilthoniel | Meet Elves | 65.98 | A1 | outbound | reverent |
| 3 | Hey! Come Derry Dol! Hop Along, My Hearties! | See Old Man Willow | 152.89 | A1 | outbound | merry |
| 4 | Ho! Tom Bombadil | Tom Bombadil's House | 157.72 | A1 | outbound | merry |
| 5 | Hey Dol! Merry Dol! Ring a Dong Dillo! | Tom Bombadil's House | 157.72 | A1 | outbound | merry |
| 6 | The Man in the Moon Stayed Up Too Late | Reach Bree and meet Strider | 217.26 | A1 | outbound | comic |
| 7 | The Stone Troll | Meet Mr. Bilbo's Trolls | 630.86 | A3 | outbound | comic |
| 8 | Sing Hey! for the Bath at Close of Day | Reach Imladris (Rivendell) | 737.08 | A3 | outbound | merry |
| 9 | I Sit Beside the Fire and Think | Reach Imladris (Rivendell) | 737.08 | A3 | outbound | hopeful |
| 10 | All That Is Gold Does Not Glitter | Reach Imladris (Rivendell) | 737.08 | A3 | outbound | hopeful |
| 11 | The Song of Durin | Gates of Khazad-dûm (Reach the doors of Moria) | 1284.25 | A4 | outbound | reverent |
| 12 | Speak, Friend, and Enter | Gates of Khazad-dûm (Reach the doors of Moria) | 1284.25 | A4 | outbound | comic |
| 13 | A Elbereth Gilthoniel | Enter woods of Lothlorien | 1375.99 | A4 | outbound | reverent |
| 14 | O! Wanderers in the Shadowed Land | Reach Cerin Amroth and meet Celeborn and Galadriel | 1480.59 | A5 | outbound | reverent |
| 15 | The Old Walking Song (Anduin) | Camp on west bank of river | 1588.42 | A5 | outbound | hopeful |
| 16 | Tall Ships and Tall Kings | Enter the heart of the Dead Marshes | 2286.87 | A6 | outbound | hopeful |
| 17 | The Oliphaunt Rhyme (Grey as a Mouse) | Camp under the holm-oaks in Ithilien | 2502.52 | A6 | outbound | comic |
| 18 | In Western Lands Beneath the Sun | Stagnant pool of water | 2657.02 | A6 | outbound | hopeful |
| 19 | When the Black Breath Blows | Camp near Henneth Annûn | 2953.14 | A7 | return | hopeful |
| 20 | Sing Now, Ye People of the Tower of Anor | Reach the Gates of Minas Tirith | 3056.14 | A7 | return | reverent |
| 21 | Long Live the Halflings | Reach the Gates of Minas Tirith | 3056.14 | A7 | return | hopeful |
| 22 | The Old Walking Song (Return) | Camp in the Westfold | 3693.44 | A8 | return | hopeful |
| 23 | The Ent and the Entwife | Treegarth of Orthanc, Isengard is no more | 3917.13 | A8 | return | merry |
| 24 | Far over the Misty Mountains Cold | Camp in the shadow of the Three Peaks | 4807.10 | A8 | return | reverent |
| 25 | Eärendil Was a Mariner | Reach the Last Homely House | 5032.41 | A9 | return | reverent |
| 26 | Still Round the Corner | Reach pathway to Stone Trolls | 5125.75 | A9 | return | hopeful |
| 27 | Roads Go Ever Ever On | Travel through the Green Hill Country | 5774.31 | A9 | return | hopeful |
| 28 | To the Sea, to the Sea! | Say farewell. The White Ship sails Into the West | 6089.74 | A9 | return | hopeful |
| 29 | Upon the Hearth the Fire is Red | Sam arrives at Bag End at sunset: Home | 6422.88 | A9 | return | merry |
| 30 | The Road Goes Ever On | Sam arrives at Bag End at sunset: Home | 6422.88 | A9 | return | hopeful |

## Coverage check

| Area | Range (km) | Placements | Goals |
|---|---|---|---|
| A1 | 0–250 | 6 | 5 |
| A2 | 250–500 | 0 | 0 |
| A3 | 500–750 | 4 | 2 |
| A4 | 750–1,400 | 3 | 2 |
| A5 | 1,400–2,200 | 2 | 2 |
| A6 | 2,200–2,900 | 3 | 3 |
| A7 | 2,900–3,600 | 3 | 2 |
| A8 | 3,600–5,000 | 3 | 3 |
| A9 | 5,000–6,422.88 | 6 | 5 |

**A2 (250–500 km) has no approved placement.** The three A2 entries in the previous draft were re-placements; those poems are back at their original goals. Bree at 217.26 km falls in A1 by the range rule, so it does not cover A2. The Song card is conditional: a user whose year passes only A2 goals sees no Song card. Filling A2 would require either re-placing an approved poem (owner rejected) or approving one new A2 verse (owner said no new songs), so it is left open.

## Notes

- Restored to original goals: `Upon the Hearth the Fire is Red` → Bag End (6,422.88 km), `The Road Goes Ever On and On` → Stock Road (24.14 km), `All That Is Gold Does Not Glitter` → Rivendell (737.08 km), `Still Round the Corner` → pathway to Stone Trolls (5,125.75 km).
- The Song card mockup uses the approved bath song at Rivendell (737.08 km).
- The code-owned excerpt for each entry must be stored with a stable key; the goal distance is the eligibility check, not a hard-coded prompt.
- If a goal is re-seeded, update the distance here and in the code set.
