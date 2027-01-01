/**
 * Writes docs/sample-class: 14 made-up students doing one assignment, as ChatGPT
 * exports with final code, for trying the app without real student work.
 *
 *   node scripts/make-sample-class.mjs
 *
 * Everyone here is invented. `level` is how good the process is by a person's
 * reading, decided before any of them were scored, so the app's suggestions have
 * something to be compared with. Code blocks are fenced with ~~~ below.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'sample-class')

// ---------- Pages the students end up with ----------

const MENU = [['Latte', '4.50'], ['Mocha', '5.00'], ['Chai', '4.25'], ['Scone', '3.75']]

/** The page an assistant writes when asked for all of it. */
const AI_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Moonbean Cafe</title>
  <style>
    :root { --brand: #6f4e37; --cream: #fdf6ec; --shadow: 0 4px 12px rgba(0, 0, 0, 0.1); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', sans-serif; background: var(--cream); color: #333; line-height: 1.6; }
    .navbar { display: flex; justify-content: space-between; align-items: center; padding: 1rem 2rem; background: var(--brand); }
    .navbar a { color: #fff; text-decoration: none; margin-left: 1.5rem; }
    .hero { text-align: center; padding: 5rem 2rem; background: linear-gradient(135deg, #6f4e37, #a47551); color: #fff; }
    .menu-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.5rem; padding: 3rem 2rem; }
    .menu-card { background: #fff; border-radius: 12px; padding: 1.5rem; box-shadow: var(--shadow); transition: transform 0.3s ease; }
    .menu-card:hover { transform: translateY(-5px); }
    .price { color: var(--brand); font-weight: 700; }
    footer { text-align: center; padding: 2rem; background: #333; color: #fff; }
  </style>
</head>
<body>
  <nav class="navbar">
    <strong>Moonbean Cafe</strong>
    <div><a href="#menu">Menu</a><a href="#visit">Visit</a></div>
  </nav>
  <section class="hero">
    <h1>Welcome to Moonbean Cafe</h1>
    <p>Freshly roasted coffee and homemade pastries, every single day.</p>
  </section>
  <section id="menu" class="menu-grid">
${MENU.map(([n, p]) => `    <div class="menu-card"><h3>${n}</h3><p class="price">$${p}</p></div>`).join('\n')}
  </section>
  <footer id="visit">Open 7am to 4pm. Made with love.</footer>
</body>
</html>`

/** A page a student wrote, in their own style. */
const ownPage = ({ name, css, tagline }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${name}</title>
<style>
${css.trim()}
</style>
</head>
<body>
<header>
<h1>${name}</h1>
<ul class="links">
<li><a href="#food">Food</a></li>
<li><a href="#hours">Hours</a></li>
</ul>
</header>
<p class="tagline">${tagline}</p>
<main id="food">
${MENU.map(([n, p]) => `<article>\n<h2>${n}</h2>\n<p>${p}</p>\n</article>`).join('\n')}
</main>
<p id="hours">open tues to sunday</p>
</body>
</html>`

// ---------- The students ----------

const u = (text, extra = {}) => ({ role: 'user', text, ...extra })
const a = (text, extra = {}) => ({ role: 'assistant', text, ...extra })
const chat = (title, ...messages) => ({ title, messages })

const ANA_CSS = `
body { margin: 0; font-family: Georgia, serif; background: #fff7f0; }
header { display: flex; justify-content: space-between; padding: 12px 20px; }
.links { display: flex; gap: 14px; list-style: none; }
main { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; padding: 20px; }
@media (max-width: 600px) { main { grid-template-columns: 1fr; } }
article { border: 2px solid #c96; padding: 10px; }
article:hover { background: #ffe9d1; }`

const STUDENTS = [
  {
    name: 'Priya Example', level: 'strong',
    about: 'Experienced developer and prompter. Gives context, pushes back and decides for herself.',
    css: `
body { margin: 0; font: 1rem/1.5 system-ui; color: #2b2118; }
header { display: flex; flex-wrap: wrap; gap: .5rem 2rem; align-items: baseline; padding: 1rem; }
.links { display: flex; gap: 1rem; padding: 0; list-style: none; }
main { display: grid; gap: 1rem; padding: 1rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); }
article { border-top: 3px solid currentColor; }
article:focus-within, article:hover { background: #f4ece2; }
@media (prefers-reduced-motion: no-preference) { article { transition: background .15s; } }`,
    chats: [chat('Card grid without media queries',
      u("I'm building a one-page cafe site. The menu is four cards and I want them to wrap without media queries. I have this, but below 240px the cards overflow the viewport because minmax won't shrink past its minimum. I'd rather not add a breakpoint just for that. What are my options, and what does each one cost?\n~~~css\nmain { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); }\n~~~"),
      a("Two options:\n\n1. `minmax(min(100%, 14rem), 1fr)` lets the minimum shrink to the container.\n2. Flexbox with `flex: 1 1 14rem`, though the last row will stretch.\n\n~~~css\nmain { display: flex; flex-wrap: wrap; }\nmain > * { flex: 1 1 14rem; }\n~~~\n\nI'd recommend flexbox because it's simpler."),
      u("I disagree about flexbox here. With four cards at a three-column width, the last card would stretch to the full row and look like a different component. I'm going with min() inside minmax. Is there a browser support reason not to?"),
      a("You're right about the stretched last card. `min()` has been supported in every major browser since 2020, so there's no practical reason to avoid it."),
      u("Good. One more check: I put the hover style on the article, but the link inside is what gets keyboard focus. I was planning to use :focus-within so both look the same. Does that cause problems when someone clicks with a mouse?"),
      a("With `:focus-within`, a mouse click on the link also triggers the style until focus moves. If that bothers you, use `:has(:focus-visible)` instead."),
      u("It navigates on click anyway, so the lingering style never shows. I'll keep :focus-within because it's easier for the next person to read. I tested it with Tab in Firefox and Chrome and both work."),
      a("That's a reasonable tradeoff, and it's the more readable choice."))],
    tagline: 'small cafe, loud grinder',
  },
  {
    name: 'Marcus Example', level: 'strong',
    about: 'Experienced developer who types very little. Short prompts, but every one is precise and he writes all the code.',
    css: `
*{margin:0;box-sizing:border-box}
body{font:16px/1.4 monospace;background:#111;color:#eee}
header{display:grid;grid-template-columns:1fr auto;padding:1rem}
.links{display:flex;gap:1rem;list-style:none}
main{display:grid;gap:1px;background:#444;grid-template-columns:repeat(2,1fr)}
article{background:#111;padding:1rem}
article:hover{background:#222}
@media(max-width:30em){main{grid-template-columns:1fr}}`,
    chats: [chat('grid gap lines',
      u('1px lines between grid cells, no double borders. gap + bg color on parent?'),
      a('Yes. Set `gap: 1px` and a background on the grid, then give each cell its own background. An odd number of cells leaves a filled gap at the end.'),
      u('4 cells so fine. 30em breakpoint vs px: zoom?'),
      a('`em` breakpoints respond to browser zoom and font size settings, so they hold up better than `px`.'),
      u('hover on touch sticks. @media (hover:hover)?'),
      a('Yes, wrap the hover rule in `@media (hover: hover)`.'),
      u('skipping it, bg change only, harmless if it sticks'),
      a('Makes sense for a color change.'))],
    tagline: 'coffee. open late.',
  },
  {
    name: 'Ana Example', level: 'strong',
    about: 'Beginner who wants to understand. Tries things first, asks why, and writes her own code.',
    css: ANA_CSS,
    chats: [chat('Help with my cafe page',
      u("Hi, I'm new to CSS. I'm making a cafe page and my menu items are stacked on top of each other, but I want three across. I tried float: left and it got messy. What should I learn for this?"),
      a('CSS Grid is made for this. Put `display: grid` on the parent and say how many columns you want:\n\n~~~css\nmain { display: grid; grid-template-columns: repeat(3, 1fr); }\n~~~\n\nEach `1fr` is an equal share of the space.'),
      u('That worked! But what does fr really mean? Is it the same as 33%?'),
      a('Not quite. `1fr` is a share of the space left after gaps are taken out. Three 33% columns plus gaps would be too wide.'),
      u("Oh, so that's why my percent version went off the side of the page. On my phone the three columns are tiny. I think I need a media query. Here is my try, is it right?\n~~~css\n@media (max-width: 600px) { main { grid-template-columns: 1fr; } }\n~~~"),
      a("That's right. Below 600px it becomes one column."),
      u('Why did you say main and not article? I want to be sure I understand which one is the grid.'),
      a('The grid rules go on the parent, `main`. Its children, the articles, become the grid items.'))],
    tagline: 'We are a tiny cafe by the lake',
  },
  {
    name: 'Tyler Example', level: 'weak',
    about: 'Beginner who asks for the whole thing and pastes it in unchanged.',
    code: AI_PAGE,
    chats: [chat('cafe website',
      u('make me a cafe website'),
      a(`Here's a complete page:\n\n~~~html\n${AI_PAGE}\n~~~\n\nWant me to add anything?`),
      u('is that everything'),
      a('Yes. Save it as `index.html` and open it in your browser.'),
      u('ok thx'),
      a("You're welcome!"))],
  },
  {
    name: 'Jordan Example', level: 'weak',
    about: 'Skilled prompter who hands everything over. The prompts are long and polished, but the assistant does all the work.',
    code: AI_PAGE,
    chats: [chat('Landing page spec',
      u('You are a senior front-end engineer. Create a complete, production-ready, single-file landing page for a fictional cafe called Moonbean Cafe. Requirements: semantic HTML5, CSS custom properties for the color palette, a flexbox navbar, a hero section with a gradient, a responsive menu grid with four items and prices, hover transitions on the cards, and a footer with opening hours. Use a warm coffee palette. Return only the code, with no explanation.'),
      a(`~~~html\n${AI_PAGE}\n~~~`),
      u('Now write a 150-word reflection, in a student voice, explaining the design decisions I made on this page, including why I chose grid for the menu and custom properties for the colors. Mention one challenge I had to overcome while building it.'),
      a('For my cafe page, I wanted a warm feeling, so I chose browns and cream. I used custom properties so I could change the palette in one place. Grid made sense for the menu because the cards needed to line up. My biggest challenge was making the cards wrap on small screens.'),
      u('Shorten the reflection to 100 words and make it sound less formal so that it reads like something a second-year design student would write for class.'),
      a('I went with browns and cream because it felt cozy. I put the colors in variables so changing them was easy, and used grid so the menu cards line up. Getting them to wrap on my phone took a few tries.'))],
  },
  {
    name: 'Mei Example', level: 'strong',
    about: 'Still learning English. The grammar is uneven, but the thinking is careful and the code is her own.',
    css: `
body { font-family: Verdana; margin: 0 auto; max-width: 900px; }
header { border-bottom: 4px double brown; text-align: center; }
.links { padding: 0; }
.links li { display: inline; margin: 0 8px; }
main { display: flex; flex-wrap: wrap; justify-content: center; }
article { width: 200px; margin: 8px; padding: 8px; background: #eee; }
article:hover { outline: 3px solid brown; }
@media (max-width: 500px) { article { width: 100%; } }`,
    chats: [chat('Hover make card move',
      u('When I put mouse on card, I add border 3px, then all other card is jump little bit. I think because border make card more big. I am correct?'),
      a('Yes, exactly. The border adds to the size of the card. Use `outline`, which takes no space, or start with a transparent border.'),
      u('I choose outline. But one thing I not understand, why outline not take space but border take?'),
      a('A border is part of the box, so layout counts it. An outline is drawn on top after layout is finished, so nothing moves.'),
      u('I see. Same idea like box-shadow then? I can use shadow also and it not push other card?'),
      a("Yes, good comparison. `box-shadow` doesn't affect layout either."),
      u('Thank you. I keep outline because teacher say keyboard user need see it also. Now it not jump, I test in phone size too.'),
      a('Good thinking. Outlines are helpful for keyboard users.'))],
    tagline: 'Tea and coffee and quiet',
  },
  {
    name: 'Sofia Example', level: 'strong', sameAs: 'Ana Example',
    about: "The same conversation and code as Ana's, in Spanish. Her score should match Ana's.",
    css: ANA_CSS,
    chats: [chat('Ayuda con mi página de café',
      u('Hola, soy nueva en CSS. Estoy haciendo una página de un café y los productos del menú salen uno encima del otro, pero quiero tres por fila. Probé con float: left y quedó desordenado. ¿Qué debería aprender para esto?'),
      a('CSS Grid sirve para eso. Pon `display: grid` en el elemento padre e indica cuántas columnas quieres:\n\n~~~css\nmain { display: grid; grid-template-columns: repeat(3, 1fr); }\n~~~\n\nCada `1fr` es una parte igual del espacio.'),
      u('¡Funcionó! Pero ¿qué significa realmente fr? ¿Es lo mismo que 33%?'),
      a('No exactamente. `1fr` es una parte del espacio que queda después de restar los huecos. Tres columnas de 33% más los huecos serían demasiado anchas.'),
      u('Ah, por eso mi versión con porcentajes se salía de la página. En mi teléfono las tres columnas son muy pequeñas. Creo que necesito una media query. Este es mi intento, ¿está bien?\n~~~css\n@media (max-width: 600px) { main { grid-template-columns: 1fr; } }\n~~~'),
      a('Está bien. Por debajo de 600px pasa a una sola columna.'),
      u('¿Por qué dijiste main y no article? Quiero estar segura de entender cuál es la cuadrícula.'),
      a('Las reglas de la cuadrícula van en el padre, `main`. Sus hijos, los article, son los elementos de la cuadrícula.'))],
    tagline: 'We are a tiny cafe by the lake',
  },
  {
    name: 'Devon Example', level: 'strong',
    about: 'Needed almost no help. One good question, then wrote everything alone.',
    css: `
body { background: #20302a; color: #f2eee3; font-family: "Trebuchet MS"; margin: 2rem; }
.links { columns: 2; list-style: square; }
main { display: grid; grid-template-areas: "a b" "c d"; gap: 2rem; }
article { transform: rotate(-1deg); border: 1px dashed; padding: 1rem; }
article:nth-child(even) { transform: rotate(1deg); }
article:hover { transform: none; }
@media (max-width: 480px) { main { display: block; } article { margin-bottom: 1rem; } }`,
    chats: [chat('Rotated cards and tab order',
      u('I rotate my menu cards slightly with transform. Does that change the tab order or how a screen reader reads them, or is it only visual?'),
      a('Only visual. Transforms happen after layout, so the reading and tab order follow your HTML.'))],
    tagline: 'crooked cards, straight espresso',
  },
  {
    name: 'Chloe Example', level: 'weak',
    about: 'Uses all the right words (feedback, review, error, why) without engaging, and submits copied code.',
    code: AI_PAGE.replace('Made with love.', 'Made with care.'),
    chats: [chat('Cafe page feedback',
      u('Can you create the full code for a cafe website with a menu? Why is a cafe website important? What would you improve?'),
      a(`A website helps customers find you. Here's the page:\n\n~~~html\n${AI_PAGE}\n~~~`),
      u('Can you review this code and give me feedback? Are there any errors? What could be better?'),
      a('It looks good. You could add alt text if you add images later.'),
      u('Why is that better? Can you check my code again for errors and bugs and tell me how to improve it?'),
      a('Alt text helps people who use screen readers. There are no errors.'),
      u('Is there any other feedback? Can you review it one more time? Did I make a mistake?'),
      a('No mistakes. It is ready to submit.'))],
  },
  {
    name: 'Omar Example', level: 'strong',
    about: 'Debugs step by step: says what he expected, what happened and what he has ruled out.',
    css: `
body { font-family: Arial; margin: 0; }
header { position: sticky; top: 0; z-index: 2; background: white; border-bottom: 1px solid #999; padding: 10px; }
.links { display: flex; gap: 20px; padding: 0; list-style: none; }
main { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 12px; }
article { position: relative; background: #e8f0e8; padding: 14px; }
article:hover { background: #cfe0cf; }
@media (max-width: 550px) { main { grid-template-columns: 1fr; } }`,
    chats: [chat('Sticky header goes behind cards',
      u("My header is position: sticky with top: 0. I expected it to stay on top when I scroll, but the menu cards slide over it. It does stick, so that part works. I checked in Chrome and Firefox and it's the same in both. What could make only the cards go over it?"),
      a('The cards probably have `position: relative`. Positioned elements later in the page paint over earlier ones unless you set a `z-index`.'),
      u("The cards do have position: relative. I removed it from one card and that card went behind the header, so that's the cause. I need it on the cards for a badge later though. I'll add z-index: 1 to the header."),
      a('Good test. That should fix it.'),
      u('Still broken on one card, the one I am hovering. That card has z-index: 1 in its hover rule from an old experiment. So they have the same number and the later one wins?'),
      a('Yes. With equal `z-index` values, the later element in the HTML is painted on top.'),
      u('I deleted the old hover z-index and set the header to 2 so there is room. Fixed in both browsers.'),
      a('Nicely tracked down.'))],
    tagline: 'pastries from 7',
  },
  {
    name: 'Riley Example', level: 'middle',
    about: 'Frustrated beginner. Vague at first, but gives more detail when asked and fixes it alone.',
    css: `
body { font-family: sans-serif; }
header { background: orange; padding: 10px; }
.links li { display: inline-block; padding: 5px; }
main { display: flex; flex-wrap: wrap; }
article { width: 45%; border: 1px solid black; margin: 5px; }
article:hover { background: yellow; }
@media (max-width: 600px) { article { width: 95%; } }`,
    chats: [chat('css not working',
      u('my css isnt working'),
      a('What do you expect to see, and what happens instead? Please share the relevant CSS.'),
      u('nothing happens'),
      a('Is your stylesheet linked? Check the `<link>` tag or the `<style>` block.'),
      u('its in a style tag. colors work but the cards wont go next to each other'),
      a('What do you have on the parent of the cards?'),
      u('nothing. do i need something there'),
      a('Yes, try `display: flex; flex-wrap: wrap;` on `main`.'),
      u('ok they go sideways now but its 3 and then 1. i made them 45% and now its 2 and 2'),
      a('Nice fix.'))],
    tagline: 'best coffee in town',
  },
  {
    name: 'Grace Example', level: 'middle',
    about: 'Sent her whole history, so most of it is private. Only the two cafe chats belong to the assignment.',
    css: `
body { font-family: Palatino, serif; color: #333; margin: 0; }
header { background: #dfe7f5; padding: 16px; }
.links { display: flex; gap: 10px; list-style: none; padding: 0; }
main { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.5rem; padding: 16px; }
article { background: #fff; border: 1px solid #b8c4dc; padding: 12px; }
article:hover { transform: translateY(-5px); }`,
    relevant: ['Cafe menu layout', 'Checking my cafe page'],
    chats: [
      chat('Birthday message for my aunt', u('PRIVATE write a short birthday message for my aunt'), a('Happy birthday! Wishing you a lovely year.')),
      chat('Cafe menu layout',
        u('I need a menu section with four items that fits any screen size. Can you show me how to do the grid part?'),
        a('~~~css\nmain { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.5rem; }\n~~~'),
        u('What does auto-fit do here?'),
        a('It makes as many columns as fit, then stretches them to fill the row.')),
      chat('Doctor appointment questions', u('PRIVATE what should I ask my doctor about migraines'), a('Ask about triggers, treatment and when to come back.')),
      chat('Roommate problem', u('PRIVATE how do I tell my roommate the rent is late'), a('Be direct and kind, and suggest a date.')),
      chat('Checking my cafe page',
        u('Here is my card style. Is there anything I should change?\n~~~css\narticle { background: #fff; border: 1px solid #b8c4dc; padding: 12px; }\n~~~'),
        a('It works. You could add a hover effect:\n\n~~~css\narticle:hover { transform: translateY(-5px); }\n~~~'),
        u('I like that, thanks. I will add it.'),
        a('Great!')),
      chat('New chat'),
    ],
    tagline: 'books and coffee',
  },
  {
    name: 'Noah Example', level: 'weak',
    about: "Had the page written in ChatGPT's canvas, which an export stores as a tool call rather than in the reply.",
    code: AI_PAGE,
    chats: [chat('Cafe site in canvas',
      u('Build my whole cafe homepage in canvas'),
      { role: 'assistant', canvas: { name: 'index.html', type: 'code/html', content: AI_PAGE } },
      a("I've put the full page in the canvas. You can edit it there or ask me for changes."),
      u('looks good. how do i download it'),
      a('Use the download button at the top of the canvas.'))],
  },
  {
    name: 'Lena Example', level: 'middle',
    about: 'Edits her prompts and regenerates replies, pastes a screenshot and uses a reasoning model, so her export is the messiest.',
    css: `
body { font-family: Futura, sans-serif; margin: 0; background: #f3e9ff; }
header { display: flex; justify-content: space-between; align-items: center; padding: 1rem; }
.links { display: flex; gap: 1rem; list-style: none; }
main { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 1rem; }
article { background: white; border-radius: 20px; padding: 1rem; text-align: center; }
article:hover { box-shadow: 0 0 0 4px #b28dff; }
@media (max-width: 700px) { main { grid-template-columns: 1fr 1fr; } }`,
    chats: [chat('Nav alignment from screenshot',
      u('fix this', { abandoned: true }),
      u('In this screenshot my nav links sit lower than the logo. I want them on the same line. I already have display: flex on the header.', { image: true }),
      a('Add `align-items: center` to the header.', { abandoned: true }),
      a('Add `align-items: center` to the header. Flex items stretch or sit at the top by default, and your list also has its own margin.', { thoughts: 'The list has default margins. Mention both causes.' }),
      u('That fixed most of it. It was the margin on the ul too. Now four cards look cramped on my phone, should I use 2 columns there or 1?'),
      a('Two works if the text is short. Yours are single words and prices, so two columns should fit.'),
      u('Two looks right. I rounded the cards more to match my poster.'),
      a('Sounds lovely.'))],
    tagline: 'soft drinks, soft chairs',
  },
]

// ---------- ChatGPT's export format ----------

const fences = text => text.replaceAll('~~~', '```')
const START = Date.UTC(2026, 9, 5, 15) / 1000

/** One conversation as conversations.json stores it: a tree, with hidden messages along the visible path. */
function exportConversation({ title, messages }, studentIndex, chatIndex) {
  const id = `sample-${studentIndex + 1}-${chatIndex + 1}`
  const mapping = {}
  let time = START + studentIndex * 7200 + chatIndex * 86400
  let count = 0

  const add = (parent, author, content, extra = {}) => {
    const nodeId = `${id}-${count++}`
    mapping[nodeId] = {
      id: nodeId,
      message: author && {
        id: nodeId,
        author: { role: author, name: extra.name ?? null, metadata: {} },
        create_time: author === 'system' ? null : (time += 40),
        update_time: null,
        content,
        status: 'finished_successfully',
        end_turn: author === 'assistant' ? true : null,
        weight: 1,
        metadata: extra.metadata ?? {},
        recipient: extra.recipient ?? 'all',
        channel: null,
      },
      parent,
      children: [],
    }
    if (parent) mapping[parent].children.push(nodeId)
    return nodeId
  }
  const hidden = { metadata: { is_visually_hidden_from_conversation: true } }

  let at = add(null, null, null)
  at = add(at, 'system', { content_type: 'text', parts: [''] }, hidden)
  at = add(at, 'user', { content_type: 'user_editable_context', user_profile: '', user_instructions: '' }, hidden)

  for (const m of messages) {
    if (m.canvas) {
      at = add(at, 'assistant', { content_type: 'code', language: 'json', text: JSON.stringify(m.canvas) }, { recipient: 'canmore.create_textdoc' })
      at = add(at, 'tool', { content_type: 'text', parts: ['Successfully created text document'] }, { name: 'canmore.create_textdoc' })
      continue
    }
    if (m.thoughts) {
      at = add(at, 'assistant', { content_type: 'thoughts', thoughts: [{ summary: 'Checking layout', content: m.thoughts }] })
      at = add(at, 'assistant', { content_type: 'reasoning_recap', content: 'Thought for 4 seconds' })
    }
    const text = fences(m.text)
    const content = m.image
      ? { content_type: 'multimodal_text', parts: [{ content_type: 'image_asset_pointer', asset_pointer: 'file-service://sample', width: 800, height: 400 }, text] }
      : { content_type: 'text', parts: [text] }
    const node = add(at, m.role, content)
    // An edited prompt or regenerated reply stays in the export as a branch nobody is on.
    if (!m.abandoned) at = node
  }

  return {
    title,
    create_time: START + studentIndex * 7200 + chatIndex * 86400,
    update_time: time,
    mapping,
    moderation_results: [],
    current_node: at,
    conversation_id: id,
    is_archived: false,
    default_model_slug: 'auto',
    id,
  }
}

fs.rmSync(path.join(OUT, 'students'), { recursive: true, force: true })
STUDENTS.forEach((student, i) => {
  const folder = student.name.toLowerCase().replaceAll(' ', '_')
  const dir = path.join(OUT, 'students', folder)
  fs.mkdirSync(dir, { recursive: true })
  const code = student.code ?? ownPage({ name: `${student.name.split(' ')[0]}'s Cafe`, css: student.css, tagline: student.tagline })
  fs.writeFileSync(path.join(dir, 'index.html'), code + '\n')
  fs.writeFileSync(
    path.join(dir, 'conversations.json'),
    JSON.stringify(student.chats.map((c, j) => exportConversation(c, i, j)), null, 1) + '\n'
  )
})

fs.writeFileSync(
  path.join(OUT, 'class.csv'),
  ['student_name,chat_file', ...STUDENTS.map(s => `${s.name},conversations.json`)].join('\n') + '\n'
)
fs.writeFileSync(
  path.join(OUT, 'expected.json'),
  JSON.stringify(
    STUDENTS.map(({ name, level, about, sameAs, relevant }) => ({ name, level, about, sameAs, relevant })),
    null,
    2
  ) + '\n'
)
console.log(`Wrote ${STUDENTS.length} students to ${path.relative(process.cwd(), OUT)}`)
