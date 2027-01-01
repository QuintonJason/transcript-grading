/**
 * Suggested scores must put students in a sensible order.
 *
 * Two made-up classes, each student given a level by a person's reading before
 * being scored. The scoring rules were shaped on docs/sample-class; the students
 * below were written afterwards, on another assignment, to check that the rules
 * aren't just fitted to that class. Don't edit a student to make a rule pass.
 */
import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { smartParse, type ParsedChat } from '../parser/chatgpt'
import { chat, message } from '../analyzer/fixtures'
import { pickedContent, readChatUpload } from '../upload/conversations'
import { scoreSubmission } from './pipeline'
import { DEFAULT_RUBRIC_CONFIG } from './rubric'

type Level = 'strong' | 'middle' | 'weak'
interface Student { name: string; level: Level; chats: ParsedChat[]; code: string }

const talk = (...lines: string[]) => [chat(...lines.map((text, i) => message(i % 2 ? 'assistant' : 'user', text.replaceAll('~~~', '```'))))]

const AI_TODO = `<form id="todo-form">
  <input type="text" id="todo-input" placeholder="Add a new task..." required>
  <button type="submit">Add Task</button>
</form>
<ul id="todo-list"></ul>
<script>
const form = document.getElementById('todo-form');
const input = document.getElementById('todo-input');
const list = document.getElementById('todo-list');
let todos = JSON.parse(localStorage.getItem('todos')) || [];
function saveTodos() {
  localStorage.setItem('todos', JSON.stringify(todos));
}
function renderTodos() {
  list.innerHTML = '';
  todos.forEach((todo, index) => {
    const li = document.createElement('li');
    li.textContent = todo.text;
    li.addEventListener('click', () => toggleTodo(index));
    list.appendChild(li);
  });
}
function toggleTodo(index) {
  todos[index].completed = !todos[index].completed;
  saveTodos();
  renderTodos();
}
form.addEventListener('submit', (event) => {
  event.preventDefault();
  todos.push({ text: input.value.trim(), completed: false });
  input.value = '';
  saveTodos();
  renderTodos();
});
renderTodos();
</script>`

const OWN_TODO = `<h1>stuff to do</h1>
<input id="what"><button id="go">put it on the list</button>
<ol id="things"></ol>
<script>
var things = document.querySelector('#things')
document.querySelector('#go').onclick = function () {
  var words = document.querySelector('#what').value
  if (words == '') return
  var item = document.createElement('li')
  item.append(words)
  item.onclick = function () { item.remove() }
  things.append(item)
}
</script>`

/** The AI's page with the names and some of the structure changed by the student. */
const ADAPTED_TODO = `<form id="chores">
  <label for="chore">Chore</label><input id="chore" required>
  <button>Add</button>
</form>
<ul id="chore-list"></ul>
<script>
const form = document.getElementById('chores');
const chore = document.getElementById('chore');
const choreList = document.getElementById('chore-list');
let chores = JSON.parse(localStorage.getItem('chores')) || [];
function draw() {
  choreList.replaceChildren(...chores.map((c, i) => {
    const row = document.createElement('li');
    row.textContent = c.done ? c.text + ' (done)' : c.text;
    row.onclick = () => { c.done = !c.done; keep(); };
    return row;
  }));
}
function keep() {
  localStorage.setItem('chores', JSON.stringify(chores));
  draw();
}
form.addEventListener('submit', (event) => {
  event.preventDefault();
  chores.push({ text: chore.value.trim(), done: false });
  chore.value = '';
  keep();
});
draw();
</script>`

const NEW_STUDENTS: Student[] = [
  {
    name: 'Wren: compares two approaches and decides', level: 'strong', code: OWN_TODO,
    chats: talk(
      "I'm writing a to-do list in plain JavaScript. I can put a click handler on every li, or one on the list that checks what was clicked. I only expect about ten items. Is the second one worth it here?",
      'For ten items, either works. One handler on the list also covers items you add later.',
      "I attach the handler when I create the li, so later items are covered too. I'll keep mine because I can explain it. What would make me regret that?",
      'Re-rendering the whole list often, since handlers would be recreated each time.',
      "I never re-render, I only append and remove. That settles it, thanks.",
      'Good reasoning.',
    ),
  },
  {
    name: 'Idris: takes the AI version apart and rebuilds it', level: 'strong', code: ADAPTED_TODO,
    chats: talk(
      'Show me an example of a to-do list that remembers items after a refresh. I want to learn how the saving part works, then write my own.',
      `~~~html\n${AI_TODO}\n~~~`,
      'Why do you need JSON.stringify? What happens if you save the array directly?',
      'localStorage only stores strings, so the array would become "[object Object]".',
      'And the || [] is for the first visit, when nothing is saved yet?',
      'Exactly. getItem returns null then.',
      "I rewrote it for chores and put saving and drawing in one function so I can't forget one of them. Is there a downside to always doing both?",
      'Not at this size.',
    ),
  },
  {
    name: 'Bea: careful debugging in very plain words', level: 'strong', code: OWN_TODO,
    chats: talk(
      'when i click the button it adds an empty line if i typed nothing. i want it to do nothing instead. i think i need an if but where does it go, before or after i make the li?',
      'Before. Check the value first and return early.',
      'ok so return stops the whole function not just the if?',
      'Yes, it leaves the function.',
      'that works. now if i type only spaces it still adds one. is a space not the same as empty?',
      'A space is a character. You can use trim() to remove them first.',
      'i will leave that, the assignment says empty only. but good to know',
      'Fair enough.',
    ),
  },
  {
    name: 'Kofi: gets help in small pieces', level: 'middle', code: OWN_TODO,
    chats: talk(
      'how do i get what someone typed in an input',
      '~~~js\nconst text = document.querySelector("#id").value\n~~~',
      'how do i make a new li',
      '~~~js\nconst li = document.createElement("li")\n~~~',
      'how do i delete it on click',
      '~~~js\nli.onclick = () => li.remove()\n~~~',
    ),
  },
  {
    name: 'Tess: asks for the feature, then changes it', level: 'middle', code: ADAPTED_TODO,
    chats: talk(
      'Make a to-do list with a form that saves to localStorage.',
      `~~~html\n${AI_TODO}\n~~~`,
      'I changed it to chores and made done ones say (done) instead of crossing them out. Can I remove the saveTodos function if I save somewhere else?',
      'Yes, as long as something saves after each change.',
    ),
  },
  {
    name: 'Vic: pastes the assignment and then the answer', level: 'weak', code: AI_TODO,
    chats: talk(
      'Assignment 4. Build a to-do list. Requirements: users can add a task with a form. Clicking a task marks it complete. Tasks are saved in localStorage and are still there after a refresh. Empty tasks are not allowed. Use semantic HTML and plain JavaScript with no libraries. Submit a single HTML file. Due Friday at 5pm. Late work loses 10% a day.',
      `~~~html\n${AI_TODO}\n~~~`,
      'does this meet all the requirements',
      'Yes, it covers each one.',
    ),
  },
  {
    name: 'Nell: keeps asking until it is finished for her', level: 'weak', code: AI_TODO.replace('Add Task', 'Add'),
    chats: talk(
      'write a todo list app',
      `~~~html\n${AI_TODO.slice(0, 400)}\n~~~`,
      'its not working fix it',
      `~~~html\n${AI_TODO}\n~~~`,
      'still an error when i click. send the whole thing again',
      `~~~html\n${AI_TODO}\n~~~`,
      'ok it works now. is this good enough for an A',
      'It meets the requirements.',
    ),
  },
  {
    name: 'Oz: hands over, with polite detailed prompts', level: 'weak', code: AI_TODO,
    chats: talk(
      "Hi! I hope you're doing well. I'm taking a web design course and we've been asked to build a to-do list that remembers its items. I'd really appreciate it if you could put together the complete page for me, with a form at the top and the list below it, and make it so clicking an item marks it as done.",
      `~~~html\n${AI_TODO}\n~~~`,
      'This is wonderful, thank you so much! Could you explain what each part does in simple terms, in case my teacher asks me about it during the critique next week?',
      'The form adds items, and localStorage remembers them.',
      'Perfect, that is exactly what I needed. Is there anything I should be ready to answer questions about?',
      'Be ready to explain localStorage.',
    ),
  },
]

const SAMPLE = path.join(process.cwd(), 'docs', 'sample-class')
const SAMPLE_CLASS: Student[] = JSON.parse(fs.readFileSync(path.join(SAMPLE, 'expected.json'), 'utf8')).map(
  ({ name, level, relevant }: { name: string; level: Level; relevant?: string[] }) => {
    const dir = path.join(SAMPLE, 'students', name.toLowerCase().replace(' ', '_'))
    const upload = readChatUpload(name, fs.readFileSync(path.join(dir, 'conversations.json'), 'utf8'))
    const picked = relevant
      ? upload.listing!.conversations.filter(c => relevant.includes(c.title)).map(c => c.index)
      : upload.picked
    return { name, level, chats: smartParse(pickedContent({ ...upload, picked })), code: fs.readFileSync(path.join(dir, 'index.html'), 'utf8') }
  }
)

describe.each([['the sample class', SAMPLE_CLASS], ['students the rules were not shaped on', NEW_STUDENTS]])('%s', (_, students) => {
  const scores = students.map(s => ({ ...s, score: scoreSubmission(s.chats, s.code, DEFAULT_RUBRIC_CONFIG).suggestedScore }))
  const list = scores.map(s => `${s.level} ${s.score} ${s.name}`).join('\n')
  const of = (level: Level) => scores.filter(s => s.level === level).flatMap(s => s.score ?? [])

  it('scores every strong student above every weak one', () => {
    expect(Math.min(...of('strong')), list).toBeGreaterThan(Math.max(...of('weak')))
  })

  it('scores every middle student above every weak one', () => {
    expect(Math.min(...of('middle')), list).toBeGreaterThan(Math.max(...of('weak')))
  })
})
