export interface ExtractedAnalystProfile {
  name: string;
  firm: string | null;
  tacticalProfile: {
    primaryFocus: string;
    impliedThesis: string;
    positioningBias: string;
    industryDepth: string;
  };
  behavioralProfile: {
    interactionStyle: string;
    egoLevel: string;
    cognitiveBias: string;
  };
  strategicRecommendation: {
    howToHandle: string;
    riskLevel: string;
  };
  evidence: {
    quote: string;
    reasoning: string;
  };
  suggestedTraits: {
    aggressiveness: number;
    skepticism: number;
    follow_up_persistence: number;
    focus_areas: string[];
    style: string;
  };
  sampleQuestions?: string[];
}
