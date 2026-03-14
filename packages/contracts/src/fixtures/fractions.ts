import type {
  Lesson,
  RetryRequest,
  RetryResponse,
  SeedPayload,
} from "../types.js";

export const canonicalSeedString =
  "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual";

export const fractionsSeedPayload: SeedPayload = {
  raw: canonicalSeedString,
  grade: "5",
  subject: "math",
  topic: "fractions",
  language: "English",
  context: "Pizza",
  mode: "visual",
};

export const fractionsLessonFixture: Lesson = {
  schema_version: "1.0",
  lesson_id: "lesson_g5_fractions_pizza",
  seed: fractionsSeedPayload,
  metadata: {
    generated_at: "2026-03-14T00:00:00.000Z",
    runtime: "ollama",
    model: "llama3.2:3b-instruct-q4_K_M",
    language: "English",
    subject: "math",
    topic: "fractions",
    estimated_minutes: 12,
  },
  lesson_title: "Fractions With Pizza Slices",
  hook: "If a pizza is shared fairly, fractions tell us how many slices each person gets.",
  explanation:
    "A fraction shows equal parts of one whole thing. The top number tells how many parts we are talking about. The bottom number tells how many equal parts make the whole pizza. If a pizza is cut into 4 equal slices and you eat 1 slice, you ate 1/4 of the pizza.",
  lesson_sections: [
    {
      title: "What a fraction means",
      body: "A fraction tells us how many equal parts of one whole we are counting. The numerator names the selected parts and the denominator names the total equal parts in the whole.",
    },
    {
      title: "Look at the whole",
      body: "Before answering a question, identify the whole pizza and check that it is split into equal slices. That makes the denominator clear.",
    },
    {
      title: "Use the pizza model",
      body: "The pizza picture helps learners see that one slice out of four equal slices is 1/4, while three slices out of four equal slices is 3/4.",
    },
  ],
  key_takeaways: [
    "Fractions describe equal parts of one whole.",
    "The numerator counts the selected parts.",
    "The denominator counts all equal parts in the whole.",
  ],
  worked_examples: [
    {
      title: "One slice out of four",
      walkthrough:
        "A pizza is cut into 4 equal slices. The denominator is 4 because the whole has 4 equal parts. If you eat 1 slice, the numerator is 1, so the fraction is 1/4.",
      check_question:
        "If a pizza is cut into 4 equal slices and you eat 1, what fraction did you eat?",
      answer: "1/4, because 1 part is chosen out of 4 equal parts.",
    },
    {
      title: "Three slices left",
      walkthrough:
        "If 3 of the 4 equal pizza slices are left, the whole still has 4 equal parts. The numerator is 3 because 3 slices are being counted, so the fraction left is 3/4.",
      check_question:
        "If 3 of 4 equal pizza slices are left, what fraction is left?",
      answer: "3/4, because 3 slices remain out of 4 equal slices.",
    },
  ],
  guided_practice: [
    {
      id: "gp1",
      prompt: "A pizza is cut into 2 equal slices and you eat 1. What fraction is that?",
      hint: "Count the total equal slices first, then the slice you ate.",
      expected_answer: "1/2, because 1 slice is chosen from 2 equal slices.",
    },
    {
      id: "gp2",
      prompt: "A pizza has 8 equal slices and 2 are eaten. What fraction is eaten?",
      hint: "The denominator is the total equal slices in the whole pizza.",
      expected_answer: "2/8, because 2 slices are eaten out of 8 equal slices.",
    },
    {
      id: "gp3",
      prompt: "Explain why 4/4 means one whole pizza.",
      hint: "Compare the numerator and denominator.",
      expected_answer:
        "4/4 means all 4 of the 4 equal slices are included, so it represents one whole pizza.",
    },
  ],
  vocabulary: [
    {
      word: "fraction",
      definition: "A number that shows equal parts of a whole.",
    },
    {
      word: "numerator",
      definition: "The top number that tells how many parts you have.",
    },
    {
      word: "denominator",
      definition:
        "The bottom number that tells how many equal parts make the whole.",
    },
  ],
  examples: [
    "If a pizza has 2 equal slices and you eat 1, you ate 1/2 of the pizza.",
    "If a pizza has 4 equal slices and you eat 3, you ate 3/4 of the pizza.",
    "If a pizza has 8 equal slices and you eat 2, you ate 2/8 of the pizza.",
  ],
  quiz: [
    {
      id: "q1",
      question:
        "A pizza is cut into 4 equal slices. You eat 1 slice. What fraction of the pizza did you eat?",
      options: ["1/4", "1/2", "3/4", "4/1"],
      answer: "1/4",
      explanation:
        "You ate 1 slice out of 4 equal slices, so the fraction is 1/4.",
    },
    {
      id: "q2",
      question:
        "Which number in 3/5 tells how many equal parts make the whole?",
      options: ["3", "5", "8", "15"],
      answer: "5",
      explanation:
        "The denominator is the bottom number, and it tells how many equal parts make the whole.",
    },
    {
      id: "q3",
      question:
        "A pizza has 8 equal slices. Maria eats 2 slices. Which fraction shows what she ate?",
      options: ["2/8", "8/2", "6/8", "1/8"],
      answer: "2/8",
      explanation:
        "Maria ate 2 parts out of 8 equal parts, so the fraction is 2/8.",
    },
    {
      id: "q4",
      question: "What does the numerator show in a fraction?",
      options: [
        "The whole number of pizzas",
        "How many equal parts you have",
        "How many people are eating",
        "The size of each slice",
      ],
      answer: "How many equal parts you have",
      explanation:
        "The numerator is the top number, and it shows how many equal parts are being counted.",
    },
    {
      id: "q5",
      question:
        "A pizza is split into 6 equal slices. Two slices are left. Which fraction shows the slices left?",
      options: ["2/6", "6/2", "4/6", "1/3"],
      answer: "2/6",
      explanation:
        "There are 2 slices left out of 6 equal slices, so the fraction is 2/6.",
    },
  ],
  retry_explanation:
    "Think about the total number of equal slices first. Then count only the slices you ate or have left.",
};

export const fractionsRetryRequest: RetryRequest = {
  lessonId: fractionsLessonFixture.lesson_id,
  questionId: "q1",
  selectedAnswer: "1/2",
};

export const fractionsRetryResponse: RetryResponse = {
  lessonId: fractionsLessonFixture.lesson_id,
  retry_explanation: fractionsLessonFixture.retry_explanation,
  coaching_tip: "Count the whole pizza first, then count the matching slices.",
};
