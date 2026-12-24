import type { Product } from './shots.ts';

/** Four products that grow from their first users to millions. The figures are rough sums, and the sums are named in the text or follow from "who". */
export const PRODUCTS: Product[] = [
  {
    slug: 'shop', title: 'Grow an online shop', look: 'scaling', lessons: ['case-studies/e-commerce', 'architecture/monolith', 'databases/transactions', 'case-studies/payments'],
    idea: 'It starts with handmade lamps and ends with sale days on three continents. The hard part is never the page. It is the last item in stock.',
    map: `u crowd 0,0 "Buyers"
n cdn 0,-4.6 "CDN"
f store 4.6,-4.6 "Pictures"
g gate 4.6,0 "Load balancer"
s server 9.2,0 "Shop"
d db 13.8,0 "Database"
r replica 18.4,0 "Copy"
c cache 9.2,-4.6 "Cache"
q queue 9.2,4.6 "Queue"
w worker 4.6,4.6 "Emails, invoices"
p service 13.8,4.6 "Payment provider"
e service 11.6,-6.4 "Search"
i cache 18.4,-4.6 "Stock"
h store 9.2,9.2 "Reports"
b big 0,4.6 "Second region"
o db 18.4,4.6 "Orders, divided"`,
    shots: [
      { who: '100 visitors a day', title: 'One shelf of lamps', text: 'You make lamps, and friends buy them. One server holds the pages, the pictures and the orders. It is asleep nearly all day, and that is perfect.', show: 'u s"One server for all" u~s', figs: [['1', 'server'], ['under 1', 'request a second']],
        add: [['One server with everything on it', 'You can understand all of it in one evening, and change it in one minute.'], ['A copy of the orders somewhere else, every night', 'Disks die without warning. The copy costs a few cents.'], ['A payment provider', 'Never store card numbers yourself. Others carry this risk for a small share.']],
        skip: ['A second server', 'A cache', 'Kubernetes, or anything else with a manual longer than your shop'], next: 'The server holds your orders and your pictures. If it dies, the shop is closed until you have built a new one by hand.' },
      { who: '10,000 a day', title: 'A newspaper writes about you', text: 'Now it is a business. On a good evening, 10 requests arrive each second. The server could still manage alone, but you can no longer afford to lose it.', show: 'u n f s d p u~n n~f u~s s~d s~p', figs: [['10', 'requests a second, at peak'], ['95%', 'of the traffic is pictures']],
        add: [['Pictures into object storage, with a CDN', 'The heavy part leaves your server, and pages open quickly everywhere.'], ['The database on its own machine', 'Somebody else makes the copies and the updates. You can replace the shop server without touching the orders.'], ['A name for every order attempt', 'So a double tap on “Buy” never charges a card twice.']],
        skip: ['Several services', 'Your own search machine. The database can search 500 lamps', 'A second region'], next: 'December. In one hour, as many people come as usually in a week, and your single server is in the way.' },
      { who: '300,000 a day', title: 'The first real sale day', text: 'At eight in the evening, 500 requests a second arrive. You now have three shop servers that remember nothing themselves, and everything slow happens after “thank you”.', show: 'u n f g s=60"3 servers" d=55 r c q w p u~n n~f u~~g g~~s s~d d~r s~c s~q q~w', figs: [['500', 'requests a second, at peak'], ['60%', 'busy', 'good']],
        add: [['A load balancer and three servers', 'One may die, and you can release a new version in the middle of the day.'], ['A cache for product pages', 'Everybody looks at the same twenty lamps.'], ['A queue for emails and invoices', 'The buyer does not wait for them, and a sleeping email service stops no orders.'], ['A second database in another building', 'It takes over within a minute. Practise that before December.']],
        skip: ['Dividing the database', 'Microservices. Eight people can share one program', 'A complicated recommendation machine'], next: 'One lamp appears on television. 20,000 people want the last 50, and all of them hit the same row in the database.' },
      { who: '5 million a day', title: 'Everyone wants the same thing', text: 'You sell what others make: two million products. Search needs its own machine. And the stock of popular items has become the narrowest place in the whole shop.', show: 'u n f g s=65"40 servers" d=60 r c q w e i h u~~n n~f u~~g g~~s s~d d~r s~c s~q q~w s~e d~i q~h', figs: [['8,000', 'requests a second, at peak'], ['2 million', 'products']],
        add: [['A search service', 'Typing mistakes, filters and ranking are too much for a normal database.'], ['Reserved stock in memory, for ten minutes', 'A reservation is quick, and it comes back by itself if somebody leaves. The order still lives in the database.'], ['A waiting room for sale days', 'Better an honest place in the line than a page that dies for everybody.'], ['Reports from a store of their own', 'The boss’s big question no longer slows down the buyers.']],
        skip: ['A service for each table', 'The same shop active on two continents', 'Building your own payment system'], next: 'Writing. Every order in the world still goes through one database, and copies do not help with that.' },
      { who: '60 million a day', title: 'Three continents', text: 'About 100,000 requests a second on a sale day. Orders are divided by customer. Each region is a complete shop, and a mistake in one does not reach the others.', show: 'u n f g s=60"First region" d r c q w e i h b o u~~n n~f u~~g u~~b g~~s s~d d~r s~c s~q q~w s~e d~i q~h r~o', figs: [['100,000', 'requests a second, at peak'], ['3', 'regions, each a whole shop', 'good']],
        add: [['Orders divided by customer', 'Nearly every question about an order concerns one customer, so it stays within one part.'], ['Regions that can stand alone', 'Quick for buyers, and a fire in one place is not the end.'], ['Teams that own their part', 'Checkout, search and stock each have people, data and an alarm of their own.']],
        skip: ['One perfectly shared stock for the whole world. Give each region its share', 'The newest database, just because it is new'], next: 'Now it is the small things: every minute, something breaks somewhere. The shop has to live with it, and so do the people who look after it.' },
    ],
  },
  {
    slug: 'chat', title: 'Grow a chat', look: 'apis', lessons: ['case-studies/chat', 'apis/realtime', 'async/ordering', 'reliability/multi-region'],
    idea: 'The messages are tiny. What grows is the number of open lines. See how a chat for one club becomes a chat for half a billion people.',
    map: `u crowd 0,0 "People"
g gate 4.6,0 "Load balancer"
s server 9.2,0 "Chat server"
d db 13.8,0 "Messages"
t clock 13.8,-4.6 "Who is where?"
q queue 9.2,4.6 "Between servers"
p service 4.6,4.6 "Push messages"
f store 4.6,-4.6 "Photos"
n cdn 0,-4.6 "CDN"
o db 18.4,0 "Messages, divided"
l service 13.8,4.6 "Groups"
b big 0,4.6 "Second region"`,
    shots: [
      { who: '50 people', title: 'A chat for one club', text: 'The app asks every five seconds: anything new? That sounds clumsy. For 50 people, it is 10 short questions a second at most, and you are finished in one evening.', show: 'u s"One server" u~s', figs: [['2,000', 'messages a day'], ['5 s', 'until a message appears']],
        add: [['One server with a database', 'All messages of a year fit on a telephone.'], ['Asking every few seconds', 'The simplest thing that works. It needs no open lines.'], ['A number for each message', 'So nothing appears twice, and the order is clear from the first day.']],
        skip: ['Open connections', 'A message broker', 'Your own encryption'], next: 'Nobody likes to wait five seconds in a conversation. And 5,000 people who keep asking make 1,000 questions a second, mostly for nothing.' },
      { who: '5,000 people', title: 'It has to feel alive', text: 'Now the line stays open, and the server can speak first. About 500 people are online at the same time. One server can hold that easily.', show: 'u s d u~s s~d', figs: [['200,000', 'messages a day'], ['500', 'open lines'], ['0.1 s', 'until a message appears', 'good']],
        add: [['WebSockets', 'One open line instead of thousands of empty questions.'], ['Save first, then deliver', 'The sender sees one tick only when the message is safely stored.'], ['Catch up after a break', 'The app says: “My last one was number 812.” It gets everything since then.']],
        skip: ['Several chat servers', 'A database for special sizes', 'Read receipts for large groups'], next: 'Each new version cuts all the lines at once. And one server can hold only so many.' },
      { who: '500,000 people', title: 'Your friend is on another server', text: '50,000 lines are open, spread over four servers. You are on the first one, and your friend is on the third. Somebody has to know who is where.', show: 'u g s"4 chat servers" d t q p f n u~~g g~~s s~d s~t s~q q~p u~n n~f', figs: [['230', 'messages a second'], ['50,000', 'open lines']],
        add: [['A small list: who is on which server?', 'It lives in memory. If it is lost, the phones report again.'], ['A channel between the servers', 'The first server hands the message to the third.'], ['Push messages', 'For everybody whose phone is in a pocket.'], ['Photos past the chat', 'They go to storage and a CDN. Only the address travels in the message.']],
        skip: ['Dividing the database', 'One strict order for all messages in the world. Each conversation needs only its own'], next: 'The database. It only ever grows, and almost everybody reads only the last few lines.' },
      { who: '20 million people', title: 'Billions of short lines', text: 'More than 9,000 messages a second must be written. So the messages are divided by conversation. All lines of one conversation stay together and in order.', show: 'u g s=60"30 chat servers" d"Accounts" o t q p f n l u~~g g~~s s~d d~o s~t s~q q~p u~~n n~f q~l', figs: [['9,300', 'messages a second'], ['2 million', 'open lines']],
        add: [['Messages divided by conversation', 'A conversation is always read as a whole, so it should live in one place.'], ['A service for groups', 'One message to 500 people is 500 deliveries. That should not slow down the talk between two.'], ['Gentle reconnecting', 'If a server dies, 70,000 phones come back. With a random pause, they do not all come at the same second.']],
        skip: ['Every “is typing” stored in the database', 'Exact “last seen” times to the millisecond'], next: 'Distance. Two friends in Nairobi should not have to talk through a server in Frankfurt.' },
      { who: '500 million people', title: 'A chat for the world', text: 'Each person has a home region, and the messages live there. If you write to somebody far away, the regions pass it on. Only the two phones can read what is in it.', show: 'u g s=65"300 chat servers" d"Accounts" o t q p f n l b u~~g u~~b g~~s s~d d~o s~t s~q q~p u~~n n~f q~l', figs: [['230,000', 'messages a second'], ['50 million', 'open lines']],
        add: [['A home region for each person', 'Short ways, and it helps with laws about where data may live.'], ['Encryption from phone to phone', 'The servers carry closed envelopes. That also means that you cannot search in them.'], ['Small cells instead of one large system', 'A mistake reaches 2% of the people, and not everybody.']],
        skip: ['The same data live in every region', 'New features in a hurry. A small mistake now has 500 million witnesses'], next: 'Midnight on New Year’s Eve. Plan for ten times the usual minute, and decide beforehand what may be late.' },
    ],
  },
  {
    slug: 'video', title: 'Grow a video platform', look: 'caching', lessons: ['case-studies/video-streaming', 'caching/cdn', 'databases/blob-storage', 'async/message-queues'],
    idea: 'With text, you count requests. With video, you count width: how much has to flow at the same moment. That changes every decision.',
    map: `u crowd 0,0 "Viewers"
g gate 4.6,0 "Load balancer"
s server 9.2,0 "Website"
d db 13.8,0 "Titles, accounts"
f store 2.4,-4.6 "Videos"
n cdn -1.6,-4.6 "CDN"
q queue 9.2,4.6 "To convert"
w worker 4.6,4.6 "Converters"
c cache 11.6,-6.4 "Cache"
k queue 11.6,8.2 "What people watch"
h store 18.4,4.6 "Reports"
e service 9.2,-4.6 "For you"
b cdn 0,4.6 "Boxes at the providers"`,
    shots: [
      { who: '20 at once', title: 'A film club', text: 'You upload lectures, and 20 people watch at the same time. Each video needs 5 megabits a second, so together that is 100. A small server can just do it.', show: 'u s"One server" u~s', figs: [['100 Mbit/s', 'at the same moment'], ['1', 'server']],
        add: [['Files on one server', 'A video file that the browser can play directly is enough.'], ['Reading in pieces', 'The browser asks for the part that it needs, so you can jump forward.']],
        skip: ['Converting into ten sizes', 'Your own player', 'Recommendations. You know all 30 films'], next: 'The cable. At about 200 viewers, one normal connection is completely full, however fast the processor is.' },
      { who: '1,000 at once', title: 'The cable is full', text: 'That would be 5 gigabits a second. So the videos no longer flow through your server at all. It only says where they are. The CDN does the carrying.', show: 'u n f s d q w u~~n n~f u~s s~d s~q q~w w~f', figs: [['5 Gbit/s', 'at the same moment'], ['under 1%', 'of it touches your server', 'good']],
        add: [['Object storage and a CDN', 'They were built for exactly this: large files for many people.'], ['Converters behind a queue', 'A film of an hour takes long to convert. Nobody should wait in front of an open page.'], ['Three sizes, cut into short pieces', 'The phone changes the size in the middle of the film when the train enters a tunnel.']],
        skip: ['Your own data centre', 'Live broadcasts', 'A view counter that is exact to the second'], next: 'The number of uploads. One long film can block the converters for an hour, and the short clips wait behind it.' },
      { who: '50,000 at once', title: 'More uploads than hours', text: 'Each film is now cut into pieces before converting, and a hundred machines work on it side by side. An hour of film is ready in a few minutes.', show: 'u n f g s"6 servers" d c q w"100 converters" k h u~~n n~f u~g g~s s~d s~c s~~q q~~w w~f s~k k~h', figs: [['250 Gbit/s', 'at the same moment'], ['5 min', 'to convert an hour', 'good']],
        add: [['Converting piece by piece', 'If one machine fails, you repeat 10 seconds and not the whole film.'], ['A stream of what people watch', 'It feeds counters and reports without disturbing the website.'], ['Better sizes only for popular films', 'Most films are hardly watched. Do not spend much on converting them.']],
        skip: ['A second active region', 'A machine learning team of twenty'], next: 'The bill. The CDN charges for each gigabyte, and that is now the largest number in the company.' },
      { who: '1 million at once', title: 'The bill is the design', text: 'Five terabits a second. Every percent that you save on file size is worth more than any quicker database. And with two million films, people need help to find one.', show: 'u n f g s=55"40 servers" d c q w"2,000 converters" k h e u~~n n~f u~~g g~s s~d s~c s~~q q~~w w~f s~k k~h s~e', figs: [['5 Tbit/s', 'at the same moment'], ['98%', 'comes from the CDN’s own copies', 'good']],
        add: [['Newer ways to compress', 'They cost more work once, and save traffic for years.'], ['Two CDNs', 'You can choose the better one for each place, and one may fail.'], ['“For you”', 'A list prepared in advance. If it is missing, show what is popular, and nobody notices.'], ['Cold storage for old films', 'Films that nobody has watched for a year move to a cheaper place.']],
        skip: ['Your own cables', 'Saving everything in the best quality for ever'], next: 'Some countries now send so much of your video that the connections between the networks are full in the evening.' },
      { who: '20 million at once', title: 'Closer than close', text: 'A hundred terabits a second. No single place can send that. So you put your own boxes into the buildings of the internet providers, and fill them at night with what people will probably watch tomorrow.', show: 'u n b f g s=60"In 4 regions" d c q w k h e u~~n u~~b n~f u~~g g~s s~d s~c s~~q q~~w w~f s~k k~h s~e', figs: [['100 Tbit/s', 'at the same moment'], ['night', 'is when the boxes are filled', 'good']],
        add: [['Your own boxes at the providers', 'The film travels a few kilometres. The providers like it too, because it frees their cables.'], ['A forecast of what will be watched', 'Films are brought before anybody asks. Then the evening is calm.'], ['Playing on without the website', 'If accounts or recommendations fail, a running film keeps running.']],
        skip: ['All films in all boxes. The popular few cover nearly everything'], next: 'A live final with 30 million viewers. Nothing can be prepared at night, and everybody presses play in the same minute.' },
    ],
  },
  {
    slug: 'food', title: 'Grow a food delivery', look: 'reliability', lessons: ['case-studies/food-delivery', 'case-studies/ride-hailing', 'building-blocks/geo-index', 'architecture/event-driven'],
    idea: 'Hungry people, busy kitchens and riders in the rain. A system where three sides must agree, and lunch does not wait.',
    map: `u phone 0,0 "Guests"
g gate 4.6,0 "Front door"
s server 9.2,0 "Orders"
d db 13.8,0 "Database"
k service 9.2,-4.6 "Kitchens"
n cdn 0,-4.6 "CDN, menus"
q queue 9.2,4.6 "Events"
m service 13.8,4.6 "Finds a rider"
i cache 18.4,4.6 "Live map"
r crowd 18.4,0 "Riders"
w worker 4.6,4.6 "Messages, bills"
t clock 13.8,-4.6 "How long?"
b big 0,4.6 "Other cities"`,
    shots: [
      { who: '30 orders a day', title: 'Three kitchens in one street', text: 'A web page takes the order, and your phone rings. You call the kitchen and then your cousin with the bicycle. The most important part of the system is you.', show: 'u s"One web page" u~s', figs: [['30', 'orders a day'], ['1', 'cousin with a bicycle']],
        add: [['A page with a form', 'You want to learn whether people order at all. Nothing else matters yet.'], ['A table with all orders', 'What, where, when, paid. You will need it to understand your mistakes.']],
        skip: ['An app for riders', 'A live map', 'A program that chooses the rider. You do that better yourself'], next: 'You. From about 100 orders a day, one person can no longer keep all of it in their head.' },
      { who: '2,000 a day', title: 'One city', text: 'At lunch, ten orders arrive each minute. The kitchens now have a tablet and the riders an app. A simple rule gives each order to the nearest free rider.', show: 'u s d k r u~s s~d s~k d~r', figs: [['10', 'orders a minute, at lunch'], ['50', 'riders']],
        add: [['An order with clear stages', 'Placed, accepted, ready, picked up, delivered. Each side sees the same stage.'], ['A time limit for the kitchen', 'If nobody accepts within 3 minutes, somebody calls. A silent tablet is the most common trouble.'], ['A simple rule for riders', 'The nearest free one. It is good enough, and everybody understands it.']],
        skip: ['Several services', 'Machine learning for arrival times', 'A position every second'], next: 'Rain. Twice as many orders, half as many riders, and your simple rule sends them all across the city.' },
      { who: '50,000 a day', title: 'Ten cities and a lot of rain', text: 'Now 5,000 riders report their place every 5 seconds. That is 1,000 messages a second, much more than there are orders. They do not belong in the order database.', show: 'u n g s"4 servers" d k q m i r w u~n u~~g g~~s s~d s~k s~q q~m m~i i~r q~w', figs: [['2', 'orders a second, at lunch'], ['1,000', 'positions a second']],
        add: [['A live map in memory', 'Only the latest position counts, so nothing has to be written to a disk.'], ['Events between the parts', '“Order ready” reaches the rider, the guest and the accounts at the same time.'], ['Waiting a few seconds before choosing', 'Then you can give two orders from the same kitchen to one rider.']],
        skip: ['A second region', 'Dividing the order database. Two orders a second is not much'], next: 'The promise. “30 minutes” is on the screen, and it was 50. People forgive slow food sooner than a wrong time.' },
      { who: '1 million a day', title: 'The honest clock', text: 'A service of its own now estimates how long it takes: this kitchen, this dish, this weather. It knows its mistakes and gets better every day. And each city works for itself.', show: 'u n g s=60"30 servers" d k q m i r w t u~n u~~g g~~s s~d s~k s~q q~m m~i i~~r q~w k~t', figs: [['40', 'orders a second, at lunch'], ['20,000', 'positions a second']],
        add: [['A service for arrival times', 'It learns from finished orders. If it fails, a simple table by distance takes over.'], ['Each city as a unit', 'Nobody orders from another city. So trouble in one stays in one.'], ['A switch for bad weather', 'Show fewer kitchens, a smaller area and honest times, instead of taking orders that nobody can bring.']],
        skip: ['One global live map', 'A new microservice for every idea'], next: 'Countries. Other currencies, other laws, other payment methods, and a lunch hour that wanders around the world.' },
      { who: '10 million a day', title: 'Always lunch somewhere', text: 'About 400 orders a second at the busiest moment. That is still not much. The difficult thing is that each order touches guests, kitchens, riders and money, and that none of them likes to wait.', show: 'u n g s=60"In 5 regions" d k q m i r w t b u~n u~~g u~~b g~~s s~d s~k s~q q~m m~i i~~r q~w k~t', figs: [['400', 'orders a second, at peak'], ['200,000', 'positions a second']],
        add: [['Regions of many cities', 'Data stays where the law wants it, and a failure has a fence around it.'], ['Rules for each country as settings', 'Taxes, tips and working hours change more often than your program.'], ['A daily comparison of all money', 'Guests paid, kitchens received, riders earned. The three sums must fit together.']],
        skip: ['Perfect plans for each rider. A good plan now beats a perfect one in ten seconds'], next: 'Trust. The system now decides how thousands of people work. You should be able to explain each of its decisions.' },
    ],
  },
];
