import { useCallback, useEffect, useState } from 'react';
import type {
  ErrorResponse,
  InitResponse,
  SubmitResponse,
} from '../../shared/api';
import { createPuzzle, scorePath } from '../../shared/game';
import type { Point, ScoreResult, SignalPuzzle } from '../../shared/game';

type GardenState = {
  loading: boolean;
  username: string;
  puzzle: SignalPuzzle;
  leaderboard: InitResponse['leaderboard'];
  playerCount: number;
  streak: number;
  personalBest: ScoreResult | undefined;
  submitted: SubmitResponse | undefined;
};

const today = new Date().toISOString().slice(0, 10);
const demoPuzzle = createPuzzle(today);

const initialState: GardenState = {
  loading: true,
  username: 'gardener',
  puzzle: demoPuzzle,
  leaderboard: [],
  playerCount: 0,
  streak: 0,
  personalBest: undefined,
  submitted: undefined,
};

export function useSignalGarden() {
  const [state, setState] = useState<GardenState>(initialState);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      try {
        const response = await fetch('/api/init');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = (await response.json()) as InitResponse;
        if (!cancelled) {
          setState({
            loading: false,
            username: data.username,
            puzzle: data.puzzle,
            leaderboard: data.leaderboard,
            playerCount: data.playerCount,
            streak: data.streak,
            personalBest: data.personalBest,
            submitted: undefined,
          });
        }
      } catch (cause) {
        console.warn('Signal Garden is running in local demo mode', cause);
        if (!cancelled) {
          setState((current) => ({
            ...current,
            loading: false,
            username: 'kylosonic',
          }));
        }
      }
    };
    void initialize();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = useCallback(
    async (path: Point[]) => {
      setError(null);
      try {
        const response = await fetch('/api/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dayKey: state.puzzle.dayKey, path }),
        });
        const data = (await response.json()) as SubmitResponse | ErrorResponse;
        if ('status' in data || !response.ok) {
          throw new Error('message' in data ? data.message : `HTTP ${response.status}`);
        }
        setState((current) => ({
          ...current,
          submitted: data,
          personalBest: data.result,
          streak: data.streak,
        }));
      } catch (cause) {
        if (
          typeof window !== 'undefined' &&
          window.location.hostname === 'localhost'
        ) {
          const localResult = scorePath(state.puzzle, path);
          const localResponse: SubmitResponse = {
            type: 'submitted',
            result: localResult,
            rank: 7,
            playerCount: 128,
            personalBest: localResult.score,
            streak: state.streak + 1,
          };
          setState((current) => ({
            ...current,
            submitted: localResponse,
            personalBest: localResult,
            streak: localResponse.streak,
          }));
          return;
        }
        setError(
          cause instanceof Error
            ? cause.message
            : 'The route could not be planted.'
        );
      }
    },
    [state.puzzle, state.streak]
  );

  return {
    ...state,
    error,
    submit,
    clearError: () => setError(null),
  } as const;
}
