# Latency against input length, run of 20 December 2026

The desk's second daily measurement: does a decision call get slower as the input gets longer?
Decision arm only, the same 150 items, one typed yes/no question, measured from this machine.

| Quartile | Median characters | Median input tokens | Median latency | p95 latency |
| --- | --- | --- | --- | --- |
| 1 (shortest) | 39 | 78 | 114 ms | 160 ms |
| 2 | 76 | 91 | 122 ms | 180 ms |
| 3 | 138 | 117 | 116 ms | 151 ms |
| 4 (longest) | 156 | 136 | 119 ms | 189 ms |
| all 150 | 125 | 111 | 118 ms | 162 ms |

The finding: latency is flat. Input length rises from 78 to 136 tokens across the
quartiles and the median latency moves from 114 ms to 119 ms, which is inside the run-to-run noise of a
single machine. At these lengths the token count is not what a caller waits for.

What that means in practice: a decision call on a short message and on a paragraph cost the same
wall-clock time, so trimming a prompt to save latency is not worth the trouble at this size. It
may matter at the context-window edge, which is a different measurement.

The raw rows are in `results-latency-2026-12-20.json`, one per item, with the character count,
the token count and the latency measured here.
