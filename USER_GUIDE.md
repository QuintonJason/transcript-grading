# Transcript User Guide

**AI Collaboration Assessment for Educators**

Transcript helps educators assess how effectively students collaborate with AI tools like ChatGPT. Instead of asking "Did they use AI?", Transcript asks "How well did they use AI?"

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [Dashboard Overview](#dashboard-overview)
3. [Creating Assignments](#creating-assignments)
4. [Adding Student Submissions](#adding-student-submissions)
5. [Reviewing Submissions](#reviewing-submissions)
6. [Understanding the Rubric](#understanding-the-rubric)
7. [Generating Reports](#generating-reports)
8. [How Students Export ChatGPT Logs](#how-students-export-chatgpt-logs)
9. [Student Data](#student-data)
10. [Troubleshooting](#troubleshooting)

---

## Getting Started

### First-Time Setup

1. Navigate to `http://localhost:3200` in your browser
2. On first visit, you'll be prompted to create a password
3. This password protects your local data

### Logging In

After setup, enter your password to access the dashboard.

![Login Screen](docs/screenshots/01-login.png)

> **Note:** Your data is stored locally on your computer. The password protects the app's pages, but it doesn't encrypt the files. Anyone who can use your computer account can open them, so lock your computer and don't put the `data` folder on a shared one.

---

## Dashboard Overview

The dashboard provides a quick overview of your grading workload:

![Dashboard](docs/screenshots/02-dashboard.png)

### Statistics Cards

| Card | Description |
|------|-------------|
| **Assignments** | Total number of assignments created |
| **Submissions** | Total student submissions across all assignments |
| **Graded** | Submissions you've reviewed and scored |
| **Pending** | Submissions awaiting your review |

### Quick Actions

- **New Assignment** - Create a new assignment with custom rubric
- **View All Assignments** - See complete list of assignments
- **Recent Assignments** - Click any assignment to view details

---

## Creating Assignments

### Step 1: Click "New Assignment"

From the dashboard, click the **+ New Assignment** button.

### Step 2: Fill in Assignment Details

![New Assignment Form](docs/screenshots/03-new-assignment.png)

| Field | Description |
|-------|-------------|
| **Assignment Name** | Required. E.g., "Lab 3: Binary Search Tree" |
| **Description** | Optional. Instructions or context for the assignment |

### Step 3: Configure Rubric Weights

Adjust how much each dimension contributes to the final score. The default weights are:

| Dimension | Default | What It Measures |
|-----------|---------|------------------|
| Problem Articulation | 20% | How clearly they describe their needs |
| Iteration Quality | 20% | Whether they refine prompts based on responses |
| Critical Evaluation | 20% | Asking "why" and understanding suggestions |
| Code Review Engagement | 20% | Quality of code review requests |
| Debugging Process | 10% | Working through errors with AI assistance |
| Independence Shown | 10% | Modifying AI code vs. accepting verbatim |

**Students may submit code the AI wrote** is off to begin with. While it's off, the suggested score can't go above 40% if 80% or more of the final code matches the AI's. Turn it on for an assignment where using the AI's code is fine. You can change it later in Assignment Settings, then use **Rescore all**. It never limits your own grade.

> **Tip:** Adjust weights based on assignment goals. For debugging-focused labs, increase "Debugging Process" weight.

### Step 4: Create Assignment

Click **Create Assignment** to save. You'll be redirected to the assignment details page.

---

## Adding Student Submissions

> **Choose which conversations to save.** If a chat file has more than one conversation, the app lists their titles and dates, and nothing is ticked. Tick only the ones about this assignment. The rest aren't saved. You'll still see the titles, which can be private, so ask students to send only what you need.

### Step 1: Navigate to Assignment

From the dashboard or assignments list, click on an assignment to view its details.

![Assignment Detail](docs/screenshots/04-assignment-detail.png)

### Step 2: Click "Add Submission"

Click the **+ Add Submission** button in the Submissions section.

### Step 3: Fill in Submission Details

![Add Submission Form](docs/screenshots/05-add-submission.png)

| Field | Description |
|-------|-------------|
| **Student Name** | Required. The student's name for identification |
| **Chat Export** | Upload the JSON files with the conversations about this assignment. Not needed for **Code only** |
| **Final Code** | Required. Paste the student's submitted code |

### Step 4: Fill in the Form

Enter the student's name and paste their final code:

![Submission Form Filled](docs/screenshots/06-submission-filled.png)

### Step 5: Submit & Analyze

Click **Submit & Analyze** to process the submission. Transcript will:

1. Parse the chat log
2. Extract code blocks from the conversation
3. Calculate metrics (questions asked, iterations, etc.)
4. Identify key moments (questions, errors, code reviews)
5. Compare AI-generated code with final submission

### Code-Only Submissions

Choose **Code only** when there's no transcript. Instead of a suggested score, you'll see **Quotes to Ask About**: comments and phrases from the code that often appear in AI-written pages. There's no score or rating. If you set up the assignment's curriculum scope, you'll also see techniques you haven't taught yet.

**Don't treat either as proof, or base a grade on them.** Students write this way too, and an empty list doesn't show who wrote the code. Use them only to decide whether to ask a student about their process. The handout tells students these checks exist, so share it before you use them.

### Adding a Whole Class

**Batch Import** takes a CSV with the columns `student_name`, `chat_file` and, if you need it, `code_file`:

```csv
student_name,chat_file,code_file
Jane Smith,jane_chat.json,jane_smith
Li Wei,li_wei/chat.json,li_wei/index.html
```

- Put everyone in the class in the CSV, and give each chat file a different name if you can.
- `code_file` can be a file, folder or zip. Leave it blank to use the folder named after the student.
- A row marked **Choose chats** has a file with several conversations. Tick the ones to save. Until you do, that row isn't imported.
- A row marked **Needs review** isn't imported, because the app can't tell whose file it is. To settle it, put the paths of that student's chat and code in the CSV.
- A row marked **Missing Chat**, **Missing Code** or **Can't read chat** isn't imported. The row says which file is the problem and why. Fix it, upload the file again, and import: students already imported won't be added twice, as long as you stay on the page.
- Under **Files**, the app lists uploads it couldn't use, such as a damaged zip. Open **Skipped** to see what it always leaves out: images, libraries, and code files over 200 KB.
- Files that don't match any student are listed below the preview. A chat file in a student's folder is only used if the CSV names it.
- Check the file names shown for each student before you import.

---

## Reviewing Submissions

After a submission is added, click on it to open the review interface.

### The Review Interface

The review page has four main sections:

#### 1. Chat Viewer (Left Panel)

Displays the full conversation with highlights:

| Highlight Color | Meaning |
|-----------------|---------|
| 🔵 Blue | Questions asked (shows engagement) |
| 🟠 Orange | Error discussions (debugging process) |
| 🔴 Red | Very short prompts (potential red flag) |
| 🟢 Green | Code review requests (positive signal) |

#### 2. Code Diff (Center Panel)

Shows side-by-side comparison:
- **Left:** Code generated by AI during the conversation
- **Right:** Student's final submitted code
- **Highlights:** Additions, deletions, and modifications

This helps you see how much the student modified the AI's suggestions.

#### 3. Metrics Panel (Right Panel)

Quick statistics about the conversation:

| Metric | What It Shows |
|--------|---------------|
| Total Messages | Length of conversation |
| Student Messages | How much the student participated |
| Questions Asked | Engagement level |
| Code Blocks | Amount of code discussed |
| Avg Prompt Length | Effort in prompts |
| Iterations | Refinement attempts |

#### 4. Scoring Panel

Score each rubric dimension from 0% to 100%, in steps of 5. The app combines them using your rubric weights and labels the total:

| Total | Label |
|-------|-------|
| 90-100% | Excellent |
| 75-89% | Good |
| 60-74% | Satisfactory |
| 40-59% | Needs Improvement |
| 0-39% | Poor |

**The app's suggestion stays hidden until you save your own grade.** Every slider starts at **Not set**. Read the transcript and code, set all six, then save. To give a 0, click the left end of the slider, or select it and press the left arrow key.

After you save, the suggestion appears. If your total is 10 or more points away, the app asks you to write down why. You can still change your grade, and the grade record keeps the earlier one.

If you graded a student before their transcript arrived, the suggestion stays hidden until you score the transcript too.

The suggestion counts things like questions, message length and certain words. It doesn't judge understanding, so watch for these:

- **Other languages:** it only recognizes English wording, so it can score the same work lower in another language. Grade those messages yourself.
- **Students who needed little help:** if the chat shows nothing to score a dimension on, such as no bugs, the suggestion leaves it out and says so. After a single question there's no suggestion at all. Neither says anything about the quality of the work.
- **Students who handed the work over:** if they asked for a whole feature, or 80% or more of the code is the AI's, nothing is left out. Never asking for a review then lowers the score.
- **Code from somewhere else:** the app only compares with the AI code in this chat. It can't tell if the code came from another AI tool.
- **Code the AI wrote in a canvas** shows up in the chat and the comparison. Submissions added before January 2027 don't have it, so add those chats again if a student used one.
- **Students who use the right words:** asking for "feedback" and mentioning "errors" raises the score. The limit on copied code catches the clearest cases, but check the code comparison.

---

## Understanding the Rubric

### Problem Articulation (Default: 20%)

**What to look for:**
- Clear problem descriptions
- Relevant context provided
- Specific constraints mentioned
- Well-formatted code samples when asking for help

**Red flags:**
- Vague requests like "fix this"
- No context provided
- Single-word prompts

### Iteration Quality (Default: 20%)

**What to look for:**
- Follow-up questions based on AI responses
- Refining requests when output isn't quite right
- Building on previous answers

**Red flags:**
- Accepting first response without question
- No follow-up on unclear answers

### Critical Evaluation (Default: 20%)

**What to look for:**
- Asking "why" questions
- Questioning AI suggestions
- Seeking to understand, not just copy

**Red flags:**
- Never questioning AI output
- No "why" or "how" questions

### Code Review Engagement (Default: 20%)

**What to look for:**
- Requesting code reviews
- Asking about edge cases
- Discussing potential improvements

**Red flags:**
- No code review requests
- Ignoring AI suggestions for improvement

### Debugging Process (Default: 10%)

**What to look for:**
- Sharing error messages
- Working through issues step-by-step
- Understanding the fix, not just applying it

**Red flags:**
- No error discussion
- Pasting errors without context

### Independence Shown (Default: 10%)

**What to look for:**
- Modifications to AI code in final submission
- Personal touches (comments, variable names)
- Additional features not from AI

**Red flags:**
- Final code identical to AI output
- No personal modifications

---

## Example: Good vs Poor AI Collaboration

### 🟢 Example A: Strong Collaboration (Score: 90%)

**Student prompt:**
> "I need to create a responsive card component for a product listing page. Before we write any code, can you explain the best approach for making cards that look good on both mobile and desktop?"

**Follow-up after AI response:**
> "That makes sense! I've seen `minmax()` before but I don't fully understand what `auto-fit` does vs `auto-fill`. Can you explain the difference?"

**Later follow-up:**
> "I've heard of BEM naming but never understood why it's useful. Can you explain the benefits over just using regular class names?"

**What made this strong:**
- ✅ Asked for explanation before code
- ✅ Showed existing knowledge (knew about minmax)
- ✅ Asked "why" questions about BEM
- ✅ Multiple follow-up questions showing engagement

**Final code showed:**
- Added their own sale badge feature
- Included accessibility improvements (focus states, reduced motion)
- Added JavaScript interactivity not in the original request

---

### 🔴 Example B: Weak Collaboration (Score: 30%)

**Student prompt:**
> "product card html css"

**Follow-up:**
> "ok"

**Final prompt:**
> "the hover doesnt work"

**What made this weak:**
- ❌ Vague, minimal-effort prompts
- ❌ No context about responsive requirements
- ❌ No questions about CSS concepts
- ❌ No engagement with AI explanations
- ❌ Error report with no details (which element? what's the CSS?)

**Final code showed:**
- Exact copy-paste of AI output
- No comments or modifications
- Inline styles instead of proper CSS classes

---

## Sample Scored Submission

Here's how a real submission might be scored:

### Student: Jamie Chen - Responsive Card Layout Assignment

| Dimension | Score | Evidence |
|-----------|-------|----------|
| Problem Articulation | 80% | Clear initial question about responsive design with context |
| Iteration Quality | 100% | 8 follow-up messages, each building on CSS concepts learned |
| Critical Evaluation | 80% | Asked "why" about BEM, questioned auto-fit vs auto-fill |
| Code Review Engagement | 100% | Explicitly asked AI to review their modified hover effects |
| Debugging Process | 60% | One CSS issue discussed, but didn't share DevTools findings initially |
| Independence Shown | 80% | Added sale badge, custom color scheme, and JS cart functionality |

**Weighted Score: 86%**

**Feedback Notes:**
> "Excellent collaboration overall. Strong iteration and code review engagement. The questions about BEM and CSS Grid showed genuine curiosity. Could improve debugging by sharing browser DevTools output sooner. Great job adding the sale badge and interactive cart features!"

---

## Generating Reports

### Assignment Report

1. Navigate to an assignment
2. Click the **Report** button in the header
3. View or print the summary report

The report includes:
- Assignment statistics
- Score distribution chart
- Individual student results table
- Overall class performance

> **Don't show or share this report with the class.** It lists students by name and score with your notes, and names students beside each habit.

> **Tip:** Use your browser's print function (Cmd+P / Ctrl+P) to save as PDF.

### Exporting to Spreadsheet

To export grades to a CSV file for your gradebook:

1. Navigate to an assignment's **Report** page
2. Open your browser's Developer Tools (Cmd+Option+I / Ctrl+Shift+I)
3. Go to the **Console** tab
4. Paste this script and press Enter:

```javascript
// Export grades to CSV
const rows = document.querySelectorAll('table tr');
let csv = [];
rows.forEach(row => {
  const cells = row.querySelectorAll('td, th');
  const rowData = Array.from(cells).map(cell => `"${cell.textContent.trim()}"`);
  csv.push(rowData.join(','));
});
const blob = new Blob([csv.join('\n')], {type: 'text/csv'});
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = 'grades.csv';
a.click();
```

This will download a `grades.csv` file you can open in Excel or Google Sheets.

> **Grade everyone first.** Students marked Pending have no grade yet, so their score is a dash.

> **Future Feature:** A built-in "Export CSV" button is planned for a future update.

---

## How Students Export ChatGPT Logs

### Student Handout

📄 **A printable handout for students is available:** [`STUDENT_HANDOUT.md`](STUDENT_HANDOUT.md)

Fill in the four blanks at the top, and give it to students before they start the assignment. It makes promises on your behalf, so change anything you can't keep: another way to take part without ChatGPT, a talk before any conclusion about AI use, and a look at what was saved.

This handout explains:
- What AI collaboration means for their grade
- What the app saves and checks, and what it can get wrong
- How to submit only the conversations about the assignment
- Good vs. poor prompt examples
- How to ask about or challenge a result

### What to Know About Exports

- **Exports take time.** ChatGPT can take up to 7 days to send one, and the download link stops working after 24 hours. Tell students well before the due date.
- **An export is the student's whole history.** The handout shows how to copy out one conversation with VS Code. Offer help to students who find that hard.
- **The app can't read share links or pasted text.** It needs a JSON file.
- **School accounts may not allow exports.** In ChatGPT Edu, an administrator has to turn them on.

See OpenAI's [export instructions](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data) if the steps in the handout no longer match.

---

## Tips for Success

### For Educators

1. **Set Clear Expectations** - Give students the handout before they start, not when work is due
2. **Adjust Rubric Weights** - Match weights to assignment learning objectives
3. **Use Sample Submissions** - Review the sample files in `/docs/` to understand the format
4. **Grade Consistently** - Use the same standard for everyone. In a larger class, re-check the first few at the end

### For Students

1. **Export Early** - An export can take up to 7 days
2. **Use AI as a Tutor** - Ask "why" and "how", not just "what"
3. **Iterate** - Refine your prompts based on AI responses
4. **Make It Your Own** - Modify AI code to demonstrate understanding

---

## Student Data

The app saves each student's name, conversations, code, grade and your notes in `data/transcript.db`, on your computer. Backup copies go to `data/backups`, or to the folder set as `TRANSCRIPT_BACKUP_DIR`.

- **Ask your school what rules apply** to keeping, sharing and deleting student work, and whether you may keep backups in a cloud folder.
- **To show a student what you saved,** open their submission. The printable grade record shows how the grade was decided.
- **Keep it only as long as you need it,** and match the deletion date you gave students in the handout.

### Deleting a Student's Work Completely

Deleting a submission in the app isn't enough. The app makes a backup first, older backups still have the work, and the deleted text can stay hidden in the database file until you clear it.

1. Delete the submission in the app, then stop the app.
2. In the `transcript-grading` folder, clear the deleted text from the database:
   ```bash
   node -e "require('better-sqlite3')('data/transcript.db', { fileMustExist: true }).exec('VACUUM')"
   ```
3. Make a new backup without it:
   ```bash
   npm run db:backup
   ```
4. Start the app and check that everyone else's grades are right.
5. Delete every backup older than the one from step 3. If your backup folder is synced, empty that service's trash too.

> **Step 5 can't be undone.** Those backups are also your safety net for everyone else's grades, so don't skip step 4.

---

## Sample Files

The `/docs/` folder contains sample files for testing:

- `sample-chatgpt-export.json` - Example ChatGPT export showing good AI collaboration (responsive card component)
- `sample-final-code.html` - Example student submission with HTML, CSS, and JavaScript modifications
- `sample-class/` - A made-up class of 14, from beginners to experienced developers, for trying Batch Import. Upload `class.csv` as the CSV and choose the `students` folder. `expected.json` says what each student is like, so you can compare the app's suggestions with a person's reading

Use these to test the submission and review workflow.

---

## Troubleshooting

### "Cannot connect to server"

Make sure the development server is running:
```bash
cd transcript-grading
npm run dev
```

### "Couldn't use 1 file"

The message under the upload says what's wrong with each file and what to do. Files that were fine are still added. For chat exports:

- **"It isn't a complete JSON file"** or **"Every conversation in it is empty or damaged":** ask the student for a new export.
- **"It isn't a ChatGPT export":** look for a file named `conversations.json` in what the student sent.
- **"Zip files can't be used here":** unzip it, then choose the `conversations.json` file inside. Under **Final Code**, zips are fine.

### "Invalid password"

If you've forgotten your password, you can set a new one and keep all your grades.

> **Don't delete `data/transcript.db`.** It holds every assignment, submission and grade.

1. Stop the app by pressing Ctrl+C in its terminal.
2. In the `transcript-grading` folder, back up the database:
   ```bash
   npm run db:backup
   ```
   Go on only if it says `Backed up the database to` and a file name.
3. Remove the old password. This doesn't touch anything else:
   ```bash
   node -e "require('better-sqlite3')('data/transcript.db', { fileMustExist: true }).exec('DELETE FROM teachers')"
   ```
4. Start the app with `npm run dev`, open http://localhost:3200 and create a new password right away.

Browsers that are already signed in stay signed in for up to 24 hours. To sign them all out, change `SESSION_SECRET` in `.env.local` before you restart.

---

## Support

For issues or feature requests, please open an issue on the GitHub repository.

---

*Transcript - Shifting from "Don't use AI" to "How well do you use AI"*
