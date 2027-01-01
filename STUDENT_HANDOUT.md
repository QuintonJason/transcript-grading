# AI Collaboration Guide for Students

This course lets you use AI tools like ChatGPT. **How you use AI matters more than whether you use it.** You'll submit the AI conversations you had about the assignment along with your final code.

> **Instructor: fill these in before sharing this page.**
>
> - How much this counts toward the course grade: ________
> - Who can see your conversations besides me: ________
> - When your conversations will be deleted: ________
> - How to contact me with a question or concern: ________

---

## Before You Start

- **Submit only conversations about this assignment.** Please don't send your whole ChatGPT history. It can include private conversations that have nothing to do with this class.
- **Start a new chat for the assignment** and keep other topics out of it. That makes it easy to submit later.
- **Keep private details out of that chat**, such as health, money or other people's information.
- **If you can't or don't want to use ChatGPT, tell me before you start.** We'll agree on another way to show your process, and it won't cost you points.

---

## What Happens to Your Work

1. I add your conversations and code to a grading program on my computer.
2. The program highlights messages, compares your code with the AI's code and suggests a score.
3. I read your work and decide the grade. **The suggested score is not your grade.**

The program saves the conversations you submit, your code, your grade and my notes. It also keeps backup copies.

### What the program can get wrong

The suggestion comes from counting things like questions, message length and certain words. It doesn't understand your work. If most of your final code matches the AI's, the suggestion is limited, unless the assignment allows AI-written code.

- **It only recognizes English wording.** You can write to the AI in any language. If you don't use English, I'll judge those messages myself.
- **It can miss good work.** If you hit no errors or needed little help, the suggestion may be too low, or there may not be one. Tell me about your process so I can take it into account.

### If you submit code without a conversation

The program can also check code for signs that AI may have written it, such as explanatory comments and stock phrases. It may also point out techniques we haven't covered yet.

**These signs are not proof.** Students write this way too. They won't decide your grade, and I'll talk with you before drawing any conclusion.

---

## What I'm Looking For

| Area | What It Means |
|------|---------------|
| **Problem Articulation** | Did you clearly explain what you needed? |
| **Iteration Quality** | Did you build on the AI's answers? |
| **Critical Evaluation** | Did you question and understand the suggestions? |
| **Code Review** | Did you ask for feedback on your own work? |
| **Debugging** | Did you work through any errors thoughtfully? |
| **Independence** | Did you make the work your own? |

| ✅ Do This | ❌ Avoid This |
|-----------|--------------|
| Ask for explanations before code | Just say "write code for X" |
| Ask "why" and "how" questions | Accept answers you don't understand |
| Explain what you're making and why | Give vague, one-word prompts |
| Say what you expected and what happened | Say "it doesn't work" |
| Ask for feedback on your own code | Paste in AI code without changing it |

Longer messages aren't better messages. Be clear, and say what you need.

### What Costs Points

- **Handing over the work.** Asking the AI to build a whole page, feature or file for you ("make my website", "give me all the code so I can copy and paste") counts against Independence. Asking for an *example* to learn from, or for help with one part, doesn't.
- **Copying code unchanged.** AI code that ends up in your project without your own changes counts against Independence.

### What Doesn't Count Either Way

Messages that aren't about your code, like writing a story or editing an image, are meant to be left out of the score. They're still saved if you submit them, so leave those conversations out.

---

## Examples

**Strong prompt**

> "I need to create a responsive product card for my web design assignment. Before we write any code, can you explain the best approach for making cards that look good on both mobile and desktop? I want to understand CSS Grid vs Flexbox for this."

It gives the context, asks to understand first, and asks a specific question.

**Weak prompt**

> "product card html css"

It doesn't say what the card is for, what it needs to do, or what help you want.

---

## How to Submit Your Conversations

**Start early. The export can take up to 7 days to arrive.**

### 1. Export from ChatGPT

1. Sign in at **chatgpt.com** and open your profile menu.
2. Choose **Settings**, then **Data controls**.
3. Next to **Export data**, choose **Export** and confirm.
4. When the message with the link arrives, download the ZIP file. **The link stops working after 24 hours.**
5. Unzip it and find **`conversations.json`**. A large history may be split into several numbered files.

If you don't see the export option, your school may have turned it off. Tell me and we'll find another way.

### 2. Copy out only this assignment's conversation

`conversations.json` holds **every** conversation in your account, so don't submit it as it is.

1. Open the file in **VS Code**. If it's all on one line, right-click and choose **Format Document**.
2. Search for the title of your chat, as it appears in ChatGPT's sidebar. You're looking for a line like `"title": "Product card help"`.
3. Find the `{` that starts that conversation, usually on the line just above. Click the small arrow beside its line number to fold it.
4. Select the folded line and the closing `}` below it, then copy. Leave out any comma after the `}`.
5. Paste into a new file and save it as `yourname_chat.json`.
6. Open your new file and check that it has only this conversation.

Make one file for each conversation, such as `yourname_chat1.json` and `yourname_chat2.json`.

**Stuck?** Ask me for help. Please don't send the whole file instead. When you've submitted your work, delete the ZIP and `conversations.json` from any shared computer.

### 3. Submit

Send your conversation files with your final code. Don't change what the messages say.

---

## Your Feedback and Your Say

- You'll get written feedback that quotes your own messages.
- You can ask to see what was saved about your work and how your grade was decided.
- If something was misread, tell me. I can overrule what the program flagged and change your grade.

---

*Questions? Ask me before you submit.*
