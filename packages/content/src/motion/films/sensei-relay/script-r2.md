# Sensei Relay · voiceover script r2 (DRAFT — rebuild after sign-off)

**Status:** spec only. `film-r2.json` is the copy of record for the rebuild; on sign-off, regenerate takes, run `fit.py`, promote over `film.json` + this file + motion scenes + `films.spec.ts` expectations, and re-render both masters.
**Why r2:** the shipped film explains the old concept (one controller assistant hands tasks to contributor assistants). The product is now: devices register as workers/controller, issues triage into groups, a goal becomes a planned relay, agents self-select from one queue, review each other across families, hand off on limits, ask from anywhere, merge behind a final check. Scenes 1–2 (problem setup) carry over; 3–8 are new.

| # | Scene | Est. | Words | Covers |
|---|---|---|---|---|
| 1 | In silos | 0:00.0–0:07.7 | 15 | problem: isolated assistants |
| 2 | You relay | 0:07.7–0:18.0 | 17 | problem: manual copy-paste-review |
| 3 | Register your machines | 0:18.0–0:26.2 | 16 | 01: devices enrol as workers/controller |
| 4 | Triage to backlog | 0:26.2–0:34.4 | 16 | 02–03: issues in, groups, ordered backlog |
| 5 | Plan and approve | 0:34.4–0:43.0 | 17 | 05+04: Task 0, peer review, your approval |
| 6 | One shared queue | 0:43.0–0:50.4 | 14 | 06: self-select claims, reports, reviews first |
| 7 | Cover and decide | 0:50.4–1:00.2 | 20 | 07–09: cross-review, failover handoff, iPhone decisions |
| 8 | Final check | 1:00.2–1:09.6 | 19 | 04.5+07: relay branch, your verification, merge to base |

Total ≈ 70 s, ≈134 words.

## The takes

**take-01 · In silos** (kept)
There's an assistant for everything now. But each one works alone, in its own silo.

**take-02 · You relay** (kept)
So you become the relay: copying tasks between chats, passing messages along, and reviewing every result yourself.

**take-03 · Register your machines** (new)
Sensei Relay signs in your machines. Your Macs register as workers, your iPhone as the controller.

> TTS spelling: Sen-say Relay signs in your machines. Your Macs register as workers, your iPhone as the controller.

*Motion brief: account node center; two Mac nodes and one phone node join it with health rings; tags read worker / worker / controller. Replaces the old crown-the-controller beat — nobody is crowned; machines enrol.*

**take-04 · Triage to backlog** (new)
Issues stream in from GitHub and Jira. Relay groups what's related and lines it up by priority.

*Motion brief: issue chips fall into a triage tray, cluster into two labeled groups, then stack into one ordered backlog column.*

**take-05 · Plan and approve** (new)
You set the goal. One agent plans, another family reviews the plan, and you approve it.

*Motion brief: goal card → planner node drafts a task graph → a different-family node stamps it → a person checkmark lands on it.*

**take-06 · One shared queue** (new)
Then every agent pulls from one shared queue, reports back, and reviews come first.

*Motion brief: the queue column from take-04; agent nodes pull task chips off the top in claim order while a review chip jumps the line; done chips stack right.*

**take-07 · Cover and decide** (new)
When an agent runs out, another picks up where it left off. When one needs you, your iPhone tells you.

*Motion brief: a node dims at its limit; its task chip slides along a wire to a fresh node and resumes mid-step; a question chip rises to the phone node, which lights up. No hardware detail — abstract nodes per current film language.*

**take-08 · Final check** (new)
Results merge to a relay branch. You verify once, and it lands on base. Many assistants, one goal, delivered.

> TTS spelling: Results merge to a relay branch. You verify once, and it lands on base. Many assistants, one goal, delivered.

*Motion brief: done chips gather onto a relay branch line; gates tick green one by one; the person checkmark lands; the branch folds into the base line; end card.*

## Dropped from r1

- Controller/contributors vocabulary (register, dispatch scenes) — the product has lanes/agents claiming from a queue, a Task-0 planner, and review isolation; no standing controller.
- Metrics gate deciding "when the goal is met" (review scene) — replaced by the person's final check (features 04.5, P5).
- "Hand over control" close (handover scene) — replaced by failover handoff + final check.

## Rebuild checklist (after sign-off)

```sh
films/.venv/bin/python films/tools/gen_takes.py sensei-relay          # takes 01-08
python3 films/tools/fit.py sensei-relay --check
python3 films/tools/fit.py sensei-relay                               # timing.json, sync film.json from film-r2.json
# implement motion scenes register/triage/plan/queue/cover/merge in packages/content/src/motion/films/sensei-relay/
# update packages/content/src/motion/films.spec.ts (length, scene ids, take urls)
python3 films/tools/render.py sensei-relay --o both
python3 films/tools/build.py sensei-relay --master sensei-relay-16x9.mp4
# regenerate this file as script.md from film.json; delete film-r2.json + this draft note
```
