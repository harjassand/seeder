import { slugify, toTitleCase } from "../../../../packages/seed-core/src/index.js";

function buildFractionsVocabulary() {
  return [
    {
      word: "fraction",
      definition: "A fraction shows equal parts of one whole object or group.",
    },
    {
      word: "numerator",
      definition: "The numerator tells how many equal parts you are talking about.",
    },
    {
      word: "denominator",
      definition: "The denominator tells how many equal parts the whole is split into.",
    },
  ];
}

function buildFractionsExamples(context) {
  return [
    `If one ${context.toLowerCase()} is cut into 4 equal slices and you eat 1 slice, you ate 1/4.`,
    `If 2 of 8 equal ${context.toLowerCase()} slices are pepperoni, then 2/8 of the slices are pepperoni.`,
    `If you share 3 of 6 equal ${context.toLowerCase()} slices, then you shared 3/6 of the whole ${context.toLowerCase()}.`,
  ];
}

function buildFractionsSections(context) {
  const item = context.toLowerCase();

  return [
    {
      title: "What a fraction means",
      body: `A fraction tells us how many equal parts of one whole ${item} we are counting. The numerator counts the chosen parts and the denominator counts all equal parts.`,
    },
    {
      title: "Look at the whole",
      body: `Start with the full ${item} and how many equal slices it has. That total becomes the denominator before you count the slices you want.`,
    },
    {
      title: "Use the picture",
      body: `The ${item} picture helps learners see why 1/4 is one slice out of four equal slices and why 3/4 is three slices out of four equal slices.`,
    },
  ];
}

function buildFractionsWorkedExamples(context) {
  const item = context.toLowerCase();

  return [
    {
      title: "One slice out of four",
      walkthrough: `A ${item} is cut into 4 equal slices. The denominator is 4 because the whole has 4 equal parts. If you take 1 slice, the numerator is 1. The fraction is 1/4.`,
      check_question: `If you take 1 slice from 4 equal ${item} slices, what fraction do you have?`,
      answer: "1/4, because 1 part is chosen from 4 equal parts."
    },
    {
      title: "Three slices remain",
      walkthrough: `If 3 of 4 equal ${item} slices remain, the denominator is still 4 because the whole has 4 equal parts. The numerator is 3 because 3 parts are being counted. The fraction is 3/4.`,
      check_question: `If 3 of 4 equal ${item} slices are left, what fraction is left?`,
      answer: "3/4, because 3 parts out of 4 equal parts remain."
    },
  ];
}

function buildFractionsGuidedPractice(context) {
  const item = context.toLowerCase();

  return [
    {
      id: "gp1",
      prompt: `A ${item} is cut into 2 equal slices and you take 1. What fraction is that?`,
      hint: "Count the total equal slices first, then count the chosen slices.",
      expected_answer: "1/2, because 1 slice is chosen from 2 equal slices."
    },
    {
      id: "gp2",
      prompt: `A ${item} has 8 equal slices and 2 are used. What fraction is used?`,
      hint: "The denominator is the total equal slices in the whole.",
      expected_answer: "2/8, because 2 slices are used out of 8 equal slices."
    },
    {
      id: "gp3",
      prompt: `Explain why 4/4 means one whole ${item}.`,
      hint: "Compare the numerator and denominator.",
      expected_answer: "4/4 means all 4 of the 4 equal parts are included, so it represents one whole."
    },
  ];
}

function buildFractionsQuiz(context) {
  const item = context.toLowerCase();

  return [
    {
      id: "q1",
      question: `A ${item} is cut into 4 equal slices. You eat 1 slice. Which fraction did you eat?`,
      options: ["1/4", "1/3", "3/4", "4/1"],
      answer: "1/4",
      explanation: "One chosen slice out of four equal slices is 1/4.",
    },
    {
      id: "q2",
      question: `Which number in 3/5 tells how many equal parts the whole ${item} has?`,
      options: ["3", "5", "8", "15"],
      answer: "5",
      explanation: "The denominator is the bottom number, and it tells the total equal parts.",
    },
    {
      id: "q3",
      question: `If 2 of 6 ${item} slices are mushrooms, which fraction shows the mushroom slices?`,
      options: ["2/6", "6/2", "2/4", "4/2"],
      answer: "2/6",
      explanation: "Two selected slices out of six equal slices is 2/6.",
    },
    {
      id: "q4",
      question: "Which fraction is larger?",
      options: ["1/2", "1/4", "They are equal", "Neither is a fraction"],
      answer: "1/2",
      explanation: "One half is larger than one quarter because the pieces are bigger.",
    },
    {
      id: "q5",
      question: `A ${item} has 8 equal slices and 6 are left. What fraction is left?`,
      options: ["6/8", "2/8", "8/6", "6/6"],
      answer: "6/8",
      explanation: "Six slices left out of eight total slices is 6/8.",
    },
  ];
}

function buildGenericVocabulary(topic) {
  return [
    {
      word: topic,
      definition: `This lesson studies the key idea of ${topic}.`,
    },
    {
      word: "example",
      definition: "An example shows how the idea works in a real situation.",
    },
    {
      word: "strategy",
      definition: "A strategy is a step-by-step way to solve the problem.",
    },
  ];
}

function buildGenericSections(topic, context) {
  return [
    {
      title: "Main idea",
      body: `${topic} becomes easier when it is linked to a clear example such as ${context}.`,
    },
    {
      title: "What to notice",
      body: `Learners should identify the core idea, the important terms, and the pattern shown in the ${context} example.`,
    },
    {
      title: "How to answer",
      body: `A good answer should restate the idea, connect it to ${context}, and explain why the chosen option fits best.`,
    },
  ];
}

function buildGenericWorkedExamples(topic, context) {
  return [
    {
      title: `${topic}: first example`,
      walkthrough: `Start with a simple version of ${topic}, then connect it to ${context} so the learner can picture the idea in a real situation.`,
      check_question: `Why does ${context} help in this lesson?`,
      answer: `${context} makes the concept more concrete and easier to reason about.`
    },
    {
      title: `${topic}: explain with evidence`,
      walkthrough: `A stronger explanation names the concept clearly, uses ${context}, and explains why the reasoning fits instead of only repeating the topic.`,
      check_question: "What makes an explanation stronger?",
      answer: "A strong explanation uses clear reasoning and evidence from the lesson context."
    },
  ];
}

function buildGenericGuidedPractice(topic, context) {
  return [
    {
      id: "gp1",
      prompt: `Describe the main idea behind ${topic} in one sentence.`,
      hint: `Use ${context} to make the idea concrete.`,
      expected_answer: `A strong answer states the main idea in ${topic} and connects it to ${context}.`
    },
    {
      id: "gp2",
      prompt: `Explain how ${context} helps a learner understand ${topic}.`,
      hint: "Think about what the learner can picture or test in the context.",
      expected_answer: `${context} helps because it turns the idea into something familiar and easier to reason about.`
    },
    {
      id: "gp3",
      prompt: "What should you check before choosing an answer?",
      hint: "Look for the part of the explanation that supports the choice.",
      expected_answer: "Check whether the answer matches the main idea and is supported by the explanation."
    },
  ];
}

function buildGenericQuiz(topic, context) {
  return [
    {
      id: "q1",
      question: `Which choice best matches the lesson topic ${topic}?`,
      options: [topic, context, "Lunch", "Weather"],
      answer: topic,
      explanation: "The correct answer repeats the main lesson topic.",
    },
    {
      id: "q2",
      question: `Why does the lesson mention ${context}?`,
      options: [
        "To give a real-world example",
        "To replace the topic",
        "To avoid learning",
        "To hide the answer",
      ],
      answer: "To give a real-world example",
      explanation: "Context helps connect the idea to something familiar.",
    },
    {
      id: "q3",
      question: "What should a learner do first?",
      options: [
        "Read the example carefully",
        "Skip the lesson",
        "Guess every answer",
        "Ignore the topic",
      ],
      answer: "Read the example carefully",
      explanation: "Starting with the example helps make the concept concrete.",
    },
    {
      id: "q4",
      question: "What makes a good explanation?",
      options: [
        "Clear steps and simple words",
        "No details at all",
        "Random facts only",
        "Only difficult terms",
      ],
      answer: "Clear steps and simple words",
      explanation: "Good explanations are easy to follow and age-appropriate.",
    },
    {
      id: "q5",
      question: `Which sentence uses ${context} as a learning context?`,
      options: [
        `The lesson uses ${context} to explain the idea.`,
        `${context} means the topic is wrong.`,
        `${context} is not connected to learning.`,
        `Only adults can use ${context}.`,
      ],
      answer: `The lesson uses ${context} to explain the idea.`,
      explanation: "The context gives the learner a familiar example.",
    },
  ];
}

export function buildFixtureLesson(seed, generatedAt = new Date()) {
  const titleTopic = toTitleCase(seed.topic);
  const subject = toTitleCase(seed.subject);
  const lessonId = `lesson_g${seed.grade}_${slugify(seed.topic)}_${slugify(seed.context)}`;
  const topicIsFractions = seed.subject === "math" && seed.topic.includes("fraction");

  const lesson = {
    schema_version: "1.0",
    lesson_id: lessonId,
    seed,
    metadata: {
      generated_at: generatedAt.toISOString(),
      runtime: "ollama",
      model: "fixture-local-stub",
      language: seed.language,
      subject: seed.subject,
      topic: seed.topic,
      estimated_minutes: 8,
    },
    lesson_title: topicIsFractions
      ? `${titleTopic} with ${seed.context}`
      : `${subject} ${titleTopic} with ${seed.context}`,
    hook: topicIsFractions
      ? `Imagine sharing a ${seed.context.toLowerCase()} so everyone gets a fair piece. Fractions help us describe each piece exactly.`
      : `Imagine using ${seed.context} to make ${titleTopic} easier to understand.`,
    explanation: topicIsFractions
      ? `A fraction names equal parts of one whole. The top number shows how many parts you are focusing on, and the bottom number shows how many equal parts make the whole. When you picture a ${seed.context.toLowerCase()} cut into equal slices, it becomes easier to see why 1/2 is bigger than 1/4.`
      : `${titleTopic} becomes easier when we connect it to ${seed.context}. Start with a simple example, name the important parts clearly, and then practice the same idea in a few short situations.`,
    lesson_sections: topicIsFractions
      ? buildFractionsSections(seed.context)
      : buildGenericSections(titleTopic, seed.context),
    key_takeaways: topicIsFractions
      ? [
          "Fractions describe equal parts of one whole.",
          "The numerator counts the parts being used.",
          "The denominator counts all equal parts in the whole.",
        ]
      : [
          `Keep the lesson focused on ${titleTopic}.`,
          `Use ${seed.context} as the concrete example.`,
          "Check each answer against the main idea before moving on.",
        ],
    worked_examples: topicIsFractions
      ? buildFractionsWorkedExamples(seed.context)
      : buildGenericWorkedExamples(titleTopic, seed.context),
    guided_practice: topicIsFractions
      ? buildFractionsGuidedPractice(seed.context)
      : buildGenericGuidedPractice(titleTopic, seed.context),
    vocabulary: topicIsFractions ? buildFractionsVocabulary() : buildGenericVocabulary(seed.topic),
    examples: topicIsFractions
      ? buildFractionsExamples(seed.context)
      : [
          `${seed.context} can be used as a simple example for ${titleTopic}.`,
          `A teacher can model ${titleTopic} step by step using ${seed.context}.`,
          `A learner can explain ${titleTopic} back using the ${seed.context} example.`,
        ],
    quiz: topicIsFractions
      ? buildFractionsQuiz(seed.context)
      : buildGenericQuiz(titleTopic, seed.context),
    retry_explanation: topicIsFractions
      ? `Go back to the picture of the whole ${seed.context.toLowerCase()}. Count all equal parts first, then count the parts you are asked about.`
      : `Return to the worked example, identify the key idea, and compare it with the answer choices one at a time.`,
  };

  return lesson;
}

export function buildFixtureRetryResponse({ lessonId, selectedAnswer }) {
  return {
    lessonId,
    retry_explanation:
      "Think about the whole first, then count the equal parts that match the question.",
    coaching_tip: `Check why ${selectedAnswer} looked tempting, then compare it against the total number of equal parts.`,
  };
}
