const rows: [string, string, string, number, string][] = [
  ["The Art of Algebra", "Mathematics", "Patterns before formulas", 24, "Start with puzzles you can see, then meet the symbols that describe them. Your assistant slows down exactly where you need it."],
  ["Deep Reading", "Literature", "Slow pages, sharp minds", 16, "Learn to question a text, trace an argument and remember what you read long after the book is closed."],
  ["Quiet Focus", "Study Skills", "One thing at a time", 10, "Build a study ritual that survives a noisy day, with short sessions, honest breaks and a plan you can keep."],
  ["Shapes of Space", "Geometry", "Draw it to know it", 20, "Angles, proofs and solids explored by drawing them yourself, one careful line after another."],
  ["Clear Writing", "Language", "Say what you mean", 18, "Turn tangled drafts into plain, confident sentences with feedback on every paragraph."],
  ["The Curious Lab", "Science", "Ask, test, repeat", 22, "Form a guess, run the experiment and find out why it went differently. Your assistant keeps the lab notes."],
  ["World in Motion", "Geography", "Maps that explain", 14, "Follow rivers, trade and weather across the globe and see how places shape the people in them."],
  ["Night Before", "Exam Prep", "Calm, not cramming", 8, "A steady review plan that finds your weak spots early, so the last evening is for sleep."],
  ["Logic Games", "Reasoning", "Think in moves", 12, "Riddles, grids and strategy problems that teach you to reason one step ahead."],
  ["Stories of Then", "History", "Why it happened", 26, "Meet the choices behind the dates, weigh the sources and argue your own account."],
  ["Lines and Light", "Design", "Learn to notice", 15, "Composition, colour and shadow practised through small daily observations."],
  ["Open Questions", "Philosophy", "Wonder on purpose", 11, "Big questions, patient dialogue. Your assistant argues the other side until your own view is stronger."],
];

/* spine colour, spine text colour */
const tones: [string, string][] = [
  ["#0b4764", "#fff"], ["#e8e6df", "#00293f"], ["#123a50", "#fff"], ["#2b6277", "#fff"],
  ["#c9d2d6", "#00293f"], ["#051f31", "#fff"], ["#5d7d8f", "#fff"], ["#e8e6df", "#00293f"],
  ["#0f5668", "#fff"], ["#263f55", "#fff"], ["#a9bcc6", "#00293f"], ["#06334d", "#fff"],
];

export const COURSES = rows.map(([title, subject, motto, lessons, synopsis], i) => ({
  title, subject, motto, lessons, synopsis, tone: tones[i][0], text: tones[i][1],
}));
