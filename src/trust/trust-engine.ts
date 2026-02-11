/**
 * ClawForge Trust Engine
 * Calculates trust score and makes allow/block decisions
 */

import type {
  TrustScore,
  TrustTarget,
  TrustDecision,
  TrustConfig,
  TrustLevel,
  TrustFactors,
} from '../core/types.js';

// ─── Trust Source Interface ──────────────────────────────────────

export interface TrustSource {
  name: string;
  weight: number;
  fetch(target: TrustTarget): Promise<Partial<TrustFactors>>;
}

// ─── Trust Engine ────────────────────────────────────────────────

export class TrustEngine {
  private sources: TrustSource[] = [];
  private cache: Map<string, TrustScore> = new Map();
  private blocklist: Set<string> = new Set();

  /**
   * Registers a data source for trust scoring
   */
  registerSource(source: TrustSource): void {
    this.sources.push(source);
  }

  /**
   * Calculates trust score for skill/MCP server/dependency
   */
  async score(target: TrustTarget): Promise<TrustScore> {
    const cacheKey = `${target.type}:${target.id}:${target.version ?? 'latest'}`;

    // Check cache
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expires_at > new Date()) {
      return cached;
    }

    // Check blocklist
    if (this.blocklist.has(target.id)) {
      return this.createBlockedScore(target, 'Manually blocked');
    }

    // Collect factors from all sources
    const factorResults = await Promise.allSettled(
      this.sources.map(source => source.fetch(target))
    );

    const factors: TrustFactors = {
      source_verification: 0,
      code_analysis: 0,
      community_reputation: 0,
      dependency_audit: 0,
      update_recency: 0,
    };

    // Aggregate factors with weights
    for (let i = 0; i < factorResults.length; i++) {
      const result = factorResults[i];
      if (result.status === 'fulfilled' && result.value) {
        const partial = result.value;
        for (const [key, value] of Object.entries(partial)) {
          if (key in factors && typeof value === 'number') {
            (factors as Record<string, number>)[key] = Math.max(
              (factors as Record<string, number>)[key],
              value
            );
          }
        }
      }
    }

    // Calculate weighted overall score
    const weights = {
      source_verification: 0.30,
      code_analysis: 0.25,
      community_reputation: 0.20,
      dependency_audit: 0.15,
      update_recency: 0.10,
    };

    const overall = Object.entries(weights).reduce((sum, [key, weight]) => {
      return sum + (factors[key as keyof TrustFactors] * weight);
    }, 0);

    const score: TrustScore = {
      overall: Math.round(overall * 100) / 100,
      factors,
      level: this.scoreToLevel(overall),
      reasons: this.generateReasons(factors),
      cached_at: new Date(),
      expires_at: new Date(Date.now() + 3600_000), // 1 hour cache
    };

    this.cache.set(cacheKey, score);
    return score;
  }

  /**
   * Checks if action is allowed according to trust policy
   */
  evaluate(trustScore: TrustScore, policy: TrustConfig): TrustDecision {
    if (trustScore.overall < policy.min_score) {
      return {
        allowed: false,
        score: trustScore,
        reason: `Trust score ${trustScore.overall} below minimum ${policy.min_score}`,
        required_sandbox_level: 3,
      };
    }

    // Determine sandbox level based on score
    let requiredSandboxLevel: number = 0;
    if (trustScore.overall < 0.5) {
      requiredSandboxLevel = 3; // Strict
    } else if (trustScore.overall < 0.7) {
      requiredSandboxLevel = 2; // Standard
    } else if (trustScore.overall < 0.9) {
      requiredSandboxLevel = 1; // Basic
    }

    return {
      allowed: true,
      score: trustScore,
      reason: `Trust score ${trustScore.overall} meets minimum ${policy.min_score}`,
      required_sandbox_level: policy.sandbox ? requiredSandboxLevel : 0,
    };
  }

  /**
   * Adds skill/server to blocklist
   */
  block(id: string, reason: string): void {
    this.blocklist.add(id);
    // TODO: Persist to config/DB
    console.log(`Blocked: ${id} (${reason})`);
  }

  /**
   * Removes from blocklist
   */
  unblock(id: string): void {
    this.blocklist.delete(id);
  }

  // ─── Private helpers ─────────────────────────────────────────

  private scoreToLevel(score: number): TrustLevel {
    if (score >= 0.9) return 'verified';
    if (score >= 0.7) return 'trusted';
    if (score >= 0.5) return 'moderate';
    if (score >= 0.3) return 'risky';
    return 'blocked';
  }

  private generateReasons(factors: TrustFactors): string[] {
    const reasons: string[] = [];

    if (factors.source_verification < 0.3) {
      reasons.push('Source not verified or unknown author');
    }
    if (factors.code_analysis < 0.5) {
      reasons.push('Code analysis found potential issues');
    }
    if (factors.community_reputation < 0.3) {
      reasons.push('Low community reputation');
    }
    if (factors.dependency_audit < 0.5) {
      reasons.push('Dependencies have known vulnerabilities');
    }
    if (factors.update_recency < 0.3) {
      reasons.push('Not recently updated');
    }

    return reasons;
  }

  private createBlockedScore(target: TrustTarget, reason: string): TrustScore {
    return {
      overall: 0,
      factors: {
        source_verification: 0,
        code_analysis: 0,
        community_reputation: 0,
        dependency_audit: 0,
        update_recency: 0,
      },
      level: 'blocked',
      reasons: [reason],
      cached_at: new Date(),
      expires_at: new Date(Date.now() + 86400_000), // 24h
    };
  }
}
