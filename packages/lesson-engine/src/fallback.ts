import { readFileSync } from "node:fs";

import type {
  Lesson,
  LessonGenerationInput,
  RetryRequest,
  RetryResponse,
  SeedGuidance,
  SeedPayload,
} from "./types.js";
import { createLessonId, findUpwardsPath, nowIsoString, titleCase } from "./utils.js";

export const DEFAULT_FALLBACK_LESSON_PATH = findUpwardsPath("fixtures/fallback-fractions-lesson.json");

const fallbackFixtureCache = new Map<string, Lesson>();

function loadFallbackFixture(fixturePath = DEFAULT_FALLBACK_LESSON_PATH): Lesson {
  const cachedFixture = fallbackFixtureCache.get(fixturePath);
  if (cachedFixture) {
    return cachedFixture;
  }

  const parsedFixture = JSON.parse(readFileSync(fixturePath, "utf8")) as Lesson;
  fallbackFixtureCache.set(fixturePath, parsedFixture);
  return parsedFixture;
}

function finalizeLesson(
  seed: SeedPayload,
  modelName: string,
  estimatedMinutes: number,
  lesson: Omit<Lesson, "schema_version" | "lesson_id" | "seed" | "metadata">
): Lesson {
  return {
    schema_version: "1.0",
    lesson_id: createLessonId(seed),
    seed: structuredClone(seed),
    metadata: {
      generated_at: nowIsoString(),
      runtime: "ollama",
      model: modelName,
      language: seed.language,
      subject: seed.subject,
      topic: seed.topic,
      estimated_minutes: estimatedMinutes
    },
    ...lesson
  };
}

function buildFractionsFallbackLesson(
  seed: SeedPayload,
  modelName: string,
  guidance?: SeedGuidance | null,
  fixturePath = DEFAULT_FALLBACK_LESSON_PATH
): Lesson {
  const fixture = structuredClone(loadFallbackFixture(fixturePath));
  const context = seed.context;
  const item = context.toLowerCase();

  return finalizeLesson(seed, modelName, 10, {
    lesson_title: `${titleCase(seed.topic)} with ${context}`,
    hook: `If ${item} is shared fairly, fractions tell us exactly how much each person gets.`,
    explanation: [
      `A fraction names equal parts of one whole. The numerator tells us how many parts we are using, while the denominator tells us how many equal parts make the whole.`,
      `Start by identifying the whole ${item} and checking that it has been split into equal parts. If the whole is cut into 4 equal slices and you take 1, the denominator is 4 because there are 4 equal parts, and the numerator is 1 because you are talking about 1 of them.`,
      `This is why the picture matters. A fraction is not just two numbers stacked on top of each other. It is a way to describe a fair share or a selected part of the whole.`,
      `When you practise with slices, fruit pieces, or other familiar objects, you can check each answer by asking two questions: how many equal parts are there altogether, and how many of those parts are being counted?`
    ].join("\n\n"),
    lesson_sections: [
      {
        title: "Read the whole first",
        body: `Before you choose a fraction, find the whole ${item} and count how many equal parts it has. That total becomes the denominator.`
      },
      {
        title: "Count only the chosen parts",
        body: `After the denominator is clear, count the parts you are actually talking about. That number becomes the numerator.`
      },
      {
        title: "Use the picture to check",
        body: `The ${item} picture helps you see whether the fraction is reasonable. One slice out of four equal slices must be 1/4, and three slices out of four equal slices must be 3/4.`
      }
    ],
    key_takeaways: [
      "Fractions describe equal parts of one whole.",
      "The denominator counts all equal parts in the whole.",
      "The numerator counts only the parts being discussed."
    ],
    worked_examples: [
      {
        title: "One slice out of four",
        walkthrough: `A ${item} is cut into 4 equal slices. Because there are 4 equal parts in the whole, the denominator is 4. If you take 1 slice, the numerator is 1. So the fraction is 1/4.`,
        check_question: `If the ${item} is cut into 4 equal slices and you take 1, what fraction do you have?`,
        answer: "1/4, because 1 chosen part sits over 4 equal parts in the whole."
      },
      {
        title: "Three slices left",
        walkthrough: `Suppose the ${item} is cut into 4 equal slices and 3 slices remain. The whole still has 4 equal parts, so the denominator is 4. Since 3 slices are being counted, the numerator is 3. That makes the fraction 3/4.`,
        check_question: `If 3 of 4 equal slices are left, what fraction is left?`,
        answer: "3/4, because 3 parts are being counted out of 4 equal parts."
      }
    ],
    guided_practice: [
      {
        id: "gp1",
        prompt: `A ${item} is cut into 2 equal pieces and you take 1. Write the fraction and explain your denominator.`,
        hint: "Count the total equal pieces first, then count the chosen pieces.",
        expected_answer: "1/2. The denominator is 2 because the whole is split into 2 equal pieces."
      },
      {
        id: "gp2",
        prompt: `A ${item} is cut into 8 equal pieces and 2 are used. What fraction is used?`,
        hint: "The denominator is the total equal pieces in the whole.",
        expected_answer: "2/8, because 2 pieces are used out of 8 equal pieces in the whole."
      },
      {
        id: "gp3",
        prompt: `Explain why 4/4 means one whole ${item}.`,
        hint: "Ask whether the numerator and denominator represent all of the same equal parts.",
        expected_answer: "4/4 means all 4 of the 4 equal parts are included, so the entire whole is being counted."
      }
    ],
    ...(guidance ? { source_guidance: guidance } : {}),
    vocabulary: fixture.vocabulary,
    examples: [
      `If ${item} is cut into 2 equal pieces and you take 1 piece, you have 1/2.`,
      `If ${item} is cut into 4 equal slices and 3 are left, then 3/4 remains.`,
      `If 2 of 8 equal pieces of ${item} are used, the fraction used is 2/8.`
    ],
    quiz: [
      {
        id: "q1",
        question: `If ${item} is cut into 4 equal pieces and you take 1 piece, what fraction do you have?`,
        options: ["1/4", "1/3", "3/4", "4/1"],
        answer: "1/4",
        explanation: "One chosen piece out of four equal pieces is 1/4."
      },
      {
        id: "q2",
        question: "What does the denominator show in a fraction?",
        options: [
          "How many equal parts make the whole",
          "How many parts are chosen",
          "How many wholes there are",
          "How many learners are present"
        ],
        answer: "How many equal parts make the whole",
        explanation: "The denominator tells the total number of equal parts in the whole."
      },
      {
        id: "q3",
        question: `If 3 out of 5 equal pieces of ${item} are used, which fraction shows the part used?`,
        options: ["3/5", "5/3", "2/5", "3/8"],
        answer: "3/5",
        explanation: "The numerator is 3 and the denominator is 5, so the fraction is 3/5."
      },
      {
        id: "q4",
        question: "Which fraction means one whole when there are 6 equal parts?",
        options: ["6/6", "1/6", "5/6", "6/1"],
        answer: "6/6",
        explanation: "All 6 of the 6 equal parts make one whole because the numerator and denominator are equal."
      },
      {
        id: "q5",
        question: `If ${item} is cut into 8 equal pieces and 4 pieces are used, which fraction shows the part used?`,
        options: ["4/8", "8/4", "3/8", "4/6"],
        answer: "4/8",
        explanation: "Four used pieces out of eight equal pieces is 4/8."
      }
    ],
    retry_explanation: "Check the whole first, then count the chosen parts. The denominator names all equal parts, and the numerator names the parts you are talking about."
  });
}

function buildGenericFallbackLesson(
  seed: SeedPayload,
  modelName: string,
  guidance?: SeedGuidance | null
): Lesson {
  if (guidance) {
    return buildGuidedFallbackLesson(seed, modelName, guidance);
  }

  const topic = titleCase(seed.topic);
  const subject = titleCase(seed.subject);
  const context = seed.context;

  return finalizeLesson(seed, modelName, 11, {
    lesson_title: topic,
    hook: `Use ${context} as a concrete doorway into ${topic}.`,
    explanation: [
      `${topic} is the main idea in this ${subject} lesson.`,
      `A good lesson does more than define the topic. It explains the idea in plain language, connects it to a familiar context, and then gives the learner a chance to practise with feedback.`,
      `That is why this lesson keeps returning to ${context}. The context helps the learner see what the idea looks like in action instead of treating it as a memorised phrase.`,
      `As you work through the examples and practice questions, keep asking which part of the explanation actually supports the answer you choose.`
    ].join("\n\n"),
    lesson_sections: [
      {
        title: "Main idea",
        body: `${topic} is the concept being taught, so each explanation and question should connect back to that core idea.`
      },
      {
        title: "Use the context",
        body: `${context} gives the learner something concrete to picture while the concept is being explained.`
      },
      {
        title: "Reason before answering",
        body: "A strong answer should rest on the lesson explanation, not on guessing or picking a familiar-looking option."
      }
    ],
    key_takeaways: [
      `Stay focused on ${topic}.`,
      `${context} is the concrete anchor for the concept.`,
      "Use the explanation to justify each answer."
    ],
    worked_examples: [
      {
        title: `${topic}: first example`,
        walkthrough: `Start with a simple version of ${topic}, then explain how ${context} makes the concept easier to picture.`,
        check_question: `Why is ${context} useful in this lesson?`,
        answer: `${context} helps the learner picture the concept in a familiar setting.`
      },
      {
        title: `${topic}: compare and explain`,
        walkthrough: `Next, compare a good explanation with a weak one. The good explanation names the concept clearly, uses the context, and shows why the answer fits.`,
        check_question: "What makes an explanation stronger?",
        answer: "A strong explanation names the idea clearly and connects it to evidence or context."
      }
    ],
    guided_practice: [
      {
        id: "gp1",
        prompt: `In one sentence, describe the main idea behind ${topic}.`,
        hint: `Use the topic name and connect it to ${context}.`,
        expected_answer: `A strong answer states the main idea in ${topic} and explains it using ${context} as an example.`
      },
      {
        id: "gp2",
        prompt: `Explain how ${context} helps a learner understand ${topic}.`,
        hint: "Think about what the learner can picture or test in the context.",
        expected_answer: `${context} helps because it turns the idea into something concrete that can be pictured or reasoned about step by step.`
      },
      {
        id: "gp3",
        prompt: "What should you check before choosing an answer?",
        hint: "Look back at the explanation and evidence from the lesson.",
        expected_answer: "Check whether the option matches the main idea and whether the lesson explanation actually supports it."
      }
    ],
    vocabulary: [
      {
        word: topic,
        definition: "The main concept being studied in this lesson."
      },
      {
        word: "context",
        definition: `A familiar setting, such as ${context}, that helps make the concept concrete.`
      },
      {
        word: "evidence",
        definition: "The clue or reason from the lesson that supports an answer."
      }
    ],
    examples: [
      `Use ${context} to show one clear part of ${topic}.`,
      `Compare two situations so the learner can notice the important pattern in ${topic}.`,
      `Explain why one answer fits the concept better than a tempting wrong answer.`
    ],
    quiz: [
      {
        id: "q1",
        question: "What is the main topic of this lesson?",
        options: [topic, subject, context, seed.language],
        answer: topic,
        explanation: `${topic} is the focus of the lesson, so the correct answer must name it directly.`
      },
      {
        id: "q2",
        question: "Why does the lesson use a context?",
        options: [
          "To make the concept easier to picture",
          "To replace the topic entirely",
          "To avoid explaining the idea",
          "To remove all reasoning"
        ],
        answer: "To make the concept easier to picture",
        explanation: "A context helps make an abstract idea concrete."
      },
      {
        id: "q3",
        question: "What should a learner do before choosing an answer?",
        options: [
          "Check the explanation for evidence",
          "Pick the longest option",
          "Guess quickly",
          "Ignore the context"
        ],
        answer: "Check the explanation for evidence",
        explanation: "The lesson explanation should support the answer, so checking evidence improves accuracy."
      },
      {
        id: "q4",
        question: `Which statement best uses ${context} in the lesson?`,
        options: [
          `${context} is a concrete example for understanding the topic.`,
          `${context} replaces the topic.`,
          `${context} means the learner should ignore the idea.`,
          `${context} is unrelated to the lesson.`
        ],
        answer: `${context} is a concrete example for understanding the topic.`,
        explanation: "The context is there to make the concept clearer and easier to picture."
      },
      {
        id: "q5",
        question: "What makes a good explanation?",
        options: [
          "Clear reasoning in simple language",
          "As many unrelated facts as possible",
          "No examples at all",
          "Only difficult vocabulary"
        ],
        answer: "Clear reasoning in simple language",
        explanation: "A good explanation is easy to follow and shows why the idea works."
      }
    ],
    retry_explanation: "Return to the main idea, connect it to the context, and then choose the option that the explanation actually supports."
  });
}

function buildGuidedFallbackLesson(
  seed: SeedPayload,
  modelName: string,
  guidance: SeedGuidance
): Lesson {
  const coveredTopics = extractCoveredTopics(guidance);
  const contextExamples = extractContextExamples(guidance);

  if (seed.subject === "physics") {
    return buildPhysicsGuidedFallbackLesson(seed, modelName, guidance, coveredTopics, contextExamples);
  }

  const teachingFocus = coveredTopics[0] ?? titleCase(seed.topic);
  const context = contextExamples[0] ?? seed.context;

  return finalizeLesson(seed, modelName, 13, {
    lesson_title: teachingFocus,
    hook: `Today's lesson narrows the broader unit into one teachable focus: ${teachingFocus.toLowerCase()}.`,
    explanation: [
      `${teachingFocus} is the concept this lesson teaches in depth.`,
      `${guidance.focus_summary}`,
      `Rather than reviewing the whole source document, this lesson uses ${context} to explain how the concept works, why it matters, and how a learner can reason about it step by step.`,
      `Work through the examples, then use the guided practice to explain the idea in your own words before you move into the quiz.`
    ].join("\n\n"),
    lesson_sections: [
      {
        title: "Core idea",
        body: `${teachingFocus} is the main concept for today's lesson, so every explanation and question should connect back to it.`
      },
      {
        title: "Use the source context",
        body: `${context} matters because it shows the concept in a real system instead of leaving it as an abstract label.`
      },
      {
        title: "Reason with evidence",
        body: "A strong answer should name the idea, apply it to the context, and explain why that reasoning is stronger than the wrong options."
      }
    ],
    key_takeaways: [
      `${teachingFocus} is the central lesson focus.`,
      `${context} is one of the grounding contexts that makes the idea concrete.`,
      "Understanding comes from reasoning with the concept, not repeating the document title."
    ],
    worked_examples: [
      {
        title: `${teachingFocus}: worked example 1`,
        walkthrough: `${context} can be used to trace the concept step by step: identify the system, name the relevant idea, and explain how the concept operates inside that system.`,
        check_question: `What is the first thing you should identify when explaining ${teachingFocus.toLowerCase()}?`,
        answer: "Start by identifying the system or situation where the concept is operating."
      },
      {
        title: `${teachingFocus}: worked example 2`,
        walkthrough: `Now compare a correct explanation with a weak one. The correct explanation stays tied to the concept and the source context, while the weak one drifts into unrelated facts.`,
        check_question: "What makes the stronger explanation better?",
        answer: "It stays tied to the concept, the context, and the reasoning that connects them."
      }
    ],
    guided_practice: [
      {
        id: "gp1",
        prompt: `Describe the main idea behind ${teachingFocus.toLowerCase()} in one or two sentences.`,
        hint: "Name the concept directly before you add context.",
        expected_answer: `A strong answer clearly states what ${teachingFocus.toLowerCase()} means and what process or relationship it describes.`
      },
      {
        id: "gp2",
        prompt: `Use ${context} to show how ${teachingFocus.toLowerCase()} works.`,
        hint: "Explain the system, then explain the concept inside that system.",
        expected_answer: `${context} should be used as a real system where the concept can be traced and explained step by step.`
      },
      {
        id: "gp3",
        prompt: `Explain one common mistake a learner might make when reasoning about ${teachingFocus.toLowerCase()}.`,
        hint: "Think about a tempting answer that sounds related but misses the main idea.",
        expected_answer: "A strong answer identifies a tempting confusion and then explains why the correct concept-based reasoning is better."
      }
    ],
    source_guidance: guidance,
    vocabulary: [
      {
        word: teachingFocus,
        definition: "The specific concept chosen from the broader grounded unit for today's lesson."
      },
      {
        word: "system",
        definition: "The real setup, process, or context where the concept can be observed and explained."
      },
      {
        word: "evidence",
        definition: "The detail or reasoning that shows why an explanation or answer is correct."
      }
    ],
    examples: [
      `Example 1: explain ${teachingFocus.toLowerCase()} in the context of ${context}.`,
      `Example 2: compare a correct explanation of ${teachingFocus.toLowerCase()} with a tempting wrong one.`,
      `Example 3: connect ${teachingFocus.toLowerCase()} to one of the broader grounded contexts such as ${contextExamples[1] ?? seed.context}.`
    ],
    quiz: [
      {
        id: "q1",
        question: `What is the focus of today's grounded lesson?`,
        options: [teachingFocus, titleCase(seed.topic), seed.context, seed.language],
        answer: teachingFocus,
        explanation: `${teachingFocus} is the narrowed teaching focus chosen from the broader grounded unit.`
      },
      {
        id: "q2",
        question: `Why is ${context} important in this lesson?`,
        options: [
          "It provides a real system for applying the concept",
          "It replaces the concept entirely",
          "It is unrelated decoration",
          "It removes the need for reasoning"
        ],
        answer: "It provides a real system for applying the concept",
        explanation: "The context matters because it makes the grounded concept concrete and explainable."
      },
      {
        id: "q3",
        question: "What makes an explanation grounded and strong?",
        options: [
          "It links the concept to context with clear reasoning",
          "It only repeats the document title",
          "It lists random facts",
          "It avoids the main idea"
        ],
        answer: "It links the concept to context with clear reasoning",
        explanation: "A grounded explanation connects the idea to a real system and shows why the reasoning fits."
      },
      {
        id: "q4",
        question: "What should a learner avoid?",
        options: [
          "Choosing answers that sound related but ignore the concept",
          "Using evidence from the lesson",
          "Checking the context carefully",
          "Explaining the answer step by step"
        ],
        answer: "Choosing answers that sound related but ignore the concept",
        explanation: "A tempting wrong answer often sounds relevant but does not actually match the concept being taught."
      },
      {
        id: "q5",
        question: "How should the learner use the worked examples?",
        options: [
          "As models for explaining the concept step by step",
          "As unrelated stories to memorise",
          "As replacements for the main explanation",
          "As reasons to skip the quiz"
        ],
        answer: "As models for explaining the concept step by step",
        explanation: "Worked examples are there to model the reasoning process the learner should practise."
      }
    ],
    retry_explanation: "Go back to the teaching focus, then explain how the concept works in the grounded context before choosing the answer again."
  });
}

function buildPhysicsGuidedFallbackLesson(
  seed: SeedPayload,
  modelName: string,
  guidance: SeedGuidance,
  coveredTopics: string[],
  contextExamples: string[]
): Lesson {
  const focus = selectPhysicsFocus(coveredTopics, seed, guidance);

  switch (focus) {
    case "electrical":
      return buildElectricalPhysicsLesson(seed, modelName, guidance, coveredTopics, contextExamples);
    case "nuclear":
      return buildNuclearPhysicsLesson(seed, modelName, guidance, coveredTopics, contextExamples);
    default:
      return buildThermalPhysicsLesson(seed, modelName, guidance, coveredTopics, contextExamples);
  }
}

function buildThermalPhysicsLesson(
  seed: SeedPayload,
  modelName: string,
  guidance: SeedGuidance,
  coveredTopics: string[],
  contextExamples: string[]
): Lesson {
  const contextA =
    selectContext(contextExamples, ["electrical energy production", "thermal", "heating"], [
      "nuclear and thermal energy"
    ]) ?? "electricity generation";
  const contextB =
    selectContext(contextExamples, ["electricity in the home", "home", "insulation"], [
      "nuclear and thermal energy"
    ]) ?? "home insulation";

  return finalizeLesson(seed, modelName, 16, {
    lesson_title: "Heating processes and thermal energy transfer",
    hook: `When a metal spoon warms up in hot tea or a roof keeps a room cooler, physics is explaining how thermal energy moves through a system.`,
    explanation: [
      `Thermal energy transfer is about how energy moves because of temperature differences. When one part of a system is hotter than another, energy tends to move from the hotter region to the cooler one until the temperature difference becomes smaller.`,
      `In many school physics courses, learners meet three important pathways for this transfer: conduction, convection, and radiation. Conduction happens through direct contact, convection happens through moving fluids such as air or water, and radiation transfers energy by electromagnetic waves without needing direct contact.`,
      `The key idea is not to memorise three words in isolation. The learner needs to see how each pathway fits a real system. In ${contextA.toLowerCase()}, for example, thermal energy may move through solid materials, through moving fluids, and through radiation depending on the design of the system.`,
      `This matters because heating processes are not only classroom diagrams. They help explain insulation, energy efficiency, cooling systems, cooking, industrial processes, and why some materials are chosen over others when engineers want to control energy transfer.`
    ].join("\n\n"),
    lesson_sections: [
      {
        title: "Energy moves from hotter to cooler",
        body: "A temperature difference creates the conditions for thermal energy transfer. The larger the difference, the stronger the drive for energy to move."
      },
      {
        title: "Three transfer pathways",
        body: "Conduction transfers energy through contact, convection transfers energy through moving fluids, and radiation transfers energy through waves. A single system can involve more than one pathway."
      },
      {
        title: "Why the concept matters",
        body: `Heating processes explain practical systems such as ${contextA.toLowerCase()} and ${contextB.toLowerCase()}, where controlling energy transfer affects safety, efficiency, and performance.`
      }
    ],
    key_takeaways: [
      "Thermal energy moves because of temperature differences.",
      "Conduction, convection, and radiation are different transfer pathways.",
      "Real systems often involve more than one heating process at the same time."
    ],
    worked_examples: [
      {
        title: "A spoon in hot tea",
        walkthrough: "The tea is hotter than the metal spoon, so thermal energy transfers from the tea into the spoon. Because the spoon is a solid and the transfer happens through contact, conduction is the key process. The spoon feels hotter because energy has moved into it.",
        check_question: "Why is conduction the best description here?",
        answer: "Because the energy is moving through direct contact between the hot tea and the metal spoon."
      },
      {
        title: "Keeping a house cooler",
        walkthrough: `In ${contextB.toLowerCase()}, insulation materials are chosen because they slow the transfer of thermal energy. That does not mean energy stops moving completely. It means the material reduces how quickly energy moves, which helps the inside temperature change more slowly.`,
        check_question: "What is the purpose of insulation in thermal systems?",
        answer: "It reduces the rate of thermal energy transfer so the system changes temperature more slowly."
      }
    ],
    guided_practice: [
      {
        id: "gp1",
        prompt: "A mug of hot chocolate cools down on a table. Why does energy leave the mug?",
        hint: "Think about temperature difference between the drink and its surroundings.",
        expected_answer: "Energy leaves the mug because the drink is hotter than the surrounding air and table, so thermal energy transfers from the hotter system to cooler surroundings."
      },
      {
        id: "gp2",
        prompt: `Name one transfer pathway that matters in ${contextA.toLowerCase()} and explain why.`,
        hint: "Choose conduction, convection, or radiation and connect it to the system.",
        expected_answer: `A strong answer names one pathway and explains how it moves energy in ${contextA.toLowerCase()}, such as convection in moving fluids or conduction through solid materials.`
      },
      {
        id: "gp3",
        prompt: "Why can one thermal system involve more than one transfer pathway?",
        hint: "Think about solids, fluids, and radiation all existing in the same real setup.",
        expected_answer: "Real systems have different materials and conditions, so energy may move by conduction in solids, convection in fluids, and radiation across space in the same setup."
      }
    ],
    source_guidance: guidance,
    vocabulary: [
      {
        word: "conduction",
        definition: "Thermal energy transfer through direct contact within or between materials."
      },
      {
        word: "convection",
        definition: "Thermal energy transfer through the motion of fluids such as air or water."
      },
      {
        word: "radiation",
        definition: "Thermal energy transfer by electromagnetic waves without requiring contact."
      }
    ],
    examples: [
      `In ${contextA.toLowerCase()}, moving hot fluids can carry thermal energy through the system before that energy is converted into useful electrical output.`,
      `In ${contextB.toLowerCase()}, insulation and material choice matter because they slow unwanted thermal energy transfer by conduction and radiation.`,
      "Sunlight warming a roof, wall, or solar device shows radiation transferring energy without direct contact."
    ],
    quiz: [
      {
        id: "q1",
        question: "Why does thermal energy transfer occur in the first place?",
        options: [
          "Because there is a temperature difference in the system",
          "Because all materials always have the same temperature",
          "Because energy can only stay still",
          "Because thermal energy is created from nothing"
        ],
        answer: "Because there is a temperature difference in the system",
        explanation: "Thermal energy transfer is driven by temperature differences between parts of a system."
      },
      {
        id: "q2",
        question: "Which transfer pathway best explains a hot pan handle warming your hand when you touch it?",
        options: ["Conduction", "Convection", "Radiation", "Nuclear decay"],
        answer: "Conduction",
        explanation: "The transfer happens through direct contact, so conduction is the best description."
      },
      {
        id: "q3",
        question: "What is a good reason to use insulation in a building?",
        options: [
          "To reduce the rate of thermal energy transfer",
          "To make temperature differences disappear instantly",
          "To stop all forms of energy forever",
          "To increase nuclear reactions"
        ],
        answer: "To reduce the rate of thermal energy transfer",
        explanation: "Insulation slows the movement of thermal energy, which helps control temperature changes."
      },
      {
        id: "q4",
        question: "Why can one real system involve conduction, convection, and radiation together?",
        options: [
          "Because solids, fluids, and radiation can all play a role in the same system",
          "Because the three pathways are actually identical",
          "Because only classroom diagrams use more than one pathway",
          "Because temperature differences do not matter"
        ],
        answer: "Because solids, fluids, and radiation can all play a role in the same system",
        explanation: "Real systems often contain solids, fluids, and surfaces that emit or absorb radiation, so multiple pathways can operate together."
      },
      {
        id: "q5",
        question: "Which example best illustrates radiation?",
        options: [
          "Sunlight warming a dark surface",
          "A spoon warming in soup",
          "Boiling water circulating in a pot",
          "Charge moving through a wire"
        ],
        answer: "Sunlight warming a dark surface",
        explanation: "That example shows energy transfer by electromagnetic waves rather than contact or fluid motion."
      }
    ],
    retry_explanation: "Return to the idea of temperature difference first. Then ask whether the energy is moving by contact, moving fluid, or electromagnetic radiation."
  });
}

function buildElectricalPhysicsLesson(
  seed: SeedPayload,
  modelName: string,
  guidance: SeedGuidance,
  coveredTopics: string[],
  contextExamples: string[]
): Lesson {
  const contextA =
    selectContext(contextExamples, ["electricity in the home", "home", "electrical"], [
      "nuclear and thermal energy"
    ]) ?? "electricity in the home";
  const contextB =
    selectContext(contextExamples, ["electrical energy production", "energy production"], [
      "nuclear and thermal energy"
    ]) ?? "electrical energy production";

  return finalizeLesson(seed, modelName, 16, {
    lesson_title: "Electrical circuits and energy transfer",
    hook: `Every time a light turns on, a charger runs, or a circuit breaks for safety, physics is tracking how charge moves and how energy is transferred in a circuit.`,
    explanation: [
      `An electrical circuit is a complete path that allows charge to move. When the path is closed, charges can flow through components, and energy can be transferred from a source such as a battery or power supply to devices such as lamps, resistors, or motors.`,
      `A useful way to think about circuits is to separate two related ideas: charge flow and energy transfer. Charge moves around the circuit, while energy is transferred from the source to the components that use it.`,
      `This matters in ${contextA.toLowerCase()} because the design of a circuit affects whether devices work safely and as intended. A break in the path stops the current, while changes in components can change how much current flows or how energy is used.`,
      `Circuits are not only about symbols on paper. They are models for real electrical systems that power homes, devices, sensors, and large energy systems such as ${contextB.toLowerCase()}.`
    ].join("\n\n"),
    lesson_sections: [
      {
        title: "A circuit needs a complete path",
        body: "If the path is broken, charge cannot keep moving around the circuit and current stops."
      },
      {
        title: "Charge flow and energy transfer",
        body: "Charge moves through the circuit, while energy is transferred from the source to the components doing work."
      },
      {
        title: "Why circuit reasoning matters",
        body: `Understanding circuits helps explain safety, device performance, and the operation of systems from ${contextA.toLowerCase()} to ${contextB.toLowerCase()}.`
      }
    ],
    key_takeaways: [
      "A working circuit needs a complete path.",
      "Charge flow and energy transfer are related but not identical ideas.",
      "Circuit models help explain real electrical systems and safety decisions."
    ],
    worked_examples: [
      {
        title: "A lamp and battery",
        walkthrough: "A battery, wires, and a lamp form a closed loop. Because the loop is complete, charge can move around the circuit. Energy is transferred from the battery to the lamp, which then gives off light and thermal energy.",
        check_question: "Why does the lamp stop working if one wire is disconnected?",
        answer: "The path is broken, so charge can no longer move around the circuit."
      },
      {
        title: "A household safety switch",
        walkthrough: `In ${contextA.toLowerCase()}, a safety switch is designed to interrupt the circuit when a dangerous condition appears. That break in the circuit is useful because stopping the current can protect people and equipment.`,
        check_question: "Why is breaking a circuit sometimes a good thing?",
        answer: "Breaking the circuit can stop dangerous current flow and improve safety."
      }
    ],
    guided_practice: [
      {
        id: "gp1",
        prompt: "What does a complete circuit allow charges to do?",
        hint: "Think about whether the path is continuous.",
        expected_answer: "A complete circuit gives charges a continuous path to move around the loop."
      },
      {
        id: "gp2",
        prompt: `Explain how energy is transferred in a circuit in ${contextA.toLowerCase()}.`,
        hint: "Name the source and the component using the energy.",
        expected_answer: "Energy is transferred from the electrical source to components such as lamps or devices, where it is transformed into other forms such as light, sound, or thermal energy."
      },
      {
        id: "gp3",
        prompt: "Why is it useful to model a real electrical system as a circuit?",
        hint: "Think about prediction, safety, and troubleshooting.",
        expected_answer: "Circuit models help us predict behaviour, troubleshoot problems, and reason about safety in real electrical systems."
      }
    ],
    source_guidance: guidance,
    vocabulary: [
      {
        word: "circuit",
        definition: "A complete path that allows charge to move."
      },
      {
        word: "current",
        definition: "The rate at which electric charge flows through a circuit."
      },
      {
        word: "component",
        definition: "A part of a circuit, such as a lamp, resistor, switch, or battery."
      }
    ],
    examples: [
      "A battery powering a torch is a simple closed circuit.",
      "A light switch opening the path stops current in a room circuit.",
      "A charger transfers energy from a power source to a device battery."
    ],
    quiz: [
      {
        id: "q1",
        question: "What must a circuit have for current to continue flowing?",
        options: [
          "A complete path",
          "A broken wire",
          "A random symbol",
          "A higher temperature"
        ],
        answer: "A complete path",
        explanation: "Current requires a continuous path through the circuit."
      },
      {
        id: "q2",
        question: "What is transferred from the source to the lamp in a working circuit?",
        options: [
          "Energy",
          "Only darkness",
          "A nuclear reaction",
          "No physical quantity at all"
        ],
        answer: "Energy",
        explanation: "The source transfers energy to the component, which then transforms it."
      },
      {
        id: "q3",
        question: "Why does a disconnected wire stop the lamp from working?",
        options: [
          "Because the circuit path is broken",
          "Because charge moves faster",
          "Because radiation takes over",
          "Because the lamp becomes a battery"
        ],
        answer: "Because the circuit path is broken",
        explanation: "Breaking the path stops the current around the circuit."
      },
      {
        id: "q4",
        question: "Why are circuit models useful?",
        options: [
          "They help explain and predict real electrical systems",
          "They replace all real devices",
          "They only matter in art class",
          "They remove the need for safety"
        ],
        answer: "They help explain and predict real electrical systems",
        explanation: "Circuit models are simplified tools for reasoning about how real systems behave."
      },
      {
        id: "q5",
        question: "What is one useful reason to interrupt a circuit deliberately?",
        options: [
          "To improve safety",
          "To make charge move faster",
          "To create thermal equilibrium instantly",
          "To start a nuclear reaction"
        ],
        answer: "To improve safety",
        explanation: "Interrupting a circuit can stop dangerous current flow and protect people or equipment."
      }
    ],
    retry_explanation: "Check whether the circuit path is complete first, then trace where the energy comes from and where it is being transferred."
  });
}

function buildNuclearPhysicsLesson(
  seed: SeedPayload,
  modelName: string,
  guidance: SeedGuidance,
  coveredTopics: string[],
  contextExamples: string[]
): Lesson {
  const contextA =
    selectContext(contextExamples, ["radiopharmaceuticals", "nuclear"], []) ?? "radiopharmaceuticals";
  const contextB =
    selectContext(contextExamples, ["energy production", "thermal"], ["nuclear and thermal energy"]) ??
    "energy production";

  return finalizeLesson(seed, modelName, 16, {
    lesson_title: "Ionising radiation and nuclear reactions",
    hook: `Nuclear physics becomes real when we ask how unstable nuclei change, how radiation is detected, and why those changes can be useful or dangerous in real systems.`,
    explanation: [
      `Nuclear processes involve changes in the nucleus of the atom. Some nuclei are unstable, which means they can undergo radioactive decay and emit ionising radiation such as alpha, beta, or gamma radiation.`,
      `The important idea is not just that radiation exists. The learner needs to know that different kinds of radiation behave differently, penetrate materials differently, and are used or managed differently depending on the situation.`,
      `This matters in contexts such as ${contextA.toLowerCase()}, where nuclear processes are used in medicine, and ${contextB.toLowerCase()}, where nuclear reactions can release large amounts of energy.`,
      `A strong explanation connects the physical process to the evidence we can observe: what is emitted, how it is detected, what it can do to matter, and why shielding or safety procedures might differ between radiation types.`
    ].join("\n\n"),
    lesson_sections: [
      {
        title: "Unstable nuclei can change",
        body: "Radioactive decay happens when an unstable nucleus changes into a more stable form and emits radiation."
      },
      {
        title: "Radiation types matter",
        body: "Alpha, beta, and gamma radiation differ in penetration, ionising ability, and the shielding needed to reduce exposure."
      },
      {
        title: "Real decisions depend on the physics",
        body: `Nuclear ideas matter in systems such as ${contextA.toLowerCase()} and ${contextB.toLowerCase()}, where usefulness, risk, and evidence all matter.`
      }
    ],
    key_takeaways: [
      "Radioactive decay involves changes in unstable nuclei.",
      "Different radiation types have different properties and effects.",
      "Nuclear reasoning matters in medicine, energy, and safety decisions."
    ],
    worked_examples: [
      {
        title: "Comparing radiation types",
        walkthrough: "Suppose one type of radiation is stopped by paper while another passes through paper but is reduced by aluminium. That difference tells us the radiation types behave differently and need different shielding strategies.",
        check_question: "Why is shielding evidence useful here?",
        answer: "Because the way radiation interacts with materials helps identify its properties and behaviour."
      },
      {
        title: "A medical application",
        walkthrough: `In ${contextA.toLowerCase()}, nuclear physics is useful because emitted radiation can be detected or used in treatment, but the process still requires careful control because ionising radiation can affect living tissue.`,
        check_question: "Why must nuclear medicine balance usefulness and risk?",
        answer: "Because ionising radiation can be valuable in diagnosis or treatment, but it must be controlled to protect patients and staff."
      }
    ],
    guided_practice: [
      {
        id: "gp1",
        prompt: "What does it mean for a nucleus to be unstable?",
        hint: "Think about whether the nucleus remains unchanged forever.",
        expected_answer: "An unstable nucleus can undergo radioactive decay and change into a more stable form while emitting radiation."
      },
      {
        id: "gp2",
        prompt: "Why do different radiation types need different shielding?",
        hint: "Compare how strongly they penetrate matter.",
        expected_answer: "Different radiation types interact with matter differently, so the shielding needed to reduce exposure depends on the radiation's penetrating ability."
      },
      {
        id: "gp3",
        prompt: `Why is nuclear physics relevant in ${contextA.toLowerCase()}?`,
        hint: "Connect the physical process to a real use and a safety concern.",
        expected_answer: `It is relevant because nuclear processes can be used in diagnosis or treatment, but ionising radiation must be controlled carefully for safety.`
      }
    ],
    source_guidance: guidance,
    vocabulary: [
      {
        word: "radioactive decay",
        definition: "A process where an unstable nucleus changes and emits radiation."
      },
      {
        word: "ionising radiation",
        definition: "Radiation with enough energy to remove electrons from atoms."
      },
      {
        word: "shielding",
        definition: "Materials or barriers used to reduce exposure to radiation."
      }
    ],
    examples: [
      "Alpha, beta, and gamma radiation behave differently in matter.",
      "Nuclear medicine uses radiation in carefully controlled ways.",
      "Shielding choices depend on the type of radiation involved."
    ],
    quiz: [
      {
        id: "q1",
        question: "What happens during radioactive decay?",
        options: [
          "An unstable nucleus changes and emits radiation",
          "A circuit closes and current flows",
          "A material stops conducting heat",
          "A molecule becomes a planet"
        ],
        answer: "An unstable nucleus changes and emits radiation",
        explanation: "That is the core description of radioactive decay."
      },
      {
        id: "q2",
        question: "Why are alpha, beta, and gamma radiation treated differently?",
        options: [
          "Because they have different properties and penetration abilities",
          "Because they are all identical",
          "Because only one of them is real",
          "Because shielding never matters"
        ],
        answer: "Because they have different properties and penetration abilities",
        explanation: "Their different behaviour in matter affects detection, shielding, and use."
      },
      {
        id: "q3",
        question: "Why is shielding important in nuclear contexts?",
        options: [
          "It helps reduce exposure to ionising radiation",
          "It makes decay stop forever",
          "It turns radiation into electricity",
          "It removes the atomic nucleus"
        ],
        answer: "It helps reduce exposure to ionising radiation",
        explanation: "Shielding is used to reduce the effect of radiation on people and equipment."
      },
      {
        id: "q4",
        question: `Why is ${contextA.toLowerCase()} a relevant context for this lesson?`,
        options: [
          "It uses nuclear processes in real applications",
          "It proves radiation does not exist",
          "It replaces the need for evidence",
          "It is unrelated to nuclear physics"
        ],
        answer: "It uses nuclear processes in real applications",
        explanation: "The context matters because it shows nuclear physics in a real applied setting."
      },
      {
        id: "q5",
        question: "What makes a strong nuclear physics explanation?",
        options: [
          "It links the process, evidence, and safety implications",
          "It only repeats the word radiation",
          "It ignores the type of radiation involved",
          "It avoids real applications"
        ],
        answer: "It links the process, evidence, and safety implications",
        explanation: "Strong explanations show what happens, how we know, and why it matters."
      }
    ],
    retry_explanation: "Start with the nucleus: ask what changes, what kind of radiation is involved, and what evidence or safety implication follows from that."
  });
}

function selectPhysicsFocus(
  coveredTopics: string[],
  seed: SeedPayload,
  guidance: SeedGuidance
): "thermal" | "electrical" | "nuclear" {
  const combined = [seed.topic, guidance.focus_heading, ...coveredTopics].join(" ").toLowerCase();

  if (/electrical|circuit|charge/.test(combined)) {
    const firstElectricalIndex = coveredTopics.findIndex((topic) => /electrical|circuit|charge/i.test(topic));
    const firstThermalIndex = coveredTopics.findIndex((topic) => /heating|thermal/i.test(topic));
    const firstNuclearIndex = coveredTopics.findIndex((topic) => /nuclear|radiation|radioactive/i.test(topic));

    const ranked = [
      { kind: "electrical" as const, index: firstElectricalIndex },
      { kind: "thermal" as const, index: firstThermalIndex },
      { kind: "nuclear" as const, index: firstNuclearIndex }
    ].filter((entry) => entry.index !== -1).sort((left, right) => left.index - right.index);

    if (ranked.length > 0) {
      return ranked[0]?.kind ?? "thermal";
    }
  }

  if (/nuclear|radiation|radioactive/.test(combined)) {
    return "nuclear";
  }

  return "thermal";
}

function extractCoveredTopics(guidance: SeedGuidance): string[] {
  const matchedSentence = guidance.reference_points.find((point) =>
    point.toLowerCase().startsWith("this unit covers ")
  );

  if (!matchedSentence) {
    return [titleCase(guidance.focus_heading)];
  }

  return matchedSentence
    .replace(/^This unit covers /i, "")
    .replace(/\.$/, "")
    .split(/,\s+/)
    .map((entry) => entry.replace(/^and\s+/i, "").trim())
    .filter(Boolean)
    .slice(0, 3);
}

function extractContextExamples(guidance: SeedGuidance): string[] {
  const matchedSentence = guidance.reference_points.find((point) =>
    point.toLowerCase().startsWith("contexts include ")
  );

  if (!matchedSentence) {
    return [guidance.source_title];
  }

  return matchedSentence
    .replace(/^Contexts include /i, "")
    .replace(/\.$/, "")
    .replace(/; and related areas of science.*$/i, "")
    .replace(
      /\bradiopharmaceuticals and electricity in the home\b/gi,
      "radiopharmaceuticals, electricity in the home"
    )
    .replace(/\band related areas of science such as\b/gi, ", ")
    .split(/,\s+/)
    .map((entry) =>
      entry
        .replace(/^and\s+/i, "")
        .replace(/^technologies related to /i, "")
        .trim()
    )
    .filter(Boolean)
    .slice(0, 4);
}

function selectContext(
  contexts: string[],
  preferredTerms: string[],
  rejectedValues: string[]
): string | null {
  const rejected = new Set(rejectedValues.map((value) => value.toLowerCase()));

  return (
    contexts.find((context) => {
      const normalized = context.toLowerCase();
      return (
        !rejected.has(normalized) &&
        preferredTerms.some((term) => normalized.includes(term.toLowerCase()))
      );
    }) ?? contexts.find((context) => !rejected.has(context.toLowerCase())) ?? null
  );
}

function toSentenceList(values: string[]): string {
  const uniqueValues = Array.from(new Set(values.filter(Boolean)));

  if (uniqueValues.length === 0) {
    return "the named unit ideas";
  }

  if (uniqueValues.length === 1) {
    return uniqueValues[0] ?? "the named unit ideas";
  }

  if (uniqueValues.length === 2) {
    return `${uniqueValues[0]} and ${uniqueValues[1]}`;
  }

  return `${uniqueValues.slice(0, -1).join(", ")}, and ${uniqueValues[uniqueValues.length - 1]}`;
}

export function buildFallbackLesson(
  input: LessonGenerationInput | SeedPayload,
  modelName = "grounded-fallback",
  fixturePath = DEFAULT_FALLBACK_LESSON_PATH
): Lesson {
  const seedInput = "seed" in input ? input : { seed: input, guidance: null };

  if (seedInput.seed.subject === "math" && seedInput.seed.topic.includes("fraction")) {
    return buildFractionsFallbackLesson(seedInput.seed, modelName, seedInput.guidance, fixturePath);
  }

  return buildGenericFallbackLesson(seedInput.seed, modelName, seedInput.guidance);
}

export function buildFallbackRetryResponse(input: RetryRequest, lesson: Lesson): RetryResponse {
  const question = lesson.quiz.find((entry) => entry.id === input.questionId);

  return {
    lessonId: input.lessonId,
    retry_explanation:
      question?.explanation ||
      lesson.retry_explanation,
    coaching_tip: lesson.source_guidance
      ? "Go back to the worked example, then explain the concept in the grounded context before choosing again."
      : "Return to the explanation, identify the main idea, and use it to eliminate weak answer choices."
  };
}
