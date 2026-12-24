import type { Figure } from './shots.ts';

type State = { show: string; text: string; figs: Figure[] };
/** A system in trouble. `cause` is the id of the guilty part, `parts` explains every choice, and the first repair is the right one. */
export type Trouble = { slug: string; title: string; look: string; level: 'Warm-up' | 'Solid' | 'Tricky'; report: string; map: string; sick: State; cause: string; parts: Record<string, string>; repairs: [string, string][]; well: State; rule: string; lessons: string[] };

export const CASES: Trouble[] = [
  {
    slug: 'one-of-three', title: 'Every third click fails', look: 'scaling', level: 'Warm-up', lessons: ['scaling/load-balancers', 'reliability/redundancy'],
    report: '“Sometimes it works, sometimes I get an error. If I press reload, it is usually fine.”',
    map: `u crowd 0,0 "Visitors"
g gate 4.6,0 "Load balancer"
a server 9.2,-4 "Server 1"
b server 9.2,0 "Server 2"
c server 9.2,4 "Server 3"
d db 13.8,0 "Database"`,
    sick: { show: 'u g a=40 b- c=40 d=35 u~~g g~a g~b g~c a~d c~d', text: 'It began an hour ago, right after server 2 had crashed. The other two servers and the database are calm.', figs: [['33%', 'of requests fail', 'bad'], ['35%', 'busy database']] },
    cause: 'g',
    parts: { g: 'Servers crash, and that is normal. But the load balancer still sends every third visitor to a dead one. It has never been told to ask whether they are well.', b: 'It is dead, that is true. But one dead server out of three should not be noticeable. Why does anybody still get sent there?', a: 'It is 40% busy and answers everybody who arrives.', d: 'It is 35% busy and answers in time. If it were guilty, all clicks would fail, and not every third one.' },
    repairs: [['Turn on health checks at the load balancer', 'It asks each server every few seconds, and leaves out the ones that do not reply. This also protects you next time.'], ['Restart server 2', 'It helps today. The next crash at night will look exactly the same.'], ['Ask visitors to press reload', 'They have already found that out for themselves. And a payment is not something to repeat on a whim.']],
    well: { show: 'u g a=60 b- c=60 d=35 u~~g g~~a g#b g~~c a~d c~d', text: 'Now the load balancer notices after ten seconds that server 2 is silent. The other two take over and are 60% busy. You can repair server 2 after breakfast.', figs: [['0%', 'of requests fail', 'good'], ['60%', 'busy']] },
    rule: 'Several servers only protect you if somebody notices when one is dead. An error that comes and goes often means: one of several is ill.',
  },
  {
    slug: 'slow-list', title: 'The list that gets slower each week', look: 'databases', level: 'Warm-up', lessons: ['databases/indexes', 'databases/query-plans'],
    report: '“My orders used to open at once. Now I can make tea in the meantime.”',
    map: `u person 0,0 "Customer"
s server 4.6,0 "Shop"
c cache 4.6,-4.6 "Cache"
d db 9.2,0 "Orders"`,
    sick: { show: 'u s=15 c=20 d=95 u~s s~c s~~d', text: 'The number of visitors is the same as last month. The table of orders has grown from 1 million to 20 million rows. For each customer, the database reads all of them.', figs: [['20 million', 'rows read for 12 orders', 'bad'], ['4 s', 'to open the list', 'bad']] },
    cause: 'd',
    parts: { d: 'It works itself to death. For 12 orders, it looks at 20 million rows, as if you searched a book from the first page for one word.', s: 'Only 15% busy. It is mostly waiting for an answer.', c: 'It does its work. But every customer has their own list, so there is little that could be shared.', },
    repairs: [['Create an index on the customer’s number', 'Then the database goes directly to the 12 rows. It takes minutes to build and changes no program.'], ['Buy a database machine that is twice as large', 'It reads 20 million rows in half the time. In a few months, you are back where you were.'], ['Divide the orders over several databases', 'A large step that costs months. The table is not too large. It is only missing a register.']],
    well: { show: 'u s=15 c=20 d=6 u~s s~c s~d', text: 'The database now reads 12 rows instead of 20 million. The list opens at once, and it will stay like that when the table is ten times as long.', figs: [['12', 'rows read', 'good'], ['5 ms', 'to open the list', 'good']] },
    rule: 'If something becomes slower as the data grows, although no more people come, look for a missing index before anything else.',
  },
  {
    slug: 'more-servers', title: 'We doubled the servers, and it got worse', look: 'scaling-data', level: 'Solid', lessons: ['scaling-data/connection-pooling', 'scaling/finding-bottlenecks'],
    report: '“We were slow, so we went from 20 servers to 40. Now the database refuses us.”',
    map: `u crowd 0,0 "Visitors"
g gate 4.6,0 "Load balancer"
s big 9.2,0 "40 servers"
p service 13.8,0 "Pooler"
d db 18.4,0 "Database"`,
    sick: { show: 'u g s=20 d! u~~g g~~s s~~d"4,000 lines"', text: 'Each server opens 100 connections to the database, just in case. The database can really work on about 100 at the same time. The rest only take up memory and fight for a place.', figs: [['4,000', 'open connections', 'bad'], ['100', 'really useful at once']] },
    cause: 's',
    parts: { s: 'Yes, although they look so calm. Each brings 100 connections with it. Doubling the servers has doubled the crowd in front of the database.', d: 'It is the one that suffers, but it is not the cause. It has to look after 4,000 connections, and hardly gets to work.', g: 'It shares out the visitors evenly. Nothing is waiting here.' },
    repairs: [['Put a pooler between them that shares a few connections', 'Thousands ask the pooler, and it uses 100 real connections one after another. This is quick, and it allows more servers later.'], ['Allow 10,000 connections in the database', 'Then it no longer refuses anybody. Instead it becomes slow for all, because the crowd is even larger.'], ['Go up to 80 servers', 'They would bring 4,000 more connections. The servers were never the narrow place.']],
    well: { show: 'u g s=35 p d=60 u~~g g~~s s~~p p~d"100 lines"', text: 'The servers still open many lines, but only to the pooler. It passes the work on over 100 real connections. The database finally has peace, and answers more questions than before.', figs: [['100', 'connections to the database', 'good'], ['60%', 'busy database', 'good']] },
    rule: 'Widening the pipe in front of a narrow place only makes the crowd larger. First find out what everybody is waiting for.',
  },
  {
    slug: 'nine-oclock', title: 'Every hour, on the hour', look: 'caching', level: 'Solid', lessons: ['caching/stampedes', 'caching/invalidation'],
    report: '“At nine, at ten and at eleven, the site stands still for a minute. In between, everything is fine.”',
    map: `u crowd 0,0 "Readers"
s server 4.6,0 "Servers"
c cache 9.2,0 "Cache"
d db 4.6,4.6 "Database"
w worker 0,4.6 "Emails"`,
    sick: { show: 'u s=70 c=30"50,000 items" d=300 w=20 u~~s s~c s~~d', text: 'After each release, a script fills the cache with 50,000 items. Each lives for exactly one hour. The last release was at eight o’clock.', figs: [['95%', 'found in the cache, usually'], ['0%', 'found at nine o’clock', 'bad']] },
    cause: 'c',
    parts: { c: 'All 50,000 items were put in at the same moment, so they all expire at the same moment. Then every reader has to go to the database.', d: 'It is overloaded, but only for one minute an hour. Ask who sends it so much work at exactly that time.', w: 'A good thought, because jobs often start on the hour. But it is only 20% busy.', s: 'They wait for the database and have capacity left.' },
    repairs: [['Add a little chance to the lifetime of each item', 'With 55 to 65 minutes instead of exactly 60, the items leave one by one, and the database hardly notices.'], ['Let everything live for 24 hours', 'Then the site stands still once a day, and the readers see old news in between.'], ['Buy a cache with more memory', 'There was enough memory. The items left because their time was up.']],
    well: { show: 'u s=35 c=30"50,000 items" d=25 w=20 u~~s s~~c s~d', text: 'The items now expire spread over ten minutes instead of in one second. The database gets a gentle stream of work, all day long.', figs: [['95%', 'found in the cache, always', 'good'], ['25%', 'busy database', 'good']] },
    rule: 'If trouble arrives with the clock, something is happening for everybody at the same time. A little chance pulls it apart.',
  },
  {
    slug: 'helpful-retry', title: 'The more we try, the worse it gets', look: 'reliability', level: 'Solid', lessons: ['reliability/timeouts-and-retries', 'reliability/circuit-breakers'],
    report: '“The payment service had a hiccup of ten seconds. That was half an hour ago, and it is still down.”',
    map: `u crowd 0,0 "Buyers"
g gate 4.6,0 "Front door"
s server 9.2,0 "Checkout"
p service 13.8,0 "Payments"
d db 18.4,0 "Accounts"`,
    sick: { show: 'u g s=60 p=400 d=30 u~g g~~s s~~p p~d', text: 'Payments can answer 1,000 questions a second, and usually gets 450. If there is no answer, checkout tries again at once, up to three times. The front door also repeats each failed request, up to three times.', figs: [['450', 'real orders a second'], ['4,000', 'questions to payments', 'bad']] },
    cause: 's',
    parts: { s: 'Checkout is hammering on a door that somebody is trying to open. Each real order becomes up to nine questions, and so payments never gets the calm to recover.', p: 'It is the victim. Without the repeated questions, it would have only 450 a second to answer, and could do that easily.', d: 'Only 30% busy. The questions do not even get this far.', u: 'There are no more buyers than usual.' },
    repairs: [['Stop asking for a while: a circuit breaker, and later few retries with growing pauses', 'The storm ends at once. Payments recovers in seconds, and next time it does not even begin.'], ['Restart payments', 'It comes back and is knocked over in the same second, because 4,000 questions are waiting in front of the door.'], ['Raise the number of attempts to ten', 'That is more of the same poison.']],
    well: { show: 'u g s=30 p=45 d=30 u~g g~s s~p p~d', text: 'The breaker opened, payments took a breath, and then it was asked again carefully. Now only one place retries, at most twice, with a growing and random pause.', figs: [['450', 'questions to payments', 'good'], ['45%', 'busy', 'good']] },
    rule: 'If something stays down long after the cause has gone, look for a circle that keeps it down. It is nearly always retries.',
  },
  {
    slug: 'celebrity', title: 'Four databases, and one is on fire', look: 'scaling-data', level: 'Solid', lessons: ['scaling-data/hotspots', 'scaling-data/partitioning', 'building-blocks/counters'],
    report: '“For most people, everything is fine. But this one singer’s page does not open, and for some others it is slow too.”',
    map: `s server 0,0 "Servers"
a db 5,-6 "Database 1"
b db 5,-2 "Database 2"
c db 5,2 "Database 3"
e db 5,6 "Database 4"
k cache -4.8,0 "Cache"`,
    sick: { show: 's=40 a=20 b=20 c=250 e=20 s~a s~b s~~c s~e', text: 'The people are spread evenly by a hash of their number. Since noon, a singer has a new song. The counter for likes is one row in database 3, and 20,000 people a second want to add one to it.', figs: [['20,000', 'likes a second, on one row', 'bad'], ['20%', 'busy, the others']] },
    cause: 'c',
    parts: { c: 'This is where the singer lives. The people are well spread, but the attention is not. One single row gets more than the whole machine can do.', a: 'It is bored, at 20%.', b: 'It is bored, at 20%.', e: 'It is bored, at 20%.', s: 'They are fine, and simply pass on what arrives.' },
    repairs: [['Split this one counter into 100 small ones and add them up when reading', 'Each like goes to a random small counter. The work is spread, and an exact number is not needed every second.'], ['Add a fifth database', 'One more bored machine. The singer’s row would still be in one place.'], ['Move the singer to a larger machine', 'A single row accepts one change after another. A larger machine hardly makes that quicker.']],
    well: { show: 's=40 a=45 b=45 c=45 e=45 s~a s~b s~c s~e', text: 'The 100 small counters are spread over all four databases. To show the number, they are added up once a second. It says “2.1 million”, and nobody counts along.', figs: [['200', 'likes a second on each row', 'good'], ['45%', 'busy, all four', 'good']] },
    rule: 'Dividing spreads the data, but not the fame. One busy machine among calm ones means one hot key. Split the key and not the cluster.',
  },
  {
    slug: 'silent-queue', title: 'No emails since Tuesday', look: 'async', level: 'Solid', lessons: ['async/dead-letters', 'async/message-queues', 'operations/slos-and-alerting'],
    report: '“Orders work. But nobody has got a confirmation for two days, and no alarm has gone off.”',
    map: `u crowd 0,0 "Buyers"
s server 4.6,0 "Shop"
q queue 9.2,0 "Queue"
w worker 13.8,0 "Workers"
m service 13.8,4.6 "Email provider"
z store 9.2,4.6 "Set aside"`,
    sick: { show: 'u s=20 q!"Queue, 90,000 long" w=100 m=0 u~s s~q q~~w', text: 'The workers are fully busy, and yet they finish nothing. The log shows the same line again and again: “Order 48213: address without @”. The queue hands notes out strictly in order.', figs: [['90,000', 'notes waiting', 'bad'], ['0', 'emails a minute', 'bad']] },
    cause: 'q',
    parts: { q: 'It hands out the same broken note for ever, and because the order is strict, 90,000 healthy ones wait behind it. It lacks a rule for when to give up.', w: 'They look guilty, because they crash. But they crash on one single note, and get it back each time.', m: 'It has nothing to do. Not a single email arrives there.', s: 'It checks addresses badly, that is true, and you should repair it. But one bad note must not stop all the others.' },
    repairs: [['After five attempts, set the note aside and continue', 'This is called a dead-letter queue. The other 90,000 can go, and a person looks at the broken one.'], ['Empty the queue', 'Then it flows again. And 90,000 people never hear from you.'], ['Start 50 more workers', 'Then 50 more will wait for the same note, or crash on it.']],
    well: { show: 'u s=20 q w=70 m=40 z u~s s~q q~~w w~m q~z', text: 'One note lies aside, and all the others are flowing. And there is a new alarm: “The oldest note is older than 10 minutes.” That would have told you on Tuesday.', figs: [['1', 'note set aside'], ['10 min', 'until the alarm', 'good']] },
    rule: 'Every queue needs two things from the first day: a place for notes that never work, and an alarm for the age of the oldest one.',
  },
  {
    slug: 'old-name', title: 'I changed my name, and it changed back', look: 'scaling-data', level: 'Solid', lessons: ['scaling-data/replication-lag', 'scaling-data/replication'],
    report: '“I save my new name, the page reloads, and the old one is there. A minute later, it is the new one after all.”',
    map: `u person 0,0 "You"
s server 4.6,0 "Server"
d db 9.2,-3 "Main database"
r replica 9.2,3 "Copy for reading"
c cdn 0,-6 "CDN, pictures"`,
    sick: { show: 'u s=30 d=40 r=75 c u~c u>s"new name" s>d"write it" s>r"show my profile" r>s"old name" d~r', text: 'Writing goes to the main database, and reading goes to the copy. The copy is a little behind, usually by 50 milliseconds, and in the evening by several seconds.', figs: [['4 s', 'behind, in the evening', 'bad'], ['0', 'names lost', 'good']] },
    cause: 's',
    parts: { s: 'It knows that you have just written something, and still sends you to a copy that cannot know it yet. The rule for reading is too simple.', r: 'It is behind, but that is its nature. Copies that do not slow down writing are always a little late.', d: 'It has saved your new name correctly.', c: 'It only holds pictures. Your name does not come from here.' },
    repairs: [['After writing, let this person read from the main database for a few seconds', 'You see your own changes at once. Everybody else goes on using the copy and will not notice.'], ['Send all reading to the main database', 'Then it is correct, and the main database has to do all the work for which you had bought the copy.'], ['Show a message: “Changes may take a while”', 'Honest, but people will save three times to be sure.']],
    well: { show: 'u s=30 d=43 r=72 c u~c u>s"new name" s>d"write it" s>d"show my profile" d>s"new name" d~r', text: 'For ten seconds after saving, your questions go to the main database. That is very little extra work, because only few people have just saved something.', figs: [['0 s', 'behind, for your own changes', 'good'], ['3%', 'more work for the main database']] },
    rule: 'People forgive it if they see other people’s news late. They do not forgive it with their own. Read your own writes from the source.',
  },
  {
    slug: 'far-away', title: 'Fast in Paris, slow in Sydney', look: 'foundations', level: 'Warm-up', lessons: ['caching/cdn', 'foundations/tcp-udp-tls', 'foundations/journey-of-a-request'],
    report: '“Our monitoring in Paris says 80 milliseconds. Our customers in Sydney say: three seconds.”',
    map: `u crowd 0,0 "Sydney"
e cdn 4.6,0 "Edge in Sydney"
g gate 9.6,0 "Front door, Paris"
s server 14.2,0 "Servers"
d db 18.8,0 "Database"`,
    sick: { show: 'u g=10 s=25 d=30 u~g"280 ms, there and back" g~s s~d', text: 'The page needs one connection and then ten files one after another, because each names the next. Each time, the question travels to Paris and back.', figs: [['280 ms', 'for each round trip', 'bad'], ['about 3 s', 'for the page', 'bad']] },
    cause: 'u',
    parts: { u: 'The people are not guilty, but their distance is. More than ten round trips of 280 milliseconds make three seconds, and no server in Paris can change that.', g: 'It is 10% busy, and passes everything on at once.', s: 'They need 80 milliseconds. Your monitoring in Paris is right about that.', d: 'Only 30% busy, and its time is already part of the 80 milliseconds.' },
    repairs: [['Put a CDN in front, so that files and greetings happen in Sydney', 'The ten files no longer cross the ocean. This is a day of work, not a year.'], ['Buy quicker servers', 'Perhaps you turn 80 milliseconds into 60. The customer still waits for almost three seconds.'], ['Build a second data centre in Sydney at once', 'That would help. But then you have data in two places, and that is a large project. First take what you can get in a day.']],
    well: { show: 'u e g=8 s=20 d=30 u~~e e~g"280 ms, once" g~s s~d', text: 'The files lie in Sydney, 10 milliseconds away. Only the question for the personal part still goes to Paris, once, and over a line that is already open.', figs: [['1', 'long trip instead of 11', 'good'], ['0.5 s', 'for the page', 'good']] },
    rule: 'Measure where your people are, and not where your servers are. And first count the round trips.',
  },
  {
    slug: 'friday-release', title: 'It was fine until the release', look: 'operations', level: 'Warm-up', lessons: ['operations/deploy-strategies', 'operations/incidents', 'operations/logs-metrics-traces'],
    report: '“Since 14:05, every eighth order fails. Nothing else has changed, I swear.”',
    map: `u crowd 0,0 "Buyers"
g gate 4.6,0 "Load balancer"
a big 9.2,-3 "Version 41"
b server 9.2,3 "Version 42"
d db 13.8,0 "Database"
w clock 4.6,4.6 "Watchtower"`,
    sick: { show: 'u g a=50 b=50 d=40 w u~~g g~~a g~b a~d b~d', text: 'At 14:00, a new version began to roll out. So far, one of eight servers runs version 42. All other numbers look as usual.', figs: [['12.5%', 'of orders fail', 'bad'], ['1 of 8', 'servers has the new version']] },
    cause: 'b',
    parts: { b: 'One of eight servers, and one of eight orders. If two fractions fit so well, that is no accident.', a: 'Seven servers run it, and it has worked since last week.', d: 'If it were guilty, orders from all servers would fail.', g: 'It shares out evenly. That is why it is exactly every eighth order.' },
    repairs: [['Stop the rollout and go back to version 41', 'Two minutes, and the pain is over. After that, you have all the time in the world to look for the mistake.'], ['Find the mistake quickly and publish version 43', 'Perhaps an hour, under pressure, with an untested version. And orders fail the whole time.'], ['Roll out to all, so that the versions are the same', 'Then all orders fail instead of every eighth.']],
    well: { show: 'u g a=57 d=40 w u~~g g~~a a~d', text: 'All orders work again. The mistake turned out to be small: version 42 expected a field that old orders do not have. Next time, the watchtower stops the rollout by itself.', figs: [['0%', 'of orders fail', 'good'], ['2 min', 'to go back', 'good']] },
    rule: 'If it has only just broken, ask first what has just changed. Go back first, and understand later.',
  },
  {
    slug: 'full-moon', title: 'The report that stops the shop', look: 'architecture', level: 'Solid', lessons: ['architecture/cqrs', 'ai-and-data/data-warehouse', 'databases/isolation'],
    report: '“On the first of the month, nothing works from nine to ten. Always while accounting has its meeting.”',
    map: `u crowd 0,0 "Buyers"
s server 4.6,0 "Shop"
d db 9.2,0 "Database"
a person 9.2,-4.6 "Accounting"
r replica 13.8,0 "Copy for reports"
c cache 4.6,4.6 "Cache"`,
    sick: { show: 'u s=45 d=100 a c=30 u~s s~c s~~d a~~d', text: 'Accounting opens the monthly report. It adds up all the orders of the last five years, and reads almost the whole database for it.', figs: [['1', 'question'], ['300 GB', 'read for it', 'bad']] },
    cause: 'a',
    parts: { a: 'One single question that reads five years. The people do nothing wrong. But their work and the work of the shop should not share one machine.', d: 'It is at its limit, but it was fine yesterday. What is different on the first of the month?', s: 'The number of buyers is normal, and the shop is 45% busy.', c: 'It answers what it knows. The report does not even pass by here.' },
    repairs: [['Give reports a copy of their own', 'There it may take an hour and disturbs nobody. It is a little behind, which does not matter for last month.'], ['Forbid the report during the day', 'Then it runs at night and meets the backup. And accounting still needs numbers during the day.'], ['Give the database twice as much memory', 'The report reads five years. It fills any memory, and throws out what the shop needs.']],
    well: { show: 'u s=45 d=40 a c=30 r=90 u~s s~c s~d d~r a~r', text: 'The copy sweats, and the shop does not notice. Later, a warehouse with columns could make the report itself quicker. But that is no longer urgent.', figs: [['40%', 'busy database', 'good'], ['0', 'buyers disturbed', 'good']] },
    rule: 'Many small questions and one giant question do not belong on the same machine. Separate selling from counting.',
  },
  {
    slug: 'leaky-login', title: 'Ten thousand sign-ins at night', look: 'security', level: 'Warm-up', lessons: ['security/authentication', 'apis/rate-limiting', 'security/ddos'],
    report: '“Customers say that someone has ordered with their account. Our database was not robbed. We have checked.”',
    map: `x crowd 0,0 "Strangers"
g gate 4.6,0 "Front door"
l service 9.2,0 "Sign-in"
d db 13.8,0 "Accounts"
s server 9.2,4.6 "Shop"`,
    sick: { show: 'x g=30 l=90 d=50 s=20 x~~g g~~l l~~d g~s', text: 'Between two and four at night, there were 7 million attempts to sign in, from 900 addresses. Each email was tried only once. 3 in 1,000 were successful.', figs: [['1,000', 'attempts a second', 'bad'], ['21,000', 'accounts opened', 'bad']] },
    cause: 'l',
    parts: { l: 'It accepts any number of attempts, and a correct password is enough. The passwords come from another website that was robbed. Many people use the same one everywhere.', d: 'It was not robbed. The passwords in it are properly hashed.', s: 'It only sees customers who are correctly signed in.', g: 'It could help to slow this down. But why does a single stolen password open the door at all?' },
    repairs: [['Limit attempts for each address, and ask for a second proof when something is unusual', 'The limit makes it slow and expensive. The second proof makes a stolen password worthless.'], ['Lock an account after three wrong attempts', 'Each account was tried only once. And anybody could then lock out your customers on purpose.'], ['Demand longer passwords from everybody', 'These passwords were correct. A long stolen password is still a stolen one.']],
    well: { show: 'x g=10 l=8 d=20 s=20 x~~g g~l l~d g~s', text: 'From each address, only ten attempts are possible, and an unknown device needs a code. The affected customers are signed out, and get an honest letter.', figs: [['10', 'attempts for each address', 'good'], ['0', 'accounts opened', 'good']] },
    rule: 'Many accounts, one attempt each, and a few in a thousand that fit: that is a list from somewhere else. A password alone is no longer a lock.',
  },
  {
    slug: 'half-dead', title: 'The server that says “I am fine”', look: 'reliability', level: 'Tricky', lessons: ['reliability/failure-modes', 'scaling/balancing-algorithms', 'foundations/latency-and-throughput'],
    report: '“On average we are quick, says the dashboard. But a quarter of the people write to us that it is unbearable.”',
    map: `u crowd 0,0 "Visitors"
g gate 4.6,0 "Load balancer"
a server 9.2,-6 "Server 1"
b server 9.2,-2 "Server 2"
c server 9.2,2 "Server 3"
e server 9.2,6 "Server 4"
d db 14,0 "Database"`,
    sick: { show: 'u g a=40 b=40 c=5 e=40 d=35 u~~g g~a g~b g~c g~e a~d b~d c~d e~d', text: 'All four servers answer the question “Are you alive?” with yes. The load balancer sends each the same number of visitors. Server 3 has a dying disk and waits 6 seconds for each file.', figs: [['60 ms', 'the middle value'], ['6 s', 'the slowest quarter', 'bad']] },
    cause: 'c',
    parts: { c: 'It is almost idle, and that is the clue. It does not calculate, it waits. It is alive enough to say yes, and too ill to work.', a: '40% busy, and quick. This is what healthy looks like here.', b: '40% busy, and quick. This is what healthy looks like here.', e: '40% busy, and quick. This is what healthy looks like here.', d: 'If it were slow, all four servers would suffer in the same way.', g: 'It believes what the servers tell it. Its question is too simple, that is true, but which server is it wrong about?' },
    repairs: [['Take server 3 out, and let the health check measure real work', 'The pain ends at once. And in future, a server that is much slower than its brothers is left out by itself.'], ['Add a fifth server', 'Then a fifth of the people suffer instead of a quarter.'], ['Show the average on a larger screen', 'The average is exactly what has hidden the problem. Look at the slowest 1%.']],
    well: { show: 'u g a=53 b=53 c- e=53 d=35 u~~g g~a g~b g#c g~e a~d b~d e~d', text: 'Three servers share the work and are 53% busy. The dashboard now shows the slowest 1% beside the middle, and compares the servers with one another.', figs: [['60 ms', 'the middle value', 'good'], ['190 ms', 'the slowest 1%', 'good']] },
    rule: 'Half dead is worse than dead, because nobody notices. Suspicious is what is different from its brothers, even if it is “less busy”.',
  },
  {
    slug: 'model-cost', title: 'The assistant that eats the budget', look: 'ai-and-data', level: 'Tricky', lessons: ['ai-and-data/ai-assistant', 'ai-and-data/llm-inference', 'operations/cost'],
    report: '“Twice as many users as in spring, and the bill for the model is ten times as high.”',
    map: `u crowd 0,0 "Users"
s server 4.6,0 "Assistant"
h store 4.6,-6.2 "Conversations"
v cache 4.6,4.6 "Search"
m big 9.6,0 "Language model"
n worker 7.1,6.4 "Small model"`,
    sick: { show: 'u s=30 h=20 v=25 m=95 u~s s~h"whole history" s~v s~~m', text: 'With each new message, the assistant sends the model the whole conversation again, from the first word. Since the summer, people keep one conversation open for weeks.', figs: [['30,000', 'tokens for each question', 'bad'], ['200', 'tokens in the actual question']] },
    cause: 's',
    parts: { s: 'It decides what the model has to read, and it always sends everything. The longer the conversation, the more expensive each “thanks!” becomes.', m: 'It is busy, but it only reads what it is given. Of 30,000 tokens, 200 are new.', h: 'It keeps the conversations, and that is right. Keeping is cheap. Reading aloud again and again is expensive.', v: 'It finds five short pieces and is quick and cheap.' },
    repairs: [['Send only the last messages and a summary of the older ones', 'The question shrinks to a tenth, and the answers hardly change. It often gets quicker as well.'], ['Allow each person only ten questions a day', 'The bill falls because the people leave.'], ['Buy your own graphics cards', 'Perhaps one day. But then you would also pay for 30,000 tokens where 3,000 are enough.']],
    well: { show: 'u s=30 h=20 v=25 m=35 n=40 u~s s~h"summary" s~v s~m s~n"easy questions"', text: 'The model reads a short summary and the last few messages. Easy questions go to a small model that costs a fraction. And the bill is now shown for each conversation, so you see it early.', figs: [['3,000', 'tokens for each question', 'good'], ['a tenth', 'of the price for each question', 'good']] },
    rule: 'If the costs grow faster than the users, something is growing with each user. Find out what one single question costs, and what it consists of.',
  },
];
