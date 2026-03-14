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

export type LessonVocabularyItem = {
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

export type LessonQuizItem = {
  id: string;
  question: string;
  options: [string, string, string, string];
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
  lesson_sections?: [LessonSection, LessonSection, LessonSection];
  key_takeaways?: [string, string, string];
  worked_examples?: [WorkedExample, WorkedExample];
  guided_practice?: [
    GuidedPracticeItem,
    GuidedPracticeItem,
    GuidedPracticeItem,
  ];
  source_guidance?: SeedGuidance;
  vocabulary: [
    LessonVocabularyItem,
    LessonVocabularyItem,
    LessonVocabularyItem,
  ];
  examples: [string, string, string];
  quiz: [
    LessonQuizItem,
    LessonQuizItem,
    LessonQuizItem,
    LessonQuizItem,
    LessonQuizItem,
  ];
  retry_explanation: string;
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
