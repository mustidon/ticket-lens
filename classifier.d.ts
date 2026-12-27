export function predict(text: string): {
  model?: string;
  team: string | null;
  reason: string;
  ranking: {
    team: string;
    example: string;
    score: number;
    matches: string[];
  }[];
};
