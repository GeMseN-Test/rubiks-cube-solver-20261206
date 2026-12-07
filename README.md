# Rubik's Cube Solver 20261206

[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![entry](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/GeMseN-Test/rubiks-cube-solver-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/GeMseN-Test/rubiks-cube-solver-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/GeMseN-Test/rubiks-cube-solver-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

Bounty: https://make.fun/bounty/rubiks-cube-solver-01-run-20261206

Deep two-phase Rubik's Cube solver in one Node program (`main.ts`, no dependencies).
Kociemba coordinates (twist/flip/slice, corner/UD-edge/slice permutations) with BFS
pruning tables, searched over 12 views of each cube (mirror x 3 axis rotations x
forward/inverse), beating the current best solution one move at a time under a
deterministic node budget, with a per-cube wall-clock guard.

Reads `/input/<id>/cube.txt`, writes `/output/<id>/solution.txt`.
