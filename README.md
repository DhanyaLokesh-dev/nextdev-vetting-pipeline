# Nextdev Vetting Pipeline

A complete engineer vetting pipeline that screens candidates through **LinkedIn Analysis**, **Technical Screening**, and **AI Interviews** before matching them to client roles.

## Overview

Nextdev sources engineers globally and vets them through a 3-stage pipeline before they can be matched to projects. This implementation manages the entire screening process via the `VettingPipeline` class.

## Pipeline Flow

```
linkedin → technical → interview → vetted → matched to role
```

## Setup

```bash
npm install
npm test
```

## Features

- ✅ Candidate registration with deduplication (by email)
- ✅ 3-stage vetting progression system
- ✅ Multiple scores per stage (averaged)
- ✅ Weighted composite vetting score calculation
- ✅ Smart role matching (skills, budget, availability)
- ✅ Ranked leaderboards per stage

## API Reference

### `new VettingPipeline(options)`
Creates a new pipeline instance.
- `options.passingScore` — Minimum average score to advance (default: `60`)

### `registerCandidate(candidate)` → `number`
Register an engineer. Returns their numeric ID.
- Deduplicates by email — updates profile if email already exists

### `recordScore(candidateId, stage, score)` → `object`
Record a vetting score for a candidate at a given stage.
- Multiple scores per stage are allowed and averaged

### `advanceStage(candidateId)` → `string`
Advance a candidate to the next stage if they meet the passing threshold.
- Progression: `linkedin` → `technical` → `interview` → `vetted`

### `calculateVettingScore(candidateId)` → `number`
Calculate a weighted composite score across all completed stages.

| Stage | Weight |
|-------|--------|
| linkedin | 0.2 |
| technical | 0.5 |
| interview | 0.3 |

### `matchToRole(candidateId, role)` → `object`
Check if a vetted candidate matches an open role.
- Checks: vetted status, skill coverage (≥70%), budget, availability

### `getLeaderboard(stage)` → `array`
Get ranked candidates for a given stage, sorted by average score descending.

### `commitMatch(candidateId, projectId, hours)`
Records hours committed to a project (reduces availability).

## Scoring Example

```
Alice: linkedin=90, technical=80, interview=70
Score = 90(0.2) + 80(0.5) + 70(0.3) = 18 + 40 + 21 = 79.00
```

## Tech Stack

- **Runtime**: Node.js v18+
- **Testing**: Jest
- **Language**: JavaScript (ES6+)

## Test Results

```
Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
```

## Author

Dhanya Lokesh
