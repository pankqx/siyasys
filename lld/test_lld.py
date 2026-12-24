"""python -m unittest test_lld"""
import threading
import time
import unittest
from collections import Counter

import basics as b
import cash_machine as cm
import elevator as el
import file_system as fs
import logger as lg
import parking_lot as pl
import scheduler as sc
import seats as st
import split_bills as sb
import tic_tac_toe as tt
import vending_machine as vm


def together(n, work):
    threads = [threading.Thread(target=work, args=(i,)) for i in range(n)]
    for t in threads: t.start()
    for t in threads: t.join()


class Clock:
    def __init__(self): self.t = 1000.0
    def __call__(self): return self.t


class Basics(unittest.TestCase):
    def test_account(self):
        a = b.Account("Ana"); a.deposit(500); a.withdraw(200)
        self.assertEqual(a.cents, 300)
        with self.assertRaises(b.NotEnoughMoney): a.withdraw(301)
        with self.assertRaises(ValueError): a.deposit(-5)
        with self.assertRaises(AttributeError): a.cents = 7

    def test_values_and_composition(self):
        self.assertEqual(b.Money(100) + b.Money(50), b.Money(150))
        with self.assertRaises(ValueError): b.Money(1) + b.Money(1, "INR")
        self.assertEqual(b.Car(b.Petrol(40), b.Battery(10)).range_km(), 660)

    def test_injection(self):
        r = b.Remembering(); b.Shop(r).order("ana@example.com", "teapot")
        self.assertEqual(r.sent, [("ana@example.com", "Thank you, your teapot is on its way")])

    def test_discounts_factory_builder(self):
        self.assertEqual(b.price(10_000, [b.Percent(10), b.FreeAbove(5000, 1500)]), 8500)
        self.assertEqual(b.price(1000, []), 1000)
        self.assertEqual(b.shape_from({"kind": "square", "side": 3}).area(), 9)
        with self.assertRaises(ValueError): b.shape_from({"kind": "cloud"})
        self.assertEqual(b.ReportBuilder("May").row("a").landscape().build(), b.Report("May", ("a",), True))
        with self.assertRaises(ValueError): b.ReportBuilder("empty").build()

    def test_wrappers(self):
        slow = b.SlowStore(); s = b.Counted(b.Cached(slow))
        for _ in range(5): s.get("x")
        self.assertEqual((s.calls, slow.asked), (5, 1))
        self.assertEqual(b.OldThermometerAdapter(b.OldThermometer()).celsius(), 37.0)

    def test_observer_and_command(self):
        s, heard = b.Stock(), []; stop = s.on_change(lambda i, n: heard.append((i, n)))
        s.set("tea", 3); stop(); s.set("tea", 2)
        self.assertEqual(heard, [("tea", 3)])
        t, h = b.Text(), b.History()
        h.run(b.Write(t, "Hello")); h.run(b.Write(t, " you")); h.undo(); self.assertEqual(t.content, "Hello")
        h.redo(); self.assertEqual(t.content, "Hello you"); h.undo(); h.run(b.Write(t, "!")); h.redo(); self.assertEqual(t.content, "Hello!")

    def test_threads(self):
        safe, unsafe = b.SafeCounter(), b.UnsafeCounter()
        together(8, lambda i: [safe.add() for _ in range(500)]); self.assertEqual(safe.value, 4000)
        together(8, lambda i: [unsafe.add() for _ in range(500)]); self.assertLess(unsafe.value, 4000)
        x, y = b.SharedAccount(10_000), b.SharedAccount(10_000)
        together(8, lambda i: [b.transfer(*((x, y) if i % 2 else (y, x)), 7) for _ in range(300)])
        self.assertEqual(x.cents + y.cents, 20_000)
        self.assertFalse(b.transfer(b.SharedAccount(1), x, 2)); self.assertTrue(b.transfer(x, x, 1))

    def test_bounded_queue(self):
        q, got = b.BoundedQueue(3), []
        c = threading.Thread(target=lambda: [got.append(q.get()) for _ in range(100)]); c.start()
        for i in range(100): q.put(i)
        c.join(5); self.assertEqual(got, list(range(100)))

    def test_clock(self):
        c = Clock(); s = b.Session(c); c.t += 1800; self.assertFalse(s.expired()); c.t += 1; self.assertTrue(s.expired()); s.touch(); self.assertFalse(s.expired())


class ParkingLot(unittest.TestCase):
    def setUp(self):
        self.clock = Clock()
        S = pl.Size
        spots = [pl.Spot(f, n, s) for f in (0, 1) for n, s in enumerate([S.MOTORBIKE, S.CAR, S.TRUCK])]
        self.lot = pl.ParkingLot(spots, pl.Hourly({S.MOTORBIKE: 100, S.CAR: 200, S.TRUCK: 500}, 1500), self.clock)

    def test_the_nearest_that_fits(self):
        car = lambda p: pl.Vehicle(p, pl.Size.CAR)
        spots = [self.lot.enter(car(str(i))).spot for i in range(4)]
        self.assertEqual([(s.floor, s.size.name) for s in spots], [(0, "CAR"), (1, "CAR"), (0, "TRUCK"), (1, "TRUCK")])
        with self.assertRaises(pl.Full): self.lot.enter(car("5"))
        with self.assertRaises(ValueError): self.lot.enter(car("0"))
        self.assertEqual(self.lot.free()[pl.Size.MOTORBIKE], 2)

    def test_price_and_ticket_once(self):
        t = self.lot.enter(pl.Vehicle("A", pl.Size.CAR)); self.clock.t += 3601
        self.assertEqual(self.lot.leave(t.id), 400)
        with self.assertRaises(KeyError): self.lot.leave(t.id)
        cents = self.lot._pricing.cents
        self.assertEqual([cents(pl.Size.CAR, s) for s in (0, 3600, 20 * 3600, 86_400, 86_401)], [200, 200, 1500, 1500, 1700])

    def test_many_barriers(self):
        got = []
        def enter(i):
            try: got.append(self.lot.enter(pl.Vehicle(str(i), pl.Size.MOTORBIKE)).spot)
            except pl.Full: pass
        together(30, enter); self.assertEqual(len(got), 6); self.assertEqual(len(set(got)), 6)


class Vending(unittest.TestCase):
    def machine(self, box): return vm.Machine({"A1": vm.Slot("water", 130, 2)}, box)

    def test_buy(self):
        m = self.machine({50: 1, 20: 1}); m.insert(200)
        self.assertEqual(m.choose("A1"), ("water", Counter({50: 1, 20: 1})))
        self.assertEqual((m.slots["A1"].count, m.box, m.credit), (1, Counter({200: 1}), 0)); self.assertIsInstance(m.state, vm.Waiting)

    def test_refusals_change_nothing(self):
        m = self.machine({})
        with self.assertRaises(vm.NotNow): m.choose("A1")
        with self.assertRaises(vm.NotNow): m.cancel()
        m.insert(100)
        with self.assertRaises(ValueError): m.choose("A1")
        m.insert(100)
        with self.assertRaises(ValueError): m.choose("A1")  # no change for 70
        self.assertEqual(m.credit, 200); self.assertEqual(m.cancel(), Counter({100: 2})); self.assertEqual(m.credit, 0)
        m.state = vm.OutOfOrder()
        with self.assertRaises(vm.NotNow): m.insert(100)

    def test_change_that_greed_misses(self):
        self.assertEqual(vm.change_for(60, Counter({50: 1, 20: 3})), Counter({20: 3}))
        self.assertIsNone(vm.change_for(30, Counter({50: 5, 20: 1})))
        self.assertEqual(vm.change_for(80, Counter({50: 1, 20: 4, 10: 1})), Counter({50: 1, 20: 1, 10: 1}))
        self.assertEqual(vm.change_for(0, Counter()), Counter())


class Elevator(unittest.TestCase):
    def test_goes_on_before_it_turns(self):
        lift = el.Lift("A", floor=5, way=el.Way.UP, stops={3, 7, 9}); opened = []
        for _ in range(40):
            if (f := lift.step()) is not None: opened.append(f)
        self.assertEqual(opened, [7, 9, 3]); self.assertIs(lift.way, el.Way.STILL)

    def test_starts_and_finishes_from_every_state(self):
        for floor in range(6):
            for way in el.Way:
                for stops in ({0}, {5}, {0, 5}, {2, 3}, {floor}):
                    lift, left = el.Lift("A", floor, way, set(stops)), set(stops)
                    for _ in range(30): left.discard(lift.step())
                    self.assertFalse(left, (floor, way, stops)); self.assertTrue(0 <= lift.floor <= 5)

    def test_dispatchers(self):
        near, coming = el.Lift("near", 6, el.Way.UP, {9}), el.Lift("coming", 1, el.Way.UP, {8})
        call = el.Call(4, el.Way.UP)
        self.assertIs(el.Nearest().choose([near, coming], call), near); self.assertIs(el.OnTheWay(10).choose([near, coming], call), coming)
        house = el.Building([near, coming], el.OnTheWay(10), 10); house.call(4, el.Way.UP); self.assertIn(4, coming.stops)
        with self.assertRaises(ValueError): house.call(10, el.Way.DOWN)
        self.assertEqual([x for _ in range(4) for x in house.tick()], [("near", 9), ("coming", 4)])


class SplitBills(unittest.TestCase):
    def test_every_cent(self):
        self.assertEqual(sb.Equally("a", "b", "c").shares(1000), {"a": 334, "b": 333, "c": 333})
        self.assertEqual(sum(sb.ByWeight({"a": 1, "b": 1, "c": 1}).shares(100).values()), 100)
        self.assertEqual(sb.ByWeight({"a": 2, "b": 1}).shares(100), {"a": 67, "b": 33})
        with self.assertRaises(ValueError): sb.Exactly({"a": 5}).shares(6)

    def test_settle(self):
        g = sb.Group(); g.add("hotel", "Ana", 30_000, sb.Equally("Ana", "Ben", "Cleo")); g.add("dinner", "Ben", 9_000, sb.Equally("Ana", "Ben", "Cleo"))
        self.assertEqual(g.balances(), {"Ana": 17_000, "Ben": -4_000, "Cleo": -13_000})
        self.assertEqual(g.settle(), [sb.Transfer("Cleo", "Ana", 13_000), sb.Transfer("Ben", "Ana", 4_000)])
        self.assertEqual(sb.Group().settle(), [])

    def test_random_groups_end_at_zero(self):
        import random
        dice = random.Random(4)
        for _ in range(200):
            g, people = sb.Group(), list("abcdefg")
            for _ in range(8): g.add("x", dice.choice(people), dice.randint(1, 9999), sb.Equally(*dice.sample(people, dice.randint(1, 7))))
            left = Counter(g.balances()); moves = g.settle()
            for t in moves: left[t.giver] += t.cents; left[t.taker] -= t.cents
            self.assertFalse(any(left.values())); self.assertLessEqual(len(moves), 6)


class TicTacToe(unittest.TestCase):
    def test_win_draw_undo(self):
        g = tt.Game()
        for m in [(0, 0), (1, 0), (0, 1), (1, 1), (0, 2)]: g.play(*m)
        self.assertIs(g.winner, tt.Mark.X)
        with self.assertRaises(ValueError): g.play(2, 2)
        g.undo(); self.assertIsNone(g.winner); g.play(2, 2); g.play(1, 2); self.assertIs(g.winner, tt.Mark.O)
        d = tt.Game()
        for m in [(0, 0), (0, 1), (0, 2), (1, 1), (1, 0), (1, 2), (2, 1), (2, 0), (2, 2)]: d.play(*m)
        self.assertTrue(d.over); self.assertIsNone(d.winner)

    def test_same_answer_as_a_full_search(self):
        import random
        dice = random.Random(1)
        for _ in range(300):
            n = dice.choice([3, 4]); g = tt.Game(n); fields = [(r, c) for r in range(n) for c in range(n)]; dice.shuffle(fields)
            for f in fields:
                g.play(*f)
                lines = [[(r, c) for c in range(n)] for r in range(n)] + [[(r, c) for r in range(n)] for c in range(n)] + [[(i, i) for i in range(n)], [(i, n - 1 - i) for i in range(n)]]
                full = any(len({g.cells.get(x) for x in line}) == 1 and g.cells.get(line[0]) for line in lines)
                self.assertEqual(full, g.winner is not None)
                if g.over: break


class FakeBank:
    def __init__(self, cents): self.cents, self.open, self.log = cents, {}, []
    def check_pin(self, card, pin): return pin == "1234"
    def reserve(self, card, cents, key):
        if cents > self.cents: raise cm.Declined("not enough money")
        self.cents -= cents; self.open[key] = cents
    def confirm(self, key): del self.open[key]
    def release(self, key): self.cents += self.open.pop(key)


class Motor:
    def __init__(self, ok=True): self.ok = ok
    def give(self, notes):
        if not self.ok: raise cm.Jammed()


class CashMachine(unittest.TestCase):
    def machine(self, cents=100_000, ok=True):
        m = cm.CashMachine(FakeBank(cents), cm.NoteBox(50, 1, cm.NoteBox(20, 5)), Motor(ok)); m.insert("c"); return m

    def test_withdraw(self):
        m = self.machine(); self.assertTrue(m.enter_pin("1234"))
        self.assertEqual(m.withdraw(60), {20: 3}); self.assertEqual(m.bank.cents, 94_000); self.assertEqual(m.bank.open, {})
        self.assertEqual(m.withdraw(90), {50: 1, 20: 2})
        with self.assertRaises(ValueError): m.withdraw(20)
        with self.assertRaises(ValueError): m.withdraw(0)
        self.assertEqual(m.eject(), "c")

    def test_trouble(self):
        m = self.machine(cents=1000); m.enter_pin("1234")
        with self.assertRaises(cm.Declined): m.withdraw(20)
        m = self.machine(ok=False); m.enter_pin("1234")
        with self.assertRaises(cm.Jammed): m.withdraw(20)
        self.assertEqual((m.bank.cents, m.boxes.next_box.count), (100_000, 5))
        m = self.machine()
        with self.assertRaises(ValueError): m.withdraw(20)
        self.assertEqual([m.enter_pin("0") for _ in range(3)], [False] * 3); self.assertIs(m.step, cm.Step.READY)


class Seats(unittest.TestCase):
    def setUp(self):
        self.clock = Clock(); self.show = st.Show("Film", frozenset({"A1", "A2", "A3"}), self.clock)

    def test_all_or_none(self):
        self.show.hold("Ana", {"A2"})
        with self.assertRaises(st.Taken) as e: self.show.hold("Ben", {"A1", "A2"})
        self.assertEqual(e.exception.seats, ["A2"]); self.assertEqual(self.show.free(), {"A1", "A3"})
        self.clock.t += 480; self.show.hold("Ben", {"A1", "A2"})
        with self.assertRaises(st.Taken): self.show.buy("Ana", {"A2"})
        self.show.buy("Ben", {"A1", "A2"}); self.clock.t += 9999; self.assertEqual(self.show.free(), {"A3"})
        with self.assertRaises(ValueError): self.show.hold("Ana", {"Z9"})

    def test_a_crowd(self):
        won = []
        def want(i):
            try: self.show.hold(str(i), {"A1", "A2"}); won.append(i)
            except st.Taken: pass
        together(50, want); self.assertEqual(len(won), 1)


class Logging(unittest.TestCase):
    def test_levels_and_inheritance(self):
        root, out, errors = lg.Logger(now=lambda: 5.0), [], []
        root.targets = [lg.Lines(out.append), lg.Lines(errors.append, lg.as_json, lg.Level.ERROR)]
        pay = root.child("shop").child("payment"); self.assertIs(pay, root.child("shop").child("payment"))
        pay.info("charged", cents=420); pay.error("refused"); pay.log(lg.Level.DEBUG, "quiet")
        self.assertEqual(out, ["5 INFO    shop.payment: charged cents=420", "5 ERROR   shop.payment: refused"]); self.assertEqual(len(errors), 1); self.assertIn('"level": "ERROR"', errors[0])
        root.child("shop").level = lg.Level.DEBUG; pay.log(lg.Level.DEBUG, "now loud"); self.assertEqual(len(out), 3)

    def test_background(self):
        out = []; target = lg.InBackground(lg.Lines(out.append)); root = lg.Logger(); root.targets = [target]
        together(5, lambda i: [root.info("x") for _ in range(200)]); target.close(); self.assertEqual((len(out), target.dropped), (1000, 0))


class FileSystem(unittest.TestCase):
    def test_everything(self):
        f = fs.FileSystem(); f.make_folders("/home/ana"); f.write("/home/ana/a.txt", "hello"); f.write("/home/b.txt", "é")
        self.assertEqual((f.find("/home").size(), f.find("/home/ana/a.txt").path, f.find("/").path), (7, "/home/ana/a.txt", "/"))
        f.write("/home/ana/a.txt", "hi"); self.assertEqual(f.find("/home/ana/a.txt").content, "hi")
        self.assertEqual([n.path for n in f.search(lambda n: n.name.endswith(".txt"))], ["/home/ana/a.txt", "/home/b.txt"])
        with self.assertRaises(ValueError): f.move("/home", "/home/ana")
        f.make_folders("/old"); f.move("/home/ana", "/old"); self.assertEqual(f.find("/old/ana/a.txt").size(), 2)
        with self.assertRaises(FileNotFoundError): f.find("/home/ana")
        with self.assertRaises(NotADirectoryError): f.find("/home/b.txt/x")
        with self.assertRaises(IsADirectoryError): f.write("/old/ana", "x")
        with self.assertRaises(ValueError): f.write("/", "x")
        f.make_folders("/x/ana")
        with self.assertRaises(FileExistsError): f.move("/x/ana", "/old")
        self.assertEqual(f.find("/x/ana").path, "/x/ana")


class Scheduling(unittest.TestCase):
    def test_order_repeat_cancel(self):
        ran, errors = [], []; s = sc.Scheduler(1, errors.append)
        s.after(0.06, lambda: ran.append("late")); s.after(0.02, lambda: ran.append("early")); s.after(0.03, lambda: 1 / 0)
        gone = s.after(0.04, lambda: ran.append("never")); s.cancel(gone)
        again = s.after(0, lambda: ran.append("tick"), every=0.02); time.sleep(0.15); s.cancel(again); s.stop()
        self.assertEqual([r for r in ran if r != "tick"], ["early", "late"]); self.assertGreaterEqual(ran.count("tick"), 4); self.assertIsInstance(errors[0], ZeroDivisionError)
        with self.assertRaises(RuntimeError): s.after(0, print)


if __name__ == "__main__":
    unittest.main()
