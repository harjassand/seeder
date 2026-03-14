export type SeedPayload = {
  raw: string;
  grade: string;
  subject: string;
  topic: string;
  language: string;
  context: string;
  mode: string;
};

export type SeedGuidance = {
  source_title: string;
  focus_heading: string;
  focus_summary: string;
  learning_goals: string[];
  reference_points: string[];
  source_excerpt: string;
};

export type VocabularyItem = {
  word: string;
  definition: string;
};

export type LessonSection = {
  title: string;
  body: string;
};

export type WorkedExample = {
  title: string;
  walkthrough: string;
  check_question: string;
  answer: string;
};

export type GuidedPracticeItem = {
  id: string;
  prompt: string;
  hint: string;
  expected_answer: string;
};

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
};

export type Lesson = {
  schema_version: "1.0";
  lesson_id: string;
  seed: SeedPayload;
  metadata: {
    generated_at: string;
    runtime: "ollama";
    model: string;
    language: string;
    subject: string;
    topic: string;
    estimated_minutes: number;
  };
  lesson_title: string;
  hook: string;
  explanation: string;
  lesson_sections?: LessonSection[];
  key_takeaways?: string[];
  worked_examples?: WorkedExample[];
  guided_practice?: GuidedPracticeItem[];
  source_guidance?: SeedGuidance;
  vocabulary: VocabularyItem[];
  examples: string[];
  quiz: QuizQuestion[];
  retry_explanation: string;
};

export type LessonGenerationInput = {
  seed: SeedPayload;
  guidance?: SeedGuidance | null;
};

export type RetryRequest = {
  lessonId: string;
  questionId: string;
  selectedAnswer: string;
};

export type RetryResponse = {
  lessonId: string;
  retry_explanation: string;
  coaching_tip: string;
};

export type RetryDraft = Omit<RetryResponse, "lessonId">;

export type ValidationIssue = {
  path: string;
  message: string;
};

export type JsonRecord = Record<string, unknown>;

export type LessonEngineConfig = {
  ollamaBaseUrl: string;
  model: string;
  temperature: number;
  lessonMaxTokens: number;
  retryMaxTokens: number;
  requestTimeoutMs: number;
  fallbackLessonPath: string;
  fallbackModelLabel: string;
  enableFallback: boolean;
  fetchImpl: typeof fetch;
};

export type PublicLessonEngineConfig = Omit<LessonEngineConfig, "fetchImpl">;

export type LessonEngine = {
  config: Readonly<PublicLessonEngineConfig>;
  generateLesson(input: LessonGenerationInput | SeedPayload): Promise<Lesson>;
  generateRetryExplanation(input: RetryRequest, lesson: Lesson): Promise<RetryResponse>;
};
