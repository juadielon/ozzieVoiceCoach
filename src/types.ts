export interface WordEvaluation {
  word: string;
  isCorrect: boolean;
  phoneticFeedback?: string;
  severity: 'good' | 'average' | 'poor';
}

export interface PracticeResult {
  id: string;
  timestamp: number;
  referenceText: string;
  spokenText: string;
  accuracyScore: number;
  words: WordEvaluation[];
  generalFeedback: string;
}

export interface CoachVoice {
  id: string;
  name: string;
  gender: string;
  voice: string;
  description: string;
  image: string;
}

export interface SuggestedPhrase {
  text: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  category: string;
}