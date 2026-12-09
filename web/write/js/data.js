/* Binah's Write — what's on the desk: the books, their exercises, today's pages.
   Word counts are measured from the EPUBs in the Calibre library. */
(function () {
  'use strict';

  // group: ex (exercises in the authors' words), craft (chapters turned into drills),
  // art (the Graywolf "Art of" series), model (poems and models to write in the shape of)
  const B = (id, title, author, words, group, gives, extra) =>
    Object.assign({ id, title, author, words, group, gives }, extra || {});

  const BOOKS = [
    B('leguin', 'Steering the Craft', 'Ursula K. Le Guin', 37505, 'ex', '10 exercises, 17 parts', { path: { done: 4, of: 10, label: '5 of 10' }, hue: '#2F4A7A' }),
    B('clark', 'Writing Tools', 'Roy Peter Clark', 75734, 'ex', '55 tools, 230 workshop drills', { path: { done: 11, of: 55, label: '12 of 55' }, hue: '#8A3B2E' }),
    B('saunders', 'A Swim in a Pond in the Rain', 'George Saunders', 145485, 'ex', '3 exercises, more in the chapters', { path: { done: 0, of: 3, label: '0 of 3' }, hue: '#3E6A5A' }),
    B('kinder', '1,000 Awesome Writing Prompts', 'Ryan Andrew Kinder', 21715, 'ex', '1,000 prompts', { hue: '#B2853A' }),
    B('mundis', 'Break Writer’s Block Now!', 'Jerrold J. Mundis', 19052, 'ex', 'a working schedule, not prompts', { hue: '#5B5F6B' }),

    B('zinsser', 'On Writing Well', 'William Zinsser', 96616, 'craft', '5 highlights in Daf to start from', { hue: '#7A2E3A' }),
    B('lamott', 'Bird by Bird', 'Anne Lamott', 66626, 'craft', 'short assignments, shitty first drafts', { hue: '#C2A14A' }),
    B('king', 'On Writing', 'Stephen King', 79202, 'ex', 'the toolbox, the closed door', { hue: '#2B2B30' }),
    B('prose', 'Reading Like a Writer', 'Francine Prose', 84082, 'craft', 'close reading, then imitation', { hue: '#4C6E8E' }),
    B('strunk', 'The Elements of Style', 'Strunk & White', 10407, 'craft', 'rule-by-rule revision drills', { hue: '#9E3A2C' }),
    B('dreyer', 'Dreyer’s English', 'Benjamin Dreyer', 68956, 'craft', 'copyediting drills', { hue: '#D6C7A1', ink: '#2A2A2A' }),
    B('mckee', 'Story', 'Robert McKee', 136273, 'craft', 'scene and turning-point drills', { hue: '#1F1F24' }),
    B('swain', 'Techniques of the Selling Writer', 'Dwight Swain', 100443, 'craft', 'motivation and reaction drills', { hue: '#6E5A3C' }),
    B('mittelmark', 'How Not to Write a Novel', 'Mittelmark & Newman', 60543, 'craft', 'fix the bad example', { hue: '#C9502E' }),
    B('johnston', 'The Organised Writer', 'Antony Johnston', 76694, 'craft', 'habits, not prompts', { hue: '#3D5B4F' }),
    B('kleon', 'Show Your Work!', 'Austin Kleon', 17418, 'craft', 'share-a-scrap drills', { hue: '#E7E2D4', ink: '#1E1E1E' }),

    B('baxter', 'The Art of Subtext', 'Charles Baxter', 38612, 'art', 'what a scene doesn’t say', { hue: '#5E7A8C' }),
    B('silber', 'The Art of Time in Fiction', 'Joan Silber', 25809, 'art', 'summary, leaps, long time', { hue: '#8C6F5E' }),
    B('castellani', 'The Art of Perspective', 'Christopher Castellani', 31274, 'art', 'who tells it', { hue: '#6F7E5B' }),
    B('birkerts', 'The Art of Time in Memoir', 'Sven Birkerts', 43425, 'art', 'then and again', { hue: '#7D5E7A' }),
    B('bram', 'The Art of History', 'Christopher Bram', 35833, 'art', 'the past on the page', { hue: '#8E7A4E' }),
    B('davies', 'The Art of Revision', 'Peter Ho Davies', 38417, 'art', 'the last word', { hue: '#4E6A7D' }),
    B('casey', 'The Art of Mystery', 'Maud Casey', 31257, 'art', 'questions, not answers', { hue: '#5A5470' }),
    B('derasmo', 'The Art of Intimacy', 'Stacey D’Erasmo', 28371, 'art', 'the space between people', { hue: '#8C5A5A' }),
    B('doty', 'The Art of Description', 'Mark Doty', 25001, 'art', 'world into word', { hue: '#4F7468' }),
    B('phillips', 'The Art of Daring', 'Carl Phillips', 28067, 'art', 'risk in poems', { hue: '#7A6A52' }),

    B('longenbach', 'How Poems Get Made', 'James Longenbach', 36634, 'model', 'line, syntax, sound drills', { hue: '#33465E' }),
    B('pillow', 'The Pillow Book', 'Sei Shōnagon', 127190, 'model', '19 “Things That…” lists', { path: { done: 3, of: 19, label: '3 of 19' }, hue: '#9B3F4F' }),
    B('emerson', 'Self-Reliance and Other Essays', 'Ralph Waldo Emerson', 57836, 'model', 'sentences to break into lines', { hue: '#3B3A52' }),
    B('marcus', 'Meditations', 'Marcus Aurelius', 56335, 'model', 'notes to yourself', { hue: '#2E2E2E' }),
    B('murakami', 'What I Talk About When I Talk About Running', 'Haruki Murakami', 45750, 'model', 'a memoir of a habit', { hue: '#D9D4C7', ink: '#1E1E1E' }),
    B('penelopiad', 'The Penelopiad', 'Margaret Atwood', 31827, 'model', 'a known story, another teller', { hue: '#2F5D73' }),
    B('sidewalk', 'Where the Sidewalk Ends', 'Shel Silverstein', 14981, 'model', 'light verse to imitate', { hue: '#F2EFE6', ink: '#1E1E1E' }),
    B('attic', 'A Light in the Attic', 'Shel Silverstein', 14583, 'model', 'light verse to imitate', { hue: '#F2EFE6', ink: '#1E1E1E' })
  ];

  const GROUPS = [
    { id: 'ex', label: 'Exercises', note: 'In the authors’ own words, ready as paths.' },
    { id: 'craft', label: 'Craft', note: 'Each chapter becomes a few drills, tied to its page.' },
    { id: 'art', label: 'The Art of…', note: 'Ten short books, one idea each.' },
    { id: 'model', label: 'Poems & models', note: 'Shapes to write in, sentences to break.' }
  ];

  // What Today offers: the next exercise on a path, a warm-up list, a revision drill.

  // Exercises whose rules the page can check as you type.
  const RULES = {
    'leguin-2': { min: 150, max: 350, punct: true },
    'leguin-3': { min: 100, max: 150, maxSentence: 7 },
    'leguin-4': { min: 130, max: 170 },
    'leguin-5': { min: 200, max: 350, adj: true, adv: true, dialogue: true },
    'leguin-9.2': { min: 200, max: 600 },
    'leguin-9.3': { min: 200, max: 600 }
  };
  const DRILLS = { cut: 'Cut', case: 'Fifty words', cards: 'Translate' };

  // Thursday's first draft, for the cutting drill (written for the mockup).
  const DRAFT = [
    'It was a very cold and extremely grey morning, and Dov, who was a tired and somewhat nervous man of about forty or so, walked slowly and carefully down the long, narrow, winding street toward the bus stop, which was, as always, crowded with a great many people who were all waiting, impatiently and irritably, for the number 18 bus, which was late again, as it so often actually was.',
    'He thought, with a sinking feeling of dread in his stomach, about the meeting he had at nine o’clock, and about what his boss, a loud, red-faced woman named Ruti, would probably say to him when she saw the report that he had not really finished.'
  ];

  // A finished Chastity page (written for the mockup): no adjectives, no adverbs, no dialogue.
  const FINISHED = [
    'The bus came at ten past nine. Dov climbed the steps, paid, and found a seat by the window, behind a woman with a basket of oranges on her knees. The driver pulled into the traffic. Rain ran down the glass in threads. A boy across the aisle pressed his face to the window, breathed on it, and drew a fish in the fog with his finger. His mother took his hand from the glass. He drew another fish.',
    'At the corner of Jaffa Road the bus stopped for a man with a cane. He took his time on the steps. Nobody said anything. The woman with the oranges held the basket in both arms as the bus lurched, and one orange fell and rolled under the seats, past Dov’s shoes, toward the end of the bus. The boy watched it go. Dov bent, caught it, and handed it over the seat. The woman took it, looked at him, and put it in the basket, on top, where she could see it.',
    'The rain stopped at the market. The boy’s fish stayed on the glass, a fin and an eye, and then the sun came through the glass and took it.'
  ];

  // Song of Songs 2:11-12 (Hebrew checked against the bds-tool text) and five public-domain translations.
  const HEBREW = {
    ref: 'Song of Songs 2:11–12',
    words: ['כי', 'הנה', 'הסתיו', 'עבר,', 'הגשם', 'חלף', 'הלך', 'לו.', 'הנצנים', 'נראו', 'בארץ,', 'עת', 'הזמיר', 'הגיע,', 'וקול', 'התור', 'נשמע', 'בארצנו.'],
    gloss: { 2: 'the winter, the rainy season', 8: 'the blossoms, the buds', 12: 'singing? or pruning? zāmîr has both', 15: 'the turtledove' }
  };
  const VERSIONS = [
    { id: 'jps', who: 'JPS', year: '1917', text: 'For, lo, the winter is past, the rain is over and gone; the flowers appear on the earth; the time of singing is come, and the voice of the turtle is heard in our land;' },
    { id: 'dr', who: 'Douay-Rheims', year: 'Challoner, 1750', text: 'For winter is now past, the rain is over and gone. The flowers have appeared in our land, the time of pruning is come: the voice of the turtle is heard in our land:' },
    { id: 'ylt', who: 'Young’s Literal', year: '1862', text: 'For lo, the winter hath passed by, the rain hath passed away, it hath gone. The flowers have been seen in the earth, the time of the singing hath come, and the voice of the turtle hath been heard in our land.' },
    { id: 'kjv', who: 'King James', year: '1611', text: 'For, lo, the winter is past, the rain is over and gone; the flowers appear on the earth; the time of the singing of birds is come, and the voice of the turtle is heard in our land;' },
    { id: 'darby', who: 'Darby', year: '1890', text: 'For lo, the winter is past, the rain is over, it is gone; the flowers appear on the earth; the time of singing is come, and the voice of the turtle-dove is heard in our land.' }
  ];

  const EMERSON = 'To believe your own thought, to believe that what is true for you in your private heart is true for all men,— that is genius.';

  window.KUL_DATA = { BOOKS, GROUPS, RULES, DRILLS, DRAFT, FINISHED, HEBREW, VERSIONS, EMERSON };
})();
