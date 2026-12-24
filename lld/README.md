# Low-level design

The code behind the part [Low-level design](https://siyasys.vercel.app/course/#low-level-design) of the course. Plain Python 3.10 or newer, no packages.

```bash
cd lld
python -m unittest test_lld
```

| File | What it contains |
|---|---|
| `basics.py` | Small examples: encapsulation, composition, patterns, threads |
| `parking_lot.py` | Spots, tickets, exchangeable prices |
| `elevator.py` | Lifts, and two rules for choosing one |
| `vending_machine.py` | A state machine, and change from a limited box |
| `cash_machine.py` | Note boxes in a chain, and reserve, give out, confirm |
| `split_bills.py` | Splitting to the last cent, and few transfers |
| `seats.py` | Cinema seats: all of them or none, with holds that expire |
| `tic_tac_toe.py` | A win recognised in one step, and undo |
| `logger.py` | Levels, targets, formats, and a writer in the background |
| `file_system.py` | Folders in folders |
| `scheduler.py` | Tasks later, or again and again |

The website cuts its code out of these files, between `#region name` and `#endregion`.
