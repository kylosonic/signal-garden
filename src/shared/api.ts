import type { Point, ScoreResult, SignalPuzzle } from './game';

export type LeaderboardEntry = {
  rank: number;
  username: string;
  score: number;
  isCurrentUser: boolean;
};

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  puzzle: SignalPuzzle;
  personalBest?: ScoreResult;
  leaderboard: LeaderboardEntry[];
  playerCount: number;
  streak: number;
};

export type SubmitRequest = {
  dayKey: string;
  path: Point[];
};

export type SubmitResponse = {
  type: 'submitted';
  result: ScoreResult;
  rank: number;
  playerCount: number;
  personalBest: number;
  streak: number;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
