"use server";

import {
  getAvailableQuestionCount,
  getCareerPlayerCount,
  getCareerEligibility,
} from "@/lib/data/database";
import { dateKeyUTC, getDailyChallengeForDate } from "@/lib/data/daily-challenge";
import type { DifficultyTier, Question } from "@/types/game";

export async function checkAvailableCount(
  tiers: DifficultyTier[],
  eras: string[],
  rookiesOnly?: boolean,
) {
  if (tiers.length === 0 || eras.length === 0) return 0;
  return await getAvailableQuestionCount(tiers, eras, rookiesOnly);
}

export async function checkCareerPlayerCount(
  minSeasons: number,
  eras: string[],
  difficultyTiers?: DifficultyTier[],
) {
  if (eras.length === 0) return 0;
  return await getCareerPlayerCount({ minSeasons, eras, difficultyTiers });
}

/** Returns today's date as a UTC string, e.g. "2026-04-06". Used as the localStorage and DB key. */
export async function getTodayDateString(): Promise<string> {
  return new Date().toISOString().slice(0, 10);
}

/** Returns the same question for every user on the same UTC day. No repeats for 16+ years. */
export async function getDailyChallenge(): Promise<Question | null> {
  return getDailyChallengeForDate(dateKeyUTC(new Date()));
}

/** One snapshot per setup visit; settings filter this locally without network latency. */
export async function loadCareerPool() {
  return getCareerEligibility();
}
