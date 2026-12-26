'use strict';
// Page data for Letter Bloom. See tools/new-games.js for the fields.
module.exports = {
    slug: 'word-wheel', title: 'Letter Bloom', tag: 'Brain', tagClass: '', category: 'brain', v: '20261226-b10',
    desc: 'Swipe across the petals of a glowing flower to spell words, always with the centre letter, and grow it before the moon sets.',
    meta: 'Letter Bloom: a night garden word game. Swipe the letters on a glowing flower to spell words that use the centre letter, find the word that uses every letter, and grow the Grand Bloom over eight nights. Free in your browser.',
    intro: 'Letters sit on the petals of a glowing flower. <strong>Swipe</strong> across them to spell words of three letters or more. Every word must use the <strong>centre letter</strong>, and each petal only once. Reach each night\'s goal before the moon sets.',
    hint: 'Phone: swipe across the petals, or tap them and press Enter. Mouse: drag or click. Keys: type the letters, Enter to try a word, Backspace to undo, Space to shuffle.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Night', init: '1/8' }, { id: 'buds', label: 'Buds', init: 2 }, { id: 'seeds', label: 'Seeds', init: 0 }],
    howIntro: 'Each night a new flower opens with six to eight letters. Spell as many words as you can before the moon crosses the sky. Every word you find makes the flower grow.',
    how: [
      '<strong>Swipe</strong> from petal to petal to spell a word and let go to try it. Slide back to the last petal to take a letter off. You can also tap petals one by one and press <strong>Enter</strong>, or tap the word.',
      '<strong>Rules:</strong> three letters or more, the centre letter in every word, and each petal used once at most. Longer words score much more: 3 points for three letters up to 25 for eight.',
      '<strong>Goal:</strong> the bar at the top shows tonight\'s goal. Reach it, then press <strong>Next</strong> to move on early, or keep finding words until the moon sets. Half the time you have left is carried into the next night.',
      '<strong>Full Bloom:</strong> one word always uses every letter. Find it for a big bonus.',
      '<strong>New things</strong> arrive one night at a time: a golden petal that doubles a word, hint seeds, a petal whose letter turns after every word, a secret word shown only by its length, and moonbeam chains for quick words.',
      '<strong>Hint seeds:</strong> spend one to see part of a word, or keep it: each seed you keep adds +20 when the run ends.',
      '<strong>Buds:</strong> if the moon sets before you reach the goal, a bud opens and you try that night again with a new flower. With no buds left, the run ends.',
      '<strong>The Grand Bloom</strong> is night 8, an eight letter flower. Grow it to finish the garden, then go on with encore blooms for score.',
      '<strong>Keyboard:</strong> type the letters, <kbd>Enter</kbd> tries the word (or goes to the next night once the goal is met), <kbd>Backspace</kbd> undoes, <kbd>Space</kbd> shuffles, <kbd>1</kbd> uses a seed, <kbd>2</kbd> goes to the next night. <kbd>Esc</kbd> pauses.',
      '<strong>Today\'s run</strong> gives everyone the same flowers for the day.'
    ],
    art: `<defs><linearGradient id="art-word-wheel-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060815"/><stop offset="0.6" stop-color="#151c44"/><stop offset="1" stop-color="#2a1d4f"/></linearGradient>
<radialGradient id="art-word-wheel-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#f472b6" stop-opacity="0.55"/><stop offset="0.6" stop-color="#8b5cf6" stop-opacity="0.18"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-word-wheel-core" cx="0.5" cy="0.4" r="0.6"><stop offset="0" stop-color="#ffc1e0"/><stop offset="1" stop-color="#f472b6"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-word-wheel-sky)"/>
<g fill="#cfe0ff"><circle cx="40" cy="30" r="1.2"/><circle cx="90" cy="60" r="0.9"/><circle cx="330" cy="40" r="1.3"/><circle cx="360" cy="90" r="0.8"/><circle cx="60" cy="120" r="0.8"/><circle cx="300" cy="20" r="0.9"/><circle cx="140" cy="24" r="1"/></g>
<circle cx="345" cy="46" r="13" fill="#eef3ff"/><circle cx="345" cy="46" r="24" fill="#cfe0ff" fill-opacity="0.12"/>
<path d="M0 205 Q60 188 120 200 T240 196 T400 202 V225 H0Z" fill="#0a0e22"/>
<path d="M196 222 C206 190 190 160 200 128" stroke="#a3e635" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M199 186 q-22 -14 -34 -4 q14 10 34 4z" fill="#a3e635" fill-opacity="0.8"/><path d="M201 168 q20 -14 32 -6 q-12 12 -32 6z" fill="#7cc83c"/>
<circle cx="200" cy="104" r="92" fill="url(#art-word-wheel-glow)"/>
<g fill="#8b5cf6" fill-opacity="0.28" stroke="#f472b6" stroke-opacity="0.5" stroke-width="1.2">
<path d="M200 104 C190 80 194 40 200 22 C206 40 210 80 200 104Z"/><path d="M200 104 C178 98 148 72 140 56 C160 62 186 86 200 104Z"/><path d="M200 104 C222 98 252 72 260 56 C240 62 214 86 200 104Z"/>
<path d="M200 104 C176 112 146 136 138 152 C158 146 186 122 200 104Z"/><path d="M200 104 C224 112 254 136 262 152 C242 146 214 122 200 104Z"/></g>
<path d="M163 66 L200 40 L200 104 L247 132" stroke="#35d9f2" stroke-opacity="0.45" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M163 66 L200 40 L200 104 L247 132" stroke="#ffffff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<g font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="900" text-anchor="middle">
<g stroke-width="2"><circle cx="200" cy="40" r="17" fill="#35d9f2" stroke="#ffffff"/><circle cx="163" cy="66" r="17" fill="#35d9f2" stroke="#ffffff"/><circle cx="238" cy="70" r="17" fill="#14183a" stroke="#35d9f2"/><circle cx="152" cy="132" r="17" fill="#14183a" stroke="#35d9f2"/><circle cx="247" cy="132" r="17" fill="#ffd166" stroke="#ffffff"/></g>
<circle cx="200" cy="104" r="21" fill="url(#art-word-wheel-core)" stroke="#ffffff" stroke-width="2.5"/>
<text x="200" y="47" font-size="19" fill="#0b0d1a">L</text><text x="163" y="73" font-size="19" fill="#0b0d1a">G</text><text x="238" y="77" font-size="19" fill="#f4f6ff">E</text><text x="152" y="139" font-size="19" fill="#f4f6ff">B</text><text x="247" y="139" font-size="19" fill="#3a2a00">W</text><text x="200" y="111" font-size="21" fill="#2a0f2f">O</text></g>
<g font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="900"><rect x="22" y="22" width="86" height="30" rx="15" fill="#0a0c1e" fill-opacity="0.85" stroke="#35d9f2" stroke-opacity="0.7"/><text x="65" y="43" font-size="17" text-anchor="middle" fill="#ffffff">GLOW</text></g>
<g fill="#ffd166"><circle cx="268" cy="96" r="2"/><circle cx="130" cy="96" r="1.6"/><circle cx="214" cy="160" r="1.6"/></g>`
  };
