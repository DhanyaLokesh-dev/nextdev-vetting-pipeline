class VettingPipeline {
  constructor(options = {}) {
    this.passingScore = options.passingScore ?? 60;
    this.candidates = [];
    this.scores = {};
    this.commitments = {};
    this.nextId = 0;
  }

  // ─── Register ────────────────────────────────────────────────────────────

  registerCandidate(candidate) {
    const { email, name, skills, rate, maxHours } = candidate;

    // Deduplication — update existing candidate by email
    const existing = this.candidates.find(c => c.email === email);
    if (existing) {
      existing.name     = name;
      existing.skills   = skills;
      existing.rate     = rate;
      existing.maxHours = maxHours;
      return existing.id;
    }

    const id = this.nextId++;
    this.candidates.push({ id, email, name, skills, rate, maxHours, stage: 'linkedin' });
    this.scores[id]      = {};
    this.commitments[id] = 0;
    return id;
  }

  // ─── Internal helpers ────────────────────────────────────────────────────

  _getCandidate(candidateId) {
    const c = this.candidates.find(c => c.id === candidateId);
    if (!c) throw new Error(`Candidate ${candidateId} not found`);
    return c;
  }

  _stageScores(candidateId, stage) {
    return (this.scores[candidateId][stage] || []);
  }

  _average(arr) {
    if (!arr.length) return null;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  // ─── Record Score ────────────────────────────────────────────────────────

  recordScore(candidateId, stage, score) {
    this._getCandidate(candidateId); // throws if not found

    const validStages = ['linkedin', 'technical', 'interview'];
    if (!validStages.includes(stage)) {
      throw new Error(`Invalid stage: ${stage}`);
    }
    if (typeof score !== 'number' || score < 0 || score > 100) {
      throw new Error(`Invalid score: ${score}. Must be a number between 0 and 100`);
    }

    if (!this.scores[candidateId][stage]) {
      this.scores[candidateId][stage] = [];
    }
    this.scores[candidateId][stage].push(score);

    return { candidateId, stage, score, recorded: true };
  }

  // ─── Advance Stage ───────────────────────────────────────────────────────

  advanceStage(candidateId) {
    const candidate = this._getCandidate(candidateId);
    const currentStage = candidate.stage;

    if (currentStage === 'vetted') {
      throw new Error(`Candidate ${candidateId} is already fully vetted`);
    }

    const stageScores = this._stageScores(candidateId, currentStage);
    if (!stageScores.length) {
      throw new Error(`No scores recorded for stage: ${currentStage}`);
    }

    const avg = this._average(stageScores);
    if (avg < this.passingScore) {
      throw new Error(
        `Average score ${avg.toFixed(2)} is below passing threshold ${this.passingScore}`
      );
    }

    const progression = {
      linkedin:  'technical',
      technical: 'interview',
      interview: 'vetted',
    };

    candidate.stage = progression[currentStage];
    return candidate.stage;
  }

  // ─── Calculate Vetting Score ─────────────────────────────────────────────

  calculateVettingScore(candidateId) {
    this._getCandidate(candidateId);

    const weights = { linkedin: 0.2, technical: 0.5, interview: 0.3 };
    const stages  = ['linkedin', 'technical', 'interview'];

    // Gather averages for stages that have scores
    const averages = {};
    for (const stage of stages) {
      const arr = this._stageScores(candidateId, stage);
      if (arr.length) {
        averages[stage] = this._average(arr);
      }
    }

    if (!Object.keys(averages).length) return 0;

    // Redistribute weights proportionally among stages with scores
    const totalWeight = Object.keys(averages).reduce((sum, s) => sum + weights[s], 0);

    let composite = 0;
    for (const [stage, avg] of Object.entries(averages)) {
      const effectiveWeight = weights[stage] / totalWeight;
      composite += avg * effectiveWeight;
    }

    return Math.round(composite * 100) / 100;
  }

  // ─── Match To Role ───────────────────────────────────────────────────────

  matchToRole(candidateId, role) {
    const candidate = this._getCandidate(candidateId);
    const { requiredSkills, budget, hoursNeeded } = role;

    // 1. Vetted check
    const isVetted = candidate.stage === 'vetted';

    // 2. Skill coverage — at least 70%
    const candidateSkillsLower = candidate.skills.map(s => s.toLowerCase());
    const matched = requiredSkills.filter(
      s => candidateSkillsLower.includes(s.toLowerCase())
    );
    const skillCoverage = requiredSkills.length > 0
      ? matched.length / requiredSkills.length
      : 1;
    const skillsMatch = skillCoverage >= 0.7;

    // 3. Budget check
    const budgetMatch = candidate.rate === 'negotiable' || candidate.rate <= budget;

    // 4. Availability check
    const committedHours  = this.commitments[candidateId] || 0;
    const availableHours  = candidate.maxHours - committedHours;
    const availabilityMatch = availableHours >= hoursNeeded;

    const score   = this.calculateVettingScore(candidateId);
    const matched_ = isVetted && skillsMatch && budgetMatch && availabilityMatch;

    return {
      matched: matched_,
      score,
      details: {
        vetted:       isVetted,
        skillsMatch,
        skillCoverage: Math.round(skillCoverage * 100) / 100,
        budgetMatch,
        availabilityMatch,
        availableHours,
      },
    };
  }

  // ─── Leaderboard ─────────────────────────────────────────────────────────

  getLeaderboard(stage) {
    const results = [];

    for (const candidate of this.candidates) {
      const arr = this._stageScores(candidate.id, stage);
      if (!arr.length) continue;

      const avg = this._average(arr);
      if (avg < this.passingScore) continue;

      results.push({ id: candidate.id, name: candidate.name, score: avg });
    }

    return results.sort((a, b) => b.score - a.score);
  }

  // ─── Commit Match (provided — do not modify) ─────────────────────────────

  commitMatch(candidateId, projectId, hours) {
    this._getCandidate(candidateId);
    this.commitments[candidateId] = (this.commitments[candidateId] || 0) + hours;
    return { candidateId, projectId, hours, committed: true };
  }
}

module.exports = VettingPipeline;