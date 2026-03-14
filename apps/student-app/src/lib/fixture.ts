import { parseSeedString } from './seed'
import type {
  Lesson,
  RetryRequest,
  RetryResponse,
  SeedGuidance,
  SeedPayload,
} from './types'

const MODEL_NAME = 'student-local-grounded-fallback'

export function buildFixtureLesson(
  seedInput: string | SeedPayload,
  guidance?: SeedGuidance | null,
): Lesson {
  const seed = typeof seedInput === 'string' ? parseSeedString(seedInput) : seedInput

  if (guidance) {
    return buildGuidedFixtureLesson(seed, guidance)
  }

  if (seed.subject === 'math' && seed.topic.includes('fraction')) {
    return buildFractionsFixtureLesson(seed)
  }

  return buildGenericFixtureLesson(seed)
}

export function buildFixtureRetryResponse(
  request: RetryRequest,
  lesson: Lesson,
): RetryResponse {
  const question = lesson.quiz.find((item) => item.id === request.questionId)

  return {
    lessonId: request.lessonId,
    retry_explanation: question?.explanation ?? lesson.retry_explanation,
    coaching_tip: lesson.source_guidance
      ? 'Return to the worked example, then explain the concept in the grounded context before choosing again.'
      : 'Go back to the main idea, then use it to eliminate weak answer choices.',
  }
}

function buildFractionsFixtureLesson(seed: SeedPayload): Lesson {
  const contextLabel = seed.context || 'Pizza'
  const contextLower = contextLabel.toLowerCase()
  const topicLabel = toTitle(seed.topic)

  return {
    schema_version: '1.0',
    lesson_id: `lesson_g${seed.grade}_${slugify(seed.topic)}_${slugify(seed.context)}`,
    seed,
    metadata: {
      generated_at: new Date().toISOString(),
      runtime: 'ollama',
      model: MODEL_NAME,
      language: seed.language,
      subject: seed.subject,
      topic: seed.topic,
      estimated_minutes: 10,
    },
    lesson_title: `${topicLabel} through ${contextLabel}`,
    hook: `Imagine one whole ${contextLower} being shared fairly. Fractions help us name how much of the whole each person has.`,
    explanation: [
      `A fraction tells us about equal parts of one whole. The denominator shows how many equal parts the whole is split into, and the numerator shows how many of those parts we are talking about.`,
      `If a ${contextLower} is cut into 4 equal slices and you take 1 slice, the denominator is 4 because the whole has 4 equal parts. The numerator is 1 because you are talking about 1 of those parts.`,
      `This is why a fraction is more than two numbers stacked together. It is a way of describing a fair share or a selected part of the whole.`,
      `When you answer a fraction question, check the whole first, count the equal parts, and then count the chosen parts.`
    ].join('\n\n'),
    lesson_sections: [
      {
        title: 'Read the whole first',
        body: `Before you choose a fraction, find the whole ${contextLower} and count how many equal parts it has. That total becomes the denominator.`,
      },
      {
        title: 'Count the chosen parts',
        body: `After the denominator is clear, count only the parts you are being asked about. That number becomes the numerator.`,
      },
      {
        title: 'Use the picture to check',
        body: `The ${contextLower} picture helps you test whether the fraction makes sense. One slice out of four equal slices must be 1/4.`,
      },
    ],
    key_takeaways: [
      'Fractions name equal parts of one whole.',
      'The denominator counts all equal parts in the whole.',
      'The numerator counts the parts being discussed.',
    ],
    worked_examples: [
      {
        title: 'One slice out of four',
        walkthrough: `A ${contextLower} is cut into 4 equal slices. The denominator is 4 because the whole has 4 equal parts. If you take 1 slice, the numerator is 1, so the fraction is 1/4.`,
        check_question: `If you take 1 slice from 4 equal ${contextLower} slices, what fraction do you have?`,
        answer: '1/4, because 1 part is chosen out of 4 equal parts.',
      },
      {
        title: 'Three slices remain',
        walkthrough: `If 3 of the 4 equal ${contextLower} slices remain, the denominator is still 4 because the whole has 4 equal parts. The numerator is 3 because 3 slices are being counted, so the fraction left is 3/4.`,
        check_question: `If 3 of 4 equal ${contextLower} slices are left, what fraction is left?`,
        answer: '3/4, because 3 slices remain out of 4 equal slices.',
      },
    ],
    guided_practice: [
      {
        id: 'gp1',
        prompt: `A ${contextLower} is cut into 2 equal slices and you take 1. What fraction is that?`,
        hint: 'Count the total equal slices first, then count the chosen slice.',
        expected_answer: '1/2, because 1 slice is chosen from 2 equal slices.',
      },
      {
        id: 'gp2',
        prompt: `A ${contextLower} has 8 equal slices and 2 are used. What fraction is used?`,
        hint: 'The denominator is the total equal slices in the whole.',
        expected_answer: '2/8, because 2 slices are used out of 8 equal slices.',
      },
      {
        id: 'gp3',
        prompt: `Explain why 4/4 means one whole ${contextLower}.`,
        hint: 'Compare the numerator and denominator.',
        expected_answer: `4/4 means all 4 of the 4 equal slices are included, so it represents one whole ${contextLower}.`,
      },
    ],
    vocabulary: [
      {
        word: 'whole',
        definition: `The complete ${contextLower} before any parts are taken away.`,
      },
      {
        word: 'numerator',
        definition: 'The top number in a fraction. It counts the parts we are using.',
      },
      {
        word: 'denominator',
        definition: 'The bottom number in a fraction. It tells how many equal parts make the whole.',
      },
    ],
    examples: [
      `A ${contextLower} cut into 2 equal pieces gives 1/2 when one piece is chosen.`,
      `If the ${contextLower} is cut into 4 equal slices and 3 slices remain, that is 3/4 of the whole.`,
      `Two slices out of 8 equal slices can be written as 2/8.`,
    ],
    quiz: [
      {
        id: 'q1',
        question: `A ${contextLower} is cut into 4 equal slices. You eat 1 slice. Which fraction shows the part you ate?`,
        options: ['1/4', '4/1', '1/3', '3/4'],
        answer: '1/4',
        explanation: 'One slice out of four equal slices is 1/4.',
      },
      {
        id: 'q2',
        question: `Which number in 3/5 tells how many equal parts make the whole ${contextLower}?`,
        options: ['3', '5', '8', '15'],
        answer: '5',
        explanation: 'The denominator is the bottom number, so 5 shows the whole is split into 5 equal parts.',
      },
      {
        id: 'q3',
        question: `If 2 out of 6 equal pieces of a ${contextLower} are left, which fraction shows what is left?`,
        options: ['2/6', '6/2', '4/6', '1/3'],
        answer: '2/6',
        explanation: 'The fraction matches the 2 parts left out of 6 equal parts.',
      },
      {
        id: 'q4',
        question: 'What does the numerator tell us in a fraction?',
        options: [
          'How many parts we have',
          'How many wholes we have',
          'How many equal parts make the whole',
          'How many questions are in the quiz',
        ],
        answer: 'How many parts we have',
        explanation: 'The numerator counts the parts we are talking about.',
      },
      {
        id: 'q5',
        question: `A ${contextLower} is shared so each friend gets 1 out of 2 equal pieces. Which fraction does each friend get?`,
        options: ['1/2', '2/1', '1/4', '2/4'],
        answer: '1/2',
        explanation: 'One part out of two equal parts is 1/2.',
      },
    ],
    retry_explanation:
      `Start with the whole ${contextLower}. Count how many equal parts it was split into, then count how many parts are being used.`,
  }
}

function buildGenericFixtureLesson(seed: SeedPayload): Lesson {
  const topicLabel = toTitle(seed.topic)
  const contextLabel = seed.context

  return {
    schema_version: '1.0',
    lesson_id: `lesson_g${seed.grade}_${slugify(seed.topic)}_${slugify(seed.context)}`,
    seed,
    metadata: {
      generated_at: new Date().toISOString(),
      runtime: 'ollama',
      model: MODEL_NAME,
      language: seed.language,
      subject: seed.subject,
      topic: seed.topic,
      estimated_minutes: 11,
    },
    lesson_title: `${topicLabel} through ${contextLabel}`,
    hook: `This lesson keeps ${topicLabel} tied to ${contextLabel} so the idea stays concrete instead of abstract.`,
    explanation: [
      `${topicLabel} is the main idea in this lesson.`,
      `A strong lesson does more than define the topic. It explains the concept in plain language, uses ${contextLabel} as a concrete example, and then gives the learner a chance to practise with feedback.`,
      `As you work through the examples, keep asking which part of the explanation actually supports the answer you choose.`,
      `That habit turns the lesson into reasoning, not just memorisation.`,
    ].join('\n\n'),
    lesson_sections: [
      {
        title: 'Main idea',
        body: `${topicLabel} is the focus topic inside ${toTitle(seed.subject)} for this lesson.`,
      },
      {
        title: 'Use the context',
        body: `${contextLabel} is the working context because it gives the learner something concrete to picture while the idea is being explained.`,
      },
      {
        title: 'Reason before answering',
        body: 'A strong answer should connect back to the lesson explanation instead of relying on guesswork.',
      },
    ],
    key_takeaways: [
      `The lesson is focused on ${topicLabel}.`,
      `${contextLabel} is the local anchor for the topic.`,
      'Each answer should be justified by the lesson idea, not guessed.',
    ],
    worked_examples: [
      {
        title: `${topicLabel}: first example`,
        walkthrough: `Start with a simple version of ${topicLabel}, then connect it to ${contextLabel} so the learner can picture the idea in a real situation.`,
        check_question: `Why does ${contextLabel} help in this lesson?`,
        answer: `${contextLabel} makes the concept more concrete and easier to reason about.`,
      },
      {
        title: `${topicLabel}: explain with evidence`,
        walkthrough: `A stronger explanation names the concept clearly, uses ${contextLabel}, and explains why the reasoning fits instead of only repeating the topic.`,
        check_question: 'What makes an explanation stronger?',
        answer: 'A strong explanation uses clear reasoning and evidence from the lesson context.',
      },
    ],
    guided_practice: [
      {
        id: 'gp1',
        prompt: `Describe the main idea behind ${topicLabel} in one sentence.`,
        hint: `Use ${contextLabel} to make the idea concrete.`,
        expected_answer: `A strong answer states the main idea in ${topicLabel} and connects it to ${contextLabel}.`,
      },
      {
        id: 'gp2',
        prompt: `Explain how ${contextLabel} helps a learner understand ${topicLabel}.`,
        hint: 'Think about what the learner can picture or test in the context.',
        expected_answer: `${contextLabel} helps because it turns the idea into something familiar and easier to reason about.`,
      },
      {
        id: 'gp3',
        prompt: 'What should you check before choosing an answer?',
        hint: 'Look for the part of the explanation that supports the choice.',
        expected_answer: 'Check whether the answer matches the main idea and is supported by the explanation.',
      },
    ],
    vocabulary: [
      {
        word: topicLabel,
        definition: 'The main idea being studied in this lesson.',
      },
      {
        word: 'context',
        definition: `The real-world setting, such as ${contextLabel}, used to make the lesson concrete.`,
      },
      {
        word: 'evidence',
        definition: 'The clue or fact from the lesson that supports an answer.',
      },
    ],
    examples: [
      `Example 1: Use ${contextLabel} to explain one part of ${topicLabel}.`,
      `Example 2: Compare two situations so the key idea in ${topicLabel} becomes clearer.`,
      `Example 3: Explain why one answer fits the topic better than the others.`,
    ],
    quiz: [
      {
        id: 'q1',
        question: 'What is the focus topic of this lesson?',
        options: [topicLabel, toTitle(seed.subject), seed.language, contextLabel],
        answer: topicLabel,
        explanation: `${topicLabel} is the focus named in the lesson, so the correct answer must state it directly.`,
      },
      {
        id: 'q2',
        question: 'Which context is used to make the topic concrete?',
        options: [contextLabel, topicLabel, seed.mode, seed.grade],
        answer: contextLabel,
        explanation: `${contextLabel} is the lesson context, so it is the concrete anchor for the topic.`,
      },
      {
        id: 'q3',
        question: 'What should you do first when answering a lesson question?',
        options: [
          'Look for the main idea',
          'Ignore the examples',
          'Choose the longest answer',
          'Guess before reading',
        ],
        answer: 'Look for the main idea',
        explanation: 'Finding the main idea helps you connect the question to the lesson before choosing an answer.',
      },
      {
        id: 'q4',
        question: 'Which answer is most likely to be correct in this lesson?',
        options: [
          'The one that matches the topic and evidence',
          'The most dramatic one',
          'The one with the most words',
          'The first option every time',
        ],
        answer: 'The one that matches the topic and evidence',
        explanation: 'A correct answer should fit the topic and be supported by evidence from the lesson.',
      },
      {
        id: 'q5',
        question: 'Why does the lesson use a context?',
        options: [
          'To make the idea easier to picture',
          'To replace the topic entirely',
          'To add unrelated details',
          'To avoid explaining the concept',
        ],
        answer: 'To make the idea easier to picture',
        explanation: 'A context helps the learner picture the concept in a familiar setting.',
      },
    ],
    retry_explanation:
      'Return to the main idea, identify the clue in the question, and choose the option that stays closest to the lesson topic.',
  }
}

function buildGuidedFixtureLesson(seed: SeedPayload, guidance: SeedGuidance): Lesson {
  const coveredTopics = extractCoveredTopics(guidance)
  const contextExamples = extractContextExamples(guidance)
  const physicsText = [seed.topic, guidance.focus_heading, ...coveredTopics].join(' ').toLowerCase()

  if (seed.subject === 'physics' && /heating|thermal/.test(physicsText)) {
    return buildThermalPhysicsFixtureLesson(seed, guidance, contextExamples)
  }

  const teachingFocus = coveredTopics[0] ?? toTitle(seed.topic)
  const firstContext = contextExamples[0] ?? seed.context

  return {
    schema_version: '1.0',
    lesson_id: `lesson_g${seed.grade}_${slugify(seed.topic)}_${slugify(seed.context)}`,
    seed,
    metadata: {
      generated_at: new Date().toISOString(),
      runtime: 'ollama',
      model: MODEL_NAME,
      language: seed.language,
      subject: seed.subject,
      topic: seed.topic,
      estimated_minutes: 13,
    },
    lesson_title: teachingFocus,
    hook: `Today's grounded lesson narrows the broader unit into one teachable focus: ${teachingFocus.toLowerCase()}.`,
    explanation: [
      `${teachingFocus} is the concept this lesson teaches in depth.`,
      guidance.focus_summary,
      `Rather than reviewing the whole source document, this lesson uses ${firstContext} to explain how the concept works and why it matters.`,
      `Work through the examples and practice before you move into the quiz.`,
    ].join('\n\n'),
    lesson_sections: [
      {
        title: 'Core idea',
        body: `${teachingFocus} is the main concept for today's lesson, so every explanation and question should connect back to it.`,
      },
      {
        title: 'Use the source context',
        body: `${firstContext} matters because it shows the concept in a real system instead of leaving it as an abstract label.`,
      },
      {
        title: 'Reason with evidence',
        body: 'A strong answer should name the idea, apply it to the context, and explain why that reasoning is stronger than the wrong options.',
      },
    ],
    key_takeaways: [
      `${teachingFocus} is the central lesson focus.`,
      `${firstContext} is one of the grounding contexts that makes the idea concrete.`,
      'Understanding comes from reasoning with the concept, not repeating the document title.',
    ],
    worked_examples: [
      {
        title: `${teachingFocus}: worked example 1`,
        walkthrough: `${firstContext} can be used to trace the concept step by step: identify the system, name the relevant idea, and explain how the concept operates inside that system.`,
        check_question: `What is the first thing you should identify when explaining ${teachingFocus.toLowerCase()}?`,
        answer: 'Start by identifying the system or situation where the concept is operating.',
      },
      {
        title: `${teachingFocus}: worked example 2`,
        walkthrough: `Now compare a correct explanation with a weak one. The correct explanation stays tied to the concept and the source context, while the weak one drifts into unrelated facts.`,
        check_question: 'What makes the stronger explanation better?',
        answer: 'It stays tied to the concept, the context, and the reasoning that connects them.',
      },
    ],
    guided_practice: [
      {
        id: 'gp1',
        prompt: `Describe the main idea behind ${teachingFocus.toLowerCase()} in one or two sentences.`,
        hint: 'Name the concept directly before you add context.',
        expected_answer: `A strong answer clearly states what ${teachingFocus.toLowerCase()} means and what process or relationship it describes.`,
      },
      {
        id: 'gp2',
        prompt: `Use ${firstContext} to show how ${teachingFocus.toLowerCase()} works.`,
        hint: 'Explain the system, then explain the concept inside that system.',
        expected_answer: `${firstContext} should be used as a real system where the concept can be traced and explained step by step.`,
      },
      {
        id: 'gp3',
        prompt: `Explain one common mistake a learner might make when reasoning about ${teachingFocus.toLowerCase()}.`,
        hint: 'Think about a tempting answer that sounds related but misses the main idea.',
        expected_answer: 'A strong answer identifies a tempting confusion and then explains why the correct concept-based reasoning is better.',
      },
    ],
    source_guidance: guidance,
    vocabulary: [
      {
        word: teachingFocus,
        definition: 'The specific concept chosen from the broader grounded unit for today\'s lesson.',
      },
      {
        word: 'system',
        definition: 'The real setup, process, or context where the concept can be observed and explained.',
      },
      {
        word: 'evidence',
        definition: 'The detail or reasoning that shows why an explanation or answer is correct.',
      },
    ],
    examples: [
      `Example 1: explain ${teachingFocus.toLowerCase()} in the context of ${firstContext}.`,
      `Example 2: compare a correct explanation of ${teachingFocus.toLowerCase()} with a tempting wrong one.`,
      `Example 3: connect ${teachingFocus.toLowerCase()} to one of the broader grounded contexts such as ${contextExamples[1] ?? seed.context}.`,
    ],
    quiz: [
      {
        id: 'q1',
        question: 'What is the focus of today\'s grounded lesson?',
        options: [teachingFocus, toTitle(seed.topic), seed.context, seed.language],
        answer: teachingFocus,
        explanation: `${teachingFocus} is the narrowed teaching focus chosen from the broader grounded unit.`,
      },
      {
        id: 'q2',
        question: `Why is ${firstContext} important in this lesson?`,
        options: [
          'It provides a real system for applying the concept',
          'It replaces the concept entirely',
          'It is unrelated decoration',
          'It removes the need for reasoning',
        ],
        answer: 'It provides a real system for applying the concept',
        explanation: 'The context matters because it makes the grounded concept concrete and explainable.',
      },
      {
        id: 'q3',
        question: 'What makes an explanation grounded and strong?',
        options: [
          'It links the concept to context with clear reasoning',
          'It only repeats the document title',
          'It lists random facts',
          'It avoids the main idea',
        ],
        answer: 'It links the concept to context with clear reasoning',
        explanation: 'A grounded explanation connects the idea to a real system and shows why the reasoning fits.',
      },
      {
        id: 'q4',
        question: 'What should a learner avoid?',
        options: [
          'Choosing answers that sound related but ignore the concept',
          'Using evidence from the lesson',
          'Checking the context carefully',
          'Explaining the answer step by step',
        ],
        answer: 'Choosing answers that sound related but ignore the concept',
        explanation: 'A tempting wrong answer often sounds relevant but does not actually match the concept being taught.',
      },
      {
        id: 'q5',
        question: 'How should the learner use the worked examples?',
        options: [
          'As models for explaining the concept step by step',
          'As unrelated stories to memorise',
          'As replacements for the main explanation',
          'As reasons to skip the quiz',
        ],
        answer: 'As models for explaining the concept step by step',
        explanation: 'Worked examples are there to model the reasoning process the learner should practise.',
      },
    ],
    retry_explanation:
      'Go back to the teaching focus, then explain how the concept works in the grounded context before choosing the answer again.',
  }
}

function buildThermalPhysicsFixtureLesson(seed: SeedPayload, guidance: SeedGuidance, contexts: string[]): Lesson {
  const contextA =
    selectContext(contexts, ['electrical energy production', 'thermal', 'heating'], [
      'nuclear and thermal energy',
    ]) ?? 'electricity generation'
  const contextB =
    selectContext(contexts, ['electricity in the home', 'home', 'insulation'], [
      'nuclear and thermal energy',
    ]) ?? 'home insulation'

  return {
    schema_version: '1.0',
    lesson_id: `lesson_g${seed.grade}_${slugify(seed.topic)}_${slugify(seed.context)}`,
    seed,
    metadata: {
      generated_at: new Date().toISOString(),
      runtime: 'ollama',
      model: MODEL_NAME,
      language: seed.language,
      subject: seed.subject,
      topic: seed.topic,
      estimated_minutes: 16,
    },
    lesson_title: 'Heating processes and thermal energy transfer',
    hook: 'When a metal spoon warms in hot tea or insulation keeps a room cooler, physics is explaining how thermal energy moves through a system.',
    explanation: [
      'Thermal energy transfer is about how energy moves because of temperature differences. When one part of a system is hotter than another, energy tends to move from the hotter region to the cooler one.',
      'Three important pathways often appear in school physics: conduction, convection, and radiation. Conduction happens through direct contact, convection through moving fluids such as air or water, and radiation through electromagnetic waves.',
      `The learner should not memorise three words in isolation. In ${contextA.toLowerCase()}, for example, the real question is how those pathways help explain what the system is doing.`,
      `This matters in real systems such as ${contextA.toLowerCase()} and ${contextB.toLowerCase()}, where controlling energy transfer affects efficiency, safety, and performance.`,
    ].join('\n\n'),
    lesson_sections: [
      {
        title: 'Energy moves from hotter to cooler',
        body: 'A temperature difference creates the conditions for thermal energy transfer. The larger the difference, the stronger the drive for energy to move.',
      },
      {
        title: 'Three transfer pathways',
        body: 'Conduction transfers energy through contact, convection through moving fluids, and radiation through waves. A single system can involve more than one pathway.',
      },
      {
        title: 'Why the concept matters',
        body: `Heating processes help explain practical systems such as ${contextA.toLowerCase()} and ${contextB.toLowerCase()}, where controlling energy transfer matters.`,
      },
    ],
    key_takeaways: [
      'Thermal energy moves because of temperature differences.',
      'Conduction, convection, and radiation are different transfer pathways.',
      'Real systems often involve more than one heating process at the same time.',
    ],
    worked_examples: [
      {
        title: 'A spoon in hot tea',
        walkthrough: 'The tea is hotter than the metal spoon, so thermal energy transfers from the tea into the spoon. Because the transfer happens through direct contact, conduction is the key process.',
        check_question: 'Why is conduction the best description here?',
        answer: 'Because the energy is moving through direct contact between the hot tea and the metal spoon.',
      },
      {
        title: 'Keeping a house cooler',
        walkthrough: `In ${contextB.toLowerCase()}, insulation materials are chosen because they slow the transfer of thermal energy. That means the inside temperature changes more slowly.`,
        check_question: 'What is the purpose of insulation in thermal systems?',
        answer: 'It reduces the rate of thermal energy transfer so the system changes temperature more slowly.',
      },
    ],
    guided_practice: [
      {
        id: 'gp1',
        prompt: 'A mug of hot chocolate cools down on a table. Why does energy leave the mug?',
        hint: 'Think about temperature difference between the drink and its surroundings.',
        expected_answer: 'Energy leaves the mug because the drink is hotter than the surrounding air and table, so thermal energy transfers to cooler surroundings.',
      },
      {
        id: 'gp2',
        prompt: `Name one transfer pathway that matters in ${contextA.toLowerCase()} and explain why.`,
        hint: 'Choose conduction, convection, or radiation and connect it to the system.',
        expected_answer: `A strong answer names one pathway and explains how it moves energy in ${contextA.toLowerCase()}, such as convection in moving fluids or conduction through solid materials.`,
      },
      {
        id: 'gp3',
        prompt: 'Why can one thermal system involve more than one transfer pathway?',
        hint: 'Think about solids, fluids, and radiation all existing in the same real setup.',
        expected_answer: 'Real systems have different materials and conditions, so energy may move by conduction in solids, convection in fluids, and radiation across space in the same setup.',
      },
    ],
    source_guidance: guidance,
    vocabulary: [
      {
        word: 'conduction',
        definition: 'Thermal energy transfer through direct contact within or between materials.',
      },
      {
        word: 'convection',
        definition: 'Thermal energy transfer through the motion of fluids such as air or water.',
      },
      {
        word: 'radiation',
        definition: 'Thermal energy transfer by electromagnetic waves without requiring contact.',
      },
    ],
    examples: [
      `In ${contextA.toLowerCase()}, moving hot fluids can carry thermal energy through the system before that energy is converted into useful electrical output.`,
      `In ${contextB.toLowerCase()}, insulation and material choice matter because they slow unwanted thermal energy transfer by conduction and radiation.`,
      'Sunlight warming a roof, wall, or solar device shows radiation transferring energy without direct contact.',
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Why does thermal energy transfer occur in the first place?',
        options: [
          'Because there is a temperature difference in the system',
          'Because all materials always have the same temperature',
          'Because energy can only stay still',
          'Because thermal energy is created from nothing',
        ],
        answer: 'Because there is a temperature difference in the system',
        explanation: 'Thermal energy transfer is driven by temperature differences between parts of a system.',
      },
      {
        id: 'q2',
        question: 'Which transfer pathway best explains a hot pan handle warming your hand when you touch it?',
        options: ['Conduction', 'Convection', 'Radiation', 'Nuclear decay'],
        answer: 'Conduction',
        explanation: 'The transfer happens through direct contact, so conduction is the best description.',
      },
      {
        id: 'q3',
        question: 'What is a good reason to use insulation in a building?',
        options: [
          'To reduce the rate of thermal energy transfer',
          'To make temperature differences disappear instantly',
          'To stop all forms of energy forever',
          'To increase nuclear reactions',
        ],
        answer: 'To reduce the rate of thermal energy transfer',
        explanation: 'Insulation slows the movement of thermal energy, which helps control temperature changes.',
      },
      {
        id: 'q4',
        question: 'Why can one real system involve conduction, convection, and radiation together?',
        options: [
          'Because solids, fluids, and radiation can all play a role in the same system',
          'Because the three pathways are actually identical',
          'Because only classroom diagrams use more than one pathway',
          'Because temperature differences do not matter',
        ],
        answer: 'Because solids, fluids, and radiation can all play a role in the same system',
        explanation: 'Real systems often contain solids, fluids, and surfaces that emit or absorb radiation, so multiple pathways can operate together.',
      },
      {
        id: 'q5',
        question: 'Which example best illustrates radiation?',
        options: [
          'Sunlight warming a dark surface',
          'A spoon warming in soup',
          'Boiling water circulating in a pot',
          'Charge moving through a wire',
        ],
        answer: 'Sunlight warming a dark surface',
        explanation: 'That example shows energy transfer by electromagnetic waves rather than contact or fluid motion.',
      },
    ],
    retry_explanation:
      'Return to the idea of temperature difference first. Then ask whether the energy is moving by contact, moving fluid, or electromagnetic radiation.',
  }
}

function extractCoveredTopics(guidance: SeedGuidance) {
  const matchedSentence = guidance.reference_points.find((point) =>
    point.toLowerCase().startsWith('this unit covers '),
  )

  if (!matchedSentence) {
    return [toTitle(guidance.focus_heading)]
  }

  return matchedSentence
    .replace(/^This unit covers /i, '')
    .replace(/\.$/, '')
    .split(/,\s+/)
    .map((entry) => entry.replace(/^and\s+/i, '').trim())
    .filter(Boolean)
    .slice(0, 3)
}

function extractContextExamples(guidance: SeedGuidance) {
  const matchedSentence = guidance.reference_points.find((point) =>
    point.toLowerCase().startsWith('contexts include '),
  )

  if (!matchedSentence) {
    return [guidance.source_title]
  }

  return matchedSentence
    .replace(/^Contexts include /i, '')
    .replace(/\.$/, '')
    .replace(/; and related areas of science.*$/i, '')
    .replace(
      /\bradiopharmaceuticals and electricity in the home\b/gi,
      'radiopharmaceuticals, electricity in the home',
    )
    .replace(/\band related areas of science such as\b/gi, ', ')
    .split(/,\s+/)
    .map((entry) =>
      entry
        .replace(/^and\s+/i, '')
        .replace(/^technologies related to /i, '')
        .trim(),
    )
    .filter(Boolean)
    .slice(0, 4)
}

function selectContext(contexts: string[], preferredTerms: string[], rejectedValues: string[]) {
  const rejected = new Set(rejectedValues.map((value) => value.toLowerCase()))

  return (
    contexts.find((context) => {
      const normalized = context.toLowerCase()
      return (
        !rejected.has(normalized) &&
        preferredTerms.some((term) => normalized.includes(term.toLowerCase()))
      )
    }) ?? contexts.find((context) => !rejected.has(context.toLowerCase())) ?? null
  )
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')
}

function toTitle(value: string) {
  return value
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
