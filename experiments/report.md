# HeatShift | Classroom allocation experiment

**Finding.** A spare room made it easier to reduce total modeled exposure. Prioritizing the worst class sometimes redistributed exposure toward other classes. All inputs are synthetic. The unit of analysis is a schedule under a specific room configuration.

## What changed?

For 30 seeded days at one fictional school, we compared the original schedule with two optimized schedules. We repeated each day with the library unavailable. The same six classes, enrollment, teaching periods, room readings and restrictions were used across methods within a case. Each fully scheduled class contributes six hours. The [protocol](protocol.md) defines the generator and comparisons.

For each session, hours × positive degrees above 26 °C gives degree-hours (°C·h). The worst class has the largest sum. Multiplying each class sum by enrollment and adding gives student-degree-hours. This reference is an arithmetic choice.

| First method relative to second | Total lower / equal / higher | Worst lower / equal / higher | Median paired drop in total | Median paired drop in worst |
|---|---:|---:|---:|---:|
| Efficiency vs original | 35 / 25 / 0 | 26 / 34 / 0 | 3.89 | 0 |
| Equity vs original | 32 / 25 / 3 | 38 / 22 / 0 | 1.125 | 5 |
| Equity vs efficiency | 0 / 35 / 25 | 28 / 32 / 0 | 0 | 0 |

Equity improved the worst class in 28 of 60 cases compared with efficiency. Three improvements preserved the total. The other 25 increased it by up to 140.2 student-degree-hours. Across all cases the median paired improvement was zero because 32 cases tied. Minimizing the maximum does not ensure that every class improves.

**Example, day 00 with library.** Efficiency gave class 7B 26.6 °C·h and class 7A 16.4. Equity gave 7B 19.2 and 7A 22.4. Class 8A became the worst at 22.7. The maximum fell 3.9 °C·h while the total rose from 2,849.8 to 2,857.8 student-degree-hours.

## Room availability and ties

With the library open, efficiency lowered the total on 25 of 30 days, with a median drop of 413.6 student-degree-hours. During an outage it lowered the total on 10 days with a median drop of zero. An outage still allows swaps between groups of different sizes. Equity beat the original worst-class value on 25 open days and 13 outage days. All three increases in equity's total versus the original occurred during outages.

Uniform temperatures gave no improvement in any of the ten configurations. Some differences in the ten near-equal configurations are only hundredths of a degree-hour. Counting wins alone obscures their size.

## Distribution across 60 configurations

Each entry is the median [minimum, maximum]. Differences between column medians need not equal median paired changes.

| Method | Student-°C·h | Worst °C·h | Weighted mean °C·h | Moves | Runtime ms |
|---|---:|---:|---:|---:|---:|
| Original | 2933.3 [1716, 3471.3] | 33.95 [12, 39.8] | 19.84 [11.97, 21.75] | 0 [0, 0] | 0.11 [0.096, 0.183] |
| Efficiency | 2472.9 [1716, 3428.9] | 25.7 [11.99, 39.8] | 16.26 [11.96, 21.47] | 2 [0, 6] | 26.26 [5, 3850.52] |
| Equity | 2500.9 [1716, 3512.3] | 21.75 [11.99, 38.9] | 16.54 [11.96, 21.95] | 2 [0, 6] | 41.29 [6.53, 439.40] |

## Sensitivity of worst-class ranking

We recalculated all three fixed schedules under each assumption. Odd and even positions refer to one-based room order in the fixture. The warmer subset gains 0.5 °C and the other loses 0.5 °C. Only the two offset tests and nominal readings share the 26 °C reference. The maximum across those three is stored per schedule as max_worst_at_26c.

| Setting | Equity lower | Tie | Efficiency lower |
|---|---:|---:|---:|
| Nominal | 28 | 32 | 0 |
| Reference 25 °C | 28 | 32 | 0 |
| Reference 27 °C | 28 | 32 | 0 |
| Odd rooms warmer | 25 | 34 | 1 |
| Even rooms warmer | 21 | 37 | 2 |

The two reference changes preserved the aggregate counts. Spatial offsets reversed the ranking in some cases, with the equity schedule up to 2.4 °C·h worse. The offsets are stress tests without calibrated probabilities. The solver optimized only nominal inputs.

## Checks and reproducibility

All 60 originals were valid and all 120 optimizations proved optimal. The independent evaluator verified all 180 assignments with zero capacity, overlap or other restriction violations. No timeouts or exclusions occurred. Four additional controls were kept separate. Closure returned BLOCKED_POLICY, a missing reading returned MISSING_DATA, and a capacity violation invalidated the fixed original and made both solves INFEASIBLE. The zero case returned zero exposure and moves. Percent reductions are undefined there.

Python 3.12.9, OR-Tools 9.15.6755, one worker, solver seed 0, ten seconds per optimization. Runtime covers the evaluator or full optimizer call, excluding subsequent sensitivity analysis and disk writes. Two executions agreed across the 192 method records on all shared non-timing fields. Timing varies by machine. See [reproduction instructions](../README.md), [inputs](../frontend/results/inputs.json), [rows](../frontend/results/benchmark.csv) and [summary](../frontend/results/summary.json).

## Limits and sources

The 30 pairs share a building and schedule. No population inference follows from these counts. The model omits travel logistics, humidity, air movement, radiant heat and individual physiology. The exposure comparison cannot establish health outcomes or authorize operations. No pilot or educator review was conducted. Any field evaluation needs school approval, qualified oversight, verified policy inputs and permission to use anonymized existing observations.

UNICEF documented heatwaves among climate events interrupting education worldwide. [Learning interrupted, January 2025](https://www.unicef.org/reports/learning-interrupted-global-snapshot-2024). Bidassey-Manilal and colleagues examined measured classroom temperatures alongside reported symptoms in eight schools. [IJERPH 13(6), 566, June 2016, CC BY 4.0](https://www.mdpi.com/1660-4601/13/6/566). These references provide context only. No external measurements, weather archives or figures were used.
