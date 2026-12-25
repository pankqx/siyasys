# The SIYASYS projects

Four small systems in Python. Build them, break them, and repair them. The guide to each one is on the website under [Projects](https://siyasys.vercel.app/projects/), and its text is in `src/content/projects`.

| Folder | What it is | Attacks |
|---|---|---|
| [`url_shortener`](https://siyasys.vercel.app/projects/url-shortener/) | Short links with click counts | `hot-link`, `slow-cache`, `crash` |
| [`chat`](https://siyasys.vercel.app/projects/chat/) | Chat over several servers | `two-servers`, `crash`, `slow-phone` |
| [`news_feed`](https://siyasys.vercel.app/projects/news-feed/) | A home feed with stars | `star`, `read`, `scroll`, `crash` |
| [`ticket_booking`](https://siyasys.vercel.app/projects/ticket-booking/) | Seats, payments, a waiting room | `race`, `pairs`, `bank`, `rush` |

```bash
docker compose up -d
cd python
python -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate
pip install -r requirements.txt

python prepare.py chat          # empty the tables of one project
python -m chat.break_it         # run all its attacks
python -m chat.break_it crash   # or just one
```

Each attack compares a careless version with a careful one. It fails with an error if the careful one breaks its promise, so the attacks are also the tests.

`prepare.py` and the attacks empty this project's tables and its Redis. They use ports 5433 and 6380, so they do not meet databases that you already run. To use others, set `DATABASE_URL` and `REDIS_URL`.

## Changing the code

The website cuts its examples out of these files, between `#region name` and `#endregion`. If you rename a region, the website's build tells you which page needs it.

The tables of results on the website come from `results/`. To measure again, set `SAVE=1` for an attack.
