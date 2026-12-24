import type { Story } from './shots.ts';

/** The step-by-step scenes, one for each part of the course. The figures are examples, and each scene's figures follow from one another. */
export const STORIES: Story[] = [
  {
    slug: 'slow-page', title: 'Where did the time go?', look: 'foundations', lessons: ['foundations/journey-of-a-request', 'foundations/latency-and-throughput', 'foundations/tcp-udp-tls', 'caching/cdn'],
    idea: 'The server needs 50 milliseconds. The person waits for 680. Follow one page across the world and find the rest.',
    map: `u phone 0,0 "You, in Mumbai"
n dns 0,4.4 "Address book"
e cdn 4.4,0 "Edge, in Mumbai"
s server 10,0 "Server, in Virginia"
d db 14.4,0 "Database"`,
    shots: [
      { title: 'The server says it is quick', text: 'You tap a link in Mumbai. The page comes from a server in Virginia, on the other side of the world. Its own log says that it worked for 50 milliseconds. But you waited for much longer.', show: 'u s d u~s s~d', figs: [['50 ms', 'the server worked'], ['680 ms', 'you waited', 'bad']], ask: { q: 'Where are the other 630 milliseconds?', options: [['On the road, because every question must travel there and back', 'Light in a cable needs about 200 milliseconds for this round trip, and one page needs several of them.'], ['In the database', 'The database is part of the 50 milliseconds that the server measured.'], ['In your slow phone', 'The phone needs a moment to draw the page, but that is not the large part here.']] } },
      { title: 'First, find the address', text: 'Your phone knows a name, but it needs a number. It asks the address book of the internet. The address book is close to you, so this takes about 30 milliseconds. Nothing has reached Virginia yet.', show: 'u n s d u>n"where is it?" n>u"at this number"', figs: [['30 ms', 'gone so far'], ['0', 'trips to Virginia']] },
      { title: 'Then, two greetings', text: 'Before any page can travel, both sides say hello and open a connection. Then they agree on a secret, so that nobody can listen. Each greeting is one full trip there and back.', show: 'u s d u>s"hello" s>u"hello" u>s"let us talk in secret" s>u"agreed"', figs: [['430 ms', 'gone so far', 'bad'], ['2', 'trips to Virginia']] },
      { title: 'At last, the question', text: 'Now you ask for the page. One more trip of 200 milliseconds, and the server’s 50 on top. The work was the smallest part of the wait. That is why a quicker server would hardly help you.', show: 'u s d u>s"the page, please" s>d"look it up" d>s"here" s>u"your page"', figs: [['680 ms', 'in total', 'bad'], ['3', 'trips to Virginia'], ['50 ms', 'of real work']] },
      { title: 'Keep the line open', text: 'For the second page, the connection is still there. No address, no greetings. Only one trip and the work. This costs nothing, and yet many programs hang up after every question.', show: 'u s d u>s"next page" s>u"here"', figs: [['250 ms', 'second page', 'good'], ['1', 'trip to Virginia']] },
      { title: 'Move the door closer', text: 'Now put a small building in Mumbai, only 10 milliseconds away. The greetings happen there. Behind it, a connection to Virginia is always open and waiting. Only the question itself still makes the long trip.', show: 'u n e s d u~e e~s s~d', figs: [['310 ms', 'first page', 'good'], ['1', 'trip to Virginia']] },
      { title: 'Do not travel at all', text: 'If the page is the same for everybody, the building in Mumbai can keep a copy. Now nothing has to cross the ocean, and Virginia does not even notice you.', show: 'u n e s d u~~e', figs: [['60 ms', 'first page', 'good'], ['0', 'trips to Virginia']] },
      { title: 'What you have seen', text: 'Waiting is mostly travelling. Count the trips before you make anything quicker. Then remove trips: keep connections open, bring the door closer, and keep copies near the people who read them.', show: 'u n e s d u~~e e~s s~d', figs: [['680 ms', 'at the start'], ['60 ms', 'with a copy nearby', 'good']] },
    ],
  },
  {
    slug: 'paid-twice', title: 'The payment that arrived twice', look: 'apis', lessons: ['apis/idempotency', 'reliability/timeouts-and-retries', 'case-studies/payments'],
    idea: 'The answer gets lost, so the phone asks again. How does the shop know that it is the same order?',
    map: `p phone 0,0 "Your phone"
s server 5,0 "Shop"
b service 10,0 "Bank"
k cache 5,4.4 "Notes"
d db 5,-4.4 "Orders"`,
    shots: [
      { title: 'A normal order', text: 'You buy shoes for 40 dollars. The phone asks the shop, the shop asks the bank, and the answer comes back. Four messages, and everyone is happy.', show: 'p s b p>s"buy" s>b"take $40" b>s"done" s>p"thank you"', figs: [['$40', 'charged'], ['1', 'pair of shoes']] },
      { title: 'The last message is lost', text: 'This time you walk into a lift. The bank has your money, and the shop has your order. Only the “thank you” never arrives. On your screen, a circle turns and turns.', show: 'p s b s~b p#s"no answer"', figs: [['$40', 'charged'], ['?', 'what your phone knows', 'bad']], ask: { q: 'What does your phone know now?', options: [['Nothing for certain. The order may have worked or not', 'A missing answer looks the same whether the question or the answer was lost. This is the root of the whole problem.'], ['That the order has failed', 'It has worked. The phone just cannot see that.'], ['That it only has to wait a little longer', 'The answer is gone. It will never arrive, however long you wait.']] } },
      { title: 'So it asks again', text: 'Your phone does what every good program does and tries again. The shop sees an order for shoes. It looks exactly like the first one, but that proves nothing, because some people really buy two pairs.', show: 'p s b p>s"buy" s>b"take $40" b>s"done" s>p"thank you"', figs: [['$80', 'charged', 'bad'], ['2', 'pairs of shoes', 'bad']] },
      { title: 'Give the wish a name', text: 'The repair begins on the phone. When you tap the button, it invents a long random name for this one wish, such as 7f3a. Every attempt carries the same name. A new wish gets a new name.', show: 'p s b p>s"buy, name 7f3a"', figs: [['1', 'name for each wish'], ['any', 'number of attempts', 'good']] },
      { title: 'The shop takes notes', text: 'Before the shop does anything, it writes the name into its notes. Then it charges the card. Then it writes the answer next to the name.', show: 'p s b k p>s"buy, 7f3a" s>k"new name" s>b"take $40" b>s"done" s>k"keep the answer"', figs: [['$40', 'charged'], ['7f3a', 'in the notes']] },
      { title: 'The second attempt', text: 'The answer is lost again, and the phone tries again. But now the shop finds 7f3a in its notes. It does not call the bank. It simply repeats the answer that it had kept.', show: 'p s b k p>s"buy, 7f3a" s>k"known?" k>s"yes, and the answer" s>p"thank you"', figs: [['$40', 'charged', 'good'], ['1', 'pair of shoes', 'good']] },
      { title: 'Two at the same moment', text: 'What if both attempts arrive together, and both find the notes empty? Then looking first is not enough. The notes must refuse a second entry with the same name. One attempt wins, and the other one waits for its answer.', show: 'p s b k! p~~s s~~k', figs: [['1', 'winner for each name', 'good']], ask: { q: 'Which rule makes this safe?', options: [['The notes themselves allow each name only once', 'A unique rule in the store is checked in one single step, so two attempts can never both pass.'], ['The shop looks twice before it writes', 'Between the second look and the writing, there is still a gap. The other attempt fits into it.'], ['The phone waits a second between attempts', 'That makes the collision rarer. But rare things happen every day in a large shop.']] } },
      { title: 'What you have seen', text: 'Networks lose answers, so every message may come twice. Give each wish a name, keep the name with its answer, and let the store refuse doubles. Pass the name on to the bank too, because the same thing can happen there.', show: 'p s b k d p~s s~b s~k s~d', figs: [['1', 'charge, however often you ask', 'good']] },
    ],
  },
  {
    slug: 'sale-day', title: 'The sale that one server could not survive', look: 'scaling', lessons: ['scaling/vertical-and-horizontal', 'scaling/load-balancers', 'scaling/stateless', 'reliability/redundancy'],
    idea: 'Traffic grows seven times in a morning. Watch what breaks, and why three servers are one too few.',
    map: `u crowd 0,2 "Visitors"
g gate 4.4,2 "Load balancer"
b server 9,0 "Server 2"
a server 9,-4 "Server 1"
c server 9,4 "Server 3"
e server 9,8 "Server 4"
m cache 13.4,2 "Shared notes"`,
    shots: [
      { title: 'A quiet Monday', text: 'One server can manage 1,000 requests a second. Today 300 arrive. There is room for everybody, and nobody has to wait.', show: 'u b=30"Your only server" u~b', figs: [['300', 'requests a second'], ['40 ms', 'to answer', 'good']] },
      { title: 'The advert is shown', text: 'Now 900 arrive. The server still manages them all, but it is hardly ever free. New visitors stand in line behind others. It is not broken, and yet the wait has grown to ten times what it was.', show: 'u b=90"Your only server" u~~b', figs: [['900', 'requests a second'], ['400 ms', 'to answer', 'bad']] },
      { title: 'The sale begins', text: 'Now 2,000 arrive. Each second, 1,000 more people join the line than leave it. The line can only grow. After ten seconds, 10,000 people are waiting, and soon the server falls over.', show: 'u b=200"Your only server" u~~b', figs: [['2,000', 'requests a second'], ['10,000', 'waiting after ten seconds', 'bad']], ask: { q: 'What do you do?', options: [['Put more servers next to it, with a gate in front', 'Each server takes a share. You can add more tomorrow, and one of them may fail.'], ['Buy one server that is twice as large', 'Good for a quick breath, but it is full again at once, and it is still a single thing that can die.'], ['Make the page a little smaller', 'Always kind, but the server has twice as much work as it can manage. A little is not enough.']] } },
      { title: 'Three servers and a gate', text: 'A load balancer stands in front and shares out the visitors. Each server gets about 667 requests a second. The lines are gone.', show: 'u g a=67 b=67 c=67 u~~g g~a g~b g~c', figs: [['3', 'servers'], ['67%', 'busy'], ['60 ms', 'to answer', 'good']] },
      { title: 'One of them dies', text: 'The gate asks each server every few seconds: are you well? Server 1 does not reply, so the gate stops sending people there. That works. But now two servers share 2,000 requests, and both are completely full.', show: 'u g a- b=100 c=100 u~~g g#a g~~b g~~c', figs: [['2', 'servers left'], ['100%', 'busy', 'bad']] },
      { title: 'One more than you need', text: 'With four servers, each is only half full. If one dies now, the other three rise to 67%, and nobody notices. So you do not count what you need today. You count what you need on the day when one is missing.', show: 'u g a- b=67 c=67 e=67 u~~g g#a g~b g~c g~e', figs: [['3', 'servers left'], ['67%', 'busy', 'good']] },
      { title: 'But who are you?', text: 'Then the calls begin: “I have to sign in again and again!” Each server kept its visitors in its own memory. The next click goes to another server, which has never seen you.', show: 'u g a! b c e u~g g>a"sign in" g>b"next click" b>g"who are you?"', figs: [['3 of 4', 'clicks land on a stranger', 'bad']] },
      { title: 'Servers without a memory', text: 'Move the notes out of the servers and into one shared place. Now every server can help every visitor, and you can add or remove servers whenever you like.', show: 'u g a=50 b=50 c=50 e=50 m u~~g g~a g~b g~c g~e b~m', figs: [['4', 'servers, all alike', 'good'], ['50%', 'busy']] },
      { title: 'What you have seen', text: 'Stay well below full, because the wait grows long before the end. Share the work, keep one server more than you need, and never let a server remember what the next one must know.', show: 'u g a=50 b=50 c=50 e=50 m u~~g g~a g~b g~c g~e b~m', figs: [['4', 'servers'], ['1', 'of them may die', 'good']] },
    ],
  },
  {
    slug: 'cache-gone', title: 'The cache that vanished at noon', look: 'caching', lessons: ['caching/why-caching', 'caching/stampedes', 'caching/invalidation'],
    idea: 'A cache makes everything quick. Then one popular item expires, and the database meets everybody at once.',
    map: `u crowd 0,0 "Readers"
s server 4.6,0 "Your servers"
c cache 9.2,0 "Cache"
d db 4.6,4.6 "Database"`,
    shots: [
      { title: 'Too many questions', text: 'Your news site gets 20,000 reads a second. The database manages about 5,000. It is asked four times as much as it can answer.', show: 'u s d=400 u~~s s~~d', figs: [['20,000', 'reads a second'], ['400%', 'of what the database can do', 'bad']] },
      { title: 'Remember the answers', text: 'Most people read the same few articles. So keep each answer in memory for a minute. Now 9 of 10 questions never reach the database.', show: 'u s c d=40 u~~s s~~c s~d', figs: [['90%', 'found in the cache', 'good'], ['2,000', 'reads a second for the database', 'good']] },
      { title: 'From 90 to 95', text: 'You improve it a little more, from 90% to 95%. That sounds small. But the misses fall from 10 in a hundred to 5, so the database has only half the work. Always look at the misses.', show: 'u s c d=20 u~~s s~~c s~d', figs: [['95%', 'found in the cache', 'good'], ['1,000', 'reads a second for the database', 'good']] },
      { title: 'Noon', text: 'The front page takes 2 seconds to build, and 1,000 people a second want it. At noon, its copy expires. Until the first new copy is ready, everyone finds nothing.', show: 'u s c!"Empty" d=900 u~~s s>c"front page?" c>s"nothing" s~~d', figs: [['2,000', 'people build the same page', 'bad']], ask: { q: 'How do you stop this?', options: [['Let one build it, and give the others the old copy meanwhile', 'One question reaches the database instead of 2,000, and nobody has to wait.'], ['Keep the page for an hour instead of a minute', 'Then it happens less often, but it happens in exactly the same way. And the news gets old.'], ['Buy a larger cache', 'There was enough room. The copy left because of its age.']] } },
      { title: 'One goes, the others wait', text: 'The first reader who finds nothing takes a small lock and builds the page. Everyone else gets the old copy for two more seconds. For a news page, nobody will notice.', show: 'u s c"Old copy, still good" d=20 u~~s s~~c s>d"one question"', figs: [['1', 'person builds the page', 'good'], ['2 s', 'the old copy is shown']] },
      { title: 'Everything gone at once', text: 'One evening, the whole cache restarts and comes back empty. All 20,000 reads go to the database. It stops answering, so nothing gets stored, so the cache stays empty. The system cannot stand up again by itself.', show: 'u s c-"Restarted" d=400 u~~s s#c s~~d', figs: [['0%', 'found in the cache', 'bad'], ['400%', 'of what the database can do', 'bad']] },
      { title: 'Open the door slowly', text: 'Limit how many questions may go to the database at the same time. Some readers see a short “please try again”. But the database keeps answering, the cache fills up, and within minutes everyone is back.', show: 'u s c"Filling up" d=80 u~~s s~c s~d', figs: [['4,000', 'reads a second let through'], ['80%', 'of what the database can do', 'good']] },
      { title: 'What you have seen', text: 'A cache is quick, but it also hides how much work there really is. Look at the misses, let one person refill, and practise the day when the cache is empty.', show: 'u s c d=20 u~~s s~~c s~d', figs: [['95%', 'found in the cache', 'good'], ['1,000', 'reads a second for the database']] },
    ],
  },
  {
    slug: 'last-seat', title: 'Two people, one last seat', look: 'databases', lessons: ['databases/transactions', 'databases/isolation', 'case-studies/ticket-booking'],
    idea: 'Two buyers look at the same moment. Both see one free seat. Watch how it is sold twice, and how one line of SQL prevents it.',
    map: `a phone 0,-3 "Asha"
b phone 0,3 "Ben"
s server 5,0 "Ticket shop"
d db 10,0 "Seats"`,
    shots: [
      { title: 'One seat is left', text: 'The concert is nearly sold out. The database says: one seat. Asha and Ben both have the page open, in different cities.', show: 'a b s d"1 seat left" a~s b~s s~d', figs: [['1', 'seat left'], ['2', 'buyers']] },
      { title: 'Asha looks', text: 'Asha taps “Buy”. The shop first asks how many seats are left. One, says the database. Good, thinks the shop, and prepares to write down the sale.', show: 'a b s d"1 seat left" a>s"buy" s>d"how many?" d>s"one"', figs: [['1', 'seat left'], ['1', 'is what Asha’s order has read']] },
      { title: 'Ben looks too', text: 'A few milliseconds later, Ben taps “Buy”. Asha’s sale has not been written yet. So the shop asks, and the database tells the truth: one.', show: 'a b s d"1 seat left" b>s"buy" s>d"how many?" d>s"one"', figs: [['1', 'seat left'], ['1', 'is what both have read', 'bad']] },
      { title: 'Both write', text: 'Now both orders write: seats left, zero. The database does as it is told, twice. Two tickets, one seat, and on Saturday a quarrel in row 12.', show: 'a b s d!"0 seats left" s>d"Asha: write 0" s>d"Ben: write 0" s>a"see you there" s>b"see you there"', figs: [['2', 'tickets sold', 'bad'], ['1', 'seat', 'bad']], ask: { q: 'What went wrong?', options: [['Looking and writing were two steps, and somebody fitted in between', 'What you have read may be old by the time you write. That is true for every “look, then act”.'], ['The database was too slow', 'A quicker database makes the gap smaller. It is still there.'], ['The seat number was missing from the order', 'Useful for the ticket, but both would have written the same seat.']] } },
      { title: 'Ask and take in one step', text: 'Do not ask first. Say: “Take one seat, but only if there is one left.” The database looks and writes in one single step, and nobody can come in between.', show: 'a b s d"0 seats left" a>s"buy" s>d"take one, if left > 0" d>s"1 row changed" s>a"it is yours"', figs: [['1', 'ticket sold', 'good'], ['0', 'seats left']] },
      { title: 'And Ben?', text: 'Ben’s order says the same. But now the rule “only if there is one left” is no longer true, so nothing changes. Zero rows changed means: sorry, sold out. He is sad, but he learns it now and not on Saturday.', show: 'a b s d"0 seats left" b>s"buy" s>d"take one, if left > 0" d>s"0 rows changed" s>b"sold out"', figs: [['1', 'ticket sold', 'good'], ['1', 'honest answer', 'good']] },
      { title: 'When a million people want in', text: 'One seat counter can only be changed by one order at a time. Suppose each change takes 5 milliseconds. Then this one row manages 200 orders a second, however large the machine is.', show: 'a"500,000 fans" b"500,000 more" s d=100"One busy row" a~~s b~~s s~~d', figs: [['200', 'orders a second for one row', 'bad'], ['5 ms', 'for each change']] },
      { title: 'What you have seen', text: 'Never look first and act later on something that others want too. Let the database decide in one step, and read how many rows it changed. For very busy rows, let people queue before they reach the database.', show: 'a b s d a~s b~s s~d', figs: [['1', 'seat, one owner', 'good']] },
    ],
  },
  {
    slug: 'split-the-data', title: 'Splitting a database that is too full', look: 'scaling-data', lessons: ['scaling-data/replication', 'scaling-data/partitioning', 'scaling-data/consistent-hashing', 'scaling-data/cross-shard'],
    idea: 'Copies help with reading, but not with writing. See why, choose a key badly, and then choose it well.',
    map: `s server 0,0 "Your servers"
a db 5.4,0 "Database"
b db 5.4,-4.4 "Database 2"
c db 5.4,4.4 "Database 3"
e db 5.4,8.8 "Database 4"
r replica 9.8,0 "Copy 1"
q replica 9.8,4.4 "Copy 2"
t service -4.8,0 "Directory"`,
    shots: [
      { title: 'Nearly full', text: 'Your database manages 5,000 writes a second. Tonight there were 4,500. People read a lot too, and in the evening everything becomes slow.', show: 's a=90 s~~a', figs: [['4,500', 'writes a second'], ['90%', 'busy', 'bad']] },
      { title: 'Copies take the reading', text: 'You add two copies, and the readers go there. That helps at once. But look closely: every write must also be done by every copy. Copies share out the reading and never the writing.', show: 's a=80 r=80 q=80 s~~a a~~r a~~q', figs: [['3', 'machines'], ['4,500', 'writes a second, on each', 'bad']] },
      { title: 'A year later', text: 'Now there are 10,000 writes a second. The main database should do twice as much as it can. A fourth copy would change nothing.', show: 's a=200 r=200 s~~a a~~r', figs: [['10,000', 'writes a second'], ['200%', 'busy', 'bad']], ask: { q: 'How do you get more writes?', options: [['Give each database only a part of the data', 'Then each write goes to one machine only. This is called sharding.'], ['Add more copies', 'Each copy has to do every write too, so nobody gets less work.'], ['Put a cache in front', 'A cache answers questions. It cannot take the writes away from the database.']] } },
      { title: 'Divide by country?', text: 'It sounds tidy: a database for each region. But 70% of your people live in one of them. One machine still burns while another one is bored.', show: 's a=140"Region A" b=40"Region B" c=20"Region C" s~~a s~b s~c', figs: [['7,000', 'writes a second on one', 'bad'], ['1,000', 'on another']] },
      { title: 'Divide by person', text: 'Take the number of each person, stir it well, and let the result choose the database. Stirring is called hashing. Now everyone gets about a third, wherever the people live.', show: 's a=67"Database 1" b=67 c=67 s~~a s~~b s~~c', figs: [['3,333', 'writes a second on each', 'good'], ['67%', 'busy', 'good']] },
      { title: 'The price', text: 'Somebody signs in with an email address. But the data is divided by the person’s number. Which database has them? You have to ask all three, and the slowest one decides how long it takes.', show: 's a"Database 1" b c s>a"is it you?" s>b"is it you?" s>c"is it you?"', figs: [['3', 'questions instead of 1', 'bad']] },
      { title: 'A small directory', text: 'Keep a second, small table: this email belongs to person 81, who lives in database 2. Two short questions instead of asking everybody, also when there are 100 databases.', show: 's a"Database 1" b c t s>t"who has this email?" t>s"number 81" s>b"person 81?"', figs: [['2', 'questions, always', 'good']] },
      { title: 'A fourth one moves in', text: 'With a simple “number divided by 3”, almost everybody would have to move house. With consistent hashing, the new database takes over about a quarter of the people, and the others stay where they are.', show: 's a=50"Database 1" b=50 c=50 e=50 s~a s~b s~c s~e', figs: [['25%', 'of the people move', 'good'], ['50%', 'busy', 'good']] },
      { title: 'What you have seen', text: 'Copies are for reading. Parts are for writing. The key that you divide by decides everything: spread people evenly, and choose it so that most questions need only one part.', show: 's a=50"Database 1" b=50 c=50 e=50 s~a s~b s~c s~e', figs: [['4', 'parts'], ['10,000', 'writes a second']] },
    ],
  },
  {
    slug: 'four-seconds', title: 'The button that took four seconds', look: 'async', lessons: ['async/why-async', 'async/message-queues', 'async/dead-letters', 'async/backpressure'],
    idea: 'Buying takes 50 milliseconds. Everything around it takes four seconds. Move it into a line, and then look after that line.',
    map: `u phone 0,0 "Buyer"
s server 4.6,0 "Shop"
i service 9.6,-4 "Invoice"
m service 9.6,0 "Email"
l service 9.6,4 "Points"
q queue 4.6,4.4 "Queue"
w worker 9.6,4.4 "Workers"
x worker 4.6,8.8 "More workers"
z store 0,4.4 "Set aside"`,
    shots: [
      { title: 'Please wait', text: 'Somebody buys a lamp. The shop saves the order, makes an invoice, sends an email and adds bonus points. Only then does it say “thank you”.', show: 'u s i m l u~s s>i"1,800 ms" s>m"1,200 ms" s>l"700 ms"', figs: [['50 ms', 'to save the order'], ['3,750 ms', 'the buyer waits', 'bad']] },
      { title: 'The email service sleeps', text: 'Today the email service is down. So the order fails too, although it had nothing to do with emails. You lose a sale because of a letter.', show: 'u s i m- l u~s s~i s#m s~l', figs: [['0', 'orders completed', 'bad']], ask: { q: 'What must really happen before “thank you”?', options: [['The order must be safely saved, and nothing else', 'The buyer has to know that you have the order. The rest may happen a few seconds later.'], ['The order and the email', 'The email may arrive in a minute. Nobody stands there and waits for it.'], ['Everything, or else something could be forgotten', 'Forgetting is a real danger. But you can solve it without letting people wait.']] } },
      { title: 'Put it in a line', text: 'The shop saves the order and puts a note into the queue: “Order 512 needs its papers.” That takes 10 milliseconds. Then it says thank you. Workers take the notes and do the slow part.', show: 'u s q w u~s s~q q~w', figs: [['60 ms', 'the buyer waits', 'good'], ['3.7 s', 'of work, done later']] },
      { title: 'The evening rush', text: 'Now 500 orders a second arrive, and the workers manage 300. The buyers notice nothing. But the line grows by 200 a second. After ten minutes, 120,000 notes are waiting.', show: 'u s q! w=100 u~~s s~~q q~w', figs: [['120,000', 'notes in the line', 'bad'], ['200', 'more each second', 'bad']] },
      { title: 'More hands', text: 'Because the work is in a line, you can simply add workers. Now they manage 800 a second. That is 300 more than arrive, so the line is empty after about 7 minutes.', show: 'u s q w=63 x=63 u~~s s~~q q~~w q~~x', figs: [['300', 'fewer each second', 'good'], ['7 min', 'until the line is empty', 'good']] },
      { title: 'A worker dies in the middle', text: 'It had sent the email but had not yet reported “done”. So the queue gives the note to another worker, and the customer gets a second email. A queue promises at least once. Your worker must recognise what is already done.', show: 'u s q w- x u~s s~q q#w q~x', figs: [['2', 'emails for one order', 'bad'], ['0', 'orders forgotten', 'good']] },
      { title: 'One poisonous note', text: 'One note has a broken address. Every worker that touches it crashes, and the note goes back to the front of the line. After five attempts, put it aside. A person looks at it tomorrow, and the line moves on.', show: 'u s q w x z u~s s~q q~w q~x q>z"after 5 attempts"', figs: [['5', 'attempts, then aside'], ['1', 'note for a person to read']] },
      { title: 'What you have seen', text: 'Answer as soon as the important thing is safe. Let the rest wait in a line. Then watch the age of the oldest note, expect every note twice, and have a place for the ones that never work.', show: 'u s q w x z u~~s s~~q q~w q~x', figs: [['60 ms', 'instead of 3,750', 'good']] },
    ],
  },
  {
    slug: 'two-leaders', title: 'The cable is cut. Who is in charge?', look: 'distributed', lessons: ['distributed/consensus-raft', 'distributed/leader-election', 'distributed/cap-and-pacelc', 'scaling-data/failover'],
    idea: 'Five machines share one truth. Then the network breaks between them, and there could be two leaders.',
    map: `l service 4.4,4.4 "Leader"
a service 4.4,0 "Machine 2"
b service 8.8,4.4 "Machine 3"
c service 4.4,8.8 "Machine 4"
d service 0,4.4 "Machine 5"
o person 0,0 "Old customer"
n person 13.2,4.4 "New customer"`,
    shots: [
      { title: 'Five machines, one truth', text: 'Five machines keep the same list of bank balances. One is the leader. Every change goes to the leader, and the leader tells the others.', show: 'l a b c d l~a l~b l~c l~d', figs: [['5', 'machines'], ['1', 'leader']] },
      { title: 'Three are enough', text: 'The leader does not wait for all of them. As soon as three of the five have written the change down, itself included, it counts. So two machines may be slow or dead, and work goes on.', show: 'l a b c d l>a"write 100" l>b"write 100" a>l"done" b>l"done"', figs: [['3 of 5', 'must have it'], ['2', 'may fail', 'good']] },
      { title: 'The leader falls silent', text: 'The leader sends a small heartbeat all the time. When it stops, the others wait for a short, random moment. The first to lose patience asks: “Will you vote for me?”', show: 'l- a b c d b>a"vote for me?" a>b"yes" b>c"vote for me?" c>b"yes"', figs: [['3', 'votes for machine 3', 'good'], ['0.3 s', 'without a leader']] },
      { title: 'Now something worse', text: 'This time, nobody is dead. A digger has cut a cable. The old leader and machine 5 are on one side, and three machines are on the other. Both sides are alive, and each believes that the others have died.', show: 'l a b c d l~d b~a b~c l#b l#a l#c', figs: [['2', 'on one side'], ['3', 'on the other side']], ask: { q: 'Which side may accept changes?', options: [['Only the side with three', 'Of five machines, there can never be two groups of three. So there can never be two valid leaders.'], ['The side with the old leader', 'It does not know that the others have moved on. With two machines, it can no longer reach three.'], ['Both, and they compare later', 'Then the same money could be spent on both sides. For a bank, that is the worst case.']] } },
      { title: 'Both try', text: 'The larger side chooses machine 3, with a new number: this is term 2. On the other side, the old leader still accepts wishes. But it only reaches two of five, so it can never say “done”.', show: 'l!"Old leader, term 1" a b"New leader, term 2" c d o n o>d"pay 50" d>l"please" n>b"pay 30" b>a"write" b>c"write" b>n"done"', figs: [['0', 'changes on the small side'], ['all', 'changes on the large side', 'good']] },
      { title: 'The price of being right', text: 'Customers on the small side see an error, although their machines work. You have chosen: better no answer than a wrong one. For bank balances, that is right. For a counter of likes, it would be silly.', show: 'l!"Cannot answer" a b"New leader, term 2" c d o n o#d n~b b~a b~c', figs: [['2 of 5', 'machines cannot help', 'bad'], ['0', 'wrong balances', 'good']] },
      { title: 'The cable is repaired', text: 'The old leader hears of term 2. That is higher than its own number, so it steps down at once. It throws away what never counted and copies what it has missed.', show: 'l"Follower" a b"Leader, term 2" c d l~d b~a b~l b~c', figs: [['1', 'leader', 'good'], ['1', 'truth', 'good']] },
      { title: 'What you have seen', text: 'A majority can exist only once. That is the whole trick. It is why such groups have 3 or 5 machines, and why somebody has to wait when the network breaks.', show: 'l"Machine 1" a b"Leader" c d b~a b~l b~c l~d', figs: [['3 of 5', 'always decide', 'good']] },
    ],
  },
  {
    slug: 'slow-helper', title: 'How one slow helper stops the whole shop', look: 'reliability', lessons: ['reliability/failure-modes', 'reliability/timeouts-and-retries', 'reliability/circuit-breakers', 'reliability/load-shedding'],
    idea: 'The box “You may also like” becomes slow. Ten seconds later, nobody can buy anything. Watch it spread, and stop it.',
    map: `u crowd 0,0 "Visitors"
s server 5,0 "Shop"
r service 10,-4 "You may also like"
p service 10,0 "Prices"
c service 10,4 "Checkout"`,
    shots: [
      { title: 'A healthy shop', text: 'The shop has 200 workers inside, and 100 requests arrive each second. Each worker needs a tenth of a second. So about 10 of the 200 are busy at any moment.', show: 'u s=5 r p c u~s s~r s~p s~c', figs: [['10 of 200', 'workers busy', 'good'], ['0.1 s', 'for each page']] },
      { title: 'One helper becomes slow', text: '“You may also like” now needs 10 seconds. It is not down. It is only slow. Every worker who asks it stands there and waits.', show: 'u s r! p c u~s s~r s~p s~c', figs: [['10 s', 'for one unimportant box', 'bad']], ask: { q: 'How many workers would you need now?', options: [['About 1,000', '100 requests a second times 10 seconds of waiting. You have 200.'], ['Still 10', 'The number of requests is the same, but each now holds a worker for a hundred times as long.'], ['About 100', 'That would be right for a wait of one second. It is ten.']] } },
      { title: 'Everything stands still', text: 'After two seconds, all 200 workers are waiting. Now nobody is left to show prices or to take money. Checkout is perfectly healthy, and still nobody can buy.', show: 'u s=100 r! p c u~~s s~r', figs: [['200 of 200', 'workers waiting', 'bad'], ['0', 'orders', 'bad']] },
      { title: 'Do not wait for ever', text: 'Give every question a time limit. For this box, half a second is plenty. If there is no answer, show the page without it. Each worker is now busy for at most 0.6 seconds.', show: 'u s=30 r! p c u~s s~r s~p s~c', figs: [['60 of 200', 'workers busy', 'good'], ['0.6 s', 'for each page']] },
      { title: 'A well-meant mistake', text: 'Somebody adds: “If it fails, try twice more.” So the sick helper now gets three times as many questions. It had been about to recover. Now it lies on the ground.', show: 'u s=80 r=300 p c u~s s~~r s~p s~c', figs: [['300', 'questions a second instead of 100', 'bad'], ['160 of 200', 'workers busy', 'bad']] },
      { title: 'Pull the plug', text: 'A circuit breaker counts the failures. After enough of them, the shop stops asking for 30 seconds. The page appears at once, without the box. And the helper gets the one thing it needs: rest.', show: 'u s=5 r p c u~s s#r s~p s~c', figs: [['10 of 200', 'workers busy', 'good'], ['0', 'questions to the helper', 'good']] },
      { title: 'A careful question', text: 'After 30 seconds, the breaker lets a single question through. If the answer is quick, the plug goes back in. If not, wait again. Nobody has to get up at night for this.', show: 'u s=5 r p c u~s s>r"are you well?" r>s"yes" s~p s~c', figs: [['1', 'test question', 'good'], ['30 s', 'of rest']] },
      { title: 'What you have seen', text: 'Slow is more dangerous than dead, because slow things hold others tight. Set a time limit for everything, retry rarely, stop asking what is sick, and know in advance which parts the page can do without.', show: 'u s=5 r p c u~s s~r s~p s~c', figs: [['1', 'box may be missing', 'good'], ['0', 'lost orders', 'good']] },
    ],
  },
  {
    slug: 'knows-too-much', title: 'The class that knew too much', look: 'low-level-design', lessons: ['low-level-design/solid', 'low-level-design/strategy-and-state', 'low-level-design/testable-code', 'low-level-design/parking-lot'],
    idea: 'Zoom into one program. Here the buildings are classes, and the roads are calls. Watch a parking garage get its rules under control.',
    map: `b gate 0,0 "Barrier"
g big 4.8,0 "Garage"
t store 9.6,-4.6 "Tickets"
s service 9.6,0 "Spots"
p service 9.6,4.6 "Price"
w worker 14.2,4.6 "Weekend price"
e worker 9.6,9.2 "Evening price"
y service 4.8,-6.4 "Card payment"
f service 4.8,4.6 "Pretend payment"
c clock 0,4.6 "Pretend clock"`,
    shots: [
      { title: 'One class does everything', text: 'A parking garage as a program. The class Garage opens the barrier, finds a spot, prints the ticket, works out the price and takes the money. It has 90 lines, and everyone understands it.', show: 'b g b>g"let me in"', figs: [['1', 'class'], ['90', 'lines', 'good']] },
      { title: 'Then come the wishes', text: 'A weekend price. An evening price. Free for the first ten minutes. Each wish becomes another “if” in the same method. Now it has 900 lines, and whoever changes the price breaks the barrier.', show: 'b g! b>g"let me in"', figs: [['900', 'lines', 'bad'], ['14', 'ifs, one inside another', 'bad']], ask: { q: 'How do you find out where to cut?', options: [['Ask which things change for different reasons', 'Prices change because of the owner, spots because of the building, payment because of the bank. These are three classes.'], ['Cut after every 100 lines', 'Then you have nine pieces that all have to know one another. The tangle remains.'], ['One class for each method', 'Too small. What belongs together would be scattered, and you would search for ever.']] } },
      { title: 'Everyone has one job', text: 'Spots knows what is free. Tickets knows who came when. Price can calculate. The garage itself only says who does what, and it is short again.', show: 'b g t s p b~g g~t g~s g~p', figs: [['4', 'classes'], ['1', 'reason to change, for each', 'good']] },
      { title: 'The next wish', text: 'The weekend price becomes a small class of its own. It can answer the same question as every other price: “What does this ticket cost?” So the garage does not notice which one is in use. This is called a strategy.', show: 'b g t s p w e b~g g~t g~s g~p p~w p~e', figs: [['1', 'new class for a new rule', 'good'], ['0', 'old lines changed', 'good']] },
      { title: 'How do you test Sunday evening?', text: 'You do not want to wait until Sunday, and you do not want to charge a real card. But the garage creates its clock and its card payment itself. So nobody can exchange them.', show: 'b g! y b~g g~y"a real card"', figs: [['3 days', 'until Sunday', 'bad']], ask: { q: 'What do you change?', options: [['Hand the clock and the payment to the garage from outside', 'Then the test can hand over a pretend clock that says: Sunday, 8 p.m. This is called dependency injection.'], ['Change the computer’s clock before the test', 'Then every other program on it believes that it is Sunday too.'], ['Only test this by hand', 'Then nobody will test it, and least of all before a release on Friday.']] } },
      { title: 'Pretend it is Sunday', text: 'In the test, the garage gets a clock that stands still, and a payment that only takes notes. The garage cannot tell the difference. The test needs a thousandth of a second.', show: 'b g f c b>g"let me out" g>f"take $6" f>g"noted"', figs: [['1 ms', 'for each test', 'good'], ['$0', 'really charged', 'good']] },
      { title: 'What you have seen', text: 'Cut where things change for different reasons. Let rules look the same from outside, so that you can exchange them. And hand over what the outside world decides, such as time and money. But wait for the second wish before you build for ten.', show: 'b g t s p w e y b~g g~t g~s g~p p~w p~e g~y', figs: [['40', 'lines in the garage', 'good'], ['7', 'small classes']] },
    ],
  },
  {
    slug: 'cut-the-monolith', title: 'When one program becomes too many people', look: 'architecture', lessons: ['architecture/monolith', 'architecture/microservices', 'architecture/service-boundaries', 'architecture/event-driven'],
    idea: 'Nothing is slow, and still everyone waits. See what splitting a program solves, and what it costs.',
    map: `g gate 0,0 "Front door"
m big 5,0 "One program"
d db 10,0 "One database"
v service 5,-4.4 "Video"
w db 10,-4.4 "Video data"
o service 5,4.4 "Payments"
x db 10,4.4 "Payment data"
q queue 0,4.4 "News"`,
    shots: [
      { title: 'One program, five people', text: 'Five people build a learning site. Everything is in one program. They talk over lunch, change something, and it is live an hour later. This is not old-fashioned. It is the quickest way to work.', show: 'g m d g~m m~d', figs: [['5', 'people'], ['1 hour', 'from idea to live', 'good']] },
      { title: 'One program, sixty people', text: 'Three years later, 60 people work on the same program. Every change waits for all the others. If one team breaks something, nobody can go live. The computers are bored. The people are in a traffic jam.', show: 'g m=30 d g~m m~d', figs: [['60', 'people'], ['2 weeks', 'from idea to live', 'bad']], ask: { q: 'What do you do first?', options: [['Draw clear walls inside the one program', 'Often that alone is enough. And without clear walls, you would only spread the tangle across the network.'], ['Split it into 40 services', 'Then you have the same tangle, and now it can also fail, be slow and get lost.'], ['Buy more servers', 'The machines are only 30% busy. The jam is in the work of the people.']] } },
      { title: 'Cut where it differs', text: 'The first piece to move out is video. It needs different machines, has its own team and hardly talks to the rest. Not because it was easy to cut, but because there is a reason.', show: 'g m d v g~m g~v m~d', figs: [['1', 'service moved out'], ['1 day', 'from idea to live, for video', 'good']] },
      { title: 'A shared cupboard', text: 'But video still reads the tables of the main program. Then somebody renames a column, and video is down. Two programs with one database are still one program. They just do not know it.', show: 'g m d! v g~m g~v m~d v~d', figs: [['1', 'renamed column'], ['2', 'broken programs', 'bad']] },
      { title: 'Everyone owns their data', text: 'Video gets its own database. Nobody else may look inside. If you want something, you ask through the front door, the API. Now the team can rebuild everything behind it, and no one notices.', show: 'g m d v w g~m g~v m~d v~w', figs: [['2', 'teams, free from each other', 'good']] },
      { title: 'The bill arrives', text: 'What used to be a call inside one program now travels across the network. If one page needs four services, and each works 99.9% of the time, the page works 99.6%. That is almost three hours a month instead of 43 minutes.', show: 'g m d v w o x g~m g~v m~d v~w m~o o~x', figs: [['99.9%', 'each service'], ['99.6%', 'all four together', 'bad']] },
      { title: 'Tell, do not ask', text: 'Payments no longer calls everyone. It announces: “Course paid.” Whoever cares listens. If video is asleep at that moment, it reads the news later.', show: 'g m d v w o x q g~m g~v m~d v~w o~x o>q"course paid" q>g"for all who listen"', figs: [['1', 'announcement'], ['0', 'services that must be awake', 'good']] },
      { title: 'What you have seen', text: 'Split because of people, or because parts are truly different, and not because of fashion. Draw the walls inside first. A piece that moves out takes its data with it. And each cut costs reliability, so make few of them.', show: 'g m d v w o x g~m g~v m~d v~w m~o o~x', figs: [['3', 'pieces for 60 people', 'good']] },
    ],
  },
  {
    slug: 'three-in-the-morning', title: 'An alarm at three in the morning', look: 'operations', lessons: ['operations/incidents', 'operations/logs-metrics-traces', 'operations/slos-and-alerting', 'operations/deploy-strategies'],
    idea: 'Eight in a hundred requests fail, and you have just woken up. In which order do you look?',
    map: `u crowd 0,0 "Customers"
g gate 4.4,0 "Front door"
c service 9,0 "Checkout"
f service 9,-4.4 "Catalogue"
s service 13.4,0 "Shipping"
d db 9,4.4 "Orders"
w clock 4.4,4.4 "Watchtower"`,
    shots: [
      { title: '03:12, the telephone', text: 'The watchtower measures how many requests fail. Usually it is 0.1%. Now it is 8%. That is something people feel, so it wakes you. A full disk on some machine would have waited until morning.', show: 'u g c f s d w! u~~g g~c g~f c~s c~d', figs: [['8%', 'of requests fail', 'bad'], ['0.1%', 'is normal']] },
      { title: '03:14, who is hurt?', text: 'Before you ask why, ask how bad. The catalogue is fine. Only checkout fails, and in every country. So people can look but cannot buy. You write one line for the others: “Checkout is failing. I am on it.”', show: 'u g c! f s d w u~~g g~c g~f c~s c~d', figs: [['1', 'part is hurt'], ['all', 'countries', 'bad']], ask: { q: 'What do you look at next?', options: [['What has changed in the last hour', 'Most trouble comes from a change: a release, a setting, a new campaign. It is the quickest question.'], ['The code of checkout, from the top', 'You will find something to improve, but not the cause, and time is running.'], ['Whether more servers would help', 'Nothing points to too much load. Guessing costs minutes.']] } },
      { title: '03:17, one suspect', text: 'At 02:52, a new version of checkout went live. That was the automatic night release. You do not know yet whether it is guilty. But going back is safe and takes two minutes.', show: 'u g c!"Checkout, new version" f s d w u~~g g~c g~f c~s c~d', figs: [['20 min', 'before the alarm'], ['2 min', 'to go back', 'good']] },
      { title: '03:20, go back first', text: 'You switch to the old version without having understood the mistake. That feels wrong, but it is right. First stop the pain, and then look for the cause. The errors fall.', show: 'u g c"Checkout, old version" f s d w u~~g g~c g~f c~s c~d', figs: [['0.1%', 'of requests fail', 'good'], ['28 min', 'from start to end']] },
      { title: '09:30, follow one request', text: 'After coffee, you take one failed request and look at its trace. It shows each stop with its time. Checkout asked shipping for a price and gave up after 100 milliseconds.', show: 'u g c f s! d w u>g"buy" g>c"buy" c>s"price?"', figs: [['100 ms', 'the new time limit', 'bad'], ['140 ms', 'shipping often needs']] },
      { title: '10:10, read the note', text: 'Now you know where to look, and the log of that place says it plainly: “time limit 100 ms, was 1,000”. A zero was missing. Metrics say that something is wrong, traces say where, and logs say why.', show: 'u g c s d w u~g g~c c~s c~d', figs: [['1', 'missing zero', 'bad']] },
      { title: 'How bad was it?', text: 'You promise that 99.9% of requests work. That allows about 43 bad minutes a month. For 28 minutes, 8% failed. That is like 2.2 minutes of total failure. Annoying, but far from a drama.', show: 'u g c f s d w u~~g g~c g~f c~s c~d', figs: [['2.2 min', 'used'], ['43 min', 'allowed each month', 'good']] },
      { title: 'What you have seen', text: 'Nobody asks who forgot the zero. You ask why it could reach everybody. From now on, a new version first gets 1% of the visitors, and goes back by itself if they have trouble. Then you can sleep on.', show: 'u g c f s d w u~~g g~c g~f c~s c~d', figs: [['1%', 'of visitors try it first', 'good'], ['0', 'phone calls', 'good']] },
    ],
  },
  {
    slug: 'five-walls', title: 'Follow a burglar through your system', look: 'security', lessons: ['security/threat-modelling', 'security/authentication', 'security/web-attacks', 'security/secrets-and-encryption', 'security/zero-trust'],
    idea: 'One wall always has a hole somewhere. So build it in a way that a hole is not enough.',
    map: `x person 0,0 "Burglar"
w wall 4,0 "Outer wall"
g gate 8,0 "Sign-in"
s server 12,0 "Shop"
d db 12,4.4 "Customers"
k store 16.4,0 "Key room"
b service 12,-4.4 "Payroll"`,
    shots: [
      { title: 'A list from somewhere else', text: 'Another website was robbed, and now a list with a million emails and passwords is for sale. Many people use the same password everywhere. So somebody tries the whole list on your shop.', show: 'x g s d x~~g g~s s~d', figs: [['1,000', 'attempts a second', 'bad'], ['1 in 1,000', 'fits, perhaps']] },
      { title: 'First wall: slow them down', text: 'The outer wall counts. Ten wrong attempts from one place, and it closes for a while. The burglar now needs thousands of different places. That costs money, and most give up here.', show: 'x w g s d x~~w w~g g~s s~d', figs: [['10', 'attempts for each address', 'good']], ask: { q: 'A clever one still finds a password that fits. What stops them?', options: [['A second proof, such as a passkey or a code', 'The password is stolen, but the phone is still in the owner’s pocket.'], ['A rule that passwords need a special character', 'The password is correct. It does not matter how complicated it is.'], ['A hidden sign-in page', 'It will be found within minutes. Hiding something is not a lock.']] } },
      { title: 'Another way in', text: 'So the burglar leaves the sign-in alone and types a piece of SQL into the search box. If the shop glues text together, the database will obey it. If the shop keeps the question and the input apart, it is only a strange search word.', show: 'x w g s d x>w"\' OR 1=1" w>g"looks harmless" g>s"search for this" s>d"as a word only"', figs: [['0', 'commands obeyed', 'good']] },
      { title: 'Suppose they are inside', text: 'One day, an old library has a hole, and the burglar controls the shop server. This happens to the best. Now it matters what this server is allowed to do.', show: 'x w g s! d b x~w w~g g~s s~d', figs: [['1', 'server lost', 'bad']] },
      { title: 'Every door asks again', text: 'From the shop, they try the payroll next door. But payroll does not trust somebody just because they are already in the building. It asks for its own proof, and the shop has none.', show: 'x w g s! d b x~w w~g g~s s~d s#b', figs: [['0', 'neighbours reached', 'good']] },
      { title: 'They take the customers', text: 'The shop may read customers, so they can too. But card numbers are only stored as cipher, and the key is in another room. Of the passwords, there are only slow hashes. Trying them all would take years.', show: 'x w g s! d k b x~w w~g g~s s~d s#k s#b', figs: [['0', 'readable card numbers', 'good'], ['names', 'are lost, and that is bad enough', 'bad']] },
      { title: 'Somebody notices', text: 'The shop usually reads 50 customers a minute. Now it is 50,000. That sets off an alarm. The access is switched off within minutes, and not after half a year.', show: 'x w g s- d k b x~w w~g g#s', figs: [['1,000 times', 'more than usual', 'bad'], ['6 min', 'until it is closed', 'good']] },
      { title: 'What you have seen', text: 'No wall was perfect, and none had to be. Ask about each part: if this one falls, what do they have then? Give everybody only what they need, separate the keys from the treasure, and listen for unusual sounds.', show: 'x w g s d k b x#w g~s s~d', figs: [['5', 'walls, one behind the other', 'good']] },
    ],
  },
  {
    slug: 'shared-limit', title: 'One limit, many doors', look: 'building-blocks', lessons: ['building-blocks/distributed-rate-limiter', 'apis/rate-limiting', 'caching/redis'],
    idea: 'Each customer may ask 100 times a minute. Easy with one server. Surprisingly hard with several.',
    map: `u person 0,0 "Customer"
g gate 4.4,0 "Load balancer"
a server 9,-4 "Server 1"
b server 9,0 "Server 2"
c server 9,4 "Server 3"
r cache 13.6,0 "Shared counter"`,
    shots: [
      { title: 'One server counts', text: 'The rule is simple: 100 requests a minute for each customer. The server keeps a small list with a number beside each name. At 101, it says: please wait.', show: 'u b"The only server" u~b', figs: [['100', 'allowed a minute'], ['100', 'really let through', 'good']] },
      { title: 'Now there are three', text: 'The load balancer spreads the requests. Each server counts for itself and sees only a third of them. Each says at 100: enough. And the customer gets three times as much as the rule allows.', show: 'u g a b c u~~g g~a g~b g~c', figs: [['100', 'allowed a minute'], ['300', 'really let through', 'bad']] },
      { title: 'Count in one place', text: 'All servers use one shared counter, which keeps the numbers in memory. It costs one short trip for each request, about a millisecond.', show: 'u g a b c r u~~g g~a g~b g~c a~r b~r c~r', figs: [['1 ms', 'more for each request']] },
      { title: 'Two at the same moment', text: 'The counter says 99. Server 1 reads it, and so does server 2. Both think: one more is fine. Both let the request in, and both write 100.', show: 'u g a b r!"99" u~~g g~a g~b a>r"how many?" b>r"how many?" a>r"write 100" b>r"write 100"', figs: [['101', 'let through', 'bad'], ['100', 'on the counter']], ask: { q: 'How do you repair this?', options: [['Let the counter add one and answer in a single step', 'Then the first gets 100 and the second gets 101. Nobody can come in between.'], ['Let only one server ask the counter', 'Then this server is the bottleneck, and if it dies, everything stands still.'], ['Read the counter twice', 'The other server can come in between the second reading and the writing as well.']] } },
      { title: 'Add and answer in one step', text: 'Now each server says only: “Plus one, and tell me the result.” The counter does one thing after the other. Whoever gets 101 is turned away.', show: 'u g a b r"101" u~~g g~a g~b a>r"plus one" r>a"100, come in" b>r"plus one" r>b"101, please wait"', figs: [['100', 'let through', 'good']] },
      { title: 'The counter is gone', text: 'What if the shared counter fails? Turn everybody away, and your shop is closed because of a counter. Let everybody in, and for a few minutes there is no limit. For most shops, the second one is better.', show: 'u g a b c r- u~~g g~a g~b g~c b#r', figs: [['open', 'for normal pages', 'good'], ['closed', 'for sign-in attempts']] },
      { title: 'Fewer trips', text: 'For very busy customers, each server fetches ten at a time, like a small book of tickets. This saves nine of ten trips. In return, the limit is no longer exact to the last one.', show: 'u g a b c r u~~g g~a g~b g~c a>r"ten, please" b>r"ten, please" c>r"ten, please"', figs: [['10%', 'of the trips', 'good'], ['up to 30', 'unused or uncounted']] },
      { title: 'What you have seen', text: 'As soon as several servers share a number, reading and writing must be one step. And decide before the bad day what happens when the shared place is missing.', show: 'u g a b c r u~~g g~a g~b g~c a~r b~r c~r', figs: [['100', 'allowed'], ['100', 'let through', 'good']] },
    ],
  },
  {
    slug: 'find-a-taxi', title: 'Tap a button, and a taxi comes', look: 'case-studies', lessons: ['case-studies/ride-hailing', 'building-blocks/geo-index', 'case-studies/proximity-service'],
    idea: 'A million drivers move all the time. How do you find the five nearest in a blink, and offer the trip to only one?',
    map: `p phone 0,0 "You"
g gate 4.6,0 "Front door"
m service 9.2,0 "Matching"
i cache 9.2,-4.6 "Live map"
t crowd 4.6,-4.6 "1 million drivers"
d db 13.6,0 "Trips"
q queue 9.2,4.6 "Trip events"
w worker 4.6,4.6 "Bills, receipts"`,
    shots: [
      { title: 'Everyone is moving', text: 'A million drivers are on the road, and each phone reports its place every 4 seconds. That is 250,000 small messages a second, before the first passenger has asked for anything.', show: 't"1 million drivers" i"?" t~~i', figs: [['1,000,000', 'drivers'], ['250,000', 'reports a second', 'bad']], ask: { q: 'Where do you store these places?', options: [['In memory, and only the latest one', 'An old position is worthless. If a machine fails, everything is new again after 4 seconds.'], ['In the main database, each one', 'It would do nothing else, and carefully save things that are useless 4 seconds later.'], ['Nowhere. Ask all drivers when somebody needs one', 'A million questions for each trip, and the answers take longer than people like to wait.']] } },
      { title: 'A map made of tiles', text: 'Divide the city into small tiles and keep a list for each tile: who is here now? If a driver crosses a line, they move from one list to the next. That is the whole live map.', show: 't i t~~i', figs: [['4 s', 'old at most', 'good'], ['1 km', 'wide, each tile']] },
      { title: 'You tap the button', text: 'Matching looks at your tile and at the eight around it. Instead of a million drivers, it has to compare about 40. Always include the neighbours, because the nearest taxi may be waiting just across the line.', show: 'p g m i t t~~i p>g"a taxi, please" g>m"from here" m>i"who is near?" i>m"these 40"', figs: [['9', 'tiles'], ['40', 'drivers instead of a million', 'good']] },
      { title: 'Near is not the same as quick', text: 'The nearest driver is on the other side of the river. So matching asks for the driving time of the best few, and not for the straight line. The winner is further away but there sooner.', show: 'p g m i t t~~i p~g g~m m~i', figs: [['300 m', 'away, but 9 minutes', 'bad'], ['900 m', 'away, and 3 minutes', 'good']] },
      { title: 'One offer at a time', text: 'Another passenger could get the same driver. So the driver is reserved first, for 15 seconds, and in one single step. Only one of the two trips can win. If the driver says no or nothing, the next one is asked.', show: 'p g m i d t t~~i m>i"reserve driver 7" i>m"yours for 15 s" m>d"trip 981 offered"', figs: [['1', 'trip for each driver', 'good'], ['15 s', 'to answer']] },
      { title: 'The trip has a life', text: 'Offered, accepted, picked up, finished, paid. The database stores each step, because now it is about money. The positions may be lost. The trip may not.', show: 'p g m i d t t~~i p~g g~m m~d', figs: [['5', 'steps in order'], ['0', 'trips forgotten', 'good']] },
      { title: 'Everything else later', text: 'The receipt, the driver’s pay, the statistics: all of that listens to “trip finished” and works in the background. If the receipts stand still, the taxis keep driving.', show: 'p g m i d t q w t~~i p~g g~m m~d m>q"trip finished" q>w"bill it"', figs: [['3 min', 'until your taxi arrives', 'good']] },
      { title: 'What you have seen', text: 'Two kinds of data, two kinds of care. Positions are many, quick and allowed to vanish. Trips are few, valuable and must never get lost. Separate them, and the hard task becomes two easy ones.', show: 'p g m i d t q w t~~i p~g g~m m~i m~d m~q q~w', figs: [['250,000', 'positions a second'], ['1', 'truth about each trip', 'good']] },
    ],
  },
  {
    slug: 'ask-your-documents', title: 'The assistant that reads your documents', look: 'ai-and-data', lessons: ['ai-and-data/rag', 'ai-and-data/vector-search', 'ai-and-data/llm-inference', 'ai-and-data/ai-assistant'],
    idea: 'A language model knows a lot, but not your company. See how it finds the right page before it answers.',
    map: `u person 0,0 "Employee"
s server 4.6,0 "Assistant"
m big 9.6,0 "Language model"
v cache 4.6,4.6 "Search by meaning"
d store 0,4.6 "10,000 pages"
r service 9.6,4.6 "Second look"
a gate 4.6,-6 "Access check"`,
    shots: [
      { title: 'A confident wrong answer', text: '“How many days of parental leave do I get?” The model has never seen your handbook. It does not say so. It invents something that sounds right.', show: 'u s m u>s"how many days?" s>m"how many days?" m>s"30, I think"', figs: [['30', 'days, says the model', 'bad'], ['90', 'days, says the handbook']], ask: { q: 'How does it learn your handbook?', options: [['Find the right page first, and hand it over with the question', 'Then the model only has to read and explain. And if the handbook changes, the answer changes the same day.'], ['Send all 10,000 pages with each question', 'That would be about 5 million tokens. Too much for most models, slow and very expensive.'], ['Ask the model to try harder', 'It cannot know what it has never seen. It will only be more certain of its mistake.']] } },
      { title: 'Prepare the library', text: 'Before anybody asks, cut the pages into pieces of a few paragraphs. A small model turns each piece into a list of numbers that stands for its meaning. Similar meaning, similar numbers.', show: 's v d d~v', figs: [['10,000', 'pages'], ['40,000', 'pieces with a meaning']] },
      { title: 'Search by meaning', text: 'The question becomes numbers too. Then you look for the pieces that lie nearest. The handbook says “time off for new parents”, and it is found although no word is the same.', show: 'u s m v d u>s"parental leave?" s>v"what is similar?" v>s"these 20"', figs: [['20', 'pieces found', 'good'], ['10 ms', 'for the search', 'good']] },
      { title: 'A second look', text: 'Quick search is a little careless. So a second model reads the question together with each of the 20 pieces, and keeps the best 5. It is slower, but it only has to look at 20.', show: 'u s m v r s~v v>r"20 pieces" r>v"the best 5"', figs: [['5', 'pieces remain', 'good'], ['100 ms', 'for the second look']] },
      { title: 'Now it may answer', text: 'The model gets the question, the 5 pieces and one clear instruction: “Answer only from these. If it is not there, say so. Name the page.”', show: 'u s m v r u>s"parental leave?" s>m"question and 5 pieces" m>s"90 days, page 212" s>u"90 days, page 212"', figs: [['2,000', 'tokens instead of 5 million', 'good'], ['90', 'days, with the page', 'good']] },
      { title: 'It must not tell everything', text: 'Somebody asks: “What does my boss earn?” The answer is in the library as well. Check before the search what this person may see, and search only there. What the model never gets, it cannot reveal.', show: 'u s m v a u>s"what does she earn?" s>a"what may he see?" a>s"handbook only" s>v"search only there"', figs: [['0', 'secret pieces for the model', 'good']] },
      { title: 'It feels quick', text: 'The full answer takes 4 seconds. But it appears word by word, and the first word is there after 0.7 seconds. People begin to read, and nobody looks at the clock.', show: 'u s m v r u~s s~~m s~v', figs: [['0.7 s', 'to the first word', 'good'], ['4 s', 'to the last word']] },
      { title: 'What you have seen', text: 'If the answer is wrong, look first at which pieces were found. Usually the model read well, but was given the wrong page. Good search makes a good assistant.', show: 'u s m v d r a u~s s~m s~v s~a d~v', figs: [['1st', 'check the search'], ['2nd', 'check the model']] },
    ],
  },
  {
    slug: 'whiteboard', title: 'Watch a whiteboard fill up', look: 'mastery', lessons: ['mastery/interview-framework', 'mastery/scoping', 'case-studies/photo-sharing', 'mastery/deep-dives'],
    idea: '“Design an app for sharing photos.” You have 45 minutes and an empty board. Here is what a good conversation looks like.',
    map: `u crowd 0,0 "People"
g gate 4.6,0 "Load balancer"
s server 9.2,0 "Servers"
d db 13.6,0 "Database"
o store 4.6,-4.6 "Photos"
n cdn 0,-4.6 "CDN"
c cache 9.2,-4.6 "Ready feeds"
q queue 9.2,4.6 "Queue"
w worker 4.6,4.6 "Workers"
r replica 13.6,4.6 "Copy"`,
    shots: [
      { title: 'Minute 0: do not draw yet', text: 'The board is empty, and it should stay like that for a moment. Ask first. Who uses it? What must it do? What may we leave out today? How large is it?', show: 'u', figs: [['5 min', 'for questions'], ['0', 'boxes on the board', 'good']], ask: { q: 'Which question helps you most?', options: [['“Do people read much more than they post?”', 'The answer decides the whole design: copies, caches and prepared feeds, or not.'], ['“Which programming language do you use?”', 'It changes nearly nothing on the board.'], ['“May I use microservices?”', 'That is an answer looking for a problem. First find out what is needed.']] } },
      { title: 'Minute 5: agree on the size', text: 'You settle on it: post a photo, follow people, see a feed. No messages today. Ten million people a day. One in five posts a photo, and each looks at 50. You write that in the corner of the board, where both can see it.', show: 'u"10 million a day"', figs: [['2 million', 'new photos a day'], ['500 million', 'views a day']] },
      { title: 'Minute 8: a little arithmetic', text: 'A day has about 100,000 seconds. So 20 new photos a second, and 5,000 views. That is 250 times more reading than writing. With 1 megabyte for each photo, you add 2 terabytes a day. Now you know what this is about.', show: 'u"10 million a day"', figs: [['20', 'photos a second'], ['5,000', 'views a second'], ['2 TB', 'more each day']] },
      { title: 'Minute 12: the simplest thing that works', text: 'Now you draw. People, a load balancer, servers, a database. Photos do not go into the database. They go into object storage, and a CDN hands them out. Say one sentence for each box, and why it is there.', show: 'u g s d o n u~g g~s s~d u~~n n~o', figs: [['6', 'boxes'], ['1', 'reason for each', 'good']] },
      { title: 'Minute 20: walk through it', text: 'Take one photo and lead it through the picture with your finger. The app sends it directly to storage, and then tells the server. Whoever does this finds the gaps before the interviewer does.', show: 'u g s d o n u>g"new photo?" g>s"ask" s>o"make a place" u>n"later: show it" n>o"fetch once"', figs: [['1', 'photo, step by step', 'good']] },
      { title: 'Minute 25: go deep once', text: 'The feed is the hard part. If each view asks for the photos of 200 friends, the database will not last. So prepare it: when somebody posts, workers put the photo into the feeds of their followers.', show: 'u g s d o n c q w u~g g~s s~d u~~n n~o s~c s~q q~w', figs: [['5,000', 'views a second from memory', 'good'], ['1', 'topic in depth']], ask: { q: 'The interviewer says: “And somebody with 50 million followers?”', options: [['“For them I would not copy. I would fetch their photos when somebody looks.”', 'You have seen the limit of your own idea and know a way out. That is exactly what they want to hear.'], ['“That is rare enough to ignore.”', 'It is rare, but these are the accounts that everybody looks at.'], ['“Then I would take more workers.”', 'It helps a little. But 50 million copies for one photo remain 50 million copies.']] } },
      { title: 'Minute 38: break it yourself', text: 'Point at a box and say: “If this one dies...” The database has a copy in another zone. If the ready feeds are lost, you build them again. If the queue stands still, new photos arrive later, but nothing is lost.', show: 'u g s d- o n c q w r u~g g~s s#d d~r u~~n n~o s~c s~q q~w', figs: [['3', 'failures walked through', 'good']] },
      { title: 'Minute 43: end it well', text: 'Sum it up in three sentences. What you built, what you decided against, and what you would do next with more time. Do not apologise for what is missing. Nobody designs everything in 45 minutes.', show: 'u g s d o n c q w r u~g g~s s~d d~r u~~n n~o s~c s~q q~w', figs: [['10', 'boxes'], ['45 min', 'and no rush', 'good']] },
    ],
  },
];
