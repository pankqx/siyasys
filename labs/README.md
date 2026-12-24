# Labs

Seven small programs, one for each level of the [path to mastery](https://siyasys.vercel.app/path/). Each builds one important machine from nothing, with plain Python 3.10 or newer and no packages.

```bash
python 1_server.py
```

| Lab | What you build |
|---|---|
| `1_server.py` | A web server from a socket |
| `2_cache.py` | An LRU cache that survives a crowd |
| `3_store.py` | A database that survives a crash |
| `4_delivery.py` | Money over a network that loses messages |
| `5_release.py` | A release that stops itself |
| `6_cluster.py` | A key-value store on five machines |
| `7_simulate.py` | Questions answered by simulation |

`results/` holds what each program printed. The website shows both the code and these results, so run a program again and save its output if you change it:

```bash
python 3_store.py > results/3_store.txt
```
