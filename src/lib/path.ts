/** The long road: from "What is a server?" to mastery, in seven levels. Every part of the course belongs to exactly one level. */
import { PARTS } from './syllabus.ts';

export type Level = {
  slug: string; name: string; from: string; to: string; why: string; parts: string[];
  /** Honest signs that you may move on. */
  can: string[];
  /** The machine you build from nothing. `file` is in labs/. */
  lab: { file: string; title: string; idea: string; change: string[] };
  /** Things to do away from this website. */
  practice: string[];
  explain: string;
  /** Capstone projects that fit here: ids in src/content/projects. */
  projects: string[];
  source: { title: string; year: number; look: string };
};

export const LEVELS: Level[] = [
  {
    slug: 'curious', projects: [], name: 'Curious', parts: ['foundations'],
    from: 'You use apps every day and have no idea what happens behind the glass.', to: 'You can follow one request all the way there and back, and say how long each step takes.',
    why: 'Everything later is a repair for some weakness of one simple picture: somebody asks, and a machine answers. If this picture is firm, nothing after it is mysterious.',
    can: ['Describe the way of a request from the keyboard to the server and back, without notes', 'Say why an average hides the people who suffer', 'Estimate the traffic of an app you use, to the right number of zeros', 'Explain what “three nines” means in hours', 'Ask five good questions before proposing a solution'],
    lab: { file: '1_server', title: 'A web server from a socket', idea: 'A web server sounds like something enormous. It is a program that reads some lines of text and writes some lines back. You build one, and then see why a server must not serve people one after another.', change: ['Add a page `/time` that answers with the present time.', 'Send 200 visitors instead of 8. What happens to the slowest?', 'Open the address in your browser, print the request, and find your browser’s name in it.'] },
    practice: ['Open your browser’s network panel (F12) on a site you like. Find the slowest request and say why it might be slow.', 'Draw what happens when you send a photo to a friend. Keep the drawing. You will laugh at it in level 4.', 'Estimate how many messages your family group writes in a year, and how much space they take.'],
    explain: 'Explain to somebody who does not work with computers what a server is. If they can tell it back to you, you have understood it.',
    source: { title: 'End-to-End Arguments in System Design, by Saltzer, Reed and Clark', year: 1984, look: 'Read only the first half. Find the one question it asks about every feature: at which end does this belong?' },
  },
  {
    slug: 'builder', projects: [], name: 'Builder', parts: ['apis', 'scaling', 'caching'],
    from: 'You understand one server.', to: 'You can design an app that survives its first hundred thousand people.',
    why: 'Now things grow. You learn how programs talk to each other, how one server becomes many, and how to avoid doing the same work twice. These three ideas carry most of the websites in the world.',
    can: ['Design an API that a stranger can use without asking you', 'Make any request safe to repeat', 'Say which part of a system will give way first, and how you would find out', 'Choose where to cache, for how long, and what happens when it is wrong', 'Turn off any one server in your design without anybody noticing'],
    lab: { file: '2_cache', title: 'An LRU cache that survives a crowd', idea: 'You build the famous cache from a dictionary and a chained list, and then send 200 people at once to an empty one. The simple version sends all of them to the database. A few more lines fix it.', change: ['Let the database fail every third time. Do all 200 people get an answer? Should they?', 'Give each entry a slightly random lifetime. Why does this help?', 'Return the old value while the new one is being fetched.'] },
    practice: ['Take a public API you know and write down what you would design differently, with reasons.', 'Start two copies of your server from level 1, and put nginx or a small Python program in front of them. Stop one copy while requests are running.', 'Look at the caching headers of three large websites. What do they allow, and for how long?'],
    explain: 'Explain why adding a server sometimes makes nothing faster.',
    source: { title: 'Architectural Styles and the Design of Network-based Software Architectures, by Roy Fielding, chapter 5', year: 2000, look: 'The original description of REST. Compare it with what people call REST today.' },
  },
  {
    slug: 'keeper', projects: ['url-shortener'], name: 'Keeper of data', parts: ['databases', 'scaling-data'],
    from: 'You can multiply servers, because they remember nothing.', to: 'You know what a database does with your data, and how to spread it over many machines without losing any.',
    why: 'Servers can be thrown away. Data cannot. Here the difficult questions begin, and here professionals and beginners part. Take your time on this level.',
    can: ['Say what is on the disk after an INSERT, and in which order it got there', 'Read a query plan, and add the right index at the first attempt', 'Name three ways to stop two people from buying the last item', 'Choose a shard key and say what it makes difficult', 'Explain what is lost when a leader dies'],
    lab: { file: '3_store', title: 'A database that survives a crash', idea: 'About a hundred lines: a file to which you only add, an index in memory, and a checksum for each entry. Then you cut the power in the middle of a write, and see how the store finds its way back.', change: ['Damage one byte in the middle of the file. What does the store do, and is this what you want?', 'Remove the `os.fsync` and measure how much faster writing becomes. What did you pay with?', 'Send every entry to a second store as well. You have built replication.'] },
    practice: ['Install PostgreSQL, fill a table with a million rows, and use EXPLAIN ANALYZE before and after adding an index.', 'Open two database windows and create a lost update on purpose. Then prevent it in two different ways.', 'Start a database with one copy. Write in a loop, kill the leader, and count what is missing.'],
    explain: 'Explain to a colleague why “just add more database servers” is a harder sentence than “just add more web servers”.',
    source: { title: 'Dynamo: Amazon’s Highly Available Key-value Store', year: 2007, look: 'Section 4. You will recognise the ring, the quorum and the hinted handoff. Then look for what the application has to do itself.' },
  },
  {
    slug: 'navigator', projects: ['chat', 'news-feed'], name: 'Navigator of the uncertain', parts: ['async', 'distributed', 'reliability'],
    from: 'You can keep data on many machines.', to: 'You can build something reliable out of parts that fail, lie about the time and lose messages.',
    why: 'This is the deepest water in the course. Messages get lost, clocks disagree, and machines die in the middle of a sentence. Whoever is calm here has understood distributed systems.',
    can: ['Say what “exactly once” really means, and what it does not', 'Follow Raft through a failed leader on paper', 'Choose the weakest consistency that is still good enough, and defend it', 'List everything that can go wrong with one single network call', 'Stop a small failure from becoming a large one'],
    lab: { file: '4_delivery', title: 'Money over a network that loses messages', idea: '1,000 coins travel through a network that swallows one message in five. If you send once, money is missing. If you repeat, money is invented. You find the third way.', change: ['Let messages arrive in the wrong order. Which kinds of change survive this, and which do not?', 'The list of seen messages grows for ever. When may you forget one?', 'Let the receiver crash between noting the message and changing the balance. Now you know why both belong in one transaction.'] },
    practice: ['Take the visual explanation of Raft or a sheet of paper, and play five machines with four friends or five coins. Let the leader die at the worst moment.', 'Write a producer and a consumer with Redis Streams or Kafka. Kill the consumer in the middle of its work, and see what comes twice.', 'Put a slow service (5 seconds) behind a fast one. Watch the fast one die. Then save it with a timeout and a circuit breaker.'],
    explain: 'Explain with two generals, two cafés or two clocks why some things cannot be known for certain in a network.',
    source: { title: 'In Search of an Understandable Consensus Algorithm (Raft), by Ongaro and Ousterhout', year: 2014, look: 'Read as far as section 5, with a pencil. After each rule, ask what would go wrong without it.' },
  },
  {
    slug: 'professional', projects: [], name: 'Professional', parts: ['low-level-design', 'architecture', 'operations', 'security'],
    from: 'You can design systems on paper that are right.', to: 'You can build them with other people, run them at night, and defend them against those who mean harm.',
    why: 'A design is only an opinion until somebody runs it. This level begins inside one program, with classes that others like to change. Then it is about teams, releases, alarms, money and attackers. It is less famous than the others, and it is what companies pay for.',
    can: ['Turn a page of wishes into clean classes, and add a new wish without tearing anything down', 'Say when microservices are a mistake', 'Release on a Friday afternoon without fear, and explain why', 'Lead the first ten minutes of an outage', 'Look at your own design with the eyes of a thief', 'Say what your system costs for each user'],
    lab: { file: '5_release', title: 'A release that stops itself', idea: 'A new version has a hidden mistake. You send it to everybody at once, then with a guard, and finally in small steps, and count how many people get hurt each time.', change: ['Make the mistake smaller, 0.5% instead of 4%. Does the guard still notice? What would it need?', 'What if the old version has problems at the same time? Test it.', 'Shorten the delay of the dashboard to 5 seconds. What is that worth?'] },
    practice: ['Put a small app on a real server with a real address, and keep it running for a month. Write down every surprise.', 'Give it three charts and one alarm. Then break it on purpose and see whether the alarm finds you before you find it.', 'Attack your own app: SQL injection, somebody else’s ID in the address, a password in the source code. Only ever your own.'],
    explain: 'Tell the story of an outage, your own or a published one, so that nobody is to blame and everybody learns something.',
    source: { title: 'The Tail at Scale, by Dean and Barroso', year: 2013, look: 'It is short. Collect the tricks for living with slow machines, instead of trying to have none.' },
  },
  {
    slug: 'architect', projects: ['ticket-booking'], name: 'Architect', parts: ['building-blocks', 'case-studies'],
    from: 'You know the parts and how to run them.', to: 'You can design something you have never seen before, starting from a blank page.',
    why: 'Until now, you learned one idea at a time. Now you combine them. For each design, take a blank page first, and open the lesson only afterwards. The comparison is where you learn.',
    can: ['Begin with questions and sums, not with boxes', 'Find the one difficult place in a design within ten minutes', 'Offer two ways and name the price of each', 'Go through any design and say what happens when each part fails', 'Recognise an old pattern in a new product'],
    lab: { file: '6_cluster', title: 'A key-value store on five machines', idea: 'A ring, three copies, two confirmations, and neighbours who help out. You switch a machine off, keep writing, and bring it back. Almost everything from level 3 and 4 is in it.', change: ['Switch off two machines. Which keys can no longer be written? Count them first with your head and then with the program.', 'Set WRITE and READ to 1. Find an old answer.', 'Replace the single counter with version vectors, and let two people write at the same time.'] },
    practice: ['Choose five case studies, design each for 45 minutes without help, and only then read. Write down the one thing you missed.', 'Take a product from your own country that is not in the course, such as a train booking site, and write a design of four pages.', 'Give that design to somebody who will attack it. Change what they are right about.'],
    explain: 'Take one design and explain it three times: in one sentence, in five minutes to a colleague, and in half an hour at the board.',
    source: { title: 'Spanner: Google’s Globally-Distributed Database', year: 2012, look: 'The opposite answer to Dynamo. Work out what each of the two was looking after, and why both are right.' },
  },
  {
    slug: 'master', projects: [], name: 'Master', parts: ['ai-and-data', 'mastery'],
    from: 'You can design large systems.', to: 'You judge, decide, teach, and know what you do not know.',
    why: 'The last level is no longer about more knowledge. It is about judgement: what not to build, what a decision will cost in five years, and how to bring other people along.',
    can: ['Say “we do not need that” and give the numbers', 'Write down a decision so that a stranger understands it in two years', 'Lead a review after which the author is stronger, not smaller', 'Test an idea with a simulation or a small experiment before anybody builds it', 'Learn a new system from its paper, and say where it would hurt'],
    lab: { file: '7_simulate', title: 'Ask a simulation before you build', idea: 'Will the page be quick if it needs 50 machines? How full may a server be? You could build it and see. Or you write thirty lines and know this afternoon.', change: ['Ask the second machine after 5 ms or after 200 ms. What is the best moment, and what does it cost?', 'Compare one queue for four servers with a queue for each. Which waits longer, and by how much?', 'Take a question from your own work and answer it this way.'] },
    practice: ['Build the masterpiece from the last lesson, and let real people use it.', 'Read one paper or one outage report each month, and write five lines about it.', 'Teach. Give a talk, answer questions, or guide somebody through level 1. Nothing shows you your own gaps more clearly.'],
    explain: 'Explain the whole road from one server to a billion people in ten minutes, to a beginner, with one comparison from everyday life.',
    source: { title: 'Time, Clocks, and the Ordering of Events in a Distributed System, by Leslie Lamport', year: 1978, look: 'The idea under all the others. Keep it for last: at the beginning it looks harmless, and now you will see what it changed.' },
  },
];
export const lessonsOf = (l: Level) => l.parts.flatMap((s) => PARTS.find((p) => p.slug === s)!.lessons.map((x) => `${s}/${x.slug}`));
/** Right answers needed to pass a level's test. */
export const EXAM = { questions: 15, pass: 12 };

/** Days until a finished lesson comes back. Each right answer moves it one step on, and a wrong one back to the start. */
export const STEPS = [2, 7, 21, 60, 180];
export type Due = { step: number; at: number };
const DAY = 864e5;
export function dueLessons(done: Record<string, number>, review: Record<string, Due>, now: number) {
  const at = (id: string) => review[id]?.at ?? done[id] + STEPS[0] * DAY;
  const ids = Object.keys(done).sort((a, b) => at(a) - at(b));
  return { due: ids.filter((id) => at(id) <= now), next: ids.length ? Math.min(...ids.map(at)) : null };
}
export const reviewed = (old: Due | undefined, right: boolean, now: number): Due => {
  const step = right ? Math.min((old?.step ?? 0) + 1, STEPS.length - 1) : 0;
  return { step, at: now + (right ? STEPS[step] : 1) * DAY };
};
